---
name: ui5-lib-misc-util
description: >-
    Consume, configure, explain, or extract utility modules and spatial
    visualization controls (`spatial/*`) from `ui5-lib-misc-util`
    (`ui5.misc.util`) in OpenUI5/SAPUI5 freestyle apps. Use when installing the
    library, choosing between npm consumption and standalone module extraction,
    handling OpenUI5 1.127+ vs 1.120-1.126 compatibility, or working with
    DialogManager, MessageHandler, MessageBoxSequencer, WebSocketService,
    ODataV2ModelPromisifier, ODataV4ModelHelper, FocusHandler, ActionState,
    ConfirmAction, ScannerInput, Barcode, AudioFeedback, CellGrid, BasicCellGrid,
    CompartmentGrid, DynamicGrid, or StackIsoView / StackElevationView /
    StackLayerView.
compatibility: >-
    OpenUI5/SAPUI5 1.127+ (1.120-1.126 with CSS custom-property fallbacks);
    Node.js >= 24 for the npm package; network access to fetch llms.txt or GitHub
    docs when used outside a local repository checkout.
license: MIT
---

# ui5-lib-misc-util (`ui5.misc.util`)

Reusable utility modules and `spatial/*` visualization controls for OpenUI5 1.127+ freestyle applications (mostly EWM / warehousing workflows).

> **Sources of truth (never guess signatures):** Start with the compact index at
> [`llms.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms.txt) and fetch
> individual `.md` guides or API module files from it. Use
> [`llms-full.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms-full.txt)
> only when you need the whole reference in one request. If working inside a
> local checkout of this repository, read the matching files under `docs/`.

---

## 1. Decide: npm dependency vs. standalone extraction

### Consume as an npm dependency (default)

Install `ui5-lib-misc-util` when the app uses OpenUI5/SAPUI5 1.127+ (or 1.120–1.126 with CSS variable fallbacks), Node.js >= 24, and wants multiple utilities or controls with upgrades.

1. Declare `"ui5.misc.util": {}` under `sap.ui5.dependencies.libs` in `webapp/manifest.json`.
2. **UI5 Tooling mode (default):** UI5 CLI 4 reads `.ui5/build-manifest.json` at the installed package root. JavaScript apps need no transpiler. Add `builder.settings.includeDependency: [ui5.misc.util]` in `ui5.yaml` when bundling into app `dist/`.
3. **TypeScript `tsconfig.json`:** Add `"ui5-lib-misc-util"` to `compilerOptions.types` alongside the UI5 distribution globals:
    - OpenUI5: `["@openui5/types", "jquery", "qunit", "ui5-lib-misc-util"]`
    - SAPUI5: `["@sapui5/types", "jquery", "qunit", "three", "ui5-lib-misc-util"]`
    - Use modern `moduleResolution` (`bundler`, `node16`, or `nodenext`) for Go to Definition into shipped `src/` via declaration maps.
4. See [Installation & TypeScript Setup](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/installation.md) for local source checkouts (`transpileDependencies: true`), static middleware escape hatches, and keeping production deployments small.

### Extract an individual module

Extract when the app only needs one utility, targets UI5 < 1.120, or needs a custom namespace or CSS prefix. Follow the [Extraction Guide](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/extraction-guide.md):

