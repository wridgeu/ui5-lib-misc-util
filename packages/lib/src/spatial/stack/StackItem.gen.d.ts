import StackShape from "ui5/misc/util/spatial/stack/StackShape";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./StackItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $StackItemSettings extends $ElementSettings {

        /**
         * Stable unique identifier (e.g. HU number). Matched against `selectedKey`.
         */
        key?: string | PropertyBindingInfo;

        /**
         * Left-edge offset along the carrier length (X axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`.
         */
        x?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Back-edge offset along the carrier width (Y axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`.
         */
        y?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Bottom-face elevation above the carrier deck (Z axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`. Negative values clamp to `0`.
         */
        z?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Item extent along the X axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         */
        length?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Item extent along the Y axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         */
        width?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Item extent along the Z axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         */
        height?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional item weight in the same unit as the parent view's `weightUnit`
        (e.g. `kg`). Negative or non-finite values clamp to `0` with a warning.
         */
        weight?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional 1-based seat layer: the layer the item stands in.
        When `0` (default), the view automatically infers layers by grouping
        items with matching `z` elevations. A taller item also occupies the
        layers above its seat that its height reaches into (see `activeLayer`).
         */
        layer?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Geometric shape preset (`"Box"`, `"OpenCrate"`, `"Cylinder"`, `"Sheet"`)
        or any custom shape name registered via `registerStackShape`.
         */
        shape?: StackShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional packaging/HU category token (`[A-Za-z0-9_-]+`) written as
        `.ui5MiscUtilStackItem--cat-{category}` so consumers can style
        distinct packaging materials via CSS/SVG patterns independently of `state`.
         */
        category?: string | PropertyBindingInfo;

        /**
         * Primary display label (defaults to `key` when empty).
         */
        title?: string | PropertyBindingInfo;

        /**
         * Secondary display label (e.g. dimensions or material). Always included in the
        accessible description and tooltip across all views, and visually rendered on
        canvas only in `StackLayerView` (when `showLabels="Always"` or item height is
        `>= 42` SVG px).
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * Semantic state following the shared library state contract:
        `"error"`, `"warning"`, `"success"`, `"information"` (case-insensitive),
        `"none"` / `""`, or any safe custom CSS token. Reserved modifier suffixes
        that must not be used as custom states: `"selected"`, `"dimmed"`,
        `"continued"`, `"overhang"`, `"exceedsHeight"`, `"backRow"`, and `"cat-*"`.
        
        See `docs/controls/contracts.md#state-styling-contract`.
         */
        state?: string | PropertyBindingInfo;

        /**
         * Optional 1-based build/packing sequence order. Values `> 0` render a `#N` prefix
        as part of the item label (and `"Step N"` in ARIA) when `showSequence="true"` on
        the parent view; visual prefixes are hidden when `showLabels="Never"` or
        suppressed by `showLabels="Auto"`.
         */
        sequence?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * When `false`, the item is omitted from layout, diagnostics, and rendering.
         */
        visible?: boolean | PropertyBindingInfo | `{${string}}`;
    }

    export default interface StackItem {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Stable unique identifier (e.g. HU number). Matched against `selectedKey`.
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Stable unique identifier (e.g. HU number). Matched against `selectedKey`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [key=""] New value for property "key"
         * @returns Reference to "this" in order to allow method chaining
         */
        setKey(key: string): this;

        // property: x

        /**
         * Gets current value of property "x".
         *
         * Left-edge offset along the carrier length (X axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`.
         *
         * Default value is: 0
         * @returns Value of property "x"
         */
        getX(): number;

        /**
         * Sets a new value for property "x".
         *
         * Left-edge offset along the carrier length (X axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [x=0] New value for property "x"
         * @returns Reference to "this" in order to allow method chaining
         */
        setX(x: number): this;

        // property: y

        /**
         * Gets current value of property "y".
         *
         * Back-edge offset along the carrier width (Y axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`.
         *
         * Default value is: 0
         * @returns Value of property "y"
         */
        getY(): number;

        /**
         * Sets a new value for property "y".
         *
         * Back-edge offset along the carrier width (Y axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [y=0] New value for property "y"
         * @returns Reference to "this" in order to allow method chaining
         */
        setY(y: number): this;

        // property: z

        /**
         * Gets current value of property "z".
         *
         * Bottom-face elevation above the carrier deck (Z axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`. Negative values clamp to `0`.
         *
         * Default value is: 0
         * @returns Value of property "z"
         */
        getZ(): number;

        /**
         * Sets a new value for property "z".
         *
         * Bottom-face elevation above the carrier deck (Z axis), in the same units as `baseLength`/`baseWidth`/`baseHeight`. Negative values clamp to `0`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [z=0] New value for property "z"
         * @returns Reference to "this" in order to allow method chaining
         */
        setZ(z: number): this;

        // property: length

        /**
         * Gets current value of property "length".
         *
         * Item extent along the X axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         *
         * Default value is: 100
         * @returns Value of property "length"
         */
        getLength(): number;

        /**
         * Sets a new value for property "length".
         *
         * Item extent along the X axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 100
         * @param [length=100] New value for property "length"
         * @returns Reference to "this" in order to allow method chaining
         */
        setLength(length: number): this;

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Item extent along the Y axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         *
         * Default value is: 100
         * @returns Value of property "width"
         */
        getWidth(): number;

        /**
         * Sets a new value for property "width".
         *
         * Item extent along the Y axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 100
         * @param [width=100] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: number): this;

        // property: height

        /**
         * Gets current value of property "height".
         *
         * Item extent along the Z axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         *
         * Default value is: 100
         * @returns Value of property "height"
         */
        getHeight(): number;

        /**
         * Sets a new value for property "height".
         *
         * Item extent along the Z axis, in the same units as `baseLength`/`baseWidth`/`baseHeight`. Non-positive or non-finite values skip the item with a `sap/base/Log` warning.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 100
         * @param [height=100] New value for property "height"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeight(height: number): this;

        // property: weight

        /**
         * Gets current value of property "weight".
         *
         * Optional item weight in the same unit as the parent view's `weightUnit`
        (e.g. `kg`). Negative or non-finite values clamp to `0` with a warning.
         *
         * Default value is: 0
         * @returns Value of property "weight"
         */
        getWeight(): number;

        /**
         * Sets a new value for property "weight".
         *
         * Optional item weight in the same unit as the parent view's `weightUnit`
        (e.g. `kg`). Negative or non-finite values clamp to `0` with a warning.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [weight=0] New value for property "weight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWeight(weight: number): this;

        // property: layer

        /**
         * Gets current value of property "layer".
         *
         * Optional 1-based seat layer: the layer the item stands in.
        When `0` (default), the view automatically infers layers by grouping
        items with matching `z` elevations. A taller item also occupies the
        layers above its seat that its height reaches into (see `activeLayer`).
         *
         * Default value is: 0
         * @returns Value of property "layer"
         */
        getLayer(): number;

        /**
         * Sets a new value for property "layer".
         *
         * Optional 1-based seat layer: the layer the item stands in.
        When `0` (default), the view automatically infers layers by grouping
        items with matching `z` elevations. A taller item also occupies the
        layers above its seat that its height reaches into (see `activeLayer`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [layer=0] New value for property "layer"
         * @returns Reference to "this" in order to allow method chaining
         */
        setLayer(layer: number): this;

        // property: shape

        /**
         * Gets current value of property "shape".
         *
         * Geometric shape preset (`"Box"`, `"OpenCrate"`, `"Cylinder"`, `"Sheet"`)
        or any custom shape name registered via `registerStackShape`.
         *
         * Default value is: "Box"
         * @returns Value of property "shape"
         */
        getShape(): StackShape;

        /**
         * Sets a new value for property "shape".
         *
         * Geometric shape preset (`"Box"`, `"OpenCrate"`, `"Cylinder"`, `"Sheet"`)
        or any custom shape name registered via `registerStackShape`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Box"
         * @param [shape="Box"] New value for property "shape"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShape(shape: StackShape): this;

        // property: category

        /**
         * Gets current value of property "category".
         *
         * Optional packaging/HU category token (`[A-Za-z0-9_-]+`) written as
        `.ui5MiscUtilStackItem--cat-{category}` so consumers can style
        distinct packaging materials via CSS/SVG patterns independently of `state`.
         *
         * Default value is: ""
         * @returns Value of property "category"
         */
        getCategory(): string;

        /**
         * Sets a new value for property "category".
         *
         * Optional packaging/HU category token (`[A-Za-z0-9_-]+`) written as
        `.ui5MiscUtilStackItem--cat-{category}` so consumers can style
        distinct packaging materials via CSS/SVG patterns independently of `state`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [category=""] New value for property "category"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCategory(category: string): this;

        // property: title

        /**
         * Gets current value of property "title".
         *
         * Primary display label (defaults to `key` when empty).
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Primary display label (defaults to `key` when empty).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [title=""] New value for property "title"
         * @returns Reference to "this" in order to allow method chaining
         */
        setTitle(title: string): this;

        // property: subtitle

        /**
         * Gets current value of property "subtitle".
         *
         * Secondary display label (e.g. dimensions or material). Always included in the
        accessible description and tooltip across all views, and visually rendered on
        canvas only in `StackLayerView` (when `showLabels="Always"` or item height is
        `>= 42` SVG px).
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Secondary display label (e.g. dimensions or material). Always included in the
        accessible description and tooltip across all views, and visually rendered on
        canvas only in `StackLayerView` (when `showLabels="Always"` or item height is
        `>= 42` SVG px).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [subtitle=""] New value for property "subtitle"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSubtitle(subtitle: string): this;

        // property: state

        /**
         * Gets current value of property "state".
         *
         * Semantic state following the shared library state contract:
        `"error"`, `"warning"`, `"success"`, `"information"` (case-insensitive),
        `"none"` / `""`, or any safe custom CSS token. Reserved modifier suffixes
        that must not be used as custom states: `"selected"`, `"dimmed"`,
        `"continued"`, `"overhang"`, `"exceedsHeight"`, `"backRow"`, and `"cat-*"`.
        
        See `docs/controls/contracts.md#state-styling-contract`.
         *
         * Default value is: ""
         * @returns Value of property "state"
         */
        getState(): string;

        /**
         * Sets a new value for property "state".
         *
         * Semantic state following the shared library state contract:
        `"error"`, `"warning"`, `"success"`, `"information"` (case-insensitive),
        `"none"` / `""`, or any safe custom CSS token. Reserved modifier suffixes
        that must not be used as custom states: `"selected"`, `"dimmed"`,
        `"continued"`, `"overhang"`, `"exceedsHeight"`, `"backRow"`, and `"cat-*"`.
        
        See `docs/controls/contracts.md#state-styling-contract`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [state=""] New value for property "state"
         * @returns Reference to "this" in order to allow method chaining
         */
        setState(state: string): this;

        // property: sequence

        /**
         * Gets current value of property "sequence".
         *
         * Optional 1-based build/packing sequence order. Values `> 0` render a `#N` prefix
        as part of the item label (and `"Step N"` in ARIA) when `showSequence="true"` on
        the parent view; visual prefixes are hidden when `showLabels="Never"` or
        suppressed by `showLabels="Auto"`.
         *
         * Default value is: 0
         * @returns Value of property "sequence"
         */
        getSequence(): number;

        /**
         * Sets a new value for property "sequence".
         *
         * Optional 1-based build/packing sequence order. Values `> 0` render a `#N` prefix
        as part of the item label (and `"Step N"` in ARIA) when `showSequence="true"` on
        the parent view; visual prefixes are hidden when `showLabels="Never"` or
        suppressed by `showLabels="Auto"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [sequence=0] New value for property "sequence"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSequence(sequence: number): this;

        // property: visible

        /**
         * Gets current value of property "visible".
         *
         * When `false`, the item is omitted from layout, diagnostics, and rendering.
         *
         * Default value is: true
         * @returns Value of property "visible"
         */
        getVisible(): boolean;

        /**
         * Sets a new value for property "visible".
         *
         * When `false`, the item is omitted from layout, diagnostics, and rendering.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [visible=true] New value for property "visible"
         * @returns Reference to "this" in order to allow method chaining
         */
        setVisible(visible: boolean): this;
    }
}
