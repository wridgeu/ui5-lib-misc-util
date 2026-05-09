import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";

import type ODataModel from "sap/ui/model/odata/v2/ODataModel";

// ---------------------------------------------------------------------------
// Typed mock shapes. The real ODataModel TS definitions do not include the
// callback-style signatures (success/error in options), so we declare test-
// internal interfaces that capture exactly the callback-based contract the
// promisifier relies on. Casting through `unknown` to ODataModel gives the
// constructor a nominally correct type without scattering `any` across
// every test.
// ---------------------------------------------------------------------------

interface ReadOptions {
	urlParameters?: Record<string, string>;
	filters?: unknown[];
	sorters?: unknown[];
	success?: (data: unknown) => void;
	error?: (error: Error) => void;
}

interface WriteOptions {
	urlParameters?: Record<string, string>;
	groupId?: string;
	success?: (data: unknown) => void;
	error?: (error: Error) => void;
}

interface FunctionOptions {
	method?: string;
	urlParameters?: Record<string, string>;
	groupId?: string;
	success?: (data: unknown) => void;
	error?: (error: Error) => void;
}

interface SubmitOptions {
	groupId?: string;
	success?: (data: unknown) => void;
	error?: (error: Error) => void;
}

interface MockODataModel {
	getDeferredGroups(): string[];
	setDeferredGroups(groups: string[]): void;
	metadataLoaded(rejectOnFailure?: boolean): Promise<unknown>;
	read?(path: string, options: ReadOptions): void;
	create?(path: string, data: object, options: WriteOptions): void;
	update?(path: string, data: object, options: WriteOptions): void;
	remove?(path: string, options: WriteOptions): void;
	callFunction?(name: string, options: FunctionOptions): void;
	submitChanges?(options: SubmitOptions): void;
	createKey?(collection: string, keyProperties: object): string;
}

const makeMockModel = (overrides: Partial<MockODataModel> = {}): ODataModel => {
	const base: MockODataModel = {
		getDeferredGroups: () => [],
		setDeferredGroups: sinon.spy(),
		metadataLoaded: () => Promise.resolve(),
		...overrides,
	};
	return base as unknown as ODataModel;
};

/**
 * Flushes the microtask queue so the metadata gate (which chains
 * `metadataLoaded(true).catch(...)` then `.then(runRequest)`) settles
 * before any wrapper-call side effect is observable. Await this between a
 * wrapper invocation and any assertion on the underlying spy.
 */
const flushGate = async (): Promise<void> => {
	await Promise.resolve();
	await Promise.resolve();
	await Promise.resolve();
};

// ============================================================
// Module: ODataV2ModelPromisifier
// ============================================================
QUnit.module("ODataV2ModelPromisifier");

QUnit.test("GROUP_ID constant is defined", (assert: Assert) => {
	assert.strictEqual(
		ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		"OUT_OF_ORDER_BATCHING",
		"Group ID constant matches",
	);
});

