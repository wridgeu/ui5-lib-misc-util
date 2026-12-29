import Log from "sap/base/Log";
import Dialog from "sap/m/Dialog";
import Input from "sap/m/Input";
import Panel from "sap/m/Panel";
import Element from "sap/ui/core/Element";
import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import WcInput from "@ui5/webcomponents/dist/Input";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";
import Focus from "demo/util/app/controller/Focus.controller";

function nextTick(ms = 0): Promise<void> {
	return new Promise((resolve) => {
		window.setTimeout(resolve, ms);
	});
}

function asView(mock: {
	byId(id: string): Element | undefined;
	getDomRef?(): HTMLElement | null;
}): View {
	return mock as unknown as View;
}

/**
 * Waits for OpenUI5 rendering AND the UI5 Web Component's asynchronous ShadowRoot render
 * so the inner `<input>` exists before assertions run.
 */
async function waitForWcInput(control: WcInput): Promise<HTMLInputElement> {
	await nextUIUpdate();
	return new Promise<HTMLInputElement>((resolve, reject) => {
		const deadline = Date.now() + 5000;
		const poll = (): void => {
			const inner = control.getDomRef()?.shadowRoot?.querySelector("input");
			if (inner instanceof HTMLInputElement) {
				resolve(inner);
				return;
			}
			if (Date.now() >= deadline) {
				reject(
					new Error(
						"Timed out waiting for @ui5/webcomponents Input inner <input> in ShadowRoot",
					),
				);
				return;
			}
			window.requestAnimationFrame(poll);
		};
		poll();
	});
}

function openDialog(dialog: Dialog): Promise<void> {
	return new Promise((resolve) => {
		dialog.attachEventOnce("afterOpen", () => resolve());
		dialog.open();
	});
}

const CONTROLLER_NAME = "demo.util.app.controller.Focus";

const clocks: sinon.SinonFakeTimers[] = [];
QUnit.testDone(() => clocks.splice(0).forEach((clock) => clock.restore()));
/** Fake timers the sandbox cannot restore itself; restored when the test is done. */
function fakeClock(): sinon.SinonFakeTimers {
	const clock = sinon.useFakeTimers();
	clocks.push(clock);
	return clock;
}

function setup(sandbox: sinon.SinonSandbox, state: Record<string, unknown>) {
	const controller = new Focus(CONTROLLER_NAME);
	const model = new JSONModel(state);
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	const handler = {
		set: sandbox.stub(),
		force: sandbox.stub(),
		clear: sandbox.stub(),
		destroy: sandbox.stub(),
	};
	(controller as unknown as { focusHandler: unknown }).focusHandler = handler;
	(controller as unknown as { bundle: unknown }).bundle = {
		getText: (key: string, args: string[] = []) => `${key}|${args.join("|")}`,
	};
	return { controller, model, handler };
}

QUnit.module("Focus - current focus label");

QUnit.test(
	"a late focus event after the view has gone does no work",
	function (this: sinon.SinonSandbox, assert) {
		const controller = new Focus(CONTROLLER_NAME);
		const active = this.stub(Element, "getActiveElement");
		(controller as unknown as { onFocusChange(): void }).onFocusChange();
		assert.strictEqual(active.callCount, 0);
		controller.destroy();
	},
);

QUnit.test(
	"Clear Focus resets 'Currently focused' to (none)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: clear() blurs without a focusin, so the label kept the old control.
		const { controller, model } = setup(this, { currentlyFocused: "Input 2", pendingText: "" });

		controller.onClearFocus();

		assert.strictEqual(model.getProperty("/currentlyFocused"), "(none)");
		controller.destroy();
	},
);

QUnit.test("describeFocus names inputs and falls back for generated ids", (assert: Assert) => {
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--input2", undefined, "other"),
		"Input 2",
	);
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--busyInput", undefined, "other"),
		"Busy input",
	);
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--dialogInput", undefined, "other"),
		"Dialog input",
	);
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--wcInput", undefined, "other"),
		"Web Component input",
	);
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--focusPage-navButton", undefined, "other"),
		"Back button",
	);
	assert.strictEqual(Focus.describeFocus("__button20", "Clear log", "other"), "Clear log");
	assert.strictEqual(Focus.describeFocus("__button20", undefined, "other"), "other");
});

QUnit.module("Focus - log filter");

