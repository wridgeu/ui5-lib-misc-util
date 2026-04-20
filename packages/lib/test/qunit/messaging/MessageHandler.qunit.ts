import Log from "sap/base/Log";
import MessageBox from "sap/m/MessageBox";
import MessageToast from "sap/m/MessageToast";
import Messaging from "sap/ui/core/Messaging";
import MessageType from "sap/ui/core/message/MessageType";
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import * as Types from "ui5/misc/util/messaging/types";

import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type Component from "sap/ui/core/Component";
import type Message from "sap/ui/core/message/Message";

// ---------------------------------------------------------------------------
// Typed mock shapes and accessors for MessageHandler tests.
// ---------------------------------------------------------------------------

interface MockResourceBundle {
	getText(key: string, args?: string[]): string;
}

interface MockI18nModel {
	getResourceBundle(): MockResourceBundle | Promise<MockResourceBundle> | Promise<never>;
}

interface MockComponent {
	getModel(name: string): MockI18nModel | undefined;
}

interface MessageHandlerInternals {
	_resourceBundle?: ResourceBundle;
	_ownMessages: Set<Message>;
	_parseI18nBinding(binding: string | undefined): string | undefined;
	_categorizeHttpError(error: { status?: number; statusCode?: number }): string;
	_resolveText(key: string | undefined, args?: string[]): string;
}

const internals = (h: InstanceType<typeof MessageHandler>) =>
	h as unknown as MessageHandlerInternals;

const asComponent = (c: MockComponent) => c as unknown as Component;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeComponent(bundle?: Record<string, string>): Component {
	const resourceBundle: MockResourceBundle | undefined = bundle
		? {
				getText: (key: string, args?: string[]) => {
					let text = bundle[key] ?? key;
					if (args) {
						args.forEach((arg, i) => {
							text = text.replace(`{${i}}`, arg);
						});
					}
					return text;
				},
			}
		: undefined;

	return asComponent({
		getModel: (name: string) => {
			if (name === "i18n" && resourceBundle) {
				return {
					getResourceBundle: () => resourceBundle,
				};
			}
			return undefined;
		},
	});
}

// ============================================================
// Module: MessageHandler - exported runtime enums
// ============================================================
// Catches silent regressions if the runtime-enum objects ever get
// refactored to type-only exports; erased types would leave Types.X
// as `undefined` at runtime.
QUnit.module("MessageHandler - exported runtime enums");

QUnit.test(
	"ErrorCategory, MessageDisplayMode, and MessageType are runtime values",
	(assert: Assert) => {
		assert.ok(Types.ErrorCategory, "ErrorCategory enum is defined");
		assert.ok(Types.MessageDisplayMode, "MessageDisplayMode enum is defined");
		assert.ok(Types.MessageType, "MessageType re-export is available");
	},
);

// ============================================================
// Module: MessageHandler - parseI18nBinding
// ============================================================
QUnit.module("MessageHandler - parseI18nBinding");

QUnit.test("extracts key from {i18n>my.key} binding syntax", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const result = internals(handler)._parseI18nBinding("{i18n>my.key}");
	assert.strictEqual(result, "my.key", "Key extracted from i18n binding");
	handler.destroy();
});

QUnit.test("passes through plain keys unchanged", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const result = internals(handler)._parseI18nBinding("some.plain.key");
	assert.strictEqual(result, "some.plain.key", "Plain key returned as-is");
	handler.destroy();
});

QUnit.test("returns undefined for undefined input", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const result = internals(handler)._parseI18nBinding(undefined);
	assert.strictEqual(result, undefined, "undefined input returns undefined");
	handler.destroy();
});

// ============================================================
// Module: MessageHandler - error categorization
// ============================================================
QUnit.module("MessageHandler - error categorization");

function categorize(status: number | undefined) {
	const handler = new MessageHandler(makeComponent());
	const error = { status, message: "test" };
	const result = internals(handler)._categorizeHttpError(error);
	handler.destroy();
	return result;
}

