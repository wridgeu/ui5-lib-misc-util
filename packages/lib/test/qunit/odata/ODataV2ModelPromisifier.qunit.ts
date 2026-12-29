import type { StandardSchemaV1 } from "@standard-schema/spec";
import ODataV2ModelPromisifier, {
	HTTPMethod,
	SchemaValidationError,
} from "ui5/misc/util/odata/ODataV2ModelPromisifier";

import type ODataModel from "sap/ui/model/odata/v2/ODataModel";

// ---------------------------------------------------------------------------
// Typed mock shapes for the subset of ODataModel the promisifier calls.
// `makeMockModel` casts through `unknown` to ODataModel once, so test bodies
// stay typed without `any`.
// ---------------------------------------------------------------------------

interface ReadOptions {
	urlParameters?: Record<string, string>;
	filters?: unknown[];
	sorters?: unknown[];
	success?: (data: unknown, response?: unknown) => void;
	error?: (error: Error) => void;
}

interface WriteOptions {
	urlParameters?: Record<string, string>;
	groupId?: string;
	success?: (data: unknown, response?: unknown) => void;
	error?: (error: Error) => void;
}

interface FunctionOptions {
	method?: string;
	urlParameters?: Record<string, string>;
	groupId?: string;
	success?: (data: unknown, response?: unknown) => void;
	error?: (error: Error) => void;
}

interface SubmitOptions {
	groupId?: string;
	success?: (data: unknown, response?: unknown) => void;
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
	callFunction?(name: string, options: FunctionOptions): MockFunctionHandle | void;
	submitChanges?(options: SubmitOptions): { abort(): void } | void;
	createKey?(collection: string, keyProperties: object): string;
}

interface MockFunctionHandle {
	abort(): void;
	contextCreated?: () => Promise<unknown>;
}

