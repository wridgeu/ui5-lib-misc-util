// Only the Node geometry suites use this fixture. Browser QUnit constructs the actual UI5 items.
// Deliberately omits getEffectiveSpans() to match BasicCellGridItem and keep GridGeometry's fallback active.
import type BasicCellGridItem from "../../src/spatial/basiccellgrid/BasicCellGridItem";

let nextId = 0;

export type BasicGridItemSettings = Partial<{
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
	displaceable: boolean;
}>;

export default class BasicGridItem implements Pick<
	BasicCellGridItem,
	"getId" | "getKey" | "getColumn" | "getRow" | "getColumnSpan" | "getRowSpan" | "getDisplaceable"
> {
	readonly #id = String(++nextId);
	readonly #settings: BasicGridItemSettings;

	constructor(settings: BasicGridItemSettings = {}) {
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
	destroy() {
		// Browser suites release managed objects. This fixture owns no UI5 resources.
	}
}
