import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./BinVisSegment" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $BinVisSegmentSettings extends $ElementSettings {

        /**
         * Unique key identifying this segment
         */
        key?: string | PropertyBindingInfo;

        /**
         * Display title rendered in the segment
         */
        title?: string | PropertyBindingInfo;

        /**
         * Display subtitle rendered below the title
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * State string used for CSS class suffixing (e.g. "full", "empty", "warning")
         */
        state?: string | PropertyBindingInfo;
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface BinVisSegment {

        // property: key

        /**
         * Unique key identifying this segment
         */
        getKey(): string;

        /**
         * Unique key identifying this segment
         */
        setKey(key: string): this;

        // property: title

        /**
         * Display title rendered in the segment
         */
        getTitle(): string;

        /**
         * Display title rendered in the segment
         */
        setTitle(title: string): this;

        // property: subtitle

        /**
         * Display subtitle rendered below the title
         */
        getSubtitle(): string;

        /**
         * Display subtitle rendered below the title
         */
        setSubtitle(subtitle: string): this;

        // property: state

        /**
         * State string used for CSS class suffixing (e.g. "full", "empty", "warning")
         */
        getState(): string;

        /**
         * State string used for CSS class suffixing (e.g. "full", "empty", "warning")
         */
        setState(state: string): this;

        // aggregation: content
        getContent(): Control[];
        addContent(content: Control): this;
        insertContent(content: Control, index: number): this;
        removeContent(content: number | string | Control): Control | null;
        removeAllContent(): Control[];
        indexOfContent(content: Control): number;
        destroyContent(): this;
    }
}
