import type { StandardSchemaV1 } from "@standard-schema/spec";
import ODataV4ModelHelper, {
	SchemaValidationError,
	type EntityTarget,
} from "ui5/misc/util/odata/ODataV4ModelHelper";
import { SchemaValidationError as V2SchemaValidationError } from "ui5/misc/util/odata/ODataV2ModelPromisifier";

import BaseObject from "sap/ui/base/Object";
import Filter from "sap/ui/model/Filter";
import FilterOperator from "sap/ui/model/FilterOperator";
import Sorter from "sap/ui/model/Sorter";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";

// ---------------------------------------------------------------------------
// Mock V4 model. Every UI5 call the helper makes is appended to a shared,
// ordered call log, so tests assert on strings and counters, never on UI5
// objects. `makeMockModel` casts through `unknown` to ODataModel once.
// ---------------------------------------------------------------------------

type Deferred<T> = { promise: Promise<T>; resolve(value: T): void; reject(reason: unknown): void };

const deferred = <T>(): Deferred<T> => {
	let resolve!: (value: T) => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
};

interface MockParentContext {
	getGroupId(): string;
	getPath(): string;
	destroy(): void;
	destroyCount: number;
}

interface MockContextBinding {
	path: string;
	parent: unknown;
	params: string;
	setParams: Record<string, unknown>;
	destroyCount: number;
}

interface MockListBinding {
	path: string;
	sorters: unknown;
	filters: unknown;
	destroyCount: number;
}

interface MockOptions {
	/** Model `getGroupId()`. Default "$auto". */
	groupId?: string;
	/** `requestKeyPredicate` result. Default resolves `PRED`. */
	keyPredicate?: () => Promise<string | undefined>;
	bindContextError?: Error;
	bindListError?: Error;
	/** Data of a context binding's own `requestObject` (and its bound context's). */
	read?: (path: string) => Promise<unknown>;
	/** Result of `binding.invoke(groupId, ignoreETag, onStrictHandlingFailed)`; may throw synchronously. Default resolves `undefined`. */
	invoke?: (
		groupId: string | undefined,
		path: string,
		ignoreETag?: boolean,
		onStrictHandlingFailed?: (messages: unknown[]) => Promise<boolean>,
	) => Promise<unknown>;
	rows?: unknown[];
	/** Holds `requestContexts` open until it resolves. */
	contextsGate?: Promise<void>;
	isLengthFinal?: boolean;
	totalRows?: number;
	/** `model.submitBatch`; may throw synchronously. Default resolves. */
	submitBatch?: (groupId: string) => Promise<void>;
	/** Overloads by qualified name; also the operations `requestData` lists. Default: see DEFAULT_OVERLOADS. */
	operations?: Record<string, OperationOverload[]>;
	/** Imports by name; a missing key falls back to an ActionImport of `ns.<name>`. */
	imports?: Record<string, object | undefined>;
	/** Holds every metamodel request open until it resolves. */
	metaGate?: Promise<void>;
	/** Entity sets the metamodel does not know: their `$Type` resolves `undefined`, as UI5's does. */
	unknownSets?: string[];
}

interface OperationOverload {
	$kind: string;
	$IsBound?: boolean;
	$Parameter?: Array<{ $Type: string }>;
	$ReturnType?: { $Type: string; $isCollection?: boolean };
}

/** Any qualified name not configured resolves to these: unbound, and bound to each mock entity type, all void. */
const DEFAULT_OVERLOADS: OperationOverload[] = [
	{ $kind: "Action" },
	...["ns.WarehouseOrder", "ns.WarehouseTask", "ns.Parent"].map((type) => ({
		$kind: "Action",
		$IsBound: true,
		$Parameter: [{ $Type: type }],
	})),
];

/** Mock ODataMetaModel: entity set "/X" has type "ns.X"; key predicates are stripped from meta paths. */
const makeMetaModel = (options: MockOptions) => ({
	getMetaPath: (path: string) => path.replace(/\([^)]*\)/g, ""),
	requestObject: async (path: string): Promise<unknown> => {
		await options.metaGate;
		if (path.endsWith("/$Type")) {
			const set = path.split("/")[1];
			return options.unknownSets?.includes(set) ? undefined : "ns." + set;
		}
		const name = path.slice(1);
		if (name.includes(".")) return options.operations?.[name] ?? DEFAULT_OVERLOADS;
		if (options.imports && name in options.imports) return options.imports[name];
		return { $kind: "ActionImport", $Action: "ns." + name };
	},
	requestData: async () => {
		await options.metaGate;
		return { $Version: "4.0", "ns.": { $kind: "Schema" }, ...options.operations };
	},
});

interface Harness {
	model: ODataModel;
	log: string[];
	metaPaths: string[];
	contextBindings: MockContextBinding[];
	listBindings: MockListBinding[];
	modelDestroyCount(): number;
}

const PRED = "(Warehouse='1710',WarehouseOrder='1000001')";
const ORDER: EntityTarget = {
	entitySet: "WarehouseOrder",
	key: { Warehouse: "1710", WarehouseOrder: "1000001" },
};
const DATA = { WarehouseOrder: "1000001" };
const NS_OP = "ns.Op";

/** Settles a mock read after the binding state is checked, as UI5's cache does. */
const settleRead = (
	binding: { destroyCount: number },
	source: Promise<unknown>,
): Promise<unknown> => {
	const canceled = (): Error => Object.assign(new Error("canceled"), { canceled: true });
	return source.then(
		(value) => {
			if (binding.destroyCount > 0) throw canceled();
			return value;
		},
		(error: unknown) => {
			if (binding.destroyCount > 0) throw canceled();
			throw error;
		},
	);
};

const makeMockModel = (options: MockOptions = {}): Harness => {
	const log: string[] = [];
	const metaPaths: string[] = [];
	const contextBindings: MockContextBinding[] = [];
	const listBindings: MockListBinding[] = [];
	let modelDestroys = 0;
	const modelGroup = options.groupId ?? "$auto";
	const read = options.read ?? (() => Promise.resolve(DATA));

	const bindContext = (path: string, parent?: MockParentContext, params?: object): object => {
		log.push(`bindContext ${path}`);
		if (options.bindContextError) throw options.bindContextError;
		const state: MockContextBinding = {
			path,
			parent,
			params: JSON.stringify(params),
			setParams: {},
			destroyCount: 0,
		};
		contextBindings.push(state);
		const requestObject = (): Promise<unknown> => {
			log.push("requestObject");
			return settleRead(state, read(path));
		};
		return {
			getGroupId: () => (parent ? parent.getGroupId() : modelGroup),
			getBoundContext: () => ({ requestObject }),
			requestObject,
			setParameter: (name: string, value: unknown) => {
				if (value === undefined) throw new Error(`Missing value for parameter: ${name}`);
				log.push(`setParameter ${name}`);
				state.setParams[name] = value;
			},
			invoke: (
				groupId?: string,
				ignoreETag?: boolean,
				onStrictHandlingFailed?: (messages: unknown[]) => Promise<boolean>,
			) => {
				log.push(`invoke ${groupId}`);
				return options.invoke
					? options.invoke(groupId, path, ignoreETag, onStrictHandlingFailed)
					: Promise.resolve(undefined);
			},
			destroy: () => {
				log.push("destroy");
				state.destroyCount++;
			},
		};
	};

	const bindList = (path: string, _ctx: unknown, sorters: unknown, filters: unknown): object => {
		log.push(`bindList ${path}`);
		if (options.bindListError) throw options.bindListError;
		const state: MockListBinding = { path, sorters, filters, destroyCount: 0 };
		listBindings.push(state);
		return {
			requestContexts: async (start: number, length: number) => {
				log.push(`requestContexts ${start} ${length}`);
				await options.contextsGate;
				return (options.rows ?? [DATA]).map((row) => ({
					getObject: () => {
						if (state.destroyCount > 0)
							throw new Error("context of a destroyed binding");
						log.push("getObject");
						return row;
					},
				}));
			},
			isLengthFinal: () => options.isLengthFinal ?? true,
			getLength: () => options.totalRows ?? options.rows?.length ?? 1,
			destroy: () => {
				log.push("destroy");
				state.destroyCount++;
			},
		};
	};

	const metaModel = makeMetaModel(options);
	const model = {
		getGroupId: () => modelGroup,
		getMetaModel: () => metaModel,
		requestKeyPredicate: (metaPath: string) => {
			log.push("keyPredicate");
			metaPaths.push(metaPath);
			return options.keyPredicate ? options.keyPredicate() : Promise.resolve(PRED);
		},
		bindContext,
		bindList,
		submitBatch: (groupId: string) => {
			log.push(`submitBatch ${groupId}`);
			return options.submitBatch ? options.submitBatch(groupId) : Promise.resolve();
		},
		destroy: () => {
			modelDestroys++;
		},
	};
	return {
		model: model as unknown as ODataModel,
		log,
		metaPaths,
		contextBindings,
		listBindings,
		modelDestroyCount: () => modelDestroys,
	};
};

