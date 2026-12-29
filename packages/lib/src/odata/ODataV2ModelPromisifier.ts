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
 * @namespace ui5.misc.util.odata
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
 * @namespace ui5.misc.util.odata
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
interface DeferredGroupRegistration {
	users: number;
	owned: boolean;
}
const outOfOrderGroups = new WeakMap<ODataModel, DeferredGroupRegistration>();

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

/**
 * HTTP methods supported by OData function imports.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export type HTTPMethod = (typeof HTTPMethod)[keyof typeof HTTPMethod];
/**
 * Runtime map of HTTP methods supported by OData function imports.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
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
} as const;

/**
 * Parameters for OData read operations.
 *
 * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
 * `parse` or `includeResponse: true` inline to select the typed/envelope
 * {@link ODataV2ModelPromisifier#read} overloads.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface ReadOptions {
	/**
	 * URL query parameters appended to the request. Avoid duplicating
	 * `$filter` or `$orderby` here when also passing `filters` / `sorters`.
	 */
	urlParameters?: Record<string, string>;
	/**
	 * OData filters applied to the read (translated into `$filter` by UI5).
	 * Avoid also setting `$filter` in `urlParameters`.
	 */
	filters?: Filter[];
	/**
	 * OData sorters applied to the read (translated into `$orderby` by UI5).
	 * Avoid also setting `$orderby` in `urlParameters`.
	 */
	sorters?: Sorter[];
	/** Custom HTTP headers applied to the request */
	headers?: Record<string, string>;
	/**
	 * Batch group ID for deferred request grouping. Do not `await` a call on a
	 * deferred group before calling {@link ODataV2ModelPromisifier#submitChanges}.
	 * Note: {@link ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING}
	 * only auto-submits for `callFunction` / `callFunctionWithContext`; on `read`
	 * it queues on that deferred group without auto-submitting.
	 */
	groupId?: string;
	/** Binding context for relative path resolution */
	context?: Context;
	/** When true, aggregated messages are updated for the entity. */
	updateAggregatedMessages?: boolean;
	/** Optional parser or Standard Schema applied to the response payload (accepted inline via method overloads; `undefined` here pins the raw overload). */
	parse?: undefined;
	/** When `true`, resolves with {@link V2ResponseResult} (`{ data, response }`) (accepted inline via method overloads; `false` here pins the raw overload). */
	includeResponse?: false;
}

/**
 * Parameters for `create`. ETag is intentionally absent: POST has no
 * `If-Match` semantics on a resource that does not yet exist. For
 * optimistic-concurrency writes use {@link UpdateOptions} /
 * {@link RemoveOptions}.
 *
 * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
 * `parse` or `includeResponse: true` inline to select the typed/envelope
 * {@link ODataV2ModelPromisifier#create} overloads.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface CreateOptions {
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/**
	 * Batch group ID for deferred request grouping. Do not `await` a call on a
	 * deferred group before calling {@link ODataV2ModelPromisifier#submitChanges}.
	 * Note: {@link ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING}
	 * only auto-submits for `callFunction` / `callFunctionWithContext`; on
	 * `create`/`update`/`remove` it queues on that deferred group without
	 * auto-submitting.
	 */
	groupId?: string;
	/**
	 * Custom HTTP headers applied to the request. On {@link UpdateOptions} /
	 * {@link RemoveOptions}, avoid setting `headers["If-Match"]` when also
	 * passing `eTag`.
	 */
	headers?: Record<string, string>;
	/** When true, the model is refreshed after the request completes */
	refreshAfterChange?: boolean;
	/** Change set ID for grouping changes within a deferred group */
	changeSetId?: string;
	/** Binding context for relative path resolution */
	context?: Context;
	/** Optional parser or Standard Schema applied to the response payload (accepted inline via method overloads; `undefined` here pins the raw overload). */
	parse?: undefined;
	/** When `true`, resolves with {@link V2ResponseResult} (`{ data, response }`) (accepted inline via method overloads; `false` here pins the raw overload). */
	includeResponse?: false;
}

/**
 * Parameters for `update`. Includes `eTag` for optimistic concurrency: V2
 * sends it as `If-Match`, and the server rejects with 412 Precondition Failed
 * if the entity changed since it was read. Avoid setting both `eTag` and
 * `headers["If-Match"]` simultaneously.
 *
 * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
 * `parse` or `includeResponse: true` inline to select the typed/envelope
 * {@link ODataV2ModelPromisifier#update} overloads.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface UpdateOptions extends CreateOptions {
	/** ETag for optimistic concurrency control. Sent as `If-Match` (do not also set `headers["If-Match"]`). */
	eTag?: string;
}

