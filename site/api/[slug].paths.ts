import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const API_MODEL_PATH = resolve(process.cwd(), ".generated/api-model.json");

const DEMO_ROUTES: Record<string, { route: string; requiresBackend?: boolean; recipe: string }> = {
	actions: { route: "actions", recipe: "/guides/recipes/actions" },
	dialog: { route: "dialog", recipe: "/guides/recipes/dialog" },
	focus: { route: "focus", recipe: "/guides/recipes/focus" },
	messageBoxSequencer: {
		route: "message-box-sequencer",
		recipe: "/guides/recipes/message-box-sequencer",
	},
	messaging: { route: "messaging", recipe: "/guides/recipes/messaging" },
	odata: { route: "odata-promisifier", requiresBackend: true, recipe: "/guides/recipes/odata" },
	scanner: { route: "scanner", recipe: "/guides/recipes/scanner" },
	websocket: { route: "websocket", requiresBackend: true, recipe: "/guides/recipes/websocket" },
	"gridvis/cellgrid": { route: "gridvis-cellgrid", recipe: "/guides/recipes/gridvis-cellgrid" },
	"gridvis/basiccellgrid": {
		route: "gridvis-basiccellgrid",
		recipe: "/guides/recipes/gridvis-basiccellgrid",
	},
	"gridvis/compartmentgrid": {
		route: "gridvis-compartmentgrid",
		recipe: "/guides/recipes/gridvis-compartmentgrid",
	},
	"gridvis/dynamicgrid": {
		route: "gridvis-dynamicgrid",
		recipe: "/guides/recipes/gridvis-dynamicgrid",
	},
};

export default {
	paths() {
		if (!existsSync(API_MODEL_PATH)) return [];
		const model = JSON.parse(readFileSync(API_MODEL_PATH, "utf8")) as {
			modules: Array<{
				id: string;
				fqn: string;
				moduleGroup: string;
				sourceFile: string;
				symbols: Array<{ name: string; isDefault: boolean }>;
			}>;
		};

		return model.modules.map((mod) => {
			const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
			const defaultSym = mod.symbols.find((s) => s.isDefault);
			const moduleName =
				slug === "library" ? "ui5.misc.util" : (defaultSym?.name ?? slug.split("/").at(-1) ?? slug);
			const sample = DEMO_ROUTES[mod.moduleGroup];
			return {
				params: {
					slug,
					title: moduleName,
					moduleId: mod.id,
					moduleFqn: mod.fqn,
					sourceFile: mod.sourceFile,
					symbols: mod.symbols,
					demoRoute: sample?.route ?? null,
					demoRequiresBackend: Boolean(sample?.requiresBackend),
					recipeLink: sample?.recipe ?? null,
				},
			};
		});
	},
};
