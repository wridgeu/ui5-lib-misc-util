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
	const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
	return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export const SITE_ROOT = resolve(import.meta.dirname, "..");
export const SITE_BASE = normalizeBase(process.env.DOCS_BASE);

export const siteMarkdownOptions: MarkdownOptions = {
	anchor: {
		slugify: githubSlugify,
	},
	config(md) {
		const defaultFence = md.renderer.rules.fence;
		md.renderer.rules.fence = (tokens, idx, options, env, self) => {
			const token = tokens[idx];
			if (token.info.trim() === "mermaid") {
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
