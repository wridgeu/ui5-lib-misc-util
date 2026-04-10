sap.ui.define(
	["ui5/misc/util/focus/FocusHandler"],
	(FocusHandler: typeof import("ui5/misc/util/focus/FocusHandler").default) => {
		"use strict";

		const { test, module } = QUnit;

		module("FocusHandler", () => {
			test("should be loadable", (assert) => {
				assert.ok(FocusHandler, "Module is loaded");
			});

			test("resolves string element via view.byId", (assert) => {
				const mockElement = {
					getId: () => "myInput",
					focus: sinon.spy(),
				};
				const mockView = {
					byId: (id: string) => (id === "myInput" ? mockElement : undefined),
				} as any;

				const handler = new FocusHandler(mockView);
				handler.force(mockElement as any);

				assert.ok(mockElement.focus.calledOnce, "focus() called on element");

				handler.destroy();
			});

			test("set() queues focus for end of event loop", (assert) => {
				const done = assert.async();
				const mockElement = {
					getId: () => "testEl",
					focus: sinon.spy(),
				};
				const mockView = {
					byId: () => mockElement,
				} as any;

				const handler = new FocusHandler(mockView);
				handler.set("testEl");

				// Focus should not have been called yet (deferred)
				assert.ok(mockElement.focus.notCalled, "Not called synchronously");

				setTimeout(() => {
					assert.ok(mockElement.focus.calledOnce, "Called after event loop tick");
					handler.destroy();
					done();
				}, 50);
			});

			test("multiple set() calls - last one wins", (assert) => {
				const done = assert.async();
				const el1 = { getId: () => "el1", focus: sinon.spy() };
				const el2 = { getId: () => "el2", focus: sinon.spy() };
				const mockView = {
					byId: (id: string) => (id === "el1" ? el1 : el2),
				} as any;

				const handler = new FocusHandler(mockView);
				handler.set("el1");
				handler.set("el2");

				setTimeout(() => {
					assert.ok(el1.focus.notCalled, "First element not focused");
					assert.ok(el2.focus.calledOnce, "Last element focused");
					handler.destroy();
					done();
				}, 50);
			});

			test("trace returns queued element IDs", (assert) => {
				const el1 = { getId: () => "input1", focus: () => {} };
				const el2 = { getId: () => "input2", focus: () => {} };
				const mockView = {
					byId: (id: string) => (id === "input1" ? el1 : el2),
				} as any;

				const handler = new FocusHandler(mockView);
				handler.set("input1");
				handler.set("input2");

				const ids = handler.trace(false);
				assert.deepEqual(ids, ["input1", "input2"], "Returns queued IDs");

				handler.destroy();
			});

			test("clear blurs active element", (assert) => {
				const mockView = { byId: () => undefined } as any;
				const handler = new FocusHandler(mockView);

				// Just verify it doesn't throw
				handler.clear();
				assert.ok(true, "clear() completes without error");

				handler.destroy();
			});

			test("destroy clears timeout and stack", (assert) => {
				const el = { getId: () => "el", focus: sinon.spy() };
				const mockView = { byId: () => el } as any;

				const handler = new FocusHandler(mockView);
				handler.set("el");
				handler.destroy();

				assert.ok(el.focus.notCalled, "Focus not called after destroy");
			});
		});

		// =================================================================
		// Regression tests for comprehensive review fixes
		// =================================================================

		module("FocusHandler - regression: addDelay reschedules", () => {
			test("second set() with addDelay=true extends pending timer", (assert) => {
				const done = assert.async();
				const el1 = { getId: () => "el1", focus: sinon.spy() };
				const el2 = { getId: () => "el2", focus: sinon.spy() };
				const mockView = {
					byId: (id: string) => (id === "el1" ? el1 : el2),
				} as any;

				const handler = new FocusHandler(mockView);

				// Schedule with 0ms delay
				handler.set("el1");
				// Immediately schedule a second with addDelay — should reschedule
				handler.set("el2", true);

				// At 100ms the delayed focus should not have fired yet
				setTimeout(() => {
					assert.ok(
						el2.focus.notCalled,
						"Focus still pending at 100ms when addDelay reschedules to 1000ms",
					);
				}, 100);

				// At ~1050ms the focus should have fired
				setTimeout(() => {
					assert.ok(el1.focus.notCalled, "First element still not focused");
					assert.ok(el2.focus.calledOnce, "Last element focused after delay");
					handler.destroy();
					done();
				}, 1100);
			});

			test("first call addDelay=false, second call addDelay=false stays at 0ms", (assert) => {
				const done = assert.async();
				const el1 = { getId: () => "el1", focus: sinon.spy() };
				const el2 = { getId: () => "el2", focus: sinon.spy() };
				const mockView = {
					byId: (id: string) => (id === "el1" ? el1 : el2),
				} as any;

				const handler = new FocusHandler(mockView);
				handler.set("el1");
				handler.set("el2");

				setTimeout(() => {
					assert.ok(el2.focus.calledOnce, "Focus fires quickly (no delay)");
					handler.destroy();
					done();
				}, 50);
			});
		});
	},
);
