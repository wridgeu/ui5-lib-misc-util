---
name: ui5-lib-misc-util
description: >-
    Consume, configure, explain, or extract utility modules and spatial
    visualization controls (`spatial/*`) from the `ui5-lib-misc-util`
    (`ui5.misc.util`) OpenUI5/SAPUI5 library. Use when installing the library,
    choosing between npm consumption and standalone module extraction, handling
    OpenUI5 1.127+ vs 1.120-1.126 compatibility, selecting a module or spatial
    grid/stack control, or wiring `ui5.misc.util` contracts in freestyle UI5 apps.
license: MIT
---

# ui5-lib-misc-util (`ui5.misc.util`)

Reusable utility modules and `spatial/*` visualization controls for OpenUI5 1.127+ freestyle applications (mostly EWM / warehousing workflows).

> **Sources of truth (never guess signatures):** Read the live index at
> [`llms.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms.txt) or the
> single-file bundle
> [`llms-full.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms-full.txt).
> Inside a checkout of this repository, read [`docs/README.md`](../../docs/README.md)
> and the per-module/control guides under `docs/`.

---

## 1. Decide: npm dependency vs. standalone extraction

### Consume as an npm dependency (default)

Choose `npm install ui5-lib-misc-util` when the app uses OpenUI5/SAPUI5 1.127+ (or 1.120–1.126 with CSS variable fallbacks), Node.js >= 24, and wants multiple utilities or controls with upgrades.

1. Declare `"ui5.misc.util": {}` under `sap.ui5.dependencies.libs` in `webapp/manifest.json`.
2. **UI5 Tooling mode (default):** UI5 CLI 4 reads `.ui5/build-manifest.json` at the installed package root. JavaScript apps need no transpiler. Add `builder.settings.includeDependency: [ui5.misc.util]` in `ui5.yaml` when bundling into app `dist/`.
3. **TypeScript `tsconfig.json`:** Add `"ui5-lib-misc-util"` to `compilerOptions.types` alongside the UI5 distribution globals:
    - OpenUI5: `["@openui5/types", "jquery", "qunit", "ui5-lib-misc-util"]`
    - SAPUI5: `["@sapui5/types", "jquery", "qunit", "three", "ui5-lib-misc-util"]`
    - Use modern `moduleResolution` (`bundler`, `node16`, or `nodenext`) for Go to Definition into shipped `src/` via declaration maps.
4. See [`docs/getting-started/installation.md`](../../docs/getting-started/installation.md) for local source checkouts (`transpileDependencies: true`), static middleware escape hatches, and keeping production deployments small.

### Extract an individual module

Choose extraction when the app only wants one utility, targets UI5 < 1.120, or needs a custom namespace / CSS prefix. Follow [`docs/getting-started/extraction-guide.md`](../../docs/getting-started/extraction-guide.md):

| What you are extracting                                                                                                                                                         | Recommended path                                                                   | Key extra files / steps                                                                                                                                                                                                                                                                                                                                     |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Headless utilities (`dialog`, `feedback`, `messageBoxSequencer`, `messaging`, `event`, `odata`, `websocket`, `ActionState`, `StateMachine`, `BarcodeGenerator`/`BwipJsEncoder`) | Path 1 (`type: module` in `ui5.yaml`) or Path 2 (TS source copy + `resourceRoots`) | `focus` also needs `event/addEventDelegateOnce.ts`. `odata`/`websocket` need `@standard-schema/spec` (types-only). `ActionState` needs `ACTIONS_NOT_AVAILABLE` & `ACTIONS_FAILED` mapped to your app bundle.                                                                                                                                                |
| UI5 controls (`spatial/*`, `ScannerInput`, `Barcode`, `ConfirmAction`)                                                                                                          | Path 3 (UI5 library extraction)                                                    | Copy control + renderer + LESS themes (`themes/base/` + `sap_horizon*` / `sap_fiori_3*` entry points) + `messagebundle.properties` keys, author a slimmed `library.ts` with `DataType.registerEnum` / `DataType.createType`, regenerate `.gen.d.ts` via `@ui5/ts-interface-generator`, and rename CSS class/custom-property prefixes and dotted namespaces. |