QUnit.test("button focus is skipped only while 'Hide button focus' is on", (assert: Assert) => {
	assert.notOk(Focus.shouldLogFocus(false, true), "button hidden");
	assert.ok(Focus.shouldLogFocus(false, false), "button shown when the filter is off");
	assert.ok(Focus.shouldLogFocus(true, true), "inputs always logged");
});

QUnit.test("Clear log empties the event log", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, model } = setup(this, { eventLog: "[1] a\n" });

	controller.onClearLog();

	assert.strictEqual(model.getProperty("/eventLog"), "");
	controller.destroy();
});

QUnit.module("Focus - pending text");

QUnit.test(
	"a delayed Set Focus announces the wait, an immediate one does not",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this, {
			targetInput: "input2",
			delayMs: 2000,
			pendingText: "",
			eventLog: "",
		});

		controller.onSetFocus();
		assert.strictEqual(model.getProperty("/pendingText"), "focus.pending|Input 2|2.0");

		model.setProperty("/delayMs", 0);
		controller.onSetFocus();
		assert.strictEqual(model.getProperty("/pendingText"), "");
		controller.destroy();
	},
);

QUnit.test(
	"force and clear drop the pending text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this, {
			targetInput: "input1",
			pendingText: "x",
			currentlyFocused: "(none)",
			eventLog: "",
		});

		controller.onForceToTarget();
		assert.strictEqual(model.getProperty("/pendingText"), "", "cleared by force");

		model.setProperty("/pendingText", "x");
		controller.onClearFocus();
		assert.strictEqual(model.getProperty("/pendingText"), "", "cleared by clear");

		model.setProperty("/pendingText", "x");
		controller.onQueueThenClear();
		assert.strictEqual(model.getProperty("/pendingText"), "", "cleared by queue-then-clear");
		controller.destroy();
	},
);

QUnit.module("Focus - text lookup");

QUnit.test("a text without arguments keeps its apostrophe", (assert: Assert) => {
	const controller = new Focus(CONTROLLER_NAME);
	(controller as unknown as { bundle: unknown }).bundle = {
		getText: (key: string, args?: string[]) =>
			key === "quoted" ? (args ? "a dialogs state" : "a dialog's state") : key,
	};
	const text = (controller as unknown as { text(key: string): string }).text.bind(controller);
	assert.strictEqual(text("quoted"), "a dialog's state", "no args array reaches getText");
});

QUnit.test("an empty translated text is kept, not replaced by the key", (assert: Assert) => {
	const controller = new Focus(CONTROLLER_NAME);
	(controller as unknown as { bundle: unknown }).bundle = { getText: () => "" };
	const text = (controller as unknown as { text(key: string): string }).text.bind(controller);
	assert.strictEqual(text("some.key"), "", "empty string wins over the key");
});

QUnit.module("Focus - init");

QUnit.test(
	"onInit installs the playground defaults",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Focus(CONTROLLER_NAME);
		let model!: JSONModel;
		this.stub(controller, "getView").returns({
			setModel: (m: JSONModel) => (model = m),
			addEventDelegate: this.stub(),
		} as never);
		this.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		).returns(new Promise(() => undefined));

		controller.onInit();

		assert.strictEqual(model.getProperty("/hideButtonFocus"), true, "button focus hidden");
		assert.strictEqual(model.getProperty("/input4Visible"), false, "input 4 not rendered yet");
		assert.strictEqual(model.getProperty("/busy"), false, "not busy");
		controller.onExit();
		controller.destroy();
	},
);

QUnit.test(
	"onInit observes focus inside the dialog, which renders outside the view",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the dialog lives in the static UI area, so the view's onfocusin never saw it.
		const controller = new Focus(CONTROLLER_NAME);
		const viewDelegate = this.stub();
		const dialogDelegate = this.stub();
		this.stub(controller, "getView").returns({
			setModel: () => undefined,
			addEventDelegate: viewDelegate,
		} as never);
		this.stub(controller, "byId")
			.withArgs("focusDialog")
			.returns({ addEventDelegate: dialogDelegate } as never);
		this.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		).returns(new Promise(() => undefined));

		controller.onInit();

		assert.ok(dialogDelegate.calledOnce, "dialog observed");
		assert.strictEqual(
			dialogDelegate.firstCall.args[0],
			viewDelegate.firstCall.args[0],
			"same delegate as the view",
		);
		controller.onExit();
		controller.destroy();
	},
);

QUnit.module("Focus - focus handler calls");

