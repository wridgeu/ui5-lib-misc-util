> [Docs](../README.md) › Modules › `odata`

# odata

> API reference below. For consumer recipes (promisified V2 CRUD against a mockserver, `callFunction` with a parent-LOCK rejection path, V4 reads with a composite key, a V4 list with a filter, V4 bound actions with key and parameters, a V4 batch with `AggregateError`, dispatcher-into-DialogManager, V2 `bindableResponseHeaders`, V2/V4 Layer C synthesis, `ControlMessageProcessor` client-side validation) see [Recipes: odata](../recipes/odata.md).

`ODataV2ModelPromisifier` is a Promise-based wrapper for the OData V2 model's callback-based API. For OData V4 models, use [`ODataV4ModelHelper`](#odatav4modelhelper) from the same module. To refresh bindings from WebSocket push events, see [websocket § Bridging push events to OData bindings](websocket.md#bridging-push-events-to-odata-bindings).

```typescript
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
	.read("/Products('P-123')", { parse: (data) => data as IProduct });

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

`read`, `create`, `update`, `callFunction`, and `callFunctionWithContext` take an optional `parse` in their parameter bag, and their result type is inferred from it. A [Standard Schema](../getting-started/boundaries-and-scope.md#schema-validation-at-boundaries) is validated (asynchronous ones are awaited) and rejects with `SchemaValidationError`, whose `issues` array carries the validator's findings. A function's return value is used as is, and whatever it throws becomes the rejection. The library takes no validator dependency. It types `parse` against [`@standard-schema/spec`](https://www.npmjs.com/package/@standard-schema/spec), a types-only package that loads nothing at runtime, so any conformant validator works.

| Method                                                                                                                      | Resolves with                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read(path, { urlParameters?, filters?, sorters?, headers?, groupId?, context?, updateAggregatedMessages?, parse? })`       | The entity, or `{ results }` for an entity set.                                                                                                           |
| `create(path, data, { urlParameters?, groupId?, headers?, refreshAfterChange?, changeSetId?, context?, parse? })`           | The created entity.                                                                                                                                       |
| `update(path, data, { ...create options, eTag?, parse? })`                                                                  | The response data. `eTag` is sent as `If-Match`.                                                                                                          |
| `remove(path, { ...create options, eTag? })`                                                                                | `void`. `eTag` is sent as `If-Match`.                                                                                                                     |
| `callFunction(name, { httpMethod?, urlParameters?, groupId?, headers?, eTag?, refreshAfterChange?, changeSetId?, parse? })` | The function import result. `httpMethod` defaults to `GET`.                                                                                               |
| `callFunctionWithContext(name, { ...callFunction options })`                                                                | `{ result, context }`: the result plus the function-import `Context`, whose returned entity binds at `context.getPath() + "/$result"`.                    |
| `createKey(...)`                                                                                                            | Synchronous. Forwards to the model's `createKey`.                                                                                                         |
| `getModel()`                                                                                                                | Synchronous. The wrapped V2 model.                                                                                                                        |
| `destroy()`                                                                                                                 | Idempotent. Rejects in-flight calls with an `Error` naming the destroy, aborts their requests and removes the out-of-order batching group from the model. |

Rejections are `Error` instances carrying the `V2ODataError` fields (`message`, `statusCode`, `statusText`, `responseText`, `headers`); V2 delivers `statusCode` as a string inside a `$batch` and as a number otherwise, so compare with `Number(statusCode)`. Every call waits for `metadataLoaded(true)` and rejects if `$metadata` fails to load. A function name must start with `/`; without it both function calls reject before any request, naming the missing slash, as they do when no function import in `$metadata` matches the name and HTTP method.

A `groupId` of `ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING` puts a function call on a deferred group the constructor registers on the model, and the helper submits that group right after queuing the call, so the call runs immediately and outside the default batch order.