QUnit.test("read returns a promise that resolves on success", async (assert: Assert) => {
	const mockModel = makeMockModel({
		read: (_path, options) => {
			options.success?.({ results: [{ id: 1 }] });
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.read("/EntitySet");

	assert.deepEqual(result, { results: [{ id: 1 }] }, "Read resolves with data");
});

QUnit.test("read returns a promise that rejects on error", async (assert: Assert) => {
	const mockModel = makeMockModel({
		read: (_path, options) => {
			options.error?.(new Error("Read failed"));
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);

	try {
		await promisifier.read("/EntitySet");
		assert.ok(false, "Should have thrown");
	} catch (error) {
		assert.strictEqual((error as Error).message, "Read failed", "Error propagated");
	}
});

QUnit.test("registers deferred group on construction", (assert: Assert) => {
	const setDeferredSpy = sinon.spy();
	const mockModel = makeMockModel({
		getDeferredGroups: () => ["existingGroup"],
		setDeferredGroups: setDeferredSpy,
	});

	new ODataV2ModelPromisifier(mockModel);

	assert.ok(setDeferredSpy.calledOnce, "setDeferredGroups called");
	const groups = setDeferredSpy.firstCall.args[0] as string[];
	assert.ok(groups.includes("existingGroup"), "Preserves existing groups");
	assert.ok(groups.includes("OUT_OF_ORDER_BATCHING"), "Adds batching group");
});

QUnit.test("does not duplicate deferred group if already present", (assert: Assert) => {
	const setDeferredSpy = sinon.spy();
	const mockModel = makeMockModel({
		getDeferredGroups: () => ["OUT_OF_ORDER_BATCHING"],
		setDeferredGroups: setDeferredSpy,
	});

	new ODataV2ModelPromisifier(mockModel);

	assert.ok(setDeferredSpy.notCalled, "setDeferredGroups not called when group exists");
});

QUnit.test("destroy removes the registered deferred group", (assert: Assert) => {
	let groups: string[] = ["existingGroup"];
	const setDeferredSpy = sinon.spy((next: string[]) => {
		groups = next;
	});
	const mockModel = makeMockModel({
		getDeferredGroups: () => groups,
		setDeferredGroups: setDeferredSpy,
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	assert.deepEqual(
		groups,
		["existingGroup", "OUT_OF_ORDER_BATCHING"],
		"construction added the OOOB group",
	);

	promisifier.destroy();

	assert.deepEqual(groups, ["existingGroup"], "destroy filtered the OOOB group out");
});

QUnit.test("destroy is idempotent when group is already absent", (assert: Assert) => {
	let groups: string[] = ["unrelatedGroup"];
	const setDeferredSpy = sinon.spy((next: string[]) => {
		groups = next;
	});
	const mockModel = makeMockModel({
		getDeferredGroups: () => groups,
		setDeferredGroups: setDeferredSpy,
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	// Pretend the OOOB group went missing between init and destroy.
	groups = ["unrelatedGroup"];
	const callsAfterReset = setDeferredSpy.callCount;

	promisifier.destroy();

	assert.strictEqual(
		setDeferredSpy.callCount,
		callsAfterReset,
		"destroy skips the model write when OOOB group is already absent",
	);
});

QUnit.test("getModel returns the wrapped model", (assert: Assert) => {
	const mockModel = makeMockModel();

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	assert.strictEqual(promisifier.getModel(), mockModel, "Returns wrapped model");
});

QUnit.test(
	"destroy during pending metadata gate suppresses the deferred V2 model call",
	async (assert: Assert) => {
		// Without the _destroyed short-circuit in _gatedExec, destroy() would
		// reject the outer Promise but the .then() continuation would still run
		// once metadataLoaded resolved, firing a stray V2 read after tear-down.
		const readSpy = sinon.spy();
		let resolveMetadata: (() => void) | undefined;
		const mockModel = makeMockModel({
			metadataLoaded: () =>
				new Promise<void>((resolve) => {
					resolveMetadata = resolve;
				}),
			read: readSpy as unknown as MockODataModel["read"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const pending = promisifier.read("/EntitySet");
		// Metadata gate is still pending; destroy now.
		promisifier.destroy();

		// Resolve metadata after destroy; the deferred runRequest must NOT fire.
		resolveMetadata?.();
		await flushGate();

		try {
			await pending;
			assert.ok(false, "pending read() should have rejected after destroy");
		} catch (error) {
			assert.ok(
				(error as Error).message.includes("destroyed"),
				"rejection message names destruction",
			);
		}
		assert.ok(readSpy.notCalled, "no V2 read issued after destroy resolved metadata");
	},
);

QUnit.test(
	"destroy rejects pending read() promise (V2 abort does not fire fnError)",
	async (assert: Assert) => {
		// V2 ODataModel._processAborted only fires `requestCompleted` events on
		// abort, never the fnError callback. Without explicit rejection in
		// destroy(), the awaiting consumer would hang forever after teardown.
		const abortSpy = sinon.spy();
		const readImpl = (_path: string, _options: ReadOptions): { abort: () => void } => ({
			abort: abortSpy,
		});
		const mockModel = makeMockModel({
			read: readImpl as unknown as MockODataModel["read"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const pending = promisifier.read("/EntitySet");
		await flushGate();

		promisifier.destroy();

		try {
			await pending;
			assert.ok(false, "pending read() should have rejected after destroy");
		} catch (error) {
			assert.ok(
				(error as Error).message.includes("destroyed"),
				`rejection message names destruction (got: "${(error as Error).message}")`,
			);
		}
		assert.ok(abortSpy.calledOnce, "destroy aborted the in-flight request handle");
	},
);

QUnit.test("destroy rejects pending create() promise", async (assert: Assert) => {
	const abortSpy = sinon.spy();
	const createImpl = (
		_path: string,
		_data: object,
		_options: WriteOptions,
	): { abort: () => void } => ({
		abort: abortSpy,
	});
	const mockModel = makeMockModel({
		create: createImpl as unknown as MockODataModel["create"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const pending = promisifier.create("/Products", { Name: "Widget" });
	await flushGate();

	promisifier.destroy();

	try {
		await pending;
		assert.ok(false, "pending create() should have rejected after destroy");
	} catch (error) {
		assert.ok(
			(error as Error).message.includes("destroyed"),
			`rejection message names destruction (got: "${(error as Error).message}")`,
		);
	}
	assert.ok(abortSpy.calledOnce, "destroy aborted the in-flight create handle");
});

QUnit.test("destroy rejects pending update() promise", async (assert: Assert) => {
	const abortSpy = sinon.spy();
	const updateImpl = (
		_path: string,
		_data: object,
		_options: WriteOptions,
	): { abort: () => void } => ({
		abort: abortSpy,
	});
	const mockModel = makeMockModel({
		update: updateImpl as unknown as MockODataModel["update"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const pending = promisifier.update("/Products('1')", { Price: 12.99 });
	await flushGate();

	promisifier.destroy();

	try {
		await pending;
		assert.ok(false, "pending update() should have rejected after destroy");
	} catch (error) {
		assert.ok(
			(error as Error).message.includes("destroyed"),
			`rejection message names destruction (got: "${(error as Error).message}")`,
		);
	}
	assert.ok(abortSpy.calledOnce, "destroy aborted the in-flight update handle");
});

QUnit.test("destroy rejects pending remove() promise", async (assert: Assert) => {
	const abortSpy = sinon.spy();
	const removeImpl = (_path: string, _options: WriteOptions): { abort: () => void } => ({
		abort: abortSpy,
	});
	const mockModel = makeMockModel({
		remove: removeImpl as unknown as MockODataModel["remove"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const pending = promisifier.remove("/Products('1')");
	await flushGate();

	promisifier.destroy();

	try {
		await pending;
		assert.ok(false, "pending remove() should have rejected after destroy");
	} catch (error) {
		assert.ok(
			(error as Error).message.includes("destroyed"),
			`rejection message names destruction (got: "${(error as Error).message}")`,
		);
	}
	assert.ok(abortSpy.calledOnce, "destroy aborted the in-flight remove handle");
});

QUnit.test("destroy rejects pending callFunction() promise", async (assert: Assert) => {
	const abortSpy = sinon.spy();
	const callFunctionImpl = (_name: string, _options: FunctionOptions): { abort: () => void } => ({
		abort: abortSpy,
	});
	const mockModel = makeMockModel({
		callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const pending = promisifier.callFunction("/GetPrice");
	await flushGate();

	promisifier.destroy();

	try {
		await pending;
		assert.ok(false, "pending callFunction() should have rejected after destroy");
	} catch (error) {
		assert.ok(
			(error as Error).message.includes("destroyed"),
			`rejection message names destruction (got: "${(error as Error).message}")`,
		);
	}
	assert.ok(abortSpy.calledOnce, "destroy aborted the in-flight callFunction handle");
});

QUnit.test(
	"destroy rejects pending callFunctionWithContext() before contextCreated settles",
	async (assert: Assert) => {
		// callFunctionWithContext has a dual hang point: the V2 XHR (success/
		// error) AND the contextCreated chain. Even when contextCreated never
		// resolves, destroy must reject the outer Promise.
		const abortSpy = sinon.spy();
		const callFunctionImpl = (
			_name: string,
			_options: FunctionOptionsWithContext,
		): CallFunctionHandle => ({
			abort: abortSpy,
			// never resolves
			contextCreated: () => new Promise<ContextLike>(() => {}),
		});
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const pending = promisifier.callFunctionWithContext("/CreateProduct");
		await flushGate();

		promisifier.destroy();

		try {
			await pending;
			assert.ok(
				false,
				"pending callFunctionWithContext() should have rejected after destroy",
			);
		} catch (error) {
			assert.ok(
				(error as Error).message.includes("destroyed"),
				`rejection message names destruction (got: "${(error as Error).message}")`,
			);
		}
		assert.ok(abortSpy.calledOnce, "destroy aborted the in-flight callFunction handle");
	},
);

QUnit.test(
	"metadata gate failure rejects the wrapper Promise as a V2ODataError shape",
	async (assert: Assert) => {
		// V2 chains every read/create/update/remove/callFunction through
		// `oMetadata.loaded()` internally. On metadata failure the success/
		// error callbacks never fire, hanging awaiting consumers. The gate
		// has to surface the failure as a typed rejection.
		const mockModel = makeMockModel({
			metadataLoaded: () => Promise.reject(new Error("404 metadata")),
			read: () => {
				assert.ok(false, "read must not be invoked when metadata gate rejects");
			},
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);

		try {
			await promisifier.read("/EntitySet");
			assert.ok(false, "Should have rejected");
		} catch (error) {
			const err = error as { message: string; statusCode?: number | string };
			assert.strictEqual(
				err.message,
				"metadata load failed: 404 metadata",
				"rejection carries the V2ODataError-shaped message",
			);
			assert.strictEqual(
				err.statusCode,
				undefined,
				"statusCode is undefined for metadata failures",
			);
		}
	},
);

QUnit.test(
	"destroy rejection messages name each pending handle individually",
	async (assert: Assert) => {
		// Two distinct calls register two handles; their rejection messages
		// must include the per-handle label so consumers can trace which call
		// got cut off.
		const mockModel = makeMockModel({
			read: () => ({ abort: () => {} }) as unknown as void,
			update: () => ({ abort: () => {} }) as unknown as void,
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const pendingRead = promisifier.read("/A");
		const pendingUpdate = promisifier.update("/B", { x: 1 });
		await flushGate();

		promisifier.destroy();

		const messages: string[] = [];
		try {
			await pendingRead;
		} catch (error) {
			messages.push((error as Error).message);
		}
		try {
			await pendingUpdate;
		} catch (error) {
			messages.push((error as Error).message);
		}

		assert.ok(
			messages.some((m) => m.includes("read /A")),
			`one rejection labels the read call (messages: ${JSON.stringify(messages)})`,
		);
		assert.ok(
			messages.some((m) => m.includes("update /B")),
			`other rejection labels the update call (messages: ${JSON.stringify(messages)})`,
		);
	},
);

// ============================================================
// Module: ODataV2ModelPromisifier - create()
// ============================================================
QUnit.module("ODataV2ModelPromisifier - create()");

QUnit.test("resolves with data on success", async (assert: Assert) => {
	const mockModel = makeMockModel({
		create: (_path, _data, options) => {
			options.success?.({ Id: "42", Name: "Widget" });
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.create("/Products", { Name: "Widget" });

	assert.deepEqual(result, { Id: "42", Name: "Widget" }, "Create resolves with created entity");
});

QUnit.test("rejects with error on failure", async (assert: Assert) => {
	const mockModel = makeMockModel({
		create: (_path, _data, options) => {
			options.error?.(new Error("Create failed"));
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);

	try {
		await promisifier.create("/Products", { Name: "Widget" });
		assert.ok(false, "Should have thrown");
	} catch (error) {
		assert.strictEqual((error as Error).message, "Create failed", "Error propagated");
	}
});

QUnit.test(
	"forwards path, data, urlParameters, and groupId to the model",
	async (assert: Assert) => {
		const createSpy = sinon.spy();
		const mockModel = makeMockModel({
			create: createSpy as unknown as MockODataModel["create"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		void promisifier.create(
			"/Products",
			{ Name: "Widget" },
			{ urlParameters: { foo: "bar" }, groupId: "myGroup" },
		);
		await flushGate();

		assert.ok(createSpy.calledOnce, "create called once");
		assert.strictEqual(createSpy.firstCall.args[0], "/Products", "path forwarded");
		assert.deepEqual(createSpy.firstCall.args[1], { Name: "Widget" }, "data forwarded");
		const options = createSpy.firstCall.args[2] as WriteOptions;
		assert.deepEqual(options.urlParameters, { foo: "bar" }, "urlParameters forwarded");
		assert.strictEqual(options.groupId, "myGroup", "groupId forwarded");
	},
);

// ============================================================
// Module: ODataV2ModelPromisifier - update()
// ============================================================
QUnit.module("ODataV2ModelPromisifier - update()");

QUnit.test("resolves with data on success", async (assert: Assert) => {
	const mockModel = makeMockModel({
		update: (_path, _data, options) => {
			options.success?.({ updated: true });
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.update("/Products('1')", { Price: 12.99 });

	assert.deepEqual(result, { updated: true }, "Update resolves with response");
});

QUnit.test("rejects with error on failure", async (assert: Assert) => {
	const mockModel = makeMockModel({
		update: (_path, _data, options) => {
			options.error?.(new Error("Update failed"));
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);

	try {
		await promisifier.update("/Products('1')", { Price: 12.99 });
		assert.ok(false, "Should have thrown");
	} catch (error) {
		assert.strictEqual((error as Error).message, "Update failed", "Error propagated");
	}
});

QUnit.test("forwards path, data, and options to the model", async (assert: Assert) => {
	const updateSpy = sinon.spy();
	const mockModel = makeMockModel({
		update: updateSpy as unknown as MockODataModel["update"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.update("/Products('1')", { Price: 12.99 }, { groupId: "g1" });
	await flushGate();

	assert.ok(updateSpy.calledOnce, "update called once");
	assert.strictEqual(updateSpy.firstCall.args[0], "/Products('1')", "path");
	assert.deepEqual(updateSpy.firstCall.args[1], { Price: 12.99 }, "data");
	const options = updateSpy.firstCall.args[2] as WriteOptions;
	assert.strictEqual(options.groupId, "g1", "groupId");
});

// ============================================================
// Module: ODataV2ModelPromisifier - remove()
// ============================================================
QUnit.module("ODataV2ModelPromisifier - remove()");

QUnit.test("resolves on success", async (assert: Assert) => {
	const mockModel = makeMockModel({
		remove: (_path, options) => {
			options.success?.(undefined);
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.remove("/Products('1')");

	assert.strictEqual(result, undefined, "Remove resolves with void");
});

QUnit.test("rejects with error on failure", async (assert: Assert) => {
	const mockModel = makeMockModel({
		remove: (_path, options) => {
			options.error?.(new Error("Remove failed"));
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);

	try {
		await promisifier.remove("/Products('1')");
		assert.ok(false, "Should have thrown");
	} catch (error) {
		assert.strictEqual((error as Error).message, "Remove failed", "Error propagated");
	}
});

QUnit.test("forwards path and options to the model", async (assert: Assert) => {
	const removeSpy = sinon.spy();
	const mockModel = makeMockModel({
		remove: removeSpy as unknown as MockODataModel["remove"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.remove("/Products('1')", {
		urlParameters: { purge: "true" },
		groupId: "g1",
	});
	await flushGate();

	assert.ok(removeSpy.calledOnce, "remove called once");
	assert.strictEqual(removeSpy.firstCall.args[0], "/Products('1')", "path");
	const options = removeSpy.firstCall.args[1] as WriteOptions;
	assert.deepEqual(options.urlParameters, { purge: "true" }, "urlParameters");
	assert.strictEqual(options.groupId, "g1", "groupId");
});

// ============================================================
// Module: ODataV2ModelPromisifier - callFunction()
// ============================================================
QUnit.module("ODataV2ModelPromisifier - callFunction()");

QUnit.test("resolves with data on success (no auto-submit)", async (assert: Assert) => {
	const submitSpy = sinon.spy();
	const mockModel = makeMockModel({
		callFunction: (_name, options) => {
			options.success?.({ result: 99 });
		},
		submitChanges: submitSpy as unknown as MockODataModel["submitChanges"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.callFunction("/GetPrice", {
		urlParameters: { ProductId: "1" },
	});

	assert.deepEqual(result, { result: 99 }, "callFunction resolves with result");
	assert.ok(submitSpy.notCalled, "submitChanges NOT called without auto-submit groupId");
});

QUnit.test("rejects with error on failure (no auto-submit)", async (assert: Assert) => {
	const submitSpy = sinon.spy();
	const mockModel = makeMockModel({
		callFunction: (_name, options) => {
			options.error?.(new Error("Function failed"));
		},
		submitChanges: submitSpy as unknown as MockODataModel["submitChanges"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);

	try {
		await promisifier.callFunction("/GetPrice");
		assert.ok(false, "Should have thrown");
	} catch (error) {
		assert.strictEqual((error as Error).message, "Function failed", "Error propagated");
	}

	assert.ok(submitSpy.notCalled, "submitChanges NOT called");
});

QUnit.test("does not call submitChanges for non-auto-submit groupId", async (assert: Assert) => {
	const submitSpy = sinon.spy();
	const mockModel = makeMockModel({
		callFunction: () => {
			/* no synchronous callback */
		},
		submitChanges: submitSpy as unknown as MockODataModel["submitChanges"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.callFunction("/GetPrice", { groupId: "someOtherGroup" });
	await flushGate();

	assert.ok(submitSpy.notCalled, "submitChanges NOT called for non-auto-submit groupId");
});

QUnit.test("auto-submit groupId triggers submitChanges with same group", async (assert: Assert) => {
	const submitSpy = sinon.spy();
	const mockModel = makeMockModel({
		callFunction: () => {
			/* no synchronous callback */
		},
		submitChanges: submitSpy as unknown as MockODataModel["submitChanges"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.callFunction("/GetPrice", {
		groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
	});
	await flushGate();

	assert.ok(submitSpy.calledOnce, "submitChanges called once");
	const options = submitSpy.firstCall.args[0] as SubmitOptions;
	assert.strictEqual(
		options.groupId,
		ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		"submitChanges called with auto-submit group",
	);
});

QUnit.test(
	"regression: submitChanges error rejects the promise (no hang)",
	async (assert: Assert) => {
		const mockModel = makeMockModel({
			callFunction: () => {
				/* never invokes callbacks */
			},
			submitChanges: (options) => {
				options.error?.(new Error("Batch submit failed"));
			},
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);

		try {
			await promisifier.callFunction("/GetPrice", {
				groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			});
			assert.ok(false, "Should have rejected");
		} catch (error) {
			assert.strictEqual(
				(error as Error).message,
				"Batch submit failed",
				"Promise rejects with submit error",
			);
		}
	},
);

QUnit.test(
	"auto-submit resolves when callFunction success fires before submit error",
	async (assert: Assert) => {
		// Defends against regressions where a later submit error could override
		// a prior successful resolution.
		const mockModel = makeMockModel({
			callFunction: (_name, options) => {
				options.success?.({ ok: true });
			},
			submitChanges: sinon.spy() as unknown as MockODataModel["submitChanges"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const result = await promisifier.callFunction("/GetPrice", {
			groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		});

		assert.deepEqual(result, { ok: true }, "Promise resolves with callFunction data");
	},
);

QUnit.test(
	"auto-submit stays resolved when submitChanges error fires AFTER callFunction success",
	async (assert: Assert) => {
		// Both callFunction.error and submitChanges.error reach the same
		// reject capability; native Promise idempotence guarantees the first
		// settle wins, so a late submit error after a successful callFunction
		// is a silent no-op. This test pins down the structural shape of
		// callFunction (don't accidentally drop the success handler, don't
		// reorder the callbacks): if the late submit error ever started
		// overriding a prior success, this would catch it.
		let capturedSubmitError: ((error: Error) => void) | undefined;
		const mockModel = makeMockModel({
			callFunction: (_name, options) => {
				options.success?.({ ok: true });
			},
			submitChanges: (options) => {
				capturedSubmitError = options.error;
			},
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const promise = promisifier.callFunction("/GetPrice", {
			groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		});
		await flushGate();

		// Fire the late submit error after the promise is already resolved.
		assert.ok(
			typeof capturedSubmitError === "function",
			"submitChanges error callback was registered",
		);
		capturedSubmitError?.(new Error("late batch failure"));

		const result = await promise;
		assert.deepEqual(result, { ok: true }, "Promise stays resolved with callFunction data");
	},
);

// ============================================================
// Module: ODataV2ModelPromisifier - forwarded ODataModel methods
// ============================================================
QUnit.module("ODataV2ModelPromisifier - forwarded methods");

QUnit.test("createKey is exposed as a delegate on the promisifier", (assert: Assert) => {
	const mockModel = makeMockModel({
		createKey: (collection, keyProperties) =>
			`${collection}(${Object.entries(keyProperties as Record<string, unknown>)
				.map(([k, v]) => `${k}='${String(v)}'`)
				.join(",")})`,
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);

	assert.strictEqual(
		typeof promisifier.createKey,
		"function",
		"createKey is bound on the promisifier after construction",
	);

	const key = promisifier.createKey("/Products", { ProductId: "P-123" });
	assert.strictEqual(
		key,
		"/Products(ProductId='P-123')",
		"createKey delegates to the underlying model and returns its result",
	);
});

// ============================================================
// Module: ODataV2ModelPromisifier - callFunctionWithContext()
// ============================================================
// Verifies the dual-Promise interleaving documented on
// `callFunctionWithContext`: the result is delivered via `contextCreated`
// (not via `success`), an early `error` settles the outer Promise before
// `contextCreated` ever fires, and a missing `contextCreated` (legacy or
// non-V2 model shape) rejects with a descriptive error.

interface ContextLike {
	getObject(): unknown;
}

interface FunctionOptionsWithContext extends FunctionOptions {
	method?: string;
}

interface CallFunctionHandle {
	abort(): void;
	contextCreated?: () => Promise<ContextLike>;
}

QUnit.module("ODataV2ModelPromisifier - callFunctionWithContext()");

QUnit.test(
	"resolves with { result, context } when contextCreated fulfills",
	async (assert: Assert) => {
		const fakeContext: ContextLike = {
			getObject: () => ({ Id: "P-1", Name: "Widget" }),
		};
		const callFunctionImpl = (
			_name: string,
			options: FunctionOptionsWithContext,
		): CallFunctionHandle => {
			// `success` fires but does NOT carry the result; the result is
			// delivered through the contextCreated promise.
			options.success?.(undefined);
			return {
				abort: () => {},
				contextCreated: () => Promise.resolve(fakeContext),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const { result, context } = await promisifier.callFunctionWithContext<{
			Id: string;
			Name: string;
		}>("/CreateProduct", { urlParameters: { Name: "Widget" } });

		assert.deepEqual(result, { Id: "P-1", Name: "Widget" }, "result is context.getObject()");
		assert.strictEqual(context, fakeContext, "context is the resolved binding context");
	},
);

QUnit.test(
	"rejects when callFunction error fires before contextCreated resolves",
	async (assert: Assert) => {
		// The promise must reject promptly via `error`; the (later)
		// contextCreated resolution is a no-op due to Promise idempotence.
		let resolveContext!: (value: ContextLike) => void;
		const deferredContext = new Promise<ContextLike>((resolve) => {
			resolveContext = resolve;
		});
		const callFunctionImpl = (
			_name: string,
			options: FunctionOptionsWithContext,
		): CallFunctionHandle => {
			options.error?.(new Error("Function call failed"));
			return {
				abort: () => {},
				contextCreated: () => deferredContext,
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);

		try {
			await promisifier.callFunctionWithContext("/CreateProduct");
			assert.ok(false, "Should have rejected");
		} catch (error) {
			assert.strictEqual(
				(error as Error).message,
				"Function call failed",
				"Outer promise rejects with the call error",
			);
		}

		// Late contextCreated resolution must not corrupt the already-rejected
		// promise. We don't re-await it; we just confirm it can settle without
		// throwing. (Promise idempotence guarantees first-settle wins.)
		resolveContext({ getObject: () => null });
		assert.ok(true, "Late contextCreated resolution after rejection is a silent no-op");
	},
);

QUnit.test(
	"rejects when contextCreated returns a context with no entity",
	async (assert: Assert) => {
		// V2 may resolve `contextCreated` against a context whose `getObject()`
		// returns undefined (function returned no entity, e.g. a void action
		// behind a context-shaped overload). Without the check the wrapper
		// silently resolves with `result: undefined`; consumers should call
		// `callFunction` for void-returning functions instead.
		const fakeContext: ContextLike = {
			getObject: () => undefined,
		};
		const callFunctionImpl = (
			_name: string,
			options: FunctionOptionsWithContext,
		): CallFunctionHandle => {
			options.success?.(undefined);
			return {
				abort: () => {},
				contextCreated: () => Promise.resolve(fakeContext),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);

		try {
			await promisifier.callFunctionWithContext("/VoidAction");
			assert.ok(false, "Should have rejected");
		} catch (error) {
			const message = (error as { message: string }).message;
			assert.ok(
				message.includes("/VoidAction"),
				`rejection includes the function name (got: "${message}")`,
			);
			assert.ok(
				message.includes("no entity"),
				`rejection explains the missing entity (got: "${message}")`,
			);
			assert.ok(
				message.includes("callFunction"),
				`rejection points at callFunction as the void-returning path (got: "${message}")`,
			);
		}
	},
);

QUnit.test("rejects when contextCreated rejects", async (assert: Assert) => {
	const callFunctionImpl = (
		_name: string,
		options: FunctionOptionsWithContext,
	): CallFunctionHandle => {
		options.success?.(undefined);
		return {
			abort: () => {},
			contextCreated: () => Promise.reject(new Error("Context creation failed")),
		};
	};
	const mockModel = makeMockModel({
		callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);

	try {
		await promisifier.callFunctionWithContext("/CreateProduct");
		assert.ok(false, "Should have rejected");
	} catch (error) {
		assert.strictEqual(
			(error as Error).message,
			"Context creation failed",
			"Outer promise rejects with the contextCreated rejection",
		);
	}
});

QUnit.test(
	"rejects with descriptive error when callFunction did not return contextCreated",
	async (assert: Assert) => {
		// Defends against models that look V2-shaped but were constructed
		// without the contextCreated extension (mocks, older runtimes,
		// non-V2 wrappers). The promisifier must surface a clear error
		// rather than waiting forever or throwing a TypeError.
		const callFunctionImpl = (
			_name: string,
			_options: FunctionOptionsWithContext,
		): CallFunctionHandle => {
			return {
				abort: () => {},
				// no contextCreated property
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);

		try {
			await promisifier.callFunctionWithContext("/CreateProduct");
			assert.ok(false, "Should have rejected");
		} catch (error) {
			assert.ok(
				(error as Error).message.includes("did not return a contextCreated Promise"),
				`rejection message names the missing contextCreated extension (got: "${(error as Error).message}")`,
			);
			assert.ok(
				(error as Error).message.includes("/CreateProduct"),
				"rejection message includes the function name for diagnosability",
			);
		}
	},
);

QUnit.test(
	"auto-submits the deferred group when groupId matches the OOOB constant",
	async (assert: Assert) => {
		const submitSpy = sinon.spy();
		const callFunctionImpl = (
			_name: string,
			_options: FunctionOptionsWithContext,
		): CallFunctionHandle => {
			// Never invokes callbacks; we only care about submitChanges side
			// effects here.
			return {
				abort: () => {},
				contextCreated: () => new Promise<ContextLike>(() => {}),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl as unknown as MockODataModel["callFunction"],
			submitChanges: submitSpy as unknown as MockODataModel["submitChanges"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		void promisifier.callFunctionWithContext("/CreateProduct", {
			groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		});
		await flushGate();

		assert.ok(submitSpy.calledOnce, "submitChanges called once for the OOOB group");
		const opts = submitSpy.firstCall.args[0] as SubmitOptions;
		assert.strictEqual(
			opts.groupId,
			ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			"submitChanges receives the OOOB groupId",
		);
	},
);

QUnit.test(
	"forwards method, urlParameters, headers, eTag, refreshAfterChange, changeSetId, groupId",
	async (assert: Assert) => {
		const callFunctionSpy = sinon.spy(
			(_name: string, _options: FunctionOptionsWithContext): CallFunctionHandle => ({
				abort: () => {},
				contextCreated: () => new Promise<ContextLike>(() => {}),
			}),
		);
		const mockModel = makeMockModel({
			callFunction: callFunctionSpy as unknown as MockODataModel["callFunction"],
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		void promisifier.callFunctionWithContext("/CreateProduct", {
			httpMethod: HTTPMethod.POST,
			urlParameters: { Name: "Widget" },
			headers: { "X-Custom": "1" },
			eTag: 'W/"1"',
			refreshAfterChange: false,
			changeSetId: "cs1",
			groupId: "gA",
		});
		await flushGate();

		assert.ok(callFunctionSpy.calledOnce, "callFunction invoked once");
		const args = callFunctionSpy.firstCall.args[1] as FunctionOptionsWithContext &
			Record<string, unknown>;
		assert.strictEqual(args.method, "POST", "httpMethod forwarded as method");
		assert.deepEqual(args.urlParameters, { Name: "Widget" }, "urlParameters forwarded");
		assert.deepEqual(args.headers, { "X-Custom": "1" }, "headers forwarded");
		assert.strictEqual(args.eTag, 'W/"1"', "eTag forwarded");
		assert.strictEqual(args.refreshAfterChange, false, "refreshAfterChange forwarded");
		assert.strictEqual(args.changeSetId, "cs1", "changeSetId forwarded");
		assert.strictEqual(args.groupId, "gA", "groupId forwarded");
	},
);

QUnit.test("createKey forwards arguments and preserves `this` binding", (assert: Assert) => {
	const createKeySpy = sinon.spy(function createKeyImpl(
		this: unknown,
		collection: string,
		keyProperties: object,
	) {
		assert.strictEqual(
			(this as { getDeferredGroups?: () => string[] }).getDeferredGroups?.()[0],
			"OUT_OF_ORDER_BATCHING",
			"`this` inside the delegate is bound to the wrapped model",
		);
		return `${collection}(${JSON.stringify(keyProperties)})`;
	});

	const mockModel = makeMockModel({
		getDeferredGroups: () => ["OUT_OF_ORDER_BATCHING"],
		createKey: createKeySpy as unknown as MockODataModel["createKey"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = promisifier.createKey("/Orders", { OrderId: "42" });

	assert.ok(createKeySpy.calledOnce, "createKey called exactly once");
	assert.strictEqual(createKeySpy.firstCall.args[0], "/Orders", "collection forwarded");
	assert.deepEqual(createKeySpy.firstCall.args[1], { OrderId: "42" }, "key properties forwarded");
	assert.strictEqual(result, '/Orders({"OrderId":"42"})', "return value propagates to caller");
});
