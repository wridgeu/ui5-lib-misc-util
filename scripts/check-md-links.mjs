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

const ROOT = resolve(import.meta.dirname, "..");
const argv = process.argv.slice(2);

const REPO_URL_PREFIXES = [
	"https://github.com/wridgeu/ui5-lib-misc-util/blob/main/",
	"https://github.com/wridgeu/ui5-lib-misc-util/tree/main/",
];
const REPO_URL_RE =
	/https:\/\/github\.com\/wridgeu\/ui5-lib-misc-util\/(?:blob|tree)\/main\/([^\s"'<>)]+)/g;

// Published or installed outside this repo (npmjs.com, ~/.agents/skills/),
// where repo-relative links 404.
const STANDALONE_DOCS = new Set([
	resolve(ROOT, "packages/lib/README.md"),
	resolve(ROOT, "skills/ui5-lib-misc-util/SKILL.md"),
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

/**
 * @param {string} heading
 */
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

/**
 * @param {string} md
 */
function collectHeadings(md) {
	const slugs = new Set();
	const anchorIds = new Set();
	const seen = new Map(); // base slug -> count, for github's -1/-2 duplicate handling
	const lines = md.split(/\r?\n/);
	let inFence = false;
	for (const line of lines) {
		if (line.startsWith("```")) {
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

/**
 * @param {string} md
 */
function stripCode(md) {
	// Remove fenced code blocks and inline code so links inside aren't parsed.
	return md.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
}

// Inline markdown links [text](target), excluding images ![alt](src),
// plus raw HTML <a href="target"> tags (e.g. badge headers).
// `[^\]]*` allows links whose label was solely inline code stripped by `stripCode`.
const LINK_RE = /(?<!!)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const HTML_HREF_RE = /<a\b[^>]*\bhref\s*=\s*"([^"]+)"/gi;

/**
 * @param {string} md
 */
function extractLinks(md) {
	const stripped = stripCode(md);
	const links = [];
	for (const m of stripped.matchAll(LINK_RE)) {
		links.push(m[2]);
	}
	for (const m of stripped.matchAll(HTML_HREF_RE)) {
		links.push(m[1]);
	}
	return links;
}

const cache = new Map();
/**
 * @param {string} absFile
 */
function headingsFor(absFile) {
	if (cache.has(absFile)) return cache.get(absFile);
	const h = collectHeadings(readFileSync(absFile, "utf8"));
	cache.set(absFile, h);
	return h;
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
	const [rawPath, anchor] = relPart.split("#");
	const cleanPath = rawPath.split("?")[0];
	if (!cleanPath) {
		reportBroken(file, target, "empty file portion");
		return;
	}
	const abs = resolve(baseDir, cleanPath);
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
	const targetHeadings = headingsFor(abs);
	if (targetHeadings.slugs.has(anchor) || targetHeadings.anchorIds.has(anchor)) {
		okCount += 1;
	} else {
		reportBroken(file, target, `file OK but anchor #${anchor} not found`);
	}
}

/**
 * @param {string} file
 * @param {string} target
 * @param {ReturnType<typeof collectHeadings>} selfHeadings
 */
function checkMarkdownLink(file, target, selfHeadings) {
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
		const anchor = target.slice(1);
		if (selfHeadings.slugs.has(anchor) || selfHeadings.anchorIds.has(anchor)) {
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
	const text = readFileSync(file, "utf8");
	if (file.endsWith(".md")) {
		const selfHeadings = collectHeadings(text);
		for (const target of extractLinks(text)) {
			checkMarkdownLink(file, target, selfHeadings);
		}
	} else {
		for (const m of text.matchAll(REPO_URL_RE)) {
			validateFileTarget(file, m[0], ROOT, m[1]);
		}
	}
}

console.log(
	`\nresolved OK: ${okCount}  broken: ${brokenCount}  external (skipped): ${skippedExternal}  files scanned: ${files.length}`,
);
process.exit(brokenCount === 0 ? 0 : 1);