QUnit.test("maps HTTP status codes to ErrorCategory buckets", (assert: Assert) => {
	const cases: [number | undefined, string, string][] = [
		[0, Types.ErrorCategory.NETWORK, "status 0 → NETWORK"],
		[undefined, Types.ErrorCategory.NETWORK, "undefined status → NETWORK"],
		[401, Types.ErrorCategory.AUTHENTICATION, "401 → AUTHENTICATION"],
		[403, Types.ErrorCategory.AUTHORIZATION, "403 → AUTHORIZATION"],
		[404, Types.ErrorCategory.NOT_FOUND, "404 → NOT_FOUND"],
		[422, Types.ErrorCategory.VALIDATION, "422 → VALIDATION"],
		[400, Types.ErrorCategory.BUSINESS_LOGIC, "400 → BUSINESS_LOGIC"],
		[409, Types.ErrorCategory.BUSINESS_LOGIC, "409 → BUSINESS_LOGIC"],
		[500, Types.ErrorCategory.TECHNICAL, "500 → TECHNICAL"],
		[503, Types.ErrorCategory.TECHNICAL, "503 → TECHNICAL"],
	];
	for (const [status, expected, msg] of cases) {
		assert.strictEqual(categorize(status), expected, msg);
	}
});

QUnit.test("statusCode property is also checked", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const error = { statusCode: 404, message: "test" };
	const result = internals(handler)._categorizeHttpError(error);
	handler.destroy();
	assert.strictEqual(result, Types.ErrorCategory.NOT_FOUND, "statusCode fallback works");
});

// ============================================================
// Module: MessageHandler - getMessageModel
// ============================================================
QUnit.module("MessageHandler - getMessageModel");

QUnit.test("returns a MessageModel instance", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const model = handler.getMessageModel();
	assert.ok(model, "getMessageModel returns a value");
	assert.ok(
		typeof model.getObject === "function",
		"Returned model has getObject method (is a Model)",
	);
	handler.destroy();
});

// ============================================================
// Module: MessageHandler - component-scoped independence
// ============================================================
QUnit.module("MessageHandler - component-scoped independence");

QUnit.test("two instances are independent (not singleton)", (assert: Assert) => {
	const handler1 = new MessageHandler(makeComponent({ "msg.key": "Hello" }));
	const handler2 = new MessageHandler(makeComponent({ "msg.key": "World" }));

	assert.notStrictEqual(handler1, handler2, "Different instances");

	// Each handler uses its own resourceBundle
	const text1 = internals(handler1)._resolveText("msg.key");
	const text2 = internals(handler2)._resolveText("msg.key");

	assert.strictEqual(text1, "Hello", "Handler 1 resolves from its own bundle");
	assert.strictEqual(text2, "World", "Handler 2 resolves from its own bundle");

	handler1.destroy();
	handler2.destroy();
});

QUnit.test("destroy completes without error", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	handler.destroy();
	assert.ok(true, "destroy completes");
});

// ============================================================
// Module: MessageHandler - show() display modes
// ============================================================
QUnit.module("MessageHandler - show() display modes");

QUnit.test(
	"show() in TOAST mode calls MessageToast.show with resolved text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const toastStub = this.stub(MessageToast, "show");
		const handler = new MessageHandler(makeComponent({ "msg.hello": "Hello world" }));

		handler.show({
			type: MessageType.Information,
			messageKey: "msg.hello",
			displayMode: Types.MessageDisplayMode.TOAST,
		});

		assert.ok(toastStub.calledOnce, "MessageToast.show called once");
		assert.strictEqual(
			toastStub.firstCall.args[0],
			"Hello world",
			"Resolved text passed to MessageToast.show",
		);

		handler.destroy();
	},
);

QUnit.test(
	"show() in BOX mode for Error calls MessageBox.error",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const errorStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent({ "msg.err": "Boom" }));

		handler.show({
			type: MessageType.Error,
			messageKey: "msg.err",
			displayMode: Types.MessageDisplayMode.BOX,
		});

		assert.ok(errorStub.calledOnce, "MessageBox.error called once");
		assert.strictEqual(errorStub.firstCall.args[0], "Boom", "Resolved text passed");

		handler.destroy();
	},
);

