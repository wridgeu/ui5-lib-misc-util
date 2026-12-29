// Shared Markdown guide-processing helpers used by both the VitePress guide
// loader (`site/guides/[slug].paths.ts`) and the llmstxt.org generator
// (`scripts/docs/build-llms-txt.mjs`).

import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { extractRegion } from "./check-snippets.mjs";

export const SITE_ORIGIN = "https://wridgeu.github.io";
export const DEFAULT_PUBLIC_BASE = "/ui5-lib-misc-util/next/";
export const GITHUB_REPO_URL = "https://github.com/wridgeu/ui5-lib-misc-util";
export const SITE_API_NEXT_PREFIX = `${SITE_ORIGIN}/ui5-lib-misc-util/next/api/`;

export const MOUNTED_GUIDE_DIRS = [
	"getting-started",
	"recipes",
	"patterns",
	"architecture",
	"controls",
	"modules",
];

const SNIPPET_INCLUDE_RE = /^<<<\s+([^\s#]+)#([A-Za-z0-9:_-]+)(?:\s|$)/;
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
 * Normalize a `DOCS_BASE` path into a canonical public URL prefix.
 * When `DOCS_BASE` is unset or `/` (local builds), fall back to the live
 * `/ui5-lib-misc-util/next/` subtree (never `/latest/`, which only holds a redirect index).
 *
 * @param {string | undefined} rawBase
 */
export function resolveLlmsUrlBase(rawBase) {
	const trimmed = rawBase?.trim();
	if (!trimmed || trimmed === "/") {
		return `${SITE_ORIGIN}${DEFAULT_PUBLIC_BASE}`;
	}
	const normalized = `/${trimmed}/`.replace(/\/+/g, "/");
	return `${SITE_ORIGIN}${normalized}`;
}

/**
 * Extract the git ref (`vX.Y.Z` or `main`) corresponding to a `DOCS_BASE` path.
 *
 * @param {string | undefined} rawBase
 */
export function resolveRepoRefFromBase(rawBase) {
	const match = /\/(v\d+\.\d+\.\d+)\/?$/.exec(rawBase?.trim() ?? "");
	return match ? match[1] : "main";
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
	const match = SNIPPET_INCLUDE_RE.exec(line);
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
	return `\`\`\`${lang}\n${dedent(region.content)}\n\`\`\``;
}

/**
 * Rewrite relative links, relative images, and hardcoded `/next/api/` URLs in a
 * standalone Markdown guide so they resolve cleanly from `llms-full.txt` or a
 * standalone `.md` file on GitHub Pages.
 *
 * @param {string} md
 * @param {string} absFile
 * @param {{ rootDir: string, urlBase: string, repoRef?: string }} options
 */
export function rewriteGuideMarkdownForLlms(md, absFile, { rootDir, urlBase, repoRef = "main" }) {
	const docsDir = resolve(rootDir, "docs");
	const sitePublicDir = resolve(rootDir, "site/public");
	const fileDir = dirname(absFile);
	const blobBase = `${GITHUB_REPO_URL}/blob/${repoRef}/`;
	const rawBase = `https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/${repoRef}/`;

	/** @param {string} line */
	const rewriteLine = (line) => {
		if (/^(?:\t| {4})/.test(line) && !/^\s*(?:[-*+]|\d+\.)\s/.test(line)) {
			return line;
		}
		/** @type {string[]} */
		const codeSpans = [];
		const masked = line.replace(/`+[^`]*`+/g, (span) => {
			const idx = codeSpans.push(span) - 1;
			return `@@LLMS_CODE_SPAN_${idx}@@`;
		});

		const withImages = masked.replace(
			/!\[([^\]]*)\]\(([^)\s]+)(\s+(?:"[^"]*"|'[^']*'))?\)/g,
			(full, alt, target, title) => {
				if (URL.canParse(target) || target.startsWith("/")) return full;
				const cleanPath = target.split(/[?#]/, 1)[0];
				const suffix = target.slice(cleanPath.length);
				const absTarget = resolve(fileDir, cleanPath);
				const relFromPublic = toPosix(relative(sitePublicDir, absTarget));
				if (isInsideDir(relFromPublic)) {
					return `![${alt}](${urlBase}${relFromPublic}${suffix}${title ?? ""})`;
				}
				const relFromRoot = toPosix(relative(rootDir, absTarget));
				return `![${alt}](${rawBase}${relFromRoot}${suffix}${title ?? ""})`;
			},
		);

		const withLinks = withImages.replace(
			/(?<!!)\[([^\]]+)\]\(([^)\s]+)(\s+(?:"[^"]*"|'[^']*'))?\)/g,
			(full, label, target, title) => {
				const titleSuffix = title ?? "";
				if (target.startsWith(SITE_API_NEXT_PREFIX)) {
					const rest = target.slice(SITE_API_NEXT_PREFIX.length);
					const [apiPath, anchor] = rest.split("#");
					const cleanApi = apiPath.replace(/\/$/, "");
					const mdPath = cleanApi ? `api/${cleanApi}.md` : "api/";
					return `[${label}](${urlBase}${mdPath}${anchor ? `#${anchor}` : ""}${titleSuffix})`;
				}
				if (URL.canParse(target) || target.startsWith("/") || target.startsWith("#")) {
					return full;
				}
				const [rawPath, anchor] = target.split("#");
				const hash = anchor ? `#${anchor}` : "";
				const absTarget = resolve(fileDir, rawPath);
				const relFromPublic = toPosix(relative(sitePublicDir, absTarget));
				if (isInsideDir(relFromPublic)) {
					return `[${label}](${urlBase}${relFromPublic}${hash}${titleSuffix})`;
				}
				const relFromDocs = toPosix(relative(docsDir, absTarget));
				if (!isInsideDir(relFromDocs) || relFromDocs.startsWith("archive/")) {
					const relFromRoot = toPosix(relative(rootDir, absTarget));
					return `[${label}](${blobBase}${relFromRoot}${hash}${titleSuffix})`;
				}
				if (relFromDocs === "README.md") {
					return `[${label}](${blobBase}docs/README.md${hash}${titleSuffix})`;
				}
				if (relFromDocs.endsWith("/README.md")) {
					const folder = relFromDocs.slice(0, -"/README.md".length);
					return `[${label}](${urlBase}guides/${folder}/index.md${hash}${titleSuffix})`;
				}
				if (relFromDocs.endsWith(".md")) {
					return `[${label}](${urlBase}guides/${relFromDocs}${hash}${titleSuffix})`;
				}
				const relFromRoot = toPosix(relative(rootDir, absTarget));
				return `[${label}](${blobBase}${relFromRoot}${hash}${titleSuffix})`;
			},
		);

		return withLinks.replace(
			/@@LLMS_CODE_SPAN_(\d+)@@/g,
			(_, idx) => codeSpans[Number(idx)] ?? "",
		);
	};

	let inFence = false;
	return md
		.split(/\r?\n/)
		.map((line) => {
			if (line.trimStart().startsWith("```")) {
				inFence = !inFence;
				return line;
			}
			if (inFence) return line;
			const expanded = expandSnippetInclude(line, fileDir, rootDir);
			if (expanded !== null) return expanded;
			return rewriteLine(line);
		})
		.join("\n");
}
