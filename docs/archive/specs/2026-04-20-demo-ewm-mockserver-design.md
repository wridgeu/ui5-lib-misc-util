---
status: implemented
date: 2026-04-20
issues: [61, 56, 60]
note: OData V2/V4 mockserver and messaging/promisifier demos shipped. The WebSocket portion of #61 was deferred and tracked separately under #74 (websocket layered redesign).
---

# demo-app: EWM-themed OData V2 / V4 mock services + messaging and promisifier demos

**Scope:** `packages/demo-app/webapp/**` (new mockdata, views, fragments, controller code), `packages/demo-app/ui5.yaml`, `packages/demo-app/package.json`, `packages/demo-app/webapp/manifest.json`, `packages/demo-app/webapp/i18n/i18n.properties`.

## Summary

Add a local OData V2 and OData V4 mock backend to the demo app using `@sap-ux/ui5-middleware-fe-mockserver`, themed after the SAP EWM A2X `WAREHOUSEORDER_0001` service (entity sets `WarehouseOrder` and `WarehouseTask` plus authentic function imports), and wire two new demo views that exercise the library's messaging and OData modules end-to-end against the mock:

1. `MessagingOData` covers `MessageHandler.attachToModel` on both V2 and V4 models, HTTP OData-shape errors, batch validation errors routed to `showMessageView`, Layer C runtime synthesis (200 with embedded error), Layer A custom parser override (V2 only), a custom dispatcher that routes into a `DialogManager`-owned dialog fragment, and `ControlMessageProcessor` client-side validation.
2. `ODataPromisifier` covers `ODataV2ModelPromisifier` (read, create, update, remove, callFunction) on the V2 model. The V4 column is a short explainer with a parity code snippet.

The WebSocket demo proposed in #61 is out of scope here and will be tracked as a follow-up.

## Motivation

The `messaging` and `odata` modules ship in `packages/lib` with QUnit coverage but no runnable demo. Consumers evaluating the library see no visible example of how `attachToModel` routes different categories of server messages, how `ODataV2ModelPromisifier` wraps V2 async paths, how a custom `dispatcher` + `DialogManager` compose, or how Layer A / Layer C message pipelines differ in shape. All of that behaviour needs a live transport, but a real backend would add a network dependency and limit offline use. A mock server solves both: local, deterministic, shaped like real EWM so the wiring looks authentic to anyone who has worked with A2X APIs.

EWM is the natural theme. The library's `gridvis` controls already lean into handling-unit visualization (`Tote`, `AdvancedTablar`, `Tablar`), and the A2X Warehouse Order / Warehouse Task pair is a public documented API with a real parent-child nav, real function imports for status mutation, and real validation semantics (confirm-on-locked rejection) that map cleanly onto the scenarios `MessageHandler.attachToModel` is built to surface.

## Scope decisions

Settled during brainstorming and frozen here:

- **V2 and V4 in one pass.** Both services are mounted; the visual diff between the V2 and V4 wiring in the controllers is itself documentation.
- **Stacked panels per view.** A single view per theme with V2 above V4 in a vertical `VBox`. The original side-by-side layout fought narrow viewports; stacking is simpler and reads top-to-bottom.
- **OData models declared in `manifest.json`.** Both `v2` and `v4` are component-scoped manifest models bound to their respective `dataSources`. Service URLs are not hardcoded in controllers. The dispatcher demo uses one extra controller-instantiated model per version (`v2dispatch`, `v4dispatch`) so each can install its own `attachToModel` `dispatcher` option without competing with the shared subscription.
- **Client-side validation via `sap.ui5.handleValidation: true`.** No manual `Messaging.registerMessageProcessor(new ControlMessageProcessor())` or `Messaging.registerObject(...)` in controllers. The framework wires the `ControlMessageProcessor` itself.
- **EWM-aligned entity model.** `WarehouseOrder` and `WarehouseTask` with authentic field names from the A2X `WAREHOUSEORDER_0001` service. Composite key `(Warehouse, WarehouseOrder)` is preserved even though it makes URLs longer than a synthetic UUID would; the point is that the demo resembles real EWM consumer code.
- **Function imports are real EWM actions.** `LockWarehouseOrder`, `UnlockWarehouseOrder` (2025 FPS01 additions), and `ConfirmWarehouseTaskProduct`. Validation behaviour (reject confirm when parent order is LOCK) matches the real service.
- **Existing `Messaging.view.xml` stays untouched.** It is the sync-API playground for `MessageHandler.show*` and retains standalone value. The new `MessagingOData` view is additive.
- **Custom dispatcher routes to a `DialogManager`-owned fragment.** This is the composition pattern that #60 will later document. Using a `MessagePopover` or in-view list would not exercise `DialogManager`.
- **Mockserver runs under `npm start` only.** `npm test` is untouched. Unit tests in `packages/lib/test/` already cover the library modules in isolation.
- **No WebSocket work in this spec.** Follow-up issue.

