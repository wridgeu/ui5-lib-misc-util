import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $StackViewBaseSettings } from "./StackViewBase";

declare module "./StackIsoView" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $StackIsoViewSettings extends $StackViewBaseSettings {

        /**
         * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
        Clamped to `[0.05, 1]`.
         */
        dimmedLayerOpacity?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
        Controls aspect ratio; the SVG scales to fit the container width.
         */
        viewBoxWidth?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Logical SVG viewBox height in pixels (clamped to a minimum of `120`).
         */
        viewBoxHeight?: number | PropertyBindingInfo | `{${string}}`;
    }

    export default interface StackIsoView {

        // property: dimmedLayerOpacity

        /**
         * Gets current value of property "dimmedLayerOpacity".
         *
         * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
        Clamped to `[0.05, 1]`.
         *
         * Default value is: 0.2
         * @returns Value of property "dimmedLayerOpacity"
         */
        getDimmedLayerOpacity(): number;

        /**
         * Sets a new value for property "dimmedLayerOpacity".
         *
         * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
        Clamped to `[0.05, 1]`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0.2
         * @param [dimmedLayerOpacity=0.2] New value for property "dimmedLayerOpacity"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDimmedLayerOpacity(dimmedLayerOpacity: number): this;

        // property: viewBoxWidth

        /**
         * Gets current value of property "viewBoxWidth".
         *
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
        Controls aspect ratio; the SVG scales to fit the container width.
         *
         * Default value is: 440
         * @returns Value of property "viewBoxWidth"
         */
        getViewBoxWidth(): number;

        /**
         * Sets a new value for property "viewBoxWidth".
         *
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
        Controls aspect ratio; the SVG scales to fit the container width.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 440
         * @param [viewBoxWidth=440] New value for property "viewBoxWidth"
         * @returns Reference to "this" in order to allow method chaining
         */
        setViewBoxWidth(viewBoxWidth: number): this;

        // property: viewBoxHeight

        /**
         * Gets current value of property "viewBoxHeight".
         *
         * Logical SVG viewBox height in pixels (clamped to a minimum of `120`).
         *
         * Default value is: 300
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
         * Default value is: 300
         * @param [viewBoxHeight=300] New value for property "viewBoxHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setViewBoxHeight(viewBoxHeight: number): this;
    }
}
