#!/usr/bin/env node
// Build `packages/demo-app` as a self-contained static bundle for GitHub Pages
// embedding under `site/public/demo/`, bootstrapping OpenUI5 from the evergreen
// public OpenUI5 CDN and bundling `ui5.misc.util` directly.

import {
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { execSync } from "node:child_process";

const ROOT = resolve(import.meta.dirname, "../..");
const DEMO_DIR = resolve(ROOT, "packages/demo-app");
const DEMO_DIST = resolve(DEMO_DIR, "dist");
const TARGET_DIR = resolve(ROOT, "site/public/demo");
// Evergreen OpenUI5 CDN: version-pinned non-LTS URLs (e.g. /1.140.0/) are retired
// from sdk.openui5.org over time and return 404.
const OPENUI5_CDN = "https://sdk.openui5.org/resources/sap-ui-core.js";

// Omit debug copies (including compound UI5 suffixes like `*-dbg.controller.js`),
// sourcemaps, and raw LESS sources from the static GitHub Pages bundle — they are
// never loaded by embedded docs iframes and account for ~70% of the build output
// copied into every versioned gh-pages snapshot.
const EXCLUDED_STATIC_ASSET_RE = /(?:-dbg(?:\.[^./\\]+)*\.js|\.map|\.less)$/;

/** @param {string} filePath */
export function isExcludedStaticDemoAsset(filePath) {
	return EXCLUDED_STATIC_ASSET_RE.test(filePath);
}

/**
 * Recursively remove empty directories left behind after filtering out `.less`-only
 * theme subdirectories during `cpSync`.
 *
 * @param {string} dir
 * @returns {boolean} `true` if `dir` was empty and removed
 */
export function pruneEmptyDirs(dir) {
	let remaining = 0;
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (entry.isDirectory()) {
			if (!pruneEmptyDirs(join(dir, entry.name))) remaining += 1;
		} else {
			remaining += 1;
		}
	}
	if (remaining === 0) {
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
	// prebuild is needed.
	execSync("npx ui5 build --clean-dest --include-dependency ui5.misc.util --loglevel warn", {
		cwd: DEMO_DIR,
		stdio: "inherit",
	});

	rmSync(TARGET_DIR, { recursive: true, force: true });
	mkdirSync(TARGET_DIR, { recursive: true });
	cpSync(DEMO_DIST, TARGET_DIR, {
		recursive: true,
		filter: (src) => !isExcludedStaticDemoAsset(src),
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

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
	main();
}