const makeParentContext = (groupId: string): MockParentContext => {
	const ctx: MockParentContext = {
		getGroupId: () => groupId,
		getPath: () => "/Parent('1')",
		destroy: () => {
			ctx.destroyCount++;
		},
		destroyCount: 0,
	};
	return ctx;
};

const asContext = (ctx: MockParentContext): Context => ctx as unknown as Context;

/** Lets every pending microtask and promise chain run. */
const tick = (ms = 0): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Marks a promise handled so a rejection that a test reads later is not reported as unhandled. */
const quiet = <T>(promise: Promise<T>): Promise<T> => {
	promise.catch(() => {});
	return promise;
};

/** Awaits a promise that must reject and returns the reason. */
const rejectionOf = async (assert: Assert, promise: Promise<unknown>): Promise<unknown> => {
	try {
		await promise;
		assert.ok(false, "expected a rejection");
		return undefined;
	} catch (error) {
		return error;
	}
};

const messageOf = (error: unknown): string =>
	error instanceof Error ? error.message : String(error);

/** Rejects with a "timeout" Error when `promise` does not settle within `ms`. */
const withTimeout = <T>(promise: Promise<T>, ms = 200): Promise<T> =>
	Promise.race([
		promise,
		tick(ms).then(() => {
			throw new Error("timeout");
		}),
	]);

// ============================================================
// requestObject
// ============================================================
QUnit.module("ODataV4ModelHelper - requestObject");

QUnit.test("an EntityTarget binds the entity set plus its key predicate", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	const result = await helper.requestObject(ORDER);

	assert.deepEqual(h.metaPaths, ["/WarehouseOrder"], "key predicate meta path");
	assert.strictEqual(h.contextBindings[0].path, `/WarehouseOrder${PRED}`, "binding path");
	assert.deepEqual(result, DATA, "resolves the read data");
});

QUnit.test("a string target is used verbatim and must be absolute", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	await helper.requestObject(`/WarehouseOrder${PRED}`);
	assert.strictEqual(h.contextBindings[0].path, `/WarehouseOrder${PRED}`, "verbatim path");

	const error = await rejectionOf(assert, helper.requestObject("WarehouseOrder"));
	assert.ok(messageOf(error).includes("absolute"), `names the rule (got: ${messageOf(error)})`);
	assert.strictEqual(h.contextBindings.length, 1, "no binding for the relative path");
});

QUnit.test("parameters pass through; $$groupId is rejected before binding", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	await helper.requestObject("/A(1)", { parameters: { $select: "X,Y" } });
	assert.strictEqual(
		h.contextBindings[0].params,
		'{"$select":"X,Y"}',
		"parameters reach bindContext",
	);

	const error = await rejectionOf(
		assert,
		helper.requestObject("/A(1)", {
			parameters: { $$groupId: "g" } as unknown as { $select: string },
		}),
	);
	assert.ok(messageOf(error).includes("not supported"), `rejects (got: ${messageOf(error)})`);
	assert.strictEqual(h.contextBindings.length, 1, "no binding for the $$groupId call");
});

QUnit.test("an undefined key predicate rejects with the given keys", async (assert) => {
	const h = makeMockModel({ keyPredicate: () => Promise.resolve(undefined) });
	const helper = new ODataV4ModelHelper(h.model);

	const error = await rejectionOf(assert, helper.requestObject(ORDER));

	const message = messageOf(error);
	assert.ok(message.includes("incomplete key"), `names the problem (got: ${message})`);
	assert.ok(message.includes("[Warehouse, WarehouseOrder]"), "lists the given keys");
	assert.strictEqual(h.contextBindings.length, 0, "no binding created");
});

QUnit.test("the binding is destroyed once on success and once on failure", async (assert) => {
	const ok = makeMockModel();
	await new ODataV4ModelHelper(ok.model).requestObject("/A(1)");
	assert.strictEqual(ok.contextBindings[0].destroyCount, 1, "destroyed once on success");

	const failing = makeMockModel({ read: () => Promise.reject(new Error("500")) });
	await rejectionOf(assert, new ODataV4ModelHelper(failing.model).requestObject("/A(1)"));
	assert.strictEqual(failing.contextBindings[0].destroyCount, 1, "destroyed once on failure");
});

QUnit.test("the binding is destroyed only after the read settled", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	// The mock cancels a read whose binding is destroyed first.
	const result = await helper.requestObject("/A(1)");

	assert.deepEqual(result, DATA, "read was not canceled");
	assert.ok(h.log.indexOf("requestObject") < h.log.indexOf("destroy"), "read before destroy");
});

QUnit.test("a backend error passes through unchanged", async (assert) => {
	const backendErr = new Error("404");
	const h = makeMockModel({ read: () => Promise.reject(backendErr) });

	const error = await rejectionOf(assert, new ODataV4ModelHelper(h.model).requestObject("/A(1)"));

	assert.ok(error === backendErr, "same error object");
});

QUnit.test("destroy while the key predicate is pending stops before binding", async (assert) => {
	const predicate = deferred<string | undefined>();
	const h = makeMockModel({ keyPredicate: () => predicate.promise });
	const helper = new ODataV4ModelHelper(h.model);

	const call = quiet(helper.requestObject(ORDER));
	await tick();
	helper.destroy();
	predicate.resolve(PRED);
	await tick();

	const error = await rejectionOf(assert, withTimeout(call));
	assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
	assert.strictEqual(h.contextBindings.length, 0, "bindContext never called");
});

QUnit.test("a bindContext throw rejects with that error, not a TypeError", async (assert) => {
	const bindErr = new Error("invalid binding parameter");
	const h = makeMockModel({ bindContextError: bindErr });

	const error = await rejectionOf(assert, new ODataV4ModelHelper(h.model).requestObject("/A(1)"));

	assert.ok(error === bindErr, `same error object (got: ${messageOf(error)})`);
});

// ============================================================
// requestList
// ============================================================
QUnit.module("ODataV4ModelHelper - requestList");

QUnit.test("reads from 0 with an unlimited length by default", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	await helper.requestList("/WarehouseTask");
	await helper.requestList("/WarehouseTask", { start: 5, length: 10 });

	assert.ok(h.log.includes("requestContexts 0 Infinity"), "default start and length");
	assert.ok(h.log.includes("requestContexts 5 10"), "explicit start and length");
});

QUnit.test("rows are unwrapped before the binding is destroyed", async (assert) => {
	const rows = [{ id: 1 }, { id: 2 }];
	const h = makeMockModel({ rows });

	const result = await new ODataV4ModelHelper(h.model).requestList("/WarehouseTask");

	assert.deepEqual(result, rows, "plain rows");
	assert.strictEqual(h.listBindings[0].destroyCount, 1, "binding destroyed once");
});

QUnit.test("parse runs once on the whole row array", async (assert) => {
	const h = makeMockModel({ rows: [{ id: 1 }, { id: 2 }, { id: 3 }] });
	const seen: number[] = [];

	const result = await new ODataV4ModelHelper(h.model).requestList("/WarehouseTask", {
		parse: (data) => {
			seen.push(Array.isArray(data) ? data.length : -1);
			return "parsed";
		},
	});

	assert.deepEqual(seen, [3], "one call with all three rows");
	assert.strictEqual(result, "parsed", "resolves the parser output");
});

QUnit.test("filters and sorters reach bindList", async (assert) => {
	const h = makeMockModel();
	const filter = new Filter("WarehouseOrder", FilterOperator.EQ, "1000002");
	const sorter = new Sorter("WarehouseTask");

	await new ODataV4ModelHelper(h.model).requestList("/WarehouseTask", {
		filters: filter,
		sorters: sorter,
	});

	assert.ok(h.listBindings[0].sorters === sorter, "sorters are argument 3");
	assert.ok(h.listBindings[0].filters === filter, "filters are argument 4");
});

QUnit.test("length must be > 0", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	for (const length of [0, -1, NaN]) {
		const error = await rejectionOf(assert, helper.requestList("/WarehouseTask", { length }));
		assert.ok(
			messageOf(error).includes("length must be > 0"),
			`length ${length} rejects (got: ${messageOf(error)})`,
		);
	}
	assert.strictEqual(h.listBindings.length, 0, "no binding created");
});