| What you are extracting                                                                                                                                                         | Recommended path                                                                   | Key extra files / steps                                                                                                                                                                                                                                                                                                                |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Headless utilities (`dialog`, `feedback`, `messageBoxSequencer`, `messaging`, `event`, `odata`, `websocket`, `ActionState`, `StateMachine`, `BarcodeGenerator`/`BwipJsEncoder`) | Path 1 (`type: module` in `ui5.yaml`) or Path 2 (TS source copy + `resourceRoots`) | `focus` also needs `event/addEventDelegateOnce.ts`. `odata`/`websocket` need `@standard-schema/spec` (types-only). `ActionState` needs `ACTIONS_NOT_AVAILABLE` & `ACTIONS_FAILED` mapped to your app bundle.                                                                                                                           |
| UI5 controls (`spatial/*`, `ScannerInput`, `Barcode`, `ConfirmAction`)                                                                                                          | Path 3 (UI5 library extraction)                                                    | Copy control, renderer, LESS themes (`themes/base/` + `sap_horizon*` / `sap_fiori_3*` entry points), and `messagebundle.properties` keys. Author a slimmed `library.ts` with `DataType.registerEnum` / `DataType.createType`, regenerate `.gen.d.ts` via `@ui5/ts-interface-generator`, and rename CSS prefixes and dotted namespaces. |

---

## 2. Check UI5 version compatibility

