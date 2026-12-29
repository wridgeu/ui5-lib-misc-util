import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, resolve, sep } from "node:path";
import { ALLOWED_STATIC_DEMO_EXTENSIONS } from "./build-demo-pages.mjs";
import { resolveLlmsUrlBase, SITE_ORIGIN } from "./guide-markdown.mjs";

const SITE_DIST = resolve(import.meta.dirname, "../../site/.vitepress/dist");
// Same normalization as `normalizeBase` in site/.vitepress/markdown.ts.
const SITE_BASE = `/${process.env.DOCS_BASE?.trim() ?? ""}/`.replace(/\/+/g, "/");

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
 * @param {string} filePath
 */
function isExistingFile(filePath) {
	return statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false;
}

/**
 * @param {string} distDir
 * @param {string} relTarget
 */
function resolveDistTarget(distDir, relTarget) {
	if (!relTarget || relTarget === "/") return isExistingFile(join(distDir, "index.html"));
	const trimmed = relTarget.replace(/^\/+|\/+$/g, "");
	return (
		isExistingFile(join(distDir, trimmed)) ||
		isExistingFile(join(distDir, `${trimmed}.html`)) ||
		isExistingFile(join(distDir, trimmed, "index.html"))
	);
}

/**
 * @param {string} rel
 * @param {string} html
 * @param {string[]} errors
 * @param {string} base
 * @param {string} distDir
 */
function checkNewTabBaseLinks(rel, html, errors, base, distDir) {
	// The router adds the base on click, but not for new-tab links, so these must carry it already.
	for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
		if (!/\btarget="_blank"/i.test(tag)) continue;
		const hrefMatch = /\bhref="(\/[^"]*)"/i.exec(tag);
		if (!hrefMatch) continue;
		const href = hrefMatch[1];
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
		if (!resolveDistTarget(distDir, cleanPath)) {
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
 */
function checkHtmlFile(rel, html, errors, base, distDir) {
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

	checkNewTabBaseLinks(rel, html, errors, base, distDir);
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

/**
 * Validate `llms.txt` formatting invariants and site-local links.
 *
 * @param {string} llms
 * @param {string} distDir
 * @param {string} urlBase
 * @param {string[]} errors
 */
function checkLlmsIndexContent(llms, distDir, urlBase, errors) {
	if (!/^#\s+ui5-lib-misc-util\b/m.test(llms)) {
		errors.push("llms.txt is missing the top-level `# ui5-lib-misc-util` heading");
	}
	if (!/^>\s+\S/m.test(llms)) {
		errors.push("llms.txt is missing the summary blockquote (`> ...`)");
	}
	if (/\{@link\b/.test(llms)) errors.push("llms.txt contains raw JSDoc `{@link` syntax");
	if (/<kbd\b/i.test(llms)) errors.push("llms.txt contains raw `<kbd>` HTML tag");
	for (const line of llms.split(/\r?\n/)) {
		if (/^-\s+\[[^\]]+\]\([^)]+\):.*:\s*$/.test(line)) {
			errors.push(`llms.txt: summary ends with dangling colon: ${line.slice(0, 80)}`);
		}
	}
	const projectPrefix = `${SITE_ORIGIN}/ui5-lib-misc-util/`;
	for (const [, target] of llms.matchAll(/\[[^\]]+\]\(([^)\s]+)\)/g)) {
		if (!target.startsWith(projectPrefix)) continue;
		if (!target.startsWith(urlBase)) {
			errors.push(`llms.txt: unexpected site base in ${target} (expected ${urlBase})`);
			continue;
		}
		const relPath = target.slice(urlBase.length).split(/[?#]/, 1)[0];
		if (!resolveDistTarget(distDir, relPath)) {
			errors.push(`llms.txt: broken site link ${target}`);
		}
	}
}

/**
 * Validate `llms-full.txt` contains no unresolved relative Markdown links.
 *
 * @param {string} full
 * @param {string[]} errors
 */
function checkLlmsFullContent(full, errors) {
	let inFence = false;
	for (const line of full.split(/\r?\n/)) {
		if (line.trimStart().startsWith("```")) {
			inFence = !inFence;
			continue;
		}
		if (inFence) continue;
		const relMatch = /\[[^\]]*\]\((\.\.?\/[^)\s]+)\)/.exec(line);
		if (relMatch) {
			errors.push(`llms-full.txt: unresolved relative link ${relMatch[1]}`);
			break;
		}
	}
}

/**
 * Verify llmstxt.org artifacts (`llms.txt` and `llms-full.txt`) exist in the
 * built site, match expected formatting invariants, and have no broken links.
 *
 * @param {string} distDir
 * @param {string} base
 * @param {string[]} errors
 */
function checkLlmsArtifacts(distDir, base, errors) {
	const llmsPath = join(distDir, "llms.txt");
	const llmsFullPath = join(distDir, "llms-full.txt");
	const hasLlms = isExistingFile(llmsPath);
	const hasFull = isExistingFile(llmsFullPath);
	if (!hasLlms) errors.push("Missing generated llms.txt in built site output");
	if (!hasFull) errors.push("Missing generated llms-full.txt in built site output");
	if (hasLlms) {
		checkLlmsIndexContent(
			readFileSync(llmsPath, "utf8"),
			distDir,
			resolveLlmsUrlBase(base),
			errors,
		);
	}
	if (hasFull) {
		checkLlmsFullContent(readFileSync(llmsFullPath, "utf8"), errors);
	}
}

export function checkSiteBuild(distDir = SITE_DIST, base = SITE_BASE) {
	if (!existsSync(distDir)) {
		throw new Error(
			`Missing built docs directory: ${distDir}. Run "npm run build --workspace=site" first.`,
		);
	}

	const htmlFiles = globSync("**/*.html", { cwd: distDir, exclude: ["demo/**"] }).toSorted();
	/** @type {string[]} */
	const errors = [];
	let htmlFilesChecked = 0;
	let mermaidRenderedCount = 0;
	let apiPagesChecked = 0;

	for (const relPath of htmlFiles) {
		const rel = relPath.replaceAll(sep, "/");
		htmlFilesChecked++;

		const { mermaidCount, isApiPage } = checkHtmlFile(
			rel,
			readFileSync(join(distDir, relPath), "utf8"),
			errors,
			base,
			distDir,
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
	checkLlmsArtifacts(distDir, base, errors);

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
