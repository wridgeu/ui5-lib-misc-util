import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";

/**
 * A grid cell element for the {@link ui5.misc.util.gridvis.basiccellgrid.BasicCellGrid BasicCellGrid}
 * control. Carries its 1-based grid position (`column`, `row`), span
 * (`columnSpan`, `rowSpan`), display fields (`title`, `subtitle`, `state`),
 * the `locked` drag-and-drop opt-out, and an optional `content` aggregation
 * for arbitrary nested controls. Does not render its own DOM; the parent
 * BasicCellGrid's renderer handles all rendering.
 *
 * @namespace ui5.misc.util.gridvis.basiccellgrid
 * @since 0.1.0
 */
export default class BasicCellGridItem extends UI5Element {
	/**
	 * Constructs a new BasicCellGridItem. Delegates to `sap.ui.core.Element`; use
	 * the {@link $BasicCellGridItemSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $BasicCellGridItemSettings);
	constructor(id?: string, settings?: $BasicCellGridItemSettings);
	constructor(id?: string, settings?: $BasicCellGridItemSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/** Unique key identifying this item. Consumer-defined; the library does not interpret it. */
			key: { type: "string", defaultValue: "" },
			/** 1-based column position in the grid. */
			column: { type: "int", defaultValue: 1 },
			/** 1-based row position in the grid. */
			row: { type: "int", defaultValue: 1 },
			/** Number of columns this item spans. Must be >= 1. */
			columnSpan: { type: "int", defaultValue: 1 },
			/** Number of rows this item spans. Must be >= 1. */
			rowSpan: { type: "int", defaultValue: 1 },
			/** Primary label rendered in the cell when no `content` aggregation is supplied. */
			title: { type: "string", defaultValue: "" },
			/** Secondary label rendered below the title when no `content` aggregation is supplied. */
			subtitle: { type: "string", defaultValue: "" },
			/**
			 * State string written as the CSS class suffix
			 * `ui5MiscUtilBasicCellGridCell--{state}` on the cell. See
			 * [State styling contract](../../../README.md#state-styling-contract).
			 */
			state: { type: "string", defaultValue: "" },
			/**
			 * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
			 * it cannot be picked up (mouse or keyboard) and cannot be chosen as a
			 * swap-mode drop target. The `press` event still fires. The rendered DOM
			 * carries `ui5MiscUtilBasicCellGridCell--locked`; the library ships no
			 * default style for this class, allowing consumers to theme it via their
			 * own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
			 *
			 * Default `false`. Bindable.
			 */
			locked: { type: "boolean", defaultValue: false },
			/**
			 * Whether this item takes part in the grid at all. A
			 * non-present item is not rendered, is not a collision
			 * occupant, is not a drop target, and is not reachable by
			 * keyboard navigation.
			 *
			 * Expresses an existence condition that position alone cannot:
			 * `ManagedObject#validateProperty` maps a bound `null` to the
			 * property default, so an unplaced item binds to column 1,
			 * row 1 along with every other unplaced item. Bind
			 * `present="{= ${somePosition} !== null }"` to keep those off
			 * the grid instead. Default `true`. Bindable.
			 */
			present: { type: "boolean", defaultValue: true },
		},
		defaultAggregation: "content",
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
			content: { type: "sap.ui.core.Control", multiple: true, singularName: "content" },
		},
	};
}
