> [Docs](../README.md) › [Recipes](README.md) › `odata`

# odata

Two demo views cover the OData surface. `MessagingOData` exercises `MessageHandler.attachToModel` against V2 and V4 models backed by the fe-mockserver EWM service, plus a custom response header lifted into Messaging, Layer C synthesis, a dispatcher routing into a `DialogManager`-owned fragment, and `ControlMessageProcessor` client-side validation. `ODataPromisifier` exercises the V2 promise-wrapper (`ODataV2ModelPromisifier`) and the V4 helper (`ODataV4ModelHelper`) against the same mock.

**Demo views:** [`view/MessagingOData.view.xml`](../../packages/demo-app/webapp/view/MessagingOData.view.xml) · [`controller/MessagingOData.controller.ts`](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts) · [`view/ODataPromisifier.view.xml`](../../packages/demo-app/webapp/view/ODataPromisifier.view.xml) · [`controller/ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts)

**Lib reference:** [odata](../modules/odata.md) · [`ODataV4ModelHelper`](../modules/odata.md#odatav4modelhelper)

## Recipe: attach to a V2 or V4 model with a custom dispatcher

Both V2 and V4 `ODataModel` inherit `MessageProcessor`, so a single `attachToModel` call covers either. The `dispatcher` option replaces the handler's default display path and receives the filtered / deduped `Message[]` for the caller to route freely.

The demo sets `dedupe: false`: a repeated failed PATCH returns the same messages, and with dedupe on they would be suppressed while the previous press's copies are still in the `MessageModel`.

```typescript
const handler = this.getOwnerComponent().getMessageHandler();
handler.attachToModel(this._v2Dispatch, {
	dedupe: false,
	dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
});
handler.attachToModel(this._v4Dispatch, {
	dedupe: false,
	dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
});

// onExit: the dispatch models are controller-owned, so detach, then destroy.
handler.detachFromModel(this._v4Dispatch);
handler.detachFromModel(this._v2Dispatch);
this._v4Dispatch.destroy();
this._v2Dispatch.destroy();
```

See: [`MessagingOData.controller.ts` lines 125-133, 137-141](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#L125-L133).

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

See: [`manifest.json` lines 109-116](../../packages/demo-app/webapp/manifest.json#L109-L116).

```typescript
public onV2CustomHeader(): void {
	const v2 = this.getView()!.getModel("v2") as V2ODataModel;
	v2.read(CUSTOM_HEADER_KEY_V2, {
		success: () => {
			const raw = v2.getProperty(
				`${CUSTOM_HEADER_KEY_V2}/__metadata/headers/${CUSTOM_HEADER}`,
			) as string | undefined;
			const messages = headerMessages(raw, v2);
			if (messages.length > 0) Messaging.updateMessages([], messages);
		},
	});
}

/** The `x-demo-messages` header value (a JSON list) as Messages owned by `processor`. */
function headerMessages(raw: string | undefined, processor: V2ODataModel): Message[] {
	if (!raw) return [];
	let entries: unknown;
	try {
		entries = JSON.parse(raw);
	} catch {
		return [];
	}
	if (!Array.isArray(entries)) return [];
	return (entries as IDemoHeaderMessage[]).map(
		(entry) =>
			new Message({
				type: mapSeverity(entry.severity),
				message: entry.text,
				code: entry.code,
				processor,
				persistent: false,
			}),
	);
}
```

See: [`MessagingOData.controller.ts` lines 253-265, 439-459](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#L253-L265).

## Recipe: Layer C synthesis for V2 (200 with embedded error)

V2's `read` `success` callback delivers the parsed payload in `data` (unknown fields stripped) and the raw JSON body in `response.body`. For 200-responses that carry a custom `_customError` sibling, parse the raw body and push a synthesized `Message` with `processor: v2`. The demo pushes with `Messaging.updateMessages([], [message])`, which fires `messageChange` on the model so the entry reaches `attachToModel`'s display pipeline as well as the `MessagePopover`.

```typescript
public onV2LayerC(): void {
    const v2 = this.getView()!.getModel("v2") as V2ODataModel;
    v2.read(LAYER_C_KEY_V2, {
        success: (_oData: unknown, response: { body: string }) => {
            try {
                const parsed = JSON.parse(response.body) as { d?: ILayerCPayload };
                const custom = parsed.d?._customError;
                if (!custom) return;
                Messaging.updateMessages(
                    [],
                    [
                        new Message({
                            type: mapSeverity(custom.severity),
                            message: custom.text,
                            code: custom.code,
                            processor: v2,
                            persistent: false,
                        }),
                    ],
                );
            } catch {
                // Ignore JSON parse failures; only Layer C responses carry
                // the synthesized sibling and the mock wire format is stable.
            }
        },
    });
}
```

See: [`MessagingOData.controller.ts` lines 217-243](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#L217-L243).

## Recipe: Layer C synthesis for V4 (side-channel fetch)

V4's `bindContext().requestObject()` strips the `_customError` sibling before the model surfaces it. A side-channel `fetch()` against the same URL preserves it. The entry is pushed as in the V2 recipe, via `Messaging.updateMessages`.

```typescript
public async onV4LayerC(): Promise<void> {
    const v4 = this.getView()!.getModel("v4") as V4ODataModel;
    const handler = this.getOwnerComponent().getMessageHandler();
    try {
        const url = v4.getServiceUrl() + LAYER_C_URL_V4;
        const response = await fetch(url, { headers: { Accept: "application/json" } });
        const body = (await response.json()) as ILayerCPayload;
        const custom = body?._customError;
        if (!custom) return;
        Messaging.updateMessages(
            [],
            [
                new Message({
                    type: mapSeverity(custom.severity),
                    message: custom.text,
                    code: custom.code,
                    processor: v4,
                    persistent: false,
                }),
            ],
        );
    } catch (err) {
        const bundle = await this.getResourceBundle();
        handler.showError(bundle.getText("messagingOData.layerCFailed") ?? "", { error: err });
    }
}
```

See: [`MessagingOData.controller.ts` lines 312-337](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#L312-L337).

## Recipe: dispatcher into a `DialogManager`-owned fragment

The `dispatcher` callback batches messages into a local `JSONModel` and opens a DialogManager-backed fragment. The synchronous `_dispatchedDialogOpen` guard plus the live-bound `JSONModel` collapse bursts of calls into one dialog open: later batches append rows to the dialog that is already showing.

```typescript
private _dispatchToDialog(messages: Message[]): void {
    const current = this._dispatchedModel.getProperty("/messages") as IDispatchedEntry[];
    const entries = messages.map((m) => ({
        message: m.getMessage(),
        code: m.getCode(),
        severity: m.getType(),
    }));
    this._dispatchedModel.setProperty("/messages", [...current, ...entries]);
    this._openDispatchedDialog();
}

private _openDispatchedDialog(): void {
    if (this._dispatchedDialogOpen) return;
    this._dispatchedDialogOpen = true;
    this.getOwnerComponent()
        .getDialogManager()
        .open({
            id: "dispatchedMessages",
            owner: this.getView() as View,
            data: this._dispatchedModel,
            fragmentName: "DispatchedMessagesDialog",
            controllerName: "DispatchedMessagesDialogController",
            cacheMode: "destroy",
        })
        .on("afterClose", () => {
            this._dispatchedDialogOpen = false;
            this._dispatchedModel.setProperty("/messages", []);
        });
}
```

See: [`MessagingOData.controller.ts` lines 376-404](../../packages/demo-app/webapp/controller/MessagingOData.controller.ts#L376-L404). Fragment: [`view/dialogs/DispatchedMessagesDialog.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/DispatchedMessagesDialog.fragment.xml).

