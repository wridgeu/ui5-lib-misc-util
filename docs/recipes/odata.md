> [Docs](../README.md) › [Recipes](README.md) › `odata`

# odata

Two demo views cover the OData surface. `MessagingOData` exercises `MessageHandler.attachToModel` against V2 and V4 models backed by the fe-mockserver EWM service, plus a custom response header lifted into Messaging, Layer C synthesis, a dispatcher routing into a `DialogManager`-owned fragment, and `ControlMessageProcessor` client-side validation. `ODataPromisifier` exercises the V2 promise-wrapper (`ODataV2ModelPromisifier`) and the V4 helper (`ODataV4ModelHelper`) against the same mock.

**Demo views:** [`view/MessagingOData.view.xml`](../../packages/demo-app/webapp/view/MessagingOData.view.xml) · [`controller/MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts) · [`view/ODataPromisifier.view.xml`](../../packages/demo-app/webapp/view/ODataPromisifier.view.xml) · [`controller/ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts)

**Lib reference:** [odata](../modules/odata.md) · [`ODataV4ModelHelper`](../modules/odata.md#odatav4modelhelper)

## Recipe: attach to a V2 or V4 model with a custom dispatcher

Both V2 and V4 `ODataModel` inherit `MessageProcessor`, so a single `attachToModel` call covers either. The `dispatcher` option replaces the handler's default display path and receives the filtered / deduped `Message[]` for the caller to route freely.

The demo sets `dedupe: false`: a repeated failed PATCH returns the same messages, and with dedupe on they would be suppressed while the previous press's copies are still in the `MessageModel`.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-attach-dispatcher

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-detach-dispatcher

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts).

## Recipe: lifting a non-standard response header into Messaging

The stock `ODataMessageParser` reads only `sap-message`. To surface a custom header, list it in the V2 model's public `bindableResponseHeaders` setting: the model then stores it at the entity's `__metadata/headers`, readable with `getProperty` after the read succeeds. The demo pushes the entries via `Messaging.updateMessages([], messages)` with `processor` set to the model: that fires `messageChange` on the processor, so `attachToModel`'s display pipeline sees them. (`Messaging.addMessages` would only put them in the `MessageModel`, where the view's `MessagePopover` shows them.) No parser is replaced, so the model's own message handling stays as UI5 ships it. See [API reference § Layers A / B / C](../modules/messaging.md#layers-a--b--c-where-to-customize-and-how-each-feeds-the-pipeline).

```json
"v2": {
	"dataSource": "ewmV2",
	"type": "sap.ui.model.odata.v2.ODataModel",
	"settings": {
		"useBatch": true,
		"bindableResponseHeaders": ["x-demo-messages"]
	}
}
```

See: [`manifest.json`](../../packages/demo-app/webapp/manifest.json).

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-v2-custom-header

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-v2-header-parser

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts).

## Recipe: Layer C synthesis for V2 (200 with embedded error)

V2's `read` `success` callback delivers the parsed payload in `data` (unknown fields stripped) and the raw JSON body in `response.body`. For 200-responses that carry a custom `_customError` sibling, parse the raw body and push a synthesized `Message` with `processor: v2`. The demo pushes with `Messaging.updateMessages([], [message])`, which fires `messageChange` on the model so the entry reaches `attachToModel`'s display pipeline as well as the `MessagePopover`.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-v2-layer-c

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts).

## Recipe: Layer C synthesis for V4 (side-channel fetch)

V4's `bindContext().requestObject()` strips the `_customError` sibling before the model surfaces it. A side-channel `fetch()` against the same URL preserves it. The entry is pushed as in the V2 recipe, via `Messaging.updateMessages`.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-v4-layer-c

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts).

## Recipe: dispatcher into a `DialogManager`-owned fragment

