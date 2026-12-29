import BaseObject from "sap/ui/base/Object";
import type Message from "sap/ui/core/message/Message";
import type Filter from "sap/ui/model/Filter";
import type Sorter from "sap/ui/model/Sorter";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataMetaModel from "sap/ui/model/odata/v4/ODataMetaModel";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import { SchemaValidationError, runParser, type Parser, type ParserOutput } from "./Parse";

export { SchemaValidationError };
export type { Parser, ParserOutput };

/**
 * Key property values of an entity, in OData JSON format: `Edm.Int64`,
 * `Edm.Decimal` and `Edm.Guid` values are strings.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export type EntityKey = Record<string, string | number | boolean>;

/**
 * An entity addressed by its entity set and complete key.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface EntityTarget {
	/** Entity set name as in $metadata, without a leading "/" (e.g. `"Products"`). */
	entitySet: string;
	/** Every key property of the entity type. A missing one rejects the call. */
	key: EntityKey;
}

type BindContextParameters = Omit<
	NonNullable<Parameters<ODataModel["bindContext"]>[2]>,
	"$$groupId"
>;
type BindListParameters = Omit<
	NonNullable<Parameters<ODataModel["bindList"]>[4]>,
	"$$groupId" | "$$separate" | "$$getKeepAliveContext"
>;

/**
 * Options for {@link ODataV4ModelHelper#requestObject}.
 *
 * Reads run on the model's default group. On an application (API) group they
 * wait for someone else's `submitBatch`, so give the helper a model whose
 * default group is `$auto` or `$direct`.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface RequestObjectOptions {
	/** Binding parameters (`$select`, `$expand`, custom query options). `$$groupId` is not supported. */
	parameters?: BindContextParameters;
	/** Optional parser or Standard Schema applied to the entity payload. */
	parse?: undefined;
}

/**
 * Options for {@link ODataV4ModelHelper#requestList}. Reads run on the model's
 * default group, as for {@link RequestObjectOptions}.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface RequestListOptions {
	/**
	 * Binding parameters (`$select`, `$expand`, `$orderby`, `$filter`,
	 * `$$operationMode`, custom query options). Reads use the model's default
	 * group (`$$groupId` is unsupported). The helper destroys the binding
	 * after reading the rows, so it rejects `$$separate` and `$$getKeepAliveContext`.
	 * Use `$expand` alone to include navigation properties. With `$count`,
	 * the result still contains only the rows.
	 * UI5 disallows `$top`/`$skip` (use `start`/`length` instead).
	 * When combined with `filters` / `sorters`, UI5 AND-combines `filters` with
	 * `parameters.$filter` and appends `parameters.$orderby` after `sorters`.
	 */
	parameters?: BindListParameters;
	/**
	 * Needs `operationMode: Server` on the model or `$$operationMode` in
	 * `parameters`; UI5 throws otherwise. Combined with `parameters.$filter`
	 * via logical AND by UI5.
	 */
	filters?: Filter | Filter[];
	/**
	 * Same operation-mode requirement as `filters`. Combined with
	 * `parameters.$orderby` (UI5 applies `sorters` before `parameters.$orderby`).
	 */
	sorters?: Sorter | Sorter[];
	/** Index of the first row. Default 0. */
	start?: number;
	/**
	 * Number of rows, > 0. Default `Infinity` (not the model size limit of 100).
	 * `@odata.nextLink` is not followed: a default-length read that the server
	 * pages rejects instead of resolving a short result. Pass `start`/`length`
	 * to page explicitly.
	 */
	length?: number;
	/** Optional parser or Standard Schema applied to the row array. */
	parse?: undefined;
}

