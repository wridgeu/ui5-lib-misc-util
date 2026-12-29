import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import * as ts from "typescript/ast";
import { api } from "../typescript.mjs";
import { ALLOWED_STATIC_DEMO_EXTENSIONS } from "./build-demo-pages.mjs";
import { checkLlmsArtifacts, checkSourceLink, hasDistTarget } from "./check-llms.mjs";
import { htmlTargets } from "./markdown.mjs";
import { normalizeBase, resolveRepoRefFromBase } from "./versions.mjs";

const SITE_DIST = resolve(import.meta.dirname, "../../site/.vitepress/dist");
const SITE_BASE = normalizeBase(process.env.DOCS_BASE);

/** @param {string} rel */
function isUnexpectedDemoArtifact(rel) {
	const name = basename(rel);
	if (
		rel.startsWith("mockdata/") ||
		rel.includes("/mockdata/") ||
		name === "resources.json" ||
		name.includes("-dbg.")
	) {
		return true;
	}
	return !ALLOWED_STATIC_DEMO_EXTENSIONS.has(extname(name).toLowerCase());
}

/**
 * @param {string} distDir
 * @param {string[]} errors
 */
function checkDemoBundle(distDir, errors) {
	const demoDir = join(distDir, "demo");
	const demoIndex = join(demoDir, "index.html");
	const demoLib = join(demoDir, "resources/ui5/misc/util/library.js");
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
		errors.push(
			"Missing bundled library in static demo: demo/resources/ui5/misc/util/library.js",
		);
	}
	if (existsSync(demoDir)) {
		const leaked = [];
		for (const relPath of globSync("**/*", { cwd: demoDir })) {
			if (!statSync(join(demoDir, relPath)).isFile()) continue;
			const rel = relPath.replaceAll(sep, "/");
			if (isUnexpectedDemoArtifact(rel)) {
				leaked.push(rel);
			}
		}
		if (leaked.length > 0) {
			errors.push(
				`Static demo bundle contains ${leaked.length} unexpected non-runtime artifact(s): ${leaked.slice(0, 5).join(", ")}`,
			);
		}
	}
}

const RAW_GFM_ALERT_RE = /\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/;

const VUE_COMPONENT_NAMES = ["ApiSymbolView", "AudioWaveforms", "MigrationView", "SampleEmbed"];

const LEAKED_VUE_TOKENS = [
	...VUE_COMPONENT_NAMES.map((name) => `&lt;${name}`),
	"&lt;script setup&gt;",
];

const UNRENDERED_VUE_TAGS = VUE_COMPONENT_NAMES.map((name) => `<${name.toLowerCase()}`);

/**
 * @param {string} rel
 * @param {string} html
 * @param {string[]} errors
 * @param {string} base
 * @param {Set<string>} files
 */
function checkHtmlLinks(rel, html, errors, base, files) {
	const repoRef = resolveRepoRefFromBase(base);
	for (const { url, opensNewTab, image } of htmlTargets(html)) {
		if (!url) continue;
		const parsed = URL.parse(url, "https://example.invalid");
		if (!parsed) continue;
		checkSourceLink(parsed.href, rel, repoRef, errors);
		if (/^(?:\.\.\/)+packages\//.test(url)) {
			errors.push(`${rel}: unrewritten relative repo link ${url}`);
		}
		// Root-relative images and links that open a new tab bypass VitePress's router.
		if (!image && !opensNewTab) continue;
		if (!url.startsWith("/") || parsed.origin !== "https://example.invalid") continue;
		if (!parsed.pathname.startsWith(base)) {
			const label = image ? "image src" : "new-tab link";
			errors.push(`${rel}: ${label} ${url} is missing the site base ${base}`);
			continue;
		}
		let path;
		try {
			path = decodeURIComponent(parsed.pathname.slice(base.length));
		} catch {
			errors.push(`${rel}: malformed URL escape in ${url}`);
			continue;
		}
		if (image ? !files.has(path) : !hasDistTarget(files, path)) {
			errors.push(`${rel}: ${image ? "missing image asset" : "broken new-tab link"} ${url}`);
		}
	}
}

