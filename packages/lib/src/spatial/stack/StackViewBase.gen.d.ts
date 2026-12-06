import StackItem from "ui5/misc/util/spatial/stack/StackItem";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import { TextAlign } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/spatial/CornerShape";
import StackLimitMode from "ui5/misc/util/spatial/stack/StackLimitMode";
import StackCarrier from "ui5/misc/util/spatial/stack/StackCarrier";
import StackOrientation from "ui5/misc/util/spatial/stack/StackOrientation";
import StackLabelMode from "ui5/misc/util/spatial/stack/StackLabelMode";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./StackViewBase" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $StackViewBaseSettings extends $ControlSettings {

        /**
         * Outer container width (CSS size).
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Outer container height (CSS size).
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional header title rendered above the shell. Ignored when the `header`
        aggregation is populated (mutually exclusive with `header`).
         */
        title?: string | PropertyBindingInfo;

        /**
         * Optional header subtitle rendered above the shell. Ignored when the `header`
        aggregation is populated (mutually exclusive with `header`).
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * Text alignment for the property-driven `title`/`subtitle` header. Ignored when
        the `header` aggregation is populated.
         */
        headerTextAlign?: TextAlign | PropertyBindingInfo | `{${string}}`;

        /**
         * Shell corner style (`Rounded` or `Sharp`).
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Carrier base length along the X axis (default Euro pallet: `1200`).
         */
        baseLength?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Carrier base width along the Y axis (default Euro pallet: `800`).
         */
        baseWidth?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional maximum stack height limit (`0` = no limit).
        Measured from the carrier deck (`z = 0`) when `maxHeightMode="Load"` (default),
        or from the floor (`z = -baseHeight`) when `maxHeightMode="Total"`.
        Visual guide lines render in `StackIsoView` and `StackElevationView` when
        `showMaxHeight` is `true`, while `--exceedsHeight` highlighting and ARIA are gated
        by `showMaxHeight` in all three views. `getStackSnapshot()` and `checkPlacement()`
        always evaluate `maxHeight > 0` regardless of `showMaxHeight`.
         */
        maxHeight?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Reference basis for `maxHeight`: `"Load"` (default, cargo height measured from
        the deck top `z = 0`) or `"Total"` (overall HU height measured from the floor,
        including `baseHeight` on decked carriers).
         */
        maxHeightMode?: StackLimitMode | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional custom text for the `maxHeight` threshold pill in `StackIsoView` and
        `StackElevationView`. When empty (`""`, default), the views render a localized
        label (`Max N <unit>` in `"Load"` mode, `Max N <unit> (total)` in `"Total"` mode).
         */
        maxHeightLabel?: string | PropertyBindingInfo;

        /**
         * Optional physical wall/container height of the carrier above the deck (`z = 0`)
        in world units (`0` = defer to the carrier renderer's `getWallHeight()`).
        Ignored for wall-less carriers (`"Pallet"`, `"Platform"`, `"None"`, or custom
        carriers without `getWallHeight`, `renderIsoFront`, or `renderElevationFront`).
        Separates bindable carrier hardware height from the allowed loading height `maxHeight`.
         */
        carrierHeight?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional explicit maximum loading volume capacity in cubic world units (`0` = derive
        from `carrier.getCapacityVolume()` or `baseLength * baseWidth * effectiveMaxLoadHeight`).
        Maps to SAP EWM `HandlingUnitMaxVolume` (`MAX_VOLUME`).
         */
        maxVolume?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Empty carrier tare weight in `weightUnit` (`0` when unset).
        Maps to SAP EWM `HandlingUnitTareWeight` (`T_WEIGHT`).
         */
        tareWeight?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional maximum weight limit in `weightUnit` (`0` = no limit).
        Evaluated against gross weight (`tareWeight + netWeight`) when `maxWeightMode="Total"`
        (default) or against net cargo weight when `maxWeightMode="Load"`.
        When binding SAP EWM `OP_HANDLINGUNIT_0001` `HandlingUnitMaxWeight` (allowed loading
        weight), set `maxWeightMode="Load"`.
         */
        maxWeight?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Reference basis for `maxWeight`: `"Total"` (default, gross weight = tare + net)
        or `"Load"` (net cargo weight only).
         */
        maxWeightMode?: StackLimitMode | PropertyBindingInfo | `{${string}}`;

        /**
         * Display unit suffix for weight values (e.g. `"kg"`, `"lb"`).
        Empty string (`""`) falls back to `"kg"`.
         */
        weightUnit?: string | PropertyBindingInfo;

        /**
         * Load carrier drawn beneath and around the items: a built-in (`"Pallet"`,
        `"Platform"`, `"None"`) or any carrier registered via `registerStackCarrier`.
        Unknown names log a warning and fall back to `"Pallet"`. In `StackLayerView`,
        `"Pallet"` and `"Platform"` render identically (filled top-down deck).
         */
        carrier?: StackCarrier | PropertyBindingInfo | `{${string}}`;

        /**
         * Opacity of the carrier's front part (near walls drawn over the items),
        clamped to `[0, 1]`. Only carriers with a front part (e.g. walled carriers)
        are affected.
         */
        carrierFrontOpacity?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Visual thickness of the carrier deck in coordinate units (Euro pallet: `144`).
        Ignored for deckless carriers (`"None"`, or `hasDeck: false`). `StackLayerView`
        omits visual deck extrusion but still includes `baseHeight` in `getStackSnapshot()`
        and `maxHeightMode="Total"` calculations.
        Values `<= 0` or non-finite treat deck thickness as `0` (rendered as an outline/line).
         */
        baseHeight?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Display unit suffix appended to height/dimension annotations (e.g. `"mm"`, `"cm"`).
        Empty string (`""`) falls back to `"mm"`.
         */
        unitLabel?: string | PropertyBindingInfo;

        /**
         * Key of the currently selected item (`""` = none). Two-way bindable across
        sibling views. Activating the already-selected item toggles it back to `""`;
        unmatched keys are retained without throwing. Updates `--selected`,
        `aria-selected` (or `aria-current` when `selectionEnabled` is `false`),
        and roving tabindex in place without re-rendering.
         */
        selectedKey?: string | PropertyBindingInfo;

        /**
         * Whether user activation updates `selectedKey`. When `false`, the item
        cursor switches to `default` and `itemPress` still fires with
        `nextSelectedKey: ""` and `selectionChanged: false`; programmatic
        `setSelectedKey()` still works. Keyless items (`key=""`) never change `selectedKey`.
         */
        selectionEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Focused 1-based layer number (`0` = all layers). Two-way bindable across
        `StackIsoView`, `StackElevationView`, and `StackLayerView`:
        - `StackIsoView` / `StackElevationView`: dims items that do not occupy the active layer,
          using `dimmedLayerOpacity` (`StackElevationView` bands also drive `activeLayer`,
          governed by `allowToggleAll`).
        - `StackLayerView`: slices to the items occupying the active layer (with lower-layer
          `showUnderlay` when `> 1`), or shows all layers when `0`.
        
        An item occupies its seat layer (`StackItem` `layer`) and every higher layer whose
        seat level lies inside its height, so a tall item standing beside two tiers stays in
        focus for both. In a layer above its seat it is drawn as taken space
        (`ui5MiscUtilStackItem--continued`: faded, dashed faces), not as a placement in that
        layer, and layer band item counts include only seated items.
        Negative or non-finite values clamp to `0` with a `sap/base/Log` warning.
         */
        activeLayer?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Four-way viewing orientation (`Front`, `Right`, `Back`, `Left`).
        Two-way bindable across sibling views.
         */
        orientation?: StackOrientation | PropertyBindingInfo | `{${string}}`;

        /**
         * Item label policy (`Auto`, `Always`, or `Never`).
        Because `#N` build-order prefixes (`showSequence` / `StackItem.sequence`) are
        rendered as part of the item label, they are also hidden when `showLabels="Never"`
        or suppressed by `showLabels="Auto"`.
         */
        showLabels?: StackLabelMode | PropertyBindingInfo | `{${string}}`;

        /**
         * Highlights items whose footprint extends past `baseLength x baseWidth`.
         */
        showOverhang?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Controls `maxHeight` visual/ARIA indicators when `maxHeight > 0`.
        The height guide renders in `StackIsoView` and `StackElevationView` only, while
        `showMaxHeight` gates `--exceedsHeight` highlighting and ARIA in all three views.
        `getStackSnapshot()` and `checkPlacement()` always evaluate `maxHeight > 0`
        regardless of `showMaxHeight`.
         */
        showMaxHeight?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Renders `#N` build-order prefixes on items with `StackItem.sequence > 0` and
        includes `"Step N"` in their ARIA description. Because `#N` is rendered as part
        of the item label, visual badges are hidden when `showLabels="Never"` or
        suppressed by `showLabels="Auto"`.
         */
        showSequence?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * 3D items placed on the load carrier.
         */
        items?: StackItem[] | StackItem | AggregationBindingInfo | `{${string}}`;

        /**
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         */
        header?: Control[] | Control | AggregationBindingInfo | `{${string}}`;

        /**
         * External labelling controls merged into `aria-labelledby` on the shell region.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when the user activates an item (click/tap or Enter/Space).
        Call `preventDefault()` synchronously inside the handler to suppress the automatic
        `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
        (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
         */
        itemPress?: (event: StackViewBase$ItemPressEvent) => void;

        /**
         * Fired when the user selects or toggles a layer band.
        In the built-in views, only `StackElevationView` renders interactive layer bands
        (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
        synchronously inside the handler to suppress the automatic `activeLayer` update.
         */
        layerSelect?: (event: StackViewBase$LayerSelectEvent) => void;
    }

    export default interface StackViewBase {

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Outer container width (CSS size).
         *
         * Default value is: ""
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * Outer container width (CSS size).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [width=""] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Gets current value of property "height".
         *
         * Outer container height (CSS size).
         *
         * Default value is: ""
         * @returns Value of property "height"
         */
        getHeight(): CSSSize;

        /**
         * Sets a new value for property "height".
         *
         * Outer container height (CSS size).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [height=""] New value for property "height"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeight(height: CSSSize): this;

        // property: title

        /**
         * Gets current value of property "title".
         *
         * Optional header title rendered above the shell. Ignored when the `header`
        aggregation is populated (mutually exclusive with `header`).
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Optional header title rendered above the shell. Ignored when the `header`
        aggregation is populated (mutually exclusive with `header`).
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
         * Optional header subtitle rendered above the shell. Ignored when the `header`
        aggregation is populated (mutually exclusive with `header`).
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Optional header subtitle rendered above the shell. Ignored when the `header`
        aggregation is populated (mutually exclusive with `header`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [subtitle=""] New value for property "subtitle"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSubtitle(subtitle: string): this;

        // property: headerTextAlign

        /**
         * Gets current value of property "headerTextAlign".
         *
         * Text alignment for the property-driven `title`/`subtitle` header. Ignored when
        the `header` aggregation is populated.
         *
         * Default value is: "Begin"
         * @returns Value of property "headerTextAlign"
         */
        getHeaderTextAlign(): TextAlign;

        /**
         * Sets a new value for property "headerTextAlign".
         *
         * Text alignment for the property-driven `title`/`subtitle` header. Ignored when
        the `header` aggregation is populated.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Begin"
         * @param [headerTextAlign="Begin"] New value for property "headerTextAlign"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeaderTextAlign(headerTextAlign: TextAlign): this;

        // property: cornerShape

        /**
         * Gets current value of property "cornerShape".
         *
         * Shell corner style (`Rounded` or `Sharp`).
         *
         * Default value is: "Rounded"
         * @returns Value of property "cornerShape"
         */
        getCornerShape(): CornerShape;

        /**
         * Sets a new value for property "cornerShape".
         *
         * Shell corner style (`Rounded` or `Sharp`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Rounded"
         * @param [cornerShape="Rounded"] New value for property "cornerShape"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: baseLength

        /**
         * Gets current value of property "baseLength".
         *
         * Carrier base length along the X axis (default Euro pallet: `1200`).
         *
         * Default value is: 1200
         * @returns Value of property "baseLength"
         */
        getBaseLength(): number;

        /**
         * Sets a new value for property "baseLength".
         *
         * Carrier base length along the X axis (default Euro pallet: `1200`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1200
         * @param [baseLength=1200] New value for property "baseLength"
         * @returns Reference to "this" in order to allow method chaining
         */
        setBaseLength(baseLength: number): this;

        // property: baseWidth

        /**
         * Gets current value of property "baseWidth".
         *
         * Carrier base width along the Y axis (default Euro pallet: `800`).
         *
         * Default value is: 800
         * @returns Value of property "baseWidth"
         */
        getBaseWidth(): number;

        /**
         * Sets a new value for property "baseWidth".
         *
         * Carrier base width along the Y axis (default Euro pallet: `800`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 800
         * @param [baseWidth=800] New value for property "baseWidth"
         * @returns Reference to "this" in order to allow method chaining
         */
        setBaseWidth(baseWidth: number): this;

        // property: maxHeight

        /**
         * Gets current value of property "maxHeight".
         *
         * Optional maximum stack height limit (`0` = no limit).
        Measured from the carrier deck (`z = 0`) when `maxHeightMode="Load"` (default),
        or from the floor (`z = -baseHeight`) when `maxHeightMode="Total"`.
        Visual guide lines render in `StackIsoView` and `StackElevationView` when
        `showMaxHeight` is `true`, while `--exceedsHeight` highlighting and ARIA are gated
        by `showMaxHeight` in all three views. `getStackSnapshot()` and `checkPlacement()`
        always evaluate `maxHeight > 0` regardless of `showMaxHeight`.
         *
         * Default value is: 0
         * @returns Value of property "maxHeight"
         */
        getMaxHeight(): number;

        /**
         * Sets a new value for property "maxHeight".
         *
         * Optional maximum stack height limit (`0` = no limit).
        Measured from the carrier deck (`z = 0`) when `maxHeightMode="Load"` (default),
        or from the floor (`z = -baseHeight`) when `maxHeightMode="Total"`.
        Visual guide lines render in `StackIsoView` and `StackElevationView` when
        `showMaxHeight` is `true`, while `--exceedsHeight` highlighting and ARIA are gated
        by `showMaxHeight` in all three views. `getStackSnapshot()` and `checkPlacement()`
        always evaluate `maxHeight > 0` regardless of `showMaxHeight`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [maxHeight=0] New value for property "maxHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxHeight(maxHeight: number): this;

        // property: maxHeightMode

        /**
         * Gets current value of property "maxHeightMode".
         *
         * Reference basis for `maxHeight`: `"Load"` (default, cargo height measured from
        the deck top `z = 0`) or `"Total"` (overall HU height measured from the floor,
        including `baseHeight` on decked carriers).
         *
         * Default value is: "Load"
         * @returns Value of property "maxHeightMode"
         */
        getMaxHeightMode(): StackLimitMode;

        /**
         * Sets a new value for property "maxHeightMode".
         *
         * Reference basis for `maxHeight`: `"Load"` (default, cargo height measured from
        the deck top `z = 0`) or `"Total"` (overall HU height measured from the floor,
        including `baseHeight` on decked carriers).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Load"
         * @param [maxHeightMode="Load"] New value for property "maxHeightMode"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxHeightMode(maxHeightMode: StackLimitMode): this;

        // property: maxHeightLabel

        /**
         * Gets current value of property "maxHeightLabel".
         *
         * Optional custom text for the `maxHeight` threshold pill in `StackIsoView` and
        `StackElevationView`. When empty (`""`, default), the views render a localized
        label (`Max N <unit>` in `"Load"` mode, `Max N <unit> (total)` in `"Total"` mode).
         *
         * Default value is: ""
         * @returns Value of property "maxHeightLabel"
         */
        getMaxHeightLabel(): string;

        /**
         * Sets a new value for property "maxHeightLabel".
         *
         * Optional custom text for the `maxHeight` threshold pill in `StackIsoView` and
        `StackElevationView`. When empty (`""`, default), the views render a localized
        label (`Max N <unit>` in `"Load"` mode, `Max N <unit> (total)` in `"Total"` mode).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [maxHeightLabel=""] New value for property "maxHeightLabel"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxHeightLabel(maxHeightLabel: string): this;

        // property: carrierHeight

        /**
         * Gets current value of property "carrierHeight".
         *
         * Optional physical wall/container height of the carrier above the deck (`z = 0`)
        in world units (`0` = defer to the carrier renderer's `getWallHeight()`).
        Ignored for wall-less carriers (`"Pallet"`, `"Platform"`, `"None"`, or custom
        carriers without `getWallHeight`, `renderIsoFront`, or `renderElevationFront`).
        Separates bindable carrier hardware height from the allowed loading height `maxHeight`.
         *
         * Default value is: 0
         * @returns Value of property "carrierHeight"
         */
        getCarrierHeight(): number;

        /**
         * Sets a new value for property "carrierHeight".
         *
         * Optional physical wall/container height of the carrier above the deck (`z = 0`)
        in world units (`0` = defer to the carrier renderer's `getWallHeight()`).
        Ignored for wall-less carriers (`"Pallet"`, `"Platform"`, `"None"`, or custom
        carriers without `getWallHeight`, `renderIsoFront`, or `renderElevationFront`).
        Separates bindable carrier hardware height from the allowed loading height `maxHeight`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [carrierHeight=0] New value for property "carrierHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCarrierHeight(carrierHeight: number): this;

        // property: maxVolume

        /**
         * Gets current value of property "maxVolume".
         *
         * Optional explicit maximum loading volume capacity in cubic world units (`0` = derive
        from `carrier.getCapacityVolume()` or `baseLength * baseWidth * effectiveMaxLoadHeight`).
        Maps to SAP EWM `HandlingUnitMaxVolume` (`MAX_VOLUME`).
         *
         * Default value is: 0
         * @returns Value of property "maxVolume"
         */
        getMaxVolume(): number;

        /**
         * Sets a new value for property "maxVolume".
         *
         * Optional explicit maximum loading volume capacity in cubic world units (`0` = derive
        from `carrier.getCapacityVolume()` or `baseLength * baseWidth * effectiveMaxLoadHeight`).
        Maps to SAP EWM `HandlingUnitMaxVolume` (`MAX_VOLUME`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [maxVolume=0] New value for property "maxVolume"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxVolume(maxVolume: number): this;

        // property: tareWeight

        /**
         * Gets current value of property "tareWeight".
         *
         * Empty carrier tare weight in `weightUnit` (`0` when unset).
        Maps to SAP EWM `HandlingUnitTareWeight` (`T_WEIGHT`).
         *
         * Default value is: 0
         * @returns Value of property "tareWeight"
         */
        getTareWeight(): number;

        /**
         * Sets a new value for property "tareWeight".
         *
         * Empty carrier tare weight in `weightUnit` (`0` when unset).
        Maps to SAP EWM `HandlingUnitTareWeight` (`T_WEIGHT`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [tareWeight=0] New value for property "tareWeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setTareWeight(tareWeight: number): this;

        // property: maxWeight

        /**
         * Gets current value of property "maxWeight".
         *
         * Optional maximum weight limit in `weightUnit` (`0` = no limit).
        Evaluated against gross weight (`tareWeight + netWeight`) when `maxWeightMode="Total"`
        (default) or against net cargo weight when `maxWeightMode="Load"`.
        When binding SAP EWM `OP_HANDLINGUNIT_0001` `HandlingUnitMaxWeight` (allowed loading
        weight), set `maxWeightMode="Load"`.
         *
         * Default value is: 0
         * @returns Value of property "maxWeight"
         */
        getMaxWeight(): number;

        /**
         * Sets a new value for property "maxWeight".
         *
         * Optional maximum weight limit in `weightUnit` (`0` = no limit).
        Evaluated against gross weight (`tareWeight + netWeight`) when `maxWeightMode="Total"`
        (default) or against net cargo weight when `maxWeightMode="Load"`.
        When binding SAP EWM `OP_HANDLINGUNIT_0001` `HandlingUnitMaxWeight` (allowed loading
        weight), set `maxWeightMode="Load"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [maxWeight=0] New value for property "maxWeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxWeight(maxWeight: number): this;

        // property: maxWeightMode

        /**
         * Gets current value of property "maxWeightMode".
         *
         * Reference basis for `maxWeight`: `"Total"` (default, gross weight = tare + net)
        or `"Load"` (net cargo weight only).
         *
         * Default value is: "Total"
         * @returns Value of property "maxWeightMode"
         */
        getMaxWeightMode(): StackLimitMode;

        /**
         * Sets a new value for property "maxWeightMode".
         *
         * Reference basis for `maxWeight`: `"Total"` (default, gross weight = tare + net)
        or `"Load"` (net cargo weight only).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Total"
         * @param [maxWeightMode="Total"] New value for property "maxWeightMode"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxWeightMode(maxWeightMode: StackLimitMode): this;

        // property: weightUnit

        /**
         * Gets current value of property "weightUnit".
         *
         * Display unit suffix for weight values (e.g. `"kg"`, `"lb"`).
        Empty string (`""`) falls back to `"kg"`.
         *
         * Default value is: "kg"
         * @returns Value of property "weightUnit"
         */
        getWeightUnit(): string;

        /**
         * Sets a new value for property "weightUnit".
         *
         * Display unit suffix for weight values (e.g. `"kg"`, `"lb"`).
        Empty string (`""`) falls back to `"kg"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "kg"
         * @param [weightUnit="kg"] New value for property "weightUnit"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWeightUnit(weightUnit: string): this;

        // property: carrier

        /**
         * Gets current value of property "carrier".
         *
         * Load carrier drawn beneath and around the items: a built-in (`"Pallet"`,
        `"Platform"`, `"None"`) or any carrier registered via `registerStackCarrier`.
        Unknown names log a warning and fall back to `"Pallet"`. In `StackLayerView`,
        `"Pallet"` and `"Platform"` render identically (filled top-down deck).
         *
         * Default value is: "Pallet"
         * @returns Value of property "carrier"
         */
        getCarrier(): StackCarrier;

        /**
         * Sets a new value for property "carrier".
         *
         * Load carrier drawn beneath and around the items: a built-in (`"Pallet"`,
        `"Platform"`, `"None"`) or any carrier registered via `registerStackCarrier`.
        Unknown names log a warning and fall back to `"Pallet"`. In `StackLayerView`,
        `"Pallet"` and `"Platform"` render identically (filled top-down deck).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Pallet"
         * @param [carrier="Pallet"] New value for property "carrier"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCarrier(carrier: StackCarrier): this;

        // property: carrierFrontOpacity

        /**
         * Gets current value of property "carrierFrontOpacity".
         *
         * Opacity of the carrier's front part (near walls drawn over the items),
        clamped to `[0, 1]`. Only carriers with a front part (e.g. walled carriers)
        are affected.
         *
         * Default value is: 0.35
         * @returns Value of property "carrierFrontOpacity"
         */
        getCarrierFrontOpacity(): number;

        /**
         * Sets a new value for property "carrierFrontOpacity".
         *
         * Opacity of the carrier's front part (near walls drawn over the items),
        clamped to `[0, 1]`. Only carriers with a front part (e.g. walled carriers)
        are affected.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0.35
         * @param [carrierFrontOpacity=0.35] New value for property "carrierFrontOpacity"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCarrierFrontOpacity(carrierFrontOpacity: number): this;

        // property: baseHeight

        /**
         * Gets current value of property "baseHeight".
         *
         * Visual thickness of the carrier deck in coordinate units (Euro pallet: `144`).
        Ignored for deckless carriers (`"None"`, or `hasDeck: false`). `StackLayerView`
        omits visual deck extrusion but still includes `baseHeight` in `getStackSnapshot()`
        and `maxHeightMode="Total"` calculations.
        Values `<= 0` or non-finite treat deck thickness as `0` (rendered as an outline/line).
         *
         * Default value is: 144
         * @returns Value of property "baseHeight"
         */
        getBaseHeight(): number;

        /**
         * Sets a new value for property "baseHeight".
         *
         * Visual thickness of the carrier deck in coordinate units (Euro pallet: `144`).
        Ignored for deckless carriers (`"None"`, or `hasDeck: false`). `StackLayerView`
        omits visual deck extrusion but still includes `baseHeight` in `getStackSnapshot()`
        and `maxHeightMode="Total"` calculations.
        Values `<= 0` or non-finite treat deck thickness as `0` (rendered as an outline/line).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 144
         * @param [baseHeight=144] New value for property "baseHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setBaseHeight(baseHeight: number): this;

        // property: unitLabel

        /**
         * Gets current value of property "unitLabel".
         *
         * Display unit suffix appended to height/dimension annotations (e.g. `"mm"`, `"cm"`).
        Empty string (`""`) falls back to `"mm"`.
         *
         * Default value is: "mm"
         * @returns Value of property "unitLabel"
         */
        getUnitLabel(): string;

        /**
         * Sets a new value for property "unitLabel".
         *
         * Display unit suffix appended to height/dimension annotations (e.g. `"mm"`, `"cm"`).
        Empty string (`""`) falls back to `"mm"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "mm"
         * @param [unitLabel="mm"] New value for property "unitLabel"
         * @returns Reference to "this" in order to allow method chaining
         */
        setUnitLabel(unitLabel: string): this;

        // property: selectedKey

        /**
         * Gets current value of property "selectedKey".
         *
         * Key of the currently selected item (`""` = none). Two-way bindable across
        sibling views. Activating the already-selected item toggles it back to `""`;
        unmatched keys are retained without throwing. Updates `--selected`,
        `aria-selected` (or `aria-current` when `selectionEnabled` is `false`),
        and roving tabindex in place without re-rendering.
         *
         * Default value is: ""
         * @returns Value of property "selectedKey"
         */
        getSelectedKey(): string;

        /**
         * Sets a new value for property "selectedKey".
         *
         * Key of the currently selected item (`""` = none). Two-way bindable across
        sibling views. Activating the already-selected item toggles it back to `""`;
        unmatched keys are retained without throwing. Updates `--selected`,
        `aria-selected` (or `aria-current` when `selectionEnabled` is `false`),
        and roving tabindex in place without re-rendering.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [selectedKey=""] New value for property "selectedKey"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSelectedKey(selectedKey: string): this;

        // property: selectionEnabled

        /**
         * Gets current value of property "selectionEnabled".
         *
         * Whether user activation updates `selectedKey`. When `false`, the item
        cursor switches to `default` and `itemPress` still fires with
        `nextSelectedKey: ""` and `selectionChanged: false`; programmatic
        `setSelectedKey()` still works. Keyless items (`key=""`) never change `selectedKey`.
         *
         * Default value is: true
         * @returns Value of property "selectionEnabled"
         */
        getSelectionEnabled(): boolean;

        /**
         * Sets a new value for property "selectionEnabled".
         *
         * Whether user activation updates `selectedKey`. When `false`, the item
        cursor switches to `default` and `itemPress` still fires with
        `nextSelectedKey: ""` and `selectionChanged: false`; programmatic
        `setSelectedKey()` still works. Keyless items (`key=""`) never change `selectedKey`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [selectionEnabled=true] New value for property "selectionEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSelectionEnabled(selectionEnabled: boolean): this;

        // property: activeLayer

        /**
         * Gets current value of property "activeLayer".
         *
         * Focused 1-based layer number (`0` = all layers). Two-way bindable across
        `StackIsoView`, `StackElevationView`, and `StackLayerView`:
        - `StackIsoView` / `StackElevationView`: dims items that do not occupy the active layer,
          using `dimmedLayerOpacity` (`StackElevationView` bands also drive `activeLayer`,
          governed by `allowToggleAll`).
        - `StackLayerView`: slices to the items occupying the active layer (with lower-layer
          `showUnderlay` when `> 1`), or shows all layers when `0`.
        
        An item occupies its seat layer (`StackItem` `layer`) and every higher layer whose
        seat level lies inside its height, so a tall item standing beside two tiers stays in
        focus for both. In a layer above its seat it is drawn as taken space
        (`ui5MiscUtilStackItem--continued`: faded, dashed faces), not as a placement in that
        layer, and layer band item counts include only seated items.
        Negative or non-finite values clamp to `0` with a `sap/base/Log` warning.
         *
         * Default value is: 0
         * @returns Value of property "activeLayer"
         */
        getActiveLayer(): number;

        /**
         * Sets a new value for property "activeLayer".
         *
         * Focused 1-based layer number (`0` = all layers). Two-way bindable across
        `StackIsoView`, `StackElevationView`, and `StackLayerView`:
        - `StackIsoView` / `StackElevationView`: dims items that do not occupy the active layer,
          using `dimmedLayerOpacity` (`StackElevationView` bands also drive `activeLayer`,
          governed by `allowToggleAll`).
        - `StackLayerView`: slices to the items occupying the active layer (with lower-layer
          `showUnderlay` when `> 1`), or shows all layers when `0`.
        
        An item occupies its seat layer (`StackItem` `layer`) and every higher layer whose
        seat level lies inside its height, so a tall item standing beside two tiers stays in
        focus for both. In a layer above its seat it is drawn as taken space
        (`ui5MiscUtilStackItem--continued`: faded, dashed faces), not as a placement in that
        layer, and layer band item counts include only seated items.
        Negative or non-finite values clamp to `0` with a `sap/base/Log` warning.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [activeLayer=0] New value for property "activeLayer"
         * @returns Reference to "this" in order to allow method chaining
         */
        setActiveLayer(activeLayer: number): this;

        // property: orientation

        /**
         * Gets current value of property "orientation".
         *
         * Four-way viewing orientation (`Front`, `Right`, `Back`, `Left`).
        Two-way bindable across sibling views.
         *
         * Default value is: "Front"
         * @returns Value of property "orientation"
         */
        getOrientation(): StackOrientation;

        /**
         * Sets a new value for property "orientation".
         *
         * Four-way viewing orientation (`Front`, `Right`, `Back`, `Left`).
        Two-way bindable across sibling views.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Front"
         * @param [orientation="Front"] New value for property "orientation"
         * @returns Reference to "this" in order to allow method chaining
         */
        setOrientation(orientation: StackOrientation): this;

        // property: showLabels

        /**
         * Gets current value of property "showLabels".
         *
         * Item label policy (`Auto`, `Always`, or `Never`).
        Because `#N` build-order prefixes (`showSequence` / `StackItem.sequence`) are
        rendered as part of the item label, they are also hidden when `showLabels="Never"`
        or suppressed by `showLabels="Auto"`.
         *
         * Default value is: "Auto"
         * @returns Value of property "showLabels"
         */
        getShowLabels(): StackLabelMode;

        /**
         * Sets a new value for property "showLabels".
         *
         * Item label policy (`Auto`, `Always`, or `Never`).
        Because `#N` build-order prefixes (`showSequence` / `StackItem.sequence`) are
        rendered as part of the item label, they are also hidden when `showLabels="Never"`
        or suppressed by `showLabels="Auto"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Auto"
         * @param [showLabels="Auto"] New value for property "showLabels"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowLabels(showLabels: StackLabelMode): this;

        // property: showOverhang

        /**
         * Gets current value of property "showOverhang".
         *
         * Highlights items whose footprint extends past `baseLength x baseWidth`.
         *
         * Default value is: true
         * @returns Value of property "showOverhang"
         */
        getShowOverhang(): boolean;

        /**
         * Sets a new value for property "showOverhang".
         *
         * Highlights items whose footprint extends past `baseLength x baseWidth`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [showOverhang=true] New value for property "showOverhang"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowOverhang(showOverhang: boolean): this;

        // property: showMaxHeight

        /**
         * Gets current value of property "showMaxHeight".
         *
         * Controls `maxHeight` visual/ARIA indicators when `maxHeight > 0`.
        The height guide renders in `StackIsoView` and `StackElevationView` only, while
        `showMaxHeight` gates `--exceedsHeight` highlighting and ARIA in all three views.
        `getStackSnapshot()` and `checkPlacement()` always evaluate `maxHeight > 0`
        regardless of `showMaxHeight`.
         *
         * Default value is: true
         * @returns Value of property "showMaxHeight"
         */
        getShowMaxHeight(): boolean;

        /**
         * Sets a new value for property "showMaxHeight".
         *
         * Controls `maxHeight` visual/ARIA indicators when `maxHeight > 0`.
        The height guide renders in `StackIsoView` and `StackElevationView` only, while
        `showMaxHeight` gates `--exceedsHeight` highlighting and ARIA in all three views.
        `getStackSnapshot()` and `checkPlacement()` always evaluate `maxHeight > 0`
        regardless of `showMaxHeight`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [showMaxHeight=true] New value for property "showMaxHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowMaxHeight(showMaxHeight: boolean): this;

        // property: showSequence

        /**
         * Gets current value of property "showSequence".
         *
         * Renders `#N` build-order prefixes on items with `StackItem.sequence > 0` and
        includes `"Step N"` in their ARIA description. Because `#N` is rendered as part
        of the item label, visual badges are hidden when `showLabels="Never"` or
        suppressed by `showLabels="Auto"`.
         *
         * Default value is: true
         * @returns Value of property "showSequence"
         */
        getShowSequence(): boolean;

        /**
         * Sets a new value for property "showSequence".
         *
         * Renders `#N` build-order prefixes on items with `StackItem.sequence > 0` and
        includes `"Step N"` in their ARIA description. Because `#N` is rendered as part
        of the item label, visual badges are hidden when `showLabels="Never"` or
        suppressed by `showLabels="Auto"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [showSequence=true] New value for property "showSequence"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowSequence(showSequence: boolean): this;

        // aggregation: items

        /**
         * Gets content of aggregation "items".
         *
         * 3D items placed on the load carrier.
         */
        getItems(): StackItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * 3D items placed on the load carrier.
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: StackItem): this;

        /**
         * Inserts a item into the aggregation "items".
         *
         * 3D items placed on the load carrier.
         *
         * @param item The item to insert; if empty, nothing is inserted
         * @param index The "0"-based index the item should be inserted at; for
         *              a negative value of "iIndex", the item is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the item is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertItem(items: StackItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * 3D items placed on the load carrier.
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | StackItem): StackItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * 3D items placed on the load carrier.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): StackItem[];

        /**
         * Checks for the provided "ui5.misc.util.spatial.stack.StackItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * 3D items placed on the load carrier.
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: StackItem): number;

        /**
         * Destroys all the items in the aggregation "items".
         *
         * 3D items placed on the load carrier.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyItems(): this;

        // aggregation: header

        /**
         * Gets content of aggregation "header".
         *
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         */
        getHeader(): Control[];

        /**
         * Adds some header to the aggregation "header".
         *
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         *
         * @param header The header to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addHeader(header: Control): this;

        /**
         * Inserts a header into the aggregation "header".
         *
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         *
         * @param header The header to insert; if empty, nothing is inserted
         * @param index The "0"-based index the header should be inserted at; for
         *              a negative value of "iIndex", the header is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the header is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertHeader(header: Control, index: number): this;

        /**
         * Removes a header from the aggregation "header".
         *
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         *
         * @param header The header to remove or its index or id
         * @returns The removed header or "null"
         */
        removeHeader(header: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "header".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllHeader(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "header".
         * and returns its index if found or -1 otherwise.
         *
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         *
         * @param header The header whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfHeader(header: Control): number;

        /**
         * Destroys all the header in the aggregation "header".
         *
         * Optional custom header controls above the shell. Mutually exclusive with the
        property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
        are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
        to the header container, so at least one child should contribute an accessible name.
        For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyHeader(): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         *
         * External labelling controls merged into `aria-labelledby` on the shell region.
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * External labelling controls merged into `aria-labelledby` on the shell region.
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * External labelling controls merged into `aria-labelledby` on the shell region.
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * External labelling controls merged into `aria-labelledby` on the shell region.
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // event: itemPress

        /**
         * Attaches event handler "fn" to the "itemPress" event of this "StackViewBase".
         *
         * Fired when the user activates an item (click/tap or Enter/Space).
        Call `preventDefault()` synchronously inside the handler to suppress the automatic
        `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
        (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "StackViewBase" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "StackViewBase" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachItemPress(fn: (event: StackViewBase$ItemPressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "itemPress" event of this "StackViewBase".
         *
         * Fired when the user activates an item (click/tap or Enter/Space).
        Call `preventDefault()` synchronously inside the handler to suppress the automatic
        `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
        (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "StackViewBase" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "StackViewBase" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachItemPress<CustomDataType extends object>(data: CustomDataType, fn: (event: StackViewBase$ItemPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "itemPress" event of this "StackViewBase".
         *
         * Fired when the user activates an item (click/tap or Enter/Space).
        Call `preventDefault()` synchronously inside the handler to suppress the automatic
        `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
        (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachItemPress(fn: (event: StackViewBase$ItemPressEvent) => void, listener?: object): this;

        /**
         * Fires event "itemPress" to attached listeners.
         *
         * Fired when the user activates an item (click/tap or Enter/Space).
        Call `preventDefault()` synchronously inside the handler to suppress the automatic
        `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
        (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The activated `StackItem` element.
         * @param [mParameters.key] The `key` property of the activated item.
         * @param [mParameters.layer] The resolved 1-based layer index of the activated item.
         * @param [mParameters.selected] Whether the item will be selected after this activation.
         * @param [mParameters.previousSelectedKey] The `selectedKey` value before this activation.
         * @param [mParameters.nextSelectedKey] The `selectedKey` value that will be applied unless `preventDefault()` is called (`""` when `selectionEnabled` is `false` or toggling off).
         * @param [mParameters.selectionChanged] Whether `selectedKey` will change if not prevented.
         * @param [mParameters.browserEvent] Underlying native browser event (`MouseEvent`, `PointerEvent`, `TouchEvent`,
        or `KeyboardEvent`), if triggered by user input. Narrow via `instanceof`.
         *
         * @returns Whether or not to prevent the default action
         */
        fireItemPress(parameters?: StackViewBase$ItemPressEventParameters): boolean;

        // event: layerSelect

        /**
         * Attaches event handler "fn" to the "layerSelect" event of this "StackViewBase".
         *
         * Fired when the user selects or toggles a layer band.
        In the built-in views, only `StackElevationView` renders interactive layer bands
        (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
        synchronously inside the handler to suppress the automatic `activeLayer` update.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "StackViewBase" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "StackViewBase" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachLayerSelect(fn: (event: StackViewBase$LayerSelectEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "layerSelect" event of this "StackViewBase".
         *
         * Fired when the user selects or toggles a layer band.
        In the built-in views, only `StackElevationView` renders interactive layer bands
        (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
        synchronously inside the handler to suppress the automatic `activeLayer` update.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "StackViewBase" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "StackViewBase" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachLayerSelect<CustomDataType extends object>(data: CustomDataType, fn: (event: StackViewBase$LayerSelectEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "layerSelect" event of this "StackViewBase".
         *
         * Fired when the user selects or toggles a layer band.
        In the built-in views, only `StackElevationView` renders interactive layer bands
        (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
        synchronously inside the handler to suppress the automatic `activeLayer` update.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachLayerSelect(fn: (event: StackViewBase$LayerSelectEvent) => void, listener?: object): this;

        /**
         * Fires event "layerSelect" to attached listeners.
         *
         * Fired when the user selects or toggles a layer band.
        In the built-in views, only `StackElevationView` renders interactive layer bands
        (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
        synchronously inside the handler to suppress the automatic `activeLayer` update.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.layer] Target 1-based layer index, or `0` to show all layers.
         * @param [mParameters.previousLayer] Previous `activeLayer` value before this activation.
         * @param [mParameters.layerChanged] Whether `activeLayer` will change if not prevented.
         * @param [mParameters.browserEvent] Underlying native browser event (`MouseEvent`, `PointerEvent`, `TouchEvent`,
        or `KeyboardEvent`), if triggered by user input. Narrow via `instanceof`.
         *
         * @returns Whether or not to prevent the default action
         */
        fireLayerSelect(parameters?: StackViewBase$LayerSelectEventParameters): boolean;
    }

    /**
     * Interface describing the parameters of StackViewBase's 'itemPress' event.
     * Fired when the user activates an item (click/tap or Enter/Space).
    Call `preventDefault()` synchronously inside the handler to suppress the automatic
    `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
    (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
     */
    export interface StackViewBase$ItemPressEventParameters {

        /**
         * The activated `StackItem` element.
         */
        item?: StackItem;

        /**
         * The `key` property of the activated item.
         */
        key?: string;

        /**
         * The resolved 1-based layer index of the activated item.
         */
        layer?: number;

        /**
         * Whether the item will be selected after this activation.
         */
        selected?: boolean;

        /**
         * The `selectedKey` value before this activation.
         */
        previousSelectedKey?: string;

        /**
         * The `selectedKey` value that will be applied unless `preventDefault()` is called (`""` when `selectionEnabled` is `false` or toggling off).
         */
        nextSelectedKey?: string;

        /**
         * Whether `selectedKey` will change if not prevented.
         */
        selectionChanged?: boolean;

        /**
         * Underlying native browser event (`MouseEvent`, `PointerEvent`, `TouchEvent`,
        or `KeyboardEvent`), if triggered by user input. Narrow via `instanceof`.
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of StackViewBase's 'layerSelect' event.
     * Fired when the user selects or toggles a layer band.
    In the built-in views, only `StackElevationView` renders interactive layer bands
    (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
    synchronously inside the handler to suppress the automatic `activeLayer` update.
     */
    export interface StackViewBase$LayerSelectEventParameters {

        /**
         * Target 1-based layer index, or `0` to show all layers.
         */
        layer?: number;

        /**
         * Previous `activeLayer` value before this activation.
         */
        previousLayer?: number;

        /**
         * Whether `activeLayer` will change if not prevented.
         */
        layerChanged?: boolean;

        /**
         * Underlying native browser event (`MouseEvent`, `PointerEvent`, `TouchEvent`,
        or `KeyboardEvent`), if triggered by user input. Narrow via `instanceof`.
         */
        browserEvent?: object | null;
    }

    /**
     * Type describing the StackViewBase's 'itemPress' event.
     * Fired when the user activates an item (click/tap or Enter/Space).
    Call `preventDefault()` synchronously inside the handler to suppress the automatic
    `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
    (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
     */
    export type StackViewBase$ItemPressEvent = Event<StackViewBase$ItemPressEventParameters>;

    /**
     * Type describing the StackViewBase's 'layerSelect' event.
     * Fired when the user selects or toggles a layer band.
    In the built-in views, only `StackElevationView` renders interactive layer bands
    (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
    synchronously inside the handler to suppress the automatic `activeLayer` update.
     */
    export type StackViewBase$LayerSelectEvent = Event<StackViewBase$LayerSelectEventParameters>;
}
