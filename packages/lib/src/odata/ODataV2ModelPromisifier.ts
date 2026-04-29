import BaseObject from "sap/ui/base/Object";
import type Filter from "sap/ui/model/Filter";
import type Sorter from "sap/ui/model/Sorter";
import type ODataModel from "sap/ui/model/odata/v2/ODataModel";

/** HTTP methods supported by OData function imports. */
export enum HTTPMethod {
	/** HTTP GET */
	GET = "GET",
	/** HTTP POST */
	POST = "POST",
	/** HTTP PUT */
	PUT = "PUT",
	/** HTTP PATCH */
	PATCH = "PATCH",
	/** HTTP DELETE */
	DELETE = "DELETE",
}

/** Parameters for OData read operations. */
export interface ReadParameters {
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** OData filters applied to the read */
	filters?: Filter[];
	/** OData sorters applied to the read */
	sorters?: Sorter[];
}

/** Parameters for OData write operations (create, update, remove). */
export interface WriteParameters {
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** Batch group ID for deferred request grouping */
	groupId?: string;
}

/** Parameters for OData function import calls. */
export interface FunctionParameters {
	/** HTTP method for the function import (default: GET) */
	httpMethod?: HTTPMethod;
	/** URL query parameters appended to the request */
	urlParameters?: Record<string, string>;
	/** Batch group ID for deferred request grouping */
	groupId?: string;
}

/**
 * Single source of truth for the set of `ODataModel` methods forwarded as
 * bound delegates on this facade. To forward an additional method, add its
 * name here; the class-level type surface and the runtime binding loop
 * both derive from this array, so nothing else needs to change.
 *
 * Methods already implemented on the facade (e.g. `read`, `create`, …) must
 * NOT be added; there is no dedup, and the delegate assignment below would
 * overwrite the promisified versions at construction time.
 */
const FORWARDABLE_METHODS = ["createKey"] as const satisfies readonly (keyof ODataModel)[];

/**
 * Derived type surface of all forwarded delegates. Produced by mapping over
 * {@link FORWARDABLE_METHODS} so there is exactly one place to edit when the
 * forwarded set changes.
 */
type ForwardedMethods = {
	[K in (typeof FORWARDABLE_METHODS)[number]]: ODataModel[K];
};

/**
 * Declaration merge: tells TypeScript that the class also exposes every
 * method named in {@link FORWARDABLE_METHODS}, typed against the real
 * `ODataModel` signatures. The runtime bindings are installed by
 * `_createMethodMapping()` from the constructor; this merged interface is
 * the compile-time half of that contract, nothing more.
 *
 * The interface/class merge is intentional and the whole point of the
 * derived-types pattern: the `FORWARDABLE_METHODS` array is the single
 * source of truth, and the type surface of the class follows it. The
 * `no-unsafe-declaration-merging` rule flags this shape because the
 * interface properties aren't initialised in the class body; in our case
 * the constructor installs the runtime bindings via `_createMethodMapping`,
 * so the disable is load-bearing, not cosmetic.
 */
// oxlint-disable-next-line typescript-eslint/no-unsafe-declaration-merging
interface ODataV2ModelPromisifier extends ForwardedMethods {}

/**
 * Promise-based wrapper around OData V2 model operations (read, create, update,
 * remove, callFunction). Converts the callback-style API into Promises for
 * cleaner async/await usage.
 *
 * Also registers a deferred batch group for out-of-order function import calls,
 * and forwards an allow-listed set of `ODataModel` methods (see
 * {@link FORWARDABLE_METHODS}) as bound delegates so consumers can write
 * `promisifier.createKey(...)` instead of `promisifier.getModel().createKey(...)`.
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

	/**
	 * Creates a new promisifier wrapping the given OData V2 model.
	 * Registers the deferred batch group for out-of-order function imports
	 * and binds the forwarded delegates to the wrapped model.
	 *
	 * @param model - The OData V2 model instance to wrap
	 * @since 0.1.0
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

		this._createMethodMapping(this._model);
	}

	/**
	 * Walks {@link FORWARDABLE_METHODS} and installs each entry as a bound
	 * delegate on this instance, so `promisifier.<name>(...)` dispatches
	 * directly to the wrapped model without an extra `.getModel()` hop.
	 *
	 * Why not plain inheritance? Extending `ODataModel` directly to build a
	 * "fully promisified" subclass breaks UI5's native binding machinery,
	 * which walks the prototype chain and expects the concrete model class.
	 * An allow-listed delegate pattern sidesteps that entirely while still
	 * giving consumers a single-object API surface.
	 */
	private _createMethodMapping(model: ODataModel): void {
		for (const name of FORWARDABLE_METHODS) {
			const member = model[name] as unknown;
			if (typeof member === "function") {
				(this as unknown as Record<string, unknown>)[name] = (
					member as (...args: unknown[]) => unknown
				).bind(model);
			}
		}
	}

	/**
	 * Returns the underlying OData V2 model.
	 *
	 * @returns The wrapped OData model
	 * @since 0.1.0
	 */
	public getModel(): ODataModel {
		return this._model;
	}

	/**
	 * Removes the out-of-order batching group from the wrapped model's
	 * deferred-groups list and tears down the base object. Idempotent.
	 *
	 * @since 0.1.0
	 */
	public destroy(): void {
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
	 *
	 * @since 0.1.0
	 */
	public read<T = unknown>(path: string, parameters?: ReadParameters): Promise<T> {
		return new Promise((resolve, reject) => {
			this._model.read(path, {
				urlParameters: parameters?.urlParameters,
				filters: parameters?.filters,
				sorters: parameters?.sorters,
				success: (data: T) => resolve(data),
				error: (error: Error) => reject(error),
			});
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
	 *
	 * @since 0.1.0
	 */
	public create<T = unknown>(
		path: string,
		data: object,
		parameters?: WriteParameters,
	): Promise<T> {
		return new Promise((resolve, reject) => {
			this._model.create(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				success: (responseData: T) => resolve(responseData),
				error: (error: Error) => reject(error),
			});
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
	 *
	 * @since 0.1.0
	 */
	public update<T = unknown>(
		path: string,
		data: object,
		parameters?: WriteParameters,
	): Promise<T> {
		return new Promise((resolve, reject) => {
			this._model.update(path, data, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				success: (responseData: T) => resolve(responseData),
				error: (error: Error) => reject(error),
			});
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
	 *
	 * @since 0.1.0
	 */
	public remove(path: string, parameters?: WriteParameters): Promise<void> {
		return new Promise((resolve, reject) => {
			this._model.remove(path, {
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				success: () => resolve(),
				error: (error: Error) => reject(error),
			});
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
	 *
	 * @since 0.1.0
	 */
	public callFunction<T = unknown>(
		functionName: string,
		parameters?: FunctionParameters,
	): Promise<T> {
		return new Promise((resolve, reject) => {
			this._model.callFunction(functionName, {
				method: parameters?.httpMethod ?? HTTPMethod.GET,
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				success: (data: T) => resolve(data),
				error: (error: Error) => reject(error),
			});

			// Auto-submit if using the out-of-order batching group. Both this
			// `error` callback and the `callFunction.error` above can settle
			// the Promise; native Promise idempotence guarantees first-wins,
			// so a late submit error after `callFunction.success` is a silent
			// no-op (no unhandled rejection, no resolved-then-rejected drift).
			if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
				this._model.submitChanges({
					groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
					error: (error: Error) => reject(error),
				});
			}
		});
	}
}

export default ODataV2ModelPromisifier;
