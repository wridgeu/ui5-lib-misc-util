import { existsSync, readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import type { MarkdownRenderer } from "vitepress";
import type { ApiModule, ApiSymbol } from "../../scripts/docs/api-model";
import { getApiSlug, getModuleDisplayName } from "../../scripts/docs/api-snippets.mjs";
import { stripDocsBreadcrumb } from "../../scripts/docs/guide-markdown.mjs";
import { getSiteMarkdownRenderer, SITE_ROOT } from "./markdown";

export interface SearchSection {
	anchor: string;
	titles: string[];
	text: string;
}

const DOCS_DIR = resolve(SITE_ROOT, "../docs");

function normalizeWhitespace(raw: string): string {
	return raw.replace(/\s+/g, " ").trim();
}

function cleanPlainText(raw: string): string {
	return normalizeWhitespace(
		raw
			.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
			.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
			.replace(/<[^>]+>/g, " ")
			.replace(/`([^`]*)`/g, "$1")
			.replace(/[*_~>#|]+/g, " "),
	);
}

function resolveGuideFile(slug: string): string | null {
	const direct = resolve(DOCS_DIR, `${slug}.md`);
	if (existsSync(direct)) return direct;
	if (slug.endsWith("/index")) {
		const readme = resolve(DOCS_DIR, slug.slice(0, -"/index".length), "README.md");
		if (existsSync(readme)) return readme;
	}
	return null;
}

function formatGuidePageTitle(rawTitle: string, isRecipe: boolean): string {
	if (!isRecipe || /recipe/i.test(rawTitle)) return rawTitle;
	return `Recipes: ${rawTitle}`;
}

type MdToken = ReturnType<MarkdownRenderer["parse"]>[number];

function extractInlineText(token: MdToken): string {
	if (!token.children?.length) return token.content;
	const parts: string[] = [];
	for (const child of token.children) {
		if (child.type === "text" || child.type === "code_inline" || child.type === "image") {
			parts.push(child.content);
		} else if (child.type === "softbreak" || child.type === "hardbreak") {
			parts.push(" ");
		}
	}
	return normalizeWhitespace(parts.join(""));
}

function splitGuideTokens(slug: string, tokens: MdToken[]): SearchSection[] {
	const isRecipe = slug.startsWith("recipes/") && slug !== "recipes/index";
	const sections: SearchSection[] = [];
	const headings = [slug.split("/").at(-1) ?? slug];
	let currentTitles: string[] = [];
	let currentAnchor = "";
	let buffer: string[] = [];

	const flush = (): void => {
		const text = normalizeWhitespace(buffer.join(" "));
		if (currentTitles.length > 0 && (text.length > 0 || currentAnchor === "")) {
			sections.push({ anchor: currentAnchor, titles: [...currentTitles], text });
		}
		buffer = [];
	};

	for (let i = 0; i < tokens.length; i += 1) {
		const token = tokens[i];
		if (token.type === "heading_open") {
			const level = Number(token.tag.slice(1));
			const inlineToken = tokens[i + 1];
			if (level <= 3 && inlineToken?.type === "inline") {
				flush();
				const headingText = extractInlineText(inlineToken);
				// Replace siblings and keep only ancestors. A missing heading level leaves a gap.
				headings.length = level - 1;
				headings.push(
					level === 1 ? formatGuidePageTitle(headingText, isRecipe) : headingText,
				);
				currentTitles = headings.filter(Boolean);
				currentAnchor = level === 1 ? "" : (token.attrGet("id") ?? "");
				i += 2;
				continue;
			}
		}
		if (token.type === "inline") {
			buffer.push(extractInlineText(token));
		}
	}
	flush();
	return sections;
}

function appendEntries(
	parts: string[],
	entries: Array<{ name: string; summary?: string; value?: string }> | null | undefined,
): void {
	if (!entries) return;
	for (const entry of entries) {
		parts.push(entry.name);
		if (entry.value && entry.value !== entry.name) parts.push(entry.value);
		if (entry.summary) parts.push(entry.summary);
	}
}

function appendDescription(parts: string[], doc: Pick<ApiSymbol, "summary" | "description">): void {
	if (doc.summary) parts.push(doc.summary);
	if (doc.description && doc.description !== doc.summary) parts.push(doc.description);
}

function summarizeApiSymbol(sym: ApiSymbol): string {
	const parts: string[] = [sym.name, sym.fqn];
	appendDescription(parts, sym);
	appendEntries(parts, sym.values);
	for (const ctor of sym.members?.constructors ?? []) {
		appendDescription(parts, ctor);
		for (const [name, description] of Object.entries(ctor.paramsDoc ?? {})) {
			parts.push(name, description);
		}
	}
	const meta = sym.ui5Metadata;
	if (meta) {
		appendEntries(parts, meta.properties);
		appendEntries(parts, meta.aggregations);
		appendEntries(parts, meta.associations);
		appendEntries(parts, meta.events);
		for (const event of meta.events) appendEntries(parts, event.parameters);
	}
	appendEntries(parts, sym.members?.methods);
	appendEntries(parts, sym.members?.properties);
	return cleanPlainText(parts.join(" "));
}

function buildApiSections(mod: ApiModule, slug: string): SearchSection[] {
	const displayName = getModuleDisplayName(mod, slug);
	const pageTitle = `API: ${displayName}`;
	const textParts = [
		cleanPlainText(`${mod.id} ${mod.fqn}`),
		...mod.symbols.map(summarizeApiSymbol),
	];
	return [
		{
			anchor: "",
			titles: [pageTitle],
			text: textParts.join(" "),
		},
	];
}

/**
 * Splits dynamic VitePress route pages (`guides/[slug].md`, `api/[slug].md`) into MiniSearch
 * sections using VitePress's own cached `markdown-it` parser so local `Ctrl+K` search indexes
 * all guides, recipes, and API reference pages. Static Markdown pages return `undefined` so
 * VitePress falls back to its built-in `splitPageIntoSections(html)`.
 */
export function createDynamicSearchSplitter(
	modules: ApiModule[],
): (path: string, html: string) => Promise<SearchSection[]> {
	const apiBySlug = new Map<string, ApiModule>();
	for (const mod of modules) {
		apiBySlug.set(getApiSlug(mod.id), mod);
	}
	let mdPromise: Promise<MarkdownRenderer> | null = null;

	return async (filePath: string, html: string): Promise<SearchSection[]> => {
		if (html.trim().length > 0) {
			// VitePress falls back via `?? splitPageIntoSections(html)` when `_splitIntoSections` returns undefined,
			// though its published d.ts omits `| undefined` from the return type.
			return undefined as unknown as SearchSection[];
		}
		const rel = relative(SITE_ROOT, filePath).replaceAll(sep, "/");
		if (rel.startsWith("guides/") && rel.endsWith(".md")) {
			const slug = rel.slice("guides/".length, -".md".length);
			const sourceFile = resolveGuideFile(slug);
			if (!sourceFile) return [];
			const raw = stripDocsBreadcrumb(readFileSync(sourceFile, "utf8"));
			mdPromise ??= getSiteMarkdownRenderer();
			const md = await mdPromise;
			return splitGuideTokens(slug, md.parse(raw, { path: sourceFile }));
		}
		if (rel.startsWith("api/") && rel.endsWith(".md")) {
			const slug = rel.slice("api/".length, -".md".length);
			const mod = apiBySlug.get(slug);
			return mod ? buildApiSections(mod, slug) : [];
		}
		return [];
	};
}
