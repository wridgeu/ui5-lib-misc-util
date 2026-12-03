import BaseObject from "sap/ui/base/Object";
import type Context from "sap/ui/model/Context";
import type Filter from "sap/ui/model/Filter";
import type Sorter from "sap/ui/model/Sorter";
import type ODataModel from "sap/ui/model/odata/v2/ODataModel";
import { SchemaValidationError, runParser, type Parser, type ParserOutput } from "./Parse";

export { SchemaValidationError };
export type { Parser, ParserOutput };

/**
 * Tracker for an in-flight V2 request. `reject` is the entry's idempotent,
 * self-removing settle hook. `abort` is set once `runRequest` returns the V2
 * handle; before that, `destroy()` can only reject. `label` identifies the
 * call site (e.g. `read /Products`) in destroy rejection messages.
 */
type PendingHandle = {
	abort?: () => void;
	reject(reason: unknown): void;
	label: string;
};

/** Idempotent settle hooks. The first call to `resolve` or `reject` wins; the rest are no-ops. */
type Settle<T> = { resolve(value: T): void; reject(reason: unknown): void };

/**
 * Raw HTTP response metadata delivered as the second argument to OData V2
 * `success(data, response)` callbacks (datajs response shape).
 *
 * @since 0.1.0
 */
export interface V2ODataResponse {
	/** HTTP status code (number or numeric string inside `$batch`). */
	statusCode?: number | string;
	/** HTTP status text. */
	statusText?: string;
	/** Response headers (e.g. `etag`, `sap-message`, custom headers). */
	headers?: Record<string, string>;
	/** Raw response body, if present. */
	body?: string;
	/** Request URI, if present. */
	requestUri?: string;
	/** Additional datajs response properties. */
	[key: string]: unknown;
}

/**
 * Envelope returned by {@link ODataV2ModelPromisifier} methods when
 * `includeResponse: true` is passed.
 *
 * @since 0.1.0
 */
export interface V2ResponseResult<T = unknown> {
	/** Parsed (or raw `unknown`) response payload. */
	data: T;
	/** Raw V2 HTTP response metadata (`statusCode`, `headers`, `body`, ...). */
	response: V2ODataResponse | undefined;
}

/**
 * Tracks active {@link ODataV2ModelPromisifier} instances per V2 `ODataModel`
 * so `destroy()` only removes `GROUP_ID_OUT_OF_ORDER_BATCHING` once the last
 * promisifier sharing that model is torn down.
 */
const outOfOrderGroupRefCount = new WeakMap<ODataModel, number>();

/**
 * Builds a V2 `success` callback. Without a parser it resolves with the raw
 * response; with one it settles once the parser does, so the call stays
 * pending (and `destroy()` can still reject it) while an async schema runs.
 */
function successHandler(
	settle: Settle<unknown>,
	label: string,
	parse: Parser | undefined,
	includeResponse = false,
): (data: unknown, response?: V2ODataResponse) => void {
	if (parse === undefined) {
		return includeResponse
			? (data, response) => settle.resolve({ data, response })
			: (data) => settle.resolve(data);
	}
	return (data, response) => {
		runParser(parse, data, label).then(
			(parsed) => settle.resolve(includeResponse ? { data: parsed, response } : parsed),
			settle.reject,
		);
	};
}

/** What V2 `callFunction` returns when it accepted the call. */
type FunctionHandle = { abort(): void; contextCreated: () => Promise<Context> };

/** HTTP methods supported by OData function imports. */
export type HTTPMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export const HTTPMethod = {
	/** HTTP GET */
	GET: "GET",
	/** HTTP POST */
	POST: "POST",
	/** HTTP PUT */
	PUT: "PUT",
	/** HTTP PATCH */
	PATCH: "PATCH",
	/** HTTP DELETE */
	DELETE: "DELETE",
} satisfies Record<string, HTTPMethod>;

