import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import { ALLOWED_STATIC_DEMO_EXTENSIONS } from "./build-demo-pages.mjs";
import { checkLlmsArtifacts, checkSourceLink, hasDistTarget } from "./check-llms.mjs";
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

/** Verifies that every root-relative `<img src>` carries `base` and resolves to a real file in `distDir`. */
/**
 * @param {string} rel
 * @param {string} html
 * @param {string[]} errors
 * @param {string} base
 * @param {string} distDir
 */
function checkLocalImageAssets(rel, html, errors, base, distDir) {
	for (const [, src] of html.matchAll(/<img\b[^>]*\bsrc="(\/[^"]*)"/g)) {
		if (src.startsWith("//")) continue;
		const cleanSrc = src.split(/[?#]/, 1)[0];
		if (!cleanSrc.startsWith(base)) {
			errors.push(`${rel}: image src ${src} is missing the site base ${base}`);
			continue;
		}
		const rawRel = cleanSrc.slice(base.length);
		let assetRel = rawRel;
		try {
			assetRel = decodeURIComponent(rawRel);
		} catch {
			// Keep rawRel so malformed percent-escapes fail existence check below.
		}
		const absAsset = assetRel ? join(distDir, assetRel) : "";
		if (!absAsset || !statSync(absAsset, { throwIfNoEntry: false })?.isFile()) {
			errors.push(`${rel}: missing image asset ${src}`);
		}
	}
}

/**
 * @param {string} rel
 * @param {string} html
 * @param {string[]} errors
 * @param {string} base
 * @param {Set<string>} files
 */
function checkHtmlLinks(rel, html, errors, base, files) {
	const repoRef = resolveRepoRefFromBase(base);
	for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
		const href = /\bhref="([^"]*)"/i.exec(tag)?.[1];
		if (!href) continue;
		checkSourceLink(href, rel, repoRef, errors);
		// Links that open a new tab bypass VitePress's router.
		if (!href.startsWith("/") || !/\btarget="_blank"/i.test(tag)) continue;
		const parsed = URL.parse(href, "https://example.invalid");
		if (!parsed || parsed.origin !== "https://example.invalid") continue;
		if (!parsed.pathname.startsWith(base)) {
			errors.push(`${rel}: new-tab link ${href} is missing the site base ${base}`);
			continue;
		}
		const rawPath = parsed.pathname.slice(base.length);
		let cleanPath = rawPath;
		try {
			cleanPath = decodeURIComponent(rawPath);
		} catch {
			// Keep rawPath so malformed percent-escapes fail target resolution below.
		}
		if (!hasDistTarget(files, cleanPath)) {
			errors.push(`${rel}: broken new-tab link ${href}`);
		}
	}
}

/**
 * @param {string} rel
 * @param {string} html
 * @param {string[]} errors
 */
function checkBrokenRelativeSourceLinks(rel, html, errors) {
	for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="((?:\.\.\/)+packages\/[^"]*)"/gi)) {
		errors.push(`${rel}: unrewritten relative repo link ${href}`);
	}
}

/**
 * @param {string} distDir
 * @param {string[]} errors
 */
function checkLocalSearchIndex(distDir, errors) {
	const indexFiles = globSync("assets/chunks/@localSearchIndexroot*.js", { cwd: distDir });
	if (indexFiles.length === 0) return;
	const raw = readFileSync(join(distDir, indexFiles[0]), "utf8");
	const countMatch = /"documentCount":(\d+)/.exec(raw);
	const docCount = countMatch ? Number(countMatch[1]) : 0;
	if (docCount < 50) {
		errors.push(
			`Local search index (${indexFiles[0]}) has only ${docCount} documents; expected dynamic guides and API pages to be indexed`,
		);
	}
}

/**
 * @param {string} rel
 * @param {string} html
 * @param {string[]} errors
 * @param {string} base
 * @param {string} distDir
 * @param {Set<string>} files
 */
function checkHtmlFile(rel, html, errors, base, distDir, files) {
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
	checkBrokenRelativeSourceLinks(rel, html, errors);

	// Verify local root-relative image assets exist in the built output (accounting for site base).
	checkLocalImageAssets(rel, html, errors, base, distDir);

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
			distDir,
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
	checkLocalSearchIndex(distDir, errors);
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