/**
 * Options for {@link ODataV4ModelHelper#invoke}.
 *
 * Not supported: `bReplaceWithRVC`, `$$inheritExpandSelect`, and binding
 * parameters on the operation binding.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface InvokeOptions {
	/**
	 * Binding parameter of a bound operation; omit for an unbound one.
	 * - `EntityTarget`: absolute path, no `If-Match` ({@link ignoreETag} is a
	 *   no-op), no return value context; uses `groupId` or the model's group.
	 * - V4 `Context` (already read): relative binding, sends its ETag unless
	 *   {@link ignoreETag} is `true`, inherits the Context's group when
	 *   {@link groupId} is omitted, and may yield a return value context. The
	 *   helper never destroys it; UI5 may patch it with the result when the
	 *   action returns the same entity.
	 */
	entity?: EntityTarget | Context;
	/** Operation parameters, kept apart from the entity key. `undefined` values are skipped; `null` is sent. */
	parameters?: Record<string, unknown>;
	/**
	 * Passed to UI5's `invoke(groupId)`. When omitted, UI5 uses the Context's
	 * group for a Context `entity`, otherwise the model's group; the helper
	 * records that effective group either way, so `submitBatch` covers the call.
	 * On an application group the call settles only after `submitBatch(groupId)`.
	 * `$stream` is not supported, passed or inherited.
	 */
	groupId?: string;
	/**
	 * Passed as `bIgnoreETag` to UI5's `ODataContextBinding#invoke`. When `true`,
	 * UI5 sends `If-Match: *` for bound actions on a V4 `Context` to actively
	 * ignore the entity's ETag (no-op for unbound operations, `EntityTarget`
	 * bindings, or read contexts without an ETag).
	 *
	 * @since 0.1.0
	 */
	ignoreETag?: boolean;
	/**
	 * Passed as `fnOnStrictHandlingFailed` to UI5's `ODataContextBinding#invoke`.
	 * Enables SAP RAP `Prefer: handling=strict` for **actions** (does not apply
	 * to functions): when the backend responds with HTTP 412 and
	 * `Preference-applied: handling=strict`, UI5 invokes this callback with the
	 * extracted {@link Message} items. Resolve `true` to repeat the action
	 * without strict handling, or `false` to reject with a canceled error
	 * (`err.canceled === true`).
	 *
	 * On an application group, UI5 re-queues a confirmed retry onto the same
	 * group; when submitted via {@link ODataV4ModelHelper#submitBatch}, the
	 * helper submits that follow-up batch automatically.
	 *
	 * @since 0.1.0
	 */
	onStrictHandlingFailed?: (messages: Message[]) => Promise<boolean>;
	/** Optional parser or Standard Schema applied to the unwrapped operation result. */
	parse?: undefined;
}

/** A helper call that has not settled yet. */
type Pending = {
	label: string;
	groupId: string | undefined;
	promise: Promise<unknown>;
	/** Resolves once the call's UI5 request is enqueued, or the call failed before that. */
	queued: Promise<void>;
	reject(e: unknown): void;
	markQueued(): void;
};

/** One overload of an action or function in the $metadata JSON (`ODataMetaModel#requestData`). */
type Overload = {
	$kind?: "Action" | "Function";
	$IsBound?: boolean;
	$Parameter?: Array<{ $Type: string; $isCollection?: boolean }>;
	$ReturnType?: { $Type: string; $isCollection?: boolean };
};

/** The resolved operation: the name to put in the binding path and the overload that shapes the result. */
type Operation = { name: string; overload: Overload | undefined };

function fail(method: string, message: string): Error {
	return new Error(`ODataV4ModelHelper.${method}: ${message}`);
}

/** The rejection for a call in flight at destroy. The request may still go out, so it does not say "aborted". */
function destroyedError(label: string): Error {
	return new Error(
		"ODataV4ModelHelper destroyed; rejected in-flight " +
			label +
			" (the request may still be sent)",
	);
}

function checkAbsolute(path: string, method: string): void {
	if (!path.startsWith("/")) throw fail(method, `path must be absolute: ${path}`);
}

