# odata

`ODataV2ModelPromisifier` is a Promise-based wrapper for the OData V2 model's callback-based API. For OData V4 models, use [`ODataV4ModelHelper`](#odatav4modelhelper) from the same module. To refresh bindings from WebSocket push events, see [websocket § Bridging push events to OData bindings](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/websocket.md#bridging-push-events-to-odata-bindings).

API: [`ODataV2ModelPromisifier`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataV2ModelPromisifier.md) · [`ODataV4ModelHelper`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataV4ModelHelper.md) · [`ODataErrorParser`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataErrorParser.md) · [`Parse`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse.md) · Recipes: [odata](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md)

## `ODataV2ModelPromisifier`

```ts
import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import { z } from "zod";

// Declare the entity shape once, as a schema; the TypeScript type follows from it.
const Product = z.object({
	ProductId: z.string(),
	Name: z.string(),
	Status: z.enum(["active", "inactive"]),
	Price: z.number(),
});

// In Component.init()
this.odataService = new ODataV2ModelPromisifier(this.getModel() as ODataModel);

// In Component.exit()
this.odataService.destroy();

// `parse` validates the response and types the result. V2 entity-set reads
// resolve with `{ results: T[] }`; shape the schema accordingly.
const { results: products } = await this.getOwnerComponent()
	.getODataService()
	.read("/Products", {
		filters: [new Filter("Status", FilterOperator.EQ, "active")],
		parse: z.object({ results: z.array(Product) }),
	});

// Single-entity reads resolve with the entity directly.
const product = await this.getOwnerComponent()
	.getODataService()
	.read("/Products('P-123')", { parse: Product });

// A function parser keeps an unchecked cast visible at the call site, e.g.
// against an odata2ts-generated interface. Without `parse` the result is `unknown`.
const unchecked = await this.getOwnerComponent()
	.getODataService()
	.read("/Products('P-123')", { parse: (data) => data as ProductDto });

await this.getOwnerComponent()
	.getODataService()
	.create("/Products", newProduct, { parse: Product });
await this.getOwnerComponent().getODataService().update("/Products('P-123')", updatedProduct);
await this.getOwnerComponent().getODataService().remove("/Products('P-123')");

// Function imports with deferred group support
const orderResult = await this.getOwnerComponent()
	.getODataService()
	.callFunction("/ProcessOrder", {
		httpMethod: HTTPMethod.POST,
		urlParameters: { OrderId: "456" },
	});
```

