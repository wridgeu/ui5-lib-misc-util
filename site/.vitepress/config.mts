import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type DefaultTheme, type HeadConfig } from "vitepress";
import type { ApiModel } from "../../scripts/docs/api-model";
import { getApiSlug, getModuleDisplayName } from "../../scripts/docs/api-snippets.mjs";
import { collectGuideSidebar } from "../../scripts/docs/guide-markdown.mjs";
import { SITE_BASE, SITE_ROOT, siteMarkdownOptions } from "./markdown";
import { createDynamicSearchSplitter, searchIndexAssets } from "./searchIndex";

const REPO_ROOT = resolve(SITE_ROOT, "..");
const API_MODEL_PATH = resolve(import.meta.dirname, "../.generated/api-model.json");

function loadApiModel(): ApiModel {
	if (!existsSync(API_MODEL_PATH)) {
		throw new Error(
			`Missing ${API_MODEL_PATH}. Run "npm run docs:extract" before building or serving the docs site.`,
		);
	}
	return JSON.parse(readFileSync(API_MODEL_PATH, "utf8")) as ApiModel;
}

function buildApiSidebar(model: ApiModel): DefaultTheme.SidebarItem[] {
	const grouped = Object.groupBy(model.modules, (mod) => mod.moduleGroup);

	return Object.entries(grouped)
		.toSorted(([a], [b]) => a.localeCompare(b))
		.map(([group, mods]) => ({
			text: group,
			collapsed: false,
			items: (mods ?? [])
				.map((mod) => {
					const slug = getApiSlug(mod.id);
					return { text: getModuleDisplayName(mod, slug), link: `/api/${slug}` };
				})
				.toSorted((a, b) => a.text.localeCompare(b.text)),
		}));
}

const apiModel = loadApiModel();
const guideSidebar = collectGuideSidebar(REPO_ROOT);

export default defineConfig({
	title: "ui5.misc.util",
	description: "UI5 SDK-style API reference, guides, and live samples for ui5-lib-misc-util",
	base: SITE_BASE,
	cleanUrls: true,
	ignoreDeadLinks: "localhostLinks",
	head: [["link", { rel: "describedby", href: `${SITE_BASE}llms.txt` }]],
	markdown: siteMarkdownOptions,
	vite: { plugins: [searchIndexAssets] },
	transformHead({ pageData }): HeadConfig[] | undefined {
		const path = pageData.relativePath;
		if (path.startsWith("guides/") || (path.startsWith("api/") && path !== "api/index.md")) {
			return [["link", { rel: "alternate", type: "text/markdown", href: SITE_BASE + path }]];
		}
		return undefined;
	},
	transformPageData(pageData) {
		if (typeof pageData.params?.title === "string") {
			pageData.title = pageData.params.title;
		}
	},
	themeConfig: {
		outline: [2, 3],
		search: {
			provider: "local",
			options: {
				miniSearch: {
					_splitIntoSections: createDynamicSearchSplitter(apiModel.modules),
				},
			},
		},
		nav: [
			{
				text: "Guides",
				link: "/guides/getting-started/installation",
				activeMatch: "^/guides/(?!recipes/|architecture/|patterns/)",
			},
			{ text: "API", link: "/api/", activeMatch: "^/api/" },
			{ text: "Recipes", link: "/guides/recipes/", activeMatch: "^/guides/recipes/" },
			{
				text: "Architecture",
				items: [
					{
						text: "Architecture",
						items: guideSidebar.architecture,
					},
					{
						text: "Patterns",
						items: guideSidebar.patterns,
					},
				],
			},
			{ text: "Compatibility", link: "/migration/", activeMatch: "^/migration/" },
		],
		sidebar: {
			"/api/": [{ text: "API Overview", link: "/api/" }, ...buildApiSidebar(apiModel)],
			// Recipes get their own sidebar so their labels do not repeat the module/control guide labels.
			"/guides/recipes/": guideSidebar.recipes,
			"/guides/": guideSidebar.guides,
			"/migration/": [
				{
					text: "Compatibility",
					items: [
						{ text: "Release Notes", link: "/migration/" },
						{
							text: "OpenUI5 < 1.127",
							link: "/guides/getting-started/installation#using-the-library-on-openui5-1120-1126",
						},
						{
							text: "API Compatibility Table",
							link: "/guides/getting-started/extraction-guide#api-compatibility-reference",
						},
					],
				},
			],
		},
		socialLinks: [
			{ icon: "github", link: "https://github.com/wridgeu/ui5-lib-misc-util" },
			{ icon: "npm", link: "https://www.npmjs.com/package/ui5-lib-misc-util" },
		],
	},
});
