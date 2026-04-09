sap.ui.define(
	["ui5/misc/util/odata/ODataV2ModelPromisifier"],
	(
		ODataV2ModelPromisifier: typeof import("ui5/misc/util/odata/ODataV2ModelPromisifier").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		module("ODataV2ModelPromisifier", () => {
			test("should be loadable", (assert) => {
				assert.ok(ODataV2ModelPromisifier, "Module is loaded");
			});

			test("GROUP_ID constant is defined", (assert) => {
				assert.strictEqual(
					ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
					"OUT_OF_ORDER_BATCHING",
					"Group ID constant matches",
				);
			});

			test("read returns a promise that resolves on success", async (assert) => {
				const mockModel = {
					getDeferredGroups: () => [],
					setDeferredGroups: sinon.spy(),
					read: (_path: string, options: any) => {
						options.success({ results: [{ id: 1 }] });
					},
				} as any;

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				const result = await promisifier.read("/EntitySet");

				assert.deepEqual(result, { results: [{ id: 1 }] }, "Read resolves with data");
			});

			test("read returns a promise that rejects on error", async (assert) => {
				const mockModel = {
					getDeferredGroups: () => [],
					setDeferredGroups: sinon.spy(),
					read: (_path: string, options: any) => {
						options.error(new Error("Read failed"));
					},
				} as any;

				const promisifier = new ODataV2ModelPromisifier(mockModel);

				try {
					await promisifier.read("/EntitySet");
					assert.ok(false, "Should have thrown");
				} catch (error: any) {
					assert.strictEqual(error.message, "Read failed", "Error propagated");
				}
			});

			test("registers deferred group on construction", (assert) => {
				const setDeferredSpy = sinon.spy();
				const mockModel = {
					getDeferredGroups: () => ["existingGroup"],
					setDeferredGroups: setDeferredSpy,
				} as any;

				new ODataV2ModelPromisifier(mockModel);

				assert.ok(setDeferredSpy.calledOnce, "setDeferredGroups called");
				const groups = setDeferredSpy.firstCall.args[0];
				assert.ok(groups.includes("existingGroup"), "Preserves existing groups");
				assert.ok(groups.includes("OUT_OF_ORDER_BATCHING"), "Adds batching group");
			});

			test("does not duplicate deferred group if already present", (assert) => {
				const setDeferredSpy = sinon.spy();
				const mockModel = {
					getDeferredGroups: () => ["OUT_OF_ORDER_BATCHING"],
					setDeferredGroups: setDeferredSpy,
				} as any;

				new ODataV2ModelPromisifier(mockModel);

				assert.ok(
					setDeferredSpy.notCalled,
					"setDeferredGroups not called when group exists",
				);
			});

			test("getModel returns the wrapped model", (assert) => {
				const mockModel = {
					getDeferredGroups: () => [],
					setDeferredGroups: sinon.spy(),
				} as any;

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				assert.strictEqual(promisifier.getModel(), mockModel, "Returns wrapped model");
			});
		});
	},
);