/**
 * @param {string} distDir
 * @param {string[]} errors
 * @param {string[]} pages
 * @param {string} base
 */
function checkLocalSearchIndex(distDir, errors, pages, base) {
	const chunks = globSync("assets/chunks/@localSearchIndexroot*.js", { cwd: distDir });
	if (chunks.length !== 1) {
		errors.push(`Local search needs one root index, found ${chunks.length}`);
		return;
	}
	try {
		const routes = readIndexedRoutes(join(distDir, chunks[0]));
		for (const page of pages) {
			if (!page.startsWith("guides/") && !page.startsWith("api/")) continue;
			const path = page.replace(/(?:^|\/)index\.html$/, "/").replace(/\.html$/, "");
			if (!routes.has("/" + path) && !routes.has(base + path)) {
				errors.push(`Local search is missing ${page}`);
			}
		}
	} catch (error) {
		errors.push(`Local search index ${chunks[0]} is unreadable: ${error}`);
	}
}

/** Read VitePress's serialized MiniSearch data without executing the generated chunk.
 * @param {string} file
 */
function readIndexedRoutes(file) {
	using parsed = api.createSourceFile(file, readFileSync(file, "utf8"));
	/** @param {ts.Node} node @returns {string | undefined} */
	function findData(node) {
		if (
			(ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
			node.text.startsWith("{")
		)
			return node.text;
		return node.forEachChild(findData);
	}
	const data = findData(parsed.sourceFile);
	if (!data) throw new Error("Missing serialized search data");
	const index = JSON.parse(data);
	const ids = Object.values(index.documentIds);
	if (ids.length !== index.documentCount) throw new Error("Search document count mismatch");
	return new Set(ids.map((id) => id.split("#", 1)[0]));
}

/**
 * @param {string} rel
 * @param {string} html
 * @param {string[]} errors
 * @param {string} base
 * @param {Set<string>} files
 */
function checkHtmlFile(rel, html, errors, base, files) {
	if (/class="[^"]*\blanguage-mermaid\b/.test(html)) {
		errors.push(`${rel}: contains unrendered Mermaid code block (language-mermaid)`);
	}

	for (const leaked of LEAKED_VUE_TOKENS) {
		if (html.includes(leaked)) {
			errors.push(`${rel}: contains escaped Vue template syntax (${leaked})`);
		}
	}

	const lowerHtml = html.toLowerCase();
	for (const tag of UNRENDERED_VUE_TAGS) {
		if (lowerHtml.includes(tag)) {
			errors.push(`${rel}: contains unrendered Vue custom element (${tag}>)`);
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

	checkHtmlLinks(rel, html, errors, base, files);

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

export function checkSiteBuild(distDir = SITE_DIST, base = SITE_BASE) {
	if (!existsSync(distDir)) {
		throw new Error(
			`Missing built docs directory: ${distDir}. Run "npm run build --workspace=site" first.`,
		);
	}

	const files = new Set(
		globSync("**/*", { cwd: distDir, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) =>
				relative(distDir, join(entry.parentPath, entry.name)).replaceAll(sep, "/"),
			),
	);
	const htmlFiles = [...files]
		.filter((file) => file.endsWith(".html") && !file.startsWith("demo/"))
		.toSorted();
	/** @type {string[]} */
	const errors = [];
	let htmlFilesChecked = 0;
	let mermaidRenderedCount = 0;
	let apiPagesChecked = 0;

	for (const rel of htmlFiles) {
		htmlFilesChecked++;

		const { mermaidCount, isApiPage } = checkHtmlFile(
			rel,
			readFileSync(join(distDir, rel), "utf8"),
			errors,
			base,
			files,
		);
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
	checkLocalSearchIndex(distDir, errors, htmlFiles, base);
	errors.push(...checkLlmsArtifacts(distDir, base, files));

	return {
		ok: errors.length === 0,
		errors,
		htmlFilesChecked,
		mermaidRenderedCount,
		apiPagesChecked,
	};
}

if (import.meta.main) {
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
