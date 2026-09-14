import Element, { type MetadataOptions } from "sap/ui/core/Element";

/**
 * A grid cell element for the AdvancedTablar control.
 * Does not render its own DOM -- the parent AdvancedTablar's renderer handles all rendering.
 *
 * @namespace ui5.misc.util.gridvis.advancedtablar
 * @since 0.1.0
 */
export default class AdvancedTablarItem extends Element {
	/**
	 * Constructs a new AdvancedTablarItem. Delegates to `sap.ui.core.Element`;
	 * use the {@link $AdvancedTablarItemSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $AdvancedTablarItemSettings);
	constructor(id?: string, settings?: $AdvancedTablarItemSettings);
	constructor(id?: string, settings?: $AdvancedTablarItemSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/** Unique key identifying this item */
			key: { type: "string", group: "Data", defaultValue: "" },
			/** 1-based column position in the grid */
			column: { type: "int", group: "Data", defaultValue: 1 },
			/** 1-based row position in the grid */
			row: { type: "int", group: "Data", defaultValue: 1 },
			/** Number of columns this item spans */
			columnSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Number of rows this item spans */
			rowSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Display title rendered in the cell */
			title: { type: "string", group: "Data", defaultValue: "" },
			/** Display subtitle rendered below the title */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * State string written as the CSS class suffix
			 * `ui5MiscUtilAdvancedTablarCell--{state}` on the cell. See
			 * [State styling contract](../../../README.md#state-styling-contract).
			 */
			state: { type: "string", group: "Appearance", defaultValue: "" },
			/**
			 * Label shown in the swap destination indicator when this item is
			 * displaced during a drag-and-drop swap. Only relevant when
			 * {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getShowSwapDestination showSwapDestination}
			 * is enabled on the parent AdvancedTablar.
			 *
			 * Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
			 */
			indicatorLabel: { type: "string", group: "Data", defaultValue: "" },
			/** Item rotation in degrees. Swaps columnSpan/rowSpan at 90/270. */
			rotation: {
				type: "ui5.misc.util.gridvis.advancedtablar.Rotation",
				group: "Appearance",
				defaultValue: 0,
			},
			/**
			 * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
			 * it cannot be picked up (mouse or keyboard), cannot be chosen as a
			 * swap-mode drop target, and cannot be displaced by multi-item drop
			 * cascades. The `press` event still fires. The rendered DOM carries
			 * `ui5MiscUtilAdvancedTablarCell--locked`; the library ships no default style for
			 * this class, allowing consumers to theme it via their own stylesheet
			 * (e.g. `cursor: not-allowed`, a padlock pseudo-element).
			 *
			 * Default `false`. Bindable.
			 */
			locked: { type: "boolean", group: "Behavior", defaultValue: false },
			/**
			 * Per-item opt-out for user-driven resize. When `false`, this cell shows
			 * no corner grip and the keyboard resize toggle does nothing for it,
			 * regardless of the parent AdvancedTablar's
			 * {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getResizeEnabled resizeEnabled}.
			 *
			 * Has no effect when `locked` is `true`: locked items never resize. Has
			 * no effect when the parent's `resizeEnabled` is `false`. Default `true`.
			 * Bindable.
			 */
			resizable: { type: "boolean", group: "Behavior", defaultValue: true },
		},
		aggregations: {
			/**
			 * Optional custom content rendered inside the cell. When the aggregation
			 * is non-empty, the parent renderer renders these controls in place of
			 * the default `title` / `subtitle` `<span>`s; when empty, the renderer
			 * falls back to `title` / `subtitle`. Use one or the other, not both.
			 *
			 * The cell does not size custom content automatically. Content controls
			 * inherit the cell's grid track size; consumers control overflow,
			 * padding, and inner layout themselves (e.g. via a `VBox` with a fixed
			 * height, or by styling the content in a consumer stylesheet).
			 */
			content: { type: "sap.ui.core.Control", multiple: true },
		},
		defaultAggregation: "content",
	};

	/**
	 * Returns the effective column/row spans accounting for item rotation.
	 * At 90/270 degrees, columnSpan and rowSpan are swapped.
	 */
	getEffectiveSpans(): { columnSpan: number; rowSpan: number } {
		const r = this.getRotation();
		if (r === 90 || r === 270) {
			return { columnSpan: this.getRowSpan(), rowSpan: this.getColumnSpan() };
		}
		return { columnSpan: this.getColumnSpan(), rowSpan: this.getRowSpan() };
	}
}
