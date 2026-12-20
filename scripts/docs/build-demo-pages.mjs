#!/usr/bin/env node
// Build `packages/demo-app` as a self-contained static bundle for GitHub Pages
// embedding under `site/public/demo/`, bootstrapping OpenUI5 from the evergreen
// public OpenUI5 CDN and bundling `ui5.misc.util` directly.

import {
	cpSync,
	existsSync,
	globSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { resolvePackageBin } from "../npm-workspace-env.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const DEMO_DIR = resolve(ROOT, "packages/demo-app");
const DEMO_DIST = resolve(DEMO_DIR, "dist");
const TARGET_DIR = resolve(ROOT, "site/public/demo");
// Evergreen OpenUI5 CDN: version-pinned non-LTS URLs (e.g. /1.140.0/) are retired
// from sdk.openui5.org over time and return 404.
const OPENUI5_CDN = "https://sdk.openui5.org/resources/sap-ui-core.js";

/**
 * Runtime file extensions allowed in the static GitHub Pages demo bundle.
 * Everything else (`.map`, `.less`, `.ts`, `.d.ts`, etc.) is excluded by default.
 */
export const ALLOWED_STATIC_DEMO_EXTENSIONS = new Set([
	".html",
	".js",
	".css",
	".xml",
	".json",
	".properties",
	".wav",
	".svg",
	".png",
	".ico",
	".woff2",
]);

/**
 * Read every UI5 `resources.json` manifest emitted by `--include-task=generateResourcesJson`
 * under `distDir` and return the set of resolved file paths to exclude from the static
 * bundle: every entry UI5 itself marks `isDebug: true` (including `-dbg.js`,
 * `-dbg.controller.js`, `-dbg.js.map`, etc.) plus the `resources.json` manifests themselves.
 *
 * @param {string} distDir
 * @returns {Set<string>}
 */
export function collectExcludedFromResourcesJson(distDir) {
	const root = resolve(distDir);
	const manifests = globSync("**/resources.json", { cwd: root });
	if (manifests.length === 0) {
		throw new Error(
			`build-demo-pages: no resources.json manifests found in ${root} (expected --include-task=generateResourcesJson)`,
		);
	}
	const excluded = new Set();
	for (const relManifest of manifests) {
		const manifestPath = resolve(root, relManifest);
		const manifestDir = dirname(manifestPath);
		excluded.add(manifestPath);
		const parsed = JSON.parse(readFileSync(manifestPath, "utf8"));
		for (const entry of parsed.resources ?? []) {
			if (entry?.isDebug && typeof entry.name === "string") {
				const target = resolve(manifestDir, entry.name);
				const rel = relative(manifestDir, target);
				if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
					throw new Error(
						`build-demo-pages: resources.json entry "${entry.name}" escapes ${manifestDir}`,
					);
				}
				excluded.add(target);
			}
		}
	}
	return excluded;
}

/**
 * Build a `cpSync` filter for `distDir` that keeps only runtime assets:
 * skips UI5 `isDebug: true` files and `resources.json` manifests, and enforces
 * `ALLOWED_STATIC_DEMO_EXTENSIONS` on all files.
 *
 * @param {string} distDir
 * @returns {(src: string) => boolean}
 */
export function createStaticDemoFilter(distDir) {
	const excluded = collectExcludedFromResourcesJson(distDir);
	return (src) => {
		const resolved = resolve(src);
		if (statSync(resolved).isDirectory()) return true;
		if (excluded.has(resolved)) return false;
		return ALLOWED_STATIC_DEMO_EXTENSIONS.has(extname(resolved).toLowerCase());
	};
}

/**
 * Recursively remove empty subdirectories left behind after filtering out `.less`-only
 * theme folders during `cpSync` (never removes the root `dir` itself).
 *
 * @param {string} dir
 * @param {boolean} [isRoot=true]
 * @returns {boolean} `true` if `dir` was empty and removed
 */
export function pruneEmptyDirs(dir, isRoot = true) {
	let remaining = 0;
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (entry.isDirectory()) {
			if (!pruneEmptyDirs(join(dir, entry.name), false)) remaining += 1;
		} else {
			remaining += 1;
		}
	}
	if (!isRoot && remaining === 0) {
		rmdirSync(dir);
		return true;
	}
	return false;
}

/** @param {string} content @param {string} search @param {string} replacement @param {string} label */
function replaceRequired(content, search, replacement, label) {
	if (!content.includes(search)) {
		throw new Error(`build-demo-pages: expected ${label} (${search}) in demo index.html`);
	}
	return content.replace(search, replacement);
}

function main() {
	const ifMissing = process.argv.includes("--if-missing");
	const targetIndex = resolve(TARGET_DIR, "index.html");
	if (
		ifMissing &&
		existsSync(targetIndex) &&
		existsSync(resolve(TARGET_DIR, "resources/ui5/misc/util/library.js")) &&
		readFileSync(targetIndex, "utf8").includes(OPENUI5_CDN)
	) {
		console.log("build-demo-pages: existing static demo bundle found, skipping rebuild.");
		return;
	}

	// ui5 build with --include-dependency ui5.misc.util builds ui5.misc.util directly
	// from packages/lib/src (ignoring packages/lib/dist), so no separate library
	// prebuild is needed. Including generateResourcesJson lets us read UI5's own
	// `isDebug: true` classification instead of hand-rolling filename regexes.
	execFileSync(
		process.execPath,
		[
			resolvePackageBin("@ui5/cli", "ui5", DEMO_DIR),
			"build",
			"--clean-dest",
			"--include-dependency",
			"ui5.misc.util",
			"--include-task=generateResourcesJson",
			"--loglevel",
			"warn",
		],
		{
			cwd: DEMO_DIR,
			stdio: "inherit",
		},
	);

	rmSync(TARGET_DIR, { recursive: true, force: true });
	mkdirSync(TARGET_DIR, { recursive: true });
	cpSync(DEMO_DIST, TARGET_DIR, {
		recursive: true,
		filter: createStaticDemoFilter(DEMO_DIST),
	});
	pruneEmptyDirs(TARGET_DIR);

	let html = readFileSync(targetIndex, "utf8");
	html = replaceRequired(
		html,
		'src="resources/sap-ui-core.js"',
		`src="${OPENUI5_CDN}"`,
		"OpenUI5 bootstrap script src",
	);
	html = replaceRequired(
		html,
		'data-sap-ui-resource-roots=\'{ "demo.util.app": "./" }\'',
		'data-sap-ui-resource-roots=\'{ "demo.util.app": "./", "ui5.misc.util": "./resources/ui5/misc/util/" }\'',
		"data-sap-ui-resource-roots attribute",
	);
	writeFileSync(targetIndex, html, "utf8");

	console.log(`build-demo-pages: built static demo bundle into site/public/demo/`);
}

if (import.meta.main) {
	main();
}