## Recipe: promisified V2 CRUD

`ODataV2ModelPromisifier` wraps the callback-based V2 model into Promise-returning methods. The component owns the service; the controller caches a reference at `onInit` and runs each operation through a shared `_run(label, invoke)` helper that times and logs the result.

```typescript
private _odata!: ODataV2ModelPromisifier;

public onInit(): void {
    this._odata = this.getOwnerComponent().getODataService();
}

/** The V2 key path of a demo order, built by the model's `createKey`. */
private _orderKey(order: string): string {
    return this._odata.createKey("/WarehouseOrderSet", { Warehouse: "1710", WarehouseOrder: order });
}

public async onV2Read(): Promise<void> {
    await this._run("read", () =>
        this._odata.read(this._orderKey(DEMO_ORDER), { parse: WarehouseOrder }));
}
public async onV2ReadExpand(): Promise<void> {
    await this._run("read+expand", () =>
        this._odata.read(this._orderKey(DEMO_ORDER), { urlParameters: { $expand: "to_WarehouseTask" } }));
}
public async onV2Create(): Promise<void> {
    await this._run("create", () => this._odata.create("/WarehouseOrderSet", { /* ... */ }));
}
public async onV2Update(): Promise<void> {
    await this._run("update", () => this._odata.update(this._orderKey(DEMO_CREATED_ORDER), { TotalWeight: "2.000" }));
}
public async onV2Remove(): Promise<void> {
    await this._run("remove", () => this._odata.remove(this._orderKey(DEMO_CREATED_ORDER)));
}
```