QUnit.test(
	"show() in BOX mode defaults to information for Information type",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const infoStub = this.stub(MessageBox, "information");
		const handler = new MessageHandler(makeComponent({ "msg.info": "Just so you know" }));

		handler.show({
			type: MessageType.Information,
			messageKey: "msg.info",
			displayMode: Types.MessageDisplayMode.BOX,
		});

		assert.ok(infoStub.calledOnce, "MessageBox.information called once");

		handler.destroy();
	},
);

QUnit.test(
	"show() in BOX mode for Warning calls MessageBox.warning",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warnStub = this.stub(MessageBox, "warning");
		const handler = new MessageHandler(makeComponent({ "msg.warn": "Careful" }));

		handler.show({
			type: MessageType.Warning,
			messageKey: "msg.warn",
			displayMode: Types.MessageDisplayMode.BOX,
		});

		assert.ok(warnStub.calledOnce, "MessageBox.warning called once");
		assert.strictEqual(warnStub.firstCall.args[0], "Careful");

		handler.destroy();
	},
);

QUnit.test(
	"show() in BOX mode for Success calls MessageBox.success",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const successStub = this.stub(MessageBox, "success");
		const handler = new MessageHandler(makeComponent({ "msg.ok": "Saved" }));

		handler.show({
			type: MessageType.Success,
			messageKey: "msg.ok",
			displayMode: Types.MessageDisplayMode.BOX,
		});

		assert.ok(successStub.calledOnce, "MessageBox.success called once");

		handler.destroy();
	},
);

QUnit.test(
	"show() in POPOVER mode adds a message via Messaging.addMessages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const addStub = this.stub(Messaging, "addMessages");
		const handler = new MessageHandler(makeComponent({ "msg.popover": "Popover text" }));

		handler.show({
			type: MessageType.Error,
			messageKey: "msg.popover",
			displayMode: Types.MessageDisplayMode.POPOVER,
		});

		assert.ok(addStub.calledOnce, "Messaging.addMessages called once");
		const addedMessage = addStub.firstCall.args[0] as Message;
		assert.strictEqual(addedMessage.getMessage(), "Popover text", "Message has resolved text");
		assert.strictEqual(addedMessage.getType(), MessageType.Error, "Message type is Error");

		handler.destroy();
	},
);

QUnit.test(
	"show() with persist=true adds a persistent message in addition to display",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const addStub = this.stub(Messaging, "addMessages");
		this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent({ "msg.persist": "Persistent" }));

		handler.show({
			type: MessageType.Error,
			messageKey: "msg.persist",
			displayMode: Types.MessageDisplayMode.BOX,
			persist: true,
		});

		assert.ok(addStub.calledOnce, "Messaging.addMessages called once for persist");
		const msg = addStub.firstCall.args[0] as Message;
		assert.strictEqual(msg.getPersistent(), true, "Message is marked persistent");

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - show* delegation
// ============================================================
QUnit.module("MessageHandler - show* delegation");

QUnit.test(
	"showError() delegates to show() with Error type and BOX default",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler(makeComponent());
		const showSpy = this.spy(handler, "show");

		handler.showError("msg.err");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Error, "type is Error");
		assert.strictEqual(opts.messageKey, "msg.err", "messageKey forwarded");
		assert.strictEqual(
			opts.displayMode,
			Types.MessageDisplayMode.BOX,
			"default displayMode is BOX",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showError() logs stack when an error object is provided",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler(makeComponent());
		this.stub(handler, "show");

		const err = new Error("boom");
		handler.showError("msg.err", { error: err });

		assert.ok(logErrorStub.called, "Log.error was called for the error stack");
		const call = logErrorStub
			.getCalls()
			.find(
				(c) => typeof c.args[0] === "string" && (c.args[0] as string).includes("msg.err"),
			);
		assert.ok(call, "Log.error called with the messageKey in the log message");
		assert.strictEqual(
			call?.args[2],
			"ui5.misc.util.messaging.MessageHandler",
			"Log.error called with the component name as the third argument",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showWarning() delegates to show() with Warning type and BOX default",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler(makeComponent());
		const showSpy = this.spy(handler, "show");

		handler.showWarning("msg.warn");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Warning, "type is Warning");
		assert.strictEqual(
			opts.displayMode,
			Types.MessageDisplayMode.BOX,
			"default displayMode is BOX",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showSuccess() delegates to show() with Success type and TOAST default",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler(makeComponent());
		const showSpy = this.spy(handler, "show");

		handler.showSuccess("msg.ok");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Success, "type is Success");
		assert.strictEqual(
			opts.displayMode,
			Types.MessageDisplayMode.TOAST,
			"default displayMode is TOAST",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showInfo() delegates to show() with Information type and TOAST default",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler(makeComponent());
		const showSpy = this.spy(handler, "show");

		handler.showInfo("msg.info");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Information, "type is Information");
		assert.strictEqual(
			opts.displayMode,
			Types.MessageDisplayMode.TOAST,
			"default displayMode is TOAST",
		);

		handler.destroy();
	},
);

