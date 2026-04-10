import BaseObject from "sap/ui/base/Object";
import type ODataModel from "sap/ui/model/odata/v2/ODataModel";
import { HTTPMethod } from "./types";
import type { ReadParameters, WriteParameters, FunctionParameters } from "./types";

/**
 * Promise-based wrapper around OData V2 model operations (read, create, update,
 * remove, callFunction). Converts the callback-style API into Promises for
 * cleaner async/await usage.
 *
 * Also registers a deferred batch group for out-of-order function import calls.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export default class ODataV2ModelPromisifier extends BaseObject {
	/** Deferred group ID used for function imports that should be submitted immediately. */
	public static readonly GROUP_ID_OUT_OF_ORDER_BATCHING = "OUT_OF_ORDER_BATCHING";

	private readonly model: ODataModel;

	/**
	 * Forwarded delegate for {@link ODataModel#createKey}. Assigned dynamically
	 * in the constructor via {@link createMethodMapping} so consumers can call
	 * `promisifier.createKey(...)` instead of `promisifier.getModel().createKey(...)`.
	 */
	public createKey!: ODataModel["createKey"];

	/**
	 * Creates a new promisifier wrapping the given OData V2 model.
	 * Registers the deferred batch group for out-of-order function imports
	 * and binds the forwarded delegates to the wrapped model.
	 *
	 * @param model - The OData V2 model instance to wrap
	 */
	constructor(model: ODataModel) {
		super();
		this.model = model;

		// Register deferred group if not already present
		const deferredGroups = this.model.getDeferredGroups() ?? [];
		if (!deferredGroups.includes(ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING)) {
			this.model.setDeferredGroups([
				...deferredGroups,
				ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			]);
		}

		this.createMethodMapping(this.model);
	}

	/**
	 * Forwards a curated set of `ODataModel` methods as bound delegates on
	 * this facade so consumers can write `promisifier.createKey(...)` instead
	 * of `promisifier.getModel().createKey(...)`.
	 *
	 * Why not plain inheritance? Extending `ODataModel` directly to build a
	 * "fully promisified" subclass breaks UI5's native binding machinery,
	 * which walks the prototype chain and expects the concrete model class.
	 * An allow-listed delegate pattern sidesteps that entirely while still
	 * giving consumers a single-object API surface.
	 *
	 * To forward an additional method: (1) declare it above as a
	 * `public <name>!: ODataModel["<name>"]` class field so the type surface
	 * stays honest, and (2) add its name to the `forwardable` array below.
	 * Methods already implemented on this facade must not be added — there
	 * is no dedup, and the delegate assignment would overwrite them.
	 */
	private createMethodMapping(model: ODataModel): void {
		const forwardable: ReadonlyArray<keyof ODataModel> = ["createKey"];
		for (const name of forwardable) {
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
	 */
	public getModel(): ODataModel {
		return this.model;
	}

	// The @openui5/types definitions for ODataModel do not include the callback-style
	// method signatures (success/error in options object). The 'as any' casts below
	// are necessary to pass these options. This is a known limitation of the type
	// definitions, not a type safety issue -- the runtime API accepts these options.

	/**
	 * Reads data from the OData service.
	 *
	 * @param path - The OData entity set path (e.g. "/Products")
	 * @param parameters - Optional URL parameters, filters, and sorters
	 * @returns A promise resolving with the response data
	 *
	 * @example
	 * const result = await promisifier.read<Products>("/Products", {
	 *   filters: [new Filter("Status", FilterOperator.EQ, "A")],
	 * });
	 */
	public read<T = unknown>(path: string, parameters?: ReadParameters): Promise<T> {
		return new Promise((resolve, reject) => {
			(this.model as any).read(path, {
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
	 * @param path - The OData entity set path (e.g. "/Products")
	 * @param data - The entity data to create
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise resolving with the created entity
	 *
	 * @example
	 * const created = await promisifier.create("/Products", {
	 *   Name: "Widget",
	 *   Price: 9.99,
	 * });
	 */
	public create<T = unknown>(
		path: string,
		data: object,
		parameters?: WriteParameters,
	): Promise<T> {
		return new Promise((resolve, reject) => {
			(this.model as any).create(path, data, {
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
	 * @param path - The entity path (e.g. "/Products('123')")
	 * @param data - The fields to update
	 * @param parameters - Optional URL parameters and group ID
	 * @returns A promise resolving with the updated entity
	 *
	 * @example
	 * await promisifier.update("/Products('123')", { Price: 12.99 });
	 */
	public update<T = unknown>(
		path: string,
		data: object,
		parameters?: WriteParameters,
	): Promise<T> {
		return new Promise((resolve, reject) => {
			(this.model as any).update(path, data, {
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
	 */
	public remove(path: string, parameters?: WriteParameters): Promise<void> {
		return new Promise((resolve, reject) => {
			(this.model as any).remove(path, {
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
			(this.model as any).callFunction(functionName, {
				method: parameters?.httpMethod ?? HTTPMethod.GET,
				urlParameters: parameters?.urlParameters,
				groupId: parameters?.groupId,
				success: (data: T) => resolve(data),
				error: (error: Error) => reject(error),
			});

			// Auto-submit if using the out-of-order batching group
			if (parameters?.groupId === ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING) {
				this.model.submitChanges({
					groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
					error: (error: Error) => reject(error),
				});
			}
		});
	}
}
