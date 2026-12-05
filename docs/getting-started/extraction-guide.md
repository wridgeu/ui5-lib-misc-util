> [Docs](../README.md) › Getting Started › Extraction Guide

# Extraction Guide

> Part of the [ui5-lib-misc-util](../../README.md) monorepo. See also the [Documentation Hub](../README.md) for module APIs and recipes.

This guide covers how to lift one or more modules out of `ui5-lib-misc-util` for standalone use, and the API compatibility notes that apply when targeting OpenUI5 versions older than the library's 1.127 baseline.

## Extraction paths

Each non-`spatial` module has **zero imports of other modules** in this library, so extracting it means copying one directory:

| Module                                                           | Ships                                                               | Extra Files / Dependencies                                                                                                                             |
| :--------------------------------------------------------------- | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `actions`, `dialog`, `focus`, `messageBoxSequencer`, `messaging` | Helper / orchestration classes                                      | None                                                                                                                                                   |
| `odata`                                                          | `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, `ODataErrorParser` | Both helpers import `odata/Parse.ts` + `@standard-schema/spec` (types-only). `ODataErrorParser.ts` is fully standalone (`sap/ui/util/XMLHelper` only). |
| `websocket`                                                      | `WebSocketService`, `WebSocketActionRouter`                         | `@standard-schema/spec` (types-only)                                                                                                                   |
| `scanner`                                                        | `ScannerInput` control + parsers                                    | Control renderer (`ScannerInputRenderer`)                                                                                                              |
| `barcode`                                                        | `BarcodeGenerator`, `BwipJsEncoder`, `Barcode` control              | `Barcode.less`, `BARCODE_*` i18n keys, optional `bwip-js` peer dependency                                                                              |

The `spatial/*` sub-modules are a **family**, not independent units. Ten files at the family level are shared:

- `spatial/Accent.ts` (referenced by `cellgrid` and `basiccellgrid`).
- `spatial/CSSGridTrack.ts` (referenced by `cellgrid` and `basiccellgrid`; the CSS Grid track-list property type).
- `spatial/GridDomUtils.ts` (referenced by `cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, and `stack`; internal DOM helpers).
- `spatial/GridShellRender.ts` (referenced by `cellgrid`, `basiccellgrid`, and `compartmentgrid`; shared outer-wrapper, header, and shell landmark rendering).
- `spatial/CornerShape.ts` (referenced by `cellgrid`, `basiccellgrid`, `compartmentgrid`, and `stack`).
- `spatial/DropAction.ts` (referenced by `cellgrid` and `basiccellgrid`).
- `spatial/A11yHints.ts` (referenced by `cellgrid` and `basiccellgrid`; screen-reader hints for locked and pinned items).
- `spatial/SpatialNavigation.ts` (referenced by `compartmentgrid` and `dynamicgrid`; shared 2D directional focus-picking algorithm).
- `spatial/StateText.ts` (referenced by `cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, and `stack`; localized screen-reader text for the four built-in `state` values).
- `spatial/TextAlign.ts` (referenced by `cellgrid`, `basiccellgrid`, `compartmentgrid`, and `stack`; maps `headerTextAlign` to CSS `text-align`).

Every `spatial` control registers its types through the shared `src/library.ts`. Ten string enums register via `DataType.registerEnum` (`StartCorner`, `PlacementMode`, `SwapMode`, `FillDirection`, `FillScope`, `Accent`, `CornerShape`, `DropAction`, `StackOrientation`, `StackLabelMode`). `Rotation` is a numeric int subtype registered via `DataType.createType` (valid values 0, 90, 180, 270), and `StackShape` and `StackCarrier` are string subtypes registered via `DataType.createType`; none of these go through `registerEnum`.

Extracting a single `spatial` control therefore requires copying the shared file(s) it uses alongside it and re-registering its types in the new target. The work is mechanical; the exact steps are listed below.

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

See [UI5 Tooling Configuration](https://sap.github.io/ui5-tooling/v4/pages/Configuration/) for the full set of project types (`application`, `library`, `theme-library`, `module`).

> [!IMPORTANT]
> `type: module` projects have no `library-preload`, no `library.ts` entry point, and therefore no opportunity to call `Lib.init()` or `DataType.registerEnum()` at framework startup. This path fits the **non-control utilities**: `dialog`, `odata`, `focus`, `actions`, `messageBoxSequencer`, `websocket`, `messaging`. Note that `actions` reads two fallback strings (`ACTIONS_NOT_AVAILABLE`, `ACTIONS_FAILED`) via `Lib.getResourceBundleFor("ui5.misc.util")`, so in paths 1, 2, or 4 point `libText` in `ActionState.ts` at your app's bundle (see [Use it without the library](../patterns/derived-action-state.md#use-it-without-the-library)). It does **not** fit modules that ship UI5 controls: extracted `CellGrid`, `BasicCellGrid`, `CompartmentGrid`, `DynamicGrid`, `StackIsoView`/`StackElevationView`/`StackLayerView`, `ScannerInput`, or `Barcode` must go through path 3 (UI5 library) so their metadata, enum types, and (for `spatial` and `barcode`) themed CSS can register correctly. (The headless `BarcodeGenerator` and `BwipJsEncoder` classes can use path 1 without the `Barcode` control.)

### 2. TypeScript consumption

Import the module's TypeScript source files directly into a consumer project. Three pieces of configuration are required: TS type resolution, UI5 runtime resolution, and transpilation.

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

2. **UI5 runtime resolution.** UI5 resolves modules by namespace, not by tsconfig paths, so add a matching `resourceRoots` entry in either the bootstrap or the consumer's `manifest.json`:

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

3. **Transpilation.** Add `ui5-tooling-transpile-middleware` (dev server) and `ui5-tooling-transpile-task` (build) to the consumer's `ui5.yaml`, with `transpileDependencies: true` if the source sits in `node_modules`. See [Mode 2 of Installation](installation.md#2-source-package--ui5-tooling-transpilation) for a copy-pasteable snippet.

### 3. UI5 library extraction

Create a new UI5 library with its own namespace, `library.ts`, `ui5.yaml`, and `manifest.json`. This is the recommended path for any module that ships a UI5 control (`spatial/*`, `scanner`, and `barcode`). Checklist:

1. **Set the new namespace consistently.** `metadata.name` in `ui5.yaml` and `sap.app.id` in `manifest.json` must match, and both must reflect the runtime namespace that `data-sap-ui-resource-roots` will map to (e.g. `my.spatial`).
2. **Copy the module's `src/` subtree**, including its `themes/` LESS sources (base plus any `sap_horizon_{dark,hcb,hcw}` per-control files). For `spatial/*` controls, also copy the family-level shared files they use: `spatial/Accent.ts`, `spatial/CSSGridTrack.ts`, `spatial/DropAction.ts`, and `spatial/A11yHints.ts` (`cellgrid`, `basiccellgrid`), `spatial/GridShellRender.ts` (`cellgrid`, `basiccellgrid`, `compartmentgrid`), `spatial/SpatialNavigation.ts` (`compartmentgrid`, `dynamicgrid`), `spatial/CornerShape.ts` and `spatial/TextAlign.ts` (`cellgrid`, `basiccellgrid`, `compartmentgrid`, `stack`), and `spatial/GridDomUtils.ts` + `spatial/StateText.ts` (all five). For all `spatial` controls, copy the `GRIDVIS_STATE_*` keys that `StateText.ts` reads, plus the matching `CELLGRID_*` / `BASICCELLGRID_*` / `DYNAMICGRID_*` / `STACKVIS_*` keys (and the `ACTIONS_*` keys when `actions` moves along, or `BARCODE_*` keys and `barcode/themes/base/Barcode.less` when `barcode` moves along), from `src/messagebundle.properties` into the new library's root `messagebundle.properties`. Also copy the library-root theme entry points `src/themes/base/`, `src/themes/sap_horizon*/library.source.less`, and (if targeting Quartz) `src/themes/sap_fiori_3*/library.source.less`, keeping only the `@import`s of the copied controls; UI5 loads `themes/<theme>/library.css` from the library root, so without them the controls render unstyled.
3. **Author a slimmed `library.ts`** that calls `Lib.init({ apiVersion: 2, name: "my.spatial", dependencies: ["sap.ui.core", "sap.m"], types: [...], controls: [...], elements: [...] })`, listing only what the new library ships (`sap.ui.layout` is not required). Copy the matching `DataType.registerEnum` calls and the `thisLib.<Enum> = ...` assignments (required for XML `core:require` access to the string-enum values). For `cellgrid` and `basiccellgrid`, copy the `DataType.createType` block that registers `CSSGridTrack` (strict string subtype); for `cellgrid`, also copy the `Rotation` numeric int subtype registration; for `stack`, copy the `StackShape` and `StackCarrier` string subtype registrations. See [`packages/lib/src/library.ts`](../../packages/lib/src/library.ts) for the pattern. Note the `apiVersion: 2` floor of OpenUI5 1.120. For older runtimes, omit the field or set `apiVersion: 1`.
4. **Regenerate the `.gen.d.ts` interface files.** They hardcode `ui5/misc/util/...` imports; hand-editing is wrong. Install `@ui5/ts-interface-generator` in the extracted lib and run the generator from the lib root. Do the same whenever a control's metadata changes.
5. **Rename the CSS class prefix** in the LESS files and in the TS controls and renderers that write those class names (`ui5MiscUtilCellGrid*` to the consumer-chosen prefix). This is a consumer-facing rename: the `state` styling contract documented in the API reference bakes the prefix into downstream app CSS, so pick a prefix the new library intends to keep.
6. **Rename CSS custom property namespaces** (`--ui5MiscUtilCellGrid-*` / `--ui5MiscUtilCellGridCell-*`, `--ui5MiscUtilBasicCellGrid-*` / `--ui5MiscUtilBasicCellGridCell-*`, `--ui5MiscUtilCompartmentGrid-*` / `--ui5MiscUtilCompartmentGridItem-*`, `--ui5MiscUtilDynamicGrid-*` / `--ui5MiscUtilDynamicGridCell-*` / `--ui5MiscUtilDynamicGridPlaceholder-*`, `--ui5MiscUtilStackView-*` / `--ui5MiscUtilStackBase-*` / `--ui5MiscUtilStackMaxHeight-*` / `--ui5MiscUtilStackElevation-*` / `--ui5MiscUtilStackItem-*`) to the extracted lib's convention. These are public API; downstream overrides target them.
7. **Rename the dotted namespace strings** in the copied sources to the new namespace: `@namespace` and `{@link}` JSDoc targets, `metadata.library: "ui5.misc.util"`, metadata `type: "ui5.misc.util.*"` strings, the `Renderer.extend` names in `ScannerInputRenderer.ts` and `Stack*ViewRenderer.ts`, log component names, and `Lib.getResourceBundleFor("ui5.misc.util")`. Imports between the copied files are relative and need no change.

### 4. Manual integration

Copy the module's built resources into the application's `webapp/` folder and expose them via `data-sap-ui-resource-roots`:

```html
<script
	id="sap-ui-bootstrap"
	src="resources/sap-ui-core.js"
	data-sap-ui-resource-roots='{ "my.util.dialog": "./util/dialog/" }'