function entitySetMetaPath(target: EntityTarget, method: string): string {
	if (target.entitySet === "" || target.entitySet.startsWith("/")) {
		throw fail(
			method,
			`entitySet must be a non-empty name without a leading "/": ${target.entitySet}`,
		);
	}
	return "/" + target.entitySet;
}

/** Runtime guard for JavaScript callers; the parameter types already exclude `$$groupId`. */
function rejectGroupId(parameters: object | undefined, method: string): void {
	if ((parameters as { $$groupId?: unknown } | undefined)?.$$groupId !== undefined) {
		throw fail(method, "$$groupId is not supported; reads use the model's default group");
	}
}

/** A one-shot binding cannot receive later updates or own long-lived contexts. */
function checkListParameters(parameters: BindListParameters | undefined): void {
	if (!parameters) return;
	rejectGroupId(parameters, "requestList");
	if ("$$separate" in parameters && parameters.$$separate !== undefined) {
		throw fail(
			"requestList",
			"$$separate is not supported for one-shot reads. Use $expand alone",
		);
	}
	if ("$$getKeepAliveContext" in parameters && parameters.$$getKeepAliveContext !== undefined) {
		throw fail(
			"requestList",
			"$$getKeepAliveContext is not supported because the binding is destroyed after the read",
		);
	}
}

/** Strips one trailing "(...)" and checks the name's shape against how it is addressed. */
function operationName(operation: string, bound: boolean): string {
	const name = operation.replace(/\(\.\.\.\)$/, "");
	if (name === "" || name.includes("(") || name.includes("/")) {
		throw fail("invoke", `invalid operation name '${operation}'`);
	}
	if (!bound && name.includes(".")) {
		throw fail(
			"invoke",
			`unbound operations are addressed by their ActionImport/FunctionImport name, not the qualified name, got '${operation}'`,
		);
	}
	return name;
}

const isEntityTarget = (entity: EntityTarget | Context): entity is EntityTarget =>
	typeof entity === "object" && entity !== null && "entitySet" in entity;

const isBoundTo = (overload: Overload, type: string): boolean =>
	overload.$IsBound === true &&
	overload.$Parameter?.[0]?.$Type === type &&
	overload.$Parameter[0].$isCollection !== true;

/**
 * Unwraps primitive, enum, and collection results from `{ value }`; everything else passes through
 * unchanged, including the `{}` that UI5 makes of an action's 204 to carry the ETag.
 */
async function resultOf(
	meta: ODataMetaModel,
	overload: Overload | undefined,
	data: unknown,
): Promise<unknown> {
	const returnType = overload?.$ReturnType;
	if (returnType === undefined) return data;
	const unwrapped =
		returnType.$isCollection === true ||
		returnType.$Type.startsWith("Edm.") ||
		((await meta.requestObject("/" + returnType.$Type)) as { $kind?: string } | undefined)
			?.$kind === "EnumType";
	return unwrapped ? (data as { value?: unknown } | undefined)?.value : data;
}

/** Finds the one loaded operation named `name`, in any schema, that is bound to `type`. */
async function qualify(meta: ODataMetaModel, name: string, type: string): Promise<string> {
	const data = (await meta.requestData()) as Record<string, unknown>;
	const matches = Object.keys(data).filter((key) => {
		const value = data[key];
		return (
			key.endsWith("." + name) &&
			Array.isArray(value) &&
			(value as Overload[]).some((overload) => isBoundTo(overload, type))
		);
	});
	if (matches.length === 1) return matches[0];
	throw fail(
		"invoke",
		matches.length === 0
			? `no operation '${name}' bound to ${type} in the loaded $metadata; check the name and the entity, or pass the namespace-qualified name for an operation from a referenced service`
			: `'${name}' is ambiguous for ${type}: ${matches.join(", ")}; pass the namespace-qualified name`,
	);
}

