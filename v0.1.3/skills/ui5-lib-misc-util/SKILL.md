---
name: ui5-lib-misc-util
description: >-
    Install, explain, configure, or extract ui5-lib-misc-util (ui5.misc.util)
    in OpenUI5 or SAPUI5 freestyle apps. Use for module selection, version
    compatibility, OData and WebSocket parsing, scanner workflows, or spatial
    controls such as CellGrid, CompartmentGrid, and the stack views.
license: MIT
---

# ui5-lib-misc-util

## Match the consumer's version

Run `npm ls ui5-lib-misc-util` in the app. For an installed release, look up
`https://wridgeu.github.io/ui5-lib-misc-util/vX.Y.Z/llms.txt` with its exact version.
Follow that index to the relevant guide and API page. If the release predates the
index, inspect the installed declarations and the matching Git tag under `docs/`
and `packages/lib/src/`. In a checkout, use the local files for that revision.

For discovery, start with [llms.txt](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/llms.txt)
and use [llms-full.txt](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/llms-full.txt)
for cross-module work. The index may describe a different version from the app.
Verify the version before following the links below. Check default and named imports,
protected members, and inherited settings against the selected API page.

## Install the library

Prefer the npm package for shared upgrades and controls that depend on UI5 metadata and themes.

1. With Node.js 24+ run `npm install ui5-lib-misc-util`. Declare `"ui5.misc.util": {}` under `sap.ui5.dependencies.libs` in `webapp/manifest.json`.
2. UI5 CLI 4 reads the package's `.ui5/build-manifest.json`. JavaScript consumers can use the built modules directly. To bundle the library into `dist/`, set `builder.settings.includeDependency: [ui5.misc.util]` in `ui5.yaml`.
3. For TypeScript, add `"ui5-lib-misc-util"` to `compilerOptions.types` alongside the app's UI5 distribution globals. See [installation and TypeScript setup](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/getting-started/installation.md) for declaration maps, local source builds, and static deployments.

Check the app's UI5 runtime before selecting APIs.

- **1.127+** is the baseline. Horizon and Quartz supply the SAP CSS variables.
- **1.120–1.126** needs `data-sap-ui-xx-css-variables="true"` on the UI5 bootstrap script or literal-color CSS overrides for state classes. See [older theme setup](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126).
- **Below 1.123**, `ODataContextBinding#invoke` is unavailable. Use `execute` when adapting the V4 helper for an older runtime.
- **Below 1.120**, extract only the required modules and check each API against the [compatibility reference](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/getting-started/extraction-guide.md#api-compatibility-reference).

## Extract only what the app needs

Use the [extraction guide](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/getting-started/extraction-guide.md) for the exact dependencies, shared spatial files, and bundle keys.

1. **Native ES module** — compile a headless utility and map its resource path in a `type: module` UI5 project.
2. **TypeScript source** — copy the utility, align TypeScript `paths` with UI5 `resourceRoots`, and transpile the copied sources.
3. **UI5 library** — prefer this for `spatial/*`, `ScannerInput`, `Barcode`, or `ConfirmAction`. Copy the control, renderer, theme entry points, LESS, and message keys. Rename namespaces and CSS prefixes together. Register the retained controls, elements, and types in `library.ts` and regenerate `.gen.d.ts` with `@ui5/ts-interface-generator`.
4. **Manual integration** — copy the built module files and map resource roots. Omit library-wide preloads and descriptors. Register required types before creating controls, load the appropriate theme CSS including RTL variants, and provide the message bundles. See [manual integration](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/getting-started/extraction-guide.md#4-manual-integration).

Include `event/addEventDelegateOnce.ts` with `FocusHandler` and `odata/Parse.ts` with either OData model helper. The OData helpers and WebSocket router use `@standard-schema/spec` for types. `ODataErrorParser` works independently. Outside a library, map `ACTIONS_NOT_AVAILABLE` and `ACTIONS_FAILED` to the app bundle for `ActionState`.

## Choose a utility

- Manage cached dialogs and popovers with [DialogManager](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/dialog.md). Use [MessageHandler](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/messaging.md) for resolved message text and OData message processing, or [MessageBoxSequencer](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/message-box-sequencer.md) to show one box at a time.
- Use [addEventDelegateOnce](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/event.md) for a one-shot delegate and [FocusHandler](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/focus.md) for focus after rendering.
- Derive availability with `ActionState`, check transitions with `StateMachine`, and request deliberate confirmation with `ConfirmAction`. See [actions](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/actions.md).
- Capture HID keyboard input with [ScannerInput](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/scanner.md). For output use [Barcode or BarcodeGenerator](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/barcode.md). `BwipJsEncoder` needs a resolvable `bwip-js/browser` module via `ui5-tooling-modules` middleware and build task, or an injected runtime. Use [AudioFeedback](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/feedback.md) for sound cues.
- For [OData](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/odata.md), use `ODataV2ModelPromisifier` or `ODataV4ModelHelper`. Their `parse` option accepts synchronous and asynchronous functions or Standard Schema validators. V4 `requestList` is one-shot. Keep an `ODataListBinding` for live updates or keep-alive contexts.
- Use [WebSocketService](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/modules/websocket.md) for transport and `WebSocketActionRouter` for dispatch. Pass a **synchronous** parser function or synchronous Standard Schema as the second argument of `registerAction(name, parser, handler)`. A thenable causes a `TypeError`, skips that handler, and is reported to `onError` when configured.

For example, validate a scan before passing it to the app's `processScan` handler.

```ts
const unsubscribe = router.registerAction(
	"SCAN",
	(raw: unknown) => {
		if (typeof raw !== "string") throw new TypeError("Expected a scan string");
		return raw.trim();
	},
	processScan,
);
```

Call `unsubscribe()` when the registration ends. Catch rejections inside async handlers. Destroy owned helpers in `Controller.onExit()` or `Component.exit()`.

## Choose a spatial control

Select by layout and interaction. Keep business rules, placement decisions, and persistence in the app or backend.

- [CellGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/controls/cellgrid.md) uses `column`, `row`, and spans. Choose it for rotation, resizing, nesting, `NearestFit`, or configurable swap displacement. [BasicCellGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/controls/basiccellgrid.md) supports drag-and-drop and swapping without rotation, nesting, resizing, or `NearestFit`.
- [CompartmentGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/controls/compartmentgrid.md) uses `logPos`, spans, and `startCorner` for fixed compartments. [DynamicGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/controls/dynamicgrid.md) uses `gridX`, `gridY`, and presence to redistribute space when cells disappear.
- For metric `(x, y, z)` positions, bind `StackItem` data to [StackIsoView, StackElevationView, or StackLayerView](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/controls/stackvis.md). Synchronize `selectedKey`, `activeLayer`, and `orientation`. `StackViewBase` is abstract. Check its inherited settings and cancelable events.

Read the [shared contracts](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/controls/contracts.md) before implementing drops. `CellGrid` rotation remaps logical coordinates to physical cells. Use numeric degrees (`0`, `90`, `180`, `270`) or `lib.Rotation.Quarter` for 90 degrees with `import lib from "ui5/misc/util/library"`. Use per-enum modules for type imports. XML can use a literal or the registered library namespace. Preserve `DropAction` casing (`Move`, `Swap`, `Nest`, `Unnest`, `Blocked`). When extracting, copy the `DataType.createType` registrations for `Rotation`, `CSSGridTrack`, `StackShape`, and `StackCarrier` as needed.
