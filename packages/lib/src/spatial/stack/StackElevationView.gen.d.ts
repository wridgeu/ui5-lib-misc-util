import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $StackViewBaseSettings } from "./StackViewBase";

declare module "./StackElevationView" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $StackElevationViewSettings extends $StackViewBaseSettings {

        /**
         * When `true` (default), clicking or activating the currently active layer
        band toggles `activeLayer` back to `0` (All layers). When `false`,
        activating a band always selects that layer.
         */
        allowToggleAll?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
        Clamped to `[0.05, 1]`.
         */
        dimmedLayerOpacity?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
         */
        viewBoxWidth?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Logical SVG viewBox height in pixels (clamped to a minimum of `120`).
         */
        viewBoxHeight?: number | PropertyBindingInfo | `{${string}}`;
    }

    export default interface StackElevationView {

        // property: allowToggleAll

        /**
         * Gets current value of property "allowToggleAll".
         *
         * When `true` (default), clicking or activating the currently active layer
        band toggles `activeLayer` back to `0` (All layers). When `false`,
        activating a band always selects that layer.
         *
         * Default value is: true
         * @returns Value of property "allowToggleAll"
         */
        getAllowToggleAll(): boolean;

        /**
         * Sets a new value for property "allowToggleAll".
         *
         * When `true` (default), clicking or activating the currently active layer
        band toggles `activeLayer` back to `0` (All layers). When `false`,
        activating a band always selects that layer.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [allowToggleAll=true] New value for property "allowToggleAll"
         * @returns Reference to "this" in order to allow method chaining
         */
        setAllowToggleAll(allowToggleAll: boolean): this;

        // property: dimmedLayerOpacity

        /**
         * Gets current value of property "dimmedLayerOpacity".
         *
         * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
        Clamped to `[0.05, 1]`.
         *
         * Default value is: 0.3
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
         * Default value is: 0.3
         * @param [dimmedLayerOpacity=0.3] New value for property "dimmedLayerOpacity"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDimmedLayerOpacity(dimmedLayerOpacity: number): this;

        // property: viewBoxWidth

        /**
         * Gets current value of property "viewBoxWidth".
         *
         * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
         *
         * Default value is: 320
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
         * Default value is: 320
         * @param [viewBoxWidth=320] New value for property "viewBoxWidth"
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