/**
 * Parameters for `remove`. Same shape as {@link UpdateOptions} without `parse`.
 * `includeResponse?: false` pins the raw overload; pass `includeResponse: true`
 * inline to select the {@link V2ResponseResult} overload on
 * {@link ODataV2ModelPromisifier#remove}.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export type RemoveOptions = Omit<UpdateOptions, "parse">;

/**
 * Parameters for OData function import calls.
 *
 * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
 * `parse` or `includeResponse: true` inline to select the typed/envelope
 * {@link ODataV2ModelPromisifier#callFunction} /
 * {@link ODataV2ModelPromisifier#callFunctionWithContext} overloads.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface FunctionOptions {
	/** HTTP method for the function import (default: GET) */
	httpMethod?: HTTPMethod;
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/**
	 * Batch group ID for deferred request grouping. Passing
	 * {@link ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING} auto-submits
	 * the call immediately. For any other deferred group, do not `await` the call
	 * before calling {@link ODataV2ModelPromisifier#submitChanges}.
	 */
	groupId?: string;
	/**
	 * Custom HTTP headers applied to the request. Avoid setting
	 * `headers["If-Match"]` when also passing `eTag`.
	 */
	headers?: Record<string, string>;
	/** ETag for optimistic concurrency control. Sent as `If-Match` (do not also set `headers["If-Match"]`). */
	eTag?: string;
	/** When true, the model is refreshed after the request completes */
	refreshAfterChange?: boolean;
	/** Change set ID for grouping changes within a deferred group */
	changeSetId?: string;
	/** Optional parser or Standard Schema applied to the response payload (accepted inline via method overloads; `undefined` here pins the raw overload). */
	parse?: undefined;
	/** When `true`, resolves with {@link V2ResponseResult} (or `{ result, context, response }`) (accepted inline via method overloads; `false` here pins the raw overload). */
	includeResponse?: false;
}

/**
 * Parameters for {@link ODataV2ModelPromisifier#submitChanges}.
 *
 * `parse?: undefined` and `includeResponse?: false` pin the raw overload; pass
 * `parse` or `includeResponse: true` inline to select the typed/envelope
 * {@link ODataV2ModelPromisifier#submitChanges} overloads.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface SubmitChangesOptions {
	/**
	 * Deferred group ID to submit. When omitted, UI5 submits all pending
	 * deferred groups on the model. Register custom deferred groups on the
	 * model without overwriting existing ones:
	 * `model.setDeferredGroups([...model.getDeferredGroups(), "myGroup"])`.
	 */
	groupId?: string;
	/** Optional parser or Standard Schema applied to the batch response payload (accepted inline via method overloads; `undefined` here pins the raw overload). */
	parse?: undefined;
	/** When `true`, resolves with {@link V2ResponseResult} (`{ data, response }`) (accepted inline via method overloads; `false` here pins the raw overload). */
	includeResponse?: false;
}

