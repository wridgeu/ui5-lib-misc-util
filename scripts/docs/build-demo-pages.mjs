#!/usr/bin/env node
// Build `packages/demo-app` as a self-contained static bundle for GitHub Pages
// embedding under `site/public/demo/`, bootstrapping OpenUI5 from the evergreen
// public OpenUI5 CDN and bundling `ui5.misc.util` directly.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";

const ROOT = resolve(import.meta.dirname, "../..");
const DEMO_DIR = resolve(ROOT, "packages/demo-app");
const DEMO_DIST = resolve(DEMO_DIR, "dist");
const TARGET_DIR = resolve(ROOT, "site/public/demo");
// Evergreen OpenUI5 CDN: version-pinned non-LTS URLs (e.g. /1.140.0/) are retired
// from sdk.openui5.org over time and return 404.
const OPENUI5_CDN = "https://sdk.openui5.org/resources/sap-ui-core.js";
const IF_MISSING = process.argv.includes("--if-missing");

if (
	IF_MISSING &&
	existsSync(resolve(TARGET_DIR, "index.html")) &&
	existsSync(resolve(TARGET_DIR, "resources/ui5/misc/util/library.js"))
) {
	console.log("build-demo-pages: existing static demo bundle found, skipping rebuild.");
	process.exit(0);
}

/** @param {string} content @param {string} search @param {string} replacement @param {string} label */
function replaceRequired(content, search, replacement, label) {
	if (!content.includes(search)) {
		throw new Error(`build-demo-pages: expected ${label} (${search}) in demo index.html`);
	}
	return content.replace(search, replacement);
}

// Ensure the library is built first so ui5 build can bundle ui5.misc.util
if (!existsSync(resolve(ROOT, "packages/lib/dist/resources/ui5/misc/util/library.js"))) {
	execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
}

execSync("npx ui5 build --include-dependency ui5.misc.util", {
	cwd: DEMO_DIR,
	stdio: "inherit",
});

rmSync(TARGET_DIR, { recursive: true, force: true });
mkdirSync(TARGET_DIR, { recursive: true });
cpSync(DEMO_DIST, TARGET_DIR, { recursive: true });

const indexHtmlPath = resolve(TARGET_DIR, "index.html");
let html = readFileSync(indexHtmlPath, "utf8");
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
writeFileSync(indexHtmlPath, html, "utf8");

console.log(`build-demo-pages: built static demo bundle into site/public/demo/`);