QUnit.test(
	"show* methods forward titleKey, messageArgs, persist, group, descriptionKey",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler(makeComponent());
		const showSpy = this.spy(handler, "show");

		handler.showWarning("msg.warn", {
			titleKey: "msg.title",
			messageArgs: ["a", "b"],
			persist: true,
			group: "groupA",
			descriptionKey: "msg.desc",
			displayMode: Types.MessageDisplayMode.POPOVER,
		});

		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.titleKey, "msg.title");
		assert.deepEqual(opts.messageArgs, ["a", "b"]);
		assert.strictEqual(opts.persist, true);
		assert.strictEqual(opts.group, "groupA");
		assert.strictEqual(opts.descriptionKey, "msg.desc");
		assert.strictEqual(opts.displayMode, Types.MessageDisplayMode.POPOVER);

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - initResourceBundle
// ============================================================
QUnit.module("MessageHandler - initResourceBundle");

QUnit.test(
	"catches rejected ResourceBundle promise without unhandled rejection",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");

		const mockComponent = asComponent({
			getModel: (name: string) =>
				name === "i18n"
					? {
							getResourceBundle: () =>
								Promise.reject<MockResourceBundle>(new Error("bundle failed")),
						}
					: undefined,
		});

		const handler = new MessageHandler(mockComponent);

		// Wait a microtask for the promise rejection to settle
		await new Promise((resolve) => setTimeout(resolve, 0));

		const loadErrorCall = logErrorStub
			.getCalls()
			.find((c) => c.args[0] === "Failed to load i18n ResourceBundle");
		assert.ok(loadErrorCall, "Error logged for rejected ResourceBundle promise");
		assert.strictEqual(
			loadErrorCall?.args[2],
			"ui5.misc.util.messaging.MessageHandler",
			"Error log scoped to MessageHandler component",
		);
		assert.strictEqual(
			internals(handler)._resourceBundle,
			undefined,
			"resourceBundle remains undefined after rejection",
		);

		handler.destroy();
	},
);

QUnit.test("accepts a synchronously-returned ResourceBundle", (assert: Assert) => {
	const bundle: MockResourceBundle = { getText: (k: string) => `T:${k}` };
	const mockComponent = asComponent({
		getModel: (name: string) =>
			name === "i18n" ? { getResourceBundle: () => bundle } : undefined,
	});

	const handler = new MessageHandler(mockComponent);
	assert.strictEqual(
		internals(handler)._resourceBundle,
		bundle as unknown as ResourceBundle,
		"Bundle assigned synchronously",
	);

	handler.destroy();
});

QUnit.test(
	"resolves bundle when getResourceBundle returns a fulfilled promise",
	async (assert: Assert) => {
		const bundle: MockResourceBundle = { getText: (k: string) => `P:${k}` };
		const mockComponent = asComponent({
			getModel: (name: string) =>
				name === "i18n" ? { getResourceBundle: () => Promise.resolve(bundle) } : undefined,
		});

		const handler = new MessageHandler(mockComponent);

		await new Promise((resolve) => setTimeout(resolve, 0));

		assert.strictEqual(
			internals(handler)._resourceBundle,
			bundle as unknown as ResourceBundle,
			"Bundle assigned after promise resolves",
		);

		handler.destroy();
	},
);

