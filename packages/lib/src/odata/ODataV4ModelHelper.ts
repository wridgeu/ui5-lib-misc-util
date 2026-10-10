import BaseObject from "sap/ui/base/Object";
import type Filter from "sap/ui/model/Filter";
import type Sorter from "sap/ui/model/Sorter";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataMetaModel from "sap/ui/model/odata/v4/ODataMetaModel";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import { SchemaValidationError, runParser, type Parser, type ParserOutput } from "./Parse";

export { SchemaValidationError };
export type { Parser, ParserOutput } from "./Parse";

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
 * With `entity` it is bound and `operation` is its name, plain or namespace-qualified; a plain name
 * is looked up in the loaded $metadata among the operations bound to the entity's type; a qualified
 * name skips that search.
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
	 * Passed to `invoke(groupId)`. When omitted, UI5 uses the Context's group for a Context `entity`,
	 * otherwise the model's group; the helper records that effective group, so `submitBatch` covers the call either way.
	 * On an API group the call settles only after `submitBatch(groupId)`.
	 */
	groupId?: string;
}

/** A helper call that has not settled yet. */
type Pending = {
	label: string;
	groupId: string | undefined;
	promise: Promise<unknown>;
	queued: Promise<void>;
	reject(e: unknown): void;
	markQueued(): void;
};

/** The rejection for a call in flight at destroy. The request may still go out, so it does not say "aborted". */
function destroyedError(label: string): Error {
	return new Error(
		"ODataV4ModelHelper destroyed; rejected in-flight " +
			label +
			" (the request may still be sent)",
	);
}

function checkAbsolute(path: string, method: string): void {
	if (!path.startsWith("/")) {
		throw new Error(`ODataV4ModelHelper.${method}: path must be absolute: ${path}`);
	}
}

/** Runtime guard for JavaScript callers; the parameter types already exclude `$$groupId`. */
function rejectGroupId(parameters: object | undefined, method: string): void {
	if ((parameters as { $$groupId?: unknown } | undefined)?.$$groupId !== undefined) {
		throw new Error(
			`ODataV4ModelHelper.${method}: $$groupId is not supported; reads use the model's default group`,
		);
	}
}

/** Strips one trailing "(...)" and checks the name's shape against how it is addressed. */
function operationName(operation: string, bound: boolean): string {
	const name = operation.replace(/\(\.\.\.\)$/, "");
	if (name === "" || name.includes("(") || name.includes("/")) {
		throw new Error(`ODataV4ModelHelper.invoke: invalid operation name '${operation}'`);
	}
	if (!bound && name.includes(".")) {
		throw new Error(
			`ODataV4ModelHelper.invoke: unbound operations are addressed by their ActionImport/FunctionImport name, not the qualified name, got '${operation}'`,
		);
	}
	return name;
}

/** One overload of an action or function in the $metadata JSON (`ODataMetaModel#requestData`). */
type Overload = {
	$IsBound?: boolean;
	$Parameter?: Array<{ $Type: string }>;
	$ReturnType?: { $Type: string; $isCollection?: boolean };
};

const isEntityTarget = (entity: EntityTarget | Context): entity is EntityTarget =>
	"entitySet" in entity;

const isBoundTo = (overload: Overload, type: string): boolean =>
	overload.$IsBound === true && overload.$Parameter?.[0]?.$Type === type;

/**
 * The operation's result from what UI5 read: primitive and collection results arrive as `{ value }`,
 * entity and complex results as they are, and an action without a return type as `{}`, because
 * UI5 turns the 204 of a non-GET request into an object to carry the ETag (`_Requestor`).
 */
