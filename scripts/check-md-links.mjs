#!/usr/bin/env node
// Validate markdown links and repo-internal GitHub URLs across the repo.
// - Local file references: must exist on disk (relative to the .md file).
// - Repo-internal GitHub URLs (blob/main/..., tree/main/...): mapped back to
//   local repo paths and validated for existence and heading anchors (including
//   in packages/demo-app/webapp XML views and i18n properties).
// - Anchor references (#foo): must match a heading in the target file, using
//   GitHub's slug rules (lowercase, spaces -> hyphens, strip punctuation, drop
//   characters like / and `).
// - Other HTTP(S) URLs: not checked (too expensive, intentionally out of scope).
//
// Usage: node scripts/check-md-links.mjs [...md files]
// Exits non-zero on any broken link.

import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, relative, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { markdown, markdownTargets } from "./docs/markdown.mjs";
import { SKILL_PATH, SOURCE_PREFIXES } from "./docs/versions.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const argv = process.argv.slice(2);

const REPO_URL_PREFIXES = SOURCE_PREFIXES.map((prefix) => prefix + "main/");
const REPO_URL_RE = new RegExp(
	String.raw`(?:${REPO_URL_PREFIXES.map(RegExp.escape).join("|")})([^\s"'<>)]+)`,
	"g",
);

// Published or installed outside this repo (npmjs.com, ~/.agents/skills/),
// where repo-relative links 404.
const STANDALONE_DOCS = new Set([
	resolve(ROOT, "packages/lib/README.md"),
	resolve(ROOT, SKILL_PATH),
]);

/**
 * @param {string[]} patterns
 */
function gitLsFiles(patterns) {
	return execFileSync("git", ["ls-files", "-co", "--exclude-standard", ...patterns], {
		cwd: ROOT,
		encoding: "utf8",
	})
		.split(/\r?\n/)
		.filter(Boolean)
		.map((p) => resolve(ROOT, p));
}

function listDemoLinkFiles() {
	return gitLsFiles(["packages/demo-app/webapp"]).filter(
		(p) => p.endsWith(".xml") || p.endsWith(".properties"),
	);
}

/** @type {Map<string, ReturnType<typeof markdownTargets>>} */
const cache = new Map();
/** @param {string} absFile */
function readMarkdown(absFile) {
	const cached = cache.get(absFile);
	if (cached) return cached;
	const targets = markdownTargets(markdown.parse(readFileSync(absFile, "utf8"), {}));
	cache.set(absFile, targets);
	return targets;
}

/**
 * @param {string} target
 */
function stripRepoUrlPrefix(target) {
	for (const prefix of REPO_URL_PREFIXES) {
		if (target.startsWith(prefix)) {
			return target.slice(prefix.length);
		}
	}
	return null;
}

let brokenCount = 0;
let okCount = 0;
let skippedExternal = 0;

/**
 * @param {string} file
 * @param {string} target
 * @param {string} reason
 */
function reportBroken(file, target, reason) {
	brokenCount += 1;
	console.error(`BROKEN ${relative(ROOT, file)} -> ${target} (${reason})`);
}

/**
 * @param {string} file
 * @param {string} target
 * @param {string} baseDir
 * @param {string} relPart
 */
function validateFileTarget(file, target, baseDir, relPart) {
	const [rawPath, rawAnchor] = relPart.split("#");
	const cleanPath = rawPath.split("?")[0];
	if (!cleanPath) {
		reportBroken(file, target, "empty file portion");
		return;
	}
	let path;
	let anchor;
	try {
		path = decodeURIComponent(cleanPath);
		anchor = rawAnchor && decodeURIComponent(rawAnchor);
	} catch {
		reportBroken(file, target, "malformed URL escape");
		return;
	}
	const abs = resolve(baseDir, path);
	if (!existsSync(abs)) {
		reportBroken(file, target, `missing: ${relative(ROOT, abs)}`);
		return;
	}
	// GitHub treats a directory link as pointing at the README / index; do not flag.
	if (!anchor || statSync(abs).isDirectory()) {
		okCount += 1;
		return;
	}
	// GitHub's `#L<n>` / `#L<n>-L<m>` syntax on non-markdown source files.
	if (!cleanPath.endsWith(".md") && /^L\d+(-L\d+)?$/.test(anchor)) {
		okCount += 1;
		return;
	}
	if (readMarkdown(abs).anchors.has(anchor)) {
		okCount += 1;
	} else {
		reportBroken(file, target, `file OK but anchor #${anchor} not found`);
	}
}

/**
 * @param {string} file
 * @param {string} target
 * @param {Set<string>} anchors
 */
function checkMarkdownLink(file, target, anchors) {
	const repoRelPath = stripRepoUrlPrefix(target);
	if (repoRelPath !== null) {
		validateFileTarget(file, target, ROOT, repoRelPath);
		return;
	}
	if (/^[a-z][a-z0-9+.-]*:\/\//i.test(target) || target.startsWith("mailto:")) {
		skippedExternal += 1;
		return;
	}
	if (target.startsWith("#")) {
		let anchor;
		try {
			anchor = decodeURIComponent(target.slice(1));
		} catch {
			reportBroken(file, target, "malformed URL escape");
			return;
		}
		if (anchors.has(anchor)) {
			okCount += 1;
		} else {
			reportBroken(file, target, "no matching heading/anchor");
		}
		return;
	}
	if (STANDALONE_DOCS.has(file)) {
		reportBroken(
			file,
			target,
			"relative link breaks outside this repository; use an absolute GitHub URL",
		);
		return;
	}
	validateFileTarget(file, target, dirname(file), target);
}

const SITE_DIR = resolve(ROOT, "site");
const ARCHIVE_DIR = resolve(ROOT, "docs/archive");

const files =
	argv.length > 0
		? argv.map((p) => resolve(p))
		: [
				// VitePress validates its own route links under `site/` during `npm run build:docs`,
				// and `docs/archive/` holds historical plans/specs excluded from active doc gates.
				...gitLsFiles(["*.md"]).filter(
					(p) =>
						!p.startsWith(`${SITE_DIR}${sep}`) && !p.startsWith(`${ARCHIVE_DIR}${sep}`),
				),
				...listDemoLinkFiles(),
			];
for (const file of files) {
	if (!existsSync(file)) {
		console.error(`SKIP ${file}: does not exist`);
		continue;
	}
	if (file.endsWith(".md")) {
		const { links, anchors } = readMarkdown(file);
		for (const target of links) checkMarkdownLink(file, target, anchors);
	} else {
		const text = readFileSync(file, "utf8");
		for (const m of text.matchAll(REPO_URL_RE)) {
			validateFileTarget(file, m[0], ROOT, m[1]);
		}
	}
}

console.log(
	`\nresolved OK: ${okCount}  broken: ${brokenCount}  external (skipped): ${skippedExternal}  files scanned: ${files.length}`,
);
process.exit(brokenCount === 0 ? 0 : 1);
