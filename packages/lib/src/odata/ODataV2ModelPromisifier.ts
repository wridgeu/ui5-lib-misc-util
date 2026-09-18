import BaseObject from "sap/ui/base/Object";
import type Context from "sap/ui/model/Context";
import type Filter from "sap/ui/model/Filter";
import type Sorter from "sap/ui/model/Sorter";
import type ODataModel from "sap/ui/model/odata/v2/ODataModel";

/**
 * Tracker for an in-flight V2 request. `settle.resolve` / `settle.reject` are
 * idempotent and self-removing: the first call sets `done`, drops the entry
 * from `_pendingHandles`, and forwards to the wrapper Promise; subsequent
 * calls are no-ops. `abort` is set once `runRequest` returns the V2 handle;
 * before that, `destroy()` can only reject. `label` identifies the call site
 * (e.g. `read /Products`) in destroy rejection messages.
 */
type PendingHandle<T = unknown> = {
	abort?: () => void;
	settle: Settle<T>;
	label: string;
};

/** Idempotent settle hooks. The first call to `resolve` or `reject` wins; the rest are no-ops. */
type Settle<T> = { resolve(value: T): void; reject(reason: unknown): void };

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
export interface ReadParameters {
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
	context?: object;
	/** When true, aggregated messages are updated for the entity. */
	updateAggregatedMessages?: boolean;
}

/**
 * Parameters for `create`. ETag is intentionally absent: V2 `ODataModel.create`
 * does not honor `mParameters.eTag` (POST has no `If-Match` semantics on a
 * resource that does not yet exist). For optimistic-concurrency writes use
 * {@link UpdateParameters} / {@link RemoveParameters}.
 */
export interface CreateParameters {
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
	context?: object;
}

/**
 * Parameters for `update`. Includes `eTag` for optimistic concurrency: V2
 * sends it as `If-Match`, and the server rejects with 412 Precondition Failed
 * if the entity changed since it was read.
 */
export interface UpdateParameters extends CreateParameters {
	/** ETag for optimistic concurrency control. Sent as `If-Match`. */
	eTag?: string;
}

/** Parameters for `remove`. Same shape as {@link UpdateParameters}. */
export type RemoveParameters = UpdateParameters;

/** Parameters for OData function import calls. */
export interface FunctionParameters {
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
 * V2 error envelope delivered to `ODataModel.fnError` callbacks. Mirrors the
 * shape that V2 `ODataModel` constructs from the underlying HTTP response.
 * Consumers handling rejected wrapper Promises should narrow against this.
 */
export interface V2ODataError {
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

/**
 * Promise-based wrapper around OData V2 model operations (read, create, update,
 * remove, callFunction). Converts the callback-style API into Promises for
 * cleaner async/await usage.
 *
 * Also registers a deferred batch group for out-of-order function import calls.
 *
 * V2-specific helper. OData V4 consumers do not need this wrapper: the V4
 * `ODataModel` API is Promise-native and exposes `requestSideEffects`, `$apply`,
 * and draft handling through dedicated methods.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
class ODataV2ModelPromisifier extends BaseObject {
	/** Deferred group ID used for function imports that should be submitted immediately. */
	public static readonly GROUP_ID_OUT_OF_ORDER_BATCHING = "OUT_OF_ORDER_BATCHING";

	private readonly _model: ODataModel;

