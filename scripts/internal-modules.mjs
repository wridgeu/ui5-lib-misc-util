// Shared list of internal helper modules excluded from the library's public
// TypeScript surface (packages/lib/dist/index.d.ts) and generated API docs.
// Consumed by scripts/prune-index-dts.mjs and scripts/docs/extract-api.mjs.

/** @type {ReadonlySet<string>} */
export const INTERNAL_DTS_PATHS = new Set([
	"./resources/ui5/misc/util/gridvis/StateText.d.ts",
	"./resources/ui5/misc/util/gridvis/TextAlign.d.ts",
	"./resources/ui5/misc/util/gridvis/basiccellgrid/BasicCellGridHelper.d.ts",
	"./resources/ui5/misc/util/gridvis/cellgrid/CellGridDropIndicator.d.ts",
	"./resources/ui5/misc/util/gridvis/cellgrid/CellGridHelper.d.ts",
	"./resources/ui5/misc/util/gridvis/cellgrid/CellGridResizeController.d.ts",
	"./resources/ui5/misc/util/gridvis/cellgrid/NestIndex.d.ts",
	"./resources/ui5/misc/util/gridvis/compartmentgrid/CompartmentGridHelper.d.ts",
]);

/**
 * Source-relative paths under `packages/lib/src/` matching `INTERNAL_DTS_PATHS`
 * (e.g. `"gridvis/StateText.ts"`).
 *
 * @type {ReadonlySet<string>}
 */
export const INTERNAL_SRC_PATHS = new Set(
	[...INTERNAL_DTS_PATHS].map((p) =>
		p.replace(/^\.\/resources\/ui5\/misc\/util\//, "").replace(/\.d\.ts$/, ".ts"),
	),
);
