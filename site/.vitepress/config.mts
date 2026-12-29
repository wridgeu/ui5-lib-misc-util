import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type DefaultTheme, type HeadConfig } from "vitepress";
import type { ApiModel } from "../../scripts/docs/api-model";
import { getApiSlug, getModuleDisplayName } from "../../scripts/docs/api-snippets.mjs";
import { SITE_BASE, siteMarkdownOptions } from "./markdown";
import { createDynamicSearchSplitter, searchIndexAssets } from "./searchIndex";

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

const ARCHITECTURE_ITEMS = [
	{ text: "GridEngine (ATR)", link: "/guides/architecture/grid-engine" },
	{ text: "CellGrid Mechanics", link: "/guides/architecture/cellgrid-mechanics" },
	{ text: "Stack Projection & Painter's Order", link: "/guides/architecture/stack-projection" },
	{ text: "Messaging Pipeline", link: "/guides/architecture/messaging-pipeline" },
	{ text: "UI5 Library Conventions", link: "/guides/architecture/ui5-library-conventions" },
];

const PATTERN_ITEMS = [
	{ text: "Derived Action State", link: "/guides/patterns/derived-action-state" },
	{ text: "State Libraries Comparison", link: "/guides/patterns/state-libraries-comparison" },
];

const apiModel = loadApiModel();

export default defineConfig({
	title: "ui5.misc.util",
	description: "UI5 SDK-style API reference, guides, and live samples for ui5-lib-misc-util",
	base: SITE_BASE,
	cleanUrls: true,
	ignoreDeadLinks: [/^http:\/\/localhost/],
	markdown: siteMarkdownOptions,
	vite: { plugins: [searchIndexAssets] },
	transformHead({ pageData }) {
		const head: HeadConfig[] = [["link", { rel: "describedby", href: `${SITE_BASE}llms.txt` }]];
		const path = pageData.relativePath;
		if (path.startsWith("guides/") || (path.startsWith("api/") && path !== "api/index.md")) {
			head.push([
				"link",
				{ rel: "alternate", type: "text/markdown", href: SITE_BASE + path },
			]);
		}
		return head;
	},
	transformPageData(pageData) {
		if (typeof pageData.params?.title === "string") {
			pageData.title = pageData.params.title;
		}
	},
	themeConfig: {
		siteTitle: "ui5.misc.util",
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
						items: ARCHITECTURE_ITEMS,
					},
					{
						text: "Patterns",
						items: PATTERN_ITEMS,
					},
				],
			},
			{ text: "Compatibility", link: "/migration/", activeMatch: "^/migration/" },
		],
		sidebar: {
			"/api/": [{ text: "API Overview", link: "/api/" }, ...buildApiSidebar(apiModel)],
			// Recipes get their own sidebar so their labels do not repeat the module/control guide labels.
			"/guides/recipes/": [
				{
					text: "Recipes & Playgrounds",
					items: [
						{ text: "Overview", link: "/guides/recipes/" },
						{ text: "Actions & ConfirmAction", link: "/guides/recipes/actions" },
						{ text: "Barcode", link: "/guides/recipes/barcode" },
						{ text: "Dialog", link: "/guides/recipes/dialog" },
						{ text: "Feedback", link: "/guides/recipes/feedback" },
						{ text: "Focus", link: "/guides/recipes/focus" },
						{
							text: "MessageBox Sequencer",
							link: "/guides/recipes/message-box-sequencer",
						},
						{ text: "Messaging", link: "/guides/recipes/messaging" },
						{ text: "OData", link: "/guides/recipes/odata" },
						{ text: "Scanner", link: "/guides/recipes/scanner" },
						{ text: "WebSocket", link: "/guides/recipes/websocket" },
						{ text: "CellGrid", link: "/guides/recipes/gridvis-cellgrid" },
						{ text: "BasicCellGrid", link: "/guides/recipes/gridvis-basiccellgrid" },
						{
							text: "CompartmentGrid",
							link: "/guides/recipes/gridvis-compartmentgrid",
						},
						{ text: "DynamicGrid", link: "/guides/recipes/gridvis-dynamicgrid" },
						{ text: "Stack Views", link: "/guides/recipes/stackvis" },
						{
							text: "Stack Views: Customization",
							link: "/guides/recipes/stackvis-customization",
						},
						{
							text: "EWM Pick & Pack Showcase",
							link: "/guides/recipes/ewm-packstation",
						},
					],
				},
			],
			"/guides/": [
				{
					text: "Getting Started",
					items: [
						{
							text: "Installation & TypeScript",
							link: "/guides/getting-started/installation",
						},
						{
							text: "Validation, Typing & Scope",
							link: "/guides/getting-started/boundaries-and-scope",
						},
						{
							text: "Extraction Guide",
							link: "/guides/getting-started/extraction-guide",
						},
						{
							text: "Troubleshooting",
							link: "/guides/getting-started/troubleshooting",
						},
					],
				},
				{
					text: "Modules",
					items: [
						{ text: "Actions & ConfirmAction", link: "/guides/modules/actions" },
						{ text: "Barcode", link: "/guides/modules/barcode" },
						{ text: "Dialog", link: "/guides/modules/dialog" },
						{ text: "Event delegates", link: "/guides/modules/event" },
						{ text: "Feedback", link: "/guides/modules/feedback" },
						{ text: "Focus", link: "/guides/modules/focus" },
						{
							text: "MessageBox Sequencer",
							link: "/guides/modules/message-box-sequencer",
						},
						{ text: "Messaging", link: "/guides/modules/messaging" },
						{ text: "OData", link: "/guides/modules/odata" },
						{ text: "Scanner", link: "/guides/modules/scanner" },
						{ text: "WebSocket", link: "/guides/modules/websocket" },
					],
				},
				{
					text: "Spatial Controls",
					items: [
						{ text: "Choosing a Control", link: "/guides/controls/" },
						{ text: "Shared Contracts", link: "/guides/controls/contracts" },
						{ text: "CellGrid", link: "/guides/controls/cellgrid" },
						{ text: "BasicCellGrid", link: "/guides/controls/basiccellgrid" },
						{ text: "CompartmentGrid", link: "/guides/controls/compartmentgrid" },
						{ text: "DynamicGrid", link: "/guides/controls/dynamicgrid" },
						{
							text: "Stack Views (2D/3D Palletization)",
							link: "/guides/controls/stackvis",
						},
					],
				},
				{
					text: "Patterns",
					items: PATTERN_ITEMS,
				},
				{
					text: "Architecture",
					items: ARCHITECTURE_ITEMS,
				},
			],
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