QUnit.test("whenReady() resolves immediately for sync ResourceBundle", async (assert: Assert) => {
	const handler = new MessageHandler(makeComponent({ "msg.x": "X" }));
	await handler.whenReady();
	assert.ok(internals(handler)._resourceBundle, "Bundle is loaded");
	handler.destroy();
});

QUnit.test("whenReady() resolves once async bundle has loaded", async (assert: Assert) => {
	const bundle: MockResourceBundle = { getText: (k: string) => `P:${k}` };
	const mockComponent = asComponent({
		getModel: (name: string) =>
			name === "i18n" ? { getResourceBundle: () => Promise.resolve(bundle) } : undefined,
	});
	const handler = new MessageHandler(mockComponent);

	assert.strictEqual(
		internals(handler)._resourceBundle,
		undefined,
		"Bundle not loaded yet immediately after construction",
	);

	await handler.whenReady();
	assert.strictEqual(
		internals(handler)._resourceBundle,
		bundle as unknown as ResourceBundle,
		"Bundle is loaded once whenReady() resolves",
	);

	handler.destroy();
});

QUnit.test(
	"show() called before async bundle resolves still uses resolved text",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const toastStub = this.stub(MessageToast, "show");
		const bundle: MockResourceBundle = {
			getText: (k: string) => (k === "msg.late" ? "Resolved Text" : k),
		};
		const { promise: bundleLoaded, resolve: deliverBundle } =
			Promise.withResolvers<MockResourceBundle>();
		const mockComponent = asComponent({
			getModel: (name: string) =>
				name === "i18n" ? { getResourceBundle: () => bundleLoaded } : undefined,
		});
		const handler = new MessageHandler(mockComponent);

		// Call show() while the bundle is still loading.
		handler.show({
			type: MessageType.Information,
			messageKey: "msg.late",
			displayMode: Types.MessageDisplayMode.TOAST,
		});

		assert.ok(toastStub.notCalled, "MessageToast.show is deferred until the bundle resolves");

		deliverBundle(bundle);
		await handler.whenReady();
		await Promise.resolve();

		assert.ok(toastStub.calledOnce, "MessageToast.show called after bundle loads");
		assert.strictEqual(
			toastStub.firstCall.args[0],
			"Resolved Text",
			"Text resolved against the loaded bundle, not the raw key",
		);
		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - deferred task error handling
// ============================================================
// Regression coverage: a throw inside a task deferred by
// _whenBundleReady used to become an unhandled promise rejection. The
// .catch() on the chain now routes it through Log.error.
QUnit.module("MessageHandler - deferred task error handling");

QUnit.test(
	"deferred task throw is logged, not propagated as unhandledrejection",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		// Make MessageToast.show throw to force the deferred task to
		// reject. With the .catch() the rejection flows into Log.error
		// instead of escaping the promise chain.
		this.stub(MessageToast, "show").throws(new Error("toast boom"));

		const bundle: MockResourceBundle = { getText: (k: string) => k };
		const { promise: bundleLoaded, resolve: deliverBundle } =
			Promise.withResolvers<MockResourceBundle>();
		const mockComponent = asComponent({
			getModel: (name: string) =>
				name === "i18n" ? { getResourceBundle: () => bundleLoaded } : undefined,
		});
		const handler = new MessageHandler(mockComponent);

		handler.show({
			type: MessageType.Information,
			messageKey: "msg.any",
			displayMode: Types.MessageDisplayMode.TOAST,
		});

		deliverBundle(bundle);
		await handler.whenReady();
		await Promise.resolve();
		await Promise.resolve();

		const deferredErrorCall = logErrorStub
			.getCalls()
			.find((c) => c.args[0] === "Deferred message task failed");
		assert.ok(deferredErrorCall, "deferred task throw routed through Log.error");
		assert.strictEqual(
			deferredErrorCall?.args[2],
			"ui5.misc.util.messaging.MessageHandler",
			"log scoped to MessageHandler component",
		);
		assert.ok(
			typeof deferredErrorCall?.args[1] === "string" &&
				deferredErrorCall.args[1].includes("toast boom"),
			"original error message surfaced in the log details",
		);

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - messaging service interactions
// ============================================================
QUnit.module("MessageHandler - messaging service interactions");

QUnit.test(
	"addMessage creates a Message and calls Messaging.addMessages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const addStub = this.stub(Messaging, "addMessages");
		const handler = new MessageHandler(
			makeComponent({ "msg.key": "Hello {0}", "msg.desc": "Description" }),
		);

		const msg = handler.addMessage({
			type: MessageType.Warning,
			messageKey: "msg.key",
			messageArgs: ["World"],
			descriptionKey: "msg.desc",
			target: "/path",
			persistent: true,
		});

		assert.ok(addStub.calledOnce, "Messaging.addMessages called once");
		assert.strictEqual(msg.getMessage(), "Hello World", "Message text resolved with args");
		assert.strictEqual(msg.getDescription(), "Description", "Description resolved");
		assert.strictEqual(msg.getType(), MessageType.Warning, "Type forwarded");
		assert.deepEqual(msg.getTargets(), ["/path"], "Target forwarded");
		assert.strictEqual(msg.getPersistent(), true, "Persistent flag forwarded");
		assert.strictEqual(
			internals(handler)._ownMessages.size,
			1,
			"Message tracked in ownMessages",
		);

		handler.destroy();
	},
);

QUnit.test(
	"removeMessages removes a single message from Messaging and ownMessages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Messaging, "addMessages");
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler(makeComponent({ "msg.key": "Hi" }));

		const msg = handler.addMessage({
			type: MessageType.Information,
			messageKey: "msg.key",
		});

		handler.removeMessages(msg);

		assert.ok(removeStub.calledOnce, "Messaging.removeMessages called");
		assert.strictEqual(removeStub.firstCall.args[0], msg, "Correct message forwarded");
		assert.strictEqual(
			internals(handler)._ownMessages.size,
			0,
			"Message removed from ownMessages",
		);

		handler.destroy();
	},
);

