import { resolve } from "node:path";
import { render as renderMermaid } from "pele";
import { createMarkdownRenderer, type MarkdownOptions, type MarkdownRenderer } from "vitepress";

export function githubSlugify(heading: string): string {
	return heading
		.toLowerCase()
		.replace(/<[^>]*>/g, "")
		.replace(/[^\w\s-]/g, "")
		.trim()
		.replace(/ /g, "-");
}

export function normalizeBase(raw: string | undefined): string {
	const trimmed = raw?.trim();
	if (!trimmed || trimmed === "/") return "/";
	return `/${trimmed}/`.replace(/\/+/g, "/");
}

export const SITE_ROOT = resolve(import.meta.dirname, "..");
export const SITE_BASE = normalizeBase(process.env.DOCS_BASE);

export function getApiSlug(moduleId: string): string {
	return moduleId.replace(/^ui5\/misc\/util\//, "");
}

export function getModuleDisplayName(
	mod: { symbols: ReadonlyArray<{ name: string; isDefault: boolean }> },
	slug: string,
): string {
	if (slug === "library") return "ui5.misc.util";
	const defaultSym = mod.symbols.find((s) => s.isDefault);
	return defaultSym?.name ?? slug.split("/").at(-1) ?? slug;
}

export const siteMarkdownOptions: MarkdownOptions = {
	anchor: {
		slugify: githubSlugify,
	},
	config(md) {
		const defaultFence = md.renderer.rules.fence;
		md.renderer.rules.fence = (tokens, idx, options, env, self) => {
			const token = tokens[idx];
			if (token.info.trim().split(/\s+/, 1)[0] === "mermaid") {
				const { svg } = renderMermaid(token.content);
				return `<div class="sdk-mermaid pele" v-pre>${svg}</div>\n`;
			}
			return defaultFence
				? defaultFence(tokens, idx, options, env, self)
				: self.renderToken(tokens, idx, options);
		};
	},
};

/**
 * VitePress caches a single module-level markdown-it instance (`if (md) return md;`).
 * Any `.paths.ts` or `.data.ts` loader that calls `createMarkdownRenderer` before VitePress
 * initializes its own renderer MUST pass the exact `siteMarkdownOptions` and `SITE_BASE`,
 * otherwise custom fence rules (such as Mermaid rendering) and anchor slugification are lost.
 */
export function getSiteMarkdownRenderer(): Promise<MarkdownRenderer> {
	return createMarkdownRenderer(SITE_ROOT, siteMarkdownOptions, SITE_BASE);
}

export function withHtmlDisabled<T>(md: MarkdownRenderer, fn: () => T): T {
	const prevHtml = md.options.html;
	md.options.html = false;
	try {
		return fn();
	} finally {
		md.options.html = prevHtml;
	}
}