QUnit.test("$$separate rejects before binding even with $expand", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);
	const error = await rejectionOf(
		assert,
		helper.requestList("/Orders", {
			// @ts-expect-error - a one-shot read cannot deliver later updates
			parameters: { $expand: "Customer", $$separate: ["Customer"] },
		}),
	);
	assert.ok(messageOf(error).includes("$$separate"), messageOf(error));
	assert.strictEqual(h.listBindings.length, 0, "no binding created");
});

QUnit.test("a temporary list cannot serve keep-alive contexts", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);
	const error = await rejectionOf(
		assert,
		helper.requestList("/Products", {
			// @ts-expect-error - only persistent bindings should participate in context lookup
			parameters: { $$getKeepAliveContext: true },
		}),
	);
	assert.ok(messageOf(error).includes("$$getKeepAliveContext"), messageOf(error));
	assert.strictEqual(h.listBindings.length, 0, "no binding created");
});

QUnit.test("a relative path and $$groupId reject before binding", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	const relative = await rejectionOf(assert, helper.requestList("WarehouseTask"));
	assert.ok(messageOf(relative).includes("absolute"), `relative (got: ${messageOf(relative)})`);
	const grouped = await rejectionOf(
		assert,
		helper.requestList("/WarehouseTask", {
			parameters: { $$groupId: "g" } as unknown as { $select: string },
		}),
	);
	assert.ok(
		messageOf(grouped).includes("not supported"),
		`$$groupId (got: ${messageOf(grouped)})`,
	);
	assert.strictEqual(h.listBindings.length, 0, "no binding created");
});

QUnit.test(
	"a default-length or explicit-Infinity read that is not length-final rejects",
	async (assert) => {
		const h = makeMockModel({ isLengthFinal: false });
		const helper = new ODataV4ModelHelper(h.model);

		const error = await rejectionOf(assert, helper.requestList("/WarehouseTask"));
		assert.ok(
			messageOf(error).includes("truncated"),
			`default rejects (got: ${messageOf(error)})`,
		);

		const infError = await rejectionOf(
			assert,
			helper.requestList("/WarehouseTask", { length: Infinity }),
		);
		assert.ok(
			messageOf(infError).includes("truncated"),
			`explicit Infinity rejects (got: ${messageOf(infError)})`,
		);

		const rows = await helper.requestList("/WarehouseTask", { length: 10 });
		assert.strictEqual(rows.length, 1, "an explicit finite length resolves");
	},
);

QUnit.test(
	"an unbounded page must reach the known total from the requested offset",
	async (assert) => {
		const rows = [{ id: 4 }, { id: 5 }];
		const h = makeMockModel({ rows, totalRows: 5 });
		const helper = new ODataV4ModelHelper(h.model);
		const truncated = await rejectionOf(
			assert,
			helper.requestList("/Products", { start: 2, length: Infinity }),
		);
		assert.ok(messageOf(truncated).includes("truncated"));
		assert.strictEqual(h.listBindings[0].destroyCount, 1);
		assert.deepEqual(await helper.requestList("/Products", { start: 3 }), rows);
		assert.deepEqual(await helper.requestList("/Products", { length: 2 }), rows);
	},
);

QUnit.test("the binding is destroyed when the read fails", async (assert) => {
	const truncated = makeMockModel({ isLengthFinal: false });
	await rejectionOf(assert, new ODataV4ModelHelper(truncated.model).requestList("/A"));
	assert.strictEqual(truncated.listBindings[0].destroyCount, 1, "after a truncation rejection");

	const readErr = new Error("500");
	const failing = makeMockModel({ contextsGate: quiet(Promise.reject(readErr)) });
	const error = await rejectionOf(
		assert,
		new ODataV4ModelHelper(failing.model).requestList("/A"),
	);
	assert.ok(error === readErr, "the requestContexts error passes through");
	assert.strictEqual(
		failing.listBindings[0].destroyCount,
		1,
		"after a requestContexts rejection",
	);
});

QUnit.test("a bindList throw rejects with that error", async (assert) => {
	const bindErr = new Error("Unsupported operation mode");
	const h = makeMockModel({ bindListError: bindErr });

	const error = await rejectionOf(assert, new ODataV4ModelHelper(h.model).requestList("/A"));

	assert.ok(error === bindErr, `same error object (got: ${messageOf(error)})`);
});

// ============================================================
// invoke
// ============================================================
QUnit.module("ODataV4ModelHelper - invoke");

QUnit.test("an unbound operation binds /Import(...) without a parent", async (assert) => {
	const h = makeMockModel();

	await new ODataV4ModelHelper(h.model).invoke("GetX");

	assert.strictEqual(h.contextBindings[0].path, "/GetX(...)", "path");
	assert.strictEqual(h.contextBindings[0].parent, undefined, "no parent");
});

QUnit.test("a bound EntityTarget binds an absolute operation path", async (assert) => {
	const h = makeMockModel({
		keyPredicate: () => Promise.resolve("(Warehouse='1710',WarehouseTask='2000001')"),
	});

	await new ODataV4ModelHelper(h.model).invoke("ns.ConfirmWarehouseTaskProduct", {
		entity: {
			entitySet: "WarehouseTask",
			key: { Warehouse: "1710", WarehouseTask: "2000001" },
		},
	});

	assert.strictEqual(
		h.contextBindings[0].path,
		"/WarehouseTask(Warehouse='1710',WarehouseTask='2000001')/ns.ConfirmWarehouseTaskProduct(...)",
		"path",
	);
});

QUnit.test("a bound Context binds relative and is not destroyed", async (assert) => {
	const h = makeMockModel();
	const ctx = makeParentContext("$auto");

	await new ODataV4ModelHelper(h.model).invoke(NS_OP, { entity: asContext(ctx) });

	assert.strictEqual(h.contextBindings[0].path, "ns.Op(...)", "relative path");
	assert.ok(h.contextBindings[0].parent === ctx, "the context is the parent");
	assert.strictEqual(ctx.destroyCount, 0, "caller's context not destroyed");
});

QUnit.test("a trailing (...) is not doubled", async (assert) => {
	const h = makeMockModel();

	await new ODataV4ModelHelper(h.model).invoke("ns.Op(...)", {
		entity: asContext(makeParentContext("$auto")),
	});

	assert.strictEqual(h.contextBindings[0].path, "ns.Op(...)", "single suffix");
});

QUnit.test("name checks reject before binding", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);
	const entity = asContext(makeParentContext("$auto"));
	const cases: Array<[string, Promise<unknown>, string]> = [
		["unbound with namespace", helper.invoke("ns.Op"), "ActionImport/FunctionImport"],
		["embedded slash", helper.invoke("ns.A/B", { entity }), "invalid operation name"],
		["embedded parenthesis", helper.invoke("ns.A(x)", { entity }), "invalid operation name"],
		["empty name", helper.invoke("(...)"), "invalid operation name"],
	];

	for (const [title, call, hint] of cases) {
		const error = await rejectionOf(assert, call);
		assert.ok(messageOf(error).includes(hint), `${title} (got: ${messageOf(error)})`);
	}
	assert.strictEqual(h.contextBindings.length, 0, "no binding created");
});

QUnit.test("parameters go to setParameter; undefined is skipped, null is sent", async (assert) => {
	const h = makeMockModel();

	await new ODataV4ModelHelper(h.model).invoke("GetX", {
		parameters: { A: 1, B: undefined, C: null },
	});

	assert.deepEqual(h.contextBindings[0].setParams, { A: 1, C: null }, "set parameters");
	assert.strictEqual(h.contextBindings[0].path, "/GetX(...)", "parameters are not in the path");
});

QUnit.test("helper destroy leaves an in-flight invoke's binding to its finally", async (assert) => {
	const invoked = deferred<unknown>();
	const h = makeMockModel({ invoke: () => invoked.promise });
	const helper = new ODataV4ModelHelper(h.model);

	let parsed = 0;
	const call = quiet(helper.invoke("GetX", { parse: (data) => (parsed++, data) }));
	await tick();
	helper.destroy();
	assert.strictEqual(h.contextBindings[0].destroyCount, 0, "not destroyed by helper destroy");

	invoked.resolve(undefined);
	await tick();
	assert.strictEqual(h.contextBindings[0].destroyCount, 1, "destroyed once after settle");
	assert.strictEqual(parsed, 0, "parse does not run after destroy");
	const error = await rejectionOf(assert, withTimeout(call));
	assert.ok(messageOf(error).includes("destroyed"), "the call rejected on destroy");
});

