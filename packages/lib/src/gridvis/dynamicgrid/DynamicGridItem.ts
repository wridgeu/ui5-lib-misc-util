import Element from "sap/ui/core/Element";
import type { MetadataOptions } from "sap/ui/base/ManagedObject";
import type { EngineItem } from "./GridEngine";

/**
 * A single cell of a {@link ui5.misc.util.gridvis.dynamicgrid.DynamicGrid DynamicGrid}.
 *
 * Carries its 1-based grid position (`gridX`, `gridY`), span (`spanX`, `spanY`),
 * presence flag, redistribution hints (`fillDirection`, `fillScope`) and display
 * fields (`label`, `sublabel`, `status`, `customClass`). Children in the default
 * `content` aggregation may supply custom cell content rendered by `DynamicGrid`.
 *
 * @namespace ui5.misc.util.gridvis.dynamicgrid
 * @since 0.1.0
 */
export default class DynamicGridItem extends Element {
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
			label: { type: "string", group: "Data", defaultValue: "" },
			sublabel: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * State string written as a CSS class suffix on the cell:
			 * `ui5MiscUtilDynamicGridCell--{status}`. The library ships
			 * default styling only for the four lowercase ValueState names
			 * (`"error"`, `"warning"`, `"success"`, `"information"`); pass
			 * the lowercase form to hit the built-in defaults. Any other
			 * value is consumer-defined and requires consumer CSS.
			 *
			 * Default `""` (no class emitted). Consistent with
			 * `TablarItem.state` and `ToteSegment.state`.
			 */
			status: { type: "string", group: "Appearance", defaultValue: "" },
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

	/** Returns the `gridX-gridY` cell key for a given item. */
	static keyOf(item: DynamicGridItem): string {
		return item.getKey();
	}

	/** Returns the `x-y` cell key for given coordinates. */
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