Its tests run a real V2 `ODataModel` against the published V2 `$metadata` of [Northwind](https://services.odata.org/V2/Northwind/Northwind.svc/$metadata) and [OData.svc](https://services.odata.org/V2/OData/OData.svc/$metadata), kept unchanged in [`test/qunit/odata/fixtures`](../../packages/lib/test/qunit/odata/fixtures), so key building and function-import lookup run through UI5's own metadata handling.

## `ODataV4ModelHelper`

> Consumer recipes (read with a composite key, list with a filter, bound actions, Lock/Unlock, batch with `AggregateError`): [Recipes: odata](../recipes/odata.md#recipe-v4-read-with-a-composite-key-and-parse).

Promise-first helper around a `sap.ui.model.odata.v4.ODataModel` for freestyle controllers. The V4 model has no model-level read (`ODataModel#getObject` throws), so every read goes through a binding, and a binding must be destroyed or it lives as long as the model. It must also not be destroyed before its request settles, because that cancels the read. The helper does this for you: each data call creates its own binding, awaits UI5, reads plain data, destroys the binding in `finally` once UI5 has settled, and passes the result through an optional `parse` step.

The helper wraps the model by composition and never destroys it. It is component-scoped, like `ODataV2ModelPromisifier`:

```typescript
import ODataV4ModelHelper from "ui5/misc/util/odata/ODataV4ModelHelper";
import type V4ODataModel from "sap/ui/model/odata/v4/ODataModel";

// In Component.init()
this.odataV4Helper = new ODataV4ModelHelper(this.getModel("v4") as V4ODataModel);

// In Component.exit()
this.odataV4Helper.destroy();
```

| Method                                                                            | Resolves with                                                                                                                                                             |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `requestObject(target, { parameters?, parse? })`                                  | One entity, read once. `target` is an absolute path (`"/Set(...)"`) or an `EntityTarget`.                                                                                 |
| `requestList(path, { parameters?, filters?, sorters?, start?, length?, parse? })` | The rows of a collection, read once, as plain objects. `parse` receives the whole array (`z.array(Row)`).                                                                 |
| `invoke(operation, { entity?, parameters?, groupId?, parse? })`                   | The result of a bound (with `entity`) or unbound (without) action or function, looked up in `$metadata`; primitive and collection results are unwrapped from `{ value }`. |
| `submitBatch(groupId)`                                                            | `void` once every helper `invoke` pending in that group succeeded. Rejects with an `AggregateError` otherwise.                                                            |
| `destroy()`                                                                       | Idempotent. Rejects in-flight helper calls. Never destroys the model.                                                                                                     |

`parameters` on the reads are the binding parameters (`$select`, `$expand`, `$orderby`, `$filter`, `$$operationMode`, custom query options); `$$groupId` is not supported. On `invoke`, `parameters` are the operation parameters. The module also exports `EntityTarget` (`{ entitySet, key }`, with `entitySet` written without a leading `/`), `EntityKey`, the option types `RequestObjectOptions`, `RequestListOptions` and `InvokeOptions`, `SchemaValidationError`, `Parser` and `ParserOutput`. Import `StandardSchemaV1` from `@standard-schema/spec`.

An `EntityTarget` gives the entity set and its complete key, in OData JSON format (`Edm.Int64`, `Edm.Decimal` and `Edm.Guid` as strings). The helper builds the key predicate with `ODataModel#requestKeyPredicate`, which reads the key types from `$metadata` and formats and encodes each value, so keys are never quoted by hand. An incomplete key rejects with `ODataV4ModelHelper.<method>: incomplete key for <entitySet>`.

### Reading `$metadata` for operation names

Before every call the helper looks the operation up in the loaded `$metadata` (`ODataMetaModel#requestData` / `#requestObject`; the metadata is cached, so only the first call fetches it).

- **Bound** operations (`IsBound="true"`) take the `Name` of the `<Action>` or `<Function>`, plain (`"ConfirmWarehouseTaskProduct"`) or namespace-qualified (the `Namespace` of the `<Schema>`, then `.`, then the `Name`). A plain name is matched against the operations whose binding parameter, the first `<Parameter>`, has the entity's type; exactly one must match, else the call rejects and names the candidates. The other `<Parameter>`s go into `parameters`.
- **The qualified name is the escape hatch.** It skips the search by name entirely, so pass it when the plain name is ambiguous, when the search does not find the operation, or when the operation comes from a referenced service (`requestData` lists only the documents loaded so far, while a qualified name is loaded on demand).
- Either way, the overload must be bound to exactly the entity's type. That is the rule UI5 applies itself (`ODataMetaModel`, unchanged from 1.71 to 1.152): an operation bound to a base type does not match a derived type, so relaxing the check would only defer the failure to UI5.
- A plain name, once resolved, is cached per helper instance by entity type and name, so the search runs once. Failed lookups are not cached.
- **Unbound** operations take the `Name` of the `<ActionImport>` or `<FunctionImport>` in the `<EntityContainer>`, not the qualified name of the action it points to.
- A qualified name uses the full `Namespace`, not the schema's `Alias`.

Worked example, from the demo's mock service ([`mockdata/v4/metadata.xml`](../../packages/demo-app/webapp/mockdata/v4/metadata.xml), trimmed):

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

```typescript
const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";

const task = await helper.invoke(NS + ".ConfirmWarehouseTaskProduct", {
	entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: "2000001" } },
	parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" },
	parse: Task,
});
```

`<ReturnType>` is an entity, so the result is the task object itself (see [result shapes](#result-shapes)).

The helper rejects before any request: an unbound name with `.`, an empty name or one containing `/` or `(`, a name with no match (or several) for the entity's type, a qualified name without an overload bound to that type, and an unknown import.

### OData versions and the reference services

The lookup reads the JSON that UI5's metamodel builds from `$metadata`, so it does not depend on the protocol version. Its tests run a real V4 `ODataModel` against the published `$metadata` of the OData.org reference services [TripPin](https://services.odata.org/TripPinRESTierService/$metadata), [Northwind](https://services.odata.org/V4/Northwind/Northwind.svc/$metadata) and [OData.svc](https://services.odata.org/V4/OData/OData.svc/$metadata), kept unchanged in [`test/qunit/odata/fixtures`](../../packages/lib/test/qunit/odata/fixtures). They cover bound and unbound actions and functions, primitive, entity, collection and missing return types, an operation reached through a navigation path, and typed and composite keys.

- **OData 4.0:** supported on the 1.127 baseline.
- **OData 4.01:** UI5 loads 4.01 `$metadata` only from 1.142 on, with `odataVersion: "4.01"` on the model; 1.127 rejects it ("Unsupported OData version"). The helper always sends qualified operation names. OData 4.01 lets a service _additionally_ accept unqualified names through `Core.DefaultNamespace` ([URL Conventions §4.5](https://docs.oasis-open.org/odata/odata/v4.01/odata-v4.01-part2-url-conventions.html)), so qualified names work against every 4.0 and 4.01 service.

### Path rules

- The helper appends `(...)`. Passing a trailing `(...)` yourself is tolerated.
- Bound with an `EntityTarget`: `/Set(key)/Namespace.Name(...)`, an absolute binding.
- Bound with a V4 `Context`: `Namespace.Name(...)`, relative to that Context.
- Unbound: `/ImportName(...)`.
- The entity key and the operation parameters are kept apart: the key goes into `entity`, the operation parameters into `parameters`. `undefined` parameter values are skipped; `null` is sent.
- Each call gets a fresh binding, so parallel invokes of the same operation do not collide.

### `EntityTarget` vs `Context`

`entity` is either an `EntityTarget` or a V4 `Context` that has already been read.

- An **`EntityTarget`** binds absolutely. There is no extra GET, and no `If-Match` header is sent.
- A **`Context`** binds relatively. UI5 sends its ETag as `If-Match`, and an action that returns the same entity may yield a return value context, which the helper reads the result from. Pass one when the backend requires ETags (for example a RAP service answering 428 Precondition Required). UI5 may patch that Context in place with the action result. The helper never destroys it.

### Result shapes

`requestObject` and `requestList` resolve with clones of the entity data. For `invoke`, UI5 wraps primitive and collection results in `{ value }`; the helper reads the operation's `<ReturnType>` from `$metadata` and unwraps them:

| Operation return type          | Result                                |
| ------------------------------ | ------------------------------------- |
| Entity or complex type         | The object itself                     |
| Primitive                      | The value (`42`, not `{ value: 42 }`) |
| Collection                     | The array                             |
| None (the backend answers 204) | `{}`                                  |

`parse` receives the unwrapped result, for example `parse: z.number()` for a primitive.

### Parse contract

`parse` works exactly as on `ODataV2ModelPromisifier` (see above and [Validation and typing at boundaries](../getting-started/boundaries-and-scope.md)): a Standard Schema is validated and rejects with `SchemaValidationError`, a function's return value is used and its throw becomes the rejection, and without `parse` the result is `unknown` (`unknown[]` for `requestList`). Both helpers take `Parser`, `ParserOutput` and `SchemaValidationError` from the module's shared `odata/Parse` file and re-export them, so one `instanceof` check covers both, and a V4-only app never loads the V2 promisifier.

### Batch pattern

Only `invoke` takes a `groupId`. To send several operations in one `$batch`, start the calls on an application group, then submit that group through the helper:

```typescript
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

- `submitBatch` waits until every helper `invoke` still pending in that group has enqueued its request, so it is safe to call right after starting the invokes, even before `$metadata` has loaded. It then calls `model.submitBatch` and resolves when all those calls succeed.
- It rejects with the UI5 error if the whole `$batch` fails, or with an `AggregateError` of the failed calls. `submitBatch` attaches handlers to those calls' promises, so after it rejects, leaving them unawaited raises no unhandled rejection. Each call's own promise still rejects with the same error object.
- Only calls still pending when `submitBatch` is called are in the `AggregateError`. A call that already failed before (for example with an incomplete key) is not; if your code does other work between starting calls and submitting, handle each call's own promise too. A call that a previous submit left unsettled is aggregated again.
- An `invoke` without `groupId` runs on the parent Context's group (for a `Context` `entity`) or the model's group. The helper records that effective group, so `submitBatch` of that group covers the call.
- Do not `await` a call on an application group before submitting the group: it settles only after the submit, so the code deadlocks.
- Reads are not batched. They take no `groupId` and use the model's default group.
- Other requests in the group (control PATCHes, `create`) are submitted too, but report only through their own promises and Messaging.

### Which errors are already in Messaging

The helper passes UI5 errors through unchanged; there is no V2-style error envelope. The V4 model reports backend errors to `sap.ui.core.Messaging` itself, before the caller's promise rejects.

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

With [`MessageHandler.attachToModel`](messaging.md#attaching-to-a-messageprocessor) on the V4 model, the rows marked **Yes** are already shown, so do not show a second MessageBox for them. Show one for the rest.

### `destroy()`

`destroy()` rejects every in-flight helper call with an error whose message includes `destroyed`, and rejects calls made afterwards immediately. It does not cancel queued or sent requests: UI5 has no public API for that, and an invoke parked on an application group is still sent by any later `model.submitBatch` of that group. So do not read the rejection as "did not run", and do not retry a non-idempotent action because of it. Each call's binding is destroyed by that call once UI5 settles. This only matters when the model outlives the helper; in the component case both go in the same teardown.

### Ceilings

- `@odata.nextLink` is not followed. A `requestList` with the default `length` that the server pages rejects with `server-driven paging truncated …` instead of resolving a short result; pass `start` and `length` to page explicitly.
- The default `length` is `Infinity`, not the model's size limit of 100. `length` must be `> 0`: UI5 would silently turn `0` into the size limit.
- `filters` and `sorters` need `operationMode: Server` on the model or `$$operationMode` in `parameters`; otherwise UI5 throws `Unsupported operation mode`.
- Reads use the model's default group. On a model whose default group is an application group, they wait for someone else's submit; use a `$auto` or `$direct` model for helper reads.
- UI5 silently drops operation parameters the operation does not declare. Check the request body in the network tab.
- With `autoExpandSelect`, pass an explicit `$select`.
- An invoke on an application group that is never submitted keeps its binding (and its queued request) until the model is destroyed.

### Not included, and why

| Not included                       | Why                                                                                                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `groupId` on reads (batched reads) | UI5 reads take their group lock only after an await, so `submitBatch` cannot wait for them: the batch could go out without the read, which would then wait for a submit that never comes. |
| Loading the ETag internally        | It needs an extra read first, and on an application group that read waits for the very submit the caller is about to make. Pass an already-read V4 `Context` as `entity` instead.         |
| `$stream` group on `invoke`        | UI5 resolves a raw response there, not an OData value. `invoke` rejects it whether passed as `groupId` or inherited from a Context `entity`.                                              |
