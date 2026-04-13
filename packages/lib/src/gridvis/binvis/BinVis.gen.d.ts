import BinVisSegment from "ui5/misc/util/gridvis/binvis/BinVisSegment";
import Event from "sap/ui/base/Event";
import StartCorner from "ui5/misc/util/gridvis/binvis/StartCorner";
import FillOrder from "ui5/misc/util/gridvis/binvis/FillOrder";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./BinVis" {
	/**
	 * Interface defining the settings object used in constructor calls
	 */
	interface $BinVisSettings extends $ControlSettings {
		/**
		 * Which corner the first segment occupies ("TopLeft", "TopRight", "BottomLeft", "BottomRight")
		 */
		startCorner?: StartCorner | PropertyBindingInfo | `{${string}}`;

		/**
		 * Number of columns in the grid
		 */
		columns?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Number of rows in the grid
		 */
		rows?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Fill order for segment placement ("Spiral" or "Row")
		 */
		fillOrder?: FillOrder | PropertyBindingInfo | `{${string}}`;
		segments?: BinVisSegment[] | BinVisSegment | AggregationBindingInfo | `{${string}}`;
		ariaLabelledBy?: Control | string | (Control | string)[];
		segmentPress?: (event: BinVis$SegmentPressEvent) => void;
	}

	export default interface BinVis {
		// property: startCorner

		/**
		 * Gets current value of property "startCorner".
		 *
		 * Which corner the first segment occupies ("TopLeft", "TopRight", "BottomLeft", "BottomRight")
		 *
		 * Default value is: "TopLeft"
		 * @returns Value of property "startCorner"
		 */
		getStartCorner(): StartCorner;

		/**
		 * Sets a new value for property "startCorner".
		 *
		 * Which corner the first segment occupies ("TopLeft", "TopRight", "BottomLeft", "BottomRight")
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: "TopLeft"
		 * @param [startCorner="TopLeft"] New value for property "startCorner"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setStartCorner(startCorner: StartCorner): this;

		// property: columns

		/**
		 * Gets current value of property "columns".
		 *
		 * Number of columns in the grid
		 *
		 * Default value is: 2
		 * @returns Value of property "columns"
		 */
		getColumns(): number;

		/**
		 * Sets a new value for property "columns".
		 *
		 * Number of columns in the grid
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: 2
		 * @param [columns=2] New value for property "columns"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setColumns(columns: number): this;

		// property: rows

		/**
		 * Gets current value of property "rows".
		 *
		 * Number of rows in the grid
		 *
		 * Default value is: 2
		 * @returns Value of property "rows"
		 */
		getRows(): number;

		/**
		 * Sets a new value for property "rows".
		 *
		 * Number of rows in the grid
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: 2
		 * @param [rows=2] New value for property "rows"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setRows(rows: number): this;

		// property: fillOrder

		/**
		 * Gets current value of property "fillOrder".
		 *
		 * Fill order for segment placement ("Spiral" or "Row")
		 *
		 * Default value is: "Spiral"
		 * @returns Value of property "fillOrder"
		 */
		getFillOrder(): FillOrder;

		/**
		 * Sets a new value for property "fillOrder".
		 *
		 * Fill order for segment placement ("Spiral" or "Row")
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: "Spiral"
		 * @param [fillOrder="Spiral"] New value for property "fillOrder"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setFillOrder(fillOrder: FillOrder): this;

		// aggregation: segments

		/**
		 * Gets content of aggregation "segments".
		 */
		getSegments(): BinVisSegment[];

		/**
		 * Adds some segment to the aggregation "segments".
		 *
		 * @param segment The segment to add; if empty, nothing is inserted
		 * @returns Reference to "this" in order to allow method chaining
		 */
		addSegment(segments: BinVisSegment): this;

		/**
		 * Inserts a segment into the aggregation "segments".
		 *
		 * @param segment The segment to insert; if empty, nothing is inserted
		 * @param index The "0"-based index the segment should be inserted at; for
		 *              a negative value of "iIndex", the segment is inserted at position 0; for a value
		 *              greater than the current size of the aggregation, the segment is inserted at
		 *              the last position
		 * @returns Reference to "this" in order to allow method chaining
		 */
		insertSegment(segments: BinVisSegment, index: number): this;

		/**
		 * Removes a segment from the aggregation "segments".
		 *
		 * @param segment The segment to remove or its index or id
		 * @returns The removed segment or "null"
		 */
		removeSegment(segments: number | string | BinVisSegment): BinVisSegment | null;

		/**
		 * Removes all the controls from the aggregation "segments".
		 * Additionally, it unregisters them from the hosting UIArea.
		 *
		 * @returns  An array of the removed elements (might be empty)
		 */
		removeAllSegments(): BinVisSegment[];

		/**
		 * Checks for the provided "ui5.misc.util.gridvis.binvis.BinVisSegment" in the aggregation "segments".
		 * and returns its index if found or -1 otherwise.
		 *
		 * @param segment The segment whose index is looked for
		 * @returns The index of the provided control in the aggregation if found, or -1 otherwise
		 */
		indexOfSegment(segments: BinVisSegment): number;

		/**
		 * Destroys all the segments in the aggregation "segments".
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		destroySegments(): this;

		// association: ariaLabelledBy

		/**
		 * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
		 */
		getAriaLabelledBy(): string[];

		/**
		 * Adds some ariaLabelledBy into the association "ariaLabelledBy".
		 *
		 * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
		 * @returns Reference to "this" in order to allow method chaining
		 */
		addAriaLabelledBy(ariaLabelledBy: string | Control): this;

		/**
		 * Removes an ariaLabelledBy from the association named ariaLabelledBy.
		 *
		 * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
		 * @returns The removed ariaLabelledBy or "null"
		 */
		removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

		/**
		 * Removes all the controls in the association named ariaLabelledBy.
		 *
		 * @returns An array of the removed elements (might be empty)
		 */
		removeAllAriaLabelledBy(): string[];

		// event: segmentPress

		/**
		 * Attaches event handler "fn" to the "segmentPress" event of this "BinVis".
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "BinVis" itself.
		 *
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "BinVis" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachSegmentPress(fn: (event: BinVis$SegmentPressEvent) => void, listener?: object): this;

		/**
		 * Attaches event handler "fn" to the "segmentPress" event of this "BinVis".
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "BinVis" itself.
		 *
		 * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "BinVis" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachSegmentPress<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: BinVis$SegmentPressEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
		 * Detaches event handler "fn" from the "segmentPress" event of this "BinVis".
		 *
		 * The passed function and listener object must match the ones used for event registration.
		 *
		 * @param fn The function to be called, when the event occurs
		 * @param listener Context object on which the given function had to be called
		 * @returns Reference to "this" in order to allow method chaining
		 */
		detachSegmentPress(fn: (event: BinVis$SegmentPressEvent) => void, listener?: object): this;

		/**
		 * Fires event "segmentPress" to attached listeners.
		 *
		 * @param parameters Parameters to pass along with the event
		 * @param [mParameters.segment] The pressed BinVisSegment
		 * @param [mParameters.key] Key of the pressed segment
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		fireSegmentPress(parameters?: BinVis$SegmentPressEventParameters): this;
	}

	/**
	 * Interface describing the parameters of BinVis' 'segmentPress' event.
	 */
	export interface BinVis$SegmentPressEventParameters {
		/**
		 * The pressed BinVisSegment
		 */
		segment?: BinVisSegment;

		/**
		 * Key of the pressed segment
		 */
		key?: string;
	}

	/**
	 * Type describing the BinVis' 'segmentPress' event.
	 */
	export type BinVis$SegmentPressEvent = Event<BinVis$SegmentPressEventParameters>;
}