## Out of scope

- Fiori Elements styling or annotations. The demo stays freestyle.
- Publishing mock services as library artifacts. Mockdata lives under `packages/demo-app/` only.
- V4-specific tooling or V4 batch semantics beyond what `attachToModel` and a basic read / list exercise. The library's V4 support surface does not warrant a deeper V4 deep-dive in this pass.
- Changing `ODataV2ModelPromisifier` or `MessageHandler` behaviour. Any API needs the demo surfaces are purely additive configuration via existing options.

## Architecture and file layout

### New dev dependency

`packages/demo-app/package.json`: add `@sap-ux/ui5-middleware-fe-mockserver` to `devDependencies`. Pin to the latest 2.x.

### Middleware wiring

`packages/demo-app/ui5.yaml` gains one `sap-fe-mockserver` entry with two `services`:

```yaml
- name: sap-fe-mockserver
  afterMiddleware: compression
  configuration:
      services:
          - urlPath: /sap/opu/odata/sap/API_WAREHOUSEORDER_2
            metadataPath: ./webapp/mockdata/v2/metadata.xml
            mockdataPath: ./webapp/mockdata/v2
            generateMockData: false
          - urlPath: /sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001
            metadataPath: ./webapp/mockdata/v4/metadata.xml
            mockdataPath: ./webapp/mockdata/v4
            generateMockData: false
```

The mockserver entry runs before `ui5-tooling-transpile-middleware` so mock URLs are intercepted before transpile sees them. Existing middleware ordering is otherwise preserved.

### Mockdata tree (new)

```
packages/demo-app/webapp/mockdata/
  package.json                 # { "type": "commonjs" } scope override (still required)
  v2/
    metadata.xml
    WarehouseOrderSet.json
    WarehouseTaskSet.json
    WarehouseOrderSet.ts       # entity-set hooks (404 / Layer C / x-demo-messages)
    WarehouseTaskSet.ts        # entity-set hooks (parent-LOCK rejection)
    EntityContainer.ts         # unbound function imports (Lock / Unlock / Confirm)
  v4/
    metadata.xml
    WarehouseOrder.json
    WarehouseTask.json
    WarehouseOrder.ts          # entity-set hooks + bound Lock / Unlock action
    WarehouseTask.ts           # entity-set hooks + bound Confirm action
```

Seed JSON files and handler `.ts` files are both named after the OData EntitySet (`WarehouseOrderSet` / `WarehouseTaskSet` for V2; `WarehouseOrder` / `WarehouseTask` for V4 since V4 EntitySet names drop the `Set` suffix). fe-mockserver auto-discovers handlers and seed by filename match against `entitySet.name`; there is no `entities[].handler` entry in `ui5.yaml`.

Handlers are TypeScript. fe-mockserver detects `ts-node` via `require.resolve('ts-node')` and registers it with `transpileOnly: true` once at startup; per-entity loaders prefer `.ts` over `.js` when both exist. The dev dependency `ts-node` is on `packages/demo-app`; a dedicated `packages/demo-app/tsconfig-mockserver.json` (referenced from `ui5.yaml` via `tsConfigPath`) emits CJS so the loader's `require()` works. The handler `.ts` files are excluded from `npm run typecheck` because pulling them into the main demo-app `tsconfig` would also pull them into the browser-build scope; ts-node validates them at handler-load time instead.

The `webapp/mockdata/package.json` with `"type": "commonjs"` is still required because `packages/demo-app/package.json` is `type: module`; without the override Node would try to load the ts-node-emitted CJS as ESM and reject it with `ERR_REQUIRE_ESM`.

