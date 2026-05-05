import BaseObject from "sap/ui/base/Object";
import type Context from "sap/ui/model/Context";
import type Filter from "sap/ui/model/Filter";
import type Sorter from "sap/ui/model/Sorter";
import type ODataModel from "sap/ui/model/odata/v2/ODataModel";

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
	/** HTTP status code (string in V2's contract). */
	statusCode?: string;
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

	private _pendingHandles: Set<{ abort(): void; reject(reason: unknown): void }> = new Set();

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
		const deferredGroups = this._model.getDeferredGroups() ?? [];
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
		for (const entry of this._pendingHandles) {
			entry.abort();
			entry.reject(new Error("ODataV2ModelPromisifier destroyed; aborted in-flight request"));
		}
		this._pendingHandles.clear();

		const deferredGroups = this._model.getDeferredGroups() ?? [];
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
		return new Promise((resolve, reject) => {
			// `entry` is forward-declared so `success`/`error` can reach it
			// without TDZ if the model fires callbacks synchronously (test
			// mocks; never V2's real XHR transport). `settled` prevents adding
			// an already-finished entry to `_pendingHandles` in that case.
			let entry: { abort(): void; reject(reason: unknown): void } | undefined;
			let settled = false;
			const release = () => {
				settled = true;
				if (entry) this._pendingHandles.delete(entry);
			};
			const handle = this._model.read(path, {
				urlParameters: parameters?.urlParameters,
				filters: parameters?.filters,
				sorters: parameters?.sorters,
				// @ts-expect-error @openui5/types 1.127 omits `headers` from ODataModel.read's mParameters; V2 runtime honors it (see ODataModel.js _processRequest header merge).
				headers: parameters?.headers,
				groupId: parameters?.groupId,
				context: parameters?.context,
				updateAggregatedMessages: parameters?.updateAggregatedMessages,
				success: (data: T) => {
					release();
					resolve(data);
				},
				error: (error: V2ODataError) => {
					release();
					reject(error);
				},
			}) as { abort(): void };
			entry = { abort: () => handle.abort(), reject };
			if (!settled) this._pendingHandles.add(entry);
		});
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
		return new Promise((resolve, reject) => {
			let entry: { abort(): void; reject(reason: unknown): void } | undefined;
			let settled = false;
			const release = () => {
				settled = true;
				if (entry) this._pendingHandles.delete(entry);
			};
			const handle = this._model.create(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: (responseData: T) => {
					release();
					resolve(responseData);
				},
				error: (error: V2ODataError) => {
					release();
					reject(error);
				},
			}) as { abort(): void };
			entry = { abort: () => handle.abort(), reject };
			if (!settled) this._pendingHandles.add(entry);
		});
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
		return new Promise((resolve, reject) => {
			let entry: { abort(): void; reject(reason: unknown): void } | undefined;
			let settled = false;
			const release = () => {
				settled = true;
				if (entry) this._pendingHandles.delete(entry);
			};
			const handle = this._model.update(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: (responseData: T) => {
					release();
					resolve(responseData);
				},
				error: (error: V2ODataError) => {
					release();
					reject(error);
				},
			}) as { abort(): void };
			entry = { abort: () => handle.abort(), reject };
			if (!settled) this._pendingHandles.add(entry);
		});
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
		return new Promise((resolve, reject) => {
			let entry: { abort(): void; reject(reason: unknown): void } | undefined;
			let settled = false;
			const release = () => {
				settled = true;
				if (entry) this._pendingHandles.delete(entry);
			};
			const handle = this._model.remove(path, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				context: parameters?.context,
				success: () => {
					release();
					resolve();
				},
				error: (error: V2ODataError) => {
					release();
					reject(error);
				},
			}) as { abort(): void };
			entry = { abort: () => handle.abort(), reject };
			if (!settled) this._pendingHandles.add(entry);
		});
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
	 * @returns A promise resolving with the function import result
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
		return new Promise((resolve, reject) => {
			let entry: { abort(): void; reject(reason: unknown): void } | undefined;
			let settled = false;
			const release = () => {
				settled = true;
				if (entry) this._pendingHandles.delete(entry);
			};
			const handle = this._model.callFunction(functionName, {
				method: parameters?.httpMethod ?? HTTPMethod.GET,
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				success: (data: T) => {
					release();
					resolve(data);
				},
				error: (error: V2ODataError) => {
					release();
					reject(error);
				},
			}) as { abort(): void };
			entry = { abort: () => handle.abort(), reject };
			if (!settled) this._pendingHandles.add(entry);

			// Auto-submit if using the out-of-order batching group. Both this
			// `error` callback and the `callFunction.error` above can settle
			// the Promise; native Promise idempotence guarantees first-wins,
			// so a late submit error after `callFunction.success` is a silent
			// no-op (no unhandled rejection, no resolved-then-rejected drift).
			if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
				this._model.submitChanges({
					groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
					error: (error: V2ODataError) => reject(error),
				});
			}
		});
	}

	/**
	 * Calls an OData function import and returns both the response data and
	 * the binding `Context` of the function-result entity.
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
	 * @returns A promise resolving with `{ result, context }`. Rejects on
	 *   either the function call's `error` or `contextCreated` rejection,
	 *   whichever fires first.
	 *
	 * @example
	 * const { result, context } = await promisifier.callFunctionWithContext<Order>(
	 *     "/CreateOrder",
	 *     { urlParameters: { CustomerId: "4711" }, httpMethod: HTTPMethod.POST },
	 * );
	 * detailControl.setBindingContext(context);
	 */
	public callFunctionWithContext<T = unknown>(
		functionName: string,
		parameters?: FunctionParameters,
	): Promise<{ result: T; context: Context }> {
		return new Promise((resolve, reject) => {
			let entry: { abort(): void; reject(reason: unknown): void } | undefined;
			let settled = false;
			const release = () => {
				settled = true;
				if (entry) this._pendingHandles.delete(entry);
			};
			const handle = this._model.callFunction(functionName, {
				method: parameters?.httpMethod ?? HTTPMethod.GET,
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				headers: parameters?.headers,
				eTag: parameters?.eTag,
				refreshAfterChange: parameters?.refreshAfterChange,
				changeSetId: parameters?.changeSetId,
				success: () => {
					/* result is delivered through `contextCreated` */
				},
				error: (error: V2ODataError) => {
					release();
					reject(error);
				},
			}) as { abort(): void; contextCreated?: () => Promise<Context> };
			entry = { abort: () => handle.abort(), reject };
			if (!settled) this._pendingHandles.add(entry);

			const contextCreatedFn = handle.contextCreated;
			if (typeof contextCreatedFn !== "function") {
				release();
				reject(
					new Error(
						`ODataV2ModelPromisifier.callFunctionWithContext: V2 callFunction did not return a contextCreated Promise for "${functionName}".`,
					),
				);
				return;
			}
			contextCreatedFn().then(
				(context) => {
					release();
					const result = context.getObject() as T;
					resolve({ result, context });
				},
				(error) => {
					release();
					reject(error);
				},
			);

			if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
				this._model.submitChanges({
					groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
					error: (error: V2ODataError) => reject(error),
				});
			}
		});
	}
}

export default ODataV2ModelPromisifier;
