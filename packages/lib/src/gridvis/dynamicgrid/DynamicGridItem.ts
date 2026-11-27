import Element, { type MetadataOptions } from "sap/ui/core/Element";
import type { EngineItem } from "./GridEngine";

/**
 * A single cell of a {@link ui5.misc.util.gridvis.dynamicgrid.DynamicGrid DynamicGrid}.
 *
 * Carries its 1-based grid position (`gridX`, `gridY`), span (`spanX`, `spanY`),
 * presence flag, redistribution hints (`fillDirection`, `fillScope`) and display
 * fields (`title`, `subtitle`, `state`, `customClass`). Children in the default
 * `content` aggregation may supply custom cell content rendered by `DynamicGrid`.
 *
 * @namespace ui5.misc.util.gridvis.dynamicgrid
 * @since 0.1.0
 */
export default class DynamicGridItem extends Element {
	/**
	 * Constructs a new DynamicGridItem. Delegates to `sap.ui.core.Element`; use the
	 * {@link $DynamicGridItemSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $DynamicGridItemSettings);
	constructor(id?: string, settings?: $DynamicGridItemSettings);
	constructor(id?: string, settings?: $DynamicGridItemSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			gridX: { type: "int", group: "Data", defaultValue: 1 },
			gridY: { type: "int", group: "Data", defaultValue: 1 },
			spanX: { type: "int", group: "Data", defaultValue: 1 },
			spanY: { type: "int", group: "Data", defaultValue: 1 },
			present: { type: "boolean", group: "Data", defaultValue: true },
			fillDirection: {
				type: "ui5.misc.util.gridvis.dynamicgrid.FillDirection",
				group: "Behavior",
				defaultValue: "Row",
			},
			fillScope: {
				type: "ui5.misc.util.gridvis.dynamicgrid.FillScope",
				group: "Behavior",
				defaultValue: "All",
			},
			title: { type: "string", group: "Data", defaultValue: "" },
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * State string written as the CSS class suffix
			 * `ui5MiscUtilDynamicGridCell--{state}` on the cell. See
			 * [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
			 */
			state: { type: "string", group: "Appearance", defaultValue: "" },
			customClass: { type: "string", group: "Appearance", defaultValue: "" },
		},
		aggregations: {
			content: { type: "sap.ui.core.Control", multiple: true, singularName: "content" },
		},
		defaultAggregation: "content",
	};

	/** Returns the `gridX-gridY` cell key. */
	getKey(): string {
		return `${this.getGridX()}-${this.getGridY()}`;
	}

	/** Returns the `x-y` cell key for raw coordinates (when no item is in hand). */
	static keyOfXY(x: number, y: number): string {
		return `${x}-${y}`;
	}

	/**
	 * Snapshot of this element as a plain `EngineItem` suitable for GridEngine.
	 * `ref` is set to this element so the renderer can map engine rects back.
	 */
	toEngineItem(): EngineItem {
		return {
			gridX: this.getGridX(),
			gridY: this.getGridY(),
			spanX: this.getSpanX(),
			spanY: this.getSpanY(),
			present: this.getPresent(),
			fillDirection: this.getFillDirection(),
			fillScope: this.getFillScope(),
			ref: this,
		};
	}
}
