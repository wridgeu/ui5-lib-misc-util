import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type DefaultTheme } from "vitepress";
import { SITE_BASE, siteMarkdownOptions } from "./markdown";

const API_MODEL_PATH = resolve(import.meta.dirname, "../.generated/api-model.json");

interface ApiSymbol {
	name: string;
	fqn: string;
	kind: string;
	isDefault: boolean;
}

interface ApiModule {
	id: string;
	fqn: string;
	moduleGroup: string;
	sourceFile: string;
	symbols: ApiSymbol[];
}

interface ApiModel {
	library: string;
	version: string;
	modules: ApiModule[];
}

function loadApiModel(): ApiModel {
	if (!existsSync(API_MODEL_PATH)) {
		throw new Error(
			`Missing ${API_MODEL_PATH}. Run "npm run docs:extract" before building or serving the docs site.`,
		);
	}
	return JSON.parse(readFileSync(API_MODEL_PATH, "utf8")) as ApiModel;
}

function getModuleDisplayName(mod: ApiModule, slug: string): string {
	if (slug === "library") return "library (ui5.misc.util)";
	const defaultSym = mod.symbols.find((s) => s.isDefault);
	return defaultSym ? defaultSym.name : (slug.split("/").at(-1) ?? slug);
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
					const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
					return { text: getModuleDisplayName(mod, slug), link: `/api/${slug}` };
				})
				.toSorted((a, b) => a.text.localeCompare(b.text)),
		}));
}

const apiModel = loadApiModel();

export default defineConfig({
	title: "ui5.misc.util",
	description: "UI5 SDK-style API reference, guides, and live samples for ui5-lib-misc-util",
	base: SITE_BASE,
	cleanUrls: true,
	ignoreDeadLinks: [/^http:\/\/localhost/],
	markdown: siteMarkdownOptions,
	transformPageData(pageData) {
		if (typeof pageData.params?.title === "string") {
			pageData.title = pageData.params.title;
		}
	},
	themeConfig: {
		siteTitle: "ui5.misc.util",
		search: {
			provider: "local",
		},
		nav: [
			{ text: "Getting Started", link: "/guides/getting-started/installation" },
			{ text: "API Reference", link: "/api/" },
			{ text: "Recipes", link: "/guides/recipes/" },
			{ text: "Architecture", link: "/guides/architecture/grid-engine" },
			{ text: "Migration", link: "/migration/" },
		],
		sidebar: {
			"/api/": [{ text: "API Overview", link: "/api/" }, ...buildApiSidebar(apiModel)],
			"/guides/": [
				{
					text: "Getting Started",
					items: [
						{ text: "Installation & TypeScript", link: "/guides/getting-started/installation" },
						{
							text: "Validation, Typing & Scope",
							link: "/guides/getting-started/boundaries-and-scope",
						},
						{ text: "Extraction Guide", link: "/guides/getting-started/extraction-guide" },
						{ text: "Troubleshooting", link: "/guides/getting-started/troubleshooting" },
					],
				},
				{
					text: "Modules",
					items: [
						{ text: "actions", link: "/guides/modules/actions" },
						{ text: "dialog", link: "/guides/modules/dialog" },
						{ text: "focus", link: "/guides/modules/focus" },
						{ text: "messageBoxSequencer", link: "/guides/modules/message-box-sequencer" },
						{ text: "messaging", link: "/guides/modules/messaging" },
						{ text: "odata", link: "/guides/modules/odata" },
						{ text: "scanner", link: "/guides/modules/scanner" },
						{ text: "websocket", link: "/guides/modules/websocket" },
					],
				},
				{
					text: "gridvis Controls",
					items: [
						{ text: "Choosing a Control", link: "/guides/controls/" },
						{ text: "Shared Contracts", link: "/guides/controls/contracts" },
						{ text: "CellGrid", link: "/guides/controls/cellgrid" },
						{ text: "BasicCellGrid", link: "/guides/controls/basiccellgrid" },
						{ text: "CompartmentGrid", link: "/guides/controls/compartmentgrid" },
						{ text: "DynamicGrid", link: "/guides/controls/dynamicgrid" },
					],
				},
				{
					text: "stackvis Controls",
					items: [{ text: "Stackvis (2D/3D Palletization)", link: "/guides/controls/stackvis" }],
				},
				{
					text: "Recipes",
					items: [
						{ text: "Recipes Index", link: "/guides/recipes/" },
						{ text: "actions", link: "/guides/recipes/actions" },
						{ text: "dialog", link: "/guides/recipes/dialog" },
						{ text: "focus", link: "/guides/recipes/focus" },
						{ text: "messageBoxSequencer", link: "/guides/recipes/message-box-sequencer" },
						{ text: "messaging", link: "/guides/recipes/messaging" },
						{ text: "odata", link: "/guides/recipes/odata" },
						{ text: "scanner", link: "/guides/recipes/scanner" },
						{ text: "websocket", link: "/guides/recipes/websocket" },
						{ text: "CellGrid", link: "/guides/recipes/gridvis-cellgrid" },
						{ text: "BasicCellGrid", link: "/guides/recipes/gridvis-basiccellgrid" },
						{ text: "CompartmentGrid", link: "/guides/recipes/gridvis-compartmentgrid" },
						{ text: "DynamicGrid", link: "/guides/recipes/gridvis-dynamicgrid" },
						{ text: "Stackvis", link: "/guides/recipes/stackvis" },
						{ text: "EWM Pick & Pack Showcase", link: "/guides/recipes/ewm-packstation" },
					],
				},
				{
					text: "Patterns",
					items: [
						{ text: "Derived Action State", link: "/guides/patterns/derived-action-state" },
						{
							text: "State Libraries Comparison",
							link: "/guides/patterns/state-libraries-comparison",
						},
					],
				},
				{
					text: "Architecture",
					items: [
						{ text: "GridEngine (ATR)", link: "/guides/architecture/grid-engine" },
						{ text: "CellGrid Mechanics", link: "/guides/architecture/cellgrid-mechanics" },
						{ text: "Messaging Pipeline", link: "/guides/architecture/messaging-pipeline" },
						{
							text: "UI5 Library Conventions",
							link: "/guides/architecture/ui5-library-conventions",
						},
					],
				},
			],
			"/migration/": [
				{
					text: "Migration & Releases",
					items: [
						{ text: "Version Breaking Changes", link: "/migration/" },
						{
							text: "OpenUI5 < 1.127",
							link: "/guides/getting-started/installation#using-the-library-on-openui5-1120-1126",
						},
						{ text: "API Compatibility Table", link: "/guides/getting-started/extraction-guide" },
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
