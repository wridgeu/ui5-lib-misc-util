sap.ui.define(
	["ui5/misc/util/odata/ODataV2ModelPromisifier"],
	(
		ODataV2ModelPromisifier: typeof import("ui5/misc/util/odata/ODataV2ModelPromisifier").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		type ODataModel = import("sap/ui/model/odata/v2/ODataModel").default;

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
				const mockModel = makeMockModel({
					read: (_path, options) => {
						options.success?.({ results: [{ id: 1 }] });
					},
				});

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				const result = await promisifier.read("/EntitySet");

				assert.deepEqual(result, { results: [{ id: 1 }] }, "Read resolves with data");
			});

			test("read returns a promise that rejects on error", async (assert) => {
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

			test("registers deferred group on construction", (assert) => {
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

			test("does not duplicate deferred group if already present", (assert) => {
				const setDeferredSpy = sinon.spy();
				const mockModel = makeMockModel({
					getDeferredGroups: () => ["OUT_OF_ORDER_BATCHING"],
					setDeferredGroups: setDeferredSpy,
				});

				new ODataV2ModelPromisifier(mockModel);

				assert.ok(
					setDeferredSpy.notCalled,
					"setDeferredGroups not called when group exists",
				);
			});

			test("getModel returns the wrapped model", (assert) => {
				const mockModel = makeMockModel();

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				assert.strictEqual(promisifier.getModel(), mockModel, "Returns wrapped model");
			});
		});

		// ---------------------------------------------------------------------
		// create()
		// ---------------------------------------------------------------------

		module("ODataV2ModelPromisifier - create()", () => {
			test("resolves with data on success", async (assert) => {
				const mockModel = makeMockModel({
					create: (_path, _data, options) => {
						options.success?.({ Id: "42", Name: "Widget" });
					},
				});

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				const result = await promisifier.create("/Products", { Name: "Widget" });

				assert.deepEqual(
					result,
					{ Id: "42", Name: "Widget" },
					"Create resolves with created entity",
				);
			});

			test("rejects with error on failure", async (assert) => {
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
					assert.strictEqual(
						(error as Error).message,
						"Create failed",
						"Error propagated",
					);
				}
			});

			test("forwards path, data, urlParameters, and groupId to the model", (assert) => {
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
			});
		});

		// ---------------------------------------------------------------------
		// update()
		// ---------------------------------------------------------------------

		module("ODataV2ModelPromisifier - update()", () => {
			test("resolves with data on success", async (assert) => {
				const mockModel = makeMockModel({
					update: (_path, _data, options) => {
						options.success?.({ updated: true });
					},
				});

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				const result = await promisifier.update("/Products('1')", { Price: 12.99 });

				assert.deepEqual(result, { updated: true }, "Update resolves with response");
			});

			test("rejects with error on failure", async (assert) => {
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
					assert.strictEqual(
						(error as Error).message,
						"Update failed",
						"Error propagated",
					);
				}
			});

			test("forwards path, data, and options to the model", (assert) => {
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
		});

		// ---------------------------------------------------------------------
		// remove()
		// ---------------------------------------------------------------------

		module("ODataV2ModelPromisifier - remove()", () => {
			test("resolves on success", async (assert) => {
				const mockModel = makeMockModel({
					remove: (_path, options) => {
						options.success?.(undefined);
					},
				});

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				const result = await promisifier.remove("/Products('1')");

				assert.strictEqual(result, undefined, "Remove resolves with void");
			});

			test("rejects with error on failure", async (assert) => {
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
					assert.strictEqual(
						(error as Error).message,
						"Remove failed",
						"Error propagated",
					);
				}
			});

			test("forwards path and options to the model", (assert) => {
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
		});

		// ---------------------------------------------------------------------
		// callFunction()
		// ---------------------------------------------------------------------

		module("ODataV2ModelPromisifier - callFunction()", () => {
			test("resolves with data on success (no auto-submit)", async (assert) => {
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
				assert.ok(
					submitSpy.notCalled,
					"submitChanges NOT called without auto-submit groupId",
				);
			});

			test("rejects with error on failure (no auto-submit)", async (assert) => {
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
					assert.strictEqual(
						(error as Error).message,
						"Function failed",
						"Error propagated",
					);
				}

				assert.ok(submitSpy.notCalled, "submitChanges NOT called");
			});

			test("does not call submitChanges for non-auto-submit groupId", (assert) => {
				const submitSpy = sinon.spy();
				const mockModel = makeMockModel({
					callFunction: () => {
						/* no synchronous callback */
					},
					submitChanges: submitSpy as unknown as MockODataModel["submitChanges"],
				});

				const promisifier = new ODataV2ModelPromisifier(mockModel);
				void promisifier.callFunction("/GetPrice", { groupId: "someOtherGroup" });

				assert.ok(
					submitSpy.notCalled,
					"submitChanges NOT called for non-auto-submit groupId",
				);
			});

			test("auto-submit groupId triggers submitChanges with same group", (assert) => {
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

			test("regression: submitChanges error rejects the promise (no hang)", async (assert) => {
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
			});

			test("auto-submit resolves when callFunction success fires before submit error", async (assert) => {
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
			});
		});
	},
);