See: [`ODataPromisifier.controller.ts` lines 71-75, 86-92, 94-107, 109-113, 125-127, 278-284](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L71-L75).

## Recipe: validating responses with Zod

The plain read passes a Zod schema as `parse`. The promisifier validates the response before resolving and infers the result type from the schema; a mismatch rejects with `SchemaValidationError` and lands in the same `_run` error path as a backend failure. `z.looseObject` keeps the properties the schema does not name, so the result pane still shows the whole entity.

```typescript
import { z } from "zod";

/** The V2 and V4 order fields the demo relies on; other properties pass through. */
const WarehouseOrder = z.looseObject({
	Warehouse: z.string(),
	WarehouseOrder: z.string(),
	WarehouseOrderStatus: z.string(),
});
```

The library itself takes no validator dependency; it depends only on the types-only `@standard-schema/spec`. Zod is the app's dependency (`packages/demo-app/package.json`), and UI5 can only load an npm package once it is turned into a UI5 module: [`ui5-tooling-modules`](https://www.npmjs.com/package/ui5-tooling-modules) does that, as middleware for `ui5 serve` and as a task for `ui5 build`. The demo's [`ui5.yaml`](../../packages/demo-app/ui5.yaml) already configures both for `gs1-barcode-parser-mod2`, so `import { z } from "zod"` works with no further setup. Valibot, ArkType, and any other Standard Schema validator load the same way.

See: [`ODataPromisifier.controller.ts` lines 23-28](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L23-L28).

## Recipe: promisified V2 `callFunction` with a parent-LOCK rejection

The demo chains Lock, Unlock, and Confirm function imports. The "locked" variant calls `ConfirmWarehouseTaskProduct` against a task under a LOCK'ed order and expects the rejection to carry the SAP error envelope.

```typescript
public async onV2Lock(): Promise<void> {
    await this._run("LockWarehouseOrder", () =>
        this._odata.callFunction("/LockWarehouseOrder", {
            httpMethod: HTTPMethod.POST,
            urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
        }),
    );
}
public async onV2ConfirmLocked(): Promise<void> {
    await this._run("ConfirmWarehouseTaskProduct (locked)", () =>
        this._odata.callFunction("/ConfirmWarehouseTaskProduct", {
            httpMethod: HTTPMethod.POST,
            urlParameters: {
                Warehouse: "1710",
                WarehouseTask: "2000010",
                ActualQuantity: "1.000",
                UnitOfMeasure: "PC",
            },
        }),
    );
}
```

See: [`ODataPromisifier.controller.ts` lines 135-143, 167-179](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L135-L143).

## Recipe: V4 read with a composite key and `parse`

`ODataV4ModelHelper` is component-scoped like the V2 promisifier: `Component.init()` creates it from the `v4` model and `exit()` destroys it, and the controller caches it at `onInit` (`this._odataV4 = this.getOwnerComponent().getODataV4Helper()`). The V4 handlers reuse the same `_run(label, invoke)` helper as the V2 ones.

`requestObject` takes the entity set and its complete key as an `EntityTarget`; the helper builds the key predicate from `$metadata`, so nothing is quoted by hand. `parameters` are binding parameters, here a `$select`. `parse` reuses the `WarehouseOrder` schema from the V2 read; both services name the fields the same. The parse-failure variant extends the schema to demand `LOCK`, so the read itself succeeds and the result is rejected with `SchemaValidationError`.

```typescript
/** Schema namespace of the V4 service, for the qualified name in _confirmTask. */
const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";
const V4_ORDER = {
	entitySet: "WarehouseOrder",
	key: { Warehouse: "1710", WarehouseOrder: "1000001" },
};
const V4_ORDER_SELECT = { $select: "Warehouse,WarehouseOrder,WarehouseOrderStatus" };

public async onV4Read(): Promise<void> {
	await this._run("V4 requestObject", () =>
		this._odataV4.requestObject(V4_ORDER, { parameters: V4_ORDER_SELECT, parse: WarehouseOrder }),
	);
}

public async onV4ReadMissing(): Promise<void> {
	await this._run("V4 requestObject (missing)", () =>
		this._odataV4.requestObject(
			{ entitySet: "WarehouseOrder", key: { Warehouse: "1710", WarehouseOrder: "1000999" } },
			{ parameters: V4_ORDER_SELECT, parse: WarehouseOrder },
		),
	);
}

public async onV4ParseFailure(): Promise<void> {
	await this._run("V4 requestObject (parse failure)", () =>
		this._odataV4.requestObject(V4_ORDER, {
			parameters: V4_ORDER_SELECT,
			parse: WarehouseOrder.extend({ WarehouseOrderStatus: z.literal("LOCK") }),
		}),
	);
}
```

