#!/usr/bin/env node
// Generate llmstxt.org-compliant `llms.txt`, `llms-full.txt`, and per-page
// standalone `.md` files (`guides/**/*.md`, `api/**/*.md`) into the built
// VitePress site directory (`site/.vitepress/dist/`). All inventories and
// metadata are derived directly from `site/.generated/api-model.json`, `docs/`,
// `packages/lib/package.json`, and `packages/lib/src/manifest.json`.
//
// Usage: node scripts/docs/build-llms-txt.mjs [--dist-dir <dir>] [--base <path>]

import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
	GITHUB_REPO_URL,
	resolveLlmsUrlBase,
	resolveRepoRefFromBase,
	rewriteGuideMarkdownForLlms,
	stripDocsBreadcrumb,
	toPosix,
} from "./guide-markdown.mjs";

/** @import {ApiModel, ApiModule, ApiSymbol} from "./api-model.ts" */

const ROOT = resolve(import.meta.dirname, "../..");
const DEFAULT_DIST_DIR = resolve(ROOT, "site/.vitepress/dist");
const DEFAULT_API_MODEL = resolve(ROOT, "site/.generated/api-model.json");

export { resolveLlmsUrlBase };

/**
 * Unwrap JSDoc `{@link target label?}` tags into plain inline code or labels.
 *
 * @param {string} text
 */
export function unwrapJsDocLinks(text) {
	return text.replace(
		/\{@link(?:code|plain)?\s+([^\s}]+)(?:\s+([^}]+))?\}/g,
		(_, target, label) => {
			const display = label?.trim() || target.replace(/^module:/, "");
			return `\`${display}\``;
		},
	);
}

/**
 * Strip markdown links, JSDoc links, bold markers, and inline HTML tags into
 * clean single-line prose suitable for `llms.txt` descriptions.
 *
 * @param {string} text
 */
export function stripInlineMarkdown(text) {
	return unwrapJsDocLinks(text)
		.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/<[^>]+>/g, "")
		.replace(/\*\*([^*]+)\*\*/g, "$1")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Keep the first complete sentence when a summary exceeds `maxLen`, falling
 * back to a clean word boundary only if the first sentence itself is too long.
 *
 * @param {string} text
 * @param {number} [maxLen]
 */
function summarizeOneLine(text, maxLen = 180) {
	const cleaned = text.replace(/:\s*$/, ".").trim();
	if (cleaned.length <= maxLen) return cleaned;
	const firstSentence = /^(.+?[.!?])(?:\s|$)/.exec(cleaned);
	if (firstSentence && firstSentence[1].length >= 40 && firstSentence[1].length <= maxLen) {
		return firstSentence[1];
	}
	const slice = cleaned.slice(0, maxLen);
	const sentenceEnd = slice.lastIndexOf(". ");
	if (sentenceEnd >= 50) return slice.slice(0, sentenceEnd + 1);
	const wordEnd = slice.lastIndexOf(" ");
	return `${(wordEnd >= 40 ? slice.slice(0, wordEnd) : slice).replace(/[,;:\s]+$/, "")}…`;
}

/** @param {string[]} lines */
function stripFencedLines(lines) {
	/** @type {string[]} */
	const result = [];
	let inFence = false;
	for (const line of lines) {
		const trimmed = line.trim();
		if (trimmed.startsWith("```")) {
			inFence = !inFence;
			continue;
		}
		if (!inFence) result.push(trimmed);
	}
	return result;
}

/**
 * Collect the first meaningful summary lines from a cleaned guide body,
 * skipping `Demo:` lead lines and folding in the first bullet after a
 * trailing-colon lead-in sentence.
 *
 * @param {string[]} trimmedLines
 */