QUnit.test(
	"Force Focus queues a delayed focus on Input 1, forces Input 2 and drops the pending text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, handler } = setup(this, { pendingText: "x", eventLog: "" });

		controller.onForceFocus();

		assert.ok(handler.set.calledOnceWithExactly("input1", { delay: 1000 }), "delayed set");
		assert.ok(handler.force.calledOnceWithExactly("input2"), "forced");
		assert.strictEqual(model.getProperty("/pendingText"), "", "pending text cleared");
		controller.destroy();
	},
);

QUnit.test(
	"Queue then clear sets a delayed focus, clears it and resets the label",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, handler } = setup(this, {
			currentlyFocused: "Input 2",
			pendingText: "x",
			eventLog: "",
		});

		controller.onQueueThenClear();

		assert.ok(handler.set.calledOnceWithExactly("input1", { delay: 2000 }), "delayed set");
		assert.ok(handler.clear.calledOnce, "cleared");
		assert.strictEqual(model.getProperty("/currentlyFocused"), "(none)", "label reset");
		controller.destroy();
	},
);

QUnit.test("Clear Focus clears the handler", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, handler } = setup(this, {
		currentlyFocused: "Input 2",
		pendingText: "",
		eventLog: "",
	});

	controller.onClearFocus();

	assert.ok(handler.clear.calledOnce, "handler cleared");
	controller.destroy();
});

QUnit.test(
	"the dialog's afterOpen focuses its input",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handler } = setup(this, { eventLog: "" });

		controller.onDialogAfterOpen();

		assert.ok(handler.set.calledOnceWithExactly("dialogInput"), "dialog input focused");
		controller.destroy();
	},
);

QUnit.test(
	"Focus Button focuses the clear-log button control",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handler } = setup(this, { eventLog: "" });
		const button = { id: "clearLogBtn" };
		const byId = this.stub(controller, "byId").returns(button as never);

		controller.onFocusButton();

		assert.ok(byId.calledOnceWithExactly("clearLogBtn"), "looks up the button");
		assert.ok(handler.set.calledOnce, "set called once");
		assert.strictEqual(handler.set.firstCall.args[0], button, "the button itself is focused");
		controller.destroy();
	},
);

QUnit.test(
	"Web Component focus buttons delegate to FocusHandler.set and force",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, handler } = setup(this, { pendingText: "x", eventLog: "" });

		controller.onSetWcFocus();
		assert.ok(handler.set.calledOnceWithExactly("wcInput"), "set called for wcInput");
		assert.strictEqual(model.getProperty("/pendingText"), "", "pending text cleared");

		model.setProperty("/pendingText", "x");
		controller.onForceWcFocus();
		assert.ok(handler.force.calledOnceWithExactly("wcInput"), "force called for wcInput");
		assert.strictEqual(model.getProperty("/pendingText"), "", "pending text cleared");
		controller.destroy();
	},
);

QUnit.module("Focus - delayed UI changes");

for (const [withDelay, options] of [
	["true", { delay: 1500 }],
	["false", undefined],
] as const) {
	QUnit.test(
		`Create Input 4 (withDelay=${withDelay}) hides it, requests focus, shows it after 1 s`,
		function (this: sinon.SinonSandbox, assert: Assert) {
			const clock = fakeClock();
			const { controller, model, handler } = setup(this, {
				input4Visible: true,
				eventLog: "",
			});

			controller.onCreateInput4({
				getSource: () => ({ data: () => withDelay }),
			} as never);

			assert.strictEqual(model.getProperty("/input4Visible"), false, "hidden at first");
			assert.ok(handler.set.calledOnce, "set called once");
			assert.deepEqual(handler.set.firstCall.args, ["input4", options], "focus request");
			clock.tick(1000);
			assert.strictEqual(model.getProperty("/input4Visible"), true, "shown after 1 s");
			controller.destroy();
		},
	);
}

QUnit.test(
	"Busy then set flips busy on, then off with a focus request after 1 s",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, model, handler } = setup(this, { busy: false, eventLog: "" });

		controller.onBusyThenSet();

		assert.strictEqual(model.getProperty("/busy"), true, "busy at first");
		assert.strictEqual(handler.set.callCount, 0, "no focus request yet");
		clock.tick(1000);
		assert.strictEqual(model.getProperty("/busy"), false, "unbusy after 1 s");
		assert.ok(handler.set.calledOnceWithExactly("busyInput"), "busy input focused");
		controller.destroy();
	},
);

