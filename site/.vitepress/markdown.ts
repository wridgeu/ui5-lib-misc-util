import {
	normalizeBase,
	resolveLlmsUrlBase,
	resolveRepoRefFromBase,
	snapshotLink,
} from "../../scripts/docs/versions.mjs";
import { resolve } from "node:path";
import { render as renderMermaid } from "pele";
import { createMarkdownRenderer, type MarkdownOptions, type MarkdownRenderer } from "vitepress";

import { githubSlugify } from "../../scripts/docs/markdown.mjs";

export const SITE_ROOT = resolve(import.meta.dirname, "..");
export const SITE_BASE = normalizeBase(process.env.DOCS_BASE);

export const siteMarkdownOptions: MarkdownOptions = {
	anchor: {
		slugify: githubSlugify,
	},
	image: {
		lazyLoading: true,
	},
	config(md) {
		// JSDoc descriptions and other site-only Markdown bypass the guide loader.
		const repoRef = resolveRepoRefFromBase(SITE_BASE);
		const urlBase = resolveLlmsUrlBase(SITE_BASE);
		md.core.ruler.push("snapshot-links", ({ tokens }) => {
			for (const token of tokens) {
				for (const child of token.children ?? []) {
					const attr = child.type === "image" ? "src" : "href";
					const url = child.attrGet(attr);
					if (!url) continue;
					const pinned = snapshotLink(url, urlBase, repoRef);
					if (pinned) child.attrSet(attr, pinned.url);
				}
			}
		});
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
