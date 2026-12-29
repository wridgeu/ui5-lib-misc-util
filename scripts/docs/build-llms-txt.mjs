#!/usr/bin/env node
// Generate llmstxt.org-compliant `llms.txt` (compact index) and `llms-full.txt`
// (self-contained Markdown reference) into the built VitePress site directory
// (`site/.vitepress/dist/`). All module/symbol inventories and guide listings
// are derived directly from `site/.generated/api-model.json`, `docs/`, and
// `packages/lib/package.json`.
//
// Usage: node scripts/docs/build-llms-txt.mjs [--dist-dir <dir>] [--base <path>]

import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { extractRegion } from "./check-snippets.mjs";

/** @import {ApiModel, ApiModule, ApiSymbol} from "./api-model.ts" */

const ROOT = resolve(import.meta.dirname, "../..");
const DEFAULT_DIST_DIR = resolve(ROOT, "site/.vitepress/dist");
const DEFAULT_API_MODEL = resolve(ROOT, "site/.generated/api-model.json");
const SITE_ORIGIN = "https://wridgeu.github.io";
const DEFAULT_PUBLIC_BASE = "/ui5-lib-misc-util/latest/";
const REPO_BLOB_BASE = "https://github.com/wridgeu/ui5-lib-misc-util/blob/main/";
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

/**
 * Normalize a `DOCS_BASE` path into a canonical public URL prefix.
 * When `DOCS_BASE` is unset or `/` (local builds), fall back to the published
 * `/ui5-lib-misc-util/latest/` base so links in `llms.txt` remain valid URLs.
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

/** @param {string} p */
function toPosix(p) {
	return p.replaceAll(sep, "/");
}

