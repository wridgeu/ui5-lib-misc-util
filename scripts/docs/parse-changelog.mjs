// Resilient parser for release-please's `packages/lib/CHANGELOG.md`.
// Extracts per-version release entries and `### ⚠ BREAKING CHANGES` blocks
// as raw Markdown for VitePress rendering. Returns an empty list before the
// first tagged release when CHANGELOG.md does not yet exist.

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const DEFAULT_ROOT = resolve(import.meta.dirname, "../..");
const VERSION_HEADER_RE =
	/^##\s+\[?v?(\d+\.\d+\.\d+(?:-[^\s\]]+)?)\]?(?:\([^)]*\))?\s*(?:\((\d{4}-\d{2}-\d{2})\))?/;
const BREAKING_HEADING_RE = /^###\s+(?:⚠\s+)?BREAKING CHANGES\s*$/i;

/**
 * Parse a changelog Markdown string into structured release entries.
 *
 * @param {string} markdown
 */
export function parseChangelogText(markdown) {
	const lines = markdown.split(/\r?\n/);
	const sections = [];
	/** @type {{version:string,date:string|null,rawLines:string[]} | null} */
	let current = null;

	for (const line of lines) {
		const match = VERSION_HEADER_RE.exec(line);
		if (match) {
			if (current) sections.push(current);
			current = { version: match[1], date: match[2] ?? null, rawLines: [] };
		} else if (current) {
			current.rawLines.push(line);
		}
	}
	if (current) sections.push(current);

	return sections.map((sec) => {
		const body = sec.rawLines.join("\n").trim();
		const breakingLines = [];
		let inBreaking = false;
		for (const line of sec.rawLines) {
			if (BREAKING_HEADING_RE.test(line)) {
				inBreaking = true;
				continue;
			}
			if (inBreaking && /^###\s+/.test(line)) {
				inBreaking = false;
			}
			if (inBreaking) breakingLines.push(line);
		}
		const breakingChanges = breakingLines.join("\n").trim();
		return {
			version: sec.version,
			date: sec.date,
			hasBreakingChanges: breakingChanges.length > 0,
			breakingChanges,
			body,
		};
	});
}

/**
 * Read and parse `packages/lib/CHANGELOG.md` if present.
 *
 * @param {{ rootDir?: string }} [options]
 */
export function parseChangelog(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	const changelogPath = resolve(rootDir, "packages/lib/CHANGELOG.md");
	if (!existsSync(changelogPath)) {
		return { exists: false, releases: [] };
	}
	const text = readFileSync(changelogPath, "utf8");
	return { exists: true, releases: parseChangelogText(text) };
}
