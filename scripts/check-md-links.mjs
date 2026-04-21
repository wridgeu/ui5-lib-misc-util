#!/usr/bin/env node
// Validate markdown links across the repo.
// - Local file references: must exist on disk (relative to the .md file).
// - Anchor references (#foo): must match a heading in the target file, using
//   GitHub's slug rules (lowercase, spaces → hyphens, strip punctuation, drop
//   characters like / and `.
// - HTTP(S) URLs: not checked (too expensive, intentionally out of scope).
//
// Usage: node scripts/check-md-links.mjs [--paths paths.txt] [...md files]
// Exits non-zero on any broken link.

import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const argv = process.argv.slice(2);

function listMarkdownFiles() {
	// Tracked + untracked markdown, minus the ignored ones, minus a small
	// explicit skip list we do not want to validate (local-only specs etc.).
	const skipPrefixes = ["docs/superpowers/", "node_modules/"];
	const out = execSync("git ls-files -co --exclude-standard *.md", {
		encoding: "utf8",
	})
		.split("\n")
		.filter(Boolean)
		.filter((p) => !skipPrefixes.some((sp) => p.startsWith(sp)));
	return out.map((p) => resolve(ROOT, p));
}

const files = argv.length > 0 ? argv.map((p) => resolve(p)) : listMarkdownFiles();

function slugify(heading) {
	// GitHub's slug algorithm (as shipped by github-slugger):
	// lowercase, strip HTML, drop characters other than word / space / hyphen,
	// replace each SINGLE space with a hyphen (does not collapse repeats), so
	// "foo + bar" becomes "foo--bar" (two hyphens) after the `+` is dropped.
	return heading
		.toLowerCase()
		.replace(/<[^>]*>/g, "")
		.replace(/[^\w\s-]/g, "")
		.trim()
		.replace(/ /g, "-");
}

function collectHeadings(md) {
	const slugs = new Set();
	const anchorIds = new Set();
	const seen = new Map(); // base slug -> count, for github's -1/-2 duplicate handling
	const lines = md.split(/\r?\n/);
	let inFence = false;
	for (const line of lines) {
		if (/^```/.test(line)) {
			inFence = !inFence;
			continue;
		}
		if (inFence) continue;
		const m = line.match(/^#{1,6}\s+(.+?)\s*$/);
		if (m) {
			const base = slugify(m[1]);
			const count = seen.get(base) ?? 0;
			const slug = count === 0 ? base : `${base}-${count}`;
			seen.set(base, count + 1);
			slugs.add(slug);
		}
		for (const am of line.matchAll(/<a\s+(?:name|id)\s*=\s*"([^"]+)"/g)) {
			anchorIds.add(am[1]);
		}
	}
	return { slugs, anchorIds };
}

// Regex to extract markdown inline links: [text](target) but not images ![alt](src).
// Handles nested brackets loosely. Skips code fences and inline code spans.
function stripCode(md) {
	// Remove fenced code blocks and inline code so links inside aren't parsed.
	return md.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
}

const LINK_RE = /(?<!!)\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

function extractLinks(md) {
	const stripped = stripCode(md);
	const links = [];
	for (const m of stripped.matchAll(LINK_RE)) {
		links.push({ text: m[1], target: m[2] });
	}
	return links;
}

const cache = new Map();
function headingsFor(absFile) {
	if (cache.has(absFile)) return cache.get(absFile);
	if (!existsSync(absFile)) {
		cache.set(absFile, null);
		return null;
	}
	const h = collectHeadings(readFileSync(absFile, "utf8"));
	cache.set(absFile, h);
	return h;
}

let brokenCount = 0;
let okCount = 0;
let skippedExternal = 0;

for (const file of files) {
	if (!existsSync(file)) {
		console.error(`SKIP ${file}: does not exist`);
		continue;
	}
	const md = readFileSync(file, "utf8");
	const links = extractLinks(md);
	const selfHeadings = collectHeadings(md);
	for (const { target } of links) {
		// External URLs
		if (/^[a-z][a-z0-9+.-]*:\/\//i.test(target) || target.startsWith("mailto:")) {
			skippedExternal += 1;
			continue;
		}
		// Pure anchor
		if (target.startsWith("#")) {
			const anchor = target.slice(1);
			if (selfHeadings.slugs.has(anchor) || selfHeadings.anchorIds.has(anchor)) {
				okCount += 1;
			} else {
				brokenCount += 1;
				console.error(
					`BROKEN ${relative(ROOT, file)} -> ${target} (no matching heading/anchor)`,
				);
			}
			continue;
		}
		// File (+ optional anchor)
		const [relPath, anchor] = target.split("#");
		// Strip query string if present
		const cleanPath = relPath.split("?")[0];
		if (!cleanPath) {
			// Empty path but had #; treat as malformed
			brokenCount += 1;
			console.error(`BROKEN ${relative(ROOT, file)} -> ${target} (empty file portion)`);
			continue;
		}
		const abs = resolve(dirname(file), cleanPath);
		let exists = existsSync(abs);
		let isDir = exists && statSync(abs).isDirectory();
		// GitHub treats a directory link as pointing at the README / index; do not flag.
		if (!exists) {
			brokenCount += 1;
			console.error(
				`BROKEN ${relative(ROOT, file)} -> ${target} (missing: ${relative(ROOT, abs)})`,
			);
			continue;
		}
		if (anchor && !isDir) {
			// GitHub's `#L<n>` / `#L<n>-L<m>` syntax on non-markdown source
			// files (.ts, .js, .xml, .css, etc.) is a line-number anchor that
			// GitHub resolves to a highlighted range. Our anchor-collection
			// logic only understands markdown headings and <a id="..."> tags,
			// so accept the GitHub line-range form without opening the file.
			if (!cleanPath.endsWith(".md") && /^L\d+(-L\d+)?$/.test(anchor)) {
				okCount += 1;
				continue;
			}
			const targetHeadings = headingsFor(abs);
			if (!targetHeadings) {
				brokenCount += 1;
				console.error(`BROKEN ${relative(ROOT, file)} -> ${target} (target unreadable)`);
				continue;
			}
			if (targetHeadings.slugs.has(anchor) || targetHeadings.anchorIds.has(anchor)) {
				okCount += 1;
			} else {
				brokenCount += 1;
				console.error(
					`BROKEN ${relative(ROOT, file)} -> ${target} (file OK but anchor #${anchor} not found)`,
				);
			}
			continue;
		}
		okCount += 1;
	}
}

console.log(
	`\nresolved OK: ${okCount}  broken: ${brokenCount}  external (skipped): ${skippedExternal}  files scanned: ${files.length}`,
);
process.exit(brokenCount === 0 ? 0 : 1);