QUnit.test(
	"destroy while a bound EntityTarget's predicate is pending stops before binding",
	async (assert) => {
		const predicate = deferred<string | undefined>();
		const h = makeMockModel({ keyPredicate: () => predicate.promise });
		const helper = new ODataV4ModelHelper(h.model);

		const call = quiet(helper.invoke(NS_OP, { entity: ORDER }));
		await tick();
		helper.destroy();
		predicate.resolve(PRED);
		await tick();

		const error = await rejectionOf(assert, withTimeout(call));
		assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
		assert.strictEqual(h.contextBindings.length, 0, "bindContext never called");
	},
);

QUnit.test("a void operation resolves undefined and parse sees undefined", async (assert) => {
	const h = makeMockModel({ read: () => Promise.resolve(undefined) });
	const helper = new ODataV4ModelHelper(h.model);
	const seen: unknown[] = [];

	assert.strictEqual(await helper.invoke("DoIt"), undefined, "resolves undefined");
	await helper.invoke("DoIt", {
		parse: (data) => {
			seen.push(data);
			return data;
		},
	});
	assert.strictEqual(seen.length, 1, "parse called once");
	assert.strictEqual(seen[0], undefined, "parse received undefined");
});

QUnit.test("groupId is forwarded to invoke", async (assert) => {
	const h = makeMockModel();

	await new ODataV4ModelHelper(h.model).invoke("GetX", { groupId: "g" });

	assert.ok(h.log.includes("invoke g"), "invoke g");
});

QUnit.test("the $stream group rejects before binding, passed or inherited", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	const passed = messageOf(
		await rejectionOf(assert, helper.invoke("GetX", { groupId: "$stream" })),
	);
	const inherited = messageOf(
		await rejectionOf(
			assert,
			helper.invoke(NS_OP, { entity: asContext(makeParentContext("$stream")) }),
		),
	);

	assert.ok(passed.includes("$stream"), `passed (got: ${passed})`);
	assert.ok(inherited.includes("$stream"), `inherited from the Context (got: ${inherited})`);
	assert.strictEqual(h.contextBindings.length, 0, "no binding created");
});

QUnit.test("a return value context is read instead of the binding", async (assert) => {
	const rvc = { requestObject: () => Promise.resolve({ from: "rvc" }) };
	const h = makeMockModel({
		invoke: () => Promise.resolve(rvc),
		read: () => Promise.resolve({ from: "binding" }),
		operations: { [NS_OP]: [boundTo("ns.Parent", { $Type: "ns.Parent" })] },
	});

	const result = await new ODataV4ModelHelper(h.model).invoke(NS_OP, {
		entity: asContext(makeParentContext("$auto")),
	});

	assert.deepEqual(result, { from: "rvc" }, "RVC data");
});

QUnit.test("a synchronous invoke throw rejects and still destroys the binding", async (assert) => {
	const syncErr = new Error("Parallel POST requests not allowed");
	const h = makeMockModel({
		invoke: () => {
			throw syncErr;
		},
	});

	const error = await rejectionOf(assert, new ODataV4ModelHelper(h.model).invoke("GetX"));

	assert.ok(error === syncErr, "same error object");
	assert.strictEqual(h.contextBindings[0].destroyCount, 1, "binding destroyed once");
});

QUnit.test(
	"an invoke bindContext throw rejects with that error, not a TypeError",
	async (assert) => {
		const bindErr = new Error("bad path");
		const h = makeMockModel({ bindContextError: bindErr });

		const error = await rejectionOf(assert, new ODataV4ModelHelper(h.model).invoke("GetX"));

		assert.ok(error === bindErr, `same error object (got: ${messageOf(error)})`);
	},
);

// ============================================================
// invoke: operation metadata
// ============================================================
QUnit.module("ODataV4ModelHelper - operation metadata");

const boundTo = (
	type: string,
	returnType?: OperationOverload["$ReturnType"],
): OperationOverload => ({
	$kind: "Action",
	$IsBound: true,
	$Parameter: [{ $Type: type }],
	$ReturnType: returnType,
});

QUnit.test(
	"a plain bound name resolves to the operation bound to the entity's type",
	async (assert) => {
		const h = makeMockModel({
			operations: {
				"a.Lock": [boundTo("ns.WarehouseOrder")],
				"a.UnLock": [boundTo("ns.WarehouseOrder")],
				"b.Lock": [boundTo("ns.WarehouseTask")],
				"c.Lock": [boundTo("ns.Parent")],
			},
		});
		const helper = new ODataV4ModelHelper(h.model);

		await helper.invoke("Lock", { entity: ORDER });
		await helper.invoke("Lock", { entity: asContext(makeParentContext("$auto")) });

		assert.strictEqual(
			h.contextBindings[0].path,
			`/WarehouseOrder${PRED}/a.Lock(...)`,
			"EntityTarget",
		);
		assert.strictEqual(
			h.contextBindings[1].path,
			"c.Lock(...)",
			"Context: type from its meta path",
		);
	},
);

QUnit.test("a resolved plain name is cached per entity type", async (assert) => {
	const operations: Record<string, OperationOverload[]> = {
		"a.Lock": [boundTo("ns.WarehouseOrder")],
		"c.Lock": [boundTo("ns.Parent")],
	};
	const h = makeMockModel({ operations });
	const helper = new ODataV4ModelHelper(h.model);

	await helper.invoke("Lock", { entity: ORDER });
	operations["b.Lock"] = [boundTo("ns.WarehouseOrder")]; // a fresh search would now be ambiguous
	await helper.invoke("Lock", { entity: ORDER });
	await helper.invoke("Lock", { entity: asContext(makeParentContext("$auto")) });

	assert.strictEqual(h.contextBindings[1].path, `/WarehouseOrder${PRED}/a.Lock(...)`, "cached");
	assert.strictEqual(h.contextBindings[2].path, "c.Lock(...)", "keyed by the entity type");
});

QUnit.test("an ambiguous or unknown plain name rejects before binding", async (assert) => {
	const h = makeMockModel({
		operations: {
			"a.Lock": [boundTo("ns.WarehouseOrder")],
			"b.Lock": [boundTo("ns.WarehouseOrder")],
		},
	});
	const helper = new ODataV4ModelHelper(h.model);

	const ambiguous = messageOf(
		await rejectionOf(assert, helper.invoke("Lock", { entity: ORDER })),
	);
	assert.ok(
		ambiguous.includes("a.Lock") && ambiguous.includes("b.Lock"),
		`names both (got: ${ambiguous})`,
	);
	const unknown = messageOf(await rejectionOf(assert, helper.invoke("Nope", { entity: ORDER })));
	assert.ok(
		unknown.includes("Nope") && unknown.includes("ns.WarehouseOrder"),
		`unknown (got: ${unknown})`,
	);
	assert.strictEqual(h.contextBindings.length, 0, "no binding created");
});

QUnit.test("a qualified name without an overload for the entity's type rejects", async (assert) => {
	const h = makeMockModel({ operations: { "a.Lock": [boundTo("ns.WarehouseTask")] } });

	const error = messageOf(
		await rejectionOf(
			assert,
			new ODataV4ModelHelper(h.model).invoke("a.Lock", { entity: ORDER }),
		),
	);

	assert.ok(
		error.includes("a.Lock") && error.includes("ns.WarehouseOrder"),
		`rejects (got: ${error})`,
	);
	assert.strictEqual(h.contextBindings.length, 0, "no binding created");
});

QUnit.test(
	"an unknown entity set rejects naming the set, not an undefined type",
	async (assert) => {
		const h = makeMockModel({ unknownSets: ["Nope"] });
		const helper = new ODataV4ModelHelper(h.model);
		const entity = { entitySet: "Nope", key: { ID: "1" } };

		for (const operation of ["Lock", "a.Lock"]) {
			const error = messageOf(
				await rejectionOf(assert, helper.invoke(operation, { entity })),
			);
			assert.ok(
				error.includes("/Nope") && !error.includes("undefined"),
				`${operation} (got: ${error})`,
			);
		}
		assert.strictEqual(h.contextBindings.length, 0, "no binding created");
	},
);

