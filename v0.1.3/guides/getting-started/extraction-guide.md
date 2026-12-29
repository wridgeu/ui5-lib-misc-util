# Extraction Guide

> Part of the [ui5-lib-misc-util](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/README.md) monorepo. See also the [Documentation Hub](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/README.md) for module APIs and recipes.

Extract individual modules from `ui5-lib-misc-util` for standalone use, or adapt internal APIs for OpenUI5 versions below 1.127.

## Extraction paths

Copy the module directory together with the dependencies listed below. Keep the relative paths intact.

| Module                                                   | Ships                                                               | Extra Files / Dependencies                                                                                                                             |
| :------------------------------------------------------- | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dialog`, `feedback`, `messageBoxSequencer`, `messaging` | Helper / orchestration classes                                      | None                                                                                                                                                   |
| `event`                                                  | `addEventDelegateOnce`                                              | Standalone. Cancellation uses `WeakRef`.                                                                                                               |
| `focus`                                                  | `FocusHandler`                                                      | Include `event/addEventDelegateOnce.ts`.                                                                                                               |
| `actions`                                                | `ActionState`, `StateMachine`, `ConfirmAction` control              | `ConfirmActionRenderer`, `ConfirmAction.less` (base/HCB/HCW), `ACTIONS_*` & `CONFIRMACTION_*` i18n keys (`ActionState`/`StateMachine` are headless)    |
| `odata`                                                  | `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, `ODataErrorParser` | Both helpers import `odata/Parse.ts` + `@standard-schema/spec` (types-only). `ODataErrorParser.ts` is fully standalone (`sap/ui/util/XMLHelper` only). |
| `websocket`                                              | `WebSocketService`, `WebSocketActionRouter`                         | `@standard-schema/spec` (types-only)                                                                                                                   |
| `scanner`                                                | `ScannerInput` control + parsers                                    | Control renderer (`ScannerInputRenderer`)                                                                                                              |
| `barcode`                                                | `BarcodeGenerator`, `BwipJsEncoder`, `Barcode` control              | `Barcode.less`, `BARCODE_*` i18n keys, optional `bwip-js` peer dependency                                                                              |

The controls under `spatial/*` share files in `src/spatial/`. Use this list to identify which files to copy with each control.

- `spatial/Accent.ts` (used by `cellgrid` and `basiccellgrid`).
- `spatial/CSSGridTrack.ts` (used by `cellgrid` and `basiccellgrid`): CSS Grid track-list property type.
- `spatial/GridDomUtils.ts` (used by `cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, and `stack`): internal DOM helpers.
- `spatial/GridDragDrop.ts` (used by `cellgrid` and `basiccellgrid`): owns the per-grid UI5 drag and drop configurations and isolates cloned controls.
- `spatial/GridGeometry.ts` (used by `cellgrid` and `basiccellgrid`): resolves tracks, spans, collisions, and strict swaps.
- `spatial/GridShellRender.ts` (used by `cellgrid`, `basiccellgrid`, and `compartmentgrid`): shared outer-wrapper, header, and shell landmark rendering.
- `spatial/CornerShape.ts` (used by `cellgrid`, `basiccellgrid`, `compartmentgrid`, and `stack`).
- `spatial/DropAction.ts` (used by `cellgrid` and `basiccellgrid`).
- `spatial/A11yHints.ts` (used by `cellgrid` and `basiccellgrid`): provides screen-reader hints for locked and pinned items. TypeScript extractions of `compartmentgrid` also need the `A11yHint` type through `GridShellRender.ts`.
- `spatial/SpatialNavigation.ts` (used by `compartmentgrid` and `dynamicgrid`): shared 2D directional focus-picking algorithm.
- `spatial/StateText.ts` (used by `cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, and `stack`): localized screen-reader text for the four built-in `state` values.
- `spatial/TextAlign.ts` (used by `cellgrid`, `basiccellgrid`, `compartmentgrid`, and `stack`): maps `headerTextAlign` to CSS `text-align`.

Every `spatial` control registers its types through `src/library.ts`. The following string enums register via `DataType.registerEnum` (`StartCorner`, `PlacementMode`, `SwapMode`, `FillDirection`, `FillScope`, `Accent`, `CornerShape`, `DropAction`, `StackOrientation`, `StackLabelMode`, `StackLimitMode`). `Rotation` is a numeric int subtype (valid values 0, 90, 180, 270) registered via `DataType.createType`, and `CSSGridTrack`, `StackShape`, and `StackCarrier` are string subtypes registered via `DataType.createType`. These subtypes use separate validators.

