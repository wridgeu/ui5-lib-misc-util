> [Docs](../README.md) › [Recipes](README.md) › `odata`

# odata

Two demo views cover the OData modules. `MessagingOData` tests `MessageHandler.attachToModel` against V2 and V4 models backed by the `fe-mockserver` EWM service. It also covers custom response headers, Layer C synthesis, routing into a `DialogManager` fragment, and `ControlMessageProcessor` client validation. `ODataPromisifier` tests `ODataV2ModelPromisifier` and `ODataV4ModelHelper` against the same mock.

**Demo:** [`MessagingOData.view.xml`](../../packages/demo-app/webapp/view/MessagingOData.view.xml) · [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts) · [`ODataPromisifier.view.xml`](../../packages/demo-app/webapp/view/ODataPromisifier.view.xml) · [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts)

**Lib reference:** [odata](../modules/odata.md) · [`ODataV4ModelHelper`](../modules/odata.md#odatav4modelhelper)

## Recipe: attach to a V2 or V4 model with a custom dispatcher

Both V2 and V4 `ODataModel` inherit `MessageProcessor`, so one `attachToModel` call works for both. The `dispatcher` option replaces the default display path and receives the filtered, deduplicated `Message[]` array.

The demo sets `dedupe: false`. A repeated failed PATCH returns the same messages, and deduplication would suppress them while earlier copies remain in `MessageModel`.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-attach-dispatcher

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-detach-dispatcher

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts).

## Recipe: lifting a non-standard response header into Messaging

The stock `ODataMessageParser` reads only `sap-message`. To read a custom header, add it to the V2 model's `bindableResponseHeaders` setting. The model then stores that header at the entity's `__metadata/headers`, where you can read it with `getProperty` after the read succeeds. Push the parsed entries with `Messaging.updateMessages([], messages)` and set `processor` to the model. That fires `messageChange` on the processor so `attachToModel`'s display pipeline receives them (`Messaging.addMessages` only adds them to `MessageModel` for `MessagePopover`). No parser is replaced, so standard UI5 message handling stays intact. See [API reference § Layers A / B / C](../modules/messaging.md#layers-a--b--c-where-to-customize-and-how-each-feeds-the-pipeline).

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

V2's `read` `success` callback passes the parsed payload in `data` (with unknown fields stripped) and the raw JSON in `response.body`. For HTTP 200 responses with a custom `_customError` sibling, parse `response.body` and create a `Message` with `processor: v2`. Push it via `Messaging.updateMessages([], [message])`. That fires `messageChange` on the model so the message reaches both `attachToModel` and `MessagePopover`.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-v2-layer-c

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts).

## Recipe: Layer C synthesis for V4 (side-channel fetch)

V4's `bindContext().requestObject()` strips the `_customError` sibling before the model surfaces it. A side-channel `fetch()` against the same URL preserves it. The entry is pushed as in the V2 recipe, via `Messaging.updateMessages`.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-v4-layer-c

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts).

## Recipe: dispatcher into a `DialogManager`-owned fragment

The `dispatcher` callback batches messages into a local `JSONModel` and opens a `DialogManager` fragment. The synchronous `_dispatchedDialogOpen` guard and live-bound `JSONModel` collapse message bursts into one dialog open. Later batches append rows to the open dialog.

<<< ../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#doc:odata-dispatch-dialog

See: [`MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts). Fragment: [`view/dialogs/DispatchedMessagesDialog.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/DispatchedMessagesDialog.fragment.xml).

## Recipe: promisified V2 CRUD

`ODataV2ModelPromisifier` wraps callback-based V2 model methods into Promise-returning methods. The component owns the service, and the controller caches it in `onInit`. Each operation runs through a shared `_run(labelKey, invoke)` helper. That helper times the call and writes results to the Last Call pane under the button's i18n label. On rejection, it shows the message, HTTP status, and response body.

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

The plain read passes a Zod schema as `parse`. The promisifier validates the response before resolving and infers the return type from the schema. A mismatch rejects with `SchemaValidationError`, routing through the same `_run` error path as a backend failure. `z.looseObject` preserves properties outside the schema so the result pane still shows the full entity.

<<< ../../packages/demo-app/webapp/model/inboundSchemas.ts#doc:odata-zod-schema

