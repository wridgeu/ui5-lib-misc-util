#!/usr/bin/env node
// Generate llmstxt.org-compliant `llms.txt`, `llms-full.txt`, and per-page
// standalone `.md` files (`guides/**/*.md`, `api/**/*.md`) into the built
// VitePress site directory (`site/.vitepress/dist/`). All inventories and
// metadata are derived directly from `site/.generated/api-model.json`, `docs/`,
// `packages/lib/package.json`, and `packages/lib/src/manifest.json`.
//
// Usage: node scripts/docs/build-llms-txt.mjs [--dist-dir <dir>] [--base <path>]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { renderApiModule } from "./api-markdown.mjs";
import { getApiSlug, getModuleDisplayName } from "./api-snippets.mjs";
import { markdown, rewriteMarkdown, stripInlineMarkdown } from "./markdown.mjs";
import { checkSince } from "./check-since.mjs";
import {
	GITHUB_REPO_URL,
	resolveLlmsUrlBase,
	resolveRepoRefFromBase,
	SKILL_PATH,
	snapshotLink,
} from "./versions.mjs";
import { collectGuideSections, rewriteGuideMarkdown, toPosix } from "./guide-markdown.mjs";

/** @import {ApiModel, ApiModule} from "./api-model.ts" */

const ROOT = resolve(import.meta.dirname, "../..");
const DEFAULT_DIST_DIR = resolve(ROOT, "site/.vitepress/dist");
const DEFAULT_API_MODEL = resolve(ROOT, "site/.generated/api-model.json");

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

/**
 * Prefer introductory prose. Skip recipe metadata, standalone images, snippet
 * directives, and paragraphs nested inside lists or callouts.
 * @param {string} source
 * @param {string} fallback
 */
export function summarizeGuide(source, fallback) {
	const tokens = markdown.parse(source, {});
	let title = fallback;
	let section = "";
	for (const [i, token] of tokens.entries()) {
		if (token.level !== 0) continue;
		if (token.type === "heading_open") {
			const heading = stripInlineMarkdown(tokens[i + 1].content);
			if (token.tag === "h1") title = heading;
			else if (!section) section = heading;
		}
		if (token.type !== "paragraph_open") continue;
		const inline = tokens[i + 1];
		if (
			!inline.children?.some((child) => child.type === "text" || child.type === "code_inline")
		)
			continue;
		const text = stripInlineMarkdown(inline.content);
		if (!text || /^(?:Demo(?: views?)?|Lib references?|Fragments?|API):|^<<</i.test(text))
			continue;
		return { title, summary: summarizeOneLine(text) };
	}
	return { title, summary: summarizeOneLine(section) };
}

/**
 * Pick a concise display name and summary for an API module.
 *
 * @param {ApiModule} mod
 */