/**
 * Promise-first helper around an OData V4 `ODataModel` for freestyle
 * controllers: one-shot entity and list reads, bound and unbound operations,
 * and batch submission with per-call failure aggregation.
 *
 * Every data call creates its own binding, awaits UI5, reads plain data and
 * destroys the binding once UI5 has settled. An optional `parse` step (a
 * Standard Schema or a function, the same contract as
 * `ODataV2ModelPromisifier`) types the result; without it the result is
 * `unknown`.
 *
 * Reads always run on the model's default group and are never part of
 * {@link #submitBatch}. Operations can be parked on an application group and
 * sent together with `submitBatch`, which reports every failed call.
 *
 * Wraps the model by composition and never destroys it. Component-scoped:
 * create in `Component.init()`, destroy in `Component.exit()`.
 *
 * @example
 * const helper = new ODataV4ModelHelper(component.getModel() as ODataModel);
 * const order = await helper.requestObject(
 *   { entitySet: "Orders", key: { OrderID: 10248 } },
 *   { parameters: { $select: "OrderID,ShipName" }, parse: Order },
 * );
 * void helper.invoke("Confirm", { entity: { entitySet: "Orders", key: { OrderID: 10248 } }, groupId: "save" });
 * void helper.invoke("Confirm", { entity: { entitySet: "Orders", key: { OrderID: 10249 } }, groupId: "save" });
 * await helper.submitBatch("save"); // rejects with an AggregateError of the failed calls' reasons
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
class ODataV4ModelHelper extends BaseObject {
	private readonly _model: ODataModel;

	private _pending = new Set<Pending>();

	private _batchRejectors = new Set<() => void>();

	/** Active `submitBatch(groupId)` waiters, used to re-submit strict-handling confirmations on API groups. */
	private readonly _activeSubmits = new Map<string, Set<(reason: unknown) => void>>();

	private readonly _resubmitTimers = new Map<string, ReturnType<typeof setTimeout>>();

	private _destroyed = false;

	/** Plain bound operation names resolved by `qualify`, keyed `<entity type>/<name>`; failed lookups are not stored. */
	private readonly _qualified = new Map<string, string>();

	/**
	 * @param model - The OData V4 model to wrap
	 */
	constructor(model: ODataModel) {
		super();
		this._model = model;
	}

	/**
	 * Returns the underlying OData V4 model.
	 *
	 * @returns The wrapped OData V4 model
	 * @since 0.1.0
	 */
	public getModel(): ODataModel {
		return this._model;
	}

	/**
	 * Registers the call synchronously, runs `work`, applies `parse` and
	 * settles once: the first of success, failure or `destroy()` wins.
	 * `queued` resolves on `markQueued()`, when `work` settles, or on destroy.
	 */
	private _run(
		label: string,
		groupId: string | undefined,
		parse: Parser | undefined,
		work: (markQueued: () => void) => Promise<unknown>,
	): Promise<unknown> {
		if (this._destroyed) {
			return Promise.reject(new Error("ODataV4ModelHelper destroyed; rejected " + label));
		}
		const { promise, resolve, reject } = Promise.withResolvers<unknown>();
		const { promise: queued, resolve: markQueued } = Promise.withResolvers<void>();
		const entry: Pending = { label, groupId, promise, queued, reject, markQueued };
		this._pending.add(entry);
		const settle = async (): Promise<void> => {
			try {
				const data = await work(markQueued);
				markQueued();
				if (this._destroyed) return;
				resolve(parse === undefined ? data : await runParser(parse, data, label));
			} catch (error) {
				markQueued();
				reject(error);
			} finally {
				this._pending.delete(entry);
			}
		};
		void settle();
		return promise;
	}

	/** Absolute entity path from a string (verbatim) or an EntityTarget (key predicate from metadata). */
	private async _entityPath(target: string | EntityTarget, method: string): Promise<string> {
		if (typeof target === "string") {
			checkAbsolute(target, method);
			return target;
		}
		const metaPath = entitySetMetaPath(target, method);
		const predicate = await this._model.requestKeyPredicate(metaPath, target.key);
		if (predicate === undefined) {
			throw fail(
				method,
				`incomplete key for ${target.entitySet}: got [${Object.keys(target.key).join(", ")}]`,
			);
		}
		return metaPath + predicate;
	}

	/**
	 * One-shot entity read. Resolves the cloned entity data, checked by `parse`.
	 *
	 * @param target - An absolute entity path, or an entity set plus its key
	 * @param options - Binding parameters and the `parse` step
	 * @returns A promise resolving with the parsed entity
	 *
	 * @example
	 * const product = await helper.requestObject(
	 *   { entitySet: "Products", key: { ProductID: 1 } },
	 *   { parameters: { $expand: "Category" }, parse: Product },
	 * );
	 */
	public requestObject<P extends Parser>(
		target: string | EntityTarget,
		options: Omit<RequestObjectOptions, "parse"> & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * One-shot entity read. Without `parse` the result is `unknown`.
	 *
	 * @param target - An absolute entity path, or an entity set plus its key
	 * @param options - Binding parameters
	 * @returns A promise resolving with the cloned entity data
	 */
	public requestObject(
		target: string | EntityTarget,
		options?: RequestObjectOptions,
	): Promise<unknown>;
	public requestObject(
		target: string | EntityTarget,
		options?: Omit<RequestObjectOptions, "parse"> & { parse?: Parser },
	): Promise<unknown>;
	public requestObject(
		target: string | EntityTarget,
		options?: Omit<RequestObjectOptions, "parse"> & { parse?: Parser },
	): Promise<unknown> {
		const label = `requestObject ${typeof target === "string" ? target : target.entitySet}`;
		return this._run(label, undefined, options?.parse, async () => {
			rejectGroupId(options?.parameters, "requestObject");
			const path = await this._entityPath(target, "requestObject");
			if (this._destroyed) return undefined;
			const binding = this._model.bindContext(path, undefined, options?.parameters);
			try {
				return await binding.getBoundContext().requestObject();
			} finally {
				binding.destroy();
			}
		});
	}

	/**
	 * One-shot collection read. `parse` receives the whole row array (use `z.array(Row)`).
	 *
	 * @param path - An absolute collection path
	 * @param options - Binding parameters, filters, sorters, paging and the `parse` step
	 * @returns A promise resolving with the parsed rows
	 *
	 * @example
	 * const products = await helper.requestList("/Products", {
	 *   parameters: { $select: "ProductID,ProductName", $orderby: "ProductName" },
	 *   start: 0,
	 *   length: 20,
	 *   parse: z.array(Product),
	 * });
	 */
	public requestList<P extends Parser>(
		path: string,
		options: Omit<RequestListOptions, "parse"> & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * One-shot collection read. Without `parse` the result is `unknown[]`.
	 *
	 * @param path - An absolute collection path
	 * @param options - Binding parameters, filters, sorters and paging
	 * @returns A promise resolving with the plain row objects
	 */
	public requestList(path: string, options?: RequestListOptions): Promise<unknown[]>;
	public requestList(
		path: string,
		options?: Omit<RequestListOptions, "parse"> & { parse?: Parser },
	): Promise<unknown>;
	public requestList(
		path: string,
		options?: Omit<RequestListOptions, "parse"> & { parse?: Parser },
	): Promise<unknown> {
		return this._run(`requestList ${path}`, undefined, options?.parse, async () => {
			checkAbsolute(path, "requestList");
			const parameters = options?.parameters;
			checkListParameters(parameters);
			const length = options?.length;
			if (length !== undefined && !(length > 0)) {
				throw fail("requestList", `length must be > 0, got ${length}`);
			}
			const start = options?.start ?? 0;
			const effectiveLength = length ?? Infinity;
			const binding = this._model.bindList(
				path,
				undefined,
				options?.sorters,
				options?.filters,
				parameters,
			);
			try {
				const contexts = await binding.requestContexts(start, effectiveLength);
				// $count can make the length final while @odata.nextLink still hides later rows.
				if (
					effectiveLength === Infinity &&
					(!binding.isLengthFinal() || start + contexts.length < binding.getLength())
				) {
					throw fail(
						"requestList",
						`server-driven paging truncated the result of ${path} at ${contexts.length} rows; pass start/length to page`,
					);
				}
				// Unwrap before destroy: destroying the binding destroys its contexts.
				return contexts.map((context) => context.getObject() as unknown);
			} finally {
				binding.destroy();
			}
		});
	}

	/**
	 * Invokes an action or function after looking it up in $metadata.
	 *
	 * Without `entity` the operation is unbound and `operation` is its
	 * ActionImport/FunctionImport name. With `entity` it is bound and
	 * `operation` is its plain or namespace-qualified name; a plain name is
	 * resolved among the loaded operations bound to the entity's type. A
	 * trailing "(...)" is optional.
	 *
	 * An entity or complex result resolves as the object, a primitive, enum
	 * (`EnumType`), or collection result is unwrapped from UI5's `{ value }`,
	 * and an action without a return type (204) resolves `{}`.
	 *
	 * @param operation - Import name (unbound), or plain or namespace-qualified name (bound)
	 * @param options - Bound entity, operation parameters, group and the `parse` step
	 * @returns A promise resolving with the parsed result
	 *
	 * @example
	 * const total = await helper.invoke("GetOrderTotal", {
	 *   entity: { entitySet: "Orders", key: { OrderID: 10248 } },
	 *   parse: z.number(),
	 * });
	 */
	public invoke<P extends Parser>(
		operation: string,
		options: Omit<InvokeOptions, "parse"> & { parse: P },
	): Promise<ParserOutput<P>>;
	/**
	 * Invokes an action or function. Without `parse` the result is `unknown`.
	 *
	 * @param operation - Import name (unbound), or plain or namespace-qualified name (bound)
	 * @param options - Bound entity, operation parameters and group
	 * @returns A promise resolving with the result
	 */
	public invoke(operation: string, options?: InvokeOptions): Promise<unknown>;
	public invoke(
		operation: string,
		options?: Omit<InvokeOptions, "parse"> & { parse?: Parser },
	): Promise<unknown>;
	public invoke(
		operation: string,
		options?: Omit<InvokeOptions, "parse"> & { parse?: Parser },
	): Promise<unknown> {
		const {
			entity,
			groupId: requestedGroup,
			parse,
			parameters,
			ignoreETag,
			onStrictHandlingFailed,
		} = options ?? {};
		const parent = entity !== undefined && !isEntityTarget(entity) ? entity : undefined;
		// The group UI5 will lock (ODataBinding#getGroupId): the Context's own group, else the
		// model's. Taken before any await, so a submitBatch right after this call covers it.
		let groupId: string;
		try {
			groupId = requestedGroup ?? parent?.getGroupId() ?? this._model.getGroupId();
		} catch (error) {
			// A destroyed Context throws from getGroupId(); keep invoke() promise-only.
			return Promise.reject(error);
		}
		return this._run(`invoke ${operation}`, groupId, parse, async (markQueued) => {
			if (groupId === "$stream") {
				throw fail(
					"invoke",
					"the $stream group is not supported; pass another groupId (a Context entity's group is used when omitted)",
				);
			}
			const name = operationName(operation, entity !== undefined);
			const resolved =
				entity === undefined
					? await this._unboundOperation(name)
					: await this._boundOperation(name, entity);
			const path = await this._operationPath(resolved.name, entity);
			if (this._destroyed) return undefined;
			const binding = this._model.bindContext(path, parent);
			try {
				for (const [key, value] of Object.entries(parameters ?? {})) {
					if (value !== undefined) binding.setParameter(key, value);
				}
				const invoked = binding.invoke(
					requestedGroup,
					parent && resolved.overload?.$kind === "Action" ? ignoreETag : undefined,
					this._strictHandler(groupId, onStrictHandlingFailed),
				);
				markQueued();
				const rvc = await invoked;
				if (this._destroyed) return undefined;
				// Read before destroy: destroying the binding also destroys the RVC.
				const data: unknown = await (rvc ?? binding).requestObject();
				if (this._destroyed) return undefined;
				return await resultOf(this._model.getMetaModel(), resolved.overload, data);
			} finally {
				// An unsubmitted API-group invoke retains its binding and queued request until model destroy, because this block runs only after `invoked` settles.
				binding.destroy();
			}
		});
	}

	/** A true reply lets UI5 send the action again, even outside a helper-managed batch. */
	private _strictHandler(
		groupId: string,
		handler: InvokeOptions["onStrictHandlingFailed"],
	): InvokeOptions["onStrictHandlingFailed"] {
		if (!handler) return undefined;
		return async (messages) => {
			if (this._destroyed) return false;
			const confirmed = await handler(messages);
			if (!confirmed || this._destroyed) return false;
			this._resubmitIfWaiting(groupId);
			return true;
		};
	}

	/** Resolves an ActionImport/FunctionImport to its unbound overload. */
	private async _unboundOperation(name: string): Promise<Operation> {
		const meta = this._model.getMetaModel();
		const imported = (await meta.requestObject("/" + name)) as
			| { $Action?: string; $Function?: string }
			| undefined;
		const qualified = imported?.$Action ?? imported?.$Function;
		if (qualified === undefined) {
			throw fail("invoke", `no ActionImport or FunctionImport '${name}' in $metadata`);
		}
		const overloads = (await meta.requestObject("/" + qualified)) as Overload[] | undefined;
		return { name, overload: overloads?.find((overload) => !overload.$IsBound) };
	}

	/** Resolves a plain or qualified bound name to the qualified name and its overload for the entity's type. */
	private async _boundOperation(
		name: string,
		entity: EntityTarget | Context,
	): Promise<Operation> {
		const meta = this._model.getMetaModel();
		const metaPath = isEntityTarget(entity)
			? entitySetMetaPath(entity, "invoke")
			: meta.getMetaPath(entity.getPath());
		const type = (await meta.requestObject(metaPath + "/$Type")) as string | undefined;
		if (type === undefined) throw fail("invoke", `no entity type at ${metaPath} in $metadata`);
		const key = `${type}/${name}`;
		let qualified = name.includes(".") ? name : this._qualified.get(key);
		if (qualified === undefined) {
			qualified = await qualify(meta, name, type);
			this._qualified.set(key, qualified);
		}
		const overloads = (await meta.requestObject("/" + qualified)) as Overload[] | undefined;
		const overload = overloads?.find((candidate) => isBoundTo(candidate, type));
		if (overload === undefined) {
			throw fail("invoke", `'${qualified}' has no overload bound to ${type}`);
		}
		return { name: qualified, overload };
	}

	/** Binding path: absolute for unbound and EntityTarget-bound calls, relative to a Context otherwise. */
	private async _operationPath(
		name: string,
		entity: EntityTarget | Context | undefined,
	): Promise<string> {
		if (entity === undefined) return `/${name}(...)`;
		if (!isEntityTarget(entity)) return `${name}(...)`;
		return `${await this._entityPath(entity, "invoke")}/${name}(...)`;
	}

	/**
	 * Submits an application group and reports every helper call in it.
	 *
	 * Waits until each helper `invoke` still pending in `groupId` at this moment
	 * has enqueued its request, then calls `model.submitBatch(groupId)`.
	 * A call that a previous submit left unsettled is aggregated again.
	 *
	 * Not covered: helper calls that already settled (they reject on their own
	 * promise), helper reads, and other requests in the group (control PATCHes,
	 * creates), which are submitted but not aggregated.
	 *
	 * @param groupId - The application group to submit
	 * @returns A promise that resolves when every covered call succeeded. It
	 *   rejects with UI5's error when the whole $batch fails, otherwise with an
	 *   `AggregateError` of the failed calls' reasons, and with a "destroyed"
	 *   error when `destroy()` runs before the batch settles.
	 */
	public async submitBatch(groupId: string): Promise<void> {
		if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
		const calls = [...this._pending].filter((e) => e.groupId === groupId);
		// Handled up front: destroy() or a whole-batch failure may make us throw before allSettled attaches.
		for (const e of calls) e.promise.catch(() => {});
		await Promise.all(calls.map((e) => e.queued));
		if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);

		const { promise: abortRace, reject: abortBatch } = Promise.withResolvers<never>();
		abortRace.catch(() => {});
		const rejectOnDestroy = (): void => abortBatch(destroyedError(`submitBatch ${groupId}`));
		this._batchRejectors.add(rejectOnDestroy);

		let groupWaiters = this._activeSubmits.get(groupId);
		if (!groupWaiters) {
			groupWaiters = new Set();
			this._activeSubmits.set(groupId, groupWaiters);
		}
		groupWaiters.add(abortBatch);

		try {
			// The async wrapper turns a sync throw ($direct, invalid id) into a rejection.
			// Await the batch first (raced against destroy) so a model.submitBatch failure
			// rejects immediately even if UI5 never settled the parked calls.
			await Promise.race([(async () => this._model.submitBatch(groupId))(), abortRace]);
			if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
			const results = await Promise.race([
				Promise.allSettled(calls.map((e) => e.promise)),
				abortRace,
			]);
			if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
			const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason] : []));
			if (errors.length) {
				throw new AggregateError(
					errors,
					`ODataV4ModelHelper.submitBatch: ${errors.length} of ${calls.length} calls in group ${groupId} failed`,
				);
			}
		} finally {
			this._batchRejectors.delete(rejectOnDestroy);
			groupWaiters.delete(abortBatch);
			if (groupWaiters.size === 0) this._activeSubmits.delete(groupId);
		}
	}

	/**
	 * When `onStrictHandlingFailed` resolves `true` on an API group, UI5's
	 * `_SingleCache#post` re-queues the confirmed action on the same group after
	 * the first `$batch` has already finished. If `submitBatch(groupId)` is
	 * currently waiting on calls in that group, submit the follow-up batch on
	 * the next macrotask once UI5's microtask continuation has enqueued the retry.
	 */
	private _resubmitIfWaiting(groupId: string): void {
		if (this._resubmitTimers.has(groupId)) return;
		const timer = setTimeout(() => {
			this._resubmitTimers.delete(groupId);
			if (this._destroyed) return;
			const waiters = this._activeSubmits.get(groupId);
			if (!waiters || waiters.size === 0) return;
			void (async () => this._model.submitBatch(groupId))().catch((error: unknown) => {
				for (const rejectWaiter of waiters) rejectWaiter(error);
			});
		}, 0);
		this._resubmitTimers.set(groupId, timer);
	}

	/**
	 * Returns whether {@link destroy} has been called on this helper.
	 *
	 * @returns `true` once `destroy()` was called
	 * @since 0.1.0
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Idempotent. Rejects in-flight helper calls. Does not cancel queued or sent requests: an invoke parked on
	 * an application group is still sent by any later `model.submitBatch` of that group. Never destroys the model.
	 * Each call's binding is destroyed by that call once UI5 settles.
	 */
	public override destroy(): void {
		if (this._destroyed) return;
		this._destroyed = true;
		for (const timer of this._resubmitTimers.values()) clearTimeout(timer);
		this._resubmitTimers.clear();
		const inFlight = [...this._pending];
		this._pending.clear();
		for (const entry of inFlight) {
			entry.markQueued();
			entry.reject(destroyedError(entry.label));
		}
		const batchRejectors = [...this._batchRejectors];
		this._batchRejectors.clear();
		for (const rejectBatch of batchRejectors) rejectBatch();
		super.destroy();
	}
}

export default ODataV4ModelHelper;