In the browser, "Read order" resolves with the three selected properties plus `@odata.context` and `@odata.metadataEtag`. "Read order 1000999" rejects with "Warehouse order 1000999 not found", and the V4 model has already put `EWM/404/001` into Messaging. The parse-failure button rejects with `requestObject WarehouseOrder: response failed schema validation: Invalid input: expected "LOCK"`.

See: [`ODataPromisifier.controller.ts` lines 15-21, 181-203](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L15-L21).

## Recipe: V4 list with a filter

`requestList` reads a collection once and resolves plain row objects. `parse` receives the whole array, so a schema would be `z.array(Row)`; the demo uses a function parser, which returns the value or throws. Filters and sorters need `operationMode: "Server"`, which the demo's `v4` model sets in `manifest.json`; without it UI5 throws "Unsupported operation mode". Without `length` the read is unbounded, not capped at the model's size limit of 100; this demo passes `length: 2`.

```typescript
/** A function parser: returns the value or throws, here to demand a collection. */
function requireArray(value: unknown): unknown[] {
	if (!Array.isArray(value)) throw new Error("Expected a list of tasks");
	return value;
}

public async onV4ListTasks(): Promise<void> {
	await this._run("V4 requestList", () =>
		this._odataV4.requestList("/WarehouseTask", {
			filters: new Filter("WarehouseOrder", FilterOperator.EQ, "1000002"),
			sorters: new Sorter("WarehouseTask", true),
			length: 2,
			parameters: { $select: "Warehouse,WarehouseTask,WarehouseOrder,WarehouseTaskStatus" },
			parse: requireArray,
		}),
	);
}
```

See: [`ODataPromisifier.controller.ts` lines 38-42, 215-225](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L38-L42).

## Recipe: V4 bound action with key and parameters

This recipe passes the namespace-qualified name (`NS + "." + Name`, from the `<Schema Namespace>` in `$metadata`); the plain name works too, as the Lock/Unlock recipe shows. `entity` addresses the bound entity, and `parameters` carries the action parameters, kept apart from the key. The helper builds the key predicate, appends `(...)` and binds `/WarehouseTask(<key>)/` + the qualified name. The same `_confirmTask` helper serves the batch recipe below, which is why it takes an optional `groupId`.

```typescript
/** The V4 `WarehouseTask` fields the demo relies on; other properties pass through. */
const V4Task = z.looseObject({
	Warehouse: z.string(),
	WarehouseTask: z.string(),
	WarehouseOrder: z.string(),
	WarehouseTaskStatus: z.string(),
});

public async onV4Confirm(): Promise<void> {
	await this._run("V4 ConfirmWarehouseTaskProduct", () => this._confirmTask("2000001"));
}

private _confirmTask(task: string, groupId?: string): Promise<z.infer<typeof V4Task>> {
	return this._odataV4.invoke(NS + ".ConfirmWarehouseTaskProduct", {
		entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: task } },
		parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" },
		groupId,
		parse: V4Task,
	});
}
```