/** Parameters for OData read operations. */
export interface ReadOptions {
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** OData filters applied to the read */
	filters?: Filter[];
	/** OData sorters applied to the read */
	sorters?: Sorter[];
	/** Custom HTTP headers applied to the request */
	headers?: Record<string, string>;
	/** Batch group ID for deferred request grouping */
	groupId?: string;
	/** Binding context for relative path resolution */
	context?: Context;
	/** When true, aggregated messages are updated for the entity. */
	updateAggregatedMessages?: boolean;
}

/**
 * Parameters for `create`. ETag is intentionally absent: POST has no
 * `If-Match` semantics on a resource that does not yet exist. For
 * optimistic-concurrency writes use {@link UpdateOptions} /
 * {@link RemoveOptions}.
 */
export interface CreateOptions {
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** Batch group ID for deferred request grouping */
	groupId?: string;
	/** Custom HTTP headers applied to the request */
	headers?: Record<string, string>;
	/** When true, the model is refreshed after the request completes */
	refreshAfterChange?: boolean;
	/** Change set ID for grouping changes within a deferred group */
	changeSetId?: string;
	/** Binding context for relative path resolution */
	context?: Context;
}

/**
 * Parameters for `update`. Includes `eTag` for optimistic concurrency: V2
 * sends it as `If-Match`, and the server rejects with 412 Precondition Failed
 * if the entity changed since it was read.
 */
export interface UpdateOptions extends CreateOptions {
	/** ETag for optimistic concurrency control. Sent as `If-Match`. */
	eTag?: string;
}

/** Parameters for `remove`. Same shape as {@link UpdateOptions}. */
export type RemoveOptions = UpdateOptions;

/** Parameters for OData function import calls. */
export interface FunctionOptions {
	/** HTTP method for the function import (default: GET) */
	httpMethod?: HTTPMethod;
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** Batch group ID for deferred request grouping */
	groupId?: string;
	/** Custom HTTP headers applied to the request */
	headers?: Record<string, string>;
	/** ETag for optimistic concurrency control */
	eTag?: string;
	/** When true, the model is refreshed after the request completes */
	refreshAfterChange?: boolean;
	/** Change set ID for grouping changes within a deferred group */
	changeSetId?: string;
}

/**
 * Parameters for {@link ODataV2ModelPromisifier#submitChanges}.
 *
 * @since 0.1.0
 */
export interface SubmitChangesOptions {
	/**
	 * Deferred group ID to submit. When omitted, UI5 submits all pending
	 * deferred groups on the model.
	 */
	groupId?: string;
}

/**
 * V2 error envelope delivered to `ODataModel.fnError` callbacks. Mirrors the
 * shape that V2 `ODataModel` constructs from the underlying HTTP response.
 * Consumers handling rejected wrapper Promises should narrow against this.
 */
export interface V2ODataError extends Error {
	/** Human-readable error message. */
	message: string;
	/**
	 * HTTP status code. V2 delivers this inconsistently: batched responses
	 * arrive as a string (datajs parses it from the multipart boundary text),
	 * non-batched responses and aborts arrive as a number. Compare with
	 * `Number(statusCode) === 409` or loose `==` to cover both shapes.
	 */
	statusCode?: number | string;
	/** HTTP status text. */
	statusText?: string;
	/** Raw response body. */
	responseText?: string;
	/** Response headers. */
	headers?: Record<string, string>;
}

/** Wraps non-Error rejection reasons (such as V2 error envelopes) in an `Error` instance. */
function toV2ODataError(reason: unknown): Error {
	if (reason instanceof Error) return reason;
	if (reason && typeof reason === "object") {
		const raw = reason as Record<string, unknown>;
		const message = typeof raw.message === "string" ? raw.message : String(reason);
		return Object.assign(new Error(message), raw, { message });
	}
	return new Error(String(reason));
}

/** The HTTP method a function import is called with. */
const methodOf = (parameters: FunctionOptions | undefined): HTTPMethod =>
	parameters?.httpMethod ?? HTTPMethod.GET;

/** The rejection when `contextCreated` reports that no function import matches name and method. */
function noFunctionImport(
	caller: string,
	functionName: string,
	parameters: FunctionOptions | undefined,
): V2ODataError {
	return new Error(
		`${caller}("${functionName}"): no function import with HTTP method ${methodOf(parameters)} in metadata`,
	);
}

