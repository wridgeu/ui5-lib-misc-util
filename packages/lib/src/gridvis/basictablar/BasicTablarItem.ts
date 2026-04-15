import UI5Element from "sap/ui/core/Element";

/**
 * @namespace ui5.misc.util.gridvis.basictablar
 */
export default class BasicTablarItem extends UI5Element {
	constructor(idOrSettings?: string | $BasicTablarItemSettings);
	constructor(id?: string, settings?: $BasicTablarItemSettings);
	constructor(id?: string, settings?: $BasicTablarItemSettings) {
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
		},
		defaultAggregation: "content",
		aggregations: {
			content: { type: "sap.ui.core.Control", multiple: true, singularName: "content" },
		},
	};
}