V2 unbound function imports (FunctionImport without an EntitySet attribute) route through `EntityContainer.ts`, not the entity-set handlers. V4 bound actions arrive on the bound type's entity-set handler with the parent key in the `keys` argument.

Module shape is `MockDataContributor` with optional hooks (`fetchEntries`, `onAfterRead`, `onBeforeUpdateEntry`, `executeAction`, …). Errors are raised via `this.throwError(message, statusCode, messageData, isSAPMessage, headers, isGlobalRequestError)`; cross-entity reads use `this.base.getEntityInterface(entitySetName).fetchEntries(...)` and yield live references into the per-tenant in-memory store. The parent-LOCK lookup in `onBeforeUpdateEntry` walks the live store (not the seed JSON) so a `LockWarehouseOrder` action's effect is observed by subsequent PATCHes.

Seed data is small: 5 `WarehouseOrder` rows, ~12 `WarehouseTask` rows across `PICK`, `PUT`, and `REPL` activity types. Enough to show paging and filtering without being tedious.

### New views, controllers, fragments

Added under `packages/demo-app/webapp/`:

- `view/MessagingOData.view.xml` + `controller/MessagingOData.controller.ts`
- `view/ODataPromisifier.view.xml` + `controller/ODataPromisifier.controller.ts`
- `view/dialogs/DispatchedMessagesDialog.fragment.xml` (opened via `DialogManager`)

`controller/Messaging.controller.ts` and `view/Messaging.view.xml` are not modified.

### Routing and Overview tiles

`manifest.json` gets two new routes + targets (`messagingOData`, `odataPromisifier`), mirroring the existing flat gridvis pattern (`viewLevel: 2`). `Overview.view.xml` gets two `GenericTile` entries, placed next to the existing `Messaging` tile so related demos cluster together.

## Mock service details

### Entity model

Shared between V2 and V4. Field names match the SAP API Business Hub `WAREHOUSEORDER_0001` service where possible.

**WarehouseOrder** (key: `Warehouse`, `WarehouseOrder`)

| Field                         | Type               | Notes                                            |
| ----------------------------- | ------------------ | ------------------------------------------------ |
| Warehouse                     | Edm.String(4)      | Key. Example: `1710`.                            |
| WarehouseOrder                | Edm.String(10)     | Key. Example: `1000001`.                         |
| WarehouseOrderStatus          | Edm.String(4)      | EWM 4-char code: `OPEN`, `STRT`, `CONF`, `LOCK`. |
| WarehouseOrderStatusName      | Edm.String(40)     | Human-readable text form.                        |
| CreationDateTime              | Edm.DateTimeOffset |                                                  |
| ExecutingResource             | Edm.String(18)     | Nullable.                                        |
| TotalWeight                   | Edm.Decimal(13,3)  |                                                  |
| WeightUnit                    | Edm.String(3)      |                                                  |
| Navigation `to_WarehouseTask` | 0..N               | To `WarehouseTask`.                              |

**WarehouseTask** (key: `Warehouse`, `WarehouseTask`)

| Field                          | Type               | Notes                   |
| ------------------------------ | ------------------ | ----------------------- |
| Warehouse                      | Edm.String(4)      | Key.                    |
| WarehouseTask                  | Edm.String(12)     | Key.                    |
| WarehouseOrder                 | Edm.String(10)     | Parent key.             |
| WarehouseOrderItem             | Edm.String(4)      |                         |
| ActivityType                   | Edm.String(4)      | `PICK`, `PUT`, `REPL`.  |
| Product                        | Edm.String(40)     |                         |
| Quantity                       | Edm.Decimal(13,3)  |                         |
| UnitOfMeasure                  | Edm.String(3)      |                         |
| SourceStorageBin               | Edm.String(18)     |                         |
| DestinationStorageBin          | Edm.String(18)     |                         |
| WarehouseTaskStatus            | Edm.String(4)      | `OPEN`, `CONF`, `CANC`. |
| ConfirmationUTCDateTime        | Edm.DateTimeOffset | Nullable.               |
| CreationDateTime               | Edm.DateTimeOffset |                         |
| Navigation `to_WarehouseOrder` | 1                  | To `WarehouseOrder`.    |

### Function imports

**V2** (function imports on the service):