function resultOf(overload: Overload | undefined, data: unknown): unknown {
	const returnType = overload?.$ReturnType;
	if (returnType === undefined) return undefined;
	return returnType.$isCollection === true || returnType.$Type.startsWith("Edm.")
		? (data as { value?: unknown } | undefined)?.value
		: data;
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
	throw new Error(
		matches.length === 0
			? `ODataV4ModelHelper.invoke: no operation '${name}' bound to ${type} in the loaded $metadata; check the name and the entity, or pass the namespace-qualified name for an operation from a referenced service`
			: `ODataV4ModelHelper.invoke: '${name}' is ambiguous for ${type}: ${matches.join(", ")}; pass the namespace-qualified name`,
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
 * Wraps the model by composition and never destroys it. Component-scoped:
 * create in `Component.init()`, destroy in `Component.exit()`.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
class ODataV4ModelHelper extends BaseObject {
	private readonly _model: ODataModel;

	private _pending = new Set<Pending>();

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
	 * Registers the call synchronously, runs `work`, applies `parse` and
	 * settles once: the first of success, failure or `destroy()` wins.
	 * `queued` resolves on `markQueued()`, when `work` settles, or on destroy.
	 */
	private _run(
		label: string,
		groupId: string | undefined,
		parse: Parser | undefined,
		work: (entry: Pending) => Promise<unknown>,
	): Promise<unknown> {
		if (this._destroyed) {
			return Promise.reject(new Error("ODataV4ModelHelper destroyed; rejected " + label));
		}
		let resolve!: (value: unknown) => void;
		let reject!: (reason: unknown) => void;
		const promise = new Promise<unknown>((res, rej) => {
			resolve = res;
			reject = rej;
		});
		let markQueued!: () => void;
		const queued = new Promise<void>((res) => {
			markQueued = res;
		});
		const entry: Pending = { label, groupId, promise, queued, reject, markQueued };
		this._pending.add(entry);
		const settle = async (): Promise<void> => {
			try {
				const data = await work(entry);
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
		const metaPath = "/" + target.entitySet;
		const predicate = await this._model.requestKeyPredicate(metaPath, target.key);
		if (predicate === undefined) {
			throw new Error(
				`ODataV4ModelHelper.${method}: incomplete key for ${target.entitySet}: got [${Object.keys(target.key).join(", ")}]`,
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
	 */
	public requestObject<P extends Parser>(
		target: string | EntityTarget,
		options: RequestObjectOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/** One-shot entity read. Without `parse` the result is `unknown`. */
	public requestObject(
		target: string | EntityTarget,
		options?: RequestObjectOptions,
	): Promise<unknown>;
	public requestObject(
		target: string | EntityTarget,
		options?: RequestObjectOptions & { parse?: Parser },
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
	 */
	public requestList<P extends Parser>(
		path: string,
		options: RequestListOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/** One-shot collection read. Without `parse` the result is `unknown[]`. */
	public requestList(path: string, options?: RequestListOptions): Promise<unknown[]>;
	public requestList(
		path: string,
		options?: RequestListOptions & { parse?: Parser },
	): Promise<unknown> {
		return this._run(`requestList ${path}`, undefined, options?.parse, async () => {
			checkAbsolute(path, "requestList");
			rejectGroupId(options?.parameters, "requestList");
			const length = options?.length;
			if (length !== undefined && !(length > 0)) {
				throw new Error(`ODataV4ModelHelper.requestList: length must be > 0, got ${length}`);
			}
			const binding = this._model.bindList(
				path,
				undefined,
				options?.sorters,
				options?.filters,
				options?.parameters,
			);
			try {
				const contexts = await binding.requestContexts(options?.start ?? 0, length ?? Infinity);
				if (length === undefined && !binding.isLengthFinal()) {
					throw new Error(
						`ODataV4ModelHelper.requestList: server-driven paging truncated the result of ${path} at ${contexts.length} rows; pass start/length to page`,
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
	 * Invokes an action or function, looked up in $metadata first. An entity or complex result resolves
	 * as the object, a primitive or collection result is unwrapped from UI5's `{ value }`, and an
	 * operation without a return type (204) resolves `undefined`, which a parse step then sees.
	 *
	 * @param operation - Import name (unbound), or plain or namespace-qualified name (bound)
	 * @param options - Bound entity, operation parameters, group and the `parse` step
	 * @returns A promise resolving with the parsed result
	 */
	public invoke<P extends Parser>(
		operation: string,
		options: InvokeOptions & { parse: P },
	): Promise<ParserOutput<P>>;
	/** Invokes an action or function. Without `parse` the result is `unknown`. */
	public invoke(operation: string, options?: InvokeOptions): Promise<unknown>;
	public invoke(operation: string, options?: InvokeOptions & { parse?: Parser }): Promise<unknown> {
		const entity = options?.entity;
		const parent = entity !== undefined && !isEntityTarget(entity) ? entity : undefined;
		// The group UI5 will lock (ODataBinding#getGroupId): the Context's own group, else the
		// model's. Taken before any await, so a submitBatch right after this call covers it.
		const groupId = options?.groupId ?? parent?.getGroupId() ?? this._model.getGroupId();
		return this._run(`invoke ${operation}`, groupId, options?.parse, async (entry) => {
			const resolved = await this._operation(
				operationName(operation, entity !== undefined),
				entity,
			);
			if (this._destroyed) return undefined;
			let path = `/${resolved.name}(...)`;
			if (parent) {
				path = `${resolved.name}(...)`;
			} else if (entity !== undefined && isEntityTarget(entity)) {
				path = `${await this._entityPath(entity, "invoke")}/${resolved.name}(...)`;
				if (this._destroyed) return undefined;
			}
			const binding = this._model.bindContext(path, parent);
			try {
				for (const [key, value] of Object.entries(options?.parameters ?? {})) {
					if (value !== undefined) binding.setParameter(key, value);
				}
				const invoked = binding.invoke(options?.groupId);
				entry.markQueued();
				const rvc = await invoked;
				// Read before destroy: destroying the binding also destroys the RVC.
				const data: unknown = await (rvc ?? binding).requestObject();
				return resultOf(resolved.overload, data);
			} finally {
				// ponytail: an unsubmitted API-group invoke keeps its binding (and its queued request) until model destroy; track bindings per group if this matters.
				binding.destroy();
			}
		});
	}

	/**
	 * Looks the operation up in $metadata: the name to bind (the import name when unbound, the
	 * qualified name when bound) and the overload whose return type shapes the result.
	 */
	private async _operation(
		name: string,
		entity: EntityTarget | Context | undefined,
	): Promise<{ name: string; overload: Overload | undefined }> {
		const meta = this._model.getMetaModel();
		if (entity === undefined) {
			const imported = (await meta.requestObject("/" + name)) as
				| { $Action?: string; $Function?: string }
				| undefined;
			const qualified = imported?.$Action ?? imported?.$Function;
			if (qualified === undefined) {
				throw new Error(
					`ODataV4ModelHelper.invoke: no ActionImport or FunctionImport '${name}' in $metadata`,
				);
			}
			const overloads = (await meta.requestObject("/" + qualified)) as Overload[] | undefined;
			return { name, overload: overloads?.find((overload) => !overload.$IsBound) };
		}
		const metaPath = isEntityTarget(entity)
			? "/" + entity.entitySet
			: meta.getMetaPath(entity.getPath());
		const type = (await meta.requestObject(metaPath + "/$Type")) as string;
		const key = `${type}/${name}`;
		let qualified = name.includes(".") ? name : this._qualified.get(key);
		if (qualified === undefined) {
			qualified = await qualify(meta, name, type);
			this._qualified.set(key, qualified);
		}
		const overloads = (await meta.requestObject("/" + qualified)) as Overload[] | undefined;
		const overload = overloads?.find((candidate) => isBoundTo(candidate, type));
		if (overload === undefined) {
			throw new Error(`ODataV4ModelHelper.invoke: '${qualified}' has no overload bound to ${type}`);
		}
		return { name: qualified, overload };
	}

	/**
	 * Submits an application group. Waits until every helper `invoke` still pending in that group at this
	 * moment has enqueued its request, then calls `model.submitBatch`. Resolves when all those calls succeed.
	 * Rejects with the UI5 error if the whole $batch fails, or with an AggregateError of the failed calls.
	 * Not covered: helper calls that already settled before this call (they reject on their own promise),
	 * helper reads, and other requests in the group (control PATCHes, create), which are submitted but not aggregated.
	 * A call that a previous submit left unsettled is aggregated again.
	 *
	 * @param groupId - The application group to submit
	 */
	public async submitBatch(groupId: string): Promise<void> {
		if (this._destroyed) throw destroyedError(`submitBatch ${groupId}`);
		const calls = [...this._pending].filter((e) => e.groupId === groupId);
		for (const e of calls) e.promise.catch(() => {}); // handled even if destroy() makes us throw before allSettled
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
			throw new AggregateError(
				errors,
				`ODataV4ModelHelper.submitBatch: ${errors.length} of ${calls.length} calls in group ${groupId} failed`,
			);
		}
	}

	/**
	 * Idempotent. Rejects in-flight helper calls. Does not cancel queued or sent requests: an invoke parked on
	 * an application group is still sent by any later `model.submitBatch` of that group. Never destroys the model.
	 * Each call's binding is destroyed by that call once UI5 settles.
	 */
	public override destroy(): void {
		if (this._destroyed) return;
		this._destroyed = true;
		const inFlight = [...this._pending];
		this._pending.clear();
		for (const entry of inFlight) {
			entry.markQueued();
			entry.reject(destroyedError(entry.label));
		}
		super.destroy();
	}
}

export default ODataV4ModelHelper;