const makeMockModel = (overrides: Partial<MockODataModel> = {}): ODataModel => {
	const base: MockODataModel = {
		getDeferredGroups: () => [],
		setDeferredGroups: sinon.spy(),
		metadataLoaded: () => Promise.resolve(),
		...overrides,
	};
	const { callFunction } = base;
	if (callFunction) {
		// V2 attaches contextCreated to every handle; default it to never settling.
		base.callFunction = (name, options) => {
			const handle = callFunction(name, options);
			return handle && { contextCreated: () => new Promise<never>(() => {}), ...handle };
		};
	}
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

QUnit.test("a model method that throws rejects the call", async (assert: Assert) => {
	const thrown = new Error("model destroyed");
	const promisifier = new ODataV2ModelPromisifier(
		makeMockModel({
			read: () => {
				throw thrown;
			},
		}),
	);

	const outcome = await Promise.race([
		promisifier.read("/EntitySet").then(
			() => "resolved",
			(error: unknown) => error,
		),
		new Promise((resolve) => setTimeout(() => resolve("pending"), 100)),
	]);

	assert.strictEqual(outcome, thrown, "rejects with what the model threw");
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

QUnit.test("does not add or remove a deferred group owned by the application", (assert: Assert) => {
	const setDeferredSpy = sinon.spy();
	const mockModel = makeMockModel({
		getDeferredGroups: () => ["OUT_OF_ORDER_BATCHING"],
		setDeferredGroups: setDeferredSpy,
	});

	const first = new ODataV2ModelPromisifier(mockModel);
	const second = new ODataV2ModelPromisifier(mockModel);
	assert.ok(setDeferredSpy.notCalled, "setDeferredGroups not called when group exists");
	first.destroy();
	second.destroy();
	assert.ok(setDeferredSpy.notCalled, "the last wrapper leaves the caller's group registered");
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
	assert.strictEqual(promisifier.isDestroyed(), false, "isDestroyed() is false initially");
	assert.deepEqual(
		groups,
		["existingGroup", "OUT_OF_ORDER_BATCHING"],
		"construction added the OOOB group",
	);

	promisifier.destroy();

	assert.strictEqual(promisifier.isDestroyed(), true, "isDestroyed() is true after destroy()");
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
			read: readSpy,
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

QUnit.test("calls made after destroy reject instead of hanging", async (assert: Assert) => {
	// Regression: _gatedExec registered the call and waited on the metadata gate,
	// whose continuation returns early once destroyed, so the Promise never settled.
	const readSpy = sinon.spy();
	const promisifier = new ODataV2ModelPromisifier(makeMockModel({ read: readSpy }));
	promisifier.destroy();

	const timeout = new Promise<string>((resolve) => setTimeout(() => resolve("pending"), 200));
	const outcome = await Promise.race([
		promisifier.read("/EntitySet").then(
			() => "resolved",
			(error: Error) => error.message,
		),
		timeout,
	]);

	assert.ok(outcome.includes("destroyed"), `rejects naming destruction (got: "${outcome}")`);
	assert.ok(readSpy.notCalled, "no V2 read issued");
});

QUnit.test(
	"destroy rejects pending read() promise with the destroy Error, not V2's abort error",
	async (assert: Assert) => {
		// V2's request handle `abort()` calls the request's `error` callback
		// synchronously with an "aborted" error. destroy() must reject with
		// its own Error first so that late abort error is a no-op.
		let onError: ((e: Error) => void) | undefined;
		const abortSpy = sinon.spy(() => onError?.(new Error("Request aborted")));
		const readImpl = (_path: string, options: ReadOptions): { abort: () => void } => {
			onError = options.error;
			return { abort: abortSpy };
		};
		const mockModel = makeMockModel({
			read: readImpl,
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
	let onError: ((e: Error) => void) | undefined;
	const abortSpy = sinon.spy(() => onError?.(new Error("Request aborted")));
	const createImpl = (
		_path: string,
		_data: object,
		options: WriteOptions,
	): { abort: () => void } => {
		onError = options.error;
		return { abort: abortSpy };
	};
	const mockModel = makeMockModel({
		create: createImpl,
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
	let onError: ((e: Error) => void) | undefined;
	const abortSpy = sinon.spy(() => onError?.(new Error("Request aborted")));
	const updateImpl = (
		_path: string,
		_data: object,
		options: WriteOptions,
	): { abort: () => void } => {
		onError = options.error;
		return { abort: abortSpy };
	};
	const mockModel = makeMockModel({
		update: updateImpl,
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
	let onError: ((e: Error) => void) | undefined;
	const abortSpy = sinon.spy(() => onError?.(new Error("Request aborted")));
	const removeImpl = (_path: string, options: WriteOptions): { abort: () => void } => {
		onError = options.error;
		return { abort: abortSpy };
	};
	const mockModel = makeMockModel({
		remove: removeImpl,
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
	let onError: ((e: Error) => void) | undefined;
	const abortSpy = sinon.spy(() => onError?.(new Error("Request aborted")));
	const callFunctionImpl = (_name: string, options: FunctionOptions): { abort: () => void } => {
		onError = options.error;
		return { abort: abortSpy };
	};
	const mockModel = makeMockModel({
		callFunction: callFunctionImpl,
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
		let onError: ((e: Error) => void) | undefined;
		const abortSpy = sinon.spy(() => onError?.(new Error("Request aborted")));
		const callFunctionImpl = (_name: string, options: FunctionOptions): CallFunctionHandle => {
			onError = options.error;
			return {
				abort: abortSpy,
				// never resolves
				contextCreated: () => new Promise<ContextLike>(() => {}),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl,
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
			read: () => ({ abort: () => {} }),
			update: () => ({ abort: () => {} }),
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

QUnit.test(
	"destroy completes when an abort throws (UI5 1.132+ during Retry-After)",
	async (assert: Assert) => {
		const retryAfter = new Error(
			"abort() during HTTP 503 'Retry-after' processing not supported",
		);
		const secondAbort = sinon.spy();
		let groups: string[] = [];
		const mockModel = makeMockModel({
			getDeferredGroups: () => groups,
			setDeferredGroups: (next) => {
				groups = next;
			},
			read: () => ({
				abort: () => {
					throw retryAfter;
				},
			}),
			update: () => ({ abort: secondAbort }),
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const pendingRead = promisifier.read("/A");
		const pendingUpdate = promisifier.update("/B", { x: 1 });
		await flushGate();
		assert.deepEqual(groups, [ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING]);

		promisifier.destroy();

		const outcomes = await Promise.allSettled([pendingRead, pendingUpdate]);
		assert.deepEqual(
			outcomes.map((o) => o.status),
			["rejected", "rejected"],
			"every pending call rejected",
		);
		assert.ok(secondAbort.calledOnce, "the other handle is still aborted");
		assert.deepEqual(groups, [], "the wrapper's out-of-order group is still removed");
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
			create: createSpy,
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
		update: updateSpy,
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
		remove: removeSpy,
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
			return { abort: () => {} };
		},
		submitChanges: submitSpy,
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
			return { abort: () => {} };
		},
		submitChanges: submitSpy,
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

QUnit.test(
	"rejects when V2 returns no request handle (function name without leading slash)",
	async (assert: Assert) => {
		// V2 logs fatal and returns undefined without calling success/error.
		// Awaiting a hanging Promise would stall the suite, so capture the
		// rejection and check it after a macrotask.
		const mockModel = makeMockModel({ callFunction: () => undefined });

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		let rejection: unknown;
		promisifier.callFunction("GetPrice").catch((error: unknown) => {
			rejection = error;
		});
		await new Promise((resolve) => setTimeout(resolve, 0));

		const message = (rejection as Error | undefined)?.message ?? "";
		assert.ok(message.includes("GetPrice"), `names the function (got: "${message}")`);
		assert.ok(message.includes('start with "/"'), `explains the cause (got: "${message}")`);
	},
);

QUnit.test(
	"rejects when V2 finds no function import for the name and HTTP method",
	async (assert: Assert) => {
		// V2 rejects contextCreated (with undefined) and sends no request, so
		// success/error never fire.
		const mockModel = makeMockModel({
			callFunction: () => ({ abort: () => {}, contextCreated: () => Promise.reject() }),
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		let rejection: unknown;
		promisifier.callFunction("/LockOrder").catch((error: unknown) => {
			rejection = error;
		});
		await new Promise((resolve) => setTimeout(resolve, 0));

		const message = (rejection as { message: string } | undefined)?.message ?? "";
		assert.ok(message.includes("/LockOrder"), `names the function (got: "${message}")`);
		assert.ok(message.includes("GET"), `names the HTTP method (got: "${message}")`);
	},
);

QUnit.test("does not call submitChanges for non-auto-submit groupId", async (assert: Assert) => {
	const submitSpy = sinon.spy();
	const mockModel = makeMockModel({
		callFunction: () => ({ abort: () => {} }),
		submitChanges: submitSpy,
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.callFunction("/GetPrice", { groupId: "someOtherGroup" });
	await flushGate();

	assert.ok(submitSpy.notCalled, "submitChanges NOT called for non-auto-submit groupId");
});

QUnit.test("auto-submit groupId triggers submitChanges with same group", async (assert: Assert) => {
	const submitSpy = sinon.spy();
	const mockModel = makeMockModel({
		callFunction: () => ({ abort: () => {} }),
		submitChanges: submitSpy,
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
			callFunction: () => ({ abort: () => {} }),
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
				return { abort: () => {} };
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
		createKey: createKeySpy,
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = promisifier.createKey("/Orders", { OrderId: "42" });

	assert.ok(createKeySpy.calledOnce, "createKey called exactly once");
	assert.strictEqual(createKeySpy.firstCall.args[0], "/Orders", "collection forwarded");
	assert.deepEqual(createKeySpy.firstCall.args[1], { OrderId: "42" }, "key properties forwarded");
	assert.strictEqual(result, '/Orders({"OrderId":"42"})', "return value propagates to caller");
});

// ============================================================
// Module: ODataV2ModelPromisifier - callFunctionWithContext()
// ============================================================
// Verifies the dual-Promise interleaving documented on
// `callFunctionWithContext`. Mocks follow V2 1.127 ordering: `contextCreated`
// resolves with the function-import parameter context before the request is
// sent, and `success` / `error` arrive later with the backend response. The
// result is delivered via `success`, an early `error` settles the outer
// Promise, and a missing `contextCreated` (legacy or non-V2 model shape)
// rejects with a descriptive error.

interface ContextLike {
	getObject(): unknown;
}

interface CallFunctionHandle {
	abort(): void;
	contextCreated?: () => Promise<ContextLike>;
}

QUnit.module("ODataV2ModelPromisifier - callFunctionWithContext()");

QUnit.test(
	"regression: resolves when callFunction invokes success synchronously without parse",
	async (assert: Assert) => {
		const fakeContext = { getObject: () => ({ id: "1" }) };
		const mockModel = makeMockModel({
			callFunction: (_name, options) => {
				options.success?.({ id: "1" });
				return {
					abort: () => {},
					contextCreated: () => Promise.resolve(fakeContext),
				} as CallFunctionHandle;
			},
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const out = await promisifier.callFunctionWithContext("/CreateItem");
		assert.deepEqual(out.result, { id: "1" }, "resolves result");
		assert.strictEqual(out.context as unknown, fakeContext, "resolves context");
	},
);

QUnit.test(
	"resolves with the success payload and the contextCreated context once the backend responds",
	async (assert: Assert) => {
		// V2 resolves contextCreated with the function-import parameter
		// context (parameters plus a `$result` placeholder) before sending.
		const paramContext: ContextLike = {
			getObject: () => ({ Name: "Widget", $result: { __ref: {} } }),
		};
		const callFunctionImpl = (_name: string, options: FunctionOptions): CallFunctionHandle => {
			setTimeout(() => options.success?.({ Id: "P-1", Name: "Widget" }), 0);
			return {
				abort: () => {},
				contextCreated: () => Promise.resolve(paramContext),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl,
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		const { result, context } = await promisifier.callFunctionWithContext("/CreateProduct", {
			urlParameters: { Name: "Widget" },
		});

		assert.deepEqual(result, { Id: "P-1", Name: "Widget" }, "result is the success payload");
		assert.strictEqual(context, paramContext, "context is the contextCreated context");
	},
);

QUnit.test(
	"rejects when the backend error arrives after contextCreated resolved",
	async (assert: Assert) => {
		const paramContext: ContextLike = {
			getObject: () => ({ Name: "Widget", $result: { __ref: {} } }),
		};
		const callFunctionImpl = (_name: string, options: FunctionOptions): CallFunctionHandle => {
			setTimeout(() => options.error?.(new Error("backend failed")), 0);
			return {
				abort: () => {},
				contextCreated: () => Promise.resolve(paramContext),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl,
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);

		try {
			await promisifier.callFunctionWithContext("/CreateProduct");
			assert.ok(false, "Should have rejected");
		} catch (error) {
			assert.strictEqual(
				(error as Error).message,
				"backend failed",
				"Outer promise rejects with the backend error",
			);
		}
	},
);

QUnit.test(
	"rejects when callFunction error fires before contextCreated resolves",
	async (assert: Assert) => {
		// The promise must reject promptly via `error` without waiting on
		// contextCreated.
		const callFunctionImpl = (_name: string, options: FunctionOptions): CallFunctionHandle => {
			options.error?.(new Error("Function call failed"));
			return {
				abort: () => {},
				contextCreated: () => new Promise<ContextLike>(() => {}),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl,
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
	},
);

QUnit.test("rejects when the backend returns no entity", async (assert: Assert) => {
	// A void function import answers 204, so V2 calls `success(undefined)`.
	// Without the check the wrapper silently resolves with
	// `result: undefined`; consumers should call `callFunction` for
	// void-returning functions instead.
	const paramContext: ContextLike = {
		getObject: () => ({ $result: { __ref: {} } }),
	};
	const callFunctionImpl = (_name: string, options: FunctionOptions): CallFunctionHandle => {
		setTimeout(() => options.success?.(undefined), 0);
		return {
			abort: () => {},
			contextCreated: () => Promise.resolve(paramContext),
		};
	};
	const mockModel = makeMockModel({
		callFunction: callFunctionImpl,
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
});

QUnit.test(
	"rejects with a descriptive error when contextCreated rejects (no function import for the HTTP method)",
	async (assert: Assert) => {
		// V2 rejects contextCreated with undefined and never calls success/error.
		const callFunctionImpl = (
			_name: string,
			_options: FunctionOptions,
		): CallFunctionHandle => ({
			abort: () => {},
			contextCreated: () => Promise.reject(),
		});
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl,
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);

		try {
			await promisifier.callFunctionWithContext("/CreateProduct", {
				httpMethod: HTTPMethod.POST,
			});
			assert.ok(false, "Should have rejected");
		} catch (error) {
			const message = (error as { message: string } | undefined)?.message ?? "";
			assert.ok(message.includes("/CreateProduct"), `names the function (got: "${message}")`);
			assert.ok(message.includes("POST"), `names the HTTP method (got: "${message}")`);
		}
	},
);

QUnit.test(
	"rejects when V2 returns no request handle (function name without leading slash)",
	async (assert: Assert) => {
		const mockModel = makeMockModel({ callFunction: () => undefined });

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		let rejection: unknown;
		promisifier.callFunctionWithContext("CreateProduct").catch((error: unknown) => {
			rejection = error;
		});
		await new Promise((resolve) => setTimeout(resolve, 0));

		const message = (rejection as Error | undefined)?.message ?? "";
		assert.ok(message.includes("CreateProduct"), `names the function (got: "${message}")`);
		assert.ok(message.includes('must start with "/"'), `names the cause (got: "${message}")`);
	},
);

QUnit.test(
	"auto-submits the deferred group when groupId matches the OOOB constant",
	async (assert: Assert) => {
		const submitSpy = sinon.spy();
		const callFunctionImpl = (_name: string, _options: FunctionOptions): CallFunctionHandle => {
			// Never invokes callbacks; we only care about submitChanges side
			// effects here.
			return {
				abort: () => {},
				contextCreated: () => new Promise<ContextLike>(() => {}),
			};
		};
		const mockModel = makeMockModel({
			callFunction: callFunctionImpl,
			submitChanges: submitSpy,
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
			(_name: string, _options: FunctionOptions): CallFunctionHandle => ({
				abort: () => {},
				contextCreated: () => new Promise<ContextLike>(() => {}),
			}),
		);
		const mockModel = makeMockModel({
			callFunction: callFunctionSpy,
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
		const args = callFunctionSpy.firstCall.args[1] as FunctionOptions & Record<string, unknown>;
		assert.strictEqual(args.method, "POST", "httpMethod forwarded as method");
		assert.deepEqual(args.urlParameters, { Name: "Widget" }, "urlParameters forwarded");
		assert.deepEqual(args.headers, { "X-Custom": "1" }, "headers forwarded");
		assert.strictEqual(args.eTag, 'W/"1"', "eTag forwarded");
		assert.strictEqual(args.refreshAfterChange, false, "refreshAfterChange forwarded");
		assert.strictEqual(args.changeSetId, "cs1", "changeSetId forwarded");
		assert.strictEqual(args.groupId, "gA", "groupId forwarded");
	},
);

// ============================================================
// Module: parse option (#122)
// ============================================================

interface Product {
	id: string;
}

const isProduct = (value: unknown): value is Product =>
	typeof value === "object" && value !== null && typeof (value as Product).id === "string";

/**
 * Standard Schema test double. On success it returns `{ id, checked: true }`
 * rather than the input, so a test can tell the validated `value` apart from
 * the raw response.
 */
const productSchema = (
	mode: "sync" | "async" = "sync",
): StandardSchemaV1<Product & { checked: true }> => ({
	"~standard": {
		version: 1,
		vendor: "test",
		validate: (value) => {
			const result: StandardSchemaV1.Result<Product & { checked: true }> = isProduct(value)
				? { value: { id: value.id, checked: true } }
				: { issues: [{ message: "id must be a string", path: ["id"] }] };
			return mode === "async" ? Promise.resolve(result) : result;
		},
	},
});

const readResolving = (data: unknown): ODataModel =>
	makeMockModel({
		read: (_path, options) => {
			options.success?.(data);
		},
	});

QUnit.module("ODataV2ModelPromisifier - parse option");

QUnit.test("read resolves with the parser function's return value", async (assert: Assert) => {
	const promisifier = new ODataV2ModelPromisifier(readResolving({ id: "P-1" }));
	const parse = sinon.spy((data: unknown) => ({ wrapped: data }));

	const result = await promisifier.read("/Products('P-1')", { parse });

	assert.deepEqual(parse.firstCall.args, [{ id: "P-1" }], "parser receives the raw response");
	assert.deepEqual(result, { wrapped: { id: "P-1" } }, "resolves with the parser output");

	// @ts-expect-error - a bare type argument is the unchecked generic #122 removed
	await promisifier.read<Product>("/Products('P-1')");
});

QUnit.test("read resolves with a Standard Schema's validated value", async (assert: Assert) => {
	const promisifier = new ODataV2ModelPromisifier(readResolving({ id: "P-1" }));

	const result = await promisifier.read("/Products('P-1')", { parse: productSchema() });

	assert.deepEqual(result, { id: "P-1", checked: true }, "resolves with the schema output");
});

QUnit.test("a schema without `types` is typed from its validate result", async (assert: Assert) => {
	const promisifier = new ODataV2ModelPromisifier(readResolving({ id: "P-1" }));

	const result = await promisifier.read("/Products('P-1')", {
		parse: {
			"~standard": { version: 1, vendor: "test", validate: () => ({ value: { id: "P-1" } }) },
		},
	});
	const id: string = result.id; // compile-time check: `unknown` here would not typecheck

	assert.strictEqual(id, "P-1", "resolves with the schema output");
});

QUnit.test("read awaits an asynchronous Standard Schema", async (assert: Assert) => {
	const promisifier = new ODataV2ModelPromisifier(readResolving({ id: "P-1" }));

	const result = await promisifier.read("/Products('P-1')", { parse: productSchema("async") });

	assert.deepEqual(result, { id: "P-1", checked: true }, "resolves with the async schema output");
});

QUnit.test(
	"read rejects with SchemaValidationError when a Standard Schema reports issues",
	async (assert: Assert) => {
		const promisifier = new ODataV2ModelPromisifier(readResolving({ id: 42 }));

		try {
			await promisifier.read("/Products('P-1')", { parse: productSchema() });
			assert.ok(false, "Should have rejected");
		} catch (error) {
			assert.ok(error instanceof SchemaValidationError, "rejects with SchemaValidationError");
			const validationError = error as SchemaValidationError;
			assert.deepEqual(
				validationError.issues,
				[{ message: "id must be a string", path: ["id"] }],
				"carries the schema's issues",
			);
			assert.ok(
				validationError.message.includes("read /Products('P-1')") &&
					validationError.message.includes("id must be a string"),
				`message names the call and the issue (got: "${validationError.message}")`,
			);
		}
	},
);

QUnit.test("read rejects with the error a parser function throws", async (assert: Assert) => {
	const promisifier = new ODataV2ModelPromisifier(readResolving({ id: 42 }));
	const thrown = new TypeError("not a product");

	try {
		await promisifier.read("/Products('P-1')", {
			parse: (): Product => {
				throw thrown;
			},
		});
		assert.ok(false, "Should have rejected");
	} catch (error) {
		assert.strictEqual(error, thrown, "rejects with the parser's own error");
	}
});

QUnit.test(
	"destroy rejects a call whose async schema is still validating",
	async (assert: Assert) => {
		const promisifier = new ODataV2ModelPromisifier(readResolving({ id: "P-1" }));
		let finishValidation: (() => void) | undefined;
		const pendingSchema: StandardSchemaV1<Product> = {
			"~standard": {
				version: 1,
				vendor: "test",
				validate: (value) =>
					new Promise((resolve) => {
						finishValidation = () => resolve({ value: value as Product });
					}),
			},
		};

		const pending = promisifier.read("/Products('P-1')", { parse: pendingSchema });
		await flushGate();
		promisifier.destroy();
		finishValidation?.();

		try {
			await pending;
			assert.ok(false, "Should have rejected");
		} catch (error) {
			assert.ok(
				(error as Error).message.includes("destroyed"),
				`rejection names the destroy (got: "${(error as Error).message}")`,
			);
		}
	},
);

QUnit.test("create, update and callFunction apply the parser", async (assert: Assert) => {
	// Returns a request handle so callFunction does not take its no-handle path.
	const respond = (_target: unknown, ...rest: unknown[]): { abort(): void } => {
		const options = rest.at(-1) as { success?: (data: unknown) => void };
		options.success?.({ id: "P-1" });
		return { abort: () => {} };
	};
	const promisifier = new ODataV2ModelPromisifier(
		makeMockModel({ create: respond, update: respond, callFunction: respond }),
	);
	const parse = productSchema();

	assert.deepEqual(
		await promisifier.create("/Products", {}, { parse }),
		{ id: "P-1", checked: true },
		"create resolves with the schema output",
	);
	assert.deepEqual(
		await promisifier.update("/Products('P-1')", {}, { parse }),
		{ id: "P-1", checked: true },
		"update resolves with the schema output",
	);
	assert.deepEqual(
		await promisifier.callFunction("/GetProduct", { parse }),
		{ id: "P-1", checked: true },
		"callFunction resolves with the schema output",
	);
});

QUnit.test(
	"callFunctionWithContext applies the parser to the result and keeps the context",
	async (assert: Assert) => {
		const paramContext: ContextLike = { getObject: () => ({}) };
		const promisifier = new ODataV2ModelPromisifier(
			makeMockModel({
				callFunction: (_name: string, options: FunctionOptions): CallFunctionHandle => {
					setTimeout(() => options.success?.({ id: "P-1" }), 0);
					return { abort: () => {}, contextCreated: () => Promise.resolve(paramContext) };
				},
			}),
		);

		const { result, context } = await promisifier.callFunctionWithContext("/CreateProduct", {
			parse: productSchema(),
		});

		assert.deepEqual(result, { id: "P-1", checked: true }, "result is the schema output");
		assert.strictEqual(context, paramContext, "context is the contextCreated context");
	},
);

QUnit.test(
	"plain V2 error envelopes reject as Error instances preserving V2 metadata fields",
	async (assert: Assert) => {
		const mockModel = makeMockModel({
			read: (_path, options) => {
				options.error?.({
					message: "HTTP request failed",
					statusCode: "412",
					statusText: "Precondition Failed",
					responseText: '{"error":{"message":{"value":"ETag mismatch"}}}',
				} as unknown as Error);
			},
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		try {
			await promisifier.read("/Products");
			assert.ok(false, "Expected read to reject");
		} catch (err) {
			assert.ok(err instanceof Error, "rejection is an Error instance");
			const v2Err = err as Error & { statusCode?: string; responseText?: string };
			assert.strictEqual(v2Err.message, "HTTP request failed", "message preserved");
			assert.strictEqual(v2Err.statusCode, "412", "statusCode preserved");
			assert.ok(v2Err.responseText?.includes("ETag mismatch"), "responseText preserved");
		}
	},
);

// ============================================================
// Shared-model deferred group ref-counting
// ============================================================
QUnit.module("ODataV2ModelPromisifier - shared model ref-counting");

QUnit.test(
	"destroy keeps OUT_OF_ORDER_BATCHING until the last sibling sharing the model is destroyed",
	(assert: Assert) => {
		let groups: string[] = ["existingGroup"];
		const mockModel = makeMockModel({
			getDeferredGroups: () => groups,
			setDeferredGroups: (next: string[]) => {
				groups = next;
			},
		});

		const first = new ODataV2ModelPromisifier(mockModel);
		const second = new ODataV2ModelPromisifier(mockModel);

		assert.deepEqual(
			groups,
			["existingGroup", ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING],
			"group registered once for both instances",
		);

		first.destroy();
		assert.deepEqual(
			groups,
			["existingGroup", ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING],
			"destroying first instance preserves group for live sibling",
		);

		// Calling destroy() twice on the first instance must not underflow the ref-count.
		first.destroy();
		assert.deepEqual(
			groups,
			["existingGroup", ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING],
			"repeated destroy on already-destroyed instance is a no-op",
		);

		second.destroy();
		assert.deepEqual(
			groups,
			["existingGroup"],
			"destroying the last sibling removes the group",
		);

		// Re-creating after full teardown re-registers cleanly.
		const third = new ODataV2ModelPromisifier(mockModel);
		assert.deepEqual(
			groups,
			["existingGroup", ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING],
			"re-creating after full teardown re-registers the group",
		);
		third.destroy();
		assert.deepEqual(groups, ["existingGroup"], "final destroy removes the group again");
	},
);

QUnit.test(
	"constructor throw during setDeferredGroups does not leak the model ref-count",
	(assert: Assert) => {
		let groups = ["existingGroup"];
		let shouldThrow = true;
		const mockModel = makeMockModel({
			getDeferredGroups: () => groups,
			setDeferredGroups: (next: string[]) => {
				if (shouldThrow) {
					throw new Error("setDeferredGroups failed");
				}
				groups = next;
			},
		});

		assert.throws(
			() => new ODataV2ModelPromisifier(mockModel),
			/setDeferredGroups failed/,
			"constructor propagates setDeferredGroups error",
		);

		shouldThrow = false;
		const valid = new ODataV2ModelPromisifier(mockModel);
		assert.deepEqual(
			groups,
			["existingGroup", ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING],
			"valid instance registers the group",
		);

		valid.destroy();
		assert.deepEqual(
			groups,
			["existingGroup"],
			"destroying the only valid instance removes the group (no leaked +1 ref-count)",
		);
	},
);

// ============================================================
// submitChanges
// ============================================================
QUnit.module("ODataV2ModelPromisifier - submitChanges");

QUnit.test(
	"submitChanges forwards groupId string and resolves batch data",
	async (assert: Assert) => {
		let receivedGroupId: string | undefined;
		const batchPayload = { __batchResponses: [{ __changeResponses: [{ statusCode: "204" }] }] };
		const promisifier = new ODataV2ModelPromisifier(
			makeMockModel({
				submitChanges: (options) => {
					receivedGroupId = options.groupId;
					options.success?.(batchPayload, {
						statusCode: 202,
						headers: { "sap-message": "{}" },
					});
				},
			}),
		);

		const result = await promisifier.submitChanges("repackGroup");
		assert.strictEqual(receivedGroupId, "repackGroup", "groupId forwarded");
		assert.deepEqual(result, batchPayload, "resolves with batch response data");
	},
);

QUnit.test(
	"submitChanges without arguments submits all pending groups and supports parse + includeResponse",
	async (assert: Assert) => {
		const seenGroups: Array<string | undefined> = [];
		const mockResponse = { statusCode: 202, headers: { "x-trace": "abc" } };
		const promisifier = new ODataV2ModelPromisifier(
			makeMockModel({
				submitChanges: (options) => {
					seenGroups.push(options.groupId);
					options.success?.({ id: "P-1" }, mockResponse);
				},
			}),
		);

		const plain = await promisifier.submitChanges();
		assert.deepEqual(plain, { id: "P-1" }, "omitting arguments resolves raw payload");

		const wrapped = await promisifier.submitChanges({
			groupId: "batchA",
			parse: productSchema(),
			includeResponse: true,
		});
		assert.deepEqual(wrapped.data, { id: "P-1", checked: true }, "parsed payload returned");
		assert.strictEqual(wrapped.response, mockResponse, "raw response metadata preserved");
		assert.deepEqual(seenGroups, [undefined, "batchA"], "groupId values forwarded");
	},
);

QUnit.test(
	"submitChanges rejects on error and aborts in-flight handle on destroy",
	async (assert: Assert) => {
		const abortSpy = sinon.spy();
		const promisifier = new ODataV2ModelPromisifier(
			makeMockModel({
				submitChanges: (options) => {
					if (options.groupId === "fail") {
						options.error?.({
							message: "Batch failed",
							statusCode: 500,
						} as unknown as Error);
						return;
					}
					return { abort: abortSpy };
				},
			}),
		);

		try {
			await promisifier.submitChanges("fail");
			assert.ok(false, "Expected submitChanges to reject");
		} catch (err) {
			assert.ok(err instanceof Error, "rejects with Error instance");
			assert.strictEqual((err as Error).message, "Batch failed", "error message preserved");
		}

		const pending = promisifier.submitChanges("hang");
		await flushGate();
		promisifier.destroy();

		try {
			await pending;
			assert.ok(false, "Expected pending submitChanges to reject on destroy");
		} catch (err) {
			assert.ok((err as Error).message.includes("destroyed"), "rejection mentions destroy");
			assert.ok(abortSpy.calledOnce, "in-flight submitChanges handle aborted");
		}
	},
);

// ============================================================
// includeResponse metadata preservation
// ============================================================
QUnit.module("ODataV2ModelPromisifier - includeResponse");

QUnit.test(
	"includeResponse exposes V2 response headers across read, create, update, remove, callFunction, and callFunctionWithContext",
	async (assert: Assert) => {
		const mockResponse = {
			statusCode: 200,
			statusText: "OK",
			headers: { etag: 'W/"1"', "sap-message": '{"message":"Saved"}' },
		};
		const paramContext: ContextLike = { getObject: () => ({}) };
		const respond = (_target: unknown, ...rest: unknown[]): { abort(): void } => {
			const options = rest.at(-1) as {
				success?: (data: unknown, response?: unknown) => void;
			};
			options.success?.({ id: "P-1" }, mockResponse);
			return { abort: () => {} };
		};
		const promisifier = new ODataV2ModelPromisifier(
			makeMockModel({
				read: respond,
				create: respond,
				update: respond,
				remove: (_path, options) => {
					options.success?.(undefined, mockResponse);
				},
				callFunction: (_name: string, options: FunctionOptions): CallFunctionHandle => {
					setTimeout(() => options.success?.({ id: "P-1" }, mockResponse), 0);
					return { abort: () => {}, contextCreated: () => Promise.resolve(paramContext) };
				},
			}),
		);

		const readRes = await promisifier.read("/Products('P-1')", {
			parse: productSchema(),
			includeResponse: true,
		});
		assert.deepEqual(readRes.data, { id: "P-1", checked: true }, "read parsed data");
		assert.strictEqual(readRes.response?.headers?.etag, 'W/"1"', "read ETag header preserved");

		const createRes = await promisifier.create("/Products", {}, { includeResponse: true });
		assert.deepEqual(createRes.data, { id: "P-1" }, "create raw data");
		assert.strictEqual(createRes.response, mockResponse, "create response preserved");

		const updateRes = await promisifier.update(
			"/Products('P-1')",
			{},
			{ parse: productSchema(), includeResponse: true },
		);
		assert.deepEqual(updateRes.data, { id: "P-1", checked: true }, "update parsed data");
		assert.strictEqual(updateRes.response, mockResponse, "update response preserved");

		const removeRes = await promisifier.remove("/Products('P-1')", { includeResponse: true });
		assert.strictEqual(removeRes.data, undefined, "remove data is undefined");
		assert.strictEqual(removeRes.response, mockResponse, "remove response preserved");

		const fnRes = await promisifier.callFunction("/DoWork", {
			parse: productSchema(),
			includeResponse: true,
		});
		assert.deepEqual(fnRes.data, { id: "P-1", checked: true }, "callFunction parsed data");
		assert.strictEqual(fnRes.response, mockResponse, "callFunction response preserved");

		const fnCtxRes = await promisifier.callFunctionWithContext("/CreateProduct", {
			parse: productSchema(),
			includeResponse: true,
		});
		assert.deepEqual(
			fnCtxRes.result,
			{ id: "P-1", checked: true },
			"callFunctionWithContext result",
		);
		assert.strictEqual(fnCtxRes.context, paramContext, "callFunctionWithContext context");
		assert.strictEqual(fnCtxRes.response, mockResponse, "callFunctionWithContext response");
	},
);

QUnit.test(
	"re-ensures OUT_OF_ORDER_BATCHING in deferredGroups before callFunction and callFunctionWithContext if overwritten",
	async (assert: Assert) => {
		let groups: string[] = [];
		const groupsAtCall: string[][] = [];
		const paramContext: ContextLike = { getObject: () => ({}) };
		const mockModel = makeMockModel({
			getDeferredGroups: () => groups,
			setDeferredGroups: (next: string[]) => {
				groups = next;
			},
			callFunction: (_name: string, options: FunctionOptions): CallFunctionHandle => {
				groupsAtCall.push([...groups]);
				setTimeout(() => options.success?.({ ok: true }), 0);
				return { abort: () => {}, contextCreated: () => Promise.resolve(paramContext) };
			},
			submitChanges: () => {},
		});

		const promisifier = new ODataV2ModelPromisifier(mockModel);
		try {
			// Simulate consumer overwriting deferredGroups after construction.
			groups = ["consumerGroup"];
			await promisifier.callFunction("/DoWork", {
				groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			});
			assert.deepEqual(
				groupsAtCall[0],
				["consumerGroup", ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING],
				"callFunction re-adds OUT_OF_ORDER_BATCHING before queuing",
			);

			groups = ["consumerGroup2"];
			await promisifier.callFunctionWithContext("/CreateOrder", {
				groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
			});
			assert.deepEqual(
				groupsAtCall[1],
				["consumerGroup2", ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING],
				"callFunctionWithContext re-adds OUT_OF_ORDER_BATCHING before queuing",
			);
		} finally {
			promisifier.destroy();
		}
	},
);

QUnit.test(
	"overloads accept includeResponse: false, optional parse, and async function parsers",
	async (assert: Assert) => {
		const mockResponse = { statusCode: 200, headers: { etag: 'W/"2"' } };
		const promisifier = new ODataV2ModelPromisifier(
			makeMockModel({
				read: (_path, options) => {
					options.success?.({ id: "P-1" }, mockResponse);
				},
			}),
		);
		try {
			const plain = await promisifier.read("/Products('P-1')", { includeResponse: false });
			assert.deepEqual(plain, { id: "P-1" }, "includeResponse: false resolves raw payload");

			const dynamicOpts: { parse?: (data: unknown) => { id: string } } = {};
			const dynamicRes = await promisifier.read("/Products('P-1')", {
				parse: dynamicOpts.parse,
			});
			assert.deepEqual(dynamicRes, { id: "P-1" }, "optional parse compiles and resolves");

			const asyncWrapped = await promisifier.read("/Products('P-1')", {
				includeResponse: true,
				parse: async (data: unknown) =>
					Promise.resolve({ id: (data as { id: string }).id }),
			});
			const id: string = asyncWrapped.data.id;
			assert.strictEqual(
				id,
				"P-1",
				"async function parser unwraps Promise in V2ResponseResult",
			);
			assert.strictEqual(asyncWrapped.response, mockResponse, "response metadata preserved");
		} finally {
			promisifier.destroy();
		}
	},
);