/** @param {string} block */
function dedent(block) {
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
 * Expand `<<< relative/path#region` includes inside a Markdown document so
 * `llms-full.txt` contains self-contained code fences.
 *
 * @param {string} md
 * @param {string} absFile
 */
function expandSnippets(md, absFile) {
	const fileDir = dirname(absFile);
	let inFence = false;
	return md
		.split(/\r?\n/)
		.map((line) => {
			if (line.trimStart().startsWith("```")) {
				inFence = !inFence;
				return line;
			}
			if (inFence) return line;
			const match = SNIPPET_INCLUDE_RE.exec(line);
			if (!match) return line;
			const [, relTarget, regionId] = match;
			const absTarget = resolve(fileDir, relTarget);
			if (!existsSync(absTarget)) return line;
			const region = extractRegion(readFileSync(absTarget, "utf8"), regionId);
			if (!region.found || !region.closed) return line;
			const lang = EXT_LANG[extname(absTarget).toLowerCase()] ?? "";
			return `\`\`\`${lang}\n${dedent(region.content)}\n\`\`\``;
		})
		.join("\n");
}

/**
 * Strip markdown link syntax and inline formatting into clean plain text for
 * compact single-line descriptions.
 *
 * @param {string} text
 */
function stripInlineMarkdown(text) {
	return text
		.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/\*\*([^*]+)\*\*/g, "$1")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Truncate a description cleanly at a sentence or word boundary.
 *
 * @param {string} text
 * @param {number} [maxLen]
 */
function truncateSummary(text, maxLen = 180) {
	if (text.length <= maxLen) return text;
	const slice = text.slice(0, maxLen);
	const sentenceEnd = slice.lastIndexOf(". ");
	if (sentenceEnd >= 60) return slice.slice(0, sentenceEnd + 1);
	const wordEnd = slice.lastIndexOf(" ");
	return `${(wordEnd >= 40 ? slice.slice(0, wordEnd) : slice).trimEnd()}…`;
}

/**
 * Extract the H1 title and first prose paragraph summary from a `docs/` file.
 *
 * @param {string} absFile
 * @param {string} fallbackTitle
 */
function parseGuideDoc(absFile, fallbackTitle) {
	const raw = readFileSync(absFile, "utf8");
	const cleaned = raw.replace(/^>\s+\[Docs\]\([^\n]+\n+/, "");
	const lines = cleaned.split(/\r?\n/);

	let title = fallbackTitle;
	/** @type {string[]} */
	const paraLines = [];
	let inFence = false;
	let pastTitle = false;

	for (const line of lines) {
		const trimmed = line.trim();
		if (trimmed.startsWith("```")) {
			inFence = !inFence;
			continue;
		}
		if (inFence) continue;
		if (!pastTitle && /^#\s+/.test(trimmed)) {
			title = stripInlineMarkdown(trimmed.replace(/^#\s+/, ""));
			pastTitle = true;
			continue;
		}
		if (!pastTitle) continue;
		if (!trimmed) {
			if (paraLines.length > 0) break;
			continue;
		}
		// Skip headings, blockquotes, lists, tables, HTML comments/anchors, and snippet directives.
		if (/^(?:#|>|\||[-*+]\s|\d+\.\s|<|<<<|---)/.test(trimmed)) {
			if (paraLines.length > 0) break;
			continue;
		}
		paraLines.push(trimmed);
	}

	const summary = truncateSummary(stripInlineMarkdown(paraLines.join(" ")));
	return { title, summary, cleaned };
}

/**
 * Collect guide entries for a `docs/<dir>` folder in deterministic order
 * (`README.md` first when present, then alphabetical).
 *
 * @param {string} rootDir
 * @param {string} dirName
 * @param {string} urlBase
 */
function collectGuideEntries(rootDir, dirName, urlBase) {
	const docsDir = resolve(rootDir, "docs");
	const relFiles = globSync(`${dirName}/**/*.md`, { cwd: docsDir })
		.map((p) => toPosix(p))
		.toSorted((a, b) => {
			const aIndex = a.endsWith("/README.md") ? 0 : 1;
			const bIndex = b.endsWith("/README.md") ? 0 : 1;
			if (aIndex !== bIndex) return aIndex - bIndex;
			return a.localeCompare(b);
		});

	return relFiles.map((rel) => {
		const absFile = resolve(docsDir, rel);
		const isIndex = rel.endsWith("/README.md");
		const route = isIndex
			? `${rel.slice(0, -"/README.md".length)}/`
			: rel.slice(0, -".md".length);
		const fallbackTitle = route.split("/").findLast(Boolean) ?? dirName;
		const { title, summary, cleaned } = parseGuideDoc(absFile, fallbackTitle);
		return {
			rel,
			absFile,
			route: `guides/${route}`,
			url: `${urlBase}guides/${route}`,
			title,
			summary,
			cleaned,
		};
	});
}

/**
 * Pick a concise display name and summary for an API module.
 *
 * @param {ApiModule} mod
 */
function summarizeApiModule(mod) {
	const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
	const defaultSym = mod.symbols.find((s) => s.isDefault);
	const displayName =
		slug === "library"
			? "ui5.misc.util (library)"
			: (defaultSym?.name ?? slug.split("/").at(-1) ?? slug);
	const rawSummary = defaultSym?.summary
		? stripInlineMarkdown(defaultSym.summary)
		: `Exports: ${mod.symbols.map((s) => s.name).join(", ")}`;
	return {
		slug,
		displayName,
		summary: truncateSummary(rawSummary, 160),
	};
}

/**
 * Format a compact Markdown API summary for a single symbol in `llms-full.txt`.
 *
 * @param {ApiSymbol} sym
 */
function formatSymbolCompact(sym) {
	const lines = [`#### \`${sym.name}\` (${sym.kind}${sym.since ? `, @since ${sym.since}` : ""})`];
	if (sym.summary) lines.push("", stripInlineMarkdown(sym.summary));
	if (sym.values && sym.values.length > 0) {
		const vals = sym.values.map((v) => `\`${v.name}\``).join(", ");
		lines.push("", `Values: ${vals}`);
	}
	if (sym.ui5Metadata) {
		const { properties, aggregations, associations, events } = sym.ui5Metadata;
		if (properties.length > 0) {
			lines.push(
				"",
				`Properties: ${properties.map((p) => `\`${p.name}: ${p.type}\``).join(", ")}`,
			);
		}
		if (aggregations.length > 0) {
			lines.push(
				"",
				`Aggregations: ${aggregations.map((a) => `\`${a.name}: ${a.type}\``).join(", ")}`,
			);
		}
		if (associations.length > 0) {
			lines.push(
				"",
				`Associations: ${associations.map((a) => `\`${a.name}: ${a.type}\``).join(", ")}`,
			);
		}
		if (events.length > 0) {
			lines.push("", `Events: ${events.map((e) => `\`${e.name}\``).join(", ")}`);
		}
	}
	const methods = sym.members?.methods ?? [];
	if (methods.length > 0) {
		const sigs = methods
			.map((m) => {
				const first = m.overloads[0]?.signature;
				return first ? `\`${m.static ? "static " : ""}${first}\`` : `\`${m.name}()\``;
			})
			.join(", ");
		lines.push("", `Methods: ${sigs}`);
	}
	return lines.join("\n");
}

/**
 * Build both `llms.txt` and `llms-full.txt` content from repository sources of truth.
 *
 * @param {{ rootDir?: string, apiModelPath?: string, base?: string }} [options]
 */
export function generateLlmsTexts(options = {}) {
	const rootDir = resolve(options.rootDir ?? ROOT);
	const apiModelPath = resolve(options.apiModelPath ?? DEFAULT_API_MODEL);
	if (!existsSync(apiModelPath)) {
		throw new Error(`Missing API model at ${apiModelPath}. Run "npm run docs:extract" first.`);
	}

	/** @type {ApiModel} */
	const model = JSON.parse(readFileSync(apiModelPath, "utf8"));
	const libPkg = JSON.parse(readFileSync(resolve(rootDir, "packages/lib/package.json"), "utf8"));
	const urlBase = resolveLlmsUrlBase(options.base ?? process.env.DOCS_BASE);

	const gettingStarted = collectGuideEntries(rootDir, "getting-started", urlBase);
	const modules = collectGuideEntries(rootDir, "modules", urlBase);
	const controls = collectGuideEntries(rootDir, "controls", urlBase);
	const patterns = collectGuideEntries(rootDir, "patterns", urlBase);
	const architecture = collectGuideEntries(rootDir, "architecture", urlBase);
	const recipes = collectGuideEntries(rootDir, "recipes", urlBase);

	const totalSymbols = model.modules.reduce((sum, m) => sum + m.symbols.length, 0);
	const peerDeps = Object.keys(libPkg.peerDependencies ?? {});
	const deps = Object.keys(libPkg.dependencies ?? {});

	/** @param {{ title: string, url: string, summary: string }[]} entries */
	const formatGuideLinks = (entries) =>
		entries.map((e) =>
			e.summary ? `- [${e.title}](${e.url}): ${e.summary}` : `- [${e.title}](${e.url})`,
		);

	const apiModuleLinks = [...model.modules]
		.toSorted((a, b) => a.id.localeCompare(b.id))
		.map((mod) => {
			const { slug, displayName, summary } = summarizeApiModule(mod);
			return `- [${displayName} (${mod.id})](${urlBase}api/${slug}): ${summary}`;
		});

	const llmsLines = [
		`# ${libPkg.name}`,
		"",
		`> ${libPkg.description.replace(/\.?$/, ".")} Packaged as UI5 library \`${model.library}\` with reusable utility modules and \`spatial/*\` visualization controls.`,
		"",
		`- Version: \`${model.version}\` | Baseline: OpenUI5 1.127.0 | Node: \`${libPkg.engines?.node ?? ">=24"}\``,
		`- Dependencies: ${deps.length > 0 ? deps.map((d) => `\`${d}\``).join(", ") : "none"} | Optional peer dependencies: ${peerDeps.length > 0 ? peerDeps.map((d) => `\`${d}\``).join(", ") : "none"}`,
		`- Install: \`npm install ${libPkg.name}\` and add \`"${model.library}": {}\` to \`sap.ui5.dependencies.libs\` in \`manifest.json\`.`,
		`- Full plain-text documentation: [llms-full.txt](${urlBase}llms-full.txt)`,
		`- Agent Skill: [SKILL.md](${REPO_BLOB_BASE}skills/ui5-lib-misc-util/SKILL.md)`,
		`- SDK Site: ${urlBase}`,
		"",
		"## Getting Started",
		"",
		...formatGuideLinks(gettingStarted),
		"",
		"## Utility Modules",
		"",
		...formatGuideLinks(modules),
		"",
		"## Spatial Controls",
		"",
		...formatGuideLinks(controls),
		"",
		"## Patterns & Architecture",
		"",
		...formatGuideLinks(patterns),
		...formatGuideLinks(architecture),
		"",
		"## API Reference",
		"",
		`- [API Overview](${urlBase}api/): Complete index of all ${model.modules.length} public modules and ${totalSymbols} exported symbols.`,
		...apiModuleLinks,
		"",
		"## Optional",
		"",
		`- [Compatibility & Releases](${urlBase}migration/): OpenUI5 < 1.127 notes and release changelog.`,
		...formatGuideLinks(recipes),
		`- [Full Plain-Text Reference (llms-full.txt)](${urlBase}llms-full.txt): Single-file Markdown bundle of guides and public API summary.`,
		"",
	];

	const fullGuides = [...gettingStarted, ...modules, ...controls, ...patterns, ...architecture];
	const fullLines = [
		`# ${libPkg.name} — Full Documentation (v${model.version})`,
		"",
		`> ${libPkg.description}`,
		"",
		`- Compact index: ${urlBase}llms.txt`,
		`- SDK site: ${urlBase}`,
		`- Repository: https://github.com/wridgeu/ui5-lib-misc-util`,
		`- Agent Skill: ${REPO_BLOB_BASE}skills/ui5-lib-misc-util/SKILL.md`,
		"",
	];

	for (const guide of fullGuides) {
		const expanded = expandSnippets(guide.cleaned, guide.absFile).trim();
		fullLines.push(
			"---",
			"",
			`<!-- Source: docs/${guide.rel} | URL: ${guide.url} -->`,
			"",
			expanded,
			"",
		);
	}

	fullLines.push(
		"---",
		"",
		`# Public API Reference Summary (${model.library} v${model.version})`,
		"",
		`Derived from \`site/.generated/api-model.json\` (${model.modules.length} modules, ${totalSymbols} symbols).`,
		"",
	);

	for (const mod of [...model.modules].toSorted((a, b) => a.id.localeCompare(b.id))) {
		const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
		fullLines.push(
			`### \`${mod.id}\``,
			"",
			`Source: \`${mod.sourceFile}\` | Docs: ${urlBase}api/${slug}`,
			"",
		);
		for (const sym of mod.symbols) {
			fullLines.push(formatSymbolCompact(sym), "");
		}
	}

	return {
		llmsTxt: llmsLines.join("\n"),
		llmsFullTxt: fullLines.join("\n"),
		moduleCount: model.modules.length,
		symbolCount: totalSymbols,
		guideCount: fullGuides.length + recipes.length,
	};
}

/**
 * Write `llms.txt` and `llms-full.txt` into the built site directory.
 *
 * @param {{ distDir?: string, rootDir?: string, apiModelPath?: string, base?: string }} [options]
 */
export function buildLlmsFiles(options = {}) {
	const distDir = resolve(options.distDir ?? DEFAULT_DIST_DIR);
	const result = generateLlmsTexts(options);
	mkdirSync(distDir, { recursive: true });
	writeFileSync(resolve(distDir, "llms.txt"), result.llmsTxt, "utf8");
	writeFileSync(resolve(distDir, "llms-full.txt"), result.llmsFullTxt, "utf8");
	return {
		...result,
		distDir,
		llmsBytes: Buffer.byteLength(result.llmsTxt, "utf8"),
		llmsFullBytes: Buffer.byteLength(result.llmsFullTxt, "utf8"),
	};
}

function main() {
	const { values } = parseArgs({
		options: {
			"dist-dir": { type: "string" },
			base: { type: "string" },
		},
	});
	const res = buildLlmsFiles({
		distDir: values["dist-dir"] ?? DEFAULT_DIST_DIR,
		base: values.base,
	});
	const relDist = toPosix(relative(ROOT, res.distDir));
	console.log(
		`build-llms-txt: wrote ${relDist}/llms.txt (${(res.llmsBytes / 1024).toFixed(1)} KB) and llms-full.txt (${(res.llmsFullBytes / 1024).toFixed(1)} KB) — ${res.guideCount} guides, ${res.moduleCount} API modules, ${res.symbolCount} symbols`,
	);
}

if (import.meta.main) {
	main();
}
