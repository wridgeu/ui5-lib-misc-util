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

const root = resolve(import.meta.dirname, "..");
const libPkg = resolve(root, "packages/lib");

function listGenFiles() {
	const ls = spawnSync("git", ["ls-files", "-co", "--exclude-standard", "packages/lib/src/"], {
		cwd: root,
		encoding: "utf8",
	});
	if (ls.status !== 0) {
		process.stderr.write(`verify-gen-interfaces: git ls-files failed\n${ls.stderr ?? ""}`);
		process.exit(1);
	}
	return ls.stdout
		.split(/\r?\n/)
		.filter((f) => f.endsWith(".gen.d.ts") && existsSync(resolve(root, f)))
		.toSorted();
}

/** @param {string[]} files */
function snapshotFiles(files) {
	/** @type {Map<string, Buffer>} */
	const snapshot = new Map();
	for (const rel of files) {
		snapshot.set(rel, readFileSync(resolve(root, rel)));
	}
	return snapshot;
}

/** @param {Map<string, Buffer>} before @param {string[]} afterFiles */
function findDrift(before, afterFiles) {
	const afterSet = new Set(afterFiles);
	/** @type {string[]} */
	const drifted = [];
	for (const [rel, original] of before) {
		const abs = resolve(root, rel);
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

/** @param {Map<string, Buffer>} snapshot @param {string[]} postGenFiles */
function restoreSnapshot(snapshot, postGenFiles) {
	for (const [rel, original] of snapshot) {
		const abs = resolve(root, rel);
		if (!existsSync(abs) || !readFileSync(abs).equals(original)) {
			writeFileSync(abs, original);
		}
	}
	for (const rel of postGenFiles) {
		if (!snapshot.has(rel)) {
			unlinkSync(resolve(root, rel));
		}
	}
}

const snapshot = snapshotFiles(listGenFiles());
let exitCode = 0;
try {
	const gen = spawnSync("npm run generate-interfaces", {
		cwd: libPkg,
		stdio: "inherit",
		shell: true,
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
	}
} finally {
	restoreSnapshot(snapshot, listGenFiles());
}
process.exit(exitCode);
