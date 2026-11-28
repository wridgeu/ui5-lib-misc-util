#!/usr/bin/env node
// CI gate: validates VitePress `<<< <path>#<region>` snippet includes across
// non-archived docs Markdown files against `#region <id>` / `#endregion <id>`
// markers in the referenced source files.
//
// Usage: node scripts/docs/check-snippets.mjs

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = resolve(import.meta.dirname, "../..");
const INCLUDE_RE = /^<<<\s+([^\s#]+)#([A-Za-z0-9:_-]+)(?:\s|$)/;

/** @param {string} dir @param {string[]} out */
function collectMarkdownFiles(dir, out) {
	if (!existsSync(dir)) return;
	for (const entry of readdirSync(dir)) {
		const full = resolve(dir, entry);
		const st = statSync(full);
		if (st.isDirectory()) {
			if (entry === "archive" || entry === "node_modules") continue;
			collectMarkdownFiles(full, out);
		} else if (entry.endsWith(".md")) {
			out.push(full);
		}
	}
}

/**
 * Find the body of `#region <id>` ... `#endregion <id>` in a TS/JS or XML/HTML file.
 * Supports `// #region <id>` and `<!-- #region <id> -->`.
 *
 * @param {string} text
 * @param {string} regionId
 */
export function extractRegion(text, regionId) {
	const escaped = regionId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const startRe = new RegExp(
		`^(?:\\s*//\\s*#region\\s+${escaped}\\s*|\\s*<!--\\s*#region\\s+${escaped}\\s*-->\\s*)$`,
	);
	const endRe = new RegExp(
		`^(?:\\s*//\\s*#endregion\\s+${escaped}\\s*|\\s*<!--\\s*#endregion\\s+${escaped}\\s*-->\\s*)$`,
	);

	const lines = text.split(/\r?\n/);
	let startLine = -1;
	for (let i = 0; i < lines.length; i += 1) {
		if (startLine === -1) {
			if (startRe.test(lines[i])) startLine = i;
		} else if (endRe.test(lines[i])) {
			return { found: true, closed: true, content: lines.slice(startLine + 1, i).join("\n") };
		}
	}
	if (startLine !== -1) return { found: true, closed: false, content: "" };
	return { found: false, closed: false, content: "" };
}

/** @param {string} rootDir @param {string} absTarget */
function isOutsideRoot(rootDir, absTarget) {
	const relFromRoot = relative(rootDir, absTarget);
	return relFromRoot === ".." || relFromRoot.startsWith(`..${sep}`) || isAbsolute(relFromRoot);
}

/**
 * Validate all `<<< path#region` directives under `docs/` (excluding `docs/archive/`).
 *
 * @param {{ rootDir?: string, docsDir?: string }} [options]
 */
export function checkSnippets(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	const docsDir = resolve(options.docsDir ?? resolve(rootDir, "docs"));
	const mdFiles = [];
	collectMarkdownFiles(docsDir, mdFiles);

	const errors = [];
	let checkedCount = 0;

	for (const mdFile of mdFiles) {
		const lines = readFileSync(mdFile, "utf8").split(/\r?\n/);
		let inFence = false;
		for (let i = 0; i < lines.length; i += 1) {
			const line = lines[i];
			if (line.trimStart().startsWith("```")) {
				inFence = !inFence;
				continue;
			}
			if (inFence) continue;
			const match = INCLUDE_RE.exec(line);
			if (!match) continue;

			checkedCount += 1;
			const [, relTarget, regionId] = match;
			const absTarget = resolve(dirname(mdFile), relTarget);
			const loc = `${relative(rootDir, mdFile)}:${i + 1}`;
			if (isOutsideRoot(rootDir, absTarget)) {
				errors.push(`${loc}: target escapes repository root: ${relTarget}`);
				continue;
			}

			if (!existsSync(absTarget)) {
				errors.push(`${loc}: target file not found: ${relTarget}`);
				continue;
			}
			const region = extractRegion(readFileSync(absTarget, "utf8"), regionId);
			if (!region.found) {
				errors.push(`${loc}: region "${regionId}" not found in ${relTarget}`);
			} else if (!region.closed) {
				errors.push(`${loc}: region "${regionId}" is missing #endregion in ${relTarget}`);
			} else if (region.content.trim().length === 0) {
				errors.push(`${loc}: region "${regionId}" is empty in ${relTarget}`);
			}
		}
	}

	return { ok: errors.length === 0, errors, checkedCount, filesScanned: mdFiles.length };
}

function main() {
	const result = checkSnippets();
	if (!result.ok) {
		for (const err of result.errors) {
			console.error(`BROKEN SNIPPET ${err}`);
		}
		process.exit(1);
	}
	console.log(
		`check-snippets: OK (${result.checkedCount} snippet includes checked across ${result.filesScanned} files)`,
	);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main();
}
