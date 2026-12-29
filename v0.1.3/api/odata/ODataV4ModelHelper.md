# `ui5/misc/util/odata/ODataV4ModelHelper`

Source: [`packages/lib/src/odata/ODataV4ModelHelper.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/odata/ODataV4ModelHelper.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/ODataV4ModelHelper)

```ts
import ODataV4ModelHelper, {
	type EntityKey,
	type EntityTarget,
	type InvokeOptions,
	type Parser,
	type ParserOutput,
	type RequestListOptions,
	/* ... */
} from "ui5/misc/util/odata/ODataV4ModelHelper";
```

#### `ODataV4ModelHelper` (class, default export, @since 0.1.0)

Promise-first helper around an OData V4 `ODataModel` for freestyle controllers: one-shot entity and list reads, bound and unbound operations, and batch submission with per-call failure aggregation.

Extends: `sap.ui.base.Object`

Constructor: `new ODataV4ModelHelper(model: ODataModel): ODataV4ModelHelper`

- `model`: - The OData V4 model to wrap

Methods:

- `getModel(): ODataModel` — Returns the underlying OData V4 model.
  - Returns: The wrapped OData V4 model
- `requestObject<P extends Parser>(target: string | EntityTarget, options: Omit<RequestObjectOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `requestObject(target: string | EntityTarget, options?: RequestObjectOptions): Promise<unknown>` · `requestObject(target: string | EntityTarget, options?: Omit<RequestObjectOptions, "parse"> & {
    parse?: Parser;
}): Promise<unknown>` — One-shot entity read. Resolves the cloned entity data, checked by `parse`.
  - `target`: - An absolute entity path, or an entity set plus its key
  - `options`: - Binding parameters and the `parse` step
  - Returns: A promise resolving with the parsed entity
- `requestList<P extends Parser>(path: string, options: Omit<RequestListOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `requestList(path: string, options?: RequestListOptions): Promise<unknown[]>` · `requestList(path: string, options?: Omit<RequestListOptions, "parse"> & {
    parse?: Parser;
}): Promise<unknown>` — One-shot collection read. `parse` receives the whole row array (use `z.array(Row)`).
  - `path`: - An absolute collection path
  - `options`: - Binding parameters, filters, sorters, paging and the `parse` step
  - Returns: A promise resolving with the parsed rows
- `invoke<P extends Parser>(operation: string, options: Omit<InvokeOptions, "parse"> & {
    parse: P;
}): Promise<ParserOutput<P>>` · `invoke(operation: string, options?: InvokeOptions): Promise<unknown>` · `invoke(operation: string, options?: Omit<InvokeOptions, "parse"> & {
    parse?: Parser;
}): Promise<unknown>` — Invokes an action or function after looking it up in $metadata.
  - `operation`: - Import name (unbound), or plain or namespace-qualified name (bound)
  - `options`: - Bound entity, operation parameters, group and the `parse` step
  - Returns: A promise resolving with the parsed result
- `submitBatch(groupId: string): Promise<void>` — Submits an application group and reports every helper call in it.
  - `groupId`: - The application group to submit
  - Returns: A promise that resolves when every covered call succeeded. It rejects with UI5's error when the whole $batch fails, otherwise with an `AggregateError` of the failed calls' reasons, and with a "destroyed" error when `destroy()` runs before the batch settles.
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this helper.
  - Returns: `true` once `destroy()` was called
- `destroy(): void` — Idempotent. Rejects in-flight helper calls. Does not cancel queued or sent requests: an invoke parked on an application group is still sent by any later `model.submitBatch` of that group. Never destroys the model. Each call's binding is destroyed by that call once UI5 settles.

#### `EntityKey` (type, named export, type-only import, @since 0.1.0)

Key property values of an entity, in OData JSON format: `Edm.Int64`, `Edm.Decimal` and `Edm.Guid` values are strings.

```ts
type EntityKey = Record<string, string | number | boolean>;
```

#### `EntityTarget` (interface, named export, type-only import, @since 0.1.0)

An entity addressed by its entity set and complete key.

Members: `entitySet: string`, `key: EntityKey`

#### `InvokeOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `ODataV4ModelHelper#invoke`.

Members: `entity?: EntityTarget | Context | undefined`, `parameters?: Record<string, unknown> | undefined`, `groupId?: string | undefined`, `ignoreETag?: boolean | undefined`, `onStrictHandlingFailed?: ((messages: Message[]) => Promise<boolean>) | undefined`, `parse?: undefined`

#### `Parser` (type, named export, type-only import, @since 0.1.0)

Turns an untyped response into a typed value. Either a Standard Schema, or a function that returns the value or throws. A function can also be an explicit unchecked cast, `(data) => data as Order`, which keeps the assertion visible at the call site.

Re-exported from [`ui5/misc/util/odata/Parse`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse.md).

#### `ParserOutput<P>` (type, named export, type-only import, @since 0.1.0)

The type a `Parser` produces. The Standard Schema branch is checked first because some schemas (ArkType) are also callable. Async function parsers are unwrapped via `Awaited<O>`.

Re-exported from [`ui5/misc/util/odata/Parse`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse.md).

#### `RequestListOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `ODataV4ModelHelper#requestList`. Reads run on the model's default group, as for `RequestObjectOptions`.

Members: `parameters?: BindListParameters | undefined`, `filters?: Filter[] | Filter | undefined`, `sorters?: Sorter[] | Sorter | undefined`, `start?: number | undefined`, `length?: number | undefined`, `parse?: undefined`

#### `RequestObjectOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `ODataV4ModelHelper#requestObject`.

Members: `parameters?: BindContextParameters | undefined`, `parse?: undefined`

#### `SchemaValidationError` (class, named export, @since 0.1.0)

Rejection reason when a Standard Schema reports issues.

Re-exported from [`ui5/misc/util/odata/Parse`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/odata/Parse.md).
