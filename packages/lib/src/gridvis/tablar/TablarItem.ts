import UI5Element from "sap/ui/core/Element";

/**
 * @namespace ui5.misc.util.gridvis.tablar
 */
export default class TablarItem extends UI5Element {
	/**
	 * Constructs a new TablarItem. Delegates to `sap.ui.core.Element`; use
	 * the {@link $TablarItemSettings} interface for the settings shape.
	 * @since 0.1.0
	 */
	constructor(idOrSettings?: string | $TablarItemSettings);
	constructor(id?: string, settings?: $TablarItemSettings);
	constructor(id?: string, settings?: $TablarItemSettings) {
		super(id, settings);
	}

	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			key: { type: "string", defaultValue: "" },
			column: { type: "int", defaultValue: 1 },
			row: { type: "int", defaultValue: 1 },
			columnSpan: { type: "int", defaultValue: 1 },
			rowSpan: { type: "int", defaultValue: 1 },
			title: { type: "string", defaultValue: "" },
			subtitle: { type: "string", defaultValue: "" },
			state: { type: "string", defaultValue: "" },
			/**
			 * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
			 * it cannot be picked up (mouse or keyboard) and cannot be chosen as a
			 * swap-mode drop target. The `press` event still fires. The rendered DOM
			 * carries `ui5MiscUtilTablarCell--locked`; the library ships no
			 * default style for this class, allowing consumers to theme it via their
			 * own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
			 *
			 * Default `false`. Bindable.
			 */
			locked: { type: "boolean", defaultValue: false },
		},
		defaultAggregation: "content",
		aggregations: {
			content: { type: "sap.ui.core.Control", multiple: true, singularName: "content" },
		},
	};
}
