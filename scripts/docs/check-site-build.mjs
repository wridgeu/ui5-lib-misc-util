import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SITE_DIST = resolve(import.meta.dirname, "../../site/.vitepress/dist");

function walkHtml(dir) {
	const results = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const fullPath = join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkHtml(fullPath));
		} else if (entry.name.endsWith(".html")) {
			results.push(fullPath);
		}
	}
	return results;
}

function checkDemoBundle(distDir, errors) {
	const demoIndex = join(distDir, "demo/index.html");
	const demoLib = join(distDir, "demo/resources/ui5/misc/util/library.js");
	if (!existsSync(demoIndex)) {
		errors.push("Missing static demo bundle entry: demo/index.html");
	} else {
		const demoHtml = readFileSync(demoIndex, "utf8");
		if (
			!demoHtml.includes('id="sap-ui-bootstrap"') ||
			!demoHtml.includes("https://sdk.openui5.org/resources/sap-ui-core.js")
		) {
			errors.push("demo/index.html is missing the evergreen OpenUI5 CDN bootstrap script");
		}
	}
	if (!existsSync(demoLib)) {
		errors.push("Missing bundled library in static demo: demo/resources/ui5/misc/util/library.js");
	}
}

const RAW_GFM_ALERT_RE = /\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/;

const LEAKED_VUE_TOKENS = [
	"&lt;ApiSymbolView",
	"&lt;MigrationView",
	"&lt;SampleEmbed",
	"&lt;script setup&gt;",
];

function checkHtmlFile(rel, html, errors) {
	if (/class="[^"]*\blanguage-mermaid\b/.test(html)) {
		errors.push(`${rel}: contains unrendered Mermaid code block (language-mermaid)`);
	}

	for (const leaked of LEAKED_VUE_TOKENS) {
		if (html.includes(leaked)) {
			errors.push(`${rel}: contains escaped Vue template syntax (${leaked})`);
		}
	}

	const rawAlertMatch = RAW_GFM_ALERT_RE.exec(html);
	if (rawAlertMatch) {
		errors.push(
			`${rel}: contains unrendered GFM alert token (${rawAlertMatch[0]}); check for duplicate or malformed "> [!..." lines`,
		);
	}

	if (html.includes("&lt;kbd&gt;")) {
		errors.push(
			`${rel}: contains escaped &lt;kbd&gt; tag (keep <kbd> in docs/ Markdown guides, not TypeScript JSDoc where HTML is disabled)`,
		);
	}

	const isApiPage = rel.startsWith("api/") && rel !== "api/index.html";
	if (isApiPage && (!html.includes("sdk-code-block") || !html.includes('class="copy"'))) {
		errors.push(`${rel}: API page missing rendered VitePress code block / copy button`);
	}

	const mermaidMatches = html.match(/<div class="sdk-mermaid pele"[^>]*><svg\b/g);
	return {
		mermaidCount: mermaidMatches ? mermaidMatches.length : 0,
		isApiPage,
	};
}

export function checkSiteBuild(distDir = SITE_DIST) {
	if (!existsSync(distDir)) {
		throw new Error(
			`Missing built docs directory: ${distDir}. Run "npm run build --workspace=site" first.`,
		);
	}

	const htmlFiles = walkHtml(distDir);
	const errors = [];
	let htmlFilesChecked = 0;
	let mermaidRenderedCount = 0;
	let apiPagesChecked = 0;

	for (const file of htmlFiles) {
		const rel = relative(distDir, file).replace(/\\/g, "/");
		if (rel.startsWith("demo/")) continue;
		htmlFilesChecked++;

		const { mermaidCount, isApiPage } = checkHtmlFile(rel, readFileSync(file, "utf8"), errors);
		mermaidRenderedCount += mermaidCount;
		if (isApiPage) apiPagesChecked++;
	}

	if (mermaidRenderedCount === 0) {
		errors.push(
			'Expected at least one rendered Mermaid SVG (<div class="sdk-mermaid pele"><svg...), found 0',
		);
	}
	if (apiPagesChecked === 0) {
		errors.push("Expected built API reference pages under api/, found 0");
	}

	checkDemoBundle(distDir, errors);

	return {
		ok: errors.length === 0,
		errors,
		htmlFilesChecked,
		mermaidRenderedCount,
		apiPagesChecked,
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const result = checkSiteBuild();
	if (!result.ok) {
		console.error("check-site-build: FAILED");
		for (const err of result.errors) {
			console.error(`  - ${err}`);
		}
		process.exit(1);
	}
	console.log(
		`check-site-build: OK (${result.htmlFilesChecked} HTML files, ${result.mermaidRenderedCount} Mermaid SVGs, ${result.apiPagesChecked} API pages)`,
	);
}