---

## 2. Check UI5 version compatibility

- **OpenUI5 / SAPUI5 1.127+ (baseline):** Horizon and Quartz themes ship `var(--sap*)` natively on `:root`. No extra bootstrap flags needed.
- **OpenUI5 1.120–1.126:** Supported with CSS custom-property fallback setup — see [`docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126`](../../docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126).
- **Below 1.123 (`ODataV4ModelHelper`):** `ODataContextBinding#invoke` requires 1.123+; replace with `execute` when extracting for older releases.
- **Below 1.120:** Replace `Lib.init({ apiVersion: 2 })`, `DataType.registerEnum`, `Renderer` `apiVersion: 4`, `Localization.getRTL()`, and `ControlBehavior.*` using [`docs/getting-started/extraction-guide.md#api-compatibility-reference`](../../docs/getting-started/extraction-guide.md#api-compatibility-reference).

---

## 3. Select the right module or control

### Utility modules

| Need                                                            | Module                | Primary exports                                                     | Guide                                                                                  |
| :-------------------------------------------------------------- | :-------------------- | :------------------------------------------------------------------ | :------------------------------------------------------------------------------------- |
| Fragment-loaded `Dialog` / `Popover` lifecycle & caching        | `dialog`              | `DialogManager`, `AbstractDialogController`                         | [`docs/modules/dialog.md`](../../docs/modules/dialog.md)                               |
| Toast / Box / Popover facade + OData V2/V4 `MessageProcessor`   | `messaging`           | `MessageHandler`                                                    | [`docs/modules/messaging.md`](../../docs/modules/messaging.md)                         |
| FIFO queue for `sap.m.MessageBox` (one visible at a time)       | `messageBoxSequencer` | `MessageBoxSequencer`                                               | [`docs/modules/message-box-sequencer.md`](../../docs/modules/message-box-sequencer.md) |
| Reconnecting WebSocket + PCP headers + action dispatch          | `websocket`           | `WebSocketService`, `WebSocketActionRouter`                         | [`docs/modules/websocket.md`](../../docs/modules/websocket.md)                         |
| Promise OData V2 wrapper, V4 one-shot helper, error parser      | `odata`               | `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, `ODataErrorParser` | [`docs/modules/odata.md`](../../docs/modules/odata.md)                                 |
| Cancellable one-shot UI5 rendering / browser / key delegates    | `event`               | `addEventDelegateOnce`                                              | [`docs/modules/event.md`](../../docs/modules/event.md)                                 |
| Controller-scoped focus queueing, post-render deferral, delay   | `focus`               | `FocusHandler`                                                      | [`docs/modules/focus.md`](../../docs/modules/focus.md)                                 |
| Derived action state, state machine, slide/hold confirm control | `actions`             | `ActionState`, `StateMachine`, `ConfirmAction`                      | [`docs/modules/actions.md`](../../docs/modules/actions.md)                             |
| Barcode-scanner HID input (`Enter` -> `submit`) + parsers       | `scanner`             | `ScannerInput`, parser utilities                                    | [`docs/modules/scanner.md`](../../docs/modules/scanner.md)                             |
| Headless barcode rendering (SVG/PNG/Canvas/Blob) + UI5 control  | `barcode`             | `BarcodeGenerator`, `BwipJsEncoder`, `Barcode`                      | [`docs/modules/barcode.md`](../../docs/modules/barcode.md)                             |
| Zero-dependency Web Audio warehouse earcons & `AudioBuffer`     | `feedback`            | `AudioFeedback`                                                     | [`docs/modules/feedback.md`](../../docs/modules/feedback.md)                           |

### Spatial controls (`spatial/*`)

Choose by **layout model and interaction**, not by warehouse noun ("tote", "tray", "HU" vary by site). See [`docs/controls/README.md`](../../docs/controls/README.md).

| Scenario                                                                                                                         | Control                                                                               | Anchor & interaction                                                               | Guide                                                                        |
| :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| User rearranges items on a tray/shelf with rotation (0/90/180/270), `NearestFit`, swap-displacement, HU-in-HU nesting, or resize | `CellGrid` (`CellGridItem`)                                                           | `column`/`row` + spans; DnD + touch move                                           | [`docs/controls/cellgrid.md`](../../docs/controls/cellgrid.md)               |
| Same rearrangeable CSS grid without rotation, nesting, resize, or `NearestFit`                                                   | `BasicCellGrid` (`BasicCellGridItem`)                                                 | `column`/`row` + spans; DnD                                                        | [`docs/controls/basiccellgrid.md`](../../docs/controls/basiccellgrid.md)     |
| Fixed divided container (pick-to-tote, put-wall cubbies); users do not rearrange compartments                                    | `CompartmentGrid` (`CompartmentGridItem`)                                             | `logPos` + spans + `startCorner`; click/programmatic highlight                     | [`docs/controls/compartmentgrid.md`](../../docs/controls/compartmentgrid.md) |
| Backend emits grid topology; absent cells redistribute track space via `GridEngine`                                              | `DynamicGrid` (`DynamicGridItem`)                                                     | `gridX`/`gridY` + spans + presence; read-only click                                | [`docs/controls/dynamicgrid.md`](../../docs/controls/dynamicgrid.md)         |
| 3D physical `(x, y, z)` palletization / load carrier with synced 2D side & layer slices                                          | `StackIsoView`, `StackElevationView`, `StackLayerView` (`StackItem`, `StackViewBase`) | Metric `(x, y, z)` coordinates; synced `selectedKey`, `activeLayer`, `orientation` | [`docs/controls/stackvis.md`](../../docs/controls/stackvis.md)               |

---

## 4. Non-obvious contracts & gotchas to enforce

1. **Ownership boundary:** Controls own spatial projection, interaction, and visual state. The consuming app/backend owns domain rules (EWM/TM entities, placement solvers, movement blocks, persistence) and i18n (`MessageHandler` accepts pre-resolved strings only).
2. **`spatial/*` shared contracts ([`docs/controls/contracts.md`](../../docs/controls/contracts.md)):**
    - Do not ignore `rotation` on `CellGrid` — it remaps logical coordinates to physical cells.
    - `Rotation` (`0|90|180|270`), `CSSGridTrack`, `StackShape`, and `StackCarrier` are registered via `DataType.createType`, not `registerEnum`.
    - `DropAction` values are PascalCase (`"Move"`, `"Swap"`, `"Nest"`, `"Unnest"`, `"Blocked"`).
    - `spatial/*` controls share 10 family-level files under `spatial/`; never extract a single control without checking its shared-file list in `extraction-guide.md`.
3. **OData V4 (`ODataV4ModelHelper`):** `requestList` is strictly one-shot and rejects live binding options (such as keep-alive contexts or deferred reads); use persistent `ODataListBinding` instances for those workflows.
4. **Validation (`parse` option):** `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, and `WebSocketActionRouter` accept any [Standard Schema](https://standardschema.dev/) validator (Zod, Valibot, ArkType) via `parse`. Import `StandardSchemaV1` from `@standard-schema/spec`, not from this library.
5. **Barcode (`bwip-js`):** `bwip-js` is an optional peer dependency; install it in the consumer app when using `BwipJsEncoder`, or pass a custom `BarcodeEncoder`.
6. **Cleanup:** Always call `.destroy()` in `Component.exit()` / `Controller.onExit()` on lifecycle-owning helpers (`DialogManager`, `MessageHandler`, `FocusHandler`, `WebSocketService`, `AudioFeedback`).