QUnit.test(
	"a collection-bound overload does not match a single entity and is skipped in favor of the entity-bound overload",
	async (assert) => {
		const collectionParameter = { $Type: "ns.WarehouseOrder", $isCollection: true };
		const toCollection: OperationOverload = {
			$kind: "Action",
			$IsBound: true,
			$Parameter: [collectionParameter],
			$ReturnType: { $Type: "Edm.Int32" },
		};
		const toEntity: OperationOverload = {
			$kind: "Action",
			$IsBound: true,
			$Parameter: [{ $Type: "ns.WarehouseOrder" }],
			$ReturnType: { $Type: "ns.WarehouseOrder" },
		};

		// Collection-bound-only operation must reject for a single entity.
		const onlyCollection = makeMockModel({ operations: { "a.ReleaseAll": [toCollection] } });
		const helper1 = new ODataV4ModelHelper(onlyCollection.model);
		const plainErr = messageOf(
			await rejectionOf(assert, helper1.invoke("ReleaseAll", { entity: ORDER })),
		);
		assert.ok(
			plainErr.includes("no operation 'ReleaseAll'"),
			`plain rejects (got: ${plainErr})`,
		);
		const qualErr = messageOf(
			await rejectionOf(assert, helper1.invoke("a.ReleaseAll", { entity: ORDER })),
		);
		assert.ok(
			qualErr.includes("no overload bound to ns.WarehouseOrder"),
			`qualified rejects (got: ${qualErr})`,
		);
		assert.strictEqual(onlyCollection.contextBindings.length, 0, "no binding created");

		// When both overloads exist (collection listed first), pick the entity-bound overload.
		const both = makeMockModel({
			operations: { "a.Release": [toCollection, toEntity] },
			read: async () => ({ WarehouseOrder: "9001" }),
		});
		const helper2 = new ODataV4ModelHelper(both.model);
		const result = await helper2.invoke("a.Release", { entity: ORDER });
		assert.deepEqual(
			result,
			{ WarehouseOrder: "9001" },
			"uses entity-bound return type (not unwrapped as Edm.Int32)",
		);
	},
);

QUnit.test("a destroyed Context entity rejects instead of throwing", async (assert) => {
	const ctx = makeParentContext("$auto");
	ctx.getGroupId = () => {
		throw new TypeError("Cannot read properties of undefined (reading 'getGroupId')");
	};
	const helper = new ODataV4ModelHelper(makeMockModel().model);

	let call: Promise<unknown> | undefined;
	try {
		call = helper.invoke("Lock", { entity: asContext(ctx) });
	} catch {
		assert.ok(false, "invoke threw synchronously");
		return;
	}
	assert.ok((await rejectionOf(assert, call)) instanceof TypeError, "rejects with the TypeError");
});

QUnit.test("an unknown import rejects before binding", async (assert) => {
	const h = makeMockModel({ imports: { Missing: undefined } });

	const error = messageOf(
		await rejectionOf(assert, new ODataV4ModelHelper(h.model).invoke("Missing")),
	);

	assert.ok(error.includes("Missing"), `rejects (got: ${error})`);
	assert.strictEqual(h.contextBindings.length, 0, "no binding created");
});

QUnit.test("primitive and collection results are unwrapped from { value }", async (assert) => {
	const fn = (returnType: OperationOverload["$ReturnType"]): OperationOverload[] => [
		{ $kind: "Function", $ReturnType: returnType },
	];
	const h = makeMockModel({
		operations: {
			"ns.Count": fn({ $Type: "Edm.Int32" }),
			"ns.Rows": fn({ $Type: "ns.Row", $isCollection: true }),
			"ns.Entity": fn({ $Type: "ns.Row" }),
			"ns.Flag": [boundTo("ns.WarehouseOrder", { $Type: "Edm.Boolean" })],
		},
		imports: {
			Count: { $kind: "FunctionImport", $Function: "ns.Count" },
			Rows: { $kind: "FunctionImport", $Function: "ns.Rows" },
			Entity: { $kind: "FunctionImport", $Function: "ns.Entity" },
		},
		read: (path) =>
			Promise.resolve(
				(
					{
						"/Count(...)": { value: 42 },
						"/Rows(...)": { value: [1, 2] },
						"/Entity(...)": { value: "own property", id: "x" },
					} as Record<string, unknown>
				)[path] ?? { value: true },
			),
	});
	const helper = new ODataV4ModelHelper(h.model);
	const seen: unknown[] = [];

	assert.strictEqual(await helper.invoke("Count"), 42, "primitive");
	assert.deepEqual(await helper.invoke("Rows"), [1, 2], "collection");
	assert.deepEqual(
		await helper.invoke("Entity"),
		{ value: "own property", id: "x" },
		"entity untouched",
	);
	assert.strictEqual(await helper.invoke("ns.Flag", { entity: ORDER }), true, "bound primitive");
	await helper.invoke("Count", { parse: (data) => (seen.push(data), data) });
	assert.strictEqual(seen[0], 42, "parse receives the unwrapped value");
});

QUnit.test("destroy during the metadata lookup stops before binding", async (assert) => {
	const gate = deferred<void>();
	const h = makeMockModel({ metaGate: gate.promise });
	const helper = new ODataV4ModelHelper(h.model);

	const call = quiet(helper.invoke("GetX"));
	await tick();
	helper.destroy();
	gate.resolve();
	await tick();

	const error = await rejectionOf(assert, withTimeout(call));
	assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
	assert.strictEqual(h.contextBindings.length, 0, "bindContext never called");
});

// ============================================================
// parse
// ============================================================
interface Foo {
	id: string;
}

const isFoo = (value: unknown): value is Foo =>
	typeof value === "object" && value !== null && typeof (value as Foo).id === "string";

const fooSchema = (mode: "sync" | "async" = "sync"): StandardSchemaV1<Foo & { checked: true }> => ({
	"~standard": {
		version: 1,
		vendor: "test",
		validate: (value) => {
			const result = isFoo(value)
				? { value: { id: value.id, checked: true as const } }
				: { issues: [{ message: "id must be a string" }] };
			return mode === "async" ? Promise.resolve(result) : result;
		},
	},
});

QUnit.module("ODataV4ModelHelper - parse");

QUnit.test("sync and async schemas resolve the parsed value", async (assert) => {
	const h = makeMockModel({
		read: () => Promise.resolve({ id: "1" }),
		operations: { "ns.GetX": [{ $kind: "Function", $ReturnType: { $Type: "ns.Foo" } }] },
	});
	const helper = new ODataV4ModelHelper(h.model);

	assert.deepEqual(
		await helper.invoke("GetX", { parse: fooSchema() }),
		{ id: "1", checked: true },
		"sync schema output",
	);
	assert.deepEqual(
		await helper.requestObject("/A(1)", { parse: fooSchema("async") }),
		{ id: "1", checked: true },
		"async schema output",
	);
});

QUnit.test("a failing schema rejects with SchemaValidationError", async (assert) => {
	const h = makeMockModel({ read: () => Promise.resolve({ id: 42 }) });

	const error = await rejectionOf(
		assert,
		new ODataV4ModelHelper(h.model).invoke(NS_OP, {
			entity: asContext(makeParentContext("$auto")),
			parse: fooSchema(),
		}),
	);

	assert.ok(error instanceof SchemaValidationError, "SchemaValidationError");
	assert.strictEqual((error as SchemaValidationError).issues.length, 1, "carries the issue");
	assert.ok(messageOf(error).includes("invoke ns.Op"), `label (got: ${messageOf(error)})`);
});

QUnit.test("SchemaValidationError is the V2 module's class", async (assert) => {
	const h = makeMockModel({ read: () => Promise.resolve({ id: 42 }) });

	const error = await rejectionOf(
		assert,
		new ODataV4ModelHelper(h.model).requestObject("/A(1)", { parse: fooSchema() }),
	);

	assert.ok(error instanceof V2SchemaValidationError, "instanceof the V2 import");
});

QUnit.test("a parser function's return is used and its throw passes through", async (assert) => {
	const h = makeMockModel({ read: () => Promise.resolve({ id: "1" }) });
	const helper = new ODataV4ModelHelper(h.model);
	const thrown = new TypeError("not a Foo");

	assert.deepEqual(
		await helper.requestObject("/A(1)", { parse: (data) => ({ wrapped: data }) }),
		{ wrapped: { id: "1" } },
		"parser output",
	);
	const error = await rejectionOf(
		assert,
		helper.requestObject("/A(1)", {
			parse: (): Foo => {
				throw thrown;
			},
		}),
	);
	assert.ok(error === thrown, "the parser's own error");
});

QUnit.test("destroy during async validation rejects with destroyed", async (assert) => {
	const h = makeMockModel({ read: () => Promise.resolve({ id: "1" }) });
	const helper = new ODataV4ModelHelper(h.model);
	let finish: (() => void) | undefined;
	const pendingSchema: StandardSchemaV1<Foo> = {
		"~standard": {
			version: 1,
			vendor: "test",
			validate: (value) =>
				new Promise((resolve) => {
					finish = () => resolve({ value: value as Foo });
				}),
		},
	};

	const call = quiet(helper.requestObject("/A(1)", { parse: pendingSchema }));
	await tick();
	helper.destroy();
	finish?.();

	const error = await rejectionOf(assert, withTimeout(call));
	assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
});

