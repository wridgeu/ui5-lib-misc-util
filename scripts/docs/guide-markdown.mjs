// The site and standalone Markdown mount the same guides and expand the same source snippets.
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { extractRegion, INCLUDE_RE } from "./check-snippets.mjs";
import { fencedCode, rewriteMarkdown } from "./markdown.mjs";
import { GITHUB_REPO_URL, PROJECT_BASE, resolveLlmsUrlBase, SITE_ORIGIN } from "./versions.mjs";

const SITE_API_NEXT_PREFIX = `${resolveLlmsUrlBase(undefined)}api/`;

// Editorial grouping and order for the index. Recipes have their own files
// because their embedded examples would duplicate much of the main bundle.
const GUIDE_SECTIONS = [
	{ title: "Getting Started", dirs: ["getting-started"] },
	{ title: "Utility Modules", dirs: ["modules"] },
	{ title: "Spatial Controls", dirs: ["controls"] },
	{ title: "Patterns & Architecture", dirs: ["patterns", "architecture"] },
	{ title: "Recipes", dirs: ["recipes"], separate: true },
];
const mountedDirs = new Set(GUIDE_SECTIONS.flatMap((section) => section.dirs));

/** @param {string} rel */
function guideSlug(rel) {
	return rel.replace(/\/README\.md$/, "/index.md").slice(0, -".md".length);
}

/** Load the mounted guide sources in index order, with folder overviews first.
 * @param {string} rootDir
 */
export function collectGuideSections(rootDir) {
	const docsDir = resolve(rootDir, "docs");
	return GUIDE_SECTIONS.map(({ title, dirs, separate }) => ({
		title,
		separate,
		guides: dirs.flatMap((dir) =>
			globSync(`${dir}/**/*.md`, { cwd: docsDir })
				.map(toPosix)
				.toSorted(
					(a, b) =>
						Number(b.endsWith("/README.md")) - Number(a.endsWith("/README.md")) ||
						a.localeCompare(b),
				)
				.map((rel) => {
					const absFile = resolve(docsDir, rel);
					const cleaned = stripDocsBreadcrumb(readFileSync(absFile, "utf8"));
					return { rel, absFile, cleaned, slug: guideSlug(rel) };
				}),
		),
	}));
}