function extractGuideSummaryLines(trimmedLines) {
	const titleIdx = trimmedLines.findIndex((l) => /^#\s+/.test(l));
	const bodyLines = titleIdx >= 0 ? trimmedLines.slice(titleIdx + 1) : trimmedLines;
	/** @type {string[]} */
	const paraLines = [];

	for (let i = 0; i < bodyLines.length; i += 1) {
		const line = bodyLines[i];
		const isBlockBoundary = !line || /^(?:#|>|\||[-*+]\s|\d+\.\s|<|<<<|---)/.test(line);
		if (isBlockBoundary) {
			if (paraLines.length === 0) continue;
			if (paraLines.at(-1)?.endsWith(":")) {
				const nextLine = bodyLines.slice(i).find(Boolean) ?? "";
				const bulletMatch = /^[-*+]\s+(.+)$/.exec(nextLine);
				if (bulletMatch) paraLines.push(bulletMatch[1]);
			}
			break;
		}
		if (paraLines.length === 0 && /^(?:\*\*)?Demo(?:\s+\w+)?:/i.test(line)) continue;
		paraLines.push(line);
	}
	return paraLines;
}

/**
 * Extract the H1 title and a clean prose summary from a `docs/` Markdown file.
 *
 * @param {string} absFile
 * @param {string} fallbackTitle
 */
export function parseGuideDoc(absFile, fallbackTitle) {
	const raw = readFileSync(absFile, "utf8");
	const cleaned = stripDocsBreadcrumb(raw);
	const trimmedLines = stripFencedLines(cleaned.split(/\r?\n/));
	const titleLine = trimmedLines.find((l) => /^#\s+/.test(l));
	const title = titleLine ? stripInlineMarkdown(titleLine.replace(/^#\s+/, "")) : fallbackTitle;
	const summary = summarizeOneLine(
		stripInlineMarkdown(extractGuideSummaryLines(trimmedLines).join(" ")),
	);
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
		const mdRel = isIndex ? `${rel.slice(0, -"/README.md".length)}/index.md` : rel;
		const fallbackTitle =
			mdRel
				.replace(/\/index\.md$|\.md$/, "")
				.split("/")
				.findLast(Boolean) ?? dirName;
		const { title, summary, cleaned } = parseGuideDoc(absFile, fallbackTitle);
		return {
			rel,
			mdRel: `guides/${mdRel}`,
			absFile,
			url: `${urlBase}guides/${mdRel}`,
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
		summary: summarizeOneLine(rawSummary, 160),
	};
}

/**
 * Format UI5 control metadata lines (properties, aggregations, associations, events).
 *
 * @param {NonNullable<ApiSymbol["ui5Metadata"]>} meta
 */
function formatUi5MetadataLines(meta) {
	/** @type {string[]} */
	const lines = [];
	if (meta.properties.length > 0) {
		const propList = meta.properties
			.map((p) => {
				const def =
					p.defaultValue !== undefined ? ` = ${JSON.stringify(p.defaultValue)}` : "";
				return `\`${p.name}: ${p.type}${def}\``;
			})
			.join(", ");
		lines.push("", `Properties: ${propList}`);
	}
	if (meta.aggregations.length > 0) {
		lines.push(
			"",
			`Aggregations: ${meta.aggregations.map((a) => `\`${a.name}: ${a.type}\``).join(", ")}`,
		);
	}
	if (meta.associations.length > 0) {
		lines.push(
			"",
			`Associations: ${meta.associations.map((a) => `\`${a.name}: ${a.type}\``).join(", ")}`,
		);
	}
	if (meta.events.length > 0) {
		const eventList = meta.events
			.map((e) => {
				const params = e.parameters.map((p) => `${p.name}: ${p.type}`).join(", ");
				return params ? `\`${e.name}({ ${params} })\`` : `\`${e.name}\``;
			})
			.join(", ");
		lines.push("", `Events: ${eventList}`);
	}
	return lines;
}

/**
 * Format class/interface constructors, properties, and methods.
 *
 * @param {ApiSymbol} sym
 */
function formatMemberLines(sym) {
	/** @type {string[]} */
	const lines = [];
	const ctors = sym.members?.constructors ?? [];
	if (ctors.length > 0) {
		lines.push(
			"",
			`Constructors: ${ctors.map((c) => `\`new ${sym.name}${c.signature}\``).join("; ")}`,
		);
	}
	const props = sym.members?.properties ?? [];
	if (props.length > 0) {
		lines.push(
			"",
			`Members: ${props.map((p) => `\`${p.name}${p.optional ? "?" : ""}: ${p.type}\``).join(", ")}`,
		);
	}
	const methods = sym.members?.methods ?? [];
	if (methods.length > 0) {
		const sigs = methods
			.flatMap((m) => {
				const prefix = m.static ? "static " : "";
				if (m.overloads.length === 0) return [`\`${prefix}${m.name}()\``];
				return m.overloads.map((ov) => `\`${prefix}${m.name}${ov.signature}\``);
			})
			.join(", ");
		lines.push("", `Methods: ${sigs}`);
	}
	return lines;
}

/**
 * Format a complete, compact Markdown API contract for a single symbol
 * (used in per-module `api/<slug>.md` files and `llms-full.txt`).
 *
 * @param {ApiSymbol} sym
 */