QUnit.test(
	"onExit drops pending timers and destroys the focus handler",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, model, handler } = setup(this, { input4Visible: true, eventLog: "" });
		controller.onCreateInput4({ getSource: () => ({ data: () => "false" }) } as never);

		controller.onExit();
		clock.tick(2000);

		assert.strictEqual(model.getProperty("/input4Visible"), false, "timer never fired");
		assert.ok(handler.destroy.calledOnce, "handler destroyed");
		controller.destroy();
	},
);

QUnit.module("Focus - focus change");

QUnit.test(
	"a focused control updates the 'Currently focused' label",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this, {
			currentlyFocused: "(none)",
			pendingText: "wait",
			hideButtonFocus: true,
			eventLog: "",
		});
		this.stub(Element, "getActiveElement").returns({
			getId: () => "view--input3",
			isA: () => true,
		} as never);

		(controller as unknown as { onFocusChange(): void }).onFocusChange();

		assert.strictEqual(model.getProperty("/currentlyFocused"), "Input 3", "label updated");
		assert.strictEqual(model.getProperty("/pendingText"), "", "input focus ends the wait");
		controller.destroy();
	},
);

QUnit.test(
	"focusing a UI5 Web Component updates the label and clears pending text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this, {
			currentlyFocused: "(none)",
			pendingText: "wait",
			hideButtonFocus: true,
			eventLog: "",
		});
		this.stub(Element, "getActiveElement").returns({
			getId: () => "view--wcInput",
			isA: (types: string | string[]) =>
				Array.isArray(types)
					? types.includes("sap.ui.core.webc.WebComponent")
					: types === "sap.ui.core.webc.WebComponent",
		} as never);

		(controller as unknown as { onFocusChange(): void }).onFocusChange();

		assert.strictEqual(
			model.getProperty("/currentlyFocused"),
			"Web Component input",
			"label updated for Web Component",
		);
		assert.strictEqual(model.getProperty("/pendingText"), "", "pending text cleared");
		assert.ok(
			(model.getProperty("/eventLog") as string).includes("Web Component input"),
			"Web Component focus logged even when button focus is hidden",
		);
		controller.destroy();
	},
);

// ============================================================
// Module: FocusHandler - real @ui5/webcomponents (real Chrome)
// ============================================================
QUnit.module("FocusHandler - real @ui5/webcomponents (real Chrome)");

QUnit.test(
	"set() and force() focus a real @ui5/webcomponents Input inside its ShadowRoot",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const wcInput = new WcInput({ value: "hello" });
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			wcInput.placeAt(host);
			other.placeAt(host);
			const innerInput = await waitForWcInput(wcInput);

			// set()
			other.focus();
			handler.set(wcInput);
			await nextTick();
			assert.ok(warn.notCalled, "set() logged no warning");
			assert.strictEqual(
				wcInput.getDomRef()?.shadowRoot?.activeElement,
				innerInput,
				"set() focused the inner <input> inside the Web Component ShadowRoot",
			);

			// force()
			other.focus();
			assert.notStrictEqual(
				wcInput.getDomRef()?.shadowRoot?.activeElement,
				innerInput,
				"precondition: focus moved away to sap.m.Input",
			);
			handler.force(wcInput);
			// OpenUI5 1.127 calls the async UI5Element.prototype.focus() on the host element;
			// 1.140+ resolves WebComponent.getFocusDomRef() synchronously. Wait one tick for both.
			await nextTick();
			assert.ok(warn.notCalled, "force() logged no warning");
			assert.strictEqual(
				wcInput.getDomRef()?.shadowRoot?.activeElement,
				innerInput,
				"force() focused the inner <input> inside the Web Component ShadowRoot",
			);
		} finally {
			handler.destroy();
			wcInput.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"Web Component Input inside a modal sap.m.Dialog (above .sapUiBLy) is not falsely skipped",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const wcInput = new WcInput({ placeholder: "In dialog" });
		const leadingInput = new Input();
		const dialog = new Dialog({
			title: "Web Component Dialog",
			content: [leadingInput, wcInput],
		});
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			await openDialog(dialog);
			const innerInput = await waitForWcInput(wcInput);

			assert.ok(
				document.querySelector(".sapUiBLy"),
				"precondition: modal dialog rendered .sapUiBLy block layer",
			);
			assert.notStrictEqual(
				wcInput.getDomRef()?.shadowRoot?.activeElement,
				innerInput,
				"precondition: leading sap.m.Input holds initial dialog focus",
			);

			handler.set(wcInput);
			await nextTick();

			assert.ok(warn.notCalled, "Web Component inside modal Dialog is not falsely skipped");
			assert.strictEqual(
				wcInput.getDomRef()?.shadowRoot?.activeElement,
				innerInput,
				"inner <input> inside the modal Dialog received focus",
			);
		} finally {
			handler.destroy();
			dialog.destroy();
		}
	},
);