- `LockWarehouseOrder(Warehouse, WarehouseOrder)` returns `WarehouseOrder`. Sets status to `LOCK`.
- `UnlockWarehouseOrder(Warehouse, WarehouseOrder)` returns `WarehouseOrder`. Sets status to `OPEN` or `STRT` depending on prior state.
- `ConfirmWarehouseTaskProduct(Warehouse, WarehouseTask, ActualQuantity, UnitOfMeasure)` returns `WarehouseTask`. Rejects with an SAP-message envelope if the parent order is in `LOCK`.

**V4** (bound actions on entity types):

- `com.sap.gateway.srvd_a2x.api_warehouseorder.v0001.LockWarehouseOrder` on `WarehouseOrder`.
- `com.sap.gateway.srvd_a2x.api_warehouseorder.v0001.UnlockWarehouseOrder` on `WarehouseOrder`.
- `com.sap.gateway.srvd_a2x.api_warehouseorder.v0001.ConfirmWarehouseTaskProduct` on `WarehouseTask`.

### Seed data

`WarehouseOrder` (5 rows):

| Warehouse | WarehouseOrder | Status | Note                                 |
| --------- | -------------- | ------ | ------------------------------------ |
| 1710      | 1000001        | OPEN   | Single PICK task, happy-path target. |
| 1710      | 1000002        | STRT   | Two PICK tasks. Batch update target. |
| 1710      | 1000042        | OPEN   | Layer C synthesis target.            |
| 1710      | 1000007        | OPEN   | Custom-parser target.                |
| 1710      | 1000091        | LOCK   | Confirm-on-lock rejection target.    |

`WarehouseTask` distributed across the orders with a mix of `PICK`, `PUT`, `REPL`. `WarehouseOrder=1000999` is intentionally absent so the 404 scenario has a valid-shape key that resolves to nothing.

### Scenario-to-endpoint map

| Scenario                                 | V2 wiring                                                                                                                                                          | V4 wiring                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| Happy read                               | `GET /WarehouseOrder(Warehouse='1710',WarehouseOrder='1000001')`                                                                                                   | Same path, V4 payload shape.               |
| 404 with OData error envelope            | `GET /WarehouseOrder(Warehouse='1710',WarehouseOrder='1000999')`, handler returns 404 + `error` envelope.                                                          | Same; V4 error envelope shape.             |
| Batch validation errors                  | `MERGE`/`PATCH` on `/WarehouseTask(...)` setting `WarehouseTaskStatus='CONF'` where parent is `LOCK`. Handler returns 400 with multiple `sap-message` items.       | Same; V4 `@SAP__messages` shape.           |
| Layer C synthesis (200 + embedded error) | `GET /WarehouseOrder(Warehouse='1710',WarehouseOrder='1000042')` returns 200 with an extra `_customError: { severity, code, text }` sibling to the normal payload. | Same.                                      |
| Custom parser (Layer A)                  | `GET /WarehouseOrder(Warehouse='1710',WarehouseOrder='1000007')` returns 200 with messages in a non-standard `x-demo-messages` header instead of `sap-message`.    | Not applicable. V4 column shows explainer. |
| Dispatcher to DialogManager              | Any scenario above that yields errors, when the dispatcher-enabled model is used.                                                                                  | Same.                                      |
| ControlMessageProcessor                  | Client-side only. Input bound to a property constrained by `sap.ui.model.type.Integer` with bounds.                                                                | Same.                                      |
| Promisifier read                         | `GET /WarehouseOrder(Warehouse='1710',WarehouseOrder='1000001')` via `ODataV2ModelPromisifier`.                                                                    | V4 explainer column.                       |
| Promisifier create / update / remove     | Mutations against `WarehouseOrder`.                                                                                                                                | V4 explainer column.                       |
| Promisifier callFunction                 | `LockWarehouseOrder` / `UnlockWarehouseOrder` / `ConfirmWarehouseTaskProduct`.                                                                                     | V4 explainer column.                       |

### WarehouseOrderStatus transitions

The handlers maintain a simple state model so interactive mutations feel real:

- `OPEN` to `STRT` when a child task is created.
- `STRT` to `CONF` when all child tasks reach `CONF`.
- Any non-LOCK state to `LOCK` via `LockWarehouseOrder`.
- `LOCK` to the prior state via `UnlockWarehouseOrder`.
- `ConfirmWarehouseTaskProduct` on a task whose parent is `LOCK` is rejected; no state changes.

## View specifications