To extract a single `spatial` control, copy the shared files it uses and re-register its types in the target project. Follow the steps below.

Four extraction paths are available.

### 1. Native ES module

UI5 supports `type: module` in `ui5.yaml` for shipping plain ECMAScript modules under a namespace. Copy the module's `.ts` files, compile to `.js`, and configure:

```yaml
specVersion: "4.0"
metadata:
    name: my.util.dialog
type: module
resources:
    configuration:
        paths:
            /resources/my/util/dialog/: dist
```

`dist` is the folder holding the compiled `.js` files. Without the `paths` mapping, UI5 Tooling serves the project root at `/`, not under the namespace.

See [UI5 Tooling Configuration](https://ui5.github.io/cli/v4/pages/Configuration/) for the full set of project types (`application`, `library`, `theme-library`, `module`).

> [!IMPORTANT]
> Use `type: module` for utilities such as `event`, `ActionState` and `StateMachine`. To extract `focus`, copy `event/addEventDelegateOnce.ts` alongside it. For UI5 controls, use path 3 so the library registers metadata, enum types and theme styles. You can copy `BarcodeGenerator` and `BwipJsEncoder` without the `Barcode` control.

If you copy `ActionState` using path 1, 2 or 4, point `libText` at your app’s resource bundle for `ACTIONS_NOT_AVAILABLE` and `ACTIONS_FAILED`. See [Use it without the library](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md#use-it-without-the-library).

### 2. TypeScript consumption

Import the module's TypeScript source files directly into your project. Configure three items: TypeScript type resolution, UI5 runtime resolution, and transpilation.

1. **TS type resolution.** Point the consumer's `tsconfig.json` `paths` at the extracted source directory:

    ```json
    {
    	"compilerOptions": {
    		"paths": {
    			"my/util/dialog/*": ["./src/my/util/dialog/*"]
    		}
    	}
    }
    ```

2. **UI5 runtime resolution.** UI5 resolves modules by namespace, not by `tsconfig` paths. Add a matching `resourceRoots` entry to the bootstrap or `manifest.json`:

    ```html
    <script
    	id="sap-ui-bootstrap"
    	src="resources/sap-ui-core.js"
    	data-sap-ui-resource-roots='{ "my.util.dialog": "./src/my/util/dialog/" }'
    ></script>
    ```

    or equivalently in `manifest.json`:

    ```json
    { "sap.ui5": { "resourceRoots": { "my.util.dialog": "./src/my/util/dialog/" } } }
    ```

3. **Transpilation.** Add `ui5-tooling-transpile-middleware` (dev server) and `ui5-tooling-transpile-task` (build) to your `ui5.yaml`. Set `transpileDependencies: true` if the source sits in `node_modules`. See [Mode 2 of Installation](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/installation.md#2-local-source-checkout--ui5-tooling-transpilation) for a ready-to-copy snippet.

### 3. UI5 library extraction

Create a new UI5 library with its own namespace, `library.ts`, `ui5.yaml`, and `manifest.json`. This is the recommended path for any module that ships a UI5 control (`spatial/*`, `scanner`, `barcode`, and `actions` with `ConfirmAction`). Checklist:

1. **Set the new namespace consistently.** Match `metadata.name` in `ui5.yaml` and `sap.app.id` in `manifest.json`. Both must match the runtime namespace mapped in `data-sap-ui-resource-roots` (for example, `my.spatial`).
2. **Copy the module's `src/` subtree**, including its `themes/` LESS sources (base and any `sap_horizon_{dark,hcb,hcw}` per-control files). For `spatial/*` controls, also copy the shared family files listed above for the controls you extract. From `src/messagebundle.properties`, copy the matching keys into your library's root `messagebundle.properties`: `GRIDVIS_STATE_*` (for all `spatial` controls), plus `CELLGRID_*`, `BASICCELLGRID_*`, `DYNAMICGRID_*`, `STACKVIS_*`, `ACTIONS_*`, `CONFIRMACTION_*`, or `BARCODE_*` as needed. When extracting `barcode`, also copy `barcode/themes/base/Barcode.less`; when extracting `ConfirmAction`, also copy `actions/themes/base/ConfirmAction.less` and its `sap_horizon_hcb` / `sap_horizon_hcw` overrides. Copy the library-root theme entry points `src/themes/base/`, `src/themes/sap_horizon*/library.source.less`, and (for Quartz) `src/themes/sap_fiori_3*/library.source.less`. Keep only the `@import` lines for your copied controls. UI5 loads `themes/<theme>/library.css` from the library root, so controls render unstyled without these entry points.
3. **Author a slimmed `library.ts`.** Call `Lib.init({ apiVersion: 2, name: "my.spatial", dependencies: ["sap.ui.core", "sap.m"], types: [...], controls: [...], elements: [...] })`, listing only what your library ships (`sap.ui.layout` is not required). Copy the matching `DataType.registerEnum` calls and `thisLib.<Enum> = ...` assignments so XML `core:require` can access string-enum values. Copy the `DataType.createType` blocks as needed: `CSSGridTrack` (strict string subtype) for `cellgrid` and `basiccellgrid`, `Rotation` for `cellgrid`, `StackShape` and `StackCarrier` for `stack`, and `BarcodeSymbology`, `BarcodeRotation`, and `BarcodeErrorCorrectionLevel` for `barcode`. Include each validator's supporting constants and helpers. The `Barcode` control imports the named `BarcodeErrorCorrectionLevel` constant from `../library`. The headless generator and encoders work without that module. See [`packages/lib/src/library.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/library.ts) for the pattern. Note that `apiVersion: 2` requires OpenUI5 1.120 or later. For older runtimes, omit `apiVersion` or set it to `1`.
4. **Regenerate the `.gen.d.ts` interface files.** They hardcode `ui5/misc/util/...` imports, so do not edit them by hand. Install `@ui5/ts-interface-generator` in the extracted library and run the generator from the library root. Re-run it whenever a control's metadata changes.
5. **Rename the CSS class prefix** in the LESS files, TypeScript controls, and renderers (for example, replace `ui5MiscUtilCellGrid*` with your own prefix). Downstream app CSS targets this prefix under the `state` styling contract, so choose a prefix you intend to keep.
6. **Rename CSS custom property namespaces** to match your library's convention (`--ui5MiscUtilCellGrid-*` / `--ui5MiscUtilCellGridCell-*`, `--ui5MiscUtilBasicCellGrid-*` / `--ui5MiscUtilBasicCellGridCell-*`, `--ui5MiscUtilCompartmentGrid-*` / `--ui5MiscUtilCompartmentGridItem-*`, `--ui5MiscUtilDynamicGrid-*` / `--ui5MiscUtilDynamicGridCell-*` / `--ui5MiscUtilDynamicGridPlaceholder-*`, `--ui5MiscUtilStackView-*` / `--ui5MiscUtilStackBase-*` / `--ui5MiscUtilStackMaxHeight-*` / `--ui5MiscUtilStackElevation-*` / `--ui5MiscUtilStackItem-*`, `--ui5MiscUtilBarcode-*`, `--ui5MiscUtilConfirmAction-*`). These custom properties are public API that downstream overrides target. Note that `ConfirmAction.ts` also writes `--ui5MiscUtilConfirmAction-thumbOffset` and `--ui5MiscUtilConfirmAction-fillRatio` at runtime; rename both the LESS rules and those `style.setProperty` / `removeProperty` calls together.
7. **Rename the dotted namespace strings** in the copied sources to your new namespace. Update `@namespace` and `{@link}` JSDoc targets, `metadata.library: "ui5.misc.util"`, metadata `type: "ui5.misc.util.*"` strings, `Renderer.extend` names in `ScannerInputRenderer.ts`, `BarcodeRenderer.ts`, `ConfirmActionRenderer.ts`, and `Stack*ViewRenderer.ts`, log component names, and `Lib.getResourceBundleFor("ui5.misc.util")`. Relative imports between copied files need no change.

### 4. Manual integration

Copy the module's built resources into the application's `webapp/` folder and expose them via `data-sap-ui-resource-roots`:

```html
<script
	id="sap-ui-bootstrap"
	src="resources/sap-ui-core.js"
	data-sap-ui-resource-roots='{ "my.util.dialog": "./util/dialog/" }'
></script>
```

These paths are relative to the installed npm package or to `packages/lib/dist/` in a local build.

- All transpiled `.js` files under the module's namespace path (e.g. `resources/ui5/misc/util/dialog/*.js`).
- **For themed controls (`spatial/*`, `barcode`, `ConfirmAction`), also copy the theme output**: `resources/ui5/misc/util/themes/base/{library.css, library-RTL.css, library-parameters.json}`, plus the matching files under `themes/sap_horizon*` (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`) and `themes/sap_fiori_3*` (`sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`). Without them, the controls render unstyled.
- **For all `spatial` controls (`cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, `stack`) and `barcode`, also copy** `resources/ui5/misc/util/messagebundle*.properties`.
- **For `actions`**, `ActionState` reads `ACTIONS_NOT_AVAILABLE` and `ACTIONS_FAILED` via `Lib.getResourceBundleFor("ui5.misc.util")`. A non-library copy lacks this bundle: point `libText` in `ActionState.ts` at your app's bundle and add those keys there, or users will see the raw key. `ConfirmAction` reads `CONFIRMACTION_*` through `getBundleText` in `ConfirmAction.ts` with English fallbacks (point `getBundleText` at your app's bundle for localization). Because manual integration skips `library.js`, UI5 does not auto-load `themes/<theme>/library.css`: load the compiled `themes/<theme>/library.css` (or `library-RTL.css`) explicitly via `manifest.json` `sap.ui5.resources.css` or `sap/ui/dom/includeStylesheet`, or use Path 3. See [Use it without the library](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md#use-it-without-the-library).
- Skip `library-preload.js`, `library.js`, `manifest.json`, and `.library`. These files are library-scoped and clash with the consuming app. Load the individual module files directly, or build a fresh preload if request count matters.

For `spatial/*`, `scanner`, `barcode`, and `ConfirmAction` controls, call the type registrations from `library.ts` in your app bootstrap or `Component.init`, because manual integration has no library entry point. Call `DataType.registerEnum(...)` for each string enum your copied control uses (including `ui5.misc.util.scanner.DebounceMode` for `ScannerInput`, `ui5.misc.util.barcode.BarcodeEmptyBehavior` and `ui5.misc.util.barcode.BarcodeErrorCode` for `Barcode`, and `ui5.misc.util.actions.ConfirmMode`, `ui5.misc.util.actions.ConfirmActionType`, `ui5.misc.util.actions.ConfirmHoldVariant`, and `ui5.misc.util.actions.ConfirmMethod` for `ConfirmAction`). Also copy the `DataType.createType` blocks for `ui5.misc.util.spatial.CSSGridTrack` (base `DataType.getType("string")`, for `cellgrid` and `basiccellgrid`), `ui5.misc.util.spatial.cellgrid.Rotation` (base `DataType.getType("int")`, for `cellgrid`), `ui5.misc.util.spatial.stack.StackShape` and `ui5.misc.util.spatial.stack.StackCarrier` (base `DataType.getType("string")`, for `stack`), `ui5.misc.util.barcode.BarcodeSymbology` and `ui5.misc.util.barcode.BarcodeErrorCorrectionLevel` (base `DataType.getType("string")`, for `barcode`), and `ui5.misc.util.barcode.BarcodeRotation` (base `DataType.getType("int")`, for `barcode`). At that point, path 3 is usually less work.

## API Compatibility Reference

When extracting modules for a UI5 version older than an API's **Since** value, replace it with the legacy equivalent:

| API used internally                        | Legacy equivalent                                                                                                                                                                                    | Since |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `Element.getElementById(id)`               | `Core.byId(id)` (deprecated 1.119)                                                                                                                                                                   | 1.119 |
| `Element.closestTo(domRef)`                | `jQuery(domRef).control(0)` or `sap.ui.getCore().byId(...)` walk                                                                                                                                     | 1.106 |
| `Localization.getRTL()`                    | `sap.ui.getCore().getConfiguration().getRTL()` (deprecated 1.119)                                                                                                                                    | 1.120 |
| `ControlBehavior.getAnimationMode()`       | `sap.ui.getCore().getConfiguration().getAnimationMode()` (deprecated 1.120)                                                                                                                          | 1.120 |
| `ControlBehavior.isAccessibilityEnabled()` | `sap.ui.getCore().getConfiguration().getAccessibility()` (deprecated 1.120)                                                                                                                          | 1.120 |
| `sap/ui/core/AnimationMode`                | `Configuration.AnimationMode` from `sap/ui/core/Configuration` (deprecated 1.120)                                                                                                                    | 1.120 |
| Renderer `apiVersion: 4`                   | `apiVersion: 2` (DOM-patching renderer prior to 1.120)                                                                                                                                               | 1.120 |
| `InvisibleMessage.getInstance()`           | Render a custom `aria-live="polite"` region                                                                                                                                                          | 1.78  |
| `Lib.init({ apiVersion: 2 })`              | `Lib.init({ apiVersion: 1 })` (proxy-based namespace, default pre-1.120)                                                                                                                             | 1.120 |
| `Lib.init()`                               | `sap.ui.getCore().initLibrary()` (deprecated 1.119)                                                                                                                                                  | 1.118 |
| `Lib.load({ name })`                       | `sap.ui.getCore().loadLibrary(name, { async: true })` (deprecated 1.119)                                                                                                                             | 1.118 |
| `Lib.getResourceBundleFor(name)`           | `sap.ui.getCore().getLibraryResourceBundle(name)` (deprecated 1.119)                                                                                                                                 | 1.118 |
| `DataType.registerEnum(name, obj)`         | expose the object at its full type name (for example, `ObjectPath.set("ui5.misc.util.spatial.cellgrid.PlacementMode", PlacementMode)`). `DataType.getType` resolves a plain object there as an enum. | 1.120 |
| `sap/ui/core/message/MessageType` module   | `MessageType` from `sap/ui/core/library`                                                                                                                                                             | 1.118 |
| `Element#isFocusable()`                    | `jQuery(control.getFocusDomRef()).is(":sapFocusable")` (requires `sap/ui/dom/jquery/Selectors`). Does not detect busy, blocked, or covered controls.                                                 | 1.110 |
| `Messaging.addMessages()`                  | `sap.ui.getCore().getMessageManager().addMessages()` (deprecated 1.118)                                                                                                                              | 1.118 |
| `Messaging.removeMessages()`               | `sap.ui.getCore().getMessageManager().removeMessages()`                                                                                                                                              | 1.118 |
| `Messaging.getMessageModel()`              | `sap.ui.getCore().getMessageManager().getMessageModel()`                                                                                                                                             | 1.118 |
| `Messaging.registerMessageProcessor()`     | `sap.ui.getCore().getMessageManager().registerMessageProcessor()`                                                                                                                                    | 1.118 |
| `Log.getLogger()`                          | `jQuery.sap.log.getLogger()` (deprecated 1.58)                                                                                                                                                       | 1.58  |
| `Fragment.load()`                          | `sap.ui.xmlfragment()` (deprecated 1.58)                                                                                                                                                             | 1.58  |
| `Controller.create()`                      | `sap.ui.controller()` (deprecated 1.56)                                                                                                                                                              | 1.56  |
| `ODataContextBinding#invoke`               | `execute` (deprecated since 1.123)                                                                                                                                                                   | 1.123 |
| `ODataModel#requestKeyPredicate`           | hand-built predicate via `ODataUtils.formatLiteral` + `encodeURIComponent`                                                                                                                           | 1.107 |
| `ODataListBinding#requestContexts`         | none                                                                                                                                                                                                 | 1.70  |
| `ODataContextBinding#requestObject`        | `getBoundContext().requestObject()`                                                                                                                                                                  | 1.69  |
| `Context#getGroupId`                       | none (read the binding's `$$groupId`, else `model.getGroupId()`)                                                                                                                                     | 1.81  |
| `ODataMetaModel#getMetaPath`               | none (strip key predicates from the path by hand)                                                                                                                                                    | 1.81  |
| V2 `ODataModel#metadataLoaded(true)`       | `metadataLoaded()` plus `attachMetadataFailed` (no reject on failure)                                                                                                                                | 1.79  |
| `ODataMetaModel#requestData`               | none                                                                                                                                                                                                 | 1.59  |

`ODataContextBinding#invoke` is the only API that keeps `ODataV4ModelHelper` off releases below 1.123. `requestObject`, `requestList`, and `submitBatch` run there unchanged, while `invoke` rejects until you switch the call to `execute`. `ODataV2ModelPromisifier` runs unchanged on 1.118.

## Internal API Dependencies

The `spatial` controls read and set the tap mark on `jQuery.Event` (`isMarked()` and `setMarked()`). `sap/ui/events/jquery/EventExtension.js` declares this as a private extension, and `@openui5/types` omits it. `sap.m` controls such as `ListItemBase` use this convention to tell an enclosing container that a nested control handled the tap. Without it, a grid inside an interactive container (or a control inside a grid cell) fires a second press. No public equivalent exists.

`focus/FocusHandler` and `scanner/ScannerInput` read the private `sap.ui.core.Control` fields `_sBusySection` and `_sBlockSection` (falling back to `getDomRef()` when absent). This mirrors `Control.js` busy and blocked DOM section scoping (such as `sap.m.Page` `contentOnlyBusy` and `sap.m.ListBase` loading).

`actions/ConfirmAction` sets `_sapui_handledByControl = true` on consumed `Escape` `KeyboardEvent` instances so an enclosing `sap.m.Dialog` or `sap.ui.core.Popup` does not close when `Escape` disarms the control.

All remaining modules use only the public surface.
