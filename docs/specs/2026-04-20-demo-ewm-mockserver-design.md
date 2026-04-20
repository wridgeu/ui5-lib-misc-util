# demo-app: EWM-themed OData V2 / V4 mock services + messaging and promisifier demos

**Date:** 2026-04-20
**Scope:** `packages/demo-app/webapp/**` (new mockdata, views, fragments, controller code), `packages/demo-app/ui5.yaml`, `packages/demo-app/package.json`, `packages/demo-app/webapp/manifest.json`, `packages/demo-app/webapp/i18n/i18n.properties`.
**Related issues:** closes #61 (OData V2/V4 + messaging portion). The WebSocket portion of #61 is deferred to a follow-up issue. Feeds #56 (demo-app README) and #60 (MessageHandler + DialogManager composition docs).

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

- **V2 and V4 in one pass.** Both services are mounted, both views render V2 and V4 columns side-by-side. The visual diff between the columns is itself documentation.
- **Side-by-side column layout.** Not an `IconTabBar` toggle, not separate routes. A single view per theme with two panels.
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
  package.json                 # { "type": "commonjs" } scope override
  v2/
    metadata.xml
    WarehouseOrderSet.json
    WarehouseTaskSet.json
    WarehouseOrderSet.js       # entity-set hooks (404 / Layer C / x-demo-messages)
    WarehouseTaskSet.js        # entity-set hooks (parent-LOCK rejection)
    EntityContainer.js         # unbound function imports (Lock / Unlock / Confirm)
  v4/
    metadata.xml
    WarehouseOrder.json
    WarehouseTask.json
    WarehouseOrder.js          # entity-set hooks + bound Lock / Unlock action
    WarehouseTask.js           # entity-set hooks + bound Confirm action
```

Seed JSON files and handler `.js` files are both named after the OData EntitySet (`WarehouseOrderSet` / `WarehouseTaskSet` for V2; `WarehouseOrder` / `WarehouseTask` for V4 since V4 EntitySet names drop the `Set` suffix). fe-mockserver auto-discovers handlers and seed by filename match against `entitySet.name`; there is no `entities[].handler` entry in `ui5.yaml`.

Handlers must be CommonJS (`.js`, not `.ts`) because the dev-server stack does not load `ts-node`. The `webapp/mockdata/package.json` with `"type": "commonjs"` overrides the parent demo-app's ESM scope so the CJS `require()`s resolve.

V2 unbound function imports (FunctionImport without an EntitySet attribute) route through `EntityContainer.js`, not the entity-set handlers. V4 bound actions arrive on the bound type's entity-set handler with the parent key in the `keys` argument.

Module shape is `MockDataContributor` with optional hooks (`fetchEntries`, `onAfterRead`, `onBeforeUpdateEntry`, `executeAction`, …). Errors are raised via `this.throwError(message, statusCode, messageData, isSAPMessage, headers, isGlobalRequestError)`; cross-entity reads use `this.base.getEntityInterface(entitySetName).fetchEntries(...)` and yield live references into the per-tenant in-memory store.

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

Two-column `FlexBox` with equal widths. Each column is a `Panel` laid out vertically:

1. Header with the service name and version.
2. Bound `Table` with columns `WarehouseOrder`, `WarehouseOrderStatus`, `CreationDateTime`. Bound to the respective model's `/WarehouseOrderSet` (V2) or `/WarehouseOrder` (V4). A `Refresh` button triggers a re-read.
3. Scenario buttons, one per row in the scenario table. Each button has a two-line `Text` sibling that states what it does and what to look for.
4. `MessagePopover` bound to `messages>/`, with a toggle `Button` in the column header.

The V4 column's `Custom parser (Layer A)` button is disabled with a tooltip pointing at a one-paragraph explainer elsewhere in the panel.

### `MessagingOData.controller.ts`

Structure:

- `onInit` constructs two V2 `ODataModel` instances (default-dispatch + custom-dispatch) and one V4 `ODataModel`, sets them on the view under names `v2`, `v2dispatch`, and `v4`.
- Three `attachToModel` invocations: default V2, default V4, dispatcher V2. Each options object is a named `const` at module top so the config reads independently of the call site.
- Press handlers named `onV2HappyRead`, `onV2NotFound`, `onV2Batch`, `onV2LayerC`, `onV2CustomParser`, `onV2Dispatcher`, `onV2ClientValidation`, and V4 counterparts.
- A private `_installCustomParser(v2Model)` method that attaches a thin `ODataMessageParser` subclass, intercepts the `x-demo-messages` header, and pushes a `Message` into the model's message scope.
- `onExit` does nothing beyond the default; `MessageHandler` teardown happens in `Component.exit`.

### `ODataPromisifier.view.xml`

Two-column layout, same `FlexBox` pattern. V2 column contains:

- Read / read-with-expand panel.
- Mutation panel (create / update / remove) with a small `SimpleForm`.
- Function-call panel with `LockWarehouseOrder`, `UnlockWarehouseOrder`, `ConfirmWarehouseTaskProduct` buttons.
- A persistent result pane showing the last call's `{ operation, status, payload, elapsedMs }` from a local JSONModel.

V4 column is a `FormattedText` explainer plus two `CodeBlock`-style sections (rendered via `FormattedText` to stay on-library) showing the V4 equivalents.

### `ODataPromisifier.controller.ts`

- `onInit` builds the V2 model and a `ODataV2ModelPromisifier` wrapping it.
- Press handlers are `async`, use `try`/`catch`, write outcomes into the result pane model, and re-surface rejections via `MessageHandler.showError`.
- V4 handlers exist as optional demonstrations against the V4 model but are not required for the primary demo.

### `DispatchedMessagesDialog.fragment.xml`

A `Dialog` opened via `DialogManager.open({ name, controller, data })`. Contents:

- `Title` with `{i18n>dispatchedDialogTitle}`.
- `List` bound to `dispatched>/messages` with `StandardListItem` entries rendering `message`, `target`, and a severity icon.
- A single `Close` button that calls `DialogManager.close`.

The dispatcher callback in `MessagingOData.controller.ts` pushes messages into a local JSONModel; when the dialog is already open, the list updates live; when closed, the next dispatched batch reopens it.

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
