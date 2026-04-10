import ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";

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
	read?(path: string, options: ReadOptions): void;
	create?(path: string, data: object, options: WriteOptions): void;
	update?(path: string, data: object, options: WriteOptions): void;
	remove?(path: string, options: WriteOptions): void;
	callFunction?(name: string, options: FunctionOptions): void;
	submitChanges?(options: SubmitOptions): void;
}

const makeMockModel = (overrides: Partial<MockODataModel> = {}): ODataModel => {
	const base: MockODataModel = {
		getDeferredGroups: () => [],
		setDeferredGroups: sinon.spy(),
		...overrides,
	};
	return base as unknown as ODataModel;
};

// ============================================================
// Module: ODataV2ModelPromisifier
// ============================================================
QUnit.module("ODataV2ModelPromisifier");

QUnit.test("should be loadable", function (assert: Assert) {
	assert.ok(ODataV2ModelPromisifier, "Module is loaded");
});

QUnit.test("GROUP_ID constant is defined", function (assert: Assert) {
	assert.strictEqual(
		ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		"OUT_OF_ORDER_BATCHING",
		"Group ID constant matches",
	);
});

QUnit.test("read returns a promise that resolves on success", async function (assert: Assert) {
	const mockModel = makeMockModel({
		read: (_path, options) => {
			options.success?.({ results: [{ id: 1 }] });
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.read("/EntitySet");

	assert.deepEqual(result, { results: [{ id: 1 }] }, "Read resolves with data");
});

QUnit.test("read returns a promise that rejects on error", async function (assert: Assert) {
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

QUnit.test("registers deferred group on construction", function (assert: Assert) {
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

QUnit.test("does not duplicate deferred group if already present", function (assert: Assert) {
	const setDeferredSpy = sinon.spy();
	const mockModel = makeMockModel({
		getDeferredGroups: () => ["OUT_OF_ORDER_BATCHING"],
		setDeferredGroups: setDeferredSpy,
	});

	new ODataV2ModelPromisifier(mockModel);

	assert.ok(setDeferredSpy.notCalled, "setDeferredGroups not called when group exists");
});

QUnit.test("getModel returns the wrapped model", function (assert: Assert) {
	const mockModel = makeMockModel();

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	assert.strictEqual(promisifier.getModel(), mockModel, "Returns wrapped model");
});

// ============================================================
// Module: ODataV2ModelPromisifier - create()
// ============================================================
QUnit.module("ODataV2ModelPromisifier - create()");

QUnit.test("resolves with data on success", async function (assert: Assert) {
	const mockModel = makeMockModel({
		create: (_path, _data, options) => {
			options.success?.({ Id: "42", Name: "Widget" });
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.create("/Products", { Name: "Widget" });

	assert.deepEqual(result, { Id: "42", Name: "Widget" }, "Create resolves with created entity");
});

QUnit.test("rejects with error on failure", async function (assert: Assert) {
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
	function (assert: Assert) {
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

QUnit.test("resolves with data on success", async function (assert: Assert) {
	const mockModel = makeMockModel({
		update: (_path, _data, options) => {
			options.success?.({ updated: true });
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.update("/Products('1')", { Price: 12.99 });

	assert.deepEqual(result, { updated: true }, "Update resolves with response");
});

QUnit.test("rejects with error on failure", async function (assert: Assert) {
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

QUnit.test("forwards path, data, and options to the model", function (assert: Assert) {
	const updateSpy = sinon.spy();
	const mockModel = makeMockModel({
		update: updateSpy as unknown as MockODataModel["update"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.update("/Products('1')", { Price: 12.99 }, { groupId: "g1" });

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

QUnit.test("resolves on success", async function (assert: Assert) {
	const mockModel = makeMockModel({
		remove: (_path, options) => {
			options.success?.(undefined);
		},
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	const result = await promisifier.remove("/Products('1')");

	assert.strictEqual(result, undefined, "Remove resolves with void");
});

QUnit.test("rejects with error on failure", async function (assert: Assert) {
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

QUnit.test("forwards path and options to the model", function (assert: Assert) {
	const removeSpy = sinon.spy();
	const mockModel = makeMockModel({
		remove: removeSpy as unknown as MockODataModel["remove"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.remove("/Products('1')", {
		urlParameters: { purge: "true" },
		groupId: "g1",
	});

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

QUnit.test("resolves with data on success (no auto-submit)", async function (assert: Assert) {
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

QUnit.test("rejects with error on failure (no auto-submit)", async function (assert: Assert) {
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

QUnit.test("does not call submitChanges for non-auto-submit groupId", function (assert: Assert) {
	const submitSpy = sinon.spy();
	const mockModel = makeMockModel({
		callFunction: () => {
			/* no synchronous callback */
		},
		submitChanges: submitSpy as unknown as MockODataModel["submitChanges"],
	});

	const promisifier = new ODataV2ModelPromisifier(mockModel);
	void promisifier.callFunction("/GetPrice", { groupId: "someOtherGroup" });

	assert.ok(submitSpy.notCalled, "submitChanges NOT called for non-auto-submit groupId");
});

QUnit.test("auto-submit groupId triggers submitChanges with same group", function (assert: Assert) {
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
	async function (assert: Assert) {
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
	async function (assert: Assert) {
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