const REGION_MARKER_RE =
	/^\s*(?:\/\/\s*#(?:end)?region\s+\S+\s*|<!--\s*#(?:end)?region\s+\S+\s*-->\s*)$/;

/** @type {Record<string, string>} */
const EXT_LANG = {
	".ts": "ts",
	".js": "js",
	".mjs": "js",
	".xml": "xml",
	".json": "json",
	".css": "css",
	".less": "less",
	".properties": "properties",
};

/** @param {string} p */
export function toPosix(p) {
	return p.replaceAll(sep, "/").replaceAll("\\", "/");
}

/** Returns `true` when a POSIX `path.relative()` result stays strictly inside its base directory. */
/** @param {string} relPosixPath */
export function isInsideDir(relPosixPath) {
	return relPosixPath !== ".." && !relPosixPath.startsWith("../") && !isAbsolute(relPosixPath);
}

/**
 * Drop the leading GitHub breadcrumb blockquote (`> [Docs](...) › ...`).
 *
 * @param {string} md
 */
export function stripDocsBreadcrumb(md) {
	return md.replace(/^>\s+\[Docs\]\([^\n]+\n+/, "");
}

/** @param {string} block */
export function dedent(block) {
	const lines = block
		.replace(/^\r?\n/, "")
		.replace(/\r?\n\s*$/, "")
		.split(/\r?\n/)
		.filter((l) => !REGION_MARKER_RE.test(l));
	const indents = lines
		.filter((l) => l.trim().length > 0)
		.map((l) => /^[\t ]*/.exec(l)?.[0].length ?? 0);
	const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
	return lines.map((l) => l.slice(minIndent)).join("\n");
}

/**
 * Expand a single `<<< relative/path#region` line into a fenced code block.
 * Throws on path escape, missing target file, or missing/unclosed region.
 *
 * @param {string} line
 * @param {string} fileDir
 * @param {string} rootDir
 */
export function expandSnippetInclude(line, fileDir, rootDir) {
	const match = INCLUDE_RE.exec(line);
	if (!match) return null;
	const [, relTarget, regionId] = match;
	const absTarget = resolve(fileDir, relTarget);
	const relFromRoot = toPosix(relative(rootDir, absTarget));
	if (!isInsideDir(relFromRoot)) {
		throw new Error(`Snippet target escapes repository root: ${relTarget} (from ${fileDir})`);
	}
	if (!existsSync(absTarget)) {
		throw new Error(`Snippet target not found: ${relTarget} (from ${fileDir})`);
	}
	const region = extractRegion(readFileSync(absTarget, "utf8"), regionId);
	if (!region.found || !region.closed) {
		throw new Error(`Snippet region "${regionId}" not found or unclosed in ${relTarget}`);
	}
	const lang = EXT_LANG[extname(absTarget).toLowerCase()] ?? "";
	return fencedCode(dedent(region.content), lang);
}

/**
 * Pin links in the portable skill and guides to this snapshot without changing
 * literal URLs in examples or the version-lookup instructions.
 * @param {string} target
 * @param {string} urlBase
 * @param {string} repoRef
 */
export function snapshotLink(target, urlBase, repoRef) {
	const main = `${GITHUB_REPO_URL}/blob/main/`;
	if (target.startsWith(main)) {
		return { url: `${GITHUB_REPO_URL}/blob/${repoRef}/${target.slice(main.length)}` };
	}
	const root = SITE_ORIGIN + PROJECT_BASE;
	if (target === root + "llms.txt" || target === root + "llms-full.txt") {
		return { url: urlBase + target.slice(root.length) };
	}
	return undefined;
}

/**
 * @typedef {{ format:"vitepress", base:string, interactiveImages:Record<string,string> } |
 *  { format:"markdown", base:string }} GuideOutput
 * @param {string} md
 * @param {string} absFile
 * @param {{ rootDir: string, repoRef: string, output: GuideOutput }} options
 */
export function rewriteGuideMarkdown(md, absFile, { rootDir, repoRef, output }) {
	const docsDir = resolve(rootDir, "docs");
	const sitePublicDir = resolve(rootDir, "site/public");
	const fileDir = dirname(absFile);
	const blobBase = `${GITHUB_REPO_URL}/blob/${repoRef}/`;
	const rawBase = `https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/${repoRef}/`;

	/** @param {string} fromPublic @param {string} suffix @param {boolean} image @param {boolean} standalone */
	function publicLink(fromPublic, suffix, image, standalone) {
		const asset = encodeURI(fromPublic) + suffix;
		if (output.format === "markdown") return { url: output.base + asset };
		if (!image) {
			// A new tab bypasses VitePress's router, so it needs the site base.
			return { url: output.base + asset, suffix: '{target="_blank"}' };
		}
		if (standalone && Object.hasOwn(output.interactiveImages, fromPublic)) {
			return { component: output.interactiveImages[fromPublic] };
		}
		return { url: "/" + asset };
	}

	/** @param {string} absTarget @param {string} fromRoot @param {string} suffix */
	function documentLink(absTarget, fromRoot, suffix) {
		const fromDocs = toPosix(relative(docsDir, absTarget));
		if (fromDocs === "README.md" && output.format === "vitepress") {
			return { url: "/guides/getting-started/installation" + suffix };
		}
		if (fromDocs.endsWith(".md") && mountedDirs.has(fromDocs.split("/")[0])) {
			const slug = encodeURI(guideSlug(fromDocs));
			const route =
				output.format === "markdown"
					? `${output.base}guides/${slug}.md`
					: `/guides/${slug.replace(/\/index$/, "/")}`;
			return { url: route + suffix };
		}
		return { url: blobBase + encodeURI(fromRoot) + suffix };
	}

	/** @type {import("./markdown.mjs").LinkResolver} */
	const resolveLink = (target, image, standalone) => {
		const path = target.split(/[?#]/, 1)[0];
		const suffix = target.slice(path.length);
		if (path.startsWith(SITE_API_NEXT_PREFIX)) {
			const slug = path.slice(SITE_API_NEXT_PREFIX.length).replace(/\/$/, "");
			if (output.format === "vitepress") return { url: `/api/${slug}${suffix}` };
			return { url: `${output.base}api/${slug ? slug + ".md" : ""}${suffix}` };
		}
		if (URL.canParse(target) || !path || path.startsWith("/")) {
			return snapshotLink(target, output.base, repoRef);
		}

		const absTarget = resolve(fileDir, decodeURIComponent(path));
		const fromRoot = toPosix(relative(rootDir, absTarget));
		if (!isInsideDir(fromRoot))
			throw new Error(`Guide link escapes repository root: ${target} (from ${fileDir})`);
		if (image && !existsSync(absTarget)) {
			throw new Error(`Markdown image target not found: ${target} (from ${fileDir})`);
		}
		const fromPublic = toPosix(relative(sitePublicDir, absTarget));
		if (isInsideDir(fromPublic)) {
			return publicLink(fromPublic, suffix, image, standalone);
		}
		if (image) {
			if (output.format === "markdown")
				return { url: rawBase + encodeURI(fromRoot) + suffix };
			const virtualDir = resolve(rootDir, "site/guides", relative(docsDir, fileDir));
			return { url: encodeURI(toPosix(relative(virtualDir, absTarget))) + suffix };
		}

		return documentLink(absTarget, fromRoot, suffix);
	};
	return rewriteMarkdown(md, resolveLink, (line) => expandSnippetInclude(line, fileDir, rootDir));
}