QUnit.test(
	"removeMessages removes an array of messages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Messaging, "addMessages");
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler(makeComponent({ "msg.key": "Hi" }));

		const msg1 = handler.addMessage({
			type: MessageType.Information,
			messageKey: "msg.key",
		});
		const msg2 = handler.addMessage({
			type: MessageType.Warning,
			messageKey: "msg.key",
		});

		handler.removeMessages([msg1, msg2]);

		assert.ok(removeStub.calledOnce, "Messaging.removeMessages called");
		assert.strictEqual(
			internals(handler)._ownMessages.size,
			0,
			"Both messages removed from ownMessages",
		);

		handler.destroy();
	},
);

QUnit.test(
	"clearMessages removes only messages created by this instance",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Messaging, "addMessages");
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler(makeComponent({ "msg.key": "Hi" }));

		handler.addMessage({ type: MessageType.Information, messageKey: "msg.key" });
		handler.addMessage({ type: MessageType.Warning, messageKey: "msg.key" });

		handler.clearMessages();

		assert.ok(removeStub.calledOnce, "Messaging.removeMessages called once");
		const removedArg = removeStub.firstCall.args[0];
		assert.ok(Array.isArray(removedArg), "Called with array of own messages");
		assert.strictEqual((removedArg as unknown[]).length, 2, "All own messages included");
		assert.strictEqual(internals(handler)._ownMessages.size, 0, "ownMessages cleared");

		handler.destroy();
	},
);

QUnit.test(
	"clearMessages is a no-op when no own messages exist",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler(makeComponent());

		handler.clearMessages();

		assert.ok(removeStub.notCalled, "Messaging.removeMessages not called when no own messages");

		handler.destroy();
	},
);

QUnit.test(
	"destroy clears own messages via clearMessages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Messaging, "addMessages");
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler(makeComponent({ "msg.key": "Hi" }));

		handler.addMessage({ type: MessageType.Information, messageKey: "msg.key" });

		handler.destroy();

		assert.ok(
			removeStub.calledOnce,
			"Messaging.removeMessages called during destroy to clean up own messages",
		);
	},
);
