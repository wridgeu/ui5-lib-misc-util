export interface DemoSample {
	route: string;
	label: string;
}

export interface DemoGroupConfig {
	samples: readonly DemoSample[];
	requiresBackend?: boolean;
	recipe: string;
	guide: string;
}

export interface ResolvedDemoConfig {
	samples: DemoSample[];
	requiresBackend: boolean;
	recipe: string | null;
	guide: string;
}

const GUIDE_ONLY_GROUPS: Record<string, string> = {
	event: "/guides/modules/focus#one-shot-delegates-and-cloned-controls",
	spatial: "/guides/controls/contracts",
};

export const DEMO_GROUPS: Record<string, DemoGroupConfig> = {
	actions: {
		samples: [
			{ route: "actions", label: "ActionState & Commands" },
			{ route: "confirm-action", label: "ConfirmAction (Slide & Hold)" },
		],
		recipe: "/guides/recipes/actions",
		guide: "/guides/modules/actions",
	},
	barcode: {
		samples: [{ route: "barcode", label: "Barcode Control & Generator" }],
		recipe: "/guides/recipes/barcode",
		guide: "/guides/modules/barcode",
	},
	dialog: {
		samples: [
			{ route: "dialog", label: "DialogManager & Fragments" },
			{ route: "dialog-programmatic", label: "Programmatic Dialogs" },
		],
		recipe: "/guides/recipes/dialog",
		guide: "/guides/modules/dialog",
	},
	feedback: {
		samples: [{ route: "feedback", label: "AudioFeedback Soundboard" }],
		recipe: "/guides/recipes/feedback",
		guide: "/guides/modules/feedback",
	},
	focus: {
		samples: [{ route: "focus", label: "FocusHandler Playground" }],
		recipe: "/guides/recipes/focus",
		guide: "/guides/modules/focus",
	},
	messageBoxSequencer: {
		samples: [{ route: "message-box-sequencer", label: "MessageBoxSequencer" }],
		recipe: "/guides/recipes/message-box-sequencer",
		guide: "/guides/modules/message-box-sequencer",
	},
	messaging: {
		samples: [{ route: "messaging", label: "MessageHandler Playground" }],
		recipe: "/guides/recipes/messaging",
		guide: "/guides/modules/messaging",
	},
	odata: {
		samples: [{ route: "odata-promisifier", label: "OData V2 & V4" }],
		requiresBackend: true,
		recipe: "/guides/recipes/odata",
		guide: "/guides/modules/odata",
	},
	scanner: {
		samples: [
			{ route: "scanner", label: "ScannerInput Playground" },
			{ route: "scanner-gs1", label: "GS1 Barcode Parser" },
		],
		recipe: "/guides/recipes/scanner",
		guide: "/guides/modules/scanner",
	},
	websocket: {
		samples: [{ route: "websocket", label: "WebSocketService & Router" }],
		requiresBackend: true,
		recipe: "/guides/recipes/websocket",
		guide: "/guides/modules/websocket",
	},
	"spatial/cellgrid": {
		samples: [{ route: "gridvis-cellgrid", label: "CellGrid Playground" }],
		recipe: "/guides/recipes/gridvis-cellgrid",
		guide: "/guides/controls/cellgrid",
	},
	"spatial/basiccellgrid": {
		samples: [{ route: "gridvis-basiccellgrid", label: "BasicCellGrid Playground" }],
		recipe: "/guides/recipes/gridvis-basiccellgrid",
		guide: "/guides/controls/basiccellgrid",
	},
	"spatial/compartmentgrid": {
		samples: [{ route: "gridvis-compartmentgrid", label: "CompartmentGrid Playground" }],
		recipe: "/guides/recipes/gridvis-compartmentgrid",
		guide: "/guides/controls/compartmentgrid",
	},
	"spatial/dynamicgrid": {
		samples: [{ route: "gridvis-dynamicgrid", label: "DynamicGrid Playground" }],
		recipe: "/guides/recipes/gridvis-dynamicgrid",
		guide: "/guides/controls/dynamicgrid",
	},
	"spatial/stack": {
		samples: [{ route: "stackvis", label: "Stack Views (2D/3D Palletization)" }],
		recipe: "/guides/recipes/stackvis",
		guide: "/guides/controls/stackvis",
	},
};

/**
 * Per-API-slug preferred starting sample when a module group exposes multiple
 * live views (e.g. `scanner/parsers` opens on the GS1 parser demo first).
 */
export const API_SLUG_DEFAULT_ROUTE: Record<string, string> = {
	"actions/ConfirmAction": "confirm-action",
	"actions/ConfirmMode": "confirm-action",
	"actions/ConfirmActionType": "confirm-action",
	"actions/ConfirmHoldVariant": "confirm-action",
	"actions/ConfirmMethod": "confirm-action",
	"scanner/parsers": "scanner-gs1",
};

function orderSamples(samples: readonly DemoSample[], preferredRoute?: string): DemoSample[] {
	const copy = samples.map((s) => ({ ...s }));
	if (!preferredRoute) return copy;
	const idx = copy.findIndex((s) => s.route === preferredRoute);
	if (idx <= 0) return copy;
	const [preferred] = copy.splice(idx, 1);
	copy.unshift(preferred);
	return copy;
}

export function getApiDemoConfig(moduleGroup: string, slug: string): ResolvedDemoConfig | null {
	const config = DEMO_GROUPS[moduleGroup];
	if (!config) {
		const guide = GUIDE_ONLY_GROUPS[moduleGroup];
		return guide ? { samples: [], requiresBackend: false, recipe: null, guide } : null;
	}
	return {
		samples: orderSamples(config.samples, API_SLUG_DEFAULT_ROUTE[slug]),
		requiresBackend: Boolean(config.requiresBackend),
		recipe: config.recipe,
		guide: config.guide,
	};
}

/**
 * Recipe pages embed the live demo; module/control guide pages only link to the
 * recipe's embed (`isRecipe: false`) so a demo is not loaded twice per topic.
 */
export function getGuideDemoConfig(
	guideSlug: string,
): { samples: DemoSample[]; requiresBackend: boolean; recipe: string; isRecipe: boolean } | null {
	const routePath = `/guides/${guideSlug}`;
	for (const config of Object.values(DEMO_GROUPS)) {
		if (config.guide === routePath || config.recipe === routePath) {
			return {
				samples: config.samples.map((s) => ({ ...s })),
				requiresBackend: Boolean(config.requiresBackend),
				recipe: config.recipe,
				isRecipe: config.recipe === routePath,
			};
		}
	}
	return null;
}