- **OpenUI5 / SAPUI5 1.127+ (baseline):** Horizon and Quartz themes ship `var(--sap*)` natively on `:root`. No extra bootstrap flags needed.
- **OpenUI5 1.120–1.126:** Supported with CSS custom-property fallback setup. See [Using the library on OpenUI5 1.120-1.126](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126).
- **Below 1.123 (`ODataV4ModelHelper`):** `ODataContextBinding#invoke` requires 1.123+; replace with `execute` when extracting for older releases.
- **Below 1.120:** Replace `Lib.init({ apiVersion: 2 })`, `DataType.registerEnum`, `Renderer` `apiVersion: 4`, `Localization.getRTL()`, and `ControlBehavior.*` using the [API Compatibility Reference](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/extraction-guide.md#api-compatibility-reference).

---

## 3. Select the right module or control

### Utility modules

| Need                                                            | Module                | Primary exports                                                     | Guide                                                                                                               |
| :-------------------------------------------------------------- | :-------------------- | :------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------ |
| Fragment-loaded `Dialog` / `Popover` lifecycle & caching        | `dialog`              | `DialogManager`, `AbstractDialogController`                         | [Dialog](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/dialog.md)                             |
| Toast / Box / Popover facade + OData V2/V4 `MessageProcessor`   | `messaging`           | `MessageHandler`                                                    | [Messaging](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/messaging.md)                       |
| FIFO queue for `sap.m.MessageBox` (one visible at a time)       | `messageBoxSequencer` | `MessageBoxSequencer`                                               | [MessageBoxSequencer](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/message-box-sequencer.md) |
| Reconnecting WebSocket + PCP headers + action dispatch          | `websocket`           | `WebSocketService`, `WebSocketActionRouter`                         | [WebSocket](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/websocket.md)                       |
| Promise OData V2 wrapper, V4 one-shot helper, error parser      | `odata`               | `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, `ODataErrorParser` | [OData](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/odata.md)                               |
| Cancellable one-shot UI5 rendering / browser / key delegates    | `event`               | `addEventDelegateOnce`                                              | [Event](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/event.md)                               |
| Controller-scoped focus queueing, post-render deferral, delay   | `focus`               | `FocusHandler`                                                      | [Focus](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/focus.md)                               |
| Derived action state, state machine, slide/hold confirm control | `actions`             | `ActionState`, `StateMachine`, `ConfirmAction`                      | [Actions](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/actions.md)                           |
| Barcode-scanner HID input (`Enter` -> `submit`) + parsers       | `scanner`             | `ScannerInput`, parser utilities                                    | [Scanner](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/scanner.md)                           |
| Headless barcode rendering (SVG/PNG/Canvas/Blob) + UI5 control  | `barcode`             | `BarcodeGenerator`, `BwipJsEncoder`, `Barcode`                      | [Barcode](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/barcode.md)                           |
| Zero-dependency Web Audio warehouse earcons & `AudioBuffer`     | `feedback`            | `AudioFeedback`                                                     | [Feedback](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/feedback.md)                         |

### Spatial controls (`spatial/*`)

Choose by **layout model and interaction**, not by warehouse noun ("tote", "tray", "HU" vary by site). See [Spatial Controls](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/README.md).

| Scenario                                                                                                                         | Control                                                                               | Anchor & interaction                                                               | Guide                                                                                                      |
| :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| User rearranges items on a tray/shelf with rotation (0/90/180/270), `NearestFit`, swap-displacement, HU-in-HU nesting, or resize | `CellGrid` (`CellGridItem`)                                                           | `column`/`row` + spans; DnD + touch move                                           | [CellGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/cellgrid.md)               |
| Same rearrangeable CSS grid without rotation, nesting, resize, or `NearestFit`                                                   | `BasicCellGrid` (`BasicCellGridItem`)                                                 | `column`/`row` + spans; DnD                                                        | [BasicCellGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/basiccellgrid.md)     |
| Fixed divided container (pick-to-tote, put-wall cubbies); users do not rearrange compartments                                    | `CompartmentGrid` (`CompartmentGridItem`)                                             | `logPos` + spans + `startCorner`; click/programmatic highlight                     | [CompartmentGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/compartmentgrid.md) |
| Backend emits grid topology; absent cells redistribute track space via `GridEngine`                                              | `DynamicGrid` (`DynamicGridItem`)                                                     | `gridX`/`gridY` + spans + presence; read-only click                                | [DynamicGrid](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/dynamicgrid.md)         |
| 3D physical `(x, y, z)` palletization / load carrier with synced 2D side & layer slices                                          | `StackIsoView`, `StackElevationView`, `StackLayerView` (`StackItem`, `StackViewBase`) | Metric `(x, y, z)` coordinates; synced `selectedKey`, `activeLayer`, `orientation` | [Stack Views](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/stackvis.md)            |

---

## 4. Non-obvious contracts & gotchas to enforce

1. **Ownership boundary:** Controls own spatial projection, interaction, and visual state. The consuming app/backend owns domain rules (EWM/TM entities, placement solvers, movement blocks, persistence) and i18n (`MessageHandler` accepts pre-resolved strings only).
2. **`spatial/*` shared contracts ([Shared Contracts](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md)):**
    - Respect `rotation` on `CellGrid`: it remaps logical coordinates to physical cells.
    - `Rotation` (`0|90|180|270`), `CSSGridTrack`, `StackShape`, and `StackCarrier` register via `DataType.createType`, not `registerEnum`.
    - `DropAction` values are PascalCase (`"Move"`, `"Swap"`, `"Nest"`, `"Unnest"`, `"Blocked"`).
    - `spatial/*` controls share 10 family-level files under `spatial/`; check the shared-file list in the [Extraction Guide](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/extraction-guide.md) before extracting a single control.
3. **OData V4 (`ODataV4ModelHelper`):** `requestList` is strictly one-shot and rejects live binding options (such as keep-alive contexts or deferred reads); use persistent `ODataListBinding` instances for those workflows.
4. **Validation (`parse` option):** `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, and `WebSocketActionRouter` accept any [Standard Schema](https://standardschema.dev/) validator (Zod, Valibot, ArkType) via `parse`. Import `StandardSchemaV1` from `@standard-schema/spec`, not from this library.
5. **Barcode (`bwip-js`):** `bwip-js` is an optional peer dependency. Installing it alone does not make `sap.ui.require(["bwip-js/browser"])` resolve at runtime: configure `ui5-tooling-modules` (middleware + task in `ui5.yaml`) or pass an injected `bwip-js` instance / custom `BarcodeEncoder`. See [Installation](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/installation.md).
6. **Cleanup:** Call `.destroy()` in `Component.exit()` or `Controller.onExit()` on every lifecycle-owning helper (`DialogManager`, `MessageHandler`, `MessageBoxSequencer`, `FocusHandler`, `WebSocketService`, `WebSocketActionRouter`, `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, `ActionState`, `BarcodeGenerator`, and `AudioFeedback`).
