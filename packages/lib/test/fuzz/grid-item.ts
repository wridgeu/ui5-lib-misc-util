// Only the Node geometry suites use this fixture. Browser QUnit constructs the actual UI5 items.
import type CellGridItem from "../../src/spatial/cellgrid/CellGridItem";
import { spansForRotation } from "../../src/spatial/GridGeometry.ts";

let nextId = 0;
type Settings = Partial<{
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
	displaceable: boolean;
	rotation: ReturnType<CellGridItem["getRotation"]>;
}>;

export default class GridItem implements Pick<
	CellGridItem,
	| "getId"
	| "getKey"
	| "getColumn"
	| "getRow"
	| "getColumnSpan"
	| "getRowSpan"
	| "getDisplaceable"
	| "getEffectiveSpans"
> {
	readonly #id = String(++nextId);
	readonly #settings: Settings;

	constructor(settings: Settings = {}) {
		this.#settings = settings;
	}

	getId() {
		return this.#id;
	}
	getKey() {
		return this.#settings.key ?? "";
	}
	getColumn() {
		return this.#settings.column ?? 1;
	}
	getRow() {
		return this.#settings.row ?? 1;
	}
	getColumnSpan() {
		return this.#settings.columnSpan ?? 1;
	}
	getRowSpan() {
		return this.#settings.rowSpan ?? 1;
	}
	getDisplaceable() {
		return this.#settings.displaceable ?? true;
	}
	getEffectiveSpans(): ReturnType<CellGridItem["getEffectiveSpans"]> {
		return spansForRotation(this, this.#settings.rotation ?? 0);
	}
	destroy() {
		// Browser suites release managed objects. This fixture owns no UI5 resources.
	}
}