function summarizeApiModule(mod) {
	const slug = getApiSlug(mod.id);
	const defaultSym = mod.symbols.find((s) => s.isDefault);
	const displayName = getModuleDisplayName(mod, slug);
	const rawSummary = defaultSym?.summary
		? stripInlineMarkdown(defaultSym.summary)
		: `Exports: ${mod.symbols.map((s) => s.name).join(", ")}`;
	return {
		slug,
		displayName,
		summary: summarizeOneLine(rawSummary, 160),
	};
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

/** @param {string} apiModelPath @param {string} repoRef */
function readApiModel(apiModelPath, repoRef) {
	if (!existsSync(apiModelPath)) {
		throw new Error(`Missing API model at ${apiModelPath}. Run "npm run docs:extract" first.`);
	}
	/** @type {ApiModel} */
	const model = JSON.parse(readFileSync(apiModelPath, "utf8"));
	if (repoRef !== "main") {
		const { errors } = checkSince(model, repoRef);
		if (errors.length) throw new Error(errors.join("\n"));
	}
	return model;
}

/**
 * Build `llms.txt`, `llms-full.txt`, and per-page standalone `.md` files from
 * repository sources of truth.
 *
 * @param {{ rootDir?: string, apiModelPath?: string, base?: string }} [options]
 */
export function generateLlmsTexts(options = {}) {
	const rootDir = resolve(options.rootDir ?? ROOT);
	const rawBase = options.base ?? process.env.DOCS_BASE;
	const urlBase = resolveLlmsUrlBase(rawBase);
	const repoRef = resolveRepoRefFromBase(rawBase);
	const model = readApiModel(resolve(options.apiModelPath ?? DEFAULT_API_MODEL), repoRef);
	const libPkg = JSON.parse(readFileSync(resolve(rootDir, "packages/lib/package.json"), "utf8"));
	const libManifest = JSON.parse(
		readFileSync(resolve(rootDir, "packages/lib/src/manifest.json"), "utf8"),
	);
	const minUi5Version = libManifest["sap.ui5"]?.dependencies?.minUI5Version;
	if (!minUi5Version) {
		throw new Error(
			"Missing sap.ui5.dependencies.minUI5Version in packages/lib/src/manifest.json",
		);
	}
	const nodeRange = libPkg.engines?.node;
	if (!nodeRange) {
		throw new Error("Missing engines.node in packages/lib/package.json");
	}
	const skillUrl = urlBase + SKILL_PATH;
	const sections = collectGuideSections(rootDir).map(({ title, separate, guides }) => ({
		title,
		separate,
		guides: guides.map((guide) => {
			const mdRel = `guides/${guide.slug}.md`;
			return {
				...guide,
				mdRel,
				url: urlBase + mdRel,
				...summarizeGuide(guide.cleaned, guide.slug),
			};
		}),
	}));
	const allGuides = sections.flatMap((section) => section.guides);
	const bundledGuides = sections.flatMap((section) => (section.separate ? [] : section.guides));
	const formatSections = (/** @type {boolean} */ separate) =>
		sections.flatMap((section) =>
			Boolean(section.separate) === separate
				? [`## ${section.title}`, "", ...formatGuideLinks(section.guides), ""]
				: [],
		);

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
		`- Version: \`${model.version}\` | Baseline: OpenUI5 ${minUi5Version} | Node: \`${nodeRange}\``,
		`- Dependencies: ${formatCodeList(Object.keys(libPkg.dependencies ?? {}))} | Optional peer dependencies: ${formatCodeList(Object.keys(libPkg.peerDependencies ?? {}))}`,
		`- Install: \`npm install ${libPkg.name}\` and add \`"${model.library}": {}\` to \`sap.ui5.dependencies.libs\` in \`manifest.json\`.`,
		`- Full plain-text reference (guides + public API summary): [llms-full.txt](${urlBase}llms-full.txt)`,
		`- Agent Skill: [SKILL.md](${skillUrl})`,
		`- SDK Site: ${urlBase}`,
		"",
		...formatSections(false),
		"## API Reference",
		"",
		`- [API Overview](${urlBase}api/): Complete HTML index of all ${model.modules.length} public modules and ${totalSymbols} exported symbols.`,
		...apiModuleLinks,
		"",
		...formatSections(true),
		"## Compatibility & Releases",
		"",
		`- [Compatibility & Releases](${urlBase}migration/): OpenUI5 < 1.127 compatibility notes and release changelog.`,
		"",
	];

	/** @type {Map<string, string>} */
	const markdownFiles = new Map();
	const skill = readFileSync(resolve(rootDir, SKILL_PATH), "utf8");
	markdownFiles.set(
		SKILL_PATH,
		rewriteMarkdown(skill, (target) => snapshotLink(target, urlBase, repoRef)),
	);
	for (const guide of allGuides) {
		const rewritten = rewriteGuideMarkdown(guide.cleaned, guide.absFile, {
			rootDir,
			repoRef,
			output: { format: "markdown", base: urlBase },
		}).trim();
		markdownFiles.set(guide.mdRel, `${rewritten}\n`);
	}
	const apiPages = sortedModules.map((mod) => renderApiModule(mod, urlBase, repoRef));
	for (const { slug, standalone } of apiPages) {
		markdownFiles.set(`api/${slug}.md`, standalone);
	}

	const fullLines = [
		`# ${libPkg.name} — Full Documentation (v${model.version})`,
		"",
		`> ${leadDescription}`,
		"",
		`- Compact index: [llms.txt](${urlBase}llms.txt)`,
		`- SDK site: ${urlBase}`,
		`- Repository: ${GITHUB_REPO_URL}`,
		`- Agent Skill: [SKILL.md](${skillUrl})`,
		`- Note: Individual recipes (${allGuides.length - bundledGuides.length} guides) are published separately under \`${urlBase}guides/recipes/*.md\` and indexed in \`llms.txt\`.`,
		"",
		...bundledGuides.flatMap((guide) => {
			const content = markdownFiles.get(guide.mdRel);
			if (content === undefined) {
				throw new Error(`Missing rendered guide Markdown for ${guide.mdRel}`);
			}
			// Scope guide-local #anchor links to each guide's standalone URL so
			// duplicate heading slugs across concatenated guides never collide.
			const bundled = rewriteMarkdown(content.trim(), (target) =>
				target.startsWith("#") ? { url: guide.url + target } : undefined,
			);
			return [
				"---",
				"",
				`<!-- Source: docs/${guide.rel} | URL: ${guide.url} -->`,
				"",
				bundled,
				"",
			];
		}),
		"---",
		"",
		`# Public API Reference (${model.library} v${model.version})`,
		"",
		`Derived from \`site/.generated/api-model.json\` (${model.modules.length} modules, ${totalSymbols} symbols).`,
		"",
		...apiPages.map((page) => page.bundled),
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
		`build-llms-txt: wrote ${relDist}/llms.txt (${(res.llmsBytes / 1024).toFixed(1)} KB), llms-full.txt (${(res.llmsFullBytes / 1024).toFixed(1)} KB), and ${res.markdownFiles.size} standalone .md files — ${res.indexedGuideCount} guides (${res.bundledGuideCount} bundled), ${res.moduleCount} API modules, ${res.symbolCount} symbols, 1 skill`,
	);
}

if (import.meta.main) {
	main();
}