`read`, `create`, `update`, `callFunction`, `callFunctionWithContext`, and `submitChanges` accept an optional `parse` in their parameter bag, and infer their result type from it. A [Standard Schema](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/boundaries-and-scope.md#schema-validation-at-boundaries) validates the response (awaiting async schemas) and rejects with `SchemaValidationError`, whose `issues` array holds the findings. A function parser's return value is used directly (async parsers are awaited and unwrapped via `Awaited`), and any thrown value becomes the rejection. `SchemaValidationError` is module-scoped per the library's extractability design (`odata` and `websocket` each define their own class so modules have no cross-module imports). The library takes no validator dependency. It types `parse` against [`@standard-schema/spec`](https://www.npmjs.com/package/@standard-schema/spec), a types-only package with zero runtime cost, so any conformant validator works. See the generated [`ODataV2ModelPromisifier` API reference](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataV2ModelPromisifier.md) for all method signatures and options.

Rejections are `Error` instances carrying `V2ODataError` fields (`message`, `statusCode`, `statusText`, `responseText`, `headers`). V2 delivers `statusCode` as a string inside a `$batch` and as a number otherwise, so compare with `Number(statusCode)`. Every call waits for `metadataLoaded(true)` and rejects if `$metadata` fails to load. A function name must start with `/`. Without a leading slash, both function calls reject before sending a request, naming the missing slash. They also reject when no function import in `$metadata` matches the name and HTTP method.

Passing `groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING` puts a function call on a deferred group registered by the constructor. The helper submits that group right after queuing the call, so it runs immediately outside the default batch order. Auto-submission applies **only** to `callFunction` and `callFunctionWithContext`. Passing `GROUP_ID_OUT_OF_ORDER_BATCHING` to `read`, `create`, `update`, or `remove` queues them on that deferred group without auto-submitting. Multiple `ODataV2ModelPromisifier` instances sharing the same `ODataModel` are reference-counted per model. `destroy()` removes `GROUP_ID_OUT_OF_ORDER_BATCHING` when the last wrapper is destroyed, provided a wrapper registered the group. If the application registered it first, the group stays on the model.

Deferred batches and raw HTTP metadata:

- **Flushing custom deferred groups:** Call `submitChanges(groupId)` (or pass `{ groupId, parse, includeResponse }`). Register custom groups without overwriting existing ones: `model.setDeferredGroups([...model.getDeferredGroups(), "myGroup"])`.
- **Avoid deadlocks:** Never `await` a V2 call queued on a deferred `groupId` before calling `submitChanges(groupId)`. The queued promise settles only after the batch is submitted.
- **Handling partial `$batch` failures:** OData V2 returns HTTP `202 Accepted` for the `$batch` envelope even when sub-requests fail. `submitChanges` resolves with `{ __batchResponses }`, while each failed sub-request's own promise rejects. Collect and settle queued promises with `Promise.allSettled` instead of discarding them with `void`.
- **Raw HTTP response metadata (`includeResponse: true`):** Pass `includeResponse: true` on any V2 method (`read`, `create`, `update`, `remove`, `callFunction`, `callFunctionWithContext`, `submitChanges`) to resolve with `{ data, response }` (where `response` carries `headers`, `ETag`, `sap-message`, `statusCode`).

Option interactions to watch on V2 calls:

- **`eTag` vs `headers["If-Match"]`:** `update`, `remove`, `callFunction`, and `callFunctionWithContext` send `eTag` as the `If-Match` header via UI5. Do not set both `eTag` and `headers["If-Match"]` on the same call.
- **`filters` / `sorters` vs `urlParameters`:** On `read`, UI5 translates `filters` and `sorters` into `$filter` and `$orderby` query parameters. Avoid duplicating those keys in `urlParameters`.

Its tests run a real V2 `ODataModel` against the published V2 `$metadata` of [Northwind](https://services.odata.org/V2/Northwind/Northwind.svc/$metadata) and [OData.svc](https://services.odata.org/V2/OData/OData.svc/$metadata), kept unchanged in [`test/qunit/odata/fixtures`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/test/qunit/odata/fixtures). Key building and function-import lookup therefore run through UI5's own metadata handling.

## `ODataV4ModelHelper`

> Consumer recipes (read with a composite key, list with a filter, bound actions, Lock/Unlock, batch with `AggregateError`): [Recipes: odata](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md#recipe-v4-read-with-a-composite-key-and-parse).

Promise-first helper around a `sap.ui.model.odata.v4.ODataModel` for freestyle controllers. The V4 model has no model-level read (`ODataModel#getObject` throws), so every read goes through a binding. A binding must be destroyed or it lives as long as the model, yet destroying it before its request settles cancels the read. The helper handles this lifecycle: each data call creates a binding, awaits UI5, reads plain data, destroys the binding in `finally`, and runs an optional `parse` step.

The helper wraps the model by composition and never destroys it. It is component-scoped, like `ODataV2ModelPromisifier`:

```ts
import ODataV4ModelHelper from "ui5/misc/util/odata/ODataV4ModelHelper";
import type V4ODataModel from "sap/ui/model/odata/v4/ODataModel";

// In Component.init()
this.odataV4Helper = new ODataV4ModelHelper(this.getModel("v4") as V4ODataModel);

// In Component.exit()
this.odataV4Helper.destroy();
```

`parameters` on reads (`requestObject`, `requestList`) are binding parameters (`$select`, `$expand`, `$orderby`, `$filter`, `$$operationMode`, custom query options). `$$groupId` is not supported. On `invoke`, `parameters` are the operation parameters. See the generated [`ODataV4ModelHelper` API reference](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataV4ModelHelper.md) for all method signatures, option interfaces, and exported types (`EntityTarget`, `EntityKey`, `SchemaValidationError`, `Parser`, `ParserOutput`). Import `StandardSchemaV1` from `@standard-schema/spec`.

`requestList` forwards `$count` and returns only the rows. For the total, use a list binding's `getCount()`.

UI5's TypeScript declarations list only known keys. To include a custom query option, declare `const parameters = { $select: "ID", language: "en" }` and pass `{ parameters }` to the read.

An `EntityTarget` specifies the entity set and its complete key in OData JSON format (`Edm.Int64`, `Edm.Decimal`, and `Edm.Guid` as strings). The helper builds the key predicate with `ODataModel#requestKeyPredicate`, which reads key types from `$metadata` and formats and encodes each value. You never quote keys by hand. An incomplete key rejects with `ODataV4ModelHelper.<method>: incomplete key for <entitySet>`.

### Persistent list bindings

`requestList` returns a snapshot and destroys its binding, so it rejects `$$separate` and `$$getKeepAliveContext`. Use a list control to keep the binding alive. These examples use a V4 model named `v4` with `autoExpandSelect: true`. [Try both in the demo](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md#try-a-persistent-v4-list).

#### Load customer names later with `$$separate`

For a snapshot, use `$expand` alone. On UI5 1.138 or later, `$$separate` lets the list show orders while customer names load. The navigation property must be single-valued and included in `$expand`. Here UI5 infers the expansion from `Customer/Name`.

```xml
<List xmlns="sap.m" items="{path: 'v4>/Orders', parameters: {$$separate: ['Customer']}}">
    <StandardListItem title="{v4>Name}" description="{v4>Customer/Name}" />
</List>
```

#### Keep an order available with `$$getKeepAliveContext`

Mark only one list for `/Orders` on this model. If two bindings match, `getKeepAliveContext` throws. The detail can keep showing an order even when a filter removes it from the list.

```xml
<VBox xmlns="sap.m">
    <List items="{path: 'v4>/Orders', parameters: {$$getKeepAliveContext: true}}">
        <StandardListItem title="{v4>Name}" />
    </List>
    <Text id="orderDetail" text="{v4>Name}" />
</VBox>
```

Look up the order by its entity path. This example uses a string key. Release the context when closing the detail, switching orders or destroying the view.

```js
// Methods on the view controller
showOrder() {
    this.closeOrder();
    const model = this.getView().getModel("v4");
    const order = model.getKeepAliveContext("/Orders('1')");
    this.byId("orderDetail").setBindingContext(order, "v4");
    this._order = order;
}

closeOrder() {
    if (!this._order) return;
    this.byId("orderDetail").setBindingContext(null, "v4");
    this._order.setKeepAlive(false);
    this._order = undefined;
}

onExit() {
    this.closeOrder();
}
```

### Reading `$metadata` for operation names

Before every call, the helper looks up the operation in the loaded `$metadata` (`ODataMetaModel#requestData` / `#requestObject`). Because the metadata is cached, only the first call fetches it.

- **Bound** operations (`IsBound="true"`) take the `Name` of the `<Action>` or `<Function>`, plain (`"ConfirmWarehouseTaskProduct"`) or namespace-qualified (`<Namespace>.<Name>`). A plain name matches operations whose first `<Parameter>` (the binding parameter) has the entity's type. Exactly one must match, or the call rejects and names the candidates. Remaining `<Parameter>` entries go into `parameters`.
- **The qualified name is the escape hatch.** It skips the search by name entirely. Pass it when a plain name is ambiguous, when the search does not find the operation, or when the operation comes from a referenced service (`requestData` lists only loaded documents, while a qualified name loads on demand).
- Either way, the overload must bind to the exact entity type. UI5 enforces this rule in `ODataMetaModel` (unchanged from 1.71 to 1.152): an operation bound to a base type does not match a derived type, so relaxing the check would only defer the failure to UI5.
- A plain name, once resolved, is cached per helper instance by entity type and name, so the search runs once. Failed lookups are not cached.
- **Unbound** operations take the `Name` of the `<ActionImport>` or `<FunctionImport>` in the `<EntityContainer>`, not the qualified name of the action it points to.
- A qualified name uses the full `Namespace`, not the schema's `Alias`.

Worked example, from the demo's mock service ([`mockdata/v4/metadata.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/mockdata/v4/metadata.xml), trimmed):

```xml
<Schema Namespace="com.sap.gateway.srvd_a2x.api_warehouseorder.v0001" Alias="SAP__self">
	<Action Name="ConfirmWarehouseTaskProduct" IsBound="true">
		<Parameter Name="_it" Type="SAP__self.WarehouseTask"/>
		<Parameter Name="ActualQuantity" Type="Edm.Decimal" Precision="13" Scale="3"/>
		<Parameter Name="UnitOfMeasure" Type="Edm.String"/>
		<ReturnType Type="SAP__self.WarehouseTask"/>
	</Action>
</Schema>
```

The action is bound to `WarehouseTask` (`_it`), so the call is (`"ConfirmWarehouseTaskProduct"` alone works too):

```ts
const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";

const task = await helper.invoke(NS + ".ConfirmWarehouseTaskProduct", {
	entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: "2000001" } },
	parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" },
	parse: Task,
});
```

`<ReturnType>` is an entity, so the result is the task object itself (see [result shapes](#result-shapes)).

The helper rejects before sending a request for an unbound name with `.`, an empty name, or a name containing `/` or `(`. It also rejects for a name with zero or multiple matches for the entity type, a qualified name without an overload bound to that type, or an unknown import.

### OData versions and the reference services

The lookup reads the JSON that UI5's metamodel builds from `$metadata`, so it does not depend on the protocol version. Its tests run a real V4 `ODataModel` against the published `$metadata` of [TripPin](https://services.odata.org/TripPinRESTierService/$metadata), [Northwind](https://services.odata.org/V4/Northwind/Northwind.svc/$metadata), and [OData.svc](https://services.odata.org/V4/OData/OData.svc/$metadata), kept unchanged in [`test/qunit/odata/fixtures`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/test/qunit/odata/fixtures). The tests cover bound and unbound actions and functions, primitive, entity, collection, and missing return types, navigation-path operations, and typed and composite keys.

- **OData 4.0:** supported on the 1.127 baseline.
- **OData 4.01:** UI5 loads 4.01 `$metadata` only from 1.142 onward with `odataVersion: "4.01"` on the model. OpenUI5 1.127 rejects it ("Unsupported OData version"). The helper always sends qualified operation names. OData 4.01 lets a service _additionally_ accept unqualified names through `Core.DefaultNamespace` ([URL Conventions §4.5](https://docs.oasis-open.org/odata/odata/v4.01/odata-v4.01-part2-url-conventions.html)), so qualified names work against every 4.0 and 4.01 service.

### Path rules

- The helper appends `(...)`. Passing a trailing `(...)` yourself is tolerated.
- Bound with an `EntityTarget`: `/Set(key)/Namespace.Name(...)`, an absolute binding.
- Bound with a V4 `Context`: `Namespace.Name(...)`, relative to that Context.
- Unbound: `/ImportName(...)`.
- Keep the entity key and operation parameters separate: put the key in `entity` and operation parameters in `parameters`. `undefined` parameter values are skipped; `null` is sent.
- Each call gets a fresh binding, so parallel invokes of the same operation do not collide.

### `EntityTarget` vs `Context`

`entity` is either an `EntityTarget` or a V4 `Context` that has already been read.

- An **`EntityTarget`** binds absolutely. There is no extra GET, and no `If-Match` header is sent.
- A **`Context`** binds relatively. UI5 sends its ETag as `If-Match`, and an action returning the same entity may yield a return value context that the helper reads the result from. Pass a `Context` when the backend requires ETags (for example, a RAP service answering 428 Precondition Required). UI5 may patch that `Context` in place with the action result. The helper never destroys it.
- On `invoke()`, pass `ignoreETag: true` on a bound action targeting a `Context` with an `@odata.etag` to send `If-Match: *` instead of the entity's ETag. Pass `onStrictHandlingFailed: (messages) => Promise<boolean>` for SAP RAP `Prefer: handling=strict` 412 warning-confirmation flows. Use `getModel()` to access the wrapped V4 `ODataModel` directly.

### Result shapes

`requestObject` and `requestList` resolve with clones of the entity data. For `invoke`, UI5 wraps primitive, enum (`EnumType`), and collection results in `{ value }`. The helper reads the operation's `<ReturnType>` from `$metadata` and unwraps them:

| Operation return type          | Result                                           |
| ------------------------------ | ------------------------------------------------ |
| Entity or complex type         | The object itself                                |
| Primitive or enum (`EnumType`) | The value (`42` or `"Open"`, not `{ value: … }`) |
| Collection                     | The array                                        |
| None (the backend answers 204) | `{}`                                             |

`parse` receives the unwrapped result, for example `parse: z.number()` for a primitive.

### Parse contract

`parse` works the same way as on `ODataV2ModelPromisifier` (see above and [Validation and typing at boundaries](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/boundaries-and-scope.md)). A Standard Schema is validated and rejects with `SchemaValidationError`. A function's return value is used and its throw becomes the rejection. Without `parse`, the result is `unknown` (`unknown[]` for `requestList`). Both helpers re-export `Parser`, `ParserOutput`, and `SchemaValidationError` from `odata/Parse`, so one `instanceof` check covers both and a V4-only app never loads the V2 promisifier.

### Batch pattern

Only `invoke` takes a `groupId`. To send several operations in one `$batch`, start the calls on an application group, then submit that group through the helper:

```ts
const calls = [
	helper.invoke(NS + ".ConfirmWarehouseTaskProduct", {
		entity: taskA,
		parameters,
		groupId: "confirmBatch",
	}),
	helper.invoke(NS + ".ConfirmWarehouseTaskProduct", {
		entity: taskB,
		parameters,
		groupId: "confirmBatch",
	}),
];
try {
	await helper.submitBatch("confirmBatch");
	const results = await Promise.all(calls);
} catch (err) {
	if (err instanceof AggregateError) {
		// err.errors holds the original rejection of each failed call, in call order.
	}
}
```

- `submitBatch` waits until every pending helper `invoke` in that group has enqueued its request. You can call it right after starting the invokes, even before `$metadata` loads. It then calls `model.submitBatch` and resolves when all those calls succeed.
- `submitBatch` rejects with the UI5 error if the whole `$batch` fails, or with an `AggregateError` of the failed calls. It attaches handlers to those calls' promises, so leaving them unawaited after it rejects raises no unhandled rejection. Each call's own promise still rejects with the same error object.
- Only calls still pending when `submitBatch` runs are included in the `AggregateError`. A call that already failed earlier (for example, with an incomplete key) is not included. If your code does other work between starting calls and submitting, handle each call's own promise too. A call left unsettled by a previous submit is aggregated again.
- An `invoke` without `groupId` runs on the parent Context's group (for a `Context` `entity`) or the model's group. The helper records that effective group, so `submitBatch` of that group covers the call.
- Do not `await` a call on an application group before submitting the group: it settles only after the submit, so the code deadlocks.
- Reads are not batched. They take no `groupId` and use the model's default group.
- Other requests in the group (control PATCHes, `create`) are submitted too, but report only through their own promises and Messaging.

### Which errors are already in Messaging

The helper passes UI5 errors through unchanged. There is no V2-style error envelope. The V4 model reports backend errors to `sap.ui.core.Messaging` itself before the caller's promise rejects.

| Rejection                                                                                                          | In Messaging?                |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| Backend or HTTP failure of a read or an invoke, `canceled` falsy                                                   | **Yes**                      |
| A whole failed `$batch` from `submitBatch`                                                                         | **Yes**                      |
| `AggregateError` from `submitBatch`                                                                                | Per member, as in this table |
| `err.canceled` truthy                                                                                              | No (debug log only)          |
| `SchemaValidationError`, or the throw of a function parser                                                         | No                           |
| Input-contract and operation-lookup errors (`ODataV4ModelHelper.<method>: …`), including truncated list reads      | No                           |
| Destroyed errors (message includes `destroyed`)                                                                    | No                           |
| Metadata failures of `requestKeyPredicate` or the operation lookup (metadata not loadable, unknown entity set)     | No                           |
| UI5 synchronous throws (suspended binding, invalid group, transient parent, `$direct`, unsupported operation mode) | No                           |

With [`MessageHandler.attachToModel`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/messaging.md#attaching-to-a-messageprocessor) on the V4 model, the rows marked **Yes** are already shown, so do not show a second MessageBox for them. Show one for the rest.

### `destroy()`

`destroy()` rejects every in-flight helper call with an error whose message includes `destroyed`, and rejects later calls immediately. It does not cancel queued or sent requests because UI5 has no public API for that. An invoke parked on an application group is still sent by any later `model.submitBatch` of that group. Do not treat the rejection as "did not run", and do not retry a non-idempotent action because of it. Each call destroys its own binding once UI5 settles. This matters only when the model outlives the helper. In a component, both share the same teardown.

### Ceilings

- `@odata.nextLink` is not followed. A `requestList` with the default `length` that the server pages rejects with `server-driven paging truncated …` instead of returning a short result. Pass `start` and `length` to page explicitly.
- The default `length` is `Infinity`, not the model's size limit of 100. `length` must be `> 0`: UI5 would silently turn `0` into the size limit.
- `filters` and `sorters` require `operationMode: Server` on the model or `$$operationMode` in `parameters`. Otherwise, UI5 throws `Unsupported operation mode`. When combined with `$filter` or `$orderby` in `parameters`, UI5 merges them. UI5 disallows `$top` and `$skip` in `parameters` (use `start` and `length` instead).
- Reads use the model's default group. On a model whose default group is an application group, reads wait for an external submit. Use a `$auto` or `$direct` model for helper reads.
- UI5 silently drops operation parameters the operation does not declare. Check the request body in the network tab.
- With `autoExpandSelect`, pass an explicit `$select`.
- An invoke on an application group that is never submitted keeps its binding (and its queued request) until the model is destroyed.

### Not included, and why

| Not included                       | Why                                                                                                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `groupId` on reads (batched reads) | UI5 reads take their group lock only after an await, so `submitBatch` cannot wait for them: the batch could go out without the read, which would then wait for a submit that never comes. |
| Loading the ETag internally        | It needs an extra read first, and on an application group that read waits for the very submit the caller is about to make. Pass an already-read V4 `Context` as `entity` instead.         |
| `$stream` group on `invoke`        | UI5 resolves a raw response there, not an OData value. `invoke` rejects it whether passed as `groupId` or inherited from a Context `entity`.                                              |

## `ODataErrorParser`

Stateless helper module (`ui5/misc/util/odata/ODataErrorParser`) for normalizing OData errors into structured `ODataErrorMessage[]` entries or joined text. It parses SAP Gateway V2 (`error.innererror.errordetails` JSON/XML) and V4 (`error.details`, `@SAP__common.numericSeverity`) error envelopes, `AggregateError` rejections from `ODataV4ModelHelper#submitBatch`, and plain `Error` objects:

```ts
import {
	extractODataErrorMessages,
	extractODataErrorText,
} from "ui5/misc/util/odata/ODataErrorParser";

// Structured entries (message, code, severity, target)
const messages = extractODataErrorMessages(error);

// Directly usable in ActionState.getErrorText (returns undefined when empty;
// passing `{ fallback: "..." }` narrows the return type to `string`)
const text = extractODataErrorText(error);
```

Top-level vs. detail extraction rules:

- **V2 JSON (`error.innererror.errordetails`) and V2 XML (`<errordetail>`):** When one or more detail entries exist, they replace the generic top-level `error.message`. When details are absent or empty, the top-level message is returned.
- **V4 (`error.details`):** The top-level `error.message` is kept alongside `error.details` and deduplicated by `(message, target)` (merging metadata onto the kept entry).