export function formatSymbolCompact(sym) {
	const lines = [`#### \`${sym.name}\` (${sym.kind}${sym.since ? `, @since ${sym.since}` : ""})`];
	if (sym.deprecated) {
		const note =
			typeof sym.deprecated === "string" ? ` ${stripInlineMarkdown(sym.deprecated)}` : "";
		lines.push("", `Deprecated:${note || " yes"}`);
	}
	if (sym.summary) lines.push("", stripInlineMarkdown(sym.summary));
	if (sym.values && sym.values.length > 0) {
		lines.push("", `Values: ${sym.values.map((v) => `\`${v.name}\``).join(", ")}`);
	} else if (sym.typeText) {
		lines.push("", `Type: \`${sym.typeText.replace(/\s+/g, " ").trim()}\``);
	}
	if (sym.overloads && sym.overloads.length > 0) {
		const sigs = sym.overloads.map((ov) => `\`${sym.name}${ov.signature}\``).join("; ");
		lines.push("", `Signature: ${sigs}`);
	}
	if (sym.ui5Metadata) lines.push(...formatUi5MetadataLines(sym.ui5Metadata));
	lines.push(...formatMemberLines(sym));
	return lines.join("\n");
}

/**
 * Render a standalone Markdown API document for a single module.
 *
 * @param {ApiModule} mod
 * @param {string} urlBase
 * @param {string} repoRef
 */
function renderApiModuleMarkdown(mod, urlBase, repoRef) {
	const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
	const lines = [
		`# \`${mod.id}\``,
		"",
		`Source: [\`${mod.sourceFile}\`](${GITHUB_REPO_URL}/blob/${repoRef}/${mod.sourceFile}) | HTML Docs: ${urlBase}api/${slug}`,
		"",
	];
	for (const sym of mod.symbols) {
		lines.push(formatSymbolCompact(sym), "");
	}
	return lines.join("\n");
}

/** @param {string[]} items */
function formatCodeList(items) {
	return items.length > 0 ? items.map((d) => `\`${d}\``).join(", ") : "none";
}

/** @param {{ title: string, url: string, summary: string }[]} entries */
function formatGuideLinks(entries) {
	return entries.map((e) =>
		e.summary ? `- [${e.title}](${e.url}): ${e.summary}` : `- [${e.title}](${e.url})`,
	);
}

