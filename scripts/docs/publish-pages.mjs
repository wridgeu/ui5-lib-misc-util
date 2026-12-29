#!/usr/bin/env node
// Assemble and update a multi-version GitHub Pages tree (`gh-pages` branch).
// Keeps immutable `/vX.Y.Z/` release snapshots alongside `/next/`, updates
// `/versions.json`, and writes lightweight redirect pages at `/` and `/latest/`.
//
// Usage:
//   node scripts/docs/publish-pages.mjs --check-tag <vX.Y.Z>
//   node scripts/docs/publish-pages.mjs --pages-dir <dir> --dist-dir <dir> --version <next|vX.Y.Z> [--base-path /ui5-lib-misc-util]

import {
	cpSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { compareSemverDesc, isReleaseTag, PROJECT_BASE } from "./versions.mjs";

const DEFAULT_BASE_PATH = PROJECT_BASE.replace(/\/$/, "");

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
 * Keep the two root files together. An older release can predate the
 * generator, and a replacement snapshot can remove the last usable pair.
 * @param {string} pagesDir @param {string[]} candidates Stable tags newest first, then next.
 */
function mirrorLlmsFiles(pagesDir, candidates) {
	const names = ["llms.txt", "llms-full.txt"];
	const source = candidates.find((dir) =>
		names.every((name) => {
			const path = resolve(pagesDir, dir, name);
			return (
				statSync(path, { throwIfNoEntry: false })?.isFile() &&
				readFileSync(path, "utf8").trim()
			);
		}),
	);
	for (const name of names) {
		const target = resolve(pagesDir, name);
		if (source) cpSync(resolve(pagesDir, source, name), target);
		else rmSync(target, { force: true });
	}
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
	if (version !== "next" && !isReleaseTag(version)) {
		throw new Error(
			`Invalid version "${version}": expected "next" or a semver tag like "v0.1.0"`,
		);
	}
	const basePath = (options.basePath ?? DEFAULT_BASE_PATH).replace(/\/$/, "");

	mkdirSync(pagesDir, { recursive: true });
	writeFileSync(resolve(pagesDir, ".nojekyll"), "", "utf8");

	const versionDir = resolve(pagesDir, version);
	rmSync(versionDir, { recursive: true, force: true });
	cpSync(distDir, versionDir, { recursive: true });

	const manifest = readManifest(pagesDir);
	const existingTags = new Set(manifest.versions.map((v) => v.tag));
	existingTags.add(version === "next" ? "main" : version);

	const stableTags = [...existingTags].filter(isReleaseTag).toSorted(compareSemverDesc);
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

	mirrorLlmsFiles(pagesDir, existingTags.has("main") ? [...stableTags, "next"] : stableTags);

	return nextManifest;
}

function main() {
	const { values } = parseArgs({
		options: {
			"check-tag": { type: "string" },
			"pages-dir": { type: "string" },
			"dist-dir": { type: "string" },
			version: { type: "string" },
			"base-path": { type: "string", default: DEFAULT_BASE_PATH },
		},
	});
	const tag = values["check-tag"];
	if (tag !== undefined) {
		if (!isReleaseTag(tag)) {
			console.error("Expected a release tag like v0.1.0");
			process.exitCode = 1;
		}
		return;
	}

	const pagesDir = values["pages-dir"];
	const distDir = values["dist-dir"];
	const version = values.version;
	const basePath = values["base-path"] || DEFAULT_BASE_PATH;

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