/** The rejection when V2 `callFunction` returns no handle, which it does only for a relative name. */
function noHandle(caller: string, functionName: string): Error {
	return new Error(
		`ODataV2ModelPromisifier.${caller}: V2 callFunction returned no request handle for "${functionName}" (function name must start with "/").`,
	);
}

/**
 * Promise-based wrapper around OData V2 model operations (read, create, update,
 * remove, callFunction). Converts the callback-style API into Promises for
 * cleaner async/await usage.
 *
 * Also registers a deferred batch group for out-of-order function import calls.
 *
 * V2-specific helper. For OData V4 models use `ODataV4ModelHelper` from the
 * same module.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
class ODataV2ModelPromisifier extends BaseObject {
	/** Deferred group ID used for function imports that should be submitted immediately. */
	public static readonly GROUP_ID_OUT_OF_ORDER_BATCHING = "OUT_OF_ORDER_BATCHING";

	private readonly _model: ODataModel;

	private _pendingHandles: Set<PendingHandle> = new Set();

	private _destroyed = false;

	/**
	 * Awaits `metadataLoaded(true)` and reshapes any rejection into a
	 * `V2ODataError`-shaped object so the wrapper's reject path stays uniform
	 * with backend errors. V2 caches its metadata Promise on the model, so
	 * calling per request is effectively free.
	 */
	private _metadataGate(): Promise<unknown> {
		return this._model.metadataLoaded(true).catch((reason: unknown) => {
			const detail = reason instanceof Error ? reason.message : String(reason);
			throw new Error(`metadata load failed: ${detail}`);
		});
	}

	/**
	 * Shared lifecycle of every entry point: registers the call, waits on
	 * the metadata gate, then runs `runRequest` and keeps its abort handle.
	 *
	 * - V2 requests issued before metadata is loaded behave inconsistently,
	 *   so every call waits on `metadataLoaded(true)` first.
	 * - The call is registered before the gate, so `destroy()` can reject a
	 *   Promise that is still waiting for metadata and has no V2 handle yet.
	 *   After the gate, a destroyed helper issues no request.
	 * - `destroy()` rejects before it calls `abort()`: V2's abort fires the
	 *   `error` callback synchronously with a generic aborted error.
	 * - `success`, `error`, `submitChanges.error` and `contextCreated` can
	 *   race. `settle` is first-wins and removes the call from
	 *   `_pendingHandles` on its first use.
	 */
	private _gatedExec<T>(label: string, runRequest: (settle: Settle<T>) => unknown): Promise<T> {
		if (this._destroyed) {
			return Promise.reject(new Error(`ODataV2ModelPromisifier destroyed; rejected ${label}`));
		}
		return new Promise<T>((resolveOuter, rejectOuter) => {
			let done = false;
			const settleOnce =
				<R>(forward: (value: R) => void) =>
				(value: R): void => {
					if (done) return;
					done = true;
					this._pendingHandles.delete(pending);
					forward(value);
				};
			const settle: Settle<T> = {
				resolve: settleOnce(resolveOuter),
				reject: settleOnce((reason: unknown) => rejectOuter(toV2ODataError(reason))),
			};
			const pending: PendingHandle = { label, reject: settle.reject };
			this._pendingHandles.add(pending);
			this._metadataGate()
				.then(() => {
					if (done || this._destroyed) return;
					const handle = runRequest(settle) as { abort?: () => void } | undefined;
					if (!done && handle?.abort) pending.abort = handle.abort.bind(handle);
				})
				.catch(settle.reject);
		});
	}

	/**
	 * Creates a new promisifier wrapping the given OData V2 model.
	 * Registers the deferred batch group for out-of-order function imports.
	 *
	 * @param model - The OData V2 model instance to wrap
	 */
	constructor(model: ODataModel) {
		super();
		this._model = model;
		this._ensureOutOfOrderGroup();
		outOfOrderGroupRefCount.set(model, (outOfOrderGroupRefCount.get(model) ?? 0) + 1);
	}

	private _ensureOutOfOrderGroup(): void {
		const deferredGroups = this._model.getDeferredGroups();
		if (!deferredGroups.includes(ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING)) {
			this._model.setDeferredGroups([
				...deferredGroups,
				ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			]);
		}
	}

	/**
	 * Returns the underlying OData V2 model.
	 *
	 * @returns The wrapped OData model
	 */
	public getModel(): ODataModel {
		return this._model;
	}

	/**
	 * Forwards to the wrapped model's `createKey`. Equivalent to
	 * `this.getModel().createKey(...)`.
	 */
	public createKey(
		...args: Parameters<ODataModel["createKey"]>
	): ReturnType<ODataModel["createKey"]> {
		return this._model.createKey(...args);
	}

	/**
	 * Aborts any in-flight requests, removes the out-of-order batching group
	 * from the wrapped model's deferred-groups list once no sibling promisifier
	 * shares the same model, and tears down the base object. Idempotent.
	 * Pending Promises returned by this wrapper are rejected with an `Error`
	 * naming the destroy, so awaiting consumers unwind instead of hanging.
	 */
	public override destroy(): void {
		if (this._destroyed) return;
		this._destroyed = true;
		// Each reject() removes its own entry, which Set iteration tolerates.
		for (const entry of this._pendingHandles) {
			entry.reject(
				new Error(`ODataV2ModelPromisifier destroyed; aborted in-flight ${entry.label}`),
			);
			try {
				entry.abort?.();
			} catch {
				// UI5 1.132+ throws while a 503 Retry-After is pending; the request then completes unobserved.
			}
		}

		const remaining = (outOfOrderGroupRefCount.get(this._model) ?? 1) - 1;
		if (remaining > 0) {
			outOfOrderGroupRefCount.set(this._model, remaining);
		} else {
			outOfOrderGroupRefCount.delete(this._model);
			const deferredGroups = this._model.getDeferredGroups();
			const filtered = deferredGroups.filter(
				(group) => group !== ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			);
			if (filtered.length !== deferredGroups.length) {
				this._model.setDeferredGroups(filtered);
			}
		}
		super.destroy();
	}

	/**
	 * Reads data from the OData service and checks the response with `parse`.
	 *
	 * The resolved type is inferred from `parse`. A Standard Schema
	 * (Zod, Valibot, ArkType, ...) is validated and rejects with
	 * {@link SchemaValidationError}; a function's return value is used as is,
	 * and whatever it throws becomes the rejection.
	 *
	 * V2 entity-set reads resolve with `{ results: TItem[] }`; single-entity
	 * reads resolve with `TItem` directly. Shape `parse` accordingly.
	 *
	 * @param path - The OData entity path or entity-set path
	 * @param parameters - URL parameters, filters, sorters, and the `parse` step
	 * @returns A promise resolving with the parsed response
	 *
	 * @example
	 * const { results } = await promisifier.read("/Products", {
	 *   filters: [new Filter("Status", FilterOperator.EQ, "A")],
	 *   parse: z.object({ results: z.array(Product) }),
	 * });
	 */
	public read<P extends Parser>(
		path: string,
		parameters: ReadOptions & { parse: P; includeResponse: true },
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public read(
		path: string,
		parameters: ReadOptions & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public read<P extends Parser>(
		path: string,
		parameters: ReadOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Reads data from the OData service. Without `parse` the response is
	 * `unknown`; narrow or cast it at the call site.
	 *
	 * @param path - The OData entity path or entity-set path
	 * @param parameters - Optional URL parameters, filters, and sorters
	 * @returns A promise resolving with the response data
	 */
	public read(path: string, parameters?: ReadOptions): Promise<unknown>;
	public read(
		path: string,
		parameters?: ReadOptions & { parse?: Parser; includeResponse?: boolean },
	): Promise<unknown> {
		const label = `read ${path}`;
		return this._gatedExec<unknown>(label, (settle) =>
			this._model.read(path, {
				urlParameters: parameters?.urlParameters,
				filters: parameters?.filters,
				sorters: parameters?.sorters,
				// @ts-expect-error - @openui5/types omits `headers` from ODataModel.read's parameter bag because the upstream public JSDoc on `read` does not document it; runtime honors the field. Verified still divergent through @openui5/types 1.146.
				headers: parameters?.headers,
				groupId: parameters?.groupId,
				context: parameters?.context,
				updateAggregatedMessages: parameters?.updateAggregatedMessages,
				success: successHandler(settle, label, parameters?.parse, parameters?.includeResponse),
				error: settle.reject,
			}),
		);
	}

	/**
	 * Creates a new entity in the OData service and checks the response with
	 * `parse`. The resolved type is inferred from `parse`; see {@link read}
	 * for how schemas and functions are applied.
	 *
	 * @param path - The OData entity set path (e.g. "/Products")
	 * @param data - The entity data to create
	 * @param parameters - URL parameters, group ID, and the `parse` step
	 * @returns A promise resolving with the parsed created entity
	 *
	 * @example
	 * const created = await promisifier.create(
	 *   "/Products",
	 *   { Name: "Widget", Price: 9.99 },
	 *   { parse: Product },
	 * );
	 */
	public create<P extends Parser>(
		path: string,
		data: object,
		parameters: CreateOptions & { parse: P; includeResponse: true },
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public create(
		path: string,
		data: object,
		parameters: CreateOptions & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public create<P extends Parser>(
		path: string,
		data: object,
		parameters: CreateOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Creates a new entity in the OData service. Without `parse` the
	 * response is `unknown`.
	 *
	 * @param path - The OData entity set path (e.g. "/Products")
	 * @param data - The entity data to create
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise resolving with the created entity
	 */
	public create(path: string, data: object, parameters?: CreateOptions): Promise<unknown>;
	public create(
		path: string,
		data: object,
		parameters?: CreateOptions & { parse?: Parser; includeResponse?: boolean },
	): Promise<unknown> {
		const label = `create ${path}`;
		return this._gatedExec<unknown>(label, (settle) =>
			this._model.create(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: successHandler(settle, label, parameters?.parse, parameters?.includeResponse),
				error: settle.reject,
			}),
		);
	}

	/**
	 * Updates an existing entity in the OData service and checks the response
	 * with `parse`. The resolved type is inferred from `parse`; see
	 * {@link read} for how schemas and functions are applied.
	 *
	 * @param path - The entity path (e.g. "/Products('123')")
	 * @param data - The fields to update
	 * @param parameters - URL parameters, group ID, eTag, and the `parse` step
	 * @returns A promise resolving with the parsed response
	 */
	public update<P extends Parser>(
		path: string,
		data: object,
		parameters: UpdateOptions & { parse: P; includeResponse: true },
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public update(
		path: string,
		data: object,
		parameters: UpdateOptions & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public update<P extends Parser>(
		path: string,
		data: object,
		parameters: UpdateOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Updates an existing entity in the OData service. Without `parse` the
	 * response is `unknown`.
	 *
	 * @param path - The entity path (e.g. "/Products('123')")
	 * @param data - The fields to update
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise resolving with the response data
	 *
	 * @example
	 * await promisifier.update("/Products('123')", { Price: 12.99 });
	 */
	public update(path: string, data: object, parameters?: UpdateOptions): Promise<unknown>;
	public update(
		path: string,
		data: object,
		parameters?: UpdateOptions & { parse?: Parser; includeResponse?: boolean },
	): Promise<unknown> {
		const label = `update ${path}`;
		return this._gatedExec<unknown>(label, (settle) =>
			this._model.update(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: successHandler(settle, label, parameters?.parse, parameters?.includeResponse),
				error: settle.reject,
			}),
		);
	}

	/**
	 * Removes an entity from the OData service.
	 *
	 * @param path - The entity path (e.g. "/Products('123')")
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise that resolves when the entity is deleted (or with `{ data: undefined, response }` when `includeResponse: true`)
	 *
	 * @example
	 * await promisifier.remove("/Products('123')");
	 */
	public remove(
		path: string,
		parameters: RemoveOptions & { includeResponse: true },
	): Promise<V2ResponseResult<void>>;
	public remove(path: string, parameters?: RemoveOptions): Promise<void>;
	public remove(
		path: string,
		parameters?: RemoveOptions & { includeResponse?: boolean },
	): Promise<void | V2ResponseResult<void>> {
		const includeResponse = parameters?.includeResponse === true;
		return this._gatedExec<void | V2ResponseResult<void>>(`remove ${path}`, ({ resolve, reject }) =>
			this._model.remove(path, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: (_data: unknown, response?: V2ODataResponse) =>
					resolve(includeResponse ? { data: undefined, response } : undefined),
				error: reject,
			}),
		);
	}

	/**
	 * Calls an OData function import and checks the result with `parse`. The
	 * resolved type is inferred from `parse`; see {@link read} for how
	 * schemas and functions are applied. When using the out-of-order batching
	 * group, automatically submits the deferred group so the call executes
	 * immediately.
	 *
	 * @param functionName - The function import name (e.g. "/GetPrice")
	 * @param parameters - HTTP method, URL parameters, group ID, and the `parse` step
	 * @returns A promise resolving with the parsed function import result. Also
	 *   rejects when `functionName` lacks the leading slash or no function
	 *   import in metadata matches the name and HTTP method.
	 *
	 * @example
	 * const price = await promisifier.callFunction("/GetPrice", {
	 *   urlParameters: { ProductId: "123" },
	 *   httpMethod: HTTPMethod.GET,
	 *   parse: PriceResult,
	 * });
	 */
	public callFunction<P extends Parser>(
		functionName: string,
		parameters: FunctionOptions & { parse: P; includeResponse: true },
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public callFunction(
		functionName: string,
		parameters: FunctionOptions & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public callFunction<P extends Parser>(
		functionName: string,
		parameters: FunctionOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Calls an OData function import. Without `parse` the result is
	 * `unknown`. When using the out-of-order batching group, automatically
	 * submits the deferred group so the call executes immediately.
	 *
	 * @param functionName - The function import name (e.g. "/GetPrice")
	 * @param parameters - Optional HTTP method, URL parameters, and group ID
	 * @returns A promise resolving with the function import result. Also
	 *   rejects when `functionName` lacks the leading slash or no function
	 *   import in metadata matches the name and HTTP method.
	 */
	public callFunction(functionName: string, parameters?: FunctionOptions): Promise<unknown>;
	public callFunction(
		functionName: string,
		parameters?: FunctionOptions & { parse?: Parser; includeResponse?: boolean },
	): Promise<unknown> {
		const label = `callFunction ${functionName}`;
		return this._gatedExec<unknown>(label, (settle) => {
			const handle = this._callFunction(
				functionName,
				parameters,
				successHandler(settle, label, parameters?.parse, parameters?.includeResponse),
				settle.reject,
			);

			// V2 calls neither `success` nor `error` when the name lacks a
			// leading slash (no handle returned) or when no function import
			// matches name and method (only `contextCreated` rejects).
			if (!handle) {
				settle.reject(noHandle("callFunction", functionName));
				return handle;
			}
			handle.contextCreated().catch(() => {
				settle.reject(noFunctionImport("callFunction", functionName, parameters));
			});
			this._submitOutOfOrder(parameters, settle.reject);
			return handle;
		});
	}

	/**
	 * Calls an OData function import and returns both the response data and
	 * the function-import `Context` V2 creates for the call (V2's
	 * `contextCreated`). That context points at the call's parameters; the
	 * returned entity binds at `$result` relative to it.
	 *
	 * Use this overload when you need to bind controls (or sub-bindings) to
	 * the function's returned entity. For action-style functions that return
	 * void or primitive values, prefer {@link callFunction}; `contextCreated`
	 * is meaningless when there is no entity behind the result.
	 *
	 * Like {@link callFunction}, when `parameters.groupId` matches
	 * {@link ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING} the deferred group is auto-submitted
	 * so the call executes immediately.
	 *
	 * `result` is checked with `parse` and its type inferred from it; see
	 * {@link read} for how schemas and functions are applied.
	 *
	 * @param functionName - The function import name (e.g. "/CreateOrder")
	 * @param parameters - HTTP method, URL parameters, group ID, headers, eTag, and the `parse` step
	 * @returns A promise resolving with `{ result, context }` once the backend
	 *   responds; `result` is the parsed response data. Rejects on the
	 *   function call's `error`, when the backend returns no entity, when
	 *   `parse` fails, or when `contextCreated` rejects (no function import
	 *   in metadata matches the name and HTTP method).
	 *
	 * @example
	 * const { result, context } = await promisifier.callFunctionWithContext("/CreateOrder", {
	 *     urlParameters: { CustomerId: "4711" },
	 *     httpMethod: HTTPMethod.POST,
	 *     parse: Order,
	 * });
	 * detailControl.bindElement(context.getPath() + "/$result");
	 */
	public callFunctionWithContext<P extends Parser>(
		functionName: string,
		parameters: FunctionOptions & { parse: P; includeResponse: true },
	): Promise<{ result: ParserOutput<P>; context: Context; response: V2ODataResponse | undefined }>;
	public callFunctionWithContext(
		functionName: string,
		parameters: FunctionOptions & { includeResponse: true },
	): Promise<{ result: unknown; context: Context; response: V2ODataResponse | undefined }>;
	public callFunctionWithContext<P extends Parser>(
		functionName: string,
		parameters: FunctionOptions & { parse: P },
	): Promise<{ result: ParserOutput<P>; context: Context }>;
	/**
	 * Calls an OData function import and returns both the response data and
	 * the function-import `Context`. Without `parse` the result is
	 * `unknown`.
	 *
	 * @param functionName - The function import name (e.g. "/CreateOrder")
	 * @param parameters - Optional HTTP method, URL parameters, group ID, headers, eTag
	 * @returns A promise resolving with `{ result, context }` once the backend responds
	 */
	public callFunctionWithContext(
		functionName: string,
		parameters?: FunctionOptions,
	): Promise<{ result: unknown; context: Context }>;
	public callFunctionWithContext(
		functionName: string,
		parameters?: FunctionOptions & { parse?: Parser; includeResponse?: boolean },
	): Promise<{ result: unknown; context: Context; response?: V2ODataResponse }> {
		const label = `callFunctionWithContext ${functionName}`;
		const includeResponse = parameters?.includeResponse === true;
		return this._gatedExec<{ result: unknown; context: Context; response?: V2ODataResponse }>(
			label,
			({ resolve, reject }) => {
				let contextPromise: Promise<Context> | undefined;
				let pendingParsed: { value: unknown; response: V2ODataResponse | undefined } | undefined;
				const settleWithContext = (parsed: unknown, response?: V2ODataResponse): void => {
					if (!contextPromise) {
						pendingParsed = { value: parsed, response };
						return;
					}
					void contextPromise.then(
						(created) =>
							resolve(
								includeResponse
									? { result: parsed, context: created, response }
									: { result: parsed, context: created },
							),
						() => reject(noFunctionImport("callFunctionWithContext", functionName, parameters)),
					);
				};
				const success = (result: unknown, response?: V2ODataResponse): void => {
					if (result === undefined) {
						reject(
							new Error(
								`callFunctionWithContext("${functionName}"): backend returned no entity; use callFunction for void-returning functions`,
							),
						);
						return;
					}
					successHandler(
						{ resolve: (parsed) => settleWithContext(parsed, response), reject },
						label,
						parameters?.parse,
					)(result);
				};
				const handle = this._callFunction(functionName, parameters, success, reject);

				if (!handle) {
					reject(noHandle("callFunctionWithContext", functionName));
					return handle;
				}
				// V2 rejects `contextCreated` without calling `error` when no
				// function import matches name and method.
				contextPromise = handle.contextCreated();
				void contextPromise.catch(() =>
					reject(noFunctionImport("callFunctionWithContext", functionName, parameters)),
				);
				if (pendingParsed) {
					settleWithContext(pendingParsed.value, pendingParsed.response);
				}
				this._submitOutOfOrder(parameters, reject);
				return handle;
			},
		);
	}

	/**
	 * Submits pending deferred changes on the wrapped V2 model as a Promise.
	 *
	 * Pass a `groupId` string or an options object with `groupId`, `parse`,
	 * and/or `includeResponse`. Omit arguments to submit all pending deferred
	 * groups.
	 *
	 * **V2 `$batch` partial failures:** OData V2 returns HTTP `202 Accepted` for
	 * the batch envelope even when individual sub-requests or changesets fail.
	 * Consequently `submitChanges()` resolves with `{ __batchResponses: [...] }`
	 * while each failed operation's own promise rejects. Always collect and
	 * settle the queued promises alongside `submitChanges()` instead of
	 * discarding them with `void`, or a sub-request failure will surface as an
	 * unhandled promise rejection.
	 *
	 * @param options - Options including `groupId`, `parse`, and `includeResponse`
	 * @returns A promise resolving with the parsed batch response (and optional HTTP metadata)
	 * @since 0.1.0
	 *
	 * @example
	 * const ops = [
	 *   promisifier.update("/Items('1')", { Qty: 2 }, { groupId: "repack", changeSetId: "cs1" }),
	 *   promisifier.update("/Items('2')", { Qty: 3 }, { groupId: "repack", changeSetId: "cs1" }),
	 * ];
	 * await promisifier.submitChanges("repack");
	 * const results = await Promise.allSettled(ops);
	 */
	public submitChanges<P extends Parser>(
		options: SubmitChangesOptions & { parse: P; includeResponse: true },
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public submitChanges(
		options: SubmitChangesOptions & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public submitChanges<P extends Parser>(
		options: SubmitChangesOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Submits pending deferred changes on the wrapped V2 model as a Promise.
	 *
	 * @param groupIdOrOptions - Optional deferred group ID or options object
	 * @returns A promise resolving with the V2 batch response data
	 * @since 0.1.0
	 */
	public submitChanges(groupIdOrOptions?: string | SubmitChangesOptions): Promise<unknown>;
	public submitChanges(
		groupIdOrOptions?:
			| string
			| (SubmitChangesOptions & { parse?: Parser; includeResponse?: boolean }),
	): Promise<unknown> {
		const options =
			typeof groupIdOrOptions === "string" ? { groupId: groupIdOrOptions } : groupIdOrOptions;
		const label = options?.groupId ? `submitChanges ${options.groupId}` : "submitChanges";
		return this._gatedExec<unknown>(label, (settle) =>
			this._model.submitChanges({
				groupId: options?.groupId,
				success: successHandler(settle, label, options?.parse, options?.includeResponse),
				error: settle.reject,
			}),
		);
	}

	/** Issues `model.callFunction` with the mapped parameters. */
	private _callFunction(
		functionName: string,
		parameters: FunctionOptions | undefined,
		success: (data: unknown, response?: V2ODataResponse) => void,
		error: (reason: unknown) => void,
	): FunctionHandle | undefined {
		if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
			this._ensureOutOfOrderGroup();
		}
		return this._model.callFunction(functionName, {
			method: methodOf(parameters),
			urlParameters: parameters?.urlParameters,
			groupId: parameters?.groupId,
			headers: parameters?.headers,
			eTag: parameters?.eTag,
			refreshAfterChange: parameters?.refreshAfterChange,
			changeSetId: parameters?.changeSetId,
			success,
			error,
		}) as FunctionHandle | undefined;
	}

	/**
	 * Submits the out-of-order group right away when the call uses it. A submit
	 * error and the call's own `error` can both settle; the first one wins.
	 */
	private _submitOutOfOrder(
		parameters: FunctionOptions | undefined,
		reject: (reason: unknown) => void,
	): void {
		if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
			this._model.submitChanges({
				groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
				error: reject,
			});
		}
	}
}

export default ODataV2ModelPromisifier;
