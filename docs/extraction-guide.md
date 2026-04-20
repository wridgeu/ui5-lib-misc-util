# Extraction Guide

> Part of the [ui5-lib-misc-util](../README.md) monorepo. See also the [library README](../packages/lib/README.md) for the full module API.

This guide covers how to lift one or more modules out of `ui5-lib-misc-util` for standalone use, and the API compatibility notes that apply when targeting OpenUI5 versions older than the library's 1.127 baseline.

## Table of Contents

- [Extraction paths](#extraction-paths)
    - [1. Native ES module](#1-native-es-module)
    - [2. TypeScript consumption](#2-typescript-consumption)
    - [3. UI5 library extraction](#3-ui5-library-extraction)
    - [4. Manual integration](#4-manual-integration)
- [API Compatibility Reference](#api-compatibility-reference)
- [Internal API Dependencies](#internal-api-dependencies)

## Extraction paths

Each non-`gridvis` module (`dialog`, `messaging`, `messageBoxSequencer`, `websocket`, `odata`, `focus`) is fully self-contained. Its source tree has zero imports of other modules in this library, so extracting it means copying one directory.

The `gridvis/*` sub-modules are a **family**, not independent units. They share a common design language (`gridvis/Design.ts` is imported by both `advancedtablar` and `tablar`), and every gridvis control registers its enum types through the shared `src/library.ts` via `DataType.registerEnum` (`StartCorner`, `FillOrder`, `Rotation`, `PlacementMode`, `SwapMode`, `FillDirection`, `FillScope`, `Design`). Extracting a single gridvis control therefore requires copying `Design.ts` alongside it and re-registering the enums it uses in the new target. The work is mechanical; the exact steps are listed below.

Four extraction paths are available.

### 1. Native ES module

UI5 supports `type: module` in `ui5.yaml` for shipping plain ECMAScript modules under a namespace. Copy the module's `.ts` files, compile to `.js`, and configure:

```yaml
specVersion: "4.0"
metadata:
    name: my.util.dialog
type: module
```

See [UI5 Tooling Configuration](https://sap.github.io/ui5-tooling/v4/pages/Configuration/) for the full set of project types (`application`, `library`, `theme-library`, `module`).

> **Scope limit.** `type: module` projects have no `library-preload`, no `library.ts` entry point, and therefore no opportunity to call `Lib.init()` or `DataType.registerEnum()` at framework startup. This path fits the **non-UI5 utilities**: `odata`, `focus`, `messageBoxSequencer`, `websocket`, `messaging`. It does **not** fit any `gridvis/*` control: extracted `AdvancedTablar`, `Tablar`, `Tote`, or `DynamicGrid` must go through path 3 (UI5 library) so their enum types can be registered.

### 2. TypeScript consumption

Import the module's TypeScript source files directly into a consumer project. Two pieces of configuration are both required: one for the TS compiler, one for UI5's runtime module loader.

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

3. **Transpilation.** Add `ui5-tooling-transpile-middleware` (dev server) and `ui5-tooling-transpile-task` (build) to the consumer's `ui5.yaml`, with `transpileDependencies: true` if the source sits in `node_modules`. See [Mode 2 of the library README](../packages/lib/README.md#2-source-package--ui5-tooling-transpilation) for a copy-pasteable snippet.

### 3. UI5 library extraction

Create a new UI5 library with its own namespace, `library.ts`, `ui5.yaml`, and `manifest.json`. This is the recommended path for `gridvis/*` controls. Checklist:

1. **Set the new namespace consistently.** `metadata.name` in `ui5.yaml` and `sap.app.id` in `manifest.json` must match, and both must reflect the runtime namespace that `data-sap-ui-resource-roots` will map to (e.g. `my.gridvis`).
2. **Copy the module's `src/` subtree**, including its `themes/base/` and `themes/sap_horizon/` LESS sources. For `gridvis/advancedtablar` or `gridvis/tablar`, also copy `gridvis/Design.ts` and its enum registration.
3. **Author a slimmed `library.ts`** that calls `Lib.init({ apiVersion: 2, name: "my.gridvis", dependencies: [...], types: [...], controls: [...], elements: [...] })`, listing only what the new library ships. Copy the matching `DataType.registerEnum` calls and the `thisLib.<Enum> = ...` assignments (required for XML `core:require` access to the enum values). See [`packages/lib/src/library.ts`](../packages/lib/src/library.ts) for the pattern. Note the `apiVersion: 2` floor of OpenUI5 1.120. For older runtimes, omit the field or set `apiVersion: 1`.
4. **Regenerate the `.gen.d.ts` interface files.** They hardcode `ui5/misc/util/...` imports; hand-editing is wrong. Install `@ui5/ts-interface-generator` in the extracted lib and run the generator from the lib root. Do the same whenever a control's metadata changes.
5. **Rename the CSS class prefix** in the LESS files (`ui5MiscUtilAdvancedTablar*` to the consumer-chosen prefix). This is a consumer-facing rename: the `state` styling contract documented in the library README bakes the prefix into downstream app CSS, so pick a prefix the new library intends to keep.
6. **Rename CSS custom property namespaces** (`--ui5MiscUtilAdvancedTablar-*`, `--ui5MiscUtilTablar-*`, `--ui5MiscUtilDynamicGrid*`) to the extracted lib's convention. These are public API; downstream overrides target them.
7. **Update TS import paths** in the copied module from `ui5/misc/util/...` to the new namespace. `AdvancedTablarRenderer`, `TablarRenderer`, `AdvancedTablar.ts` and the corresponding siblings reference each other through the library namespace.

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
- **For `gridvis/*` controls also copy the theme output**: `dist/resources/ui5/misc/util/themes/base/{library.css, library-RTL.css, library-parameters.json}` and the same under `themes/sap_horizon/`. Without them the control renders unstyled.
- Skip `library-preload.js`, `library.js`, `manifest.json`, and `.library`. These are library-scoped and will clash with the consuming app. Load the individual module files directly, or build a fresh preload if the request count matters.

For `gridvis/*` controls the app bootstrap (or a `Component.init`) must additionally call `DataType.registerEnum(...)` for each enum the copied control uses; in a manual-integration flow there is no library entry point to do it automatically. At that point, path 3 is usually less work.

## API Compatibility Reference

When extracting modules for use with UI5 versions below 1.127, the following APIs (used internally) require replacement:

| 1.120+ API                      | Pre-1.120 equivalent                                                     | Since |
| ------------------------------- | ------------------------------------------------------------------------ | ----- |
| `Element.getElementById(id)`    | `Core.byId(id)` (deprecated 1.119)                                       | 1.119 |
| `Element.getActiveElement()`    | `document.activeElement` + manual lookup                                 | 1.119 |
| `Element.closestTo(domRef)`     | `jQuery(domRef).control(0)` or `sap.ui.getCore().byId(...)` walk         | 1.106 |
| `Lib.init({ apiVersion: 2 })`   | `Lib.init({ apiVersion: 1 })` (proxy-based namespace, default pre-1.120) | 1.120 |
| `Messaging.addMessages()`       | `sap.ui.getCore().getMessageManager().addMessages()` (deprecated 1.118)  | 1.118 |
| `Messaging.removeMessages()`    | `sap.ui.getCore().getMessageManager().removeMessages()`                  | 1.118 |
| `Messaging.removeAllMessages()` | `sap.ui.getCore().getMessageManager().removeAllMessages()`               | 1.118 |
| `Messaging.getMessageModel()`   | `sap.ui.getCore().getMessageManager().getMessageModel()`                 | 1.118 |
| `Lib.init()`                    | `sap.ui.getCore().initLibrary()` (deprecated 1.118)                      | 1.118 |
| `Log.getLogger()`               | `jQuery.sap.log.getLogger()` (deprecated 1.58)                           | 1.58  |
| `Fragment.load()`               | `sap.ui.xmlfragment()` (deprecated 1.58)                                 | 1.58  |
| `Controller.create()`           | `sap.ui.controller()` (deprecated 1.56)                                  | 1.56  |

## Internal API Dependencies

The messaging module uses `BindingParser.simpleParser()` from `sap/ui/base/BindingParser` for i18n binding syntax parsing. This is not a public API.

If the `messaging` module is extracted and the internal-API dependency must be avoided, two fallback options exist:

- **Regex-based extraction.** `{model>key}` and `{key}` tokens follow a narrow syntax; a small regex (roughly `/^\{(?:(\w+)>)?([^}]+)\}$/`) covers the shapes the module actually emits. This drops the internal-API reference at the cost of rejecting expression-binding syntax (`{= ... }`) and composite bindings.
- **Inline the minimal binding parse.** `BindingParser.simpleParser` is ~30 lines of pure string logic. If the internal-API risk matters more than binary footprint, copy the parts the module uses into the extracted package.

The risk with the internal API is narrow: `BindingParser` has been stable across all versions the library supports, but it is not covered by the compatibility contract and could be renamed or restructured without a deprecation cycle.