The library uses only the types from `@standard-schema/spec`. The demo installs `zod` and imports [Zod Mini](https://zod.dev/packages/mini) through its named `z` export. [`ui5-tooling-modules`](https://www.npmjs.com/package/ui5-tooling-modules) converts the package into a UI5 module during `ui5 serve` and `ui5 build`. See the [demo configuration](../../packages/demo-app/ui5.yaml). Other Standard Schema validators, including Valibot and ArkType, also work with `parse`.

See how [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts) uses the validators in [`inboundSchemas.ts`](../../packages/demo-app/webapp/model/inboundSchemas.ts).

## Recipe: promisified V2 `callFunction` with a parent-LOCK rejection

The demo chains Lock, Unlock, and Confirm function imports. The "locked" variant calls `ConfirmWarehouseTaskProduct` against a task under a LOCK'ed order and expects the rejection to carry the SAP error envelope.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v2-lock

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v2-confirm-locked

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 read with a composite key and `parse`

`ODataV4ModelHelper` is component-scoped like the V2 promisifier. `Component.init()` creates it from the `v4` model and `exit()` destroys it. The controller caches it in `onInit` (`this._odataV4 = this.getOwnerComponent().getODataV4Helper()`) and reuses `_run(labelKey, invoke)`.

`requestObject` takes the entity set and full key as an `EntityTarget`. The helper builds the key predicate from `$metadata`, so you do not quote values by hand. `parameters` holds binding parameters such as `$select`. `parse` reuses the `WarehouseOrder` schema from the V2 read because both services share field names. `LockedWarehouseOrder` extends the schema to require `LOCK`. A successful response for an open order then fails validation with `SchemaValidationError`.

<<< ../../packages/demo-app/webapp/model/inboundSchemas.ts#doc:odata-v4-locked-schema

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-constants

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-reads

In the browser, "Read Order 1000001" resolves with the three selected properties plus `@odata.context` and `@odata.metadataEtag`. "Read Order 1000999 (404)" rejects with "Warehouse order 1000999 not found", and the V4 model adds `EWM/404/001` to Messaging. The parse-failure button rejects with `requestObject WarehouseOrder: response failed schema validation: Invalid input: expected "LOCK"`.

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 list with a filter

`requestList` reads a collection once and resolves plain row objects. `parse` receives the full array, so a Zod schema uses `z.array(Row)`. The demo uses a function parser that returns the array or throws. Filters and sorters require `operationMode: "Server"` on the `v4` model in `manifest.json`, or UI5 throws "Unsupported operation mode". Without `length`, the read is unbounded instead of capped at the model's size limit of 100. This demo passes `length: 2`.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-require-array

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-list

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 bound action with key and parameters

This recipe passes the namespace-qualified name (`NS + "." + Name` from `<Schema Namespace>` in `$metadata`). Plain names also work, as shown in the Lock/Unlock recipe. `entity` identifies the bound entity, while `parameters` holds action parameters separately from the key. The helper builds the key predicate, appends `(...)`, and binds `/WarehouseTask(<key>)/` plus the qualified name. `_confirmTask` accepts an optional `groupId` so the batch recipe below can reuse it.

<<< ../../packages/demo-app/webapp/model/inboundSchemas.ts#doc:odata-v4-task-schema

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-confirm

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-confirm-helper

The action returns the task, so the result is the task object itself, with `WarehouseTaskStatus: "CONF"`. How to read the qualified name from `$metadata` is in the [API reference § Reading `$metadata` for operation names](../modules/odata.md#reading-metadata-for-operation-names).

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 Lock/Unlock chain

Lock and Unlock are bound actions on `WarehouseOrder` that return the order, so `parse: WarehouseOrder` validates their results directly. They pass plain names. The helper resolves the matching operation bound to `WarehouseOrder` in `$metadata`, and a typo rejects before sending a request.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-lock-unlock

Run Lock, then click "Confirm Task 2000001 (Parent 1000001)". Because the task belongs to order 1000001, confirmation rejects with "Cannot confirm tasks of locked order 1000001". Messaging then holds `EWM/LOCK/001` (Error) plus `EWM/LOCK/002` (Error) and `EWM/LOCK/003` (Warning). Unlock resets the order to `OPEN`.

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Recipe: V4 batch with `AggregateError`

Start the `invoke` calls on an application group (`confirmBatch`), then `await submitBatch` for that group. `submitBatch` waits until each pending invoke queues its request, sends one `$batch`, and rejects with an `AggregateError` if any call fails. Do not await the individual calls before `submitBatch` because application-group calls settle only after submission.

<<< ../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#doc:odata-v4-batch

On the first click after a reload, the network tab shows the V4 `$metadata` GET followed by one `$batch` containing both POSTs in one changeset. Task 2000011 belongs to locked order 1000091, so the mock fails the changeset with 400 `EWM/LOCK/001`. Both calls reject with "Cannot confirm tasks of locked order 1000091". `submitBatch` rejects with `ODataV4ModelHelper.submitBatch: 2 of 2 calls in group confirmBatch failed`, and `.errors` holds both errors. `Promise.all(calls)` never runs, and `submitBatch` attaches handlers to the call promises so no unhandled rejection occurs. Because the mock does not roll back, a later "List Tasks of Order 1000002" shows 2000003 as `CONF`.

See [API reference § Batch pattern](../modules/odata.md#batch-pattern) for aggregation rules, inherited groups, and deadlock prevention.

See: [`ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts).

## Try a persistent V4 list

In the OData demo, scroll to **V4 · Persistent list binding**. The list uses its own model with `autoExpandSelect: true` against the same warehouse service.

1. Choose **Load or refresh tasks**. The three tasks for order 1000002 appear first. The mock delays the `_WarehouseOrder` expansion by 1.5 seconds so you can see `$$separate` fill in the order statuses.
2. Choose task **2000002**. The controller calls `getKeepAliveContext` on the model, then filters the task out of the list. **Kept task** still shows 2000002 and MAT-002.
3. Choose **Release task and restore list**. The controller releases the context and removes the filter.

See [Persistent list bindings](../modules/odata.md#persistent-list-bindings) for the XML and controller examples.

## Known gotchas

- **The V4 mock does not roll back a failed changeset.** In the batch recipe, both calls reject, yet task 2000003 stays `CONF`. A real backend rolls back the entire changeset.
- **The V4 mock ignores action parameters.** `ActualQuantity` and `UnitOfMeasure` do not change the mock response. Inspect the POST body in the network tab (`{"ActualQuantity":"1.000","UnitOfMeasure":"PC"}`) to verify them.
- **The V2 mock rejects duplicate creates and missing removes.** A second "Create Demo Order" rejects with 409 `EWM/409/001`, and "Remove Created Order" on a deleted order rejects with 404 `EWM/404/001`.
- **Each `MessagingOData` error scenario clears model messages first.** `_freshModel` calls `handler.clearModelMessages(model)`. Without this, `attachToModel` deduplication suppresses repeated errors, and repeated V4 PATCHes pile up duplicate messages.
- **Mock state persists until the server restarts.** Lock, Confirm, and batch actions mutate server state, so reloading the page does not reset it. Restart `npm start` (or `npm run start:test`) to reset.
- **Backend errors show one dialog.** The component attaches `MessageHandler` to the `v2` and `v4` models, so Messaging already displays backend failures. `_run` skips `showError` for them (V4 with an HTTP `status`, V2 with a non-zero `statusCode`, or a batch where every failure is a backend error). See [API reference § Which errors are already in Messaging](../modules/odata.md#which-errors-are-already-in-messaging) for V4 cases.
- **V4 has no `bindableResponseHeaders` equivalent.** Use the side-channel `fetch()` pattern from the Layer C recipe above for custom V4 headers or payloads.
- **`Messaging.updateMessages` fires `messageChange`, while `Messaging.addMessages` does not.** Entries added with `addMessages` appear in `MessageModel` and `MessagePopover`, but bypass `attachToModel`'s `filter`, `transform`, and `dispatcher`. Both Layer C handlers and the custom-header handler call `updateMessages([], messages)` for that reason.
- **`bindableResponseHeaders` lowercases header names.** The V2 model matches names in lowercase and stores them lowercased under `__metadata/headers`.
- **`ControlMessageProcessor` requires `sap.ui5.handleValidation: true` in `manifest.json`.** That flag registers component views with Messaging so bound-input validation errors enter `MessageModel`. A `MessagePopover` bound to `message>/` shows them automatically. To route validation errors through `MessageHandler` (`Box`, `Toast`, or `dispatcher`), also call `handler.attachToModel(new ControlMessageProcessor(), { ... })`.