QUnit.test("return-only generics and $$groupId do not type-check", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	// @ts-expect-error - a bare type argument is the unchecked generic #121 forbids
	const typedInvoke = quiet(helper.invoke<Foo>("ns.Op", {}));
	// @ts-expect-error - same for requestObject
	const typedRead = helper.requestObject<Foo>("/A(1)");
	// @ts-expect-error - $$groupId is excluded from the read parameters
	const grouped = quiet(helper.requestObject("/A(1)", { parameters: { $$groupId: "g" } }));

	assert.ok(messageOf(await rejectionOf(assert, typedInvoke)).includes("ActionImport"), "invoke");
	assert.deepEqual(await typedRead, DATA, "requestObject");
	assert.ok(messageOf(await rejectionOf(assert, grouped)).includes("not supported"), "$$groupId");
});

// ============================================================
// submitBatch
// ============================================================
QUnit.module("ODataV4ModelHelper - submitBatch");

QUnit.test("resolves when every call in the group succeeds", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	const calls = [helper.invoke("A", { groupId: "g" }), helper.invoke("B", { groupId: "g" })];
	await helper.submitBatch("g");
	await Promise.all(calls);

	assert.ok(h.log.includes("submitBatch g"), "model.submitBatch called");
});

QUnit.test("one failed call rejects with an AggregateError of the original", async (assert) => {
	const callErr = new Error("400");
	const h = makeMockModel({
		invoke: (_g, path) => (path === "/B(...)" ? Promise.reject(callErr) : Promise.resolve()),
	});
	const helper = new ODataV4ModelHelper(h.model);

	helper.invoke("A", { groupId: "g" });
	const failing = quiet(helper.invoke("B", { groupId: "g" }));
	const error = await rejectionOf(assert, helper.submitBatch("g"));

	assert.ok(error instanceof AggregateError, "AggregateError");
	const errors = (error as AggregateError).errors;
	assert.strictEqual(errors.length, 1, "one member");
	assert.ok(errors[0] === callErr, "the original error");
	assert.ok((await rejectionOf(assert, failing)) === callErr, "the call rejects with it too");
});

QUnit.test("calls in another group are neither awaited nor aggregated", async (assert) => {
	const other = deferred<unknown>();
	const h = makeMockModel({
		invoke: (groupId) => (groupId === "h" ? other.promise : Promise.resolve()),
	});
	const failed = makeMockModel({
		invoke: (groupId) =>
			groupId === "h" ? Promise.reject(new Error("h failed")) : Promise.resolve(),
	});
	const failedHelper = new ODataV4ModelHelper(failed.model);
	quiet(failedHelper.invoke("B", { groupId: "h" }));
	failedHelper.invoke("A", { groupId: "g" });
	await failedHelper.submitBatch("g");
	assert.ok(true, "a failing call in another group is not aggregated");

	const helper = new ODataV4ModelHelper(h.model);

	const otherCall = quiet(helper.invoke("B", { groupId: "h" }));
	helper.invoke("A", { groupId: "g" });
	await withTimeout(helper.submitBatch("g"));
	assert.ok(true, "not awaited");

	other.reject(new Error("h failed"));
	await rejectionOf(assert, otherCall);
});

QUnit.test("reads on the submitted group are neither awaited nor aggregated", async (assert) => {
	const objectRead = deferred<unknown>();
	const h = makeMockModel({ groupId: "g", read: () => objectRead.promise });
	const helper = new ODataV4ModelHelper(h.model);

	const read = quiet(helper.requestObject("/A"));
	await tick();
	await withTimeout(helper.submitBatch("g"));
	assert.ok(h.log.includes("submitBatch g"), "submitted without waiting for the read");

	objectRead.reject(new Error("read failed"));
	assert.strictEqual(
		messageOf(await rejectionOf(assert, read)),
		"read failed",
		"the read rejects on its own",
	);
});

QUnit.test("a rejected model.submitBatch propagates its reason", async (assert) => {
	const batchErr = new Error("$batch failed");
	const h = makeMockModel({ submitBatch: () => Promise.reject(batchErr) });

	const error = await rejectionOf(assert, new ODataV4ModelHelper(h.model).submitBatch("g"));

	assert.ok(error === batchErr, "same error object");
});

QUnit.test(
	"a synchronous submitBatch throw rejects and leaves no unhandled call",
	async (assert) => {
		const syncErr = new Error("Invalid batch group: $direct");
		const invoked = deferred<unknown>();
		const h = makeMockModel({
			invoke: () => invoked.promise,
			submitBatch: () => {
				throw syncErr;
			},
		});
		const helper = new ODataV4ModelHelper(h.model);
		// QUnit 2.3.2 (bundled with UI5 1.127) does not report unhandled
		// rejections itself, so this test listens for them.
		const unhandled: unknown[] = [];
		const onUnhandled = (event: PromiseRejectionEvent): void => {
			unhandled.push(event.reason);
		};
		window.addEventListener("unhandledrejection", onUnhandled);

		try {
			// No handler on purpose: only submitBatch's allSettled may handle it.
			helper.invoke("A", { groupId: "g" });
			const submit = helper.submitBatch("g");
			invoked.reject(new Error("call failed"));

			const error = await rejectionOf(assert, submit);
			assert.ok(error === syncErr, `same error object (got: ${messageOf(error)})`);
			await tick(50);
			assert.strictEqual(unhandled.length, 0, "the call's rejection is handled");
		} finally {
			window.removeEventListener("unhandledrejection", onUnhandled);
		}
	},
);

QUnit.test("submitBatch waits for a call still resolving its key predicate", async (assert) => {
	const predicate = deferred<string | undefined>();
	const h = makeMockModel({ keyPredicate: () => predicate.promise });
	const helper = new ODataV4ModelHelper(h.model);

	const call = helper.invoke(NS_OP, { entity: ORDER, groupId: "g" });
	const submit = helper.submitBatch("g");
	predicate.resolve(PRED);
	await submit;
	await call;

	assert.ok(h.log.includes("invoke g"), "invoke ran");
	assert.ok(h.log.indexOf("invoke g") < h.log.indexOf("submitBatch g"), "invoke before submit");
});

QUnit.test("a Context entity's inherited group is covered by submitBatch", async (assert) => {
	const callErr = new Error("409");
	const h = makeMockModel({ invoke: () => Promise.reject(callErr) });
	const helper = new ODataV4ModelHelper(h.model);

	quiet(helper.invoke(NS_OP, { entity: asContext(makeParentContext("g")) }));
	const error = await rejectionOf(assert, helper.submitBatch("g"));

	assert.ok(error instanceof AggregateError, "AggregateError");
	assert.ok((error as AggregateError).errors[0] === callErr, "holds the call's error");
	assert.ok(
		h.log.includes("invoke undefined"),
		"invoke gets options.groupId, not the inherited group",
	);
	assert.ok(
		h.log.indexOf("invoke undefined") < h.log.indexOf("submitBatch g"),
		"invoke before submit",
	);
});

QUnit.test("an invoke without groupId is covered by the model's group", async (assert) => {
	const predicate = deferred<string | undefined>();
	const h = makeMockModel({
		groupId: "g",
		keyPredicate: () => predicate.promise,
		invoke: (_groupId, path) => Promise.reject(new Error(path)),
	});
	const helper = new ODataV4ModelHelper(h.model);

	// The EntityTarget call is made first but fails last: errors follow call order, not settle order.
	quiet(helper.invoke(NS_OP, { entity: ORDER }));
	quiet(helper.invoke("GetX"));
	const submit = withTimeout(helper.submitBatch("g"));
	predicate.resolve(PRED);
	const error = await rejectionOf(assert, submit);

	assert.ok(error instanceof AggregateError, `AggregateError (got: ${messageOf(error)})`);
	assert.deepEqual(
		((error as AggregateError).errors ?? []).map(messageOf),
		[`/WarehouseOrder${PRED}/${NS_OP}(...)`, "/GetX(...)"],
		"EntityTarget and unbound call, in call order",
	);
	assert.notOk(h.log.includes("invoke g"), "invoke gets options.groupId, not the model group");
	assert.ok(
		h.log.lastIndexOf("invoke undefined") < h.log.indexOf("submitBatch g"),
		"the EntityTarget invoke ran before submit",
	);
});