### `MessagingOData.view.xml`

Vertical `VBox` with two full-width `Panel`s stacked top-to-bottom: V2 first, then V4. Each panel contains:

1. Header with the service name and version.
2. Bound `Table` with columns `WarehouseOrder`, `WarehouseOrderStatus`, `CreationDateTime`. Bound to the respective model's `/WarehouseOrderSet` (V2) or `/WarehouseOrder` (V4).
3. Scenario buttons grouped under nested sub-panels (`messagingOData.sectionReads` and `messagingOData.sectionMutations`) so the row of seven buttons stays readable.
4. `MessagePopover` bound to `message>/` (the global MessageModel registered as `message` on the Component), with a toggle `Button` next to the scenario rows.

A single client-side validation panel under the V2 panel hosts the constrained `Input` (Integer 1-99). One panel suffices because `sap.ui5.handleValidation: true` is component-scoped.

The V4 panel's `Custom parser (Layer A)` button is a disabled stub with an explainer; V4 exposes no consumer-injected parser. The `Dispatcher → DialogManager` button is wired against a second V4 model instance, mirroring the V2 dispatcher.

#### Message UX choices

Locked in during implementation; captured here so the design intent survives beyond the code comments:

- **MessagePopover items are not individually deletable.** The popover is a read-only trace of the last scenario's output. Re-pressing a scenario button regenerates those entries, so per-item dismiss would only hide state that is about to be replaced.
- **Reset is one button, not per-item.** A single `Clear messages` button in each panel calls `Messaging.removeAllMessages()`. It sits next to the `Messages` toggle so the pair reads as a small message toolbar, separate from the scenario grid.
- **Scenario-synthesized messages are `persistent: false`.** Both `DemoMessageParser` and the Layer C handlers push non-persistent Messages. The V2 ODataModel flushes non-persistent entries on the next request against the same processor, so repeated button presses do not accumulate duplicates in the popover without requiring manual cleanup.
- **Each button owns its explainer.** Scenario buttons and their explainer `Text` are co-located inside a narrow VBox column (via a wrapping HBox of fixed-width columns). This beats the earlier wall-of-text layout where all explainers were stacked below the button row and the reader had to mentally re-associate each button with its description.

### `MessagingOData.controller.ts`

Structure:

- `onInit` reads `v2` and `v4` from the Component (manifest-declared) and constructs two extra controller-instantiated models (`v2Dispatch`, `v4Dispatch`) for the dispatcher demo. The shared `v2`/`v4` `attachToModel` subscriptions are owned by `Component.init`; the controller adds the `v2Dispatch` and `v4Dispatch` subscriptions with their `dispatcher` options.
- Press handlers named `onV2HappyRead`, `onV2NotFound`, `onV2BatchErrors`, `onV2LayerC`, `onV2CustomParser`, `onV2Dispatcher`, and V4 counterparts.
- A `DemoMessageParser` subclass installed on the shared `v2` model via `setMessageParser` after `attachToModel`. The subclass forwards to the parent `parse(oResponse, oRequest, mGetEntities, mChangeEntities, bMessageScopeSupported)` and additionally lifts entries from the `x-demo-messages` response header into `Messaging.addMessages(...)` so they flow through the standard `messageChange` listener.
- `_dispatchToDialog(messages)` accumulates dispatched entries into a local JSONModel and opens the `DispatchedMessagesDialog` fragment via `DialogManager.open(...)`. The open call is debounced (50ms) using `sap/base/util/restricted/_debounce` so two rapid dispatches collapse to one open.
- Layer C handlers (`onV2LayerC` / `onV4LayerC`) push backend strings as raw `Message` instances via `Messaging.addMessages([...])` rather than misusing `MessageHandler.addMessage`'s i18n-key contract for server-supplied text.
- `onExit` does nothing beyond the default; `MessageHandler` teardown happens in `Component.exit`.

### `ODataPromisifier.view.xml`

Vertical `VBox` with two full-width `Panel`s stacked top-to-bottom: V2 (substantive) above V4 (explainer). The V2 panel contains:

- Read / read-with-expand panel.
- Mutation panel (create / update / remove).
- Function-call panel with `LockWarehouseOrder`, `UnlockWarehouseOrder`, `ConfirmWarehouseTaskProduct`, `ConfirmWarehouseTaskProduct (locked)` buttons.
- A persistent result pane showing the last call's `{ operation, status, elapsedMs, payload }` from a local JSONModel. The payload renders as plain `<Text wrapping renderWhitespace>` so the JSON is readable without exposing it to `FormattedText`'s HTML pipeline.

