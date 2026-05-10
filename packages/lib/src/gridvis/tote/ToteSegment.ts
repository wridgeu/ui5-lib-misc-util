import Element, { type MetadataOptions } from "sap/ui/core/Element";

/**
 * A compartment element inside a `Tote`. Represents one sub-HU occupying
 * a logical position inside the parent handling unit.
 *
 * Placement is driven by `logPos` (2-digit row/column encoding in 11..99)
 * plus optional `columnSpan` and `rowSpan`. Default span is 1x1.
 *
 * Rendered exclusively by the parent `Tote`'s renderer; this element
 * does not render its own DOM.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.1.0
 */
export default class ToteSegment extends Element {
	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/** Unique identifier of the sub-HU (typically its Huident). */
			key: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Required two-digit decimal 11..99. Tens digit (1..9) = row,
			 * ones digit (1..9) = column. The metadata default value `0`
			 * is parsed as invalid: any segment whose `logPos` is omitted,
			 * mis-bound, or set to a multiple of 10 (column 0) is dropped
			 * from rendering and a console warning naming the segment key
			 * is emitted via `Log.warning`. Bind a real position; the
			 * default is a sentinel, not a usable value.
			 */
			logPos: { type: "int", group: "Data", defaultValue: 0 },
			/** Number of columns this segment covers. Default 1. */
			columnSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Number of rows this segment covers. Default 1. */
			rowSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Optional display title; rendered when `content` is empty. */
			title: { type: "string", group: "Data", defaultValue: "" },
			/** Optional display subtitle; rendered when `content` is empty. */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * State string written as the CSS class suffix
			 * `ui5MiscUtilToteSegment--{state}` on the segment cell. See
			 * [State styling contract](../../../README.md#state-styling-contract).
			 */
			state: { type: "string", group: "Appearance", defaultValue: "" },
		},
		aggregations: {
			/**
			 * Optional consumer-supplied content. When non-empty, suppresses
			 * the default `title` / `subtitle` rendering for this segment.
			 */
			content: { type: "sap.ui.core.Control", multiple: true, singularName: "content" },
		},
		defaultAggregation: "content",
	};
}
