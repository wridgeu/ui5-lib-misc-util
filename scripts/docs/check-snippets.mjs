// CI gate: validates VitePress `<<< <path>#<region>` snippet includes across
// non-archived docs Markdown files against `#region <id>` / `#endregion <id>`
// markers in the referenced source files.
//
// Usage: node scripts/docs/check-snippets.mjs

import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";

import { snippetLines } from "./markdown.mjs";

const DEFAULT_ROOT = resolve(import.meta.dirname, "../..");
const INCLUDE_RE = /^<<<\s+([^\s#]+)#([A-Za-z0-9:_-]+)(?:\s|$)/;

/**
 * Find the body of `#region <id>` ... `#endregion <id>` in a TS/JS or XML/HTML file.
 * Supports `// #region <id>` and `<!-- #region <id> -->`.
 *
 * @param {string} text
 * @param {string} regionId
 */
export function extractRegion(text, regionId) {
	const escaped = RegExp.escape(regionId);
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

const REGION_MARKER_RE =
	/^\s*(?:\/\/\s*#(?:end)?region\s+\S+\s*|<!--\s*#(?:end)?region\s+\S+\s*-->\s*)$/;

/** @param {string} block */
function dedent(block) {
	const lines = block
		.replace(/^\r?\n/, "")
		.replace(/\r?\n\s*$/, "")
		.split(/\r?\n/)
		.filter((l) => !REGION_MARKER_RE.test(l));
	const indents = lines
		.filter((l) => l.trim().length > 0)
		.map((l) => /^[\t ]*/.exec(l)?.[0].length ?? 0);
	const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
	return lines.map((l) => l.slice(minIndent)).join("\n");
}

/**
 * Resolve and validate the same snippet for the docs check and both Markdown outputs.
 * @param {string} line
 * @param {string} fileDir
 * @param {string} rootDir
 * @returns {{ file: string, content: string } | { error: string } | null}
 */
export function readSnippet(line, fileDir, rootDir) {
	const match = INCLUDE_RE.exec(line);
	if (!match) return null;
	const [, target, id] = match;
	const file = resolve(fileDir, target);
	if (isOutsideRoot(rootDir, file))
		return { error: `Snippet target escapes repository root: ${target}` };
	if (!existsSync(file)) return { error: `Snippet target not found: ${target}` };
	const region = extractRegion(readFileSync(file, "utf8"), id);
	if (!region.found || !region.closed) {
		return { error: `Snippet region "${id}" not found or unclosed in ${target}` };
	}
	const content = dedent(region.content);
	if (!content.trim()) return { error: `Snippet region "${id}" is empty in ${target}` };
	return { file, content };
}

/**
 * Validate all `<<< path#region` directives under `docs/` (excluding `docs/archive/`).
 *
 * @param {{ rootDir?: string, docsDir?: string }} [options]
 */
export function checkSnippets(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	const docsDir = resolve(options.docsDir ?? resolve(rootDir, "docs"));
	const mdFiles = existsSync(docsDir)
		? globSync("**/*.md", {
				cwd: docsDir,
				exclude: ["**/archive/**", "**/node_modules/**"],
			})
				.toSorted()
				.map((rel) => resolve(docsDir, rel))
		: [];

	const errors = [];
	let checkedCount = 0;

	for (const mdFile of mdFiles) {
		const source = readFileSync(mdFile, "utf8");
		for (const { line, start } of snippetLines(source)) {
			const snippet = readSnippet(line, dirname(mdFile), rootDir);
			if (!snippet) continue;
			checkedCount += 1;
			if ("error" in snippet)
				errors.push(`${relative(rootDir, mdFile)}:${start.line}: ${snippet.error}`);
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

if (import.meta.main) {
	main();
}
