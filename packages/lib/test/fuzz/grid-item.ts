// Only the Node geometry suites use this fixture. Browser QUnit constructs the actual UI5 items.
import type CellGridItem from "../../src/spatial/cellgrid/CellGridItem";
import { spansForRotation } from "../../src/spatial/GridGeometry.ts";
import BasicGridItem, { type BasicGridItemSettings } from "./basic-grid-item.ts";

type Settings = BasicGridItemSettings &
	Partial<{
		rotation: ReturnType<CellGridItem["getRotation"]>;
	}>;

export default class GridItem
	extends BasicGridItem
	implements
		Pick<
			CellGridItem,
			| "getId"
			| "getKey"
			| "getColumn"
			| "getRow"
			| "getColumnSpan"
			| "getRowSpan"
			| "getDisplaceable"
			| "getEffectiveSpans"
		>
{
	readonly #rotation: ReturnType<CellGridItem["getRotation"]>;

	constructor(settings: Settings = {}) {
		super(settings);
		this.#rotation = settings.rotation ?? 0;
	}

	getEffectiveSpans(): ReturnType<CellGridItem["getEffectiveSpans"]> {
		return spansForRotation(this, this.#rotation);
	}
}
