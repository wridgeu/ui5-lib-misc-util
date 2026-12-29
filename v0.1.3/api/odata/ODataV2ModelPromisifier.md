# `ui5/misc/util/odata/ODataV2ModelPromisifier`

Source: [`packages/lib/src/odata/ODataV2ModelPromisifier.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/odata/ODataV2ModelPromisifier.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataV2ModelPromisifier)

```ts
import ODataV2ModelPromisifier, {
	type CreateOptions,
	type FunctionOptions,
	HTTPMethod,
	type Parser,
	type ParserOutput,
	type ReadOptions,
	/* ... */
} from "ui5/misc/util/odata/ODataV2ModelPromisifier";
```

#### `ODataV2ModelPromisifier` (class, default export, @since 0.1.0)

Promise-based wrapper around OData V2 model operations (`read`, `create`, `update`, `remove`, `callFunction`, `callFunctionWithContext`, `submitChanges`). Converts the callback-style API into Promises for cleaner async/await usage.

Extends: `sap.ui.base.Object`

Constructor: `new ODataV2ModelPromisifier(model: ODataModel): ODataV2ModelPromisifier`

Creates a new promisifier wrapping the given OData V2 model. Registers the deferred batch group for out-of-order function imports.

- `model`: - The OData V2 model instance to wrap

Members: `static GROUP_ID_OUT_OF_ORDER_BATCHING: "OUT_OF_ORDER_BATCHING"`

Methods:

- `getModel(): ODataModel` — Returns the underlying OData V2 model.
  - Returns: The wrapped OData model
- `createKey(sCollection: string, oKeyProperties: object): string` — Forwards to the wrapped model's `createKey`. Equivalent to `this.getModel().createKey(...)`.
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this promisifier.
  - Returns: `true` once `destroy()` was called
- `destroy(): void` — Aborts in-flight requests and tears down the base object. The last wrapper removes the deferred group only if a wrapper had to register it. Groups supplied by the application remain registered. Idempotent. Pending Promises returned by this wrapper are rejected with an `Error` naming the destroy, so awaiting consumers unwind instead of hanging.
- `read<P extends Parser>(path: string, parameters: Omit<ReadOptions, "parse" | "includeResponse"> & {
    parse: P;
    includeResponse: true;
}): Promise<V2ResponseResult<ParserOutput<P>>>` · `read(path: string, parameters: Omit<ReadOptions, "includeResponse"> & {
    includeResponse: true;
}): Promise<V2ResponseResult<unknown>>` · `read<P extends Parser>(path: string, parameters: Omit<ReadOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `read(path: string, parameters?: ReadOptions): Promise<unknown>` · `read(path: string, parameters?: Omit<ReadOptions, "parse" | "includeResponse"> & {
    parse?: Parser;
    includeResponse?: boolean;
}): Promise<unknown>` — Reads data from the OData service and checks the response with `parse`.
  - `path`: - The OData entity path or entity-set path
  - `parameters`: - URL parameters, filters, sorters, optional `includeResponse`, and the `parse` step
  - Returns: A promise resolving with the parsed response, or `V2ResponseResult` when `includeResponse: true`
- `create<P extends Parser>(path: string, data: object, parameters: Omit<CreateOptions, "parse" | "includeResponse"> & {
    parse: P;
    includeResponse: true;
}): Promise<V2ResponseResult<ParserOutput<P>>>` · `create(path: string, data: object, parameters: Omit<CreateOptions, "includeResponse"> & {
    includeResponse: true;
}): Promise<V2ResponseResult<unknown>>` · `create<P extends Parser>(path: string, data: object, parameters: Omit<CreateOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `create(path: string, data: object, parameters?: CreateOptions): Promise<unknown>` · `create(path: string, data: object, parameters?: Omit<CreateOptions, "parse" | "includeResponse"> & {
    parse?: Parser;
    includeResponse?: boolean;
}): Promise<unknown>` — Creates a new entity in the OData service and checks the response with `parse`. The resolved type is inferred from `parse`; see `read` for how schemas and functions are applied.
  - `path`: - The OData entity set path (e.g. "/Products")
  - `data`: - The entity data to create
  - `parameters`: - URL parameters, group ID, optional `includeResponse`, and the `parse` step
  - Returns: A promise resolving with the parsed created entity, or `V2ResponseResult` when `includeResponse: true`
- `update<P extends Parser>(path: string, data: object, parameters: Omit<UpdateOptions, "parse" | "includeResponse"> & {
    parse: P;
    includeResponse: true;
}): Promise<V2ResponseResult<ParserOutput<P>>>` · `update(path: string, data: object, parameters: Omit<UpdateOptions, "includeResponse"> & {
    includeResponse: true;
}): Promise<V2ResponseResult<unknown>>` · `update<P extends Parser>(path: string, data: object, parameters: Omit<UpdateOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `update(path: string, data: object, parameters?: UpdateOptions): Promise<unknown>` · `update(path: string, data: object, parameters?: Omit<UpdateOptions, "parse" | "includeResponse"> & {
    parse?: Parser;
    includeResponse?: boolean;
}): Promise<unknown>` — Updates an existing entity in the OData service and checks the response with `parse`. The resolved type is inferred from `parse`; see `read` for how schemas and functions are applied.
  - `path`: - The entity path (e.g. "/Products('123')")
  - `data`: - The fields to update
  - `parameters`: - URL parameters, group ID, eTag, optional `includeResponse`, and the `parse` step
  - Returns: A promise resolving with the parsed response, or `V2ResponseResult` when `includeResponse: true`
- `remove(path: string, parameters: Omit<RemoveOptions, "includeResponse"> & {
    includeResponse: true;
}): Promise<V2ResponseResult<void>>` · `remove(path: string, parameters?: RemoveOptions): Promise<void>` · `remove(path: string, parameters?: Omit<RemoveOptions, "includeResponse"> & {
    includeResponse?: boolean;
}): Promise<void | V2ResponseResult<void>>` — Removes an entity from the OData service.
  - `path`: - The entity path (e.g. "/Products('123')")
  - `parameters`: - Optional URL parameters and group ID
  - Returns: A promise that resolves when the entity is deleted (or with `{ data: undefined, response }` when `includeResponse: true`)
- `callFunction<P extends Parser>(functionName: string, parameters: Omit<FunctionOptions, "parse" | "includeResponse"> & {
    parse: P;
    includeResponse: true;
}): Promise<V2ResponseResult<ParserOutput<P>>>` · `callFunction(functionName: string, parameters: Omit<FunctionOptions, "includeResponse"> & {
    includeResponse: true;
}): Promise<V2ResponseResult<unknown>>` · `callFunction<P extends Parser>(functionName: string, parameters: Omit<FunctionOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `callFunction(functionName: string, parameters?: FunctionOptions): Promise<unknown>` · `callFunction(functionName: string, parameters?: Omit<FunctionOptions, "parse" | "includeResponse"> & {
    parse?: Parser;
    includeResponse?: boolean;
}): Promise<unknown>` — Calls an OData function import and checks the result with `parse`. The resolved type is inferred from `parse`; see `read` for how schemas and functions are applied. When using the out-of-order batching group, automatically submits the deferred group so the call executes immediately.
  - `functionName`: - The function import name (e.g. "/GetPrice")
  - `parameters`: - HTTP method, URL parameters, group ID, optional `includeResponse`, and the `parse` step
  - Returns: A promise resolving with the parsed function import result (or `V2ResponseResult` when `includeResponse: true`). Also rejects when `functionName` lacks the leading slash or no function import in metadata matches the name and HTTP method.
- `callFunctionWithContext<P extends Parser>(functionName: string, parameters: Omit<FunctionOptions, "parse" | "includeResponse"> & {
    parse: P;
    includeResponse: true;
}): Promise<{
    result: ParserOutput<P>;
    context: Context;
    response: V2ODataResponse | undefined;
}>` · `callFunctionWithContext(functionName: string, parameters: Omit<FunctionOptions, "includeResponse"> & {
    includeResponse: true;
}): Promise<{
    result: unknown;
    context: Context;
    response: V2ODataResponse | undefined;
}>` · `callFunctionWithContext<P extends Parser>(functionName: string, parameters: Omit<FunctionOptions, "parse"> & {
    parse: P;
}): Promise<{
    result: ParserOutput<P>;
    context: Context;
}>` · `callFunctionWithContext(functionName: string, parameters?: FunctionOptions): Promise<{
    result: unknown;
    context: Context;
}>` · `callFunctionWithContext(functionName: string, parameters?: Omit<FunctionOptions, "parse" | "includeResponse"> & {
    parse?: Parser;
    includeResponse?: boolean;
}): Promise<{
    result: unknown;
    context: Context;
    response?: V2ODataResponse;
}>` — Calls an OData function import and returns both the response data and the function-import `Context` V2 creates for the call (V2's `contextCreated`). That context points at the call's parameters; the returned entity binds at `$result` relative to it.
  - `functionName`: - The function import name (e.g. "/CreateOrder")
  - `parameters`: - HTTP method, URL parameters, group ID, headers, eTag, optional `includeResponse`, and the `parse` step
  - Returns: A promise resolving with `{ result, context }` (or `{ result, context, response }` when `includeResponse: true`) once the backend responds; `result` is the parsed response data. Rejects on the function call's `error`, when the backend returns no entity, when `parse` fails, or when `contextCreated` rejects (no function import in metadata matches the name and HTTP method).
- `submitChanges<P extends Parser>(options: Omit<SubmitChangesOptions, "parse" | "includeResponse"> & {
    parse: P;
    includeResponse: true;
}): Promise<V2ResponseResult<ParserOutput<P>>>` · `submitChanges(options: Omit<SubmitChangesOptions, "includeResponse"> & {
    includeResponse: true;
}): Promise<V2ResponseResult<unknown>>` · `submitChanges<P extends Parser>(options: Omit<SubmitChangesOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `submitChanges(groupIdOrOptions?: string | SubmitChangesOptions): Promise<unknown>` · `submitChanges(groupIdOrOptions?: string | (Omit<SubmitChangesOptions, "parse" | "includeResponse"> & {
    parse?: Parser;
    includeResponse?: boolean;
})): Promise<unknown>` — Submits pending deferred changes on the wrapped V2 model as a Promise.
  - `groupIdOrOptions`: - Optional deferred group ID or options object
  - `options`: - Options including `groupId`, `parse`, and `includeResponse`
  - Returns: A promise resolving with the parsed batch response (and optional HTTP metadata)

#### `CreateOptions` (interface, named export, type-only import, @since 0.1.0)

Parameters for `create`. ETag is intentionally absent: POST has no `If-Match` semantics on a resource that does not yet exist. For optimistic-concurrency writes use `UpdateOptions` / `RemoveOptions`.

Members: `urlParameters?: Record<string, string> | undefined`, `groupId?: string | undefined`, `headers?: Record<string, string> | undefined`, `refreshAfterChange?: boolean | undefined`, `changeSetId?: string | undefined`, `context?: Context | undefined`, `parse?: undefined`, `includeResponse?: false | undefined`

#### `FunctionOptions` (interface, named export, type-only import, @since 0.1.0)

Parameters for OData function import calls.

Members: `httpMethod?: HTTPMethod | undefined`, `urlParameters?: Record<string, string> | undefined`, `groupId?: string | undefined`, `headers?: Record<string, string> | undefined`, `eTag?: string | undefined`, `refreshAfterChange?: boolean | undefined`, `changeSetId?: string | undefined`, `parse?: undefined`, `includeResponse?: false | undefined`

#### `HTTPMethod` (type, named export, @since 0.1.0)

HTTP methods supported by OData function imports.

Values: `DELETE`, `GET`, `PATCH`, `POST`, `PUT`

#### `Parser` (type, named export, type-only import, @since 0.1.0)

Turns an untyped response into a typed value. Either a Standard Schema, or a function that returns the value or throws. A function can also be an explicit unchecked cast, `(data) => data as Order`, which keeps the assertion visible at the call site.

Re-exported from [`ui5/misc/util/odata/Parse`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse.md).

#### `ParserOutput<P>` (type, named export, type-only import, @since 0.1.0)

The type a `Parser` produces. The Standard Schema branch is checked first because some schemas (ArkType) are also callable. Async function parsers are unwrapped via `Awaited<O>`.

Re-exported from [`ui5/misc/util/odata/Parse`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse.md).

#### `ReadOptions` (interface, named export, type-only import, @since 0.1.0)

Parameters for OData read operations.

Members: `urlParameters?: Record<string, string> | undefined`, `filters?: Filter[] | undefined`, `sorters?: Sorter[] | undefined`, `headers?: Record<string, string> | undefined`, `groupId?: string | undefined`, `context?: Context | undefined`, `updateAggregatedMessages?: boolean | undefined`, `parse?: undefined`, `includeResponse?: false | undefined`

#### `RemoveOptions` (type, named export, type-only import, @since 0.1.0)

Parameters for `remove`. Same shape as `UpdateOptions` without `parse`. `includeResponse?: false` pins the raw overload; pass `includeResponse: true` inline to select the `V2ResponseResult` overload on `ODataV2ModelPromisifier#remove`.

```ts
type RemoveOptions = Omit<UpdateOptions, "parse">;
```

#### `SchemaValidationError` (class, named export, @since 0.1.0)

Rejection reason when a Standard Schema reports issues.

Re-exported from [`ui5/misc/util/odata/Parse`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse.md).

#### `SubmitChangesOptions` (interface, named export, type-only import, @since 0.1.0)

Parameters for `ODataV2ModelPromisifier#submitChanges`.

Members: `groupId?: string | undefined`, `parse?: undefined`, `includeResponse?: false | undefined`

#### `UpdateOptions` (interface, named export, type-only import, @since 0.1.0)

Parameters for `update`. Includes `eTag` for optimistic concurrency: V2 sends it as `If-Match`, and the server rejects with 412 Precondition Failed if the entity changed since it was read. Avoid setting both `eTag` and `headers["If-Match"]` simultaneously.

Extends: [`CreateOptions`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataV2ModelPromisifier.md)

Members: `eTag?: string | undefined`

#### `V2ODataError` (interface, named export, type-only import, @since 0.1.0)

V2 error envelope delivered to `ODataModel.fnError` callbacks. Mirrors the shape that V2 `ODataModel` constructs from the underlying HTTP response. Consumers handling rejected wrapper Promises should narrow against this.

Extends: `Error`

Members: `message: string`, `statusCode?: string | number | undefined`, `statusText?: string | undefined`, `responseText?: string | undefined`, `headers?: Record<string, string> | undefined`

#### `V2ODataResponse` (interface, named export, type-only import, @since 0.1.0)

Raw HTTP response metadata delivered as the second argument to OData V2 `success(data, response)` callbacks (datajs response shape).

Members: `statusCode?: string | number | undefined`, `statusText?: string | undefined`, `headers?: Record<string, string> | undefined`, `body?: string | undefined`, `requestUri?: string | undefined`

#### `V2ResponseResult<T = unknown>` (interface, named export, type-only import, @since 0.1.0)

Envelope returned by `ODataV2ModelPromisifier` methods when `includeResponse: true` is passed.

Members: `data: T`, `response: V2ODataResponse | undefined`
