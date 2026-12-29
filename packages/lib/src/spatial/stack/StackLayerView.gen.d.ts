import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $StackViewBaseSettings } from "./StackViewBase";

declare module "./StackLayerView" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $StackLayerViewSettings extends $StackViewBaseSettings {

        /**
         * When `true` (default), a selected layer shows dashed outlines of
        the nearest populated layer below it by elevation. With a missing
        layer ID, the nearest lower populated ID supplies the outline.
         */
        showUnderlay?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
         */
        viewBoxWidth?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Logical SVG viewBox height in pixels (clamped to a minimum of `120`).
         */
        viewBoxHeight?: number | PropertyBindingInfo | `{${string}}`;
    }

    export default interface StackLayerView {

        // property: showUnderlay

        /**
         * Gets current value of property "showUnderlay".
         *
         * When `true` (default), a selected layer shows dashed outlines of
        the nearest populated layer below it by elevation. With a missing
        layer ID, the nearest lower populated ID supplies the outline.
         *
         * Default value is: true
         * @returns Value of property "showUnderlay"
         */
        getShowUnderlay(): boolean;

        /**
         * Sets a new value for property "showUnderlay".
         *
         * When `true` (default), a selected layer shows dashed outlines of
        the nearest populated layer below it by elevation. With a missing
        layer ID, the nearest lower populated ID supplies the outline.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [showUnderlay=true] New value for property "showUnderlay"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowUnderlay(showUnderlay: boolean): this;

        // property: viewBoxWidth

        /**
         * Gets current value of property "viewBoxWidth".
         *
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
         *
         * Default value is: 380
         * @returns Value of property "viewBoxWidth"
         */
        getViewBoxWidth(): number;

        /**
         * Sets a new value for property "viewBoxWidth".
         *
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 380
         * @param [viewBoxWidth=380] New value for property "viewBoxWidth"
         * @returns Reference to "this" in order to allow method chaining
         */
        setViewBoxWidth(viewBoxWidth: number): this;

        // property: viewBoxHeight

        /**
         * Gets current value of property "viewBoxHeight".
         *
         * Logical SVG viewBox height in pixels (clamped to a minimum of `120`).
         *
         * Default value is: 260
         * @returns Value of property "viewBoxHeight"
         */
        getViewBoxHeight(): number;

        /**
         * Sets a new value for property "viewBoxHeight".
         *
         * Logical SVG viewBox height in pixels (clamped to a minimum of `120`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 260
         * @param [viewBoxHeight=260] New value for property "viewBoxHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setViewBoxHeight(viewBoxHeight: number): this;
    }
}