/**
 * Build `llms.txt`, `llms-full.txt`, and per-page standalone `.md` files from
 * repository sources of truth.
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
	const libManifest = JSON.parse(
		readFileSync(resolve(rootDir, "packages/lib/src/manifest.json"), "utf8"),
	);
	const minUi5Version = libManifest["sap.ui5"]?.dependencies?.minUI5Version ?? "1.127.0";
	const rawBase = options.base ?? process.env.DOCS_BASE;
	const urlBase = resolveLlmsUrlBase(rawBase);
	const repoRef = resolveRepoRefFromBase(rawBase);
	const rawSkillUrl = `https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/${repoRef}/skills/ui5-lib-misc-util/SKILL.md`;

	const gettingStarted = collectGuideEntries(rootDir, "getting-started", urlBase);
	const modules = collectGuideEntries(rootDir, "modules", urlBase);
	const controls = collectGuideEntries(rootDir, "controls", urlBase);
	const patterns = collectGuideEntries(rootDir, "patterns", urlBase);
	const architecture = collectGuideEntries(rootDir, "architecture", urlBase);
	const recipes = collectGuideEntries(rootDir, "recipes", urlBase);

	const totalSymbols = model.modules.reduce((sum, m) => sum + m.symbols.length, 0);
	const leadDescription = `${libPkg.description.replace(/\.?$/, ".")} Packaged as UI5 library \`${model.library}\` with reusable utility modules and \`spatial/*\` visualization controls.`;
	const sortedModules = [...model.modules].toSorted((a, b) => a.id.localeCompare(b.id));
	const apiModuleLinks = sortedModules.map((mod) => {
		const { slug, displayName, summary } = summarizeApiModule(mod);
		return `- [${displayName}](${urlBase}api/${slug}.md): ${summary}`;
	});

	const llmsLines = [
		`# ${libPkg.name}`,
		"",
		`> ${leadDescription}`,
		"",
		`- Version: \`${model.version}\` | Baseline: OpenUI5 ${minUi5Version} | Node: \`${libPkg.engines?.node ?? ">=24"}\``,
		`- Dependencies: ${formatCodeList(Object.keys(libPkg.dependencies ?? {}))} | Optional peer dependencies: ${formatCodeList(Object.keys(libPkg.peerDependencies ?? {}))}`,
		`- Install: \`npm install ${libPkg.name}\` and add \`"${model.library}": {}\` to \`sap.ui5.dependencies.libs\` in \`manifest.json\`.`,
		`- Full plain-text reference (guides + public API summary): [llms-full.txt](${urlBase}llms-full.txt)`,
		`- Agent Skill: [SKILL.md](${rawSkillUrl})`,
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
		`- [API Overview](${urlBase}api/): Complete HTML index of all ${model.modules.length} public modules and ${totalSymbols} exported symbols.`,
		...apiModuleLinks,
		"",
		"## Recipes",
		"",
		...formatGuideLinks(recipes),
		"",
		"## Compatibility & Releases",
		"",
		`- [Compatibility & Releases](${urlBase}migration/): OpenUI5 < 1.127 compatibility notes and release changelog.`,
		"",
	];

	/** @type {Map<string, string>} */
	const markdownFiles = new Map();
	const allGuides = [
		...gettingStarted,
		...modules,
		...controls,
		...patterns,
		...architecture,
		...recipes,
	];
	for (const guide of allGuides) {
		const rewritten = rewriteGuideMarkdownForLlms(guide.cleaned, guide.absFile, {
			rootDir,
			urlBase,
			repoRef,
		}).trim();
		markdownFiles.set(guide.mdRel, `${rewritten}\n`);
	}
	for (const mod of sortedModules) {
		const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
		markdownFiles.set(`api/${slug}.md`, renderApiModuleMarkdown(mod, urlBase, repoRef));
	}

	const bundledGuides = [
		...gettingStarted,
		...modules,
		...controls,
		...patterns,
		...architecture,
	];
	const fullLines = [
		`# ${libPkg.name} — Full Documentation (v${model.version})`,
		"",
		`> ${leadDescription}`,
		"",
		`- Compact index: ${urlBase}llms.txt`,
		`- SDK site: ${urlBase}`,
		`- Repository: ${GITHUB_REPO_URL}`,
		`- Agent Skill: ${rawSkillUrl}`,
		`- Note: Individual recipes (${recipes.length} guides) are published separately under \`${urlBase}guides/recipes/*.md\` and indexed in \`llms.txt\`.`,
		"",
		...bundledGuides.flatMap((guide) => [
			"---",
			"",
			`<!-- Source: docs/${guide.rel} | URL: ${guide.url} -->`,
			"",
			(markdownFiles.get(guide.mdRel) ?? "").trim(),
			"",
		]),
		"---",
		"",
		`# Public API Reference (${model.library} v${model.version})`,
		"",
		`Derived from \`site/.generated/api-model.json\` (${model.modules.length} modules, ${totalSymbols} symbols).`,
		"",
		...sortedModules.flatMap((mod) => {
			const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
			return [
				`### \`${mod.id}\``,
				"",
				`Source: [\`${mod.sourceFile}\`](${GITHUB_REPO_URL}/blob/${repoRef}/${mod.sourceFile}) | Markdown: ${urlBase}api/${slug}.md`,
				"",
				...mod.symbols.flatMap((sym) => [formatSymbolCompact(sym), ""]),
			];
		}),
	];

	return {
		llmsTxt: llmsLines.join("\n"),
		llmsFullTxt: fullLines.join("\n"),
		markdownFiles,
		moduleCount: model.modules.length,
		symbolCount: totalSymbols,
		indexedGuideCount: allGuides.length,
		bundledGuideCount: bundledGuides.length,
	};
}

/**
 * Write `llms.txt`, `llms-full.txt`, and standalone `.md` files into `distDir`.
 *
 * @param {{ distDir?: string, rootDir?: string, apiModelPath?: string, base?: string }} [options]
 */
export function buildLlmsFiles(options = {}) {
	const distDir = resolve(options.distDir ?? DEFAULT_DIST_DIR);
	const result = generateLlmsTexts(options);
	mkdirSync(distDir, { recursive: true });
	writeFileSync(resolve(distDir, "llms.txt"), result.llmsTxt, "utf8");
	writeFileSync(resolve(distDir, "llms-full.txt"), result.llmsFullTxt, "utf8");
	for (const [relPath, content] of result.markdownFiles) {
		const absOut = resolve(distDir, relPath);
		mkdirSync(dirname(absOut), { recursive: true });
		writeFileSync(absOut, content, "utf8");
	}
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
		`build-llms-txt: wrote ${relDist}/llms.txt (${(res.llmsBytes / 1024).toFixed(1)} KB), llms-full.txt (${(res.llmsFullBytes / 1024).toFixed(1)} KB), and ${res.markdownFiles.size} standalone .md files — ${res.indexedGuideCount} guides (${res.bundledGuideCount} bundled), ${res.moduleCount} API modules, ${res.symbolCount} symbols`,
	);
}

if (import.meta.main) {
	main();
}