/**
 * V2 error envelope delivered to `ODataModel.fnError` callbacks. Mirrors the
 * shape that V2 `ODataModel` constructs from the underlying HTTP response.
 * Consumers handling rejected wrapper Promises should narrow against this.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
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
const methodOf = (
	parameters: Omit<FunctionOptions, "parse" | "includeResponse"> | undefined,
): HTTPMethod => parameters?.httpMethod ?? HTTPMethod.GET;

/** The rejection when `contextCreated` reports that no function import matches name and method. */
function noFunctionImport(
	caller: string,
	functionName: string,
	parameters: Omit<FunctionOptions, "parse" | "includeResponse"> | undefined,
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
 * Promise-based wrapper around OData V2 model operations (`read`, `create`,
 * `update`, `remove`, `callFunction`, `callFunctionWithContext`,
 * `submitChanges`). Converts the callback-style API into Promises for cleaner
 * async/await usage.
 *
 * Also registers a deferred batch group for out-of-order function import calls.
 *
 * V2-specific helper. For OData V4 models use `ODataV4ModelHelper` from the
 * same module.
 *
 * Wraps the model by composition and never destroys it. Component-scoped:
 * create in `Component.init()` and call {@link destroy} in `Component.exit()`
 * (or `onExit()` if controller-scoped) so in-flight requests are aborted and
 * the out-of-order deferred group is cleaned up.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
class ODataV2ModelPromisifier extends BaseObject {
	/**
	 * Deferred group ID used for function imports that should be submitted
	 * immediately. Auto-submission applies only to {@link callFunction} and
	 * {@link callFunctionWithContext}.
	 */
	public static readonly GROUP_ID_OUT_OF_ORDER_BATCHING = "OUT_OF_ORDER_BATCHING";

	private readonly _model: ODataModel;
	private readonly _group: DeferredGroupRegistration;

	private _pendingHandles: Set<PendingHandle> = new Set();

	private _destroyed = false;

	/**
	 * Awaits `metadataLoaded(true)` and wraps any rejection in an `Error`
	 * prefixed with `"metadata load failed: "`. V2 caches its metadata Promise
	 * on the model, so calling per request is effectively free.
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
			return Promise.reject(
				new Error(`ODataV2ModelPromisifier destroyed; rejected ${label}`),
			);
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
		this._group = outOfOrderGroups.get(model) ?? { users: 0, owned: false };
		this._ensureOutOfOrderGroup();
		this._group.users++;
		outOfOrderGroups.set(model, this._group);
	}

	private _ensureOutOfOrderGroup(): void {
		const deferredGroups = this._model.getDeferredGroups();
		if (!deferredGroups.includes(ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING)) {
			this._model.setDeferredGroups([
				...deferredGroups,
				ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			]);
			this._group.owned = true;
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
	 * Returns whether {@link destroy} has been called on this promisifier.
	 *
	 * @returns `true` once `destroy()` was called
	 * @since 0.1.0
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Aborts in-flight requests and tears down the base object. The last wrapper
	 * removes the deferred group only if a wrapper had to register it. Groups
	 * supplied by the application remain registered. Idempotent.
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

		this._group.users--;
		if (this._group.users === 0) outOfOrderGroups.delete(this._model);
		if (this._group.users === 0 && this._group.owned) {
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
	 * Pass `includeResponse: true` to resolve with a {@link V2ResponseResult}
	 * (`{ data, response }`) carrying the raw V2 HTTP response metadata
	 * (`statusCode`, `headers`, `body`, etc.) alongside the payload.
	 *
	 * V2 entity-set reads resolve with `{ results: TItem[] }`; single-entity
	 * reads resolve with `TItem` directly. Shape `parse` accordingly.
	 *
	 * @param path - The OData entity path or entity-set path
	 * @param parameters - URL parameters, filters, sorters, optional `includeResponse`, and the `parse` step
	 * @returns A promise resolving with the parsed response, or {@link V2ResponseResult} when `includeResponse: true`
	 *
	 * @example
	 * const { results } = await promisifier.read("/Products", {
	 *   filters: [new Filter("Status", FilterOperator.EQ, "A")],
	 *   parse: z.object({ results: z.array(Product) }),
	 * });
	 */
	public read<P extends Parser>(
		path: string,
		parameters: Omit<ReadOptions, "parse" | "includeResponse"> & {
			parse: P;
			includeResponse: true;
		},
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public read(
		path: string,
		parameters: Omit<ReadOptions, "includeResponse"> & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public read<P extends Parser>(
		path: string,
		parameters: Omit<ReadOptions, "parse"> & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Reads data from the OData service. Without `parse` the response is
	 * `unknown`; narrow or cast it at the call site. Pass `includeResponse: true`
	 * to resolve with {@link V2ResponseResult} (`{ data, response }`).
	 *
	 * @param path - The OData entity path or entity-set path
	 * @param parameters - Optional URL parameters, filters, and sorters
	 * @returns A promise resolving with the response data
	 */
	public read(path: string, parameters?: ReadOptions): Promise<unknown>;
	public read(
		path: string,
		parameters?: Omit<ReadOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
	): Promise<unknown>;
	public read(
		path: string,
		parameters?: Omit<ReadOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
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
				success: successHandler(
					settle,
					label,
					parameters?.parse,
					parameters?.includeResponse,
				),
				error: settle.reject,
			}),
		);
	}

	/**
	 * Creates a new entity in the OData service and checks the response with
	 * `parse`. The resolved type is inferred from `parse`; see {@link read}
	 * for how schemas and functions are applied.
	 *
	 * Pass `includeResponse: true` to resolve with a {@link V2ResponseResult}
	 * (`{ data, response }`) carrying raw V2 HTTP response metadata.
	 *
	 * @param path - The OData entity set path (e.g. "/Products")
	 * @param data - The entity data to create
	 * @param parameters - URL parameters, group ID, optional `includeResponse`, and the `parse` step
	 * @returns A promise resolving with the parsed created entity, or {@link V2ResponseResult} when `includeResponse: true`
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
		parameters: Omit<CreateOptions, "parse" | "includeResponse"> & {
			parse: P;
			includeResponse: true;
		},
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public create(
		path: string,
		data: object,
		parameters: Omit<CreateOptions, "includeResponse"> & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public create<P extends Parser>(
		path: string,
		data: object,
		parameters: Omit<CreateOptions, "parse"> & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Creates a new entity in the OData service. Without `parse` the
	 * response is `unknown`. Pass `includeResponse: true` to resolve with
	 * {@link V2ResponseResult} (`{ data, response }`).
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
		parameters?: Omit<CreateOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
	): Promise<unknown>;
	public create(
		path: string,
		data: object,
		parameters?: Omit<CreateOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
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
				success: successHandler(
					settle,
					label,
					parameters?.parse,
					parameters?.includeResponse,
				),
				error: settle.reject,
			}),
		);
	}

	/**
	 * Updates an existing entity in the OData service and checks the response
	 * with `parse`. The resolved type is inferred from `parse`; see
	 * {@link read} for how schemas and functions are applied.
	 *
	 * Pass `includeResponse: true` to resolve with a {@link V2ResponseResult}
	 * (`{ data, response }`) carrying raw V2 HTTP response metadata.
	 *
	 * @param path - The entity path (e.g. "/Products('123')")
	 * @param data - The fields to update
	 * @param parameters - URL parameters, group ID, eTag, optional `includeResponse`, and the `parse` step
	 * @returns A promise resolving with the parsed response, or {@link V2ResponseResult} when `includeResponse: true`
	 */
	public update<P extends Parser>(
		path: string,
		data: object,
		parameters: Omit<UpdateOptions, "parse" | "includeResponse"> & {
			parse: P;
			includeResponse: true;
		},
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public update(
		path: string,
		data: object,
		parameters: Omit<UpdateOptions, "includeResponse"> & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public update<P extends Parser>(
		path: string,
		data: object,
		parameters: Omit<UpdateOptions, "parse"> & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Updates an existing entity in the OData service. Without `parse` the
	 * response is `unknown`. Pass `includeResponse: true` to resolve with
	 * {@link V2ResponseResult} (`{ data, response }`).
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
		parameters?: Omit<UpdateOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
	): Promise<unknown>;
	public update(
		path: string,
		data: object,
		parameters?: Omit<UpdateOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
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
				success: successHandler(
					settle,
					label,
					parameters?.parse,
					parameters?.includeResponse,
				),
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
		parameters: Omit<RemoveOptions, "includeResponse"> & { includeResponse: true },
	): Promise<V2ResponseResult<void>>;
	public remove(path: string, parameters?: RemoveOptions): Promise<void>;
	public remove(
		path: string,
		parameters?: Omit<RemoveOptions, "includeResponse"> & { includeResponse?: boolean },
	): Promise<void | V2ResponseResult<void>>;
	public remove(
		path: string,
		parameters?: Omit<RemoveOptions, "includeResponse"> & { includeResponse?: boolean },
	): Promise<void | V2ResponseResult<void>> {
		const includeResponse = parameters?.includeResponse === true;
		return this._gatedExec<void | V2ResponseResult<void>>(
			`remove ${path}`,
			({ resolve, reject }) =>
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
	 * Pass `includeResponse: true` to resolve with a {@link V2ResponseResult}
	 * (`{ data, response }`) carrying raw V2 HTTP response metadata.
	 *
	 * @param functionName - The function import name (e.g. "/GetPrice")
	 * @param parameters - HTTP method, URL parameters, group ID, optional `includeResponse`, and the `parse` step
	 * @returns A promise resolving with the parsed function import result (or
	 *   {@link V2ResponseResult} when `includeResponse: true`). Also rejects
	 *   when `functionName` lacks the leading slash or no function import in
	 *   metadata matches the name and HTTP method.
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
		parameters: Omit<FunctionOptions, "parse" | "includeResponse"> & {
			parse: P;
			includeResponse: true;
		},
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public callFunction(
		functionName: string,
		parameters: Omit<FunctionOptions, "includeResponse"> & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public callFunction<P extends Parser>(
		functionName: string,
		parameters: Omit<FunctionOptions, "parse"> & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Calls an OData function import. Without `parse` the result is
	 * `unknown`. When using the out-of-order batching group, automatically
	 * submits the deferred group so the call executes immediately. Pass
	 * `includeResponse: true` to resolve with {@link V2ResponseResult}
	 * (`{ data, response }`).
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
		parameters?: Omit<FunctionOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
	): Promise<unknown>;
	public callFunction(
		functionName: string,
		parameters?: Omit<FunctionOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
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
	 * {@link read} for how schemas and functions are applied. Pass
	 * `includeResponse: true` to resolve with `{ result, context, response }`,
	 * where `response` is the raw {@link V2ODataResponse} metadata.
	 *
	 * @param functionName - The function import name (e.g. "/CreateOrder")
	 * @param parameters - HTTP method, URL parameters, group ID, headers, eTag, optional `includeResponse`, and the `parse` step
	 * @returns A promise resolving with `{ result, context }` (or
	 *   `{ result, context, response }` when `includeResponse: true`) once the
	 *   backend responds; `result` is the parsed response data. Rejects on the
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
		parameters: Omit<FunctionOptions, "parse" | "includeResponse"> & {
			parse: P;
			includeResponse: true;
		},
	): Promise<{
		result: ParserOutput<P>;
		context: Context;
		response: V2ODataResponse | undefined;
	}>;
	public callFunctionWithContext(
		functionName: string,
		parameters: Omit<FunctionOptions, "includeResponse"> & { includeResponse: true },
	): Promise<{ result: unknown; context: Context; response: V2ODataResponse | undefined }>;
	public callFunctionWithContext<P extends Parser>(
		functionName: string,
		parameters: Omit<FunctionOptions, "parse"> & { parse: P },
	): Promise<{ result: ParserOutput<P>; context: Context }>;
	/**
	 * Calls an OData function import and returns both the response data and
	 * the function-import `Context`. Without `parse` the result is
	 * `unknown`. Pass `includeResponse: true` to also receive the raw
	 * {@link V2ODataResponse} as `response`.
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
		parameters?: Omit<FunctionOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
	): Promise<{ result: unknown; context: Context; response?: V2ODataResponse }>;
	public callFunctionWithContext(
		functionName: string,
		parameters?: Omit<FunctionOptions, "parse" | "includeResponse"> & {
			parse?: Parser;
			includeResponse?: boolean;
		},
	): Promise<{ result: unknown; context: Context; response?: V2ODataResponse }> {
		const label = `callFunctionWithContext ${functionName}`;
		const includeResponse = parameters?.includeResponse === true;
		return this._gatedExec<{ result: unknown; context: Context; response?: V2ODataResponse }>(
			label,
			({ resolve, reject }) => {
				let contextPromise: Promise<Context> | undefined;
				let pendingParsed:
					| { value: unknown; response: V2ODataResponse | undefined }
					| undefined;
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
						() =>
							reject(
								noFunctionImport(
									"callFunctionWithContext",
									functionName,
									parameters,
								),
							),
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
		options: Omit<SubmitChangesOptions, "parse" | "includeResponse"> & {
			parse: P;
			includeResponse: true;
		},
	): Promise<V2ResponseResult<ParserOutput<P>>>;
	public submitChanges(
		options: Omit<SubmitChangesOptions, "includeResponse"> & { includeResponse: true },
	): Promise<V2ResponseResult<unknown>>;
	public submitChanges<P extends Parser>(
		options: Omit<SubmitChangesOptions, "parse"> & { parse: P },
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
			| (Omit<SubmitChangesOptions, "parse" | "includeResponse"> & {
					parse?: Parser;
					includeResponse?: boolean;
			  }),
	): Promise<unknown>;
	public submitChanges(
		groupIdOrOptions?:
			| string
			| (Omit<SubmitChangesOptions, "parse" | "includeResponse"> & {
					parse?: Parser;
					includeResponse?: boolean;
			  }),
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
		parameters: Omit<FunctionOptions, "parse" | "includeResponse"> | undefined,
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
		parameters: Omit<FunctionOptions, "parse" | "includeResponse"> | undefined,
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
