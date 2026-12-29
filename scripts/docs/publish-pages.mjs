#!/usr/bin/env node
// Assemble and update a multi-version GitHub Pages tree (`gh-pages` branch).
// Keeps immutable `/vX.Y.Z/` release snapshots alongside `/next/`, updates
// `/versions.json`, and writes lightweight redirect pages at `/` and `/latest/`.
//
// Usage:
//   node scripts/docs/publish-pages.mjs --pages-dir <dir> --dist-dir <dir> --version <next|vX.Y.Z> [--base-path /ui5-lib-misc-util]

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

const SEMVER_TAG_RE = /^v(\d+)\.(\d+)\.(\d+)$/;

/** @param {string} tag */
function parseSemverTag(tag) {
	const m = SEMVER_TAG_RE.exec(tag);
	return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** @param {string} a @param {string} b */
export function compareSemverDesc(a, b) {
	const pa = parseSemverTag(a);
	const pb = parseSemverTag(b);
	if (!pa || !pb) return a.localeCompare(b);
	for (let i = 0; i < 3; i += 1) {
		if (pa[i] !== pb[i]) return pb[i] - pa[i];
	}
	return 0;
}

/** @param {string} value */
function escapeHtml(value) {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

/** @param {string} value */
function escapeInlineScriptJson(value) {
	return JSON.stringify(value).replaceAll("<", "\\u003c");
}

/** @param {string} targetUrl */
export function buildRedirectHtml(targetUrl) {
	const escapedUrl = escapeHtml(targetUrl);
	const scriptUrl = escapeInlineScriptJson(targetUrl);
	return `<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8" />
	<meta http-equiv="refresh" content="0; url=${escapedUrl}" />
	<link rel="canonical" href="${escapedUrl}" />
	<title>Redirecting to ${escapedUrl}</title>
	<script>window.location.replace(${scriptUrl});</script>
</head>
<body>
	<p>Redirecting to <a href="${escapedUrl}">${escapedUrl}</a>…</p>
</body>
</html>
`;
}

/** @typedef {{label:string, path:string, tag:string, prerelease?:boolean}} PageVersion */

/** @param {string} pagesDir @returns {{ latest: string | null, versions: PageVersion[] }} */
function readManifest(pagesDir) {
	const path = resolve(pagesDir, "versions.json");
	if (!existsSync(path)) return { latest: null, versions: [] };
	return JSON.parse(readFileSync(path, "utf8"));
}

/**
 * Update a `gh-pages` checkout directory with a newly built docs snapshot.
 *
 * @param {{ pagesDir: string, distDir: string, version: string, basePath?: string }} options
 */
export function updatePagesTree(options) {
	const pagesDir = resolve(options.pagesDir);
	const distDir = resolve(options.distDir);
	const version = options.version;
	if (version !== "next" && parseSemverTag(version) === null) {
		throw new Error(
			`Invalid version "${version}": expected "next" or a semver tag like "v0.1.0"`,
		);
	}
	const basePath = (options.basePath ?? "/ui5-lib-misc-util").replace(/\/$/, "");

	mkdirSync(pagesDir, { recursive: true });
	writeFileSync(resolve(pagesDir, ".nojekyll"), "", "utf8");

	const versionDir = resolve(pagesDir, version);
	rmSync(versionDir, { recursive: true, force: true });
	cpSync(distDir, versionDir, { recursive: true });

	const manifest = readManifest(pagesDir);
	const existingTags = new Set(manifest.versions.map((v) => v.tag));
	existingTags.add(version === "next" ? "main" : version);

	const stableTags = [...existingTags]
		.filter((t) => parseSemverTag(t) !== null)
		.toSorted(compareSemverDesc);
	const latest = stableTags[0] ?? null;

	/** @type {PageVersion[]} */
	const versions = stableTags.map((tag) => ({
		label: tag === latest ? `${tag} (latest)` : tag,
		path: `${basePath}/${tag}/`,
		tag,
	}));
	if (existingTags.has("main")) {
		versions.push({
			label: "next (main)",
			path: `${basePath}/next/`,
			tag: "main",
			prerelease: true,
		});
	}

	const nextManifest = { latest, versions };
	writeFileSync(
		resolve(pagesDir, "versions.json"),
		`${JSON.stringify(nextManifest, null, 2)}\n`,
		"utf8",
	);

	const defaultTarget = `${basePath}/${latest ?? "next"}/`;
	const redirectHtml = buildRedirectHtml(defaultTarget);
	writeFileSync(resolve(pagesDir, "index.html"), redirectHtml, "utf8");
	mkdirSync(resolve(pagesDir, "latest"), { recursive: true });
	writeFileSync(resolve(pagesDir, "latest/index.html"), redirectHtml, "utf8");

	// Mirror the newest stable release that ships both `llms.txt` and `llms-full.txt`
	// to the Pages root, falling back to `next/` when older releases predate them.
	const llmsCandidates = [...stableTags, ...(existingTags.has("main") ? ["next"] : [])];
	const llmsSourceDir = llmsCandidates
		.map((dir) => resolve(pagesDir, dir))
		.find(
			(dir) =>
				existsSync(resolve(dir, "llms.txt")) && existsSync(resolve(dir, "llms-full.txt")),
		);
	if (llmsSourceDir) {
		for (const fileName of ["llms.txt", "llms-full.txt"]) {
			cpSync(resolve(llmsSourceDir, fileName), resolve(pagesDir, fileName));
		}
	}

	return nextManifest;
}

function main() {
	const { values } = parseArgs({
		options: {
			"pages-dir": { type: "string" },
			"dist-dir": { type: "string" },
			version: { type: "string" },
			"base-path": { type: "string", default: "/ui5-lib-misc-util" },
		},
	});
	const pagesDir = values["pages-dir"];
	const distDir = values["dist-dir"];
	const version = values.version;
	const basePath = values["base-path"] || "/ui5-lib-misc-util";

	if (!pagesDir || !distDir || !version) {
		console.error(
			"Usage: node scripts/docs/publish-pages.mjs --pages-dir <dir> --dist-dir <dir> --version <next|vX.Y.Z> [--base-path /ui5-lib-misc-util]",
		);
		process.exit(1);
	}

	const manifest = updatePagesTree({ pagesDir, distDir, version, basePath });
	console.log(
		`publish-pages: updated ${version} (latest=${manifest.latest ?? "none"}, total=${manifest.versions.length})`,
	);
}

if (import.meta.main) {
	main();
}
