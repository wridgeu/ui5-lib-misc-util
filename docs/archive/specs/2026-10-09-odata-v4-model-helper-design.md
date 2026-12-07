---
status: implemented
date: 2026-10-09
shipped_in: PR#125
note: D2 (V4 imports the parse types from the V2 file) was replaced after shipping; both helpers now import them from odata/Parse.ts, so V4 no longer loads the V2 promisifier.
issues: [121]
---

# ODataV4ModelHelper: promise-first V4 calls for freestyle controllers

## Summary

Issue #121 asks for a helper in the `odata` module that turns the usual V4 controller chores into single awaited calls: one-shot reads, list reads, bound and unbound operations, and batch submission. Today each of these needs hand-written binding boilerplate.

`ODataV4ModelHelper` wraps a `sap.ui.model.odata.v4.ODataModel` by composition. It has three data methods (`requestObject`, `requestList`, `invoke`), plus `submitBatch` and `destroy`. Each data call:

- creates its own binding;
- awaits UI5;
- reads plain data;
- destroys the binding in `finally`, after UI5 has settled;
- passes the result through an optional `parse` step.

`parse` follows the same contract as `ODataV2ModelPromisifier` (PR #123): a Standard Schema or a function. With it the result is typed; without it the result is `unknown`. There are no return-only generics.

`invoke` looks each operation up in `$metadata`: bound operations may be named plainly, and primitive and collection results are unwrapped from `{ value }`. Reads always use the model's default group; only `invoke` takes a `groupId` and takes part in `submitBatch`. These choices are explained below.

Related: [2026-05-02-validate-module-decision.md](2026-05-02-validate-module-decision.md), which records the choice of Standard Schema as the boundary contract.

## Problem

All facts below were checked against the UI5 1.127.0 sources in the local cache, `~/.ui5/framework/packages/@openui5/sap.ui.core/1.127.0/src/sap/ui/model/odata/v4/` (written as `v4/` from here on), and against the 1.127.5 typings in `packages/lib/node_modules/@openui5/types` (the root `node_modules` copy is 1.140 and is not used).

1. **V4 has no model-level read.** `ODataModel#getObject` throws `"Unsupported operation: v4.ODataModel#getObject"` (`v4/ODataModel.js:2044-2045`). Every read in controller code must go through a binding.
2. **Bindings leak unless destroyed.** `bindingCreated` registers every binding on the model (`v4/ODataModel.js:820`), and only `bindingDestroyed` (`:834`) removes it. A one-shot binding that is never destroyed lives as long as the model.
3. **Destroying a binding too early cancels its read.** After `destroy()`, a pending read fails `checkSameCache` and rejects with `canceled = true` ("is ignoring response from inactive cache", `v4/ODataBinding.js:240-251`). Code must await first, then destroy.
4. **Destroying during a pending `invoke` is unsafe, for relative and absolute bindings.** `destroy()` sets `oContext = undefined` (`v4/ODataBinding.js:401-413`) and `oParameterContext = undefined` (`v4/ODataContextBinding.js:770-778`). Two places in `_invoke` dereference them after an await:
    - `:251` `if (that.bRelative && that.oContext.getBinding)` runs after the async metadata fetch, so a relative binding destroyed before metadata resolves throws a `TypeError`.
    - The rejection handler at `:264-265` calls `that.oParameterContext.getPath()`, so for any destroyed operation binding, absolute ones included, a backend error turns into a `TypeError`.

    (`handleOperationResult`'s `this.oContext.getValue()` at `:1159-1160` is safe: `isReturnValueLikeBindingParameter` returns `false` first when `oContext` is missing, `:1468`.) This is an inference from the code, not a reproduced crash.

5. **`execute` is deprecated.** `invoke` is `@since 1.123.0` (`v4/ODataContextBinding.js:1383-1385`). `execute` is the same function and has been `@deprecated As of version 1.123.0` (`:1439-1444`).
6. **The `(...)` suffix and naming rules are easy to get wrong.**
    - Bound operations take the namespace-qualified name: `/Set(key)/name.space.Action(...)`, or a relative `name.space.Action(...)` on a parent context.
    - Unbound operations are addressed by their EntityContainer import name: `/ImportName(...)`.
    - A wrong or missing namespace fails on the client with `"Unknown operation: …"` (`v4/ODataContextBinding.js:243`). Multiple overloads fail with `"Expected a single overload…"` (`:246`).
7. **`setParameter(name, undefined)` throws** `"Missing value for parameter: …"` (`v4/ODataContextBinding.js:1835-1845`).
8. **Two invokes on one binding throw.** Parallel POSTs on the same binding throw `"Parallel POST requests not allowed"` (`v4/lib/_Cache.js:4144`), so each invoke needs a fresh binding.
9. **Reading an operation result has rules.**
    - Read it with `binding.requestObject()`, which is `@since 1.69.0` (`v4/ODataContextBinding.js:1682-1688`).
    - If `invoke` resolves a return value context (RVC), that context "must be used instead of" the bound context (`:1352`).
    - Primitive results are wrapped as `{ value }` (`:1268-1272`). Collection results are `{ value: [...] }`, because that is the OData JSON format.
    - Operations without a return type answer 204, which the requestor turns into `undefined` (`v4/lib/_Requestor.js:2050`, "for 204 'No Content', vResponse === undefined"). The single cache stores and returns it unchanged (`v4/lib/_Cache.js:4097-4113`), so the result is `undefined`.
    - When a relative bound operation returns the same entity as its parent context, UI5 patches that parent context in place (`v4/ODataContextBinding.js:1159-1168`) and fires change on dependent bindings (`:227-230`, `:258`).
10. **List reads truncate silently.** `requestContexts(iStart = 0, iLength, sGroupId)` (`@since 1.70.0`, `v4/ODataListBinding.js:4036-4048`) runs `iLength ||= this.oModel.iSizeLimit`, so an omitted length **and `0`** both become the size limit (100 by default). `Infinity` is allowed. `@odata.nextLink` is not followed: with server-driven paging the cache is cut short (`v4/lib/_Cache.js:2935-2943`) and the promise resolves normally.
11. **List rows must be unwrapped before destroy.** Destroying the list binding destroys its contexts, and `Context#getObject` (`v4/Context.js:955`) then throws.
12. **`submitBatch` resolves on backend errors.**
    - `ODataModel#submitBatch` (`v4/ODataModel.js:2925-2939`) calls `checkBatchGroupId` synchronously, so it throws for `$direct` and invalid IDs (`:1327`). It then calls `addChangeSet` synchronously and sends the batch in a prerendering task.
    - The returned promise rejects only if the whole `$batch` fails. Per-request failures reject only the promise of that request.
    - `dataReceived` is only fired for GET requests (`v4/ODataModel.js:466`), so a `dataReceived` listener cannot catch failed actions.
13. **Backend errors are already reported to Messaging.** `ODataModel#reportError` (`v4/ODataModel.js:2491`) pushes them there before the caller's promise rejects. If the caller also shows a MessageBox, the error is reported twice. Canceled errors are the exception: `reportError` returns early for `canceled === "noDebugLog"` and only debug-logs `canceled` truthy (`:2494-2504`).
14. **Key predicates do not need hand-quoting.** `ODataModel#requestKeyPredicate(sMetaPath, oEntity)` is `@since 1.107.0` (`v4/ODataModel.js:2655-2657`) and returns `Promise<string | undefined>`. It reads the key types from metadata, formats and URI-encodes each value, and resolves `undefined` when a key property is missing. It is a plain request method (`_Helper.createRequestMethod`) and does not report to Messaging.
15. **Reads do not lock their group synchronously.** `invoke` takes a locked group lock synchronously (`v4/ODataContextBinding.js:1415-1416`). `Context#requestObject` goes through `fetchValue`, which creates its lock only inside `oCachePromise.then(...)` (`v4/ODataContextBinding.js:886-898`). `requestContexts` takes a locked lock only when `sGroupId` is passed (`v4/ODataListBinding.js:4049-4050`); otherwise `fetchContexts` falls back to an unlocked `this.lockGroup()` (`:1675-1676`). `_Requestor#submitBatch` waits only on locked group locks (`v4/lib/_Requestor.js:2179-2181`). So a batch submitted right after a read call on an application group can go out before the GET is enqueued.
16. **Filters and sorters need an operation mode.** `bindList` throws `"Unsupported operation mode"` when sorters or filters are passed and neither the model nor `$$operationMode` sets `operationMode: Server` (`v4/ODataListBinding.js:165-166`, `v4/ODataModel.js:297`). The demo model sets it (`packages/demo-app/webapp/manifest.json`, `v4` model settings).

The issue's own sample code shows the result of all this. It never destroys the binding. It races `void invoke()` against a read. It quotes keys by hand. It uses `createBindingContext` as the parent, which yields a base `sap.ui.model.Context`, so no `If-Match` is sent and no RVC is created (`v4/ODataContextBinding.js:251`, `:1468`).

## Decisions

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | **Return types come from a `parse` step, with the same contract as `ODataV2ModelPromisifier`.** The overloads are: with `parse: P`, the result is `Promise<ParserOutput<P>>`; without it, `Promise<unknown>` (`Promise<unknown[]>` for `requestList`). There are no return-only generics.                                                                                                                                                                                                                                                                       | This is the issue's acceptance criterion and is required by CLAUDE.md ("No return-only generics"). It is enforced by `npm run lint:generics` and by a `@ts-expect-error` test. The 1.127 typings type the V4 read results as `any`, so a checked parse is the only honest way to get a typed result.                                                                                                                                                                                                                                                                                             |
| D2  | **Parse types and `SchemaValidationError` are imported from `./ODataV2ModelPromisifier` and re-exported.** `runParser` (6 lines) is copied, not exported.                                                                                                                                                                                                                                                                                                                                                                                                       | Both helpers live in the same `odata` module, so the import does not cross module boundaries. Importing keeps a single `SchemaValidationError` class, so one consumer `instanceof` check catches errors from both helpers. A new `StandardSchema.ts` file would add a file and an import edge for no gain (CLAUDE.md §2).                                                                                                                                                                                                                                                                        |
| D3  | **Method renames:** `requestContext` becomes **`requestObject`**, and `executeAction` becomes **`invoke`**.                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The method destroys its binding, which also destroys the binding's contexts, so it can only return data. The new name matches `Context#requestObject`. `invoke` covers both actions and functions and follows UI5's own rename (since 1.123). This changes #121's accepted method names; see the acceptance-criteria mapping.                                                                                                                                                                                                                                                                    |
| D4  | **Operation lookup in `$metadata`.** Bound operations take a plain or a namespace-qualified name; a plain name is matched in `ODataMetaModel#requestData` (`@since 1.59.0`) against the operations bound to the entity's type (`/<EntitySet>/$Type`, or `getMetaPath` (`@since 1.63.0`) of a Context's path), and exactly one must match. Qualified names and unbound imports are read with `requestObject`, which loads cross-service references on demand. The helper strips a trailing `(...)`, appends `(...)`, and still rejects an unbound name with `.`. | Revised after review: a plain name is what callers know, and matching on the binding parameter's type resolves the overload ambiguity that had argued against it. Ambiguous or unknown names reject before any request and name the candidates; a qualified name stays the escape hatch for referenced services, which `requestData` lists only once loaded. The metadata is cached, so only the first call fetches it.                                                                                                                                                                          |
| D5  | **`{ value }` unwrapping from the return type.** The overload found by D4 carries `$ReturnType`; a primitive (`Edm.*`) or collection return is unwrapped from UI5's `{ value }`, entity and complex returns are left as they are.                                                                                                                                                                                                                                                                                                                               | Revised after review: with the overload's `$ReturnType` known, the wrapper is no longer ambiguous, so the helper can return what the operation actually returns, and `parse` describes that value.                                                                                                                                                                                                                                                                                                                                                                                               |
| D6  | **The bound target is `entity: EntityTarget \| V4 Context`.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | An `EntityTarget` builds an absolute path: simple, no extra GET, no `If-Match`. A V4 Context that has already been read binds relatively, which sends its ETag and allows an RVC. This covers the ETag case without a `loadETag` flag and without an internal parent GET, which would deadlock on API groups.                                                                                                                                                                                                                                                                                    |
| D7  | **Only `invoke` takes a `groupId`. `submitBatch(groupId)` gates on the pending invokes of that group and aggregates their failures.** It waits until each helper `invoke` still pending in that group when `submitBatch` is called has enqueued its UI5 request. It then submits and rejects with `AggregateError` if any of those calls fails. Reads take no `groupId` and are never gated or aggregated.                                                                                                                                                      | Helper invokes await `requestKeyPredicate` before they create a binding, so without the gate the batch could go out empty while the call stays parked forever. The gate is sound for `invoke` only, because `invoke` takes a locked group lock synchronously; reads do not (Problem 15), so batched reads would reintroduce that deadlock. #121 asks for batch failure reporting on operations only. Aggregating failures fixes the issue's complaint that `submitBatch` resolves even when requests fail. A caller-supplied promise list was rejected because it deadlocks for the same reason. |
| D8  | **`destroy()` rejects in-flight calls but does not destroy their bindings.** Each call's `finally` destroys its own binding once UI5 settles. The model is never destroyed. Queued or sent requests are not canceled.                                                                                                                                                                                                                                                                                                                                           | Destroying a binding during an in-flight `invoke` throws inside UI5 for relative bindings and turns backend errors into `TypeError`s for all bindings (Problem 4). HTTP requests cannot be aborted either way, and a call parked on an application group is still sent by any later `model.submitBatch` (`resetChanges` "does not reset the invocation of OData operations"). The component owns the model. This changes #121's "`destroy()` cleans up all in-flight bindings"; see the acceptance-criteria mapping.                                                                             |
| D9  | **`requestList` runs `parse` once, on the whole array.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | This matches V2, which validates the whole response. It also keeps the overload shape the same as the other methods. Issue paths carry the row index.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D10 | **Composition, not subclassing.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Composition keeps the helper from mutating the model. The issue's claim that subclassing breaks V4 binding state was not confirmed (`ODataModel` is a plain `Model.extend`), but composition is still the simpler contract.                                                                                                                                                                                                                                                                                                                                                                      |

## Acceptance-criteria mapping (#121)

| #121 criterion                                                                                           | Met by / changed by                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `requestContext` reads a single entity or executes a bound function; binding destroyed after settlement  | **Renamed** to `requestObject` (D3), reads only. Bound functions go through `invoke`. Destroy in `finally` after settlement: tests 5-6.                          |
| `executeAction` calls a bound or unbound action/function; resolves with the typed return value or `void` | **Renamed** to `invoke` (D3). Typed via `parse` (D1). Void operations resolve `undefined` (Problem 9): test 24.                                                  |
| `requestList` returns a typed array; inner context unwrapping is hidden                                  | `requestList` + `parse` on the array (D9); unwrapping before destroy: test 11.                                                                                   |
| `submitBatch` rejects if the backend returns an error inside the batch response                          | `submitBatch` rejects with `AggregateError` for failed helper `invoke`s pending in that group (D7). Other requests in the group are not aggregated. Tests 33-41. |
| `destroy()` cleans up all in-flight bindings                                                             | **Changed** (D8): `destroy()` rejects in-flight calls; each binding is destroyed by its own `finally` once UI5 settles. Tests 23, 42-44.                         |
| QUnit tests with a mock V4 model                                                                         | Test plan below.                                                                                                                                                 |
| Demo-app view wired to a mock V4 service                                                                 | Demo-app plan below.                                                                                                                                             |
| README section (lib API ref + demo-app recipe)                                                           | Docs plan below.                                                                                                                                                 |

**In the PR:** the PR description carries this table, so the renamed methods and the changed `destroy()` criterion are recorded where #121 is closed.

## Public API

File: `packages/lib/src/odata/ODataV4ModelHelper.ts`. Namespace `ui5.misc.util.odata`, `@since 0.1.0`, `export default ODataV4ModelHelper`. Do not change `library.ts` or `manifest.json`: the helper is not a control.

```ts
import BaseObject from "sap/ui/base/Object";
import type Filter from "sap/ui/model/Filter";
import type Sorter from "sap/ui/model/Sorter";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import { SchemaValidationError, type Parser, type ParserOutput } from "./ODataV2ModelPromisifier";

export { SchemaValidationError };
export type { Parser, ParserOutput } from "./ODataV2ModelPromisifier";

/** Key property values in OData JSON format (Edm.Int64 / Decimal / Guid as strings). */
export type EntityKey = Record<string, string | number | boolean>;

/** An entity addressed by entity set name (no leading "/") and its complete key. */
export interface EntityTarget {
	entitySet: string;
	key: EntityKey;
}

type BindContextParameters = Omit<
	NonNullable<Parameters<ODataModel["bindContext"]>[2]>,
	"$$groupId"
>;
type BindListParameters = Omit<NonNullable<Parameters<ODataModel["bindList"]>[4]>, "$$groupId">;

/** Reads use the model's default group. On an application (API) group they wait for a submit by someone else; use `$auto`/`$direct` models for helper reads. */
export interface RequestObjectOptions {
	/** Binding parameters ($select, $expand, custom query options). `$$groupId` is not supported. */
	parameters?: BindContextParameters;
}

export interface RequestListOptions {
	/** Binding parameters ($select, $expand, $orderby, $filter, $$operationMode, custom query options). `$$groupId` is not supported. */
	parameters?: BindListParameters;
	/** Needs `operationMode: Server` on the model or `$$operationMode` in `parameters`; UI5 throws otherwise. */
	filters?: Filter | Filter[];
	/** Same operation-mode requirement as `filters`. */
	sorters?: Sorter | Sorter[];
	/** First index. Default 0. */
	start?: number;
	/**
	 * Number of rows, > 0. Default `Infinity` (not the model size limit of 100).
	 * `@odata.nextLink` is not followed: a default (`Infinity`) read that the server pages rejects
	 * instead of resolving a short result. Pass `start`/`length` to page explicitly.
	 */
	length?: number;
}

/**
 * Without `entity` the operation is unbound and `operation` is the ActionImport/FunctionImport name.
 * With `entity` it is bound and `operation` is its plain or namespace-qualified name (D4).
 * A trailing "(...)" is optional; the helper adds it.
 * Deliberately not offered: bIgnoreETag, strict handling, bReplaceWithRVC, $$inheritExpandSelect,
 * binding parameters on the operation binding.
 */
export interface InvokeOptions {
	/**
	 * Binding parameter of a bound operation.
	 * EntityTarget: absolute path, no If-Match, no return value context.
	 * V4 Context (already read): relative binding, sends its ETag, may yield a return value context.
	 * Never destroyed by the helper; UI5 may patch it with the action result when the result is the same entity.
	 */
	entity?: EntityTarget | Context;
	/** Operation parameters, kept separate from the entity key. `undefined` values are skipped; `null` is sent. */
	parameters?: Record<string, unknown>;
	/**
	 * Passed to `invoke(groupId)`. When omitted, UI5 uses the parent Context's group for a Context `entity`,
	 * otherwise the model's group; the helper records that effective group, so `submitBatch` covers the call either way.
	 * On an API group the call settles only after `submitBatch(groupId)`.
	 */
	groupId?: string;
}

class ODataV4ModelHelper extends BaseObject {
	constructor(model: ODataModel);

	/** One-shot entity read. Resolves the cloned entity data. */
	requestObject<P extends Parser>(
		target: string | EntityTarget,
		options: RequestObjectOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/** Without `parse` the result is `unknown`. */
	requestObject(target: string | EntityTarget, options?: RequestObjectOptions): Promise<unknown>;

	/** One-shot collection read. `parse` receives the whole row array (use `z.array(Row)`). */
	requestList<P extends Parser>(
		path: string,
		options: RequestListOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/** Without `parse` the result is `unknown[]`. */
	requestList(path: string, options?: RequestListOptions): Promise<unknown[]>;

	/**
	 * Invokes an action or function. Resolves the result as UI5 delivers it: entity/complex as object,
	 * primitive/collection unwrapped from `{ value }` (D5), no return type (204) as `undefined`; a parse step sees `undefined`.
	 */
	invoke<P extends Parser>(
		operation: string,
		options: InvokeOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/** Without `parse` the result is `unknown`. */
	invoke(operation: string, options?: InvokeOptions): Promise<unknown>;

	/**
	 * Submits an application group. Waits until every helper `invoke` still pending in that group at this
	 * moment has enqueued its request, then calls `model.submitBatch`. Resolves when all those calls succeed.
	 * Rejects with the UI5 error if the whole $batch fails, or with an AggregateError of the failed calls.
	 * Not covered: helper calls that already settled before this call (they reject on their own promise),
	 * helper reads, and other requests in the group (control PATCHes, create), which are submitted but not aggregated.
	 */
	submitBatch(groupId: string): Promise<void>;

	/**
	 * Idempotent. Rejects in-flight helper calls. Does not cancel queued or sent requests: an invoke parked on
	 * an application group is still sent by any later `model.submitBatch` of that group. Never destroys the model.
	 */
	override destroy(): void;
}
```

Each data method has three signatures: typed overload, untyped overload, and implementation `(…, options?: XOptions & { parse?: Parser }): Promise<unknown>`. This is the V2 pattern exactly. There is no `getModel()`, because the owning component already holds the model.

### Input contract checks

All of these run before any binding is created and surface as rejections, never as synchronous throws:

| Check                                                                                           | Message (`Error`)                                                                                                                           |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| A string `target` or `path` that does not start with `/`                                        | `ODataV4ModelHelper.<method>: path must be absolute: <p>`                                                                                   |
| `parameters.$$groupId` set (runtime check for JavaScript callers; the types already exclude it) | `ODataV4ModelHelper.<method>: $$groupId is not supported; reads use the model's default group`                                              |
| `requestList` `length` given and not `> 0` (covers `0`, negatives, `NaN`)                       | `ODataV4ModelHelper.requestList: length must be > 0, got <length>`                                                                          |
| `requestKeyPredicate` resolves `undefined`                                                      | `ODataV4ModelHelper.<method>: incomplete key for <entitySet>: got [<Object.keys(key).join(", ")>]`                                          |
| `operation`, after stripping one trailing `(...)`, is empty or still contains `(` or `/`        | `ODataV4ModelHelper.invoke: invalid operation name '<op>'`                                                                                  |
| A plain bound name with no match, or several, for the entity's type                             | `ODataV4ModelHelper.invoke: no operation '<op>' bound to <type> …` / `'<op>' is ambiguous for <type>: <candidates> …`                       |
| A qualified bound name without an overload bound to the entity's type                           | `ODataV4ModelHelper.invoke: '<op>' has no overload bound to <type>`                                                                         |
| An unbound name that is no ActionImport/FunctionImport                                          | `ODataV4ModelHelper.invoke: no ActionImport or FunctionImport '<op>' in $metadata`                                                          |
| Unbound and the name contains `.`                                                               | `ODataV4ModelHelper.invoke: unbound operations are addressed by their ActionImport/FunctionImport name, not the qualified name, got '<op>'` |

## Exact UI5 calls per method

`model` is the wrapped V4 `ODataModel`. All work runs inside `async` functions, so UI5's synchronous throws (suspended binding, invalid group, transient parent, `$direct`, unsupported operation mode, invalid binding parameters) become rejections. The helper checks `_destroyed` after **every** `await` and before creating any binding. If the helper has been destroyed, the work stops and the outer promise has already been rejected by `destroy()`.

**Binding cleanup.** `bindContext`/`bindList` can themselves throw (Problem 16, parameter checks). The `try` starts only after the bind returns, or the `finally` uses `b?.destroy()`, so a bind-time throw rejects with the UI5 error unchanged instead of a `TypeError`.

### `_entityPath(target, method)` (private, async)

- **String target:** must start with `/`, then is used verbatim.
- **`EntityTarget`:** `"/" + entitySet + await model.requestKeyPredicate("/" + entitySet, key)`. If the predicate is `undefined`, fail with the incomplete-key error.

### `requestObject(target, options)`

1. Reject `parameters.$$groupId`. Then `path = await _entityPath(target, "requestObject")`, followed by a `_destroyed` check.
2. `b = model.bindContext(path, undefined, parameters)`.
3. `data = await b.getBoundContext().requestObject()` (`v4/Context.js:1569`; triggers the GET on the model's default group, the result is cloned).
4. `finally b?.destroy()`. This runs after the await, never before (Problem 3).
5. Return `data`. `_run` applies `parse`.

### `requestList(path, options)`

1. Validate `path` (leading `/`), reject `parameters.$$groupId`, and validate `length`.
2. `b = model.bindList(path, undefined, sorters, filters, parameters)`.
3. `ctxs = await b.requestContexts(start ?? 0, length ?? Infinity)`.
4. If `length` was omitted (`Infinity`) and `!b.isLengthFinal()`, reject with `ODataV4ModelHelper.requestList: server-driven paging truncated the result of <path> at <ctxs.length> rows; pass start/length to page`. Inferred from `v4/lib/_Cache.js:2935-2943` (a `nextLink` response shortens the cache without fixing the length); no mock service pages, so this is covered by a unit test only.
5. `rows = ctxs.map((c) => c.getObject())`. This must run **before** destroy (Problem 11).
6. `finally b?.destroy()`.
7. Return `rows`. `parse` receives the whole array.

### `invoke(operation, options)`

The call is registered with `groupId: options.groupId ?? model.getGroupId()` (the group an absolute binding without `$$groupId` uses, `v4/ODataBinding.js:811-815`).

1. `name = operation.replace(/\(\.\.\.\)$/, "")`, then run the name checks.
2. Build the path and parent:
    - **Unbound:** `path = "/" + name + "(...)"`, parent `undefined`.
    - **`EntityTarget`** (detected by `"entitySet" in entity`): `path = (await _entityPath(entity, "invoke")) + "/" + name + "(...)"`, then a `_destroyed` check.
    - **V4 Context:** `path = name + "(...)"`, parent `entity`.
3. `b = model.bindContext(path, parent)`. This is a fresh binding for every call (Problem 8).
4. **Context branch only:** `entry.groupId = options.groupId ?? b.getGroupId()`. A relative binding inherits the parent context's group (`v4/ODataBinding.js:811-815`), and `invoke` locks that group (`v4/ODataContextBinding.js:1415`, `v4/ODataBinding.js:1141`). `_run` calls `work` synchronously and this branch has no `await` before this point, so the entry carries the effective group before `invoke()` returns to the caller.
5. For each `[k, v]` of `parameters` where `v !== undefined`, call `b.setParameter(k, v)` (Problem 7).
6. `p = b.invoke(groupId)`. Then call `markQueued()`, then `rvc = await p` (`v4/ODataContextBinding.js:1385`).
7. `data = await (rvc ?? b).requestObject()`. Use the RVC when one exists (`:1352`). Read the data before destroy, because destroying `b` also destroys the RVC. A 204 operation resolves `undefined` here (Problem 9).
8. `finally b?.destroy()`. The caller's `entity` Context is never destroyed (UI5 may still patch it, Problem 9).
9. Return `data`.

### `submitBatch(groupId)`

```ts
async submitBatch(groupId: string): Promise<void> {
	if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
	const calls = [...this._pending].filter((e) => e.groupId === groupId);
	await Promise.all(calls.map((e) => e.queued)); // each UI5 request is enqueued (or the call already failed)
	if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
	const [batch, ...results] = await Promise.allSettled([
		(async () => this._model.submitBatch(groupId))(), // sync throw ($direct, invalid id) becomes a rejection; handlers still attach to every call
		...calls.map((e) => e.promise),
	]);
	if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
	if (batch.status === "rejected") throw batch.reason;
	const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason] : []));
	if (errors.length) {
		throw new AggregateError(errors, `ODataV4ModelHelper.submitBatch: ${errors.length} of ${calls.length} calls in group ${groupId} failed`);
	}
}
```

- **Why the gate.** `model.submitBatch` calls `addChangeSet` synchronously and sends the batch in a prerendering task (`v4/ODataModel.js:2925-2939`). `_Requestor#submitBatch` only waits for locked group locks that already exist (`v4/lib/_Requestor.js:2172-2185`), and UI5 creates the invoke's lock synchronously inside `invoke()`. A helper invoke that is still awaiting `requestKeyPredicate` has no lock yet. Without the gate, `helper.invoke(op, { entity, groupId: "g" }); helper.submitBatch("g")` would send an empty batch, and the invoke would stay parked on an API group forever. Reads are excluded because they never take a locked lock synchronously (Problem 15).
- **No unhandled rejections.** `allSettled` attaches handlers to every call promise in the snapshot, so a caller who only awaits `submitBatch` sees no unhandled rejections for those calls. Each call promise still rejects with its original error, and `AggregateError.errors` holds those same objects in call order.
- **Which calls are aggregated.** Only helper invokes still pending in that group when `submitBatch` is called. A call that already failed before that (for example an incomplete key, which settles after a few microtasks) is not in the snapshot: `submitBatch` does not report it, and the caller must handle that call's own promise. A call that a previous submit left unsettled is aggregated again; the docs state this.
- **Destroy while in flight.** The check after `allSettled` makes `submitBatch` reject with the destroyed error whenever `destroy()` ran during the submit, instead of an `AggregateError` of destroyed errors or the batch reason.
- **Other requests in the group.** Control PATCHes and `create` in the same group are submitted but report through their own promises and through Messaging.
- **Empty group.** With no helper calls in the group, the method just forwards `model.submitBatch`.

## Internals, lifecycle and destroy

```ts
type Pending = {
	label: string;
	groupId: string | undefined; // mutable: invoke's Context branch sets the inherited group
	promise: Promise<unknown>;
	queued: Promise<void>;
	reject(e: unknown): void;
	markQueued(): void;
};

private _pending = new Set<Pending>();
private _destroyed = false;

private _run(label: string, groupId: string | undefined, parse: Parser | undefined,
             work: (entry: Pending) => Promise<unknown>): Promise<unknown>
```

Reads register with `groupId: undefined`, so `submitBatch` never selects them.

**`_run`**

- If `_destroyed` is set, return `Promise.reject(new Error("ODataV4ModelHelper destroyed; rejected " + label))` without registering anything and without creating a binding.
- Otherwise, synchronously and before any `await`, create the outer promise and the `queued` promise, then add the entry to `_pending`.
- Call `work(entry)` synchronously. When work settles, check `_destroyed` first; if it is set, return (`destroy()` already rejected the call). Otherwise, if `parse` is set, run `await runParser(parse, data, label)`; then resolve.
- Rejections from `work` or `parse` reject the outer promise.
- The outer promise settles only once, through native `resolve`/`reject`: the first of success, failure or destroy wins.
- Every settle removes the entry from `_pending`.
- `queued` resolves on `markQueued()`, when `work` settles (success or failure), or on `destroy()`. It never stays pending.
- If `destroy()` runs while an async schema is validating, the call rejects with the destroyed error, the same as V2.

**`runParser`.** A verbatim copy of the async V2 function (`ODataV2ModelPromisifier.ts`, `runParser`). Not exported. The websocket copy is synchronous and is not reused.

**Labels:**

- `requestObject <path | entitySet>`
- `requestList <path>`
- `invoke <operation>`
- `submitBatch <groupId>`

**`destroyedError(label)`.** `new Error("ODataV4ModelHelper destroyed; rejected in-flight " + label + " (the request may still be sent)")`. A call made after destroy uses `"…destroyed; rejected " + label`. Tests check `.message.includes("destroyed")`. The wording avoids "aborted": an invoke parked on an application group is still sent by any later `model.submitBatch` of that group, so a caller must not treat the rejection as "did not run" and retry a non-idempotent action.

**`destroy()`**

1. If `_destroyed` is already set, return.
2. Set `_destroyed = true`.
3. Snapshot `_pending` and clear it. For each entry, call `markQueued()`, then `reject(destroyedError(label))`.
4. Call `super.destroy()`.
5. It does not destroy any binding, does not cancel queued requests, and never calls `model.destroy()`.

**Binding lifetime after destroy.** Each call's `finally` still destroys its binding once UI5 settles. An invoke queued on an application group that is never submitted keeps its binding until the model is destroyed. In the component case that happens in the same teardown, which also drops the queue. Mark this in the code:

`// ponytail: an unsubmitted API-group invoke keeps its binding (and its queued request) until model destroy; track bindings per group if this matters.`

**Ownership.** The helper is component-scoped. The `Component` creates it in `init()`, exposes it through `getODataV4Helper()`, and destroys it in `exit()` (CLAUDE.md "Component-scoped lifecycle").

**Complexity.** Keep every function at a complexity of 15 or less by splitting it into `_entityPath`, a module-level `operationName` (name checks), `_run`, one `work` closure per method (`invoke`'s builds the path and parent), and `submitBatch`.

## Error shapes

| Source                                                                                                                        | Rejection                                                                                                            | In Messaging?                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Helper input contract                                                                                                         | `Error("ODataV4ModelHelper.<method>: …")` (see the input contract checks)                                            | No                                                                                                   |
| UI5 synchronous throw (suspended binding, invalid group, transient parent, `$direct`, unsupported operation mode)             | The UI5 `Error`, unchanged                                                                                           | No                                                                                                   |
| `requestKeyPredicate` failure (metadata not loadable, unknown entity set)                                                     | The UI5 `Error`, unchanged                                                                                           | No (`createRequestMethod`, no `reportError`)                                                         |
| Backend/HTTP failure of an invoke or read, and invoke metadata errors (`Unknown operation`, overloads), with `canceled` falsy | The UI5 `Error`, unchanged (`status`, `error`). There is no V2-style envelope.                                       | **Yes**, through `reportError`. Callers that use `MessageHandler` must not show a second MessageBox. |
| Canceled (`canceled === true` or `"noDebugLog"`)                                                                              | The UI5 `Error`, unchanged                                                                                           | No (debug log only, `v4/ODataModel.js:2494-2504`)                                                    |
| Schema validation                                                                                                             | `SchemaValidationError(label, issues)`. It is the same class as V2's, so `instanceof` works with either import path. | No                                                                                                   |
| A function parser throws                                                                                                      | Whatever it threw                                                                                                    | No                                                                                                   |
| Helper destroyed                                                                                                              | `Error` whose message includes `destroyed`                                                                           | No                                                                                                   |
| `requestList` truncated by server-driven paging                                                                               | `Error("ODataV4ModelHelper.requestList: server-driven paging truncated …")`                                          | No                                                                                                   |
| `submitBatch`, whole `$batch` failed                                                                                          | The UI5 error, unchanged                                                                                             | Yes                                                                                                  |
| `submitBatch`, one or more helper calls failed                                                                                | `AggregateError` whose `.errors` are the original per-call rejections                                                | Per member, as above                                                                                 |

## Out of scope

Each item is added only when a real call site needs it.

| Not included                                                                        | Why                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Batched reads (`groupId` on `requestObject`/`requestList`)                          | Reads do not lock their group synchronously, so `submitBatch` cannot gate them (Problem 15, D7). #121 asks for batch failure reporting on operations only. If batched lists are needed later, pass the group as the third argument of `requestContexts(start, length, groupId)`, which locks synchronously; keep `requestObject` out of the gate. |
| Internal ETag read (`loadETag`)                                                     | It needs an extra GET that would deadlock on API groups. Pass a Context that has already been read instead (D6).                                                                                                                                                                                                                                  |
| `bIgnoreETag`, strict-handling callback, `bReplaceWithRVC`, `$$inheritExpandSelect` | These are list-UI and ETag features. Callers that need them use `model` directly.                                                                                                                                                                                                                                                                 |
| Binding parameters on the operation binding (`$select` on the return value)         | No call site needs them yet.                                                                                                                                                                                                                                                                                                                      |
| Returning Contexts                                                                  | The helper owns the binding and destroys it.                                                                                                                                                                                                                                                                                                      |
| `$count`, following `@odata.nextLink`                                               | UI5 `requestContexts` does not follow `nextLink`. The default `Infinity` read rejects on truncation; explicit paging is the caller's job.                                                                                                                                                                                                         |
| Canceling queued operations on `destroy()`                                          | UI5 has no public API for it (`resetChanges` excludes operations). Model destroy drops the queue.                                                                                                                                                                                                                                                 |
| create / update / delete / `requestSideEffects`                                     | These are already promise-based on V4 bindings and contexts (`ODataListBinding#create`, `Context#setProperty`, `ODataModel#delete`, `Context#requestSideEffects`).                                                                                                                                                                                |
| Retries, Messaging or MessageBox handling                                           | `MessageHandler.attachToModel` already handles these.                                                                                                                                                                                                                                                                                             |
| A `getModel()` accessor                                                             | The component already holds the model.                                                                                                                                                                                                                                                                                                            |
| Validation of unknown action parameter names                                        | UI5 drops them silently. Documented as a gotcha.                                                                                                                                                                                                                                                                                                  |

**Follow-up.** V2 `_gatedExec`, when called after destroy, never settles. This is noted for a separate issue and is not fixed in this PR.

## Test plan

**New file.** `packages/lib/test/qunit/odata/ODataV4ModelHelper.qunit.ts`.

Register it in both places:

- `packages/lib/test/qunit/testsuite.qunit.ts`, after the V2 entry: `"odata/ODataV4ModelHelper": { title: "QUnit Tests for ui5.misc.util.odata.ODataV4ModelHelper" }`.
- `packages/lib/test/wdio-qunit.conf.ts`.

**Rules (from memory notes).**

- Assert on primitives only, never on UI5 objects.
- Do not use `assert.rejects`; use `try { await …; assert.ok(false) } catch (e) { … }`.
- Every assertion must fail under the mutation named next to it. Prove this by running the suite against each mutation (stash/mutation run) before the PR.

### Mock (`makeMockModel(overrides)`, cast through `unknown`)

- A shared ordered **call log** of strings: `"keyPredicate"`, `"bindContext <path>"`, `"bindList <path>"`, `"setParameter <k>"`, `"invoke <groupId>"`, `"requestObject"`, `"requestContexts <start> <len>"`, `"getObject"`, `"destroy"`, `"submitBatch <groupId>"`.
- **`requestKeyPredicate(metaPath, key)`:** a controllable deferred, or a configured value.
- **`getGroupId()`** on the model: configurable, default `"$auto"`.
- **`bindContext(path, ctx, params)`** returns a binding, or throws a configured error:
    - it records `path`, `ctx === undefined`, and `JSON.stringify(params)`;
    - `getGroupId()` returns the parent context's `getGroupId()` when `ctx` is given, else the model's;
    - `setParameter` throws on `undefined`, as UI5 does;
    - `invoke(groupId)` returns a controllable deferred, which can resolve with a mock RVC whose `requestObject` returns a different value from the binding's own, or throw synchronously;
    - `requestObject()` and `getBoundContext().requestObject()` return a deferred. **If the binding is destroyed before the deferred settles, it rejects with `{ canceled: true }`**;
    - `destroy()` counts calls.
- **`bindList(path, ctx, sorters, filters, params)`:** throws a configured error, or returns a binding whose `requestContexts(start, length)` resolves contexts whose `getObject()` **throws after the binding is destroyed**, and whose `isLengthFinal()` is configurable (default `true`).
- **`submitBatch(groupId)`:** a deferred, or a configured synchronous throw.
- **`destroy()`** on the model is a counter that must stay 0.

### Cases (case: mutation it kills)

**requestObject**

1. `EntityTarget` gives `bindContext("/WarehouseOrder" + pred)`, with meta path `"/WarehouseOrder"`: kills a missing `/` or a wrong concatenation.
2. A string target is used verbatim. A relative string rejects with "absolute", and no `bindContext` is called: kills a dropped leading-`/` check.
3. `parameters.$select` passes through to `bindContext`. `parameters.$$groupId` (cast past the type) is rejected with "not supported" and no `bindContext` is called: kills dropped parameters or a dropped `$$groupId` check.
4. A predicate of `undefined` rejects with "incomplete key" listing the given keys, and no `bindContext` is called: kills a missing undefined check.
5. The binding is destroyed exactly once on success and once on backend rejection: kills a missing `finally`.
6. Destroy runs after the read settles: kills destroy before await, because the mock cancels.
7. A backend error passes through with identity, checked as `assert.ok(err === backendErr)`: kills wrapping.
8. Destroying the helper while `requestKeyPredicate` is pending: the call rejects with "destroyed", and after the predicate resolves `bindContext` is never called: kills the missing `_destroyed` check after await.
9. `bindContext` throws: the rejection is that error (`===`), not a `TypeError`: kills an unguarded `b.destroy()` in `finally`.

**requestList**

10. The default call is `requestContexts 0 Infinity`, and a custom start and length pass through: kills a default of 100 or of `undefined`.
11. Rows are unwrapped before destroy: kills mapping after destroy, because the mock throws.
12. `parse` receives the whole array (row count asserted inside a function parser): kills per-row parse.
13. Filters and sorters reach `bindList` arguments 3 and 4: kills dropped arguments.
14. `length: 0` and `length: -1` reject with "length must be > 0" and no `bindList` is called: kills a dropped length check.
15. Default length with `isLengthFinal()` false rejects with "truncated"; an explicit finite `length` with `isLengthFinal()` false resolves: kills a dropped truncation check and a check that ignores explicit lengths.
16. `bindList` throws (as for "Unsupported operation mode"): the rejection is that error (`===`): kills an unguarded `b.destroy()`.

**invoke**

17. Unbound gives `"/GetX(...)"` with no parent: kills a wrong unbound path.
18. A bound `EntityTarget` gives `"/WarehouseTask(…)/ns.ConfirmWarehouseTaskProduct(...)"`: kills a missing suffix or segment.
19. A bound Context gives the relative `"ns.Op(...)"` with that context as the second argument, and the context's own `destroy` counter stays 0: kills absolute-izing or destroying the caller's context.
20. `"ns.Op(...)"` as input is not doubled: kills a missing strip.
21. The name checks reject before `bindContext`: bound without `.`, unbound with `.`, an embedded `/` or `(`, and an empty name. Each asserts its own message hint: kills each removed check.
22. `setParameter` is called for each defined parameter. An `undefined` value is skipped and `null` is sent. Parameters never appear in the path: kills the key/parameter mix-up and the missing undefined filter.
23. With `invoke` in flight, helper `destroy()` does not call `binding.destroy`. When `invoke` later settles, the binding is destroyed exactly once: kills eager destroy in helper `destroy()`.
24. Void operation: the binding's `requestObject` resolves `undefined`; `invoke` resolves `undefined`, and a function parser is called with `undefined`: kills a `data ?? {}` default or skipping `parse` on `undefined`.
25. `groupId` is forwarded to `invoke`: kills a dropped group.
26. With an RVC, the result comes from the RVC: kills always reading `b`.
27. A synchronous `invoke` throw becomes a rejection, and the binding is still destroyed once: kills a non-async wrapper or a missing `finally`.

**parse** (ported from the V2 suite)

28. A sync schema and an async schema resolve the parsed value.
29. A failing schema rejects with `SchemaValidationError`. `issues.length` and a label containing `invoke ns.Op` are asserted.
30. `instanceof` is checked against the class **imported from `ODataV2ModelPromisifier`**: kills a second class copy.
31. A function parser's return value is used, and its throw passes through.
32. Destroying during async validation rejects with "destroyed".
33. `// @ts-expect-error` on `helper.invoke<Foo>("ns.Op", {})`, on `helper.requestObject<Foo>(…)`, and on `requestObject(t, { parameters: { $$groupId: "g" } })`. This is enforced by `typecheck`.

**submitBatch**

34. All calls succeed, so `submitBatch` resolves: baseline.
35. One call rejects: `AggregateError` with `errors.length === 1`, `errors[0] === thatErr`, and the call's own promise rejects with the same object: kills a resolve-on-error or a wrapped error.
36. A call in another group is neither awaited nor aggregated: kills a missing group filter.
37. A rejected `model.submitBatch` propagates its reason: kills swallowing.
38. A synchronous `$direct` throw: `submitBatch` rejects with that error (`===`). The test holds the call promise **without** attaching a handler and rejects the call's invoke deferred after `submitBatch` is called. Detector for the mutation "call `model.submitBatch` outside the IIFE" (sync throw before `allSettled` attaches handlers): a window `unhandledrejection` listener asserting zero events. The suite runs `qunit: { version: 2 }`, which the Test Starter maps to `sap/ui/thirdparty/qunit-2` (QUnit 2.3.2 in 1.127), and that build has no unhandled-rejection handling, so QUnit alone would not fail the run.
39. **Ordering regression:** with `requestKeyPredicate` pending, call `invoke(…, { entity: EntityTarget, groupId: "g" })` and then `submitBatch("g")` synchronously, then resolve the predicate. The call log shows `invoke g` before `submitBatch g`: kills a removed `queued` gate.
40. **Inherited group:** a mock V4 Context whose `getGroupId()` returns `"g"`, `invoke("ns.Op", { entity: ctx })` without `groupId`, then `submitBatch("g")` synchronously; the invoke rejects. `submitBatch` rejects with an `AggregateError` holding that error, and the call log shows `invoke undefined` before `submitBatch g`: kills recording `options.groupId` instead of the effective group.
41. **Early failures:** (a) with the predicate pending, `invoke(…, { entity: EntityTarget, groupId: "g" })`, then `submitBatch("g")`, then resolve the predicate with `undefined`: `submitBatch` rejects with an `AggregateError` holding the incomplete-key error: kills `queued` never resolving on early failure. (b) A call that already rejected with "incomplete key" (awaited and caught by the test) before `submitBatch("g")` is called: `submitBatch` resolves: pins the "still pending when called" contract.
42. Destroy while `submitBatch` waits on `queued`: `submitBatch` rejects with "destroyed" and `model.submitBatch` is never called: kills a missing post-gate destroy check.
43. Destroy after the gate passed, while the `model.submitBatch` deferred is pending: `submitBatch` rejects with an `Error` including "destroyed", not an `AggregateError`: kills removal of the post-`allSettled` destroy check.

**destroy**

44. A pending call of each method rejects with "destroyed". Destroy is idempotent: a second call neither throws nor rejects twice.
45. Calls after destroy reject immediately with zero `bindContext` or `bindList` calls.
46. The model's `destroy` counter stays 0.

## Demo-app plan

The demo uses the existing V4 mock (`packages/demo-app/webapp/mockdata/v4`, model `v4`, `operationMode: "Server"`). Namespace: `com.sap.gateway.srvd_a2x.api_warehouseorder.v0001`, written `NS` below. **No mock changes are needed.**

**Wiring**

- `webapp/Component.ts`:
    - add the field `private odataV4Helper!: ODataV4ModelHelper`;
    - in `init()`, `this.odataV4Helper = new ODataV4ModelHelper(this.getModel("v4") as V4ODataModel)`;
    - add `getODataV4Helper()` next to `getODataService()`;
    - call `this.odataV4Helper.destroy()` in `exit()`.
- `webapp/test-resources/demo/util/app/unit/Component.qunit.ts`: add `odataV4Helper` to `SERVICES`.
- `webapp/view/ODataPromisifier.view.xml`: replace the explainer-only V4 panel with an `HBox wrap="Wrap"` of buttons, following the V2 panel's pattern. Results go to the existing result pane.
- `webapp/controller/ODataPromisifier.controller.ts`:
    - store `this._odataV4 = component.getODataV4Helper()` in `onInit`;
    - add `onV4…` handlers that reuse `_run(label, fn)`;
    - add zod `looseObject` schemas `V4Order` and `V4Task`, plus `z.array(V4Task)`.
- `webapp/i18n/i18n.properties`: rewrite `odataPromisifier.v4Header`, `odataPromisifier.v4Explainer` (currently "no wrapper needed") and `odataPromisifier.pageTitle`, and add `odataPromisifier.v4*` button keys.
- `webapp/model/overview-tiles.json`: update the ODataPromisifier tile description so it names both helpers.

**Scenarios**

| Button                     | Call                                                                                                                                                                                                                         | Mock outcome                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Read order                 | `requestObject({ entitySet: "WarehouseOrder", key: { Warehouse: "1710", WarehouseOrder: "1000001" } }, { parameters: { $select: "Warehouse,WarehouseOrder,WarehouseOrderStatus" }, parse: V4Order })`                        | 200 OPEN                                                                                                         |
| Read missing               | same with `"1000999"`                                                                                                                                                                                                        | 404 `EWM/404/001`: rejection, plus a message in Messaging                                                        |
| Parse failure              | same as Read order, with a schema requiring `WarehouseOrderStatus: z.literal("LOCK")`                                                                                                                                        | `SchemaValidationError`                                                                                          |
| List tasks                 | `requestList("/WarehouseTask", { filters: new Filter("WarehouseOrder", FilterOperator.EQ, "1000002"), parse: z.array(V4Task) })`                                                                                             | 3 rows                                                                                                           |
| Lock / Unlock              | `invoke(NS + ".LockWarehouseOrder" / ".UnlockWarehouseOrder", { entity: { entitySet: "WarehouseOrder", key: { Warehouse: "1710", WarehouseOrder: "1000001" } }, parse: V4Order })`                                           | LOCK / OPEN                                                                                                      |
| Confirm (key + parameters) | `invoke(NS + ".ConfirmWarehouseTaskProduct", { entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: "2000001" } }, parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" }, parse: V4Task })` | 200 CONF. After Lock on 1000001: 400 `EWM/LOCK/001` with 2 details                                               |
| Batch with failure         | `invoke` Confirm on 2000003 and on 2000011 (the locked order 1000091), both with `groupId: "confirmBatch"`, then `await submitBatch("confirmBatch")`                                                                         | `AggregateError` with 2 errors. The UI text states that the mock does not roll back, so 2000003 stays committed. |

- The mock ignores `ActualQuantity` and `UnitOfMeasure`. The README says to check the POST body in the network tab.
- Mock state persists until the server restarts (see the memory note).
- Unbound operations, the Context `entity` path, void operations and server-driven paging are covered by library unit tests only, because the mock has no import, no void action and no paging, and a row-context UI is out of scope.

**Demo test.** Extend `webapp/test-resources/demo/util/app/unit/ODataPromisifier.qunit.ts`, using the existing `Internals` cast and stubs:

- a stubbed `_odataV4.requestObject` that resolves, then assert the `result` model;
- a stubbed `_odataV4.invoke` that rejects, then assert the error text.

### Browser checkpoints (before the PR)

Each finding is recorded in the PR description.

1. `submitBatch` works when `invoke` was enqueued before `$metadata` loaded, i.e. on the first click after a reload.
2. In the failed changeset, both `invoke` promises reject, and the `AggregateError` holds 2 errors.

Final gate: `npm run check` and `npm test`.

## Docs plan

### `packages/lib/README.md`, `### odata`

- Replace the "OData V4 consumers do not need a wrapper" paragraph with a `#### ODataV4ModelHelper` subsection. Keep the callout to the demo-app recipes and extend its list.
- Add a method table with signatures and a one-line description of each.
- **Reading `$metadata`:**
    - Bound name = the `Namespace` of the `<Schema>` + `"."` + the `Name` of the `<Action>`/`<Function>`, where `IsBound="true"` and the first `<Parameter>` is the binding parameter, whose `Type` names the entity.
    - Unbound name = the `Name` of the `<ActionImport>`/`<FunctionImport>` in `<EntityContainer>`, not the qualified action name.
    - Prefer the full namespace over the alias.
    - A worked example uses the mock's `ConfirmWarehouseTaskProduct`.
- **Path rules:**
    - The helper appends `(...)`; passing it is tolerated.
    - Bound with `EntityTarget`: `/Set(key)/NS.Name(...)`.
    - Bound with Context: relative `NS.Name(...)`.
    - Unbound: `/ImportName(...)`.
    - The entity key and the operation parameters are kept separate.
- **`EntityTarget` vs Context:** an `EntityTarget` sends no `If-Match`. Use a Context that has already been read when the backend requires ETags (for example, a RAP 428). UI5 may patch that Context with a same-entity result.
- **Result shapes:** an entity or complex result is the object itself; a primitive or collection result is unwrapped from `{ value }` (D5); an operation without a return type resolves `undefined`. `parse` sees the unwrapped value.
- **Parse contract:** the same as V2. Link the "Validation and typing at boundaries" section.
- **Batch pattern:**
    - start `invoke` calls on an application group, then `await submitBatch(group)`;
    - a Context `entity` without `groupId` runs on that Context's group, and `submitBatch` of that group covers it;
    - read the `AggregateError`; only calls still pending when `submitBatch` is called are in it, so handle each call's own promise when work happens between starting calls and submitting;
    - do not await an API-group call before submitting, because it deadlocks;
    - reads are not batched: they use the model's default group.
- **Which errors are already in Messaging:** backend/HTTP failures and invoke metadata errors with `canceled` falsy. Do not show a second MessageBox for those. Show one for everything else: `err.canceled`, `instanceof SchemaValidationError`, `ODataV4ModelHelper.…` contract errors, destroyed errors, key-predicate/metadata failures from `requestKeyPredicate`, and UI5 synchronous throws.
- **`destroy()`:** rejects in-flight calls but does not cancel queued or sent requests; this matters only when the model outlives the helper.
- **Ceilings:**
    - no `If-Match` with `EntityTarget`;
    - `@odata.nextLink` is not followed; a default-length read that the server pages rejects with "truncated";
    - the default `length` is `Infinity`; `length` must be `> 0` (UI5 would turn `0` into the size limit of 100);
    - `filters`/`sorters` need `operationMode: Server` on the model or `$$operationMode`, else UI5 throws "Unsupported operation mode";
    - reads on a model whose default group is an application group wait for someone else's submit;
    - unknown action parameters are dropped silently by UI5;
    - with `autoExpandSelect`, pass an explicit `$select`;
    - unsubmitted API-group invokes keep their binding until the model is destroyed.
- Update the parse-consumer mentions in "Validation and typing at boundaries" so they name V4 next to V2 and `WebSocketActionRouter`, and update the "OData typing" text.

### `packages/demo-app/README.md`, `## odata`

- Fix the intro, which says V2 only.
- Add one `### Recipe:` per scenario above:
    - read with a composite key and `parse`;
    - list with a filter;
    - bound action with key + parameters;
    - Lock/Unlock chain;
    - batch with `AggregateError`.
- Snippets are lifted verbatim from `ODataPromisifier.controller.ts`, each followed by a `See: … lines X-Y` link.
- Add gotchas:
    - the mock has no changeset rollback;
    - the mock answers an unqualified bound name with 201, so the helper's client check is what catches it;
    - the mock ignores action parameters, so check the network tab;
    - mock state persists until the server restarts.
- Cross-link to the lib section in both directions.

### Other

- Root `README.md` modules table: update the `odata` row, which says "V2 only".
- `ODataV2ModelPromisifier` class JSDoc: replace "OData V4 consumers do not need this wrapper" with a pointer to `ODataV4ModelHelper`.
- Do **not** edit `docs/audits/odata.md`. It is a completed historical record.

## Extraction-guide and CLAUDE.md impacts

`docs/extraction-guide.md` API compatibility table, new rows:

| API used                            | Older alternative                                                          | Since          |
| ----------------------------------- | -------------------------------------------------------------------------- | -------------- |
| `ODataContextBinding#invoke`        | `execute` (deprecated since 1.123)                                         | 1.123          |
| `ODataModel#requestKeyPredicate`    | hand-built predicate via `ODataUtils.formatLiteral` + `encodeURIComponent` | 1.107          |
| `ODataListBinding#requestContexts`  | none                                                                       | 1.70           |
| `ODataContextBinding#requestObject` | `getBoundContext().requestObject()`                                        | 1.69           |
| `AggregateError`                    | custom error class                                                         | ES2021 runtime |

- The `odata` module stays self-contained: the V4 helper imports only from `./ODataV2ModelPromisifier`.
- When extracting only the V4 helper, copy `Parser`, `ParserOutput` and `SchemaValidationError` along with it; the Standard Schema types come from `@standard-schema/spec`.

**CLAUDE.md:**

- "Component-scoped lifecycle": add `ODataV4ModelHelper` to the list.
- "No return-only generics": the Standard Schema types come from `@standard-schema/spec`, and the files of one module share `Parser`, `ParserOutput` and `SchemaValidationError`. The V4 helper imports them from the V2 file, so there is one `SchemaValidationError` per module.

## Files

- New: `packages/lib/src/odata/ODataV4ModelHelper.ts`
- New: `packages/lib/test/qunit/odata/ODataV4ModelHelper.qunit.ts`
- JSDoc only: `packages/lib/src/odata/ODataV2ModelPromisifier.ts`
- Edit: `packages/lib/test/qunit/testsuite.qunit.ts`
- Edit: `packages/lib/test/wdio-qunit.conf.ts`
- Demo app:
    - `packages/demo-app/webapp/Component.ts`
    - `controller/ODataPromisifier.controller.ts`
    - `view/ODataPromisifier.view.xml`
    - `i18n/i18n.properties`
    - `model/overview-tiles.json`
    - `test-resources/demo/util/app/unit/Component.qunit.ts`
    - `test-resources/demo/util/app/unit/ODataPromisifier.qunit.ts`
- Docs:
    - `packages/lib/README.md`
    - `packages/demo-app/README.md`
    - `README.md`
    - `docs/extraction-guide.md`
    - `CLAUDE.md`

## Audit items rejected

- **"`submitBatch(groupId)` filters by `e.groupId === groupId`; a call without `groupId` falls back to the model's default _update_ group and is not reported" (fix: README line "pass `groupId` explicitly").** The mechanism is wrong: `invoke` calls `lockGroup(sGroupId, true)`, which passes `bLocked`, not `bModifying`, so `sGroupId ??= this.getGroupId()` applies (`v4/ODataBinding.js:1141`). The fallback is the binding's group (the parent Context's group, then the model's `groupId`), not `getUpdateGroupId()`. The underlying gap is real and is closed by a better fix than the proposed caveat: `invoke` now records its effective group (`options.groupId ?? model.getGroupId()`, and `b.getGroupId()` in the Context branch), so `submitBatch` covers such calls without callers passing `groupId` explicitly (test 40). Reads no longer take a group at all.