The `dispatcher` callback batches messages into a local `JSONModel` and opens a DialogManager-backed fragment. The synchronous `_dispatchedDialogOpen` guard plus the live-bound `JSONModel` collapse bursts of calls into one dialog open: later batches append rows to the dialog that is already showing.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-dispatch-dialog

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts). Fragment: [`view/dialogs/DispatchedMessagesDialog.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/DispatchedMessagesDialog.fragment.xml).

## Recipe: promisified V2 CRUD

`ODataV2ModelPromisifier` wraps the callback-based V2 model into Promise-returning methods. The component owns the service; the controller caches a reference at `onInit` and runs each operation through a shared `_run(labelKey, invoke)` helper. It times the call and publishes the result to the Last Call pane under the pressed button's i18n text; a rejection shows its message, HTTP status and response body.

```ts
private _odata!: ODataV2ModelPromisifier;

public onInit(): void {
    this._odata = this.getOwnerComponent().getODataService();
}

/** The V2 key path of a demo order, built by the model's `createKey`. */
private _orderKey(order: string): string {
    return this._odata.createKey("/WarehouseOrderSet", { Warehouse: "1710", WarehouseOrder: order });
}

public async onV2Read(): Promise<void> {
    await this._run("odataPromisifier.read", () =>
        this._odata.read(this._orderKey(DEMO_ORDER), { parse: WarehouseOrder }));
}
public async onV2ReadExpand(): Promise<void> {
    await this._run("odataPromisifier.readExpand", () =>
        this._odata.read(this._orderKey(DEMO_ORDER), { urlParameters: { $expand: "to_WarehouseTask" } }));
}
public async onV2Create(): Promise<void> {
    await this._run("odataPromisifier.create", () => this._odata.create("/WarehouseOrderSet", { /* ... */ }));
}
public async onV2Update(): Promise<void> {
    await this._run("odataPromisifier.update", () => this._odata.update(this._orderKey(DEMO_CREATED_ORDER), { TotalWeight: "2.000" }));
}
public async onV2Remove(): Promise<void> {
    await this._run("odataPromisifier.remove", () => this._odata.remove(this._orderKey(DEMO_CREATED_ORDER)));
}
```

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: validating responses with Zod

The plain read passes a Zod schema as `parse`. The promisifier validates the response before resolving and infers the result type from the schema; a mismatch rejects with `SchemaValidationError` and lands in the same `_run` error path as a backend failure. `z.looseObject` keeps the properties the schema does not name, so the result pane still shows the whole entity.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-zod-schema

The library itself takes no validator dependency; it depends only on the types-only `@standard-schema/spec`. Zod is the app's dependency (`packages/demo-app/package.json`), and UI5 can only load an npm package once it is turned into a UI5 module: [`ui5-tooling-modules`](https://www.npmjs.com/package/ui5-tooling-modules) does that, as middleware for `ui5 serve` and as a task for `ui5 build`. The demo's [`ui5.yaml`](../../packages/demo-app/ui5.yaml) already configures both for `gs1-barcode-parser-mod2`, so `import { z } from "zod"` works with no further setup. Valibot, ArkType, and any other Standard Schema validator load the same way.

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: promisified V2 `callFunction` with a parent-LOCK rejection

The demo chains Lock, Unlock, and Confirm function imports. The "locked" variant calls `ConfirmWarehouseTaskProduct` against a task under a LOCK'ed order and expects the rejection to carry the SAP error envelope.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v2-lock

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v2-confirm-locked

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 read with a composite key and `parse`

`ODataV4ModelHelper` is component-scoped like the V2 promisifier: `Component.init()` creates it from the `v4` model and `exit()` destroys it, and the controller caches it at `onInit` (`this._odataV4 = this.getOwnerComponent().getODataV4Helper()`). The V4 handlers reuse the same `_run(labelKey, invoke)` helper as the V2 ones.

`requestObject` takes the entity set and its complete key as an `EntityTarget`; the helper builds the key predicate from `$metadata`, so nothing is quoted by hand. `parameters` are binding parameters, here a `$select`. `parse` reuses the `WarehouseOrder` schema from the V2 read; both services name the fields the same. The parse-failure variant extends the schema to demand `LOCK`, so the read itself succeeds and the result is rejected with `SchemaValidationError`.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-constants

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-reads

In the browser, "Read Order 1000001" resolves with the three selected properties plus `@odata.context` and `@odata.metadataEtag`. "Read Order 1000999 (404)" rejects with "Warehouse order 1000999 not found", and the V4 model has already put `EWM/404/001` into Messaging. The parse-failure button rejects with `requestObject WarehouseOrder: response failed schema validation: Invalid input: expected "LOCK"`.

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 list with a filter

`requestList` reads a collection once and resolves plain row objects. `parse` receives the whole array, so a schema would be `z.array(Row)`; the demo uses a function parser, which returns the value or throws. Filters and sorters need `operationMode: "Server"`, which the demo's `v4` model sets in `manifest.json`; without it UI5 throws "Unsupported operation mode". Without `length` the read is unbounded, not capped at the model's size limit of 100; this demo passes `length: 2`.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-require-array

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-list

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 bound action with key and parameters

This recipe passes the namespace-qualified name (`NS + "." + Name`, from the `<Schema Namespace>` in `$metadata`); the plain name works too, as the Lock/Unlock recipe shows. `entity` addresses the bound entity, and `parameters` carries the action parameters, kept apart from the key. The helper builds the key predicate, appends `(...)` and binds `/WarehouseTask(<key>)/` + the qualified name. The same `_confirmTask` helper serves the batch recipe below, which is why it takes an optional `groupId`.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-task-schema

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-confirm

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-confirm-helper

The action returns the task, so the result is the task object itself, with `WarehouseTaskStatus: "CONF"`. How to read the qualified name from `$metadata` is in the [API reference § Reading `$metadata` for operation names](../modules/odata.md#reading-metadata-for-operation-names).

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 Lock/Unlock chain

Lock and Unlock are bound actions on `WarehouseOrder` that return the order, so `parse: WarehouseOrder` applies to their result directly. They pass plain names: the helper finds the one operation of that name bound to `WarehouseOrder` in the loaded `$metadata`, and a typo rejects before any request.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-lock-unlock

Run Lock, then "Confirm Task 2000001 (Parent 1000001)": the task belongs to order 1000001, so the confirm rejects with "Cannot confirm tasks of locked order 1000001". Messaging then holds `EWM/LOCK/001` (Error) plus its two details, `EWM/LOCK/002` (Error) and `EWM/LOCK/003` (Warning). Unlock sets the order back to `OPEN`.

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 batch with `AggregateError`

Start the `invoke` calls on an application group (`confirmBatch`), then `await submitBatch` of that group. `submitBatch` waits until each pending helper invoke has queued its request, sends one `$batch`, and rejects with an `AggregateError` of the failed calls. The calls are not awaited before the submit: a call on an application group settles only after the group is submitted.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-batch

On the first click after a reload, the network tab shows the V4 `$metadata` GET and then a single `$batch` whose one changeset holds both POSTs. Task 2000011 belongs to the locked order 1000091, so the mock fails the whole changeset with one 400 `EWM/LOCK/001`: both calls reject with "Cannot confirm tasks of locked order 1000091", and `submitBatch` rejects with `ODataV4ModelHelper.submitBatch: 2 of 2 calls in group confirmBatch failed`, whose `.errors` holds both errors. `Promise.all(calls)` never runs; `submitBatch` has already attached handlers to the call promises, so there is no unhandled rejection. The mock does not roll back: a later "List Tasks of Order 1000002" shows 2000003 as `CONF`.

The batch semantics (who is aggregated, inherited groups, the deadlock to avoid) are in the [API reference § Batch pattern](../modules/odata.md#batch-pattern).

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Known gotchas

- **The V4 mock does not roll back a failed changeset.** In the batch recipe both calls reject, yet task 2000003 stays `CONF`. A real backend rolls back the whole changeset.
- **The V4 mock ignores action parameters.** `ActualQuantity` and `UnitOfMeasure` do not change the mock's answer. To check them, look at the POST body in the network tab (`{"ActualQuantity":"1.000","UnitOfMeasure":"PC"}`).
- **The V2 mock refuses a duplicate create and a missing remove.** "Create Demo Order" a second time rejects with 409 `EWM/409/001`, and "Remove Created Order" after the order is gone rejects with 404 `EWM/404/001`, as a real service would.
- **Each `MessagingOData` error scenario clears its model's messages first** (`_freshModel`, which calls `handler.clearModelMessages(model)`). `attachToModel`'s dedupe skips a message while an identical one is still live, so without it a second press of a failing scenario showed no dialog, and a repeated V4 PATCH piled up copies of the same messages.
- **Mock state persists until the server restarts.** Lock, Confirm and the batch change the mock's data on the server; reloading the page does not reset it. Restart `npm start` (or `npm run start:test`) to start over.
- **Backend errors show one dialog.** The component attaches `MessageHandler` to the `v2` and `v4` models, so a backend failure is already shown from Messaging; `_run` skips its own `showError` for it (V4: an HTTP `status`; V2: a non-zero `statusCode`; a batch whose failed calls are all backend errors). The [API reference § Which errors are already in Messaging](../modules/odata.md#which-errors-are-already-in-messaging) lists the V4 cases.
- V4 has no equivalent of the V2 model's `bindableResponseHeaders`. Custom messages in V4 use the side-channel fetch pattern (Layer C recipe above).
- **`Messaging.addMessages` does not fire `messageChange`; `Messaging.updateMessages` does.** Entries pushed with `addMessages` reach the `MessageModel` and a bound `MessagePopover`, but `attachToModel`'s `filter` / `transform` / `dispatcher` never see them. The demo's custom-header handler and both Layer C handlers push with `updateMessages([], messages)` for that reason.
- `bindableResponseHeaders` matches header names in lowercase, and the model stores them lowercased under `__metadata/headers`.
- `ControlMessageProcessor` client-side validation needs `sap.ui5.handleValidation: true` in `manifest.json` (registers the component's views with UI5's Messaging service so bound-input type failures produce `Message` entries in the global `MessageModel`). That alone is enough for a `MessagePopover` bound to `message>/` to show them (the demo's pattern). To instead route validation messages through `MessageHandler`'s display pipeline (Box / Toast / dispatcher), also call `handler.attachToModel(new ControlMessageProcessor(), { ... })`.
