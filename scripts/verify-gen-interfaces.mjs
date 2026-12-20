#!/usr/bin/env node
// Guard: *.gen.d.ts files are generator output and must not be hand-edited or
// left out of sync with their TypeScript control sources.
//
// Snapshots the current *.gen.d.ts bytes on disk, runs generate-interfaces in
// packages/lib, verifies the post-generation files are byte-identical to the
// snapshot (and no files were added or removed), and restores the snapshot in
// `finally` so `npm run check` never mutates the working tree.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as ts from "typescript/ast";
import { resolvePackageBin } from "./npm-workspace-env.mjs";

const root = resolve(import.meta.dirname, "..");
const libPkg = resolve(root, "packages/lib");

function listGenFiles(baseDir = root) {
	const ls = spawnSync("git", ["ls-files", "-co", "--exclude-standard", "packages/lib/src/"], {
		cwd: baseDir,
		encoding: "utf8",
	});
	if (ls.status !== 0) {
		process.stderr.write(`verify-gen-interfaces: git ls-files failed\n${ls.stderr ?? ""}`);
		process.exit(1);
	}
	return ls.stdout
		.split(/\r?\n/)
		.filter((f) => f.endsWith(".gen.d.ts") && existsSync(resolve(baseDir, f)))
		.toSorted();
}

/** @param {string[]} files @param {string} [baseDir] */
export function snapshotFiles(files, baseDir = root) {
	/** @type {Map<string, Buffer>} */
	const snapshot = new Map();
	for (const rel of files) {
		snapshot.set(rel, readFileSync(resolve(baseDir, rel)));
	}
	return snapshot;
}

/** @param {Map<string, Buffer>} before @param {string[]} afterFiles @param {string} [baseDir] */
export function findDrift(before, afterFiles, baseDir = root) {
	const afterSet = new Set(afterFiles);
	/** @type {string[]} */
	const drifted = [];
	for (const [rel, original] of before) {
		const abs = resolve(baseDir, rel);
		if (!afterSet.has(rel) || !existsSync(abs) || !readFileSync(abs).equals(original)) {
			drifted.push(rel);
		}
	}
	for (const rel of afterFiles) {
		if (!before.has(rel)) {
			drifted.push(rel);
		}
	}
	return drifted;
}

/** @param {Map<string, Buffer>} snapshot @param {string[]} postGenFiles @param {string} [baseDir] */
export function restoreSnapshot(snapshot, postGenFiles, baseDir = root) {
	for (const [rel, original] of snapshot) {
		const abs = resolve(baseDir, rel);
		if (!existsSync(abs) || !readFileSync(abs).equals(original)) {
			writeFileSync(abs, original);
		}
	}
	for (const rel of postGenFiles) {
		if (!snapshot.has(rel)) {
			unlinkSync(resolve(baseDir, rel));
		}
	}
}

/**
 * Inspect generated `*.gen.d.ts` files for corrupted JSDoc blocks (a nested
 * `/**` inside an already-open JSDoc comment, which `@ui5/ts-interface-generator`
 * can emit when control metadata JSDoc is malformed). Uses the TypeScript
 * scanner so string literals and `//` comments are ignored accurately.
 *
 * @param {string[]} files
 * @param {string} [baseDir]
 */
export function checkGenInterfaceIntegrity(files, baseDir = root) {
	/** @type {string[]} */
	const errors = [];
	for (const rel of files) {
		const content = readFileSync(resolve(baseDir, rel), "utf8");
		const scanner = ts.createScanner(false, ts.LanguageVariant.Standard, content);
		// A closing interpolation brace starts the next template segment.
		// Track nested object types and templates so subsequent JSDoc stays visible.
		const templates = [];
		let depth = 0;
		for (
			let token = scanner.scan();
			token !== ts.SyntaxKind.EndOfFile;
			token = scanner.scan()
		) {
			if (token === ts.SyntaxKind.TemplateHead) templates.push(depth);
			if (token === ts.SyntaxKind.OpenBraceToken) depth++;
			if (token === ts.SyntaxKind.CloseBraceToken) {
				if (templates.at(-1) === depth) {
					if (scanner.reScanTemplateToken(false) === ts.SyntaxKind.TemplateTail)
						templates.pop();
				} else {
					depth--;
				}
			}
			if (scanner.getTokenEnd() <= scanner.getTokenStart()) {
				throw new Error(`Scanner stalled in ${rel} at offset ${scanner.getTokenStart()}`);
			}
			if (token === ts.SyntaxKind.MultiLineCommentTrivia) {
				const text = scanner.getTokenText();
				if (text.startsWith("/**")) {
					const nestedIdx = text.indexOf("/**", 3);
					if (nestedIdx !== -1) {
						const line = content
							.slice(0, scanner.getTokenStart() + nestedIdx)
							.split("\n").length;
						errors.push(`${rel}:${line}: nested \`/**\` inside open JSDoc comment`);
					}
				}
			}
		}
	}
	return errors;
}

if (import.meta.main) {
	const snapshot = snapshotFiles(listGenFiles());
	let exitCode = 0;
	try {
		const generator = resolvePackageBin(
			"@ui5/ts-interface-generator",
			"ts-interface-generator",
			libPkg,
		);
		const gen = spawnSync(process.execPath, [generator], {
			cwd: libPkg,
			stdio: "inherit",
		});
		if (gen.status !== 0) {
			exitCode = gen.status ?? 1;
		} else {
			const postGenFiles = listGenFiles();
			const drifted = findDrift(snapshot, postGenFiles);
			if (drifted.length > 0) {
				process.stderr.write(
					`\n*.gen.d.ts files differ from generator output:\n${drifted.map((f) => `  - ${f}`).join("\n")}\nDo not hand-edit *.gen.d.ts; run \`npm run generate-interfaces\` in packages/lib and stage the output alongside the source change.\n`,
				);
				exitCode = 1;
			}
			const integrityErrors = checkGenInterfaceIntegrity(postGenFiles);
			if (integrityErrors.length > 0) {
				process.stderr.write(
					`\n*.gen.d.ts integrity check failed:\n${integrityErrors.map((e) => `  - ${e}`).join("\n")}\nFix the metadata JSDoc in the corresponding control/element .ts source file (avoid raw \`/**\` inside comments) and re-run \`npm run generate-interfaces\` in packages/lib.\n`,
				);
				exitCode = 1;
			}
		}
	} finally {
		restoreSnapshot(snapshot, listGenFiles());
	}
	process.exit(exitCode);
}