QUnit.test("a call that fails while gated is aggregated", async (assert) => {
	const predicate = deferred<string | undefined>();
	const h = makeMockModel({ keyPredicate: () => predicate.promise });
	const helper = new ODataV4ModelHelper(h.model);

	quiet(helper.invoke(NS_OP, { entity: ORDER, groupId: "g" }));
	const submit = withTimeout(helper.submitBatch("g"));
	predicate.resolve(undefined);
	const error = await rejectionOf(assert, submit);

	assert.ok(error instanceof AggregateError, `AggregateError (got: ${messageOf(error)})`);
	assert.ok(
		messageOf((error as AggregateError).errors?.[0]).includes("incomplete key"),
		"holds the incomplete-key error",
	);
});

QUnit.test("a call that already failed before submitBatch is not aggregated", async (assert) => {
	const h = makeMockModel({ keyPredicate: () => Promise.resolve(undefined) });
	const helper = new ODataV4ModelHelper(h.model);

	await rejectionOf(assert, helper.invoke(NS_OP, { entity: ORDER, groupId: "g" }));
	await helper.submitBatch("g");

	assert.ok(true, "submitBatch resolved");
});

QUnit.test("destroy while submitBatch is gated rejects without submitting", async (assert) => {
	const predicate = deferred<string | undefined>();
	const h = makeMockModel({ keyPredicate: () => predicate.promise });
	const helper = new ODataV4ModelHelper(h.model);

	quiet(helper.invoke(NS_OP, { entity: ORDER, groupId: "g" }));
	const submit = quiet(helper.submitBatch("g"));
	helper.destroy();
	predicate.resolve(PRED);
	await tick();

	const error = await rejectionOf(assert, withTimeout(submit));
	assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
	assert.notOk(h.log.includes("submitBatch g"), "model.submitBatch never called");
});

QUnit.test("destroy while submitBatch is gated leaves no unhandled call", async (assert) => {
	const predicate = deferred<string | undefined>();
	const h = makeMockModel({ keyPredicate: () => predicate.promise });
	const helper = new ODataV4ModelHelper(h.model);
	const unhandled: unknown[] = [];
	const onUnhandled = (event: PromiseRejectionEvent): void => {
		unhandled.push(event.reason);
	};
	window.addEventListener("unhandledrejection", onUnhandled);

	try {
		// No handler on purpose: a caller who only awaits submitBatch.
		helper.invoke(NS_OP, { entity: ORDER, groupId: "g" });
		const submit = helper.submitBatch("g");
		helper.destroy();
		predicate.resolve(PRED);

		const error = await rejectionOf(assert, withTimeout(submit));
		assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
		await tick(50);
		assert.strictEqual(unhandled.length, 0, "the call's rejection is handled");
	} finally {
		window.removeEventListener("unhandledrejection", onUnhandled);
	}
});

QUnit.test(
	"destroy during the submit rejects with destroyed, not AggregateError",
	async (assert) => {
		const batch = deferred<void>();
		const h = makeMockModel({
			invoke: () => new Promise(() => {}),
			submitBatch: () => batch.promise,
		});
		const helper = new ODataV4ModelHelper(h.model);

		quiet(helper.invoke("A", { groupId: "g" }));
		const submit = quiet(helper.submitBatch("g"));
		await tick();
		assert.ok(h.log.includes("submitBatch g"), "gate passed");
		helper.destroy();
		batch.resolve();

		const error = await rejectionOf(assert, withTimeout(submit));
		assert.notOk(error instanceof AggregateError, "not an AggregateError");
		assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
	},
);

QUnit.test("destroy releases submitBatch gated on a call that never enqueues", async (assert) => {
	const h = makeMockModel({ keyPredicate: () => new Promise(() => {}) });
	const helper = new ODataV4ModelHelper(h.model);

	quiet(helper.invoke(NS_OP, { entity: ORDER, groupId: "g" }));
	const submit = quiet(helper.submitBatch("g"));
	await tick();
	helper.destroy();

	const error = await rejectionOf(assert, withTimeout(submit));
	assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
});

// ============================================================
// destroy
// ============================================================
QUnit.module("ODataV4ModelHelper - destroy");

QUnit.test("pending calls of every method reject; destroy is idempotent", async (assert) => {
	const gate = deferred<void>();
	const h = makeMockModel({
		read: () => new Promise(() => {}),
		contextsGate: gate.promise,
		invoke: () => new Promise(() => {}),
	});
	const helper = new ODataV4ModelHelper(h.model);

	const calls = [
		quiet(helper.requestObject("/A(1)")),
		quiet(helper.requestList("/A")),
		quiet(helper.invoke("GetX")),
	];
	await tick();
	// BaseObject#destroy is a no-op in 1.127, so count calls to see the early return.
	const baseDestroy = BaseObject.prototype.destroy;
	let baseDestroys = 0;
	BaseObject.prototype.destroy = function (this: BaseObject): void {
		baseDestroys++;
		baseDestroy.call(this);
	};
	try {
		helper.destroy();
		helper.destroy();
	} finally {
		BaseObject.prototype.destroy = baseDestroy;
	}
	assert.strictEqual(baseDestroys, 1, "the second destroy returns early");

	for (const call of calls) {
		const error = await rejectionOf(assert, withTimeout(call));
		assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
	}
	gate.resolve();
});

QUnit.test("calls after destroy reject without binding", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);
	helper.destroy();

	for (const call of [
		helper.requestObject("/A(1)"),
		helper.requestList("/A"),
		helper.invoke("GetX"),
		helper.submitBatch("g"),
	]) {
		const error = await rejectionOf(assert, withTimeout(call));
		assert.ok(messageOf(error).includes("destroyed"), `rejects (got: ${messageOf(error)})`);
	}
	assert.strictEqual(h.contextBindings.length + h.listBindings.length, 0, "no bindings");
	assert.notOk(h.log.includes("submitBatch g"), "no submit");
});

QUnit.test("destroy never destroys the model", async (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);
	quiet(helper.invoke("GetX"));

	helper.destroy();
	await tick();

	assert.strictEqual(h.modelDestroyCount(), 0, "model.destroy not called");
});

// ============================================================
// getModel, ignoreETag & RAP strict handling
// ============================================================
QUnit.module("ODataV4ModelHelper - getModel & invoke ETag/strict handling");

QUnit.test("getModel returns the wrapped OData V4 model", (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);

	assert.strictEqual(helper.getModel(), h.model, "returns the exact wrapped model instance");
});

QUnit.test("an EntityTarget forwards strict handling without forcing an ETag", async (assert) => {
	let captured:
		| {
				groupId: string | undefined;
				ignoreETag: boolean | undefined;
				onStrictHandlingFailed: ((messages: unknown[]) => Promise<boolean>) | undefined;
		  }
		| undefined;
	const strictHandler = (): Promise<boolean> => Promise.resolve(true);
	const h = makeMockModel({
		invoke: (groupId, _path, ignoreETag, onStrictHandlingFailed) => {
			captured = { groupId, ignoreETag, onStrictHandlingFailed };
			return Promise.resolve(undefined);
		},
	});
	const helper = new ODataV4ModelHelper(h.model);

	await helper.invoke(NS_OP, {
		entity: ORDER,
		groupId: "strictGroup",
		ignoreETag: true,
		onStrictHandlingFailed: strictHandler,
	});

	assert.strictEqual(captured?.groupId, "strictGroup", "groupId forwarded");
	assert.strictEqual(captured?.ignoreETag, undefined, "absolute EntityTarget has no ETag");
	assert.strictEqual(
		typeof captured?.onStrictHandlingFailed,
		"function",
		"onStrictHandlingFailed forwarded",
	);
	const strictResult = await captured?.onStrictHandlingFailed?.([]);
	assert.strictEqual(strictResult, true, "forwarded wrapper delegates to strictHandler");
});

QUnit.test("only relative bound actions can ignore an ETag", async (assert) => {
	const flags: Array<boolean | undefined> = [];
	const h = makeMockModel({
		invoke: async (_group, _path, flag) => {
			flags.push(flag);
		},
		operations: {
			"ns.Read": [
				{ $kind: "Function", $IsBound: true, $Parameter: [{ $Type: "ns.Parent" }] },
			],
		},
	});
	const helper = new ODataV4ModelHelper(h.model);
	const entity = asContext(makeParentContext("$auto"));
	await helper.invoke("Unbound", { ignoreETag: true });
	await helper.invoke(NS_OP, { entity, ignoreETag: true });
	await helper.invoke("ns.Read", { entity, ignoreETag: true });
	assert.deepEqual(flags, [undefined, true, undefined]);
	helper.destroy();
});