The action returns the task, so the result is the task object itself, with `WarehouseTaskStatus: "CONF"`. How to read the qualified name from `$metadata` is in the [API reference § Reading `$metadata` for operation names](../modules/odata.md#reading-metadata-for-operation-names).

See: [`ODataPromisifier.controller.ts` lines 30-36, 253-255, 269-276](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L269-L276).

## Recipe: V4 Lock/Unlock chain

Lock and Unlock are bound actions on `WarehouseOrder` that return the order, so `parse: WarehouseOrder` applies to their result directly. They pass plain names: the helper finds the one operation of that name bound to `WarehouseOrder` in the loaded `$metadata`, and a typo rejects before any request.

```typescript
public async onV4Lock(): Promise<void> {
	await this._run("V4 LockWarehouseOrder", () =>
		this._odataV4.invoke("LockWarehouseOrder", { entity: V4_ORDER, parse: WarehouseOrder }),
	);
}

public async onV4Unlock(): Promise<void> {
	await this._run("V4 UnlockWarehouseOrder", () =>
		this._odataV4.invoke("UnlockWarehouseOrder", { entity: V4_ORDER, parse: WarehouseOrder }),
	);
}
```

Run Lock, then "Confirm task 2000001": the task belongs to order 1000001, so the confirm rejects with "Cannot confirm tasks of locked order 1000001". Messaging then holds `EWM/LOCK/001` (Error) plus its two details, `EWM/LOCK/002` (Error) and `EWM/LOCK/003` (Warning). Unlock sets the order back to `OPEN`.

See: [`ODataPromisifier.controller.ts` lines 241-251](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L241-L251).

## Recipe: V4 batch with `AggregateError`

Start the `invoke` calls on an application group (`confirmBatch`), then `await submitBatch` of that group. `submitBatch` waits until each pending helper invoke has queued its request, sends one `$batch`, and rejects with an `AggregateError` of the failed calls. The calls are not awaited before the submit: a call on an application group settles only after the group is submitted.

```typescript
public async onV4ConfirmBatch(): Promise<void> {
	await this._run("V4 submitBatch confirmBatch", async () => {
		// 2000011 belongs to the locked order 1000091, so the changeset fails.
		const calls = [
			this._confirmTask("2000003", "confirmBatch"),
			this._confirmTask("2000011", "confirmBatch"),
		];
		await this._odataV4.submitBatch("confirmBatch");
		return Promise.all(calls);
	});
}
```

On the first click after a reload, the network tab shows the V4 `$metadata` GET and then a single `$batch` whose one changeset holds both POSTs. Task 2000011 belongs to the locked order 1000091, so the mock fails the whole changeset with one 400 `EWM/LOCK/001`: both calls reject with "Cannot confirm tasks of locked order 1000091", and `submitBatch` rejects with `ODataV4ModelHelper.submitBatch: 2 of 2 calls in group confirmBatch failed`, whose `.errors` holds both errors. `Promise.all(calls)` never runs; `submitBatch` has already attached handlers to the call promises, so there is no unhandled rejection. The mock does not roll back: a later "List tasks" shows 2000003 as `CONF`.

The batch semantics (who is aggregated, inherited groups, the deadlock to avoid) are in the [API reference § Batch pattern](../modules/odata.md#batch-pattern).

See: [`ODataPromisifier.controller.ts` lines 257-267](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts#L257-L267).

## Known gotchas

- **The V4 mock does not roll back a failed changeset.** In the batch recipe both calls reject, yet task 2000003 stays `CONF`. A real backend rolls back the whole changeset.
- **The V4 mock ignores action parameters.** `ActualQuantity` and `UnitOfMeasure` do not change the mock's answer. To check them, look at the POST body in the network tab (`{"ActualQuantity":"1.000","UnitOfMeasure":"PC"}`).
- **Mock state persists until the server restarts.** Lock, Confirm and the batch change the mock's data on the server; reloading the page does not reset it. Restart `npm start` (or `npm run start:test`) to start over.
- **Backend errors show one dialog.** The component attaches `MessageHandler` to the `v2` and `v4` models, so a backend failure is already shown from Messaging; `_run` skips its own `showError` for it (V4: an HTTP `status`; V2: a non-zero `statusCode`; a batch whose failed calls are all backend errors). The [API reference § Which errors are already in Messaging](../modules/odata.md#which-errors-are-already-in-messaging) lists the V4 cases.
- V4 has no equivalent of the V2 model's `bindableResponseHeaders`. Custom messages in V4 use the side-channel fetch pattern (Layer C recipe above).
- **`Messaging.addMessages` does not fire `messageChange`; `Messaging.updateMessages` does.** Entries pushed with `addMessages` reach the `MessageModel` and a bound `MessagePopover`, but `attachToModel`'s `filter` / `transform` / `dispatcher` never see them. The demo's custom-header handler and both Layer C handlers push with `updateMessages([], messages)` for that reason.
- `bindableResponseHeaders` matches header names in lowercase, and the model stores them lowercased under `__metadata/headers`.
- `ControlMessageProcessor` client-side validation needs `sap.ui5.handleValidation: true` in `manifest.json` (registers the component's views with UI5's Messaging service so bound-input type failures produce `Message` entries in the global `MessageModel`). That alone is enough for a `MessagePopover` bound to `message>/` to show them (the demo's pattern). To instead route validation messages through `MessageHandler`'s display pipeline (BOX / TOAST / dispatcher), also call `handler.attachToModel(new ControlMessageProcessor(), { ... })`.