></script>
```

What to copy:

- All transpiled `.js` files under the module's namespace path (e.g. `dist/resources/ui5/misc/util/dialog/*.js`).
- **For `spatial/*` controls also copy the theme output**: `dist/resources/ui5/misc/util/themes/base/{library.css, library-RTL.css, library-parameters.json}` and the same under `themes/sap_horizon*` (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`) and `themes/sap_fiori_3*` (`sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`). Without them the control renders unstyled.
- **For all `spatial` controls (`cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, `stack`) also copy** `dist/resources/ui5/misc/util/messagebundle*.properties`.
- **For `actions`**, `ActionState` reads two default texts (`ACTIONS_NOT_AVAILABLE`, `ACTIONS_FAILED`) through `Lib.getResourceBundleFor("ui5.misc.util")`, which a non-library copy does not have. Point `libText` in `ActionState.ts` at your app's bundle and add the keys there; otherwise users see the key. See [Use it without the library](../patterns/derived-action-state.md#use-it-without-the-library).
- Skip `library-preload.js`, `library.js`, `manifest.json`, and `.library`. These are library-scoped and will clash with the consuming app. Load the individual module files directly, or build a fresh preload if the request count matters.

For `spatial/*` and `scanner` controls the app bootstrap (or a `Component.init`) must additionally call `DataType.registerEnum(...)` for each string enum the copied control uses (including `ui5.misc.util.scanner.DebounceMode` for `ScannerInput`), the `DataType.createType("ui5.misc.util.spatial.CSSGridTrack", ..., DataType.getType("string"))` block from `library.ts` for `cellgrid` and `basiccellgrid`, the `DataType.createType("ui5.misc.util.spatial.cellgrid.Rotation", ..., DataType.getType("int"))` block from `library.ts` for `cellgrid`, and the `DataType.createType("ui5.misc.util.spatial.stack.StackShape", ..., DataType.getType("string"))` and `DataType.createType("ui5.misc.util.spatial.stack.StackCarrier", ..., DataType.getType("string"))` blocks from `library.ts` for `stack`; in a manual-integration flow there is no library entry point to do it automatically. At that point, path 3 is usually less work.

## API Compatibility Reference

When extracting modules for a UI5 version older than an API's **Since** value, replace it with the legacy equivalent:

| API used internally                      | Legacy equivalent                                                                                                                                                                          | Since |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| `Element.getElementById(id)`             | `Core.byId(id)` (deprecated 1.119)                                                                                                                                                         | 1.119 |
| `Element.closestTo(domRef)`              | `jQuery(domRef).control(0)` or `sap.ui.getCore().byId(...)` walk                                                                                                                           | 1.106 |
| `Localization.getRTL()`                  | `sap.ui.getCore().getConfiguration().getRTL()` (deprecated 1.119)                                                                                                                          | 1.120 |
| `ControlBehavior.getAnimationMode()`     | `sap.ui.getCore().getConfiguration().getAnimationMode()` (deprecated 1.120)                                                                                                                | 1.120 |
| `Lib.init({ apiVersion: 2 })`            | `Lib.init({ apiVersion: 1 })` (proxy-based namespace, default pre-1.120)                                                                                                                   | 1.120 |
| `Lib.init()`                             | `sap.ui.getCore().initLibrary()` (deprecated 1.119)                                                                                                                                        | 1.118 |
| `Lib.load({ name })`                     | `sap.ui.getCore().loadLibrary(name, { async: true })` (deprecated 1.119)                                                                                                                   | 1.118 |
| `Lib.getResourceBundleFor(name)`         | `sap.ui.getCore().getLibraryResourceBundle(name)` (deprecated 1.119)                                                                                                                       | 1.118 |
| `DataType.registerEnum(name, obj)`       | expose the object at its full type name, e.g. `ObjectPath.set("ui5.misc.util.spatial.cellgrid.PlacementMode", PlacementMode)`; `DataType.getType` resolves a plain object there as an enum | 1.120 |
| `sap/ui/core/message/MessageType` module | `MessageType` from `sap/ui/core/library`                                                                                                                                                   | 1.118 |
| `Element#isFocusable()`                  | `jQuery(control.getFocusDomRef()).is(":sapFocusable")` (requires `sap/ui/dom/jquery/Selectors`); does not detect busy, blocked or covered controls                                         | 1.110 |
| `Messaging.addMessages()`                | `sap.ui.getCore().getMessageManager().addMessages()` (deprecated 1.118)                                                                                                                    | 1.118 |
| `Messaging.removeMessages()`             | `sap.ui.getCore().getMessageManager().removeMessages()`                                                                                                                                    | 1.118 |
| `Messaging.getMessageModel()`            | `sap.ui.getCore().getMessageManager().getMessageModel()`                                                                                                                                   | 1.118 |
| `Messaging.registerMessageProcessor()`   | `sap.ui.getCore().getMessageManager().registerMessageProcessor()`                                                                                                                          | 1.118 |
| `Log.getLogger()`                        | `jQuery.sap.log.getLogger()` (deprecated 1.58)                                                                                                                                             | 1.58  |
| `Fragment.load()`                        | `sap.ui.xmlfragment()` (deprecated 1.58)                                                                                                                                                   | 1.58  |
| `Controller.create()`                    | `sap.ui.controller()` (deprecated 1.56)                                                                                                                                                    | 1.56  |
| `ODataContextBinding#invoke`             | `execute` (deprecated since 1.123)                                                                                                                                                         | 1.123 |
| `ODataModel#requestKeyPredicate`         | hand-built predicate via `ODataUtils.formatLiteral` + `encodeURIComponent`                                                                                                                 | 1.107 |
| `ODataListBinding#requestContexts`       | none                                                                                                                                                                                       | 1.70  |
| `ODataContextBinding#requestObject`      | `getBoundContext().requestObject()`                                                                                                                                                        | 1.69  |
| `Context#getGroupId`                     | none (read the binding's `$$groupId`, else `model.getGroupId()`)                                                                                                                           | 1.81  |
| `ODataMetaModel#getMetaPath`             | none (strip key predicates from the path by hand)                                                                                                                                          | 1.81  |
| V2 `ODataModel#metadataLoaded(true)`     | `metadataLoaded()` plus `attachMetadataFailed` (no reject on failure)                                                                                                                      | 1.79  |
| `ODataMetaModel#requestData`             | none                                                                                                                                                                                       | 1.59  |

`ODataContextBinding#invoke` is the only API that keeps `ODataV4ModelHelper` off releases below 1.123: `requestObject`, `requestList` and `submitBatch` run there unchanged, `invoke` rejects until the call is switched to `execute`. `ODataV2ModelPromisifier` runs on 1.118 unchanged.

## Internal API Dependencies

The `spatial` controls read and set the tap mark on `jQuery.Event` (`isMarked()` / `setMarked()`), which `sap/ui/events/jquery/EventExtension.js` declares a private extension and `@openui5/types` omits. It is the convention sap.m controls use to tell an enclosing container that a nested control handled the tap (`ListItemBase` reads it), so the grids keep it: without it, a grid nested in an interactive container, or a control nested in a grid cell, fires a second press. No public equivalent exists.

`focus/FocusHandler` and `scanner/ScannerInput` read the private `sap.ui.core.Control` fields `_sBusySection` and `_sBlockSection` (falling back safely to `getDomRef()` when absent) to mirror `Control.js`'s busy/blocked DOM section scoping (`sap.m.Page` `contentOnlyBusy`, `sap.m.ListBase` loading).

All remaining modules use only the public surface.