QUnit.test(
	"destroy cancels a late or pending strict decision and skips reading the result",
	async (assert) => {
		const decision = deferred<boolean>();
		const started = deferred<void>();
		const response = deferred<undefined>();
		let confirm!: () => Promise<boolean>;
		let prompts = 0;
		const h = makeMockModel({
			invoke: (_group, _path, _ignore, strict) => {
				confirm = () => strict!([]);
				started.resolve();
				return response.promise;
			},
		});
		const helper = new ODataV4ModelHelper(h.model);
		const pending = quiet(
			helper.invoke(NS_OP, {
				entity: ORDER,
				onStrictHandlingFailed: () => {
					prompts++;
					return decision.promise;
				},
			}),
		);
		await started.promise;
		const inFlight = confirm();
		helper.destroy();
		decision.resolve(true);
		assert.strictEqual(
			await inFlight,
			false,
			"an old decision cannot authorize another request",
		);
		assert.strictEqual(await confirm(), false, "late decisions are refused");
		assert.strictEqual(prompts, 1, "there is no late prompt");
		response.resolve(undefined);
		await rejectionOf(assert, pending);
		await Promise.resolve();
		assert.notOk(h.log.includes("requestObject"), "no result read after destruction");
		assert.strictEqual(h.contextBindings[0].destroyCount, 1);
	},
);

QUnit.test(
	"invoke supports SAP RAP 412 strict-handling confirm and cancel flows",
	async (assert) => {
		const strictMessages = [{ getMessage: () => "Stock warning" }];
		const h = makeMockModel({
			invoke: async (_groupId, _path, _ignoreETag, onStrictHandlingFailed) => {
				const proceed = await onStrictHandlingFailed?.(strictMessages);
				if (!proceed) {
					throw Object.assign(new Error("Strict handling canceled"), { canceled: true });
				}
				return undefined;
			},
		});
		const helper = new ODataV4ModelHelper(h.model);

		let receivedMessages: unknown[] | undefined;
		const confirmed = await helper.invoke(NS_OP, {
			entity: ORDER,
			onStrictHandlingFailed: (messages) => {
				receivedMessages = messages;
				return Promise.resolve(true);
			},
		});
		assert.deepEqual(confirmed, DATA, "resolves when strict-handling callback confirms");
		assert.strictEqual(receivedMessages, strictMessages, "callback receives UI5 messages");

		const err = await rejectionOf(
			assert,
			helper.invoke(NS_OP, {
				entity: ORDER,
				onStrictHandlingFailed: () => Promise.resolve(false),
			}),
		);
		assert.strictEqual(
			(err as Error & { canceled?: boolean }).canceled,
			true,
			"rejects with canceled error when callback declines",
		);
	},
);

QUnit.test(
	"submitBatch rejects with the follow-up batch error if strict-handling re-submission fails",
	async (assert) => {
		const followUpErr = new Error("follow-up $batch 500");
		let submitCount = 0;
		let triggerStrictConfirm: (() => Promise<boolean>) | undefined;
		const h = makeMockModel({
			invoke: (_groupId, _path, _ignoreETag, onStrictHandlingFailed) => {
				triggerStrictConfirm = () => onStrictHandlingFailed!([]);
				// Never settles on its own if follow-up $batch fails as a whole.
				return new Promise(() => {});
			},
			submitBatch: async () => {
				submitCount++;
				if (submitCount === 1) {
					void triggerStrictConfirm?.();
					return;
				}
				throw followUpErr;
			},
		});
		const helper = new ODataV4ModelHelper(h.model);
		try {
			void helper.invoke(NS_OP, {
				entity: ORDER,
				groupId: "save",
				onStrictHandlingFailed: () => Promise.resolve(true),
			});

			const err = await rejectionOf(assert, helper.submitBatch("save"));
			assert.strictEqual(err, followUpErr, "submitBatch rejects with follow-up batch error");
			assert.strictEqual(submitCount, 2, "initial and follow-up submitBatch both ran");
		} finally {
			helper.destroy();
		}
	},
);

QUnit.test(
	"multiple strict-handling confirmations in the same group coalesce into one follow-up submitBatch",
	async (assert) => {
		let submitCount = 0;
		const triggers: Array<() => Promise<boolean>> = [];
		const resolvers: Array<() => void> = [];
		const h = makeMockModel({
			invoke: (_groupId, _path, _ignoreETag, onStrictHandlingFailed) => {
				triggers.push(() => onStrictHandlingFailed!([]));
				return new Promise<undefined>((resolve) => {
					resolvers.push(() => resolve(undefined));
				});
			},
			submitBatch: async () => {
				submitCount++;
				if (submitCount === 1) {
					for (const trigger of triggers) void trigger();
					return;
				}
				for (const resolve of resolvers) resolve();
			},
		});
		const helper = new ODataV4ModelHelper(h.model);
		try {
			const call1 = helper.invoke(NS_OP, {
				entity: ORDER,
				groupId: "save",
				onStrictHandlingFailed: () => Promise.resolve(true),
			});
			const call2 = helper.invoke(NS_OP, {
				entity: ORDER,
				groupId: "save",
				onStrictHandlingFailed: () => Promise.resolve(true),
			});

			await helper.submitBatch("save");
			await Promise.all([call1, call2]);
			assert.strictEqual(
				submitCount,
				2,
				"one initial submitBatch plus one coalesced follow-up submitBatch",
			);
		} finally {
			helper.destroy();
		}
	},
);

QUnit.test(
	"invoke stays promise-only when JS callers pass null or primitive entity",
	async (assert) => {
		const h = makeMockModel();
		const helper = new ODataV4ModelHelper(h.model);
		try {
			const nullCall = helper.invoke(NS_OP, {
				entity: null as unknown as EntityTarget,
			});
			const primitiveCall = helper.invoke(NS_OP, {
				entity: 42 as unknown as EntityTarget,
			});
			const nullErr = await rejectionOf(assert, withTimeout(nullCall));
			const primitiveErr = await rejectionOf(assert, withTimeout(primitiveCall));
			assert.ok(nullErr instanceof Error, "null entity rejects as a promise");
			assert.ok(primitiveErr instanceof Error, "primitive entity rejects as a promise");
		} finally {
			helper.destroy();
		}
	},
);

QUnit.test(
	"requestObject and invoke reject EntityTarget with leading slash or empty entitySet",
	async (assert) => {
		const h = makeMockModel();
		const helper = new ODataV4ModelHelper(h.model);
		try {
			for (const badSet of ["", "/WarehouseOrder"]) {
				const readErr = await rejectionOf(
					assert,
					helper.requestObject({ entitySet: badSet, key: { ID: "1" } }),
				);
				assert.ok(
					messageOf(readErr).includes("ODataV4ModelHelper.requestObject"),
					`requestObject rejects entitySet=${JSON.stringify(badSet)}`,
				);

				const invokeErr = await rejectionOf(
					assert,
					helper.invoke(NS_OP, { entity: { entitySet: badSet, key: { ID: "1" } } }),
				);
				assert.ok(
					messageOf(invokeErr).includes("ODataV4ModelHelper.invoke"),
					`invoke rejects entitySet=${JSON.stringify(badSet)}`,
				);
			}
		} finally {
			helper.destroy();
		}
	},
);

QUnit.test(
	"overloads accept optional dynamic parse on requestObject, requestList, and invoke",
	async (assert) => {
		const h = makeMockModel();
		const helper = new ODataV4ModelHelper(h.model);
		const dynamicOpts: { parse?: (data: unknown) => unknown } = {};
		try {
			const obj = await helper.requestObject("/A(1)", { parse: dynamicOpts.parse });
			const list = await helper.requestList("/A", { parse: dynamicOpts.parse });
			const invoked = await helper.invoke("GetX", { parse: dynamicOpts.parse });
			assert.deepEqual(obj, DATA, "requestObject with optional parse resolves");
			assert.ok(Array.isArray(list), "requestList with optional parse resolves");
			assert.deepEqual(invoked, DATA, "invoke with optional parse resolves");
		} finally {
			helper.destroy();
		}
	},
);

QUnit.test("isDestroyed() returns false initially and true after destroy()", (assert) => {
	const h = makeMockModel();
	const helper = new ODataV4ModelHelper(h.model);
	assert.strictEqual(helper.isDestroyed(), false, "isDestroyed() is false initially");
	helper.destroy();
	assert.strictEqual(helper.isDestroyed(), true, "isDestroyed() is true after destroy()");
});