	private _pendingHandles: Set<PendingHandle<unknown>> = new Set();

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
			const error: V2ODataError = {
				message: `metadata load failed: ${detail}`,
				statusCode: undefined,
			};
			throw error;
		});
	}

	/**
	 * Why this exists, not just `new Promise(...).then(this._model.read(...))`:
	 *
	 * - V2 reads issued before metadata is loaded behave inconsistently, so
	 *   every entry point must wait on `metadataLoaded(true)` first.
	 * - A call still waiting on the gate has no V2 handle to abort, so
	 *   `destroy()` must reject the wrapper Promise itself. It rejects
	 *   before calling `handle.abort()`, because V2's abort synchronously
	 *   fires the `error` callback with a generic aborted error that would
	 *   otherwise win over the named destroy Error.
	 * - `success` / `error` / `submitChanges.error` / `contextCreated` can
	 *   race; we need first-wins settle plus pending-set bookkeeping that
	 *   doesn't grow unboundedly.
	 *
	 * Centralising those three concerns here keeps the six entry points
	 * trivial.
	 *
	 * Per-call cost: V2 caches the metadata Promise on the model, so after
	 * the first load `metadataLoaded(true)` returns the same already-resolved
	 * Promise. Each call costs one microtask, no network.
	 *
	 * Wraps the metadata gate, pending-handle registration, and Promise
	 * lifecycle that every entry point shares. The pending entry is
	 * registered before the gate so `destroy()` can reject a consumer
	 * Promise that is still waiting for metadata; the in-flight metadata
	 * fetch on the V2 model itself is owned by the model and continues,
	 * but the post-gate continuation short-circuits via the `_destroyed`
	 * guard. Once metadata resolves, calls `runRequest`, which issues the
	 * V2 model call and returns its abort handle; the handle's `abort` is
	 * then attached to the pending entry so `destroy()` can cancel the
	 * underlying request. The `settle` object handed to `runRequest`
	 * exposes auto-releasing `resolve` / `reject` callbacks; the first
	 * invocation removes the entry from `_pendingHandles`, subsequent
	 * ones are no-ops (native Promise idempotence covers ordering races).
	 */
	private _gatedExec<T>(label: string, runRequest: (settle: Settle<T>) => unknown): Promise<T> {
		return new Promise<T>((resolveOuter, rejectOuter) => {
			let done = false;
			const pending: PendingHandle<T> = {
				label,
				settle: {
					resolve: (value) => {
						if (done) return;
						done = true;
						this._pendingHandles.delete(pending as PendingHandle<unknown>);
						resolveOuter(value);
					},
					reject: (reason) => {
						if (done) return;
						done = true;
						this._pendingHandles.delete(pending as PendingHandle<unknown>);
						rejectOuter(reason);
					},
				},
			};
			this._pendingHandles.add(pending as PendingHandle<unknown>);
			this._metadataGate().then(() => {
				if (done) return;
				if (this._destroyed) return;
				const handle = runRequest(pending.settle) as { abort?: () => void } | undefined;
				if (!done && handle?.abort) pending.abort = handle.abort.bind(handle);
			}, pending.settle.reject);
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

		// Register deferred group if not already present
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
	 * from the wrapped model's deferred-groups list, and tears down the base
	 * object. Idempotent. Pending Promises returned by this wrapper are
	 * rejected with an `Error` naming the destroy, so awaiting consumers
	 * unwind instead of hanging.
	 */
	public override destroy(): void {
		this._destroyed = true;
		// Snapshot, then clear up front. Each settle.reject removes its own
		// entry, so clearing first makes those removals no-ops and leaves the
		// set empty even if one of the rejections throws. The snapshot is what
		// lets the loop still see the entries after the clear (iterating a Set
		// while deleting from it would have been safe on its own).
		const inFlight = [...this._pendingHandles];
		this._pendingHandles.clear();
		for (const entry of inFlight) {
			entry.settle.reject(
				new Error(`ODataV2ModelPromisifier destroyed; aborted in-flight ${entry.label}`),
			);
			entry.abort?.();
		}

		const deferredGroups = this._model.getDeferredGroups();
		const filtered = deferredGroups.filter(
			(group) => group !== ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		);
		if (filtered.length !== deferredGroups.length) {
			this._model.setDeferredGroups(filtered);
		}
		super.destroy();
	}

	/**
	 * Reads data from the OData service.
	 *
	 * V2 entity-set reads resolve with `{ results: TItem[] }`; single-entity
	 * reads resolve with `TItem` directly. Pick `T` accordingly:
	 *
	 * - Single entity: `read<Order>("/Orders('1')")`
	 * - Entity set: `read<{ results: Order[] }>("/Orders")`
	 *
	 * @template T - The expected response body shape. Always supply this;
	 *   omitting the type argument yields `Promise<unknown>`, which forces a
	 *   cast at the call site.
	 * @param path - The OData entity path or entity-set path
	 * @param parameters - Optional URL parameters, filters, and sorters
	 * @returns A promise resolving with the response data
	 *
	 * @example
	 * const result = await promisifier.read<{ results: Product[] }>("/Products", {
	 *   filters: [new Filter("Status", FilterOperator.EQ, "A")],
	 * });
	 */
	public read<T = unknown>(path: string, parameters?: ReadParameters): Promise<T> {
		return this._gatedExec<T>(`read ${path}`, ({ resolve, reject }) =>
			this._model.read(path, {
				urlParameters: parameters?.urlParameters,
				filters: parameters?.filters,
				sorters: parameters?.sorters,
				// @ts-expect-error - @openui5/types omits `headers` from ODataModel.read's parameter bag because the upstream public JSDoc on `read` does not document it; runtime honors the field. Verified still divergent through @openui5/types 1.146.
				headers: parameters?.headers,
				groupId: parameters?.groupId,
				context: parameters?.context,
				updateAggregatedMessages: parameters?.updateAggregatedMessages,
				success: resolve,
				error: reject,
			}),
		);
	}

	/**
	 * Creates a new entity in the OData service.
	 *
	 * @template T - The expected response body shape. Always supply this;
	 *   omitting the type argument yields `Promise<unknown>`, which forces a
	 *   cast at the call site.
	 * @param path - The OData entity set path (e.g. "/Products")
	 * @param data - The entity data to create
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise resolving with the created entity
	 *
	 * @example
	 * const created = await promisifier.create<Product>("/Products", {
	 *   Name: "Widget",
	 *   Price: 9.99,
	 * });
	 */
	public create<T = unknown>(
		path: string,
		data: object,
		parameters?: CreateParameters,
	): Promise<T> {
		return this._gatedExec<T>(`create ${path}`, ({ resolve, reject }) =>
			this._model.create(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: resolve,
				error: reject,
			}),
		);
	}

	/**
	 * Updates an existing entity in the OData service.
	 *
	 * @template T - The expected response body shape. Always supply this;
	 *   omitting the type argument yields `Promise<unknown>`, which forces a
	 *   cast at the call site.
	 * @param path - The entity path (e.g. "/Products('123')")
	 * @param data - The fields to update
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise resolving with the updated entity
	 *
	 * @example
	 * await promisifier.update<Product>("/Products('123')", { Price: 12.99 });
	 */
	public update<T = unknown>(
		path: string,
		data: object,
		parameters?: UpdateParameters,
	): Promise<T> {
		return this._gatedExec<T>(`update ${path}`, ({ resolve, reject }) =>
			this._model.update(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: resolve,
				error: reject,
			}),
		);
	}

	/**
	 * Removes an entity from the OData service.
	 *
	 * @param path - The entity path (e.g. "/Products('123')")
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise that resolves when the entity is deleted
	 *
	 * @example
	 * await promisifier.remove("/Products('123')");
	 */
	public remove(path: string, parameters?: RemoveParameters): Promise<void> {
		return this._gatedExec<void>(`remove ${path}`, ({ resolve, reject }) =>
			this._model.remove(path, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: () => resolve(),
				error: reject,
			}),
		);
	}

	/**
	 * Calls an OData function import. When using the out-of-order batching group,
	 * automatically submits the deferred group so the call executes immediately.
	 *
	 * @template T - The expected response body shape. Always supply this;
	 *   omitting the type argument yields `Promise<unknown>`, which forces a
	 *   cast at the call site.
	 * @param functionName - The function import name (e.g. "/GetPrice")
	 * @param parameters - Optional HTTP method, URL parameters, and group ID
	 * @returns A promise resolving with the function import result. Also
	 *   rejects when `functionName` lacks the leading slash or no function
	 *   import in metadata matches the name and HTTP method.
	 *
	 * @example
	 * const result = await promisifier.callFunction<PriceResult>("/GetPrice", {
	 *   urlParameters: { ProductId: "123" },
	 *   httpMethod: HTTPMethod.GET,
	 * });
	 */
	public callFunction<T = unknown>(
		functionName: string,
		parameters?: FunctionParameters,
	): Promise<T> {
		return this._gatedExec<T>(`callFunction ${functionName}`, ({ resolve, reject }) => {
			const method = parameters?.httpMethod ?? HTTPMethod.GET;
			const handle = this._model.callFunction(functionName, {
				method,
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				success: resolve,
				error: reject,
			}) as { abort(): void; contextCreated?: () => Promise<Context> } | undefined;

			// V2 calls neither `success` nor `error` when the name lacks a
			// leading slash (no handle returned) or when no function import
			// matches name and method (only `contextCreated` rejects).
			if (!handle) {
				reject(
					new Error(
						`ODataV2ModelPromisifier.callFunction: V2 callFunction returned no request handle for "${functionName}" (function name must start with "/").`,
					),
				);
				return handle;
			}
			handle.contextCreated?.().catch(() => {
				const error: V2ODataError = {
					message: `callFunction("${functionName}"): no function import with HTTP method ${method} in metadata`,
				};
				reject(error);
			});

			// Auto-submit if using the out-of-order batching group. Both this
			// submit error and the callFunction.error above can settle the
			// Promise; native Promise idempotence (via auto-releasing settle)
			// guarantees first-wins, so a late submit error after callFunction
			// success is a silent no-op.
			if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
				this._model.submitChanges({
					groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
					error: reject,
				});
			}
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
	 * {@link GROUP_ID_OUT_OF_ORDER_BATCHING} the deferred group is auto-submitted
	 * so the call executes immediately.
	 *
	 * @template T - The expected response body shape. Always supply this;
	 *   omitting the type argument yields `Promise<unknown>`, which forces a
	 *   cast at the call site.
	 * @param functionName - The function import name (e.g. "/CreateOrder")
	 * @param parameters - Optional HTTP method, URL parameters, group ID, headers, eTag
	 * @returns A promise resolving with `{ result, context }` once the backend
	 *   responds; `result` is the response data. Rejects on the function
	 *   call's `error`, when the backend returns no entity, or when
	 *   `contextCreated` rejects (no function import in metadata matches the
	 *   name and HTTP method).
	 *
	 * @example
	 * const { result, context } = await promisifier.callFunctionWithContext<Order>(
	 *     "/CreateOrder",
	 *     { urlParameters: { CustomerId: "4711" }, httpMethod: HTTPMethod.POST },
	 * );
	 * detailControl.bindElement(context.getPath() + "/$result");
	 */
	public callFunctionWithContext<T = unknown>(
		functionName: string,
		parameters?: FunctionParameters,
	): Promise<{ result: T; context: Context }> {
		return this._gatedExec<{ result: T; context: Context }>(
			`callFunctionWithContext ${functionName}`,
			({ resolve, reject }) => {
				const method = parameters?.httpMethod ?? HTTPMethod.GET;
				let context: Context | undefined;
				const handle = this._model.callFunction(functionName, {
					method,
					urlParameters: parameters?.urlParameters,
					groupId: parameters?.groupId,
					headers: parameters?.headers,
					eTag: parameters?.eTag,
					refreshAfterChange: parameters?.refreshAfterChange,
					changeSetId: parameters?.changeSetId,
					success: (result: T | undefined) => {
						if (result === undefined) {
							const error: V2ODataError = {
								message: `callFunctionWithContext("${functionName}"): backend returned no entity; use callFunction for void-returning functions`,
							};
							reject(error);
							return;
						}
						// V2 resolves `contextCreated` before it queues the
						// request, so `context` is set once a response arrives.
						resolve({ result, context: context as Context });
					},
					error: reject,
				}) as { abort(): void; contextCreated?: () => Promise<Context> } | undefined;

				const contextCreatedFn = handle?.contextCreated;
				if (typeof contextCreatedFn !== "function") {
					reject(
						new Error(
							`ODataV2ModelPromisifier.callFunctionWithContext: V2 callFunction did not return a contextCreated Promise for "${functionName}".`,
						),
					);
					return handle;
				}
				// V2 rejects `contextCreated` without calling `error` when no
				// function import matches name and method.
				contextCreatedFn().then(
					(created) => {
						context = created;
					},
					() => {
						const error: V2ODataError = {
							message: `callFunctionWithContext("${functionName}"): no function import with HTTP method ${method} in metadata`,
						};
						reject(error);
					},
				);

				if (
					parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING
				) {
					this._model.submitChanges({
						groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
						error: reject,
					});
				}
				return handle;
			},
		);
	}
}

export default ODataV2ModelPromisifier;