QUnit.test(
	"Web Component Input inside a busy sap.m.Panel is skipped with warning and does not hijack on later re-render",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const wcInput = new WcInput();
		const panel = new Panel({ busyIndicatorDelay: 0, content: [wcInput] });
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			panel.placeAt(host);
			other.placeAt(host);
			const innerInput = await waitForWcInput(wcInput);

			panel.setBusy(true);
			const register = this.spy(wcInput, "addEventDelegate");
			handler.set(wcInput);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"busy Panel wrapping Web Component skips focus with warning",
			);
			assert.ok(register.notCalled, "no render delegate registered while busy");
			assert.notStrictEqual(
				wcInput.getDomRef()?.shadowRoot?.activeElement,
				innerInput,
				"Web Component was not focused while Panel is busy",
			);

			panel.setBusy(false);
			other.focus();
			wcInput.invalidate();
			await nextUIUpdate();
			await nextTick();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"later re-render does not steal focus from the user",
			);
		} finally {
			handler.destroy();
			panel.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"Web Component Input inside an inert ancestor (OpenUI5 1.154+ busy model) is skipped with warning and does not hijack",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const inertHost = document.createElement("div");
		inertHost.inert = true;
		host.appendChild(inertHost);
		const wcInput = new WcInput();
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			wcInput.placeAt(inertHost);
			other.placeAt(host);
			const innerInput = await waitForWcInput(wcInput);

			const register = this.spy(wcInput, "addEventDelegate");
			handler.set(wcInput);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"inert ancestor wrapping Web Component skips focus with warning",
			);
			assert.ok(register.notCalled, "no render delegate registered while inert");
			assert.notStrictEqual(
				wcInput.getDomRef()?.shadowRoot?.activeElement,
				innerInput,
				"Web Component was not focused while inert",
			);

			inertHost.inert = false;
			other.focus();
			wcInput.invalidate();
			await nextUIUpdate();
			await nextTick();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"later re-render after removing inert does not steal focus",
			);
		} finally {
			handler.destroy();
			wcInput.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"clear() blurs focus inside a Web Component within the view and leaves focus outside the view untouched",
	async (assert: Assert) => {
		const viewRoot = document.createElement("div");
		const outsideHost = document.createElement("div");
		document.body.appendChild(viewRoot);
		document.body.appendChild(outsideHost);
		const insideWc = new WcInput();
		const outsideWc = new WcInput();
		const handler = new FocusHandler(
			asView({ byId: () => undefined, getDomRef: () => viewRoot }),
		);
		try {
			insideWc.placeAt(viewRoot);
			outsideWc.placeAt(outsideHost);
			const insideInner = await waitForWcInput(insideWc);
			const outsideInner = await waitForWcInput(outsideWc);

			// Active inside the view -> blurred cleanly.
			handler.force(insideWc);
			await nextTick();
			assert.strictEqual(
				insideWc.getDomRef()?.shadowRoot?.activeElement,
				insideInner,
				"precondition: inside Web Component holds focus",
			);
			handler.clear();
			assert.strictEqual(
				insideWc.getDomRef()?.shadowRoot?.activeElement,
				null,
				"clear() blurred focus inside the view's Web Component",
			);

			// Active outside the view -> left untouched.
			outsideWc.focus();
			await nextTick();
			assert.strictEqual(
				outsideWc.getDomRef()?.shadowRoot?.activeElement,
				outsideInner,
				"precondition: outside Web Component holds focus",
			);
			handler.clear();
			assert.strictEqual(
				outsideWc.getDomRef()?.shadowRoot?.activeElement,
				outsideInner,
				"clear() left focus inside a Web Component outside the view untouched",
			);
		} finally {
			handler.destroy();
			insideWc.destroy();
			outsideWc.destroy();
			viewRoot.remove();
			outsideHost.remove();
		}
	},
);
