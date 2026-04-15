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
         * Which corner the first segment occupies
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
         * Fill order for segment placement
         */
        fillOrder?: FillOrder | PropertyBindingInfo | `{${string}}`;
        segments?: BinVisSegment[] | BinVisSegment | AggregationBindingInfo | `{${string}}`;
        ariaLabelledBy?: Control | string | (Control | string)[];
        segmentPress?: (event: BinVis$SegmentPressEvent) => void;
    }

    export default interface BinVis {

        // property: startCorner

        /**
         * Which corner the first segment occupies
         */
        getStartCorner(): StartCorner;

        /**
         * Which corner the first segment occupies
         */
        setStartCorner(startCorner: StartCorner): this;

        // property: columns

        /**
         * Number of columns in the grid
         */
        getColumns(): number;

        /**
         * Number of columns in the grid
         */
        setColumns(columns: number): this;

        // property: rows

        /**
         * Number of rows in the grid
         */
        getRows(): number;

        /**
         * Number of rows in the grid
         */
        setRows(rows: number): this;

        // property: fillOrder

        /**
         * Fill order for segment placement
         */
        getFillOrder(): FillOrder;

        /**
         * Fill order for segment placement
         */
        setFillOrder(fillOrder: FillOrder): this;

        // aggregation: segments
        getSegments(): BinVisSegment[];
        addSegment(segments: BinVisSegment): this;
        insertSegment(segments: BinVisSegment, index: number): this;
        removeSegment(segments: number | string | BinVisSegment): BinVisSegment | null;
        removeAllSegments(): BinVisSegment[];
        indexOfSegment(segments: BinVisSegment): number;
        destroySegments(): this;

        // association: ariaLabelledBy
        getAriaLabelledBy(): string[];
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;
        removeAllAriaLabelledBy(): string[];

        // event: segmentPress
        attachSegmentPress(fn: (event: BinVis$SegmentPressEvent) => void, listener?: object): this;
        attachSegmentPress<CustomDataType extends object>(data: CustomDataType, fn: (event: BinVis$SegmentPressEvent, data: CustomDataType) => void, listener?: object): this;
        detachSegmentPress(fn: (event: BinVis$SegmentPressEvent) => void, listener?: object): this;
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