The V4 panel is a `FormattedText` explainer noting that V4's native promise-returning APIs make the wrapper unnecessary.

### `ODataPromisifier.controller.ts`

- `onInit` reads the manifest-declared `v2` model and wraps it with `ODataV2ModelPromisifier`. No service URL constants in the file.
- Five read/mutation handlers and four `callFunction` handlers route through a single `_run(label, invoke)` helper that records `{ operation, status, elapsedMs, payload }` and surfaces rejections via `MessageHandler.showError`.
- `_promisifier` uses TypeScript's definite-assignment (`!`) declaration since `onInit` always assigns it before any handler can run.

### `DispatchedMessagesDialog.fragment.xml`

Lives at `view/dialogs/DispatchedMessagesDialog.fragment.xml` (matching the Component's `fragmentBasePath: "view/dialogs"`). Opened via `DialogManager.open({ id, rootView, data, configuration: { fragmentName, controllerName, cacheMode: "destroy" } })` returning an `IDialogProvider` whose `CLOSE` event resets the controller's `_dispatchedDialogOpen` flag and clears the accumulated messages. Close button delegates to a dedicated `controller/dialogs/DispatchedMessagesDialogController.controller.ts` (extending `AbstractDialogController`) per the `DialogManager` controllerName contract.

Contents:

- `Title` from `i18n>messagingOData.dispatchedDialogTitle`.
- `List` bound to `dispatched>/messages` with `StandardListItem` entries rendering `message`, `code`, and a severity-mapped `infoState`.
- A single `Close` button that calls the dialog controller's `onClose`.

The dispatcher callback in `MessagingOData.controller.ts` pushes messages into the controller-owned JSONModel; when the dialog is already open, the list updates live; when closed, the next dispatched batch reopens it.

## Build, lint, and test integration

- `ui5 build` is unchanged. Mockserver is a dev middleware.
- The mockdata tree ships inside the built artifact since it sits under `webapp/`. That preserves the "open dist/index.html" happy path for manual smoke tests.
- `npm run check` does not need to cover the mock handlers since they are CJS `.js` files; they live outside the TypeScript project. The dev server's transpile middleware ignores them.
- `npm run lint:ui5` covers the new views and fragments via the existing `ui5lint` invocation.
- `npm test` is untouched.
- Oxlint and oxfmt pick up the new `.ts` files automatically via the existing root configuration.

## Risks and open questions

- **fe-mockserver V4 metadata dialect.** The library supports V4 but the dialect nuances (e.g. entity type action binding syntax) can differ from the real S/4HANA V4 surface. Implementation needs to verify the bound-action syntax works when called through `sap.ui.model.odata.v4.ODataModel`.
- **Middleware order.** Placing `sap-fe-mockserver` before `ui5-tooling-transpile-middleware` is the expected order, but interactions with `ui5-tooling-modules-middleware` may need tuning. Spot-check on the first implementation step.
- **Composite key URL encoding.** V2 OData requires single-quoted string keys in URL predicates; fe-mockserver handles this natively, but the demo's press handlers construct keys via `createKey(...)` rather than string concatenation to avoid encoding bugs.
- **Version compatibility.** `@sap-ux/ui5-middleware-fe-mockserver` needs to be checked against `@ui5/cli@4`. If it does not work cleanly, fall back to the upstream `@sap/ux-ui5-fe-mockserver-middleware` or `@sap-ux/ui5-middleware-fe-mockserver@1.x`. First implementation step verifies this.

## Non-goals (restated)

- Not adding a WebSocket mock. Follow-up.
- Not turning `packages/demo-app` into a Fiori Elements sample.
- Not shipping the mock service as a published library artifact.
- Not modifying `packages/lib` source. The demo is purely additive.

## Follow-ups

- Follow-up issue: WebSocket mock and `WebSocketDemo` view (the deferred portion of #61).
- #56 will add a demo-app README cross-linking the new views as consumer recipes.
- #60 will cite the `DispatchedMessagesDialog` fragment as the canonical `MessageHandler` + `DialogManager` composition pattern.
