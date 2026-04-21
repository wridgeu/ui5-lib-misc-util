import Log from "sap/base/Log";
import Dialog from "sap/m/Dialog";
import MessageBox from "sap/m/MessageBox";
import type MessageItem from "sap/m/MessageItem";
import MessageToast from "sap/m/MessageToast";
import type MessageView from "sap/m/MessageView";
import Lib from "sap/ui/core/Lib";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import MessageProcessor from "sap/ui/core/message/MessageProcessor";
import MessageType from "sap/ui/core/message/MessageType";
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import * as Types from "ui5/misc/util/messaging/types";

import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type Component from "sap/ui/core/Component";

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

interface ModelSubscriptionShape {
	handler: (...args: unknown[]) => void;
	options: Types.IAttachOptions;
	dedupeKeys: Set<string>;
}

interface MessageHandlerInternals {
	_resourceBundle?: ResourceBundle;
	_ownMessages: Set<Message>;
	_modelSubscriptions: Map<MessageProcessor, ModelSubscriptionShape>;
	_activeMessageViewDialog: Dialog | null;
	_parseI18nBinding(binding: string | undefined): string | undefined;
	_categorizeHttpError(error: { status?: number; statusCode?: number }): string;
	_resolveText(key: string | undefined, args?: string[]): string;
	_getHardestSeverity(messages: Message[]): string;
	_dedupeKey(message: Message, normalizePunctuation: boolean): string;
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

// ---------------------------------------------------------------------------
// Helpers for attachToModel / showMessageView tests
// ---------------------------------------------------------------------------

// MessageProcessor is marked `abstract` in the published UI5 TS types but
// its runtime constructor is instantiable (it just forwards to
// EventProvider). A real instance is needed to exercise
// attachMessageChange / fireEvent through the actual UI5 event-provider
// plumbing. Re-cast the class reference so `new` compiles.
const MessageProcessorCtor = MessageProcessor as unknown as new () => MessageProcessor;

function makeMessage(opts: {
	type?: MessageType;
	text?: string;
	target?: string;
	description?: string;
}): Message {
	return new Message({
		message: opts.text ?? "m",
		type: opts.type ?? MessageType.Error,
		target: opts.target,
		description: opts.description,
	});
}

function fireMessageChange(
	model: MessageProcessor,
	newMessages: Message[],
	oldMessages: Message[] = [],
): void {
	// MessageProcessor extends EventProvider; Messaging.updateMessages fires
	// the messageChange event via fireEvent, which is what we replicate here.
	(model as unknown as { fireEvent: (name: string, params: object) => void }).fireEvent(
		"messageChange",
		{ newMessages, oldMessages },
	);
}

// ============================================================
// Module: MessageHandler - attachToModel / detachFromModel
// ============================================================
QUnit.module("MessageHandler - attachToModel / detachFromModel");

QUnit.test("attachToModel subscribes to messageChange", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const model = new MessageProcessorCtor();

	handler.attachToModel(model);

	assert.strictEqual(internals(handler)._modelSubscriptions.size, 1, "One subscription tracked");
	assert.ok(
		internals(handler)._modelSubscriptions.has(model),
		"Subscription keyed by the model instance",
	);

	handler.destroy();
});

QUnit.test(
	"attachToModel with the same model replaces the prior subscription",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		const firstFilter = this.spy(() => true);
		const secondFilter = this.spy(() => true);

		handler.attachToModel(model, { filter: firstFilter });
		handler.attachToModel(model, { filter: secondFilter });

		fireMessageChange(model, [makeMessage({ type: MessageType.Error, text: "boom" })]);

		assert.ok(secondFilter.calledOnce, "Second (current) filter fires");
		assert.ok(firstFilter.notCalled, "First filter no longer fires after re-attach");
		assert.strictEqual(
			internals(handler)._modelSubscriptions.size,
			1,
			"Still exactly one subscription on the model",
		);

		handler.destroy();
	},
);

QUnit.test("attachToModel tracks separate subscriptions per model", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const modelA = new MessageProcessorCtor();
	const modelB = new MessageProcessorCtor();

	handler.attachToModel(modelA);
	handler.attachToModel(modelB);

	assert.strictEqual(
		internals(handler)._modelSubscriptions.size,
		2,
		"Both subscriptions tracked independently",
	);

	handler.destroy();
});

QUnit.test(
	"detachFromModel removes the listener so future events do not dispatch",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		handler.attachToModel(model);
		handler.detachFromModel(model);
		fireMessageChange(model, [makeMessage({ type: MessageType.Error, text: "boom" })]);

		assert.ok(boxStub.notCalled, "No dispatch happens after detachFromModel");
		assert.strictEqual(
			internals(handler)._modelSubscriptions.size,
			0,
			"Subscription entry removed",
		);

		handler.destroy();
	},
);

QUnit.test("detachFromModel on an unattached model is a no-op", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());
	const model = new MessageProcessorCtor();

	handler.detachFromModel(model);

	assert.strictEqual(
		internals(handler)._modelSubscriptions.size,
		0,
		"No subscriptions tracked; no error thrown",
	);

	handler.destroy();
});

QUnit.test(
	"destroy() detaches all subscriptions and stops dispatching",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const modelA = new MessageProcessorCtor();
		const modelB = new MessageProcessorCtor();

		handler.attachToModel(modelA);
		handler.attachToModel(modelB);

		handler.destroy();

		fireMessageChange(modelA, [makeMessage({ text: "boom A" })]);
		fireMessageChange(modelB, [makeMessage({ text: "boom B" })]);

		assert.ok(boxStub.notCalled, "Neither model dispatches after the handler is destroyed");
	},
);

// ============================================================
// Module: MessageHandler - attachToModel message pipeline
// ============================================================
QUnit.module("MessageHandler - attachToModel message pipeline");

QUnit.test(
	"filter returning false suppresses display but keeps the message in the MessageModel",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();
		const msg = makeMessage({ type: MessageType.Error, text: "hidden" });

		handler.attachToModel(model, { filter: () => false });
		fireMessageChange(model, [msg]);

		assert.ok(boxStub.notCalled, "No MessageBox shown when filter denies");
		assert.ok(
			removeStub.notCalled,
			"Message is NOT removed from the MessageModel (filter only gates display)",
		);

		handler.destroy();
	},
);

QUnit.test(
	"transform returning null drops the message and removes it from the MessageModel",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();
		const msg = makeMessage({ type: MessageType.Error, text: "drop me" });

		handler.attachToModel(model, { transform: () => null });
		fireMessageChange(model, [msg]);

		assert.ok(boxStub.notCalled, "No MessageBox shown for a dropped transform");
		assert.ok(removeStub.calledOnce, "Messaging.removeMessages called for transform=null");
		assert.strictEqual(
			removeStub.firstCall.args[0],
			msg,
			"The original message instance is removed",
		);

		handler.destroy();
	},
);

QUnit.test(
	"transform returning a new Message uses the transformed one for display",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "warning");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();
		const original = makeMessage({ type: MessageType.Error, text: "raw" });
		const replacement = makeMessage({ type: MessageType.Warning, text: "nicer" });

		handler.attachToModel(model, { transform: () => replacement });
		fireMessageChange(model, [original]);

		assert.ok(boxStub.calledOnce, "MessageBox called for the transformed severity (Warning)");
		assert.strictEqual(boxStub.firstCall.args[0], "nicer", "Transformed text displayed");

		handler.destroy();
	},
);

QUnit.test(
	"dedupe (default true) drops duplicate {type, text, target} within a single event",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const viewSpy = this.spy(handler, "showMessageView");
		const model = new MessageProcessorCtor();
		const a = makeMessage({ type: MessageType.Error, text: "same", target: "/x" });
		const b = makeMessage({ type: MessageType.Error, text: "same", target: "/x" });

		handler.attachToModel(model);
		fireMessageChange(model, [a, b]);

		assert.strictEqual(boxStub.callCount, 1, "Exactly one display fires");
		assert.ok(
			viewSpy.notCalled,
			"Deduped pair routes through the single-message path, not showMessageView",
		);

		handler.destroy();
	},
);

QUnit.test(
	"dedupe keys include every target, so same-text messages with distinct targets both display",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const viewSpy = this.spy(handler, "showMessageView");
		const model = new MessageProcessorCtor();
		const msgA = new Message({
			message: "Field is required",
			type: MessageType.Error,
			target: "/Orders('1')/Amount",
		});
		const msgB = new Message({
			message: "Field is required",
			type: MessageType.Error,
			target: "/Orders('1')/Quantity",
		});

		handler.attachToModel(model);
		fireMessageChange(model, [msgA, msgB]);

		assert.ok(
			viewSpy.calledOnce,
			"Both messages survive dedupe and route through the batch path",
		);
		const batch = viewSpy.firstCall.args[0] as Message[];
		assert.strictEqual(batch.length, 2, "Both distinct-target messages reach the view");
		assert.ok(boxStub.notCalled, "Single-message path not taken for a genuine batch");

		handler.destroy();
	},
);

QUnit.test(
	"dedupe drops duplicate {type, text, target} across separate events",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		handler.attachToModel(model);
		fireMessageChange(model, [makeMessage({ text: "same", target: "/x" })]);
		fireMessageChange(model, [makeMessage({ text: "same", target: "/x" })]);

		assert.strictEqual(
			boxStub.callCount,
			1,
			"Second event's duplicate is suppressed by dedupe memory",
		);

		handler.destroy();
	},
);

QUnit.test(
	"normalizePunctuation treats 'Foo' and 'Foo.' as the same message",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		handler.attachToModel(model, { normalizePunctuation: true });
		fireMessageChange(model, [makeMessage({ text: "Foo", target: "/x" })]);
		fireMessageChange(model, [makeMessage({ text: "Foo.", target: "/x" })]);

		assert.strictEqual(boxStub.callCount, 1, "Trailing-punctuation variant is deduped");

		handler.destroy();
	},
);

QUnit.test(
	"dedupe=false lets duplicate messages through",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		handler.attachToModel(model, { dedupe: false });
		fireMessageChange(model, [makeMessage({ text: "same", target: "/x" })]);
		fireMessageChange(model, [makeMessage({ text: "same", target: "/x" })]);

		assert.strictEqual(boxStub.callCount, 2, "Both duplicates dispatch when dedupe is off");

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - attachToModel dispatch
// ============================================================
QUnit.module("MessageHandler - attachToModel dispatch");

QUnit.test(
	"single surviving message routes to MessageBox with the resolved backend text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		handler.attachToModel(model);
		fireMessageChange(model, [
			makeMessage({ type: MessageType.Error, text: "Backend-ready text" }),
		]);

		assert.ok(boxStub.calledOnce, "MessageBox.error called");
		assert.strictEqual(
			boxStub.firstCall.args[0],
			"Backend-ready text",
			"Displayed text is the backend-resolved string (no i18n pass)",
		);

		handler.destroy();
	},
);

QUnit.test(
	"displayMode=TOAST routes a single message to MessageToast",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const toastStub = this.stub(MessageToast, "show");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		handler.attachToModel(model, { displayMode: Types.MessageDisplayMode.TOAST });
		fireMessageChange(model, [makeMessage({ type: MessageType.Success, text: "yay" })]);

		assert.ok(toastStub.calledOnce, "MessageToast.show called");
		assert.strictEqual(toastStub.firstCall.args[0], "yay", "Text forwarded to toast");

		handler.destroy();
	},
);

QUnit.test(
	"displayMode=POPOVER does not show a box or toast for a single message",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const toastStub = this.stub(MessageToast, "show");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();

		handler.attachToModel(model, { displayMode: Types.MessageDisplayMode.POPOVER });
		fireMessageChange(model, [makeMessage({ type: MessageType.Error, text: "quiet" })]);

		assert.ok(boxStub.notCalled, "No MessageBox for POPOVER mode");
		assert.ok(toastStub.notCalled, "No MessageToast for POPOVER mode");

		handler.destroy();
	},
);

QUnit.test(
	"multiple surviving messages delegate to showMessageView",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler(makeComponent());
		const viewSpy = this.spy(handler, "showMessageView");
		const model = new MessageProcessorCtor();

		handler.attachToModel(model);
		fireMessageChange(model, [
			makeMessage({ type: MessageType.Error, text: "one" }),
			makeMessage({ type: MessageType.Warning, text: "two" }),
		]);

		assert.ok(viewSpy.calledOnce, "showMessageView called once for a multi-message batch");
		const forwarded = viewSpy.firstCall.args[0] as Message[];
		assert.strictEqual(forwarded.length, 2, "Both messages forwarded");

		handler.destroy();
	},
);

QUnit.test(
	"dispatcher override receives surviving messages and bypasses default display",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const toastStub = this.stub(MessageToast, "show");
		const handler = new MessageHandler(makeComponent());
		const viewSpy = this.spy(handler, "showMessageView");
		const dispatcher = this.spy();
		const model = new MessageProcessorCtor();

		handler.attachToModel(model, { dispatcher });
		fireMessageChange(model, [
			makeMessage({ type: MessageType.Error, text: "one" }),
			makeMessage({ type: MessageType.Warning, text: "two" }),
		]);

		assert.ok(dispatcher.calledOnce, "dispatcher invoked");
		const messages = dispatcher.firstCall.args[0] as Message[];
		assert.strictEqual(messages.length, 2, "All surviving messages forwarded to dispatcher");
		assert.ok(boxStub.notCalled, "Default MessageBox path bypassed");
		assert.ok(toastStub.notCalled, "Default MessageToast path bypassed");
		assert.ok(viewSpy.notCalled, "Default showMessageView path bypassed");

		handler.destroy();
	},
);

QUnit.test(
	"dispatcher is not invoked when no messages survive the pipeline",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler(makeComponent());
		const dispatcher = this.spy();
		const model = new MessageProcessorCtor();

		handler.attachToModel(model, { dispatcher, filter: () => false });
		fireMessageChange(model, [makeMessage({ text: "filtered out" })]);

		assert.ok(dispatcher.notCalled, "dispatcher is skipped when the pipeline produces nothing");

		handler.destroy();
	},
);

QUnit.test(
	"async dispatcher rejection is routed through Log.error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();
		const dispatcher = () => Promise.reject(new Error("dispatcher boom"));

		handler.attachToModel(model, { dispatcher });
		fireMessageChange(model, [makeMessage({ text: "m" })]);

		// One microtask tick is enough: result.catch(fn) on an already-
		// rejected Promise schedules fn as a single microtask, and fn here
		// is the sync _onCallbackRejection helper. (The _whenBundleReady
		// deferred-task test uses two flushes because its chain has an
		// extra .then() hop; ours does not.)
		await Promise.resolve();

		const rejectionCall = logErrorStub
			.getCalls()
			.find((c) => c.args[0] === "Dispatcher callback rejected");
		assert.ok(rejectionCall, "Rejected dispatcher Promise logged via Log.error");
		assert.strictEqual(
			rejectionCall?.args[2],
			"ui5.misc.util.messaging.MessageHandler",
			"Log scoped to MessageHandler component",
		);
		assert.ok(
			typeof rejectionCall?.args[1] === "string" &&
				rejectionCall.args[1].includes("dispatcher boom"),
			"Original error surfaced in the log details (Error.stack includes the message)",
		);

		handler.destroy();
	},
);

QUnit.test(
	"async dispatcher that resolves does not log an error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();
		const dispatched: Message[][] = [];
		const dispatcher = async (messages: Message[]) => {
			dispatched.push(messages);
		};

		handler.attachToModel(model, { dispatcher });
		fireMessageChange(model, [makeMessage({ text: "m" })]);

		// One microtask tick is enough; see the rejection test above.
		await Promise.resolve();

		assert.strictEqual(dispatched.length, 1, "Dispatcher invoked once");
		assert.strictEqual(dispatched[0]?.length, 1, "Dispatcher received the message batch");
		assert.ok(
			logErrorStub.getCalls().every((c) => c.args[0] !== "Dispatcher callback rejected"),
			"No dispatcher-rejection log for a resolved Promise",
		);

		handler.destroy();
	},
);

QUnit.test(
	"sync dispatcher throw is not mis-reported as an async rejection",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler(makeComponent());
		const model = new MessageProcessorCtor();
		const dispatcher = () => {
			throw new Error("sync boom");
		};

		handler.attachToModel(model, { dispatcher });
		// Whether UI5's EventProvider propagates or swallows the sync throw is
		// not part of this library's contract. Wrap defensively so the test
		// passes regardless of framework behavior; the only invariant we own
		// is that the new .catch path does not log a sync throw as an async
		// dispatcher rejection.
		try {
			fireMessageChange(model, [makeMessage({ text: "m" })]);
		} catch {
			// Intentionally absorbed; see comment above.
		}
		assert.ok(
			logErrorStub.getCalls().every((c) => c.args[0] !== "Dispatcher callback rejected"),
			"Sync throw is not mis-reported as an async dispatcher rejection",
		);

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - showMessageView
// ============================================================
QUnit.module("MessageHandler - showMessageView");

QUnit.test("empty array is a no-op", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());

	handler.showMessageView([]);

	assert.strictEqual(
		internals(handler)._activeMessageViewDialog,
		null,
		"No dialog opened for empty input",
	);

	handler.destroy();
});

QUnit.test("_getHardestSeverity returns Error when any message is Error", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());

	const result = internals(handler)._getHardestSeverity([
		makeMessage({ type: MessageType.Information }),
		makeMessage({ type: MessageType.Error }),
		makeMessage({ type: MessageType.Warning }),
	]);

	assert.strictEqual(result, MessageType.Error, "Hardest severity is Error");

	handler.destroy();
});

QUnit.test("_getHardestSeverity returns Warning when no Error is present", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());

	const result = internals(handler)._getHardestSeverity([
		makeMessage({ type: MessageType.Information }),
		makeMessage({ type: MessageType.Warning }),
		makeMessage({ type: MessageType.Success }),
	]);

	assert.strictEqual(result, MessageType.Warning, "Hardest severity is Warning");

	handler.destroy();
});

QUnit.test("_getHardestSeverity returns None for an empty array", (assert: Assert) => {
	const handler = new MessageHandler(makeComponent());

	const result = internals(handler)._getHardestSeverity([]);

	assert.strictEqual(result, MessageType.None, "Empty array returns None");

	handler.destroy();
});

QUnit.test(
	"showMessageView opens a Dialog and tracks it as the active dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Stub open so the dialog does not actually attach to the DOM during tests.
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler(makeComponent());

		handler.showMessageView([
			makeMessage({ type: MessageType.Error, text: "err" }),
			makeMessage({ type: MessageType.Warning, text: "warn" }),
		]);

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Active dialog is tracked");
		assert.strictEqual(
			dialog?.getState(),
			MessageType.Error,
			"Dialog state = hardest severity",
		);

		dialog?.destroy();
		handler.destroy();
	},
);

QUnit.test(
	"showMessageView default title and close label come from the sap.m resource bundle",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler(makeComponent());

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "boom" })]);

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog opened");
		// The sap.m bundle ships MSGBOX_TITLE_ERROR and MSGBOX_CLOSE in every
		// supported locale. With the default (no titleKey/closeLabelKey), the
		// handler resolves both against that bundle rather than hardcoded
		// English. The exact text depends on the test locale, but it must
		// equal whatever sap.m returns for these keys.
		const sapmBundle = Lib.getResourceBundleFor("sap.m") as ResourceBundle | undefined;
		assert.ok(sapmBundle, "sap.m bundle is loaded in the test environment");
		assert.strictEqual(
			dialog?.getTitle(),
			sapmBundle?.getText("MSGBOX_TITLE_ERROR"),
			"Default title comes from sap.m MSGBOX_TITLE_ERROR",
		);
		const closeButton = dialog?.getButtons()[0];
		assert.strictEqual(
			closeButton?.getText(),
			sapmBundle?.getText("MSGBOX_CLOSE"),
			"Default close-button label comes from sap.m MSGBOX_CLOSE",
		);

		dialog?.destroy();
		handler.destroy();
	},
);

QUnit.test(
	"second showMessageView call destroys the first dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler(makeComponent());

		handler.showMessageView([makeMessage({ text: "one" })]);
		const first = internals(handler)._activeMessageViewDialog;
		assert.ok(first, "First dialog tracked");
		const firstDestroySpy = this.spy(first!, "destroy");

		handler.showMessageView([makeMessage({ text: "two" })]);

		assert.ok(firstDestroySpy.calledOnce, "First dialog destroyed when the second opens");
		const second = internals(handler)._activeMessageViewDialog;
		assert.notStrictEqual(second, first, "Active dialog is now the second one");

		second?.destroy();
		handler.destroy();
	},
);

QUnit.test(
	"destroy() while a dialog is open destroys the dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler(makeComponent());

		handler.showMessageView([makeMessage({ text: "hi" })]);
		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog open before destroy");
		const destroySpy = this.spy(dialog!, "destroy");

		handler.destroy();

		assert.ok(destroySpy.calledOnce, "Dialog destroyed as part of handler destroy");
	},
);

QUnit.test(
	"direct call with a single message renders a MessageView, not a MessageBox",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler(makeComponent());

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "solo" })]);

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog tracked for a single-message direct call");
		const view = (dialog!.getContent() as MessageView[])[0];
		const items = view?.getItems() as MessageItem[];
		assert.strictEqual(items?.length, 1, "MessageView carries one MessageItem");
		assert.strictEqual(items?.[0]?.getTitle(), "solo", "MessageItem title is the message text");
		assert.ok(
			boxStub.notCalled,
			"showMessageView does not delegate to MessageBox for a 1-message direct call",
		);

		dialog?.destroy();
		handler.destroy();
	},
);

QUnit.test(
	"onClose receives true when the close button is pressed",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const onClose = this.spy();
		const handler = new MessageHandler(makeComponent());

		handler.showMessageView([makeMessage({ text: "m" })], { onClose });

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog tracked");
		dialog!.getButtons()[0]!.firePress();
		// Synthesize afterClose to drive the handler's close lifecycle
		// without depending on UI5's close animation or DOM attachment.
		dialog!.fireEvent("afterClose", {});

		assert.ok(onClose.calledOnce, "onClose invoked exactly once");
		assert.strictEqual(onClose.firstCall.args[0], true, "onClose received closedByUser=true");
		assert.strictEqual(
			internals(handler)._activeMessageViewDialog,
			null,
			"Active dialog pointer cleared after close",
		);

		handler.destroy();
	},
);

QUnit.test(
	"three-message batch close lifecycle: destroy, clear pointer, fire onClose(true)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const onClose = this.spy();
		const handler = new MessageHandler(makeComponent());

		handler.showMessageView(
			[
				makeMessage({ type: MessageType.Error, text: "e1" }),
				makeMessage({ type: MessageType.Warning, text: "w1" }),
				makeMessage({ type: MessageType.Information, text: "i1" }),
			],
			{ onClose },
		);

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog open with three-message batch");
		const destroySpy = this.spy(dialog!, "destroy");
		const view = (dialog!.getContent() as MessageView[])[0];
		assert.strictEqual(view?.getItems().length, 3, "MessageView carries three MessageItems");

		dialog!.getButtons()[0]!.firePress();
		dialog!.fireEvent("afterClose", {});

		assert.ok(destroySpy.calledOnce, "Dialog destroyed on close");
		assert.strictEqual(
			internals(handler)._activeMessageViewDialog,
			null,
			"Handler's active-dialog pointer cleared",
		);
		assert.ok(onClose.calledOnce, "onClose fired once");
		assert.strictEqual(onClose.firstCall.args[0], true, "onClose received true");

		handler.destroy();
	},
);

QUnit.test(
	"async showMessageView onClose rejection is routed through Log.error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler(makeComponent());
		const onClose = () => Promise.reject(new Error("onClose boom"));

		handler.showMessageView([makeMessage({ text: "m" })], { onClose });

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog tracked");
		dialog!.getButtons()[0]!.firePress();
		dialog!.fireEvent("afterClose", {});

		// One microtask tick is enough: result.catch(fn) on an already-
		// rejected Promise schedules fn as a single microtask, and fn here
		// is the sync _onCallbackRejection helper. (The _whenBundleReady
		// deferred-task test uses two flushes because its chain has an
		// extra .then() hop; ours does not.)
		await Promise.resolve();

		const rejectionCall = logErrorStub
			.getCalls()
			.find((c) => c.args[0] === "ShowMessageView onClose callback rejected");
		assert.ok(rejectionCall, "Rejected onClose Promise logged via Log.error");
		assert.strictEqual(
			rejectionCall?.args[2],
			"ui5.misc.util.messaging.MessageHandler",
			"Log scoped to MessageHandler component",
		);
		assert.ok(
			typeof rejectionCall?.args[1] === "string" &&
				rejectionCall.args[1].includes("onClose boom"),
			"Original error surfaced in the log details (Error.stack includes the message)",
		);

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - confirm
// ============================================================
QUnit.module("MessageHandler - confirm");

// Shape the library passes as the second argument to MessageBox.show. Used
// by tests to read back the captured options without rewriting the cast at
// every call site.
interface ConfirmShowOptions {
	icon: unknown;
	title?: string;
	actions: string[];
	emphasizedAction?: string;
	onClose: (selectedAction: string) => void;
}

const confirmI18n = {
	"msg.q": "Proceed?",
	"title.q": "Please confirm",
	"btn.ok": "OK",
	"btn.cancel": "Cancel",
};

QUnit.test(
	"resolves messageKey, titleKey, and action keys via the i18n bundle before invoking MessageBox.show",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler(makeComponent(confirmI18n));

		handler.confirm({
			messageKey: "msg.q",
			titleKey: "title.q",
			actions: ["btn.ok", "btn.cancel"],
			emphasizedAction: 0,
			onClose: () => undefined,
		});

		await handler.whenReady();
		assert.ok(showStub.calledOnce, "MessageBox.show called exactly once");
		const message = showStub.firstCall.args[0] as string;
		const opts = showStub.firstCall.args[1] as ConfirmShowOptions;
		assert.strictEqual(message, "Proceed?", "messageKey resolved to the bundle text");
		assert.strictEqual(opts.title, "Please confirm", "titleKey resolved to the bundle text");
		assert.deepEqual(
			opts.actions,
			["OK", "Cancel"],
			"action keys resolved in order to the bundle texts",
		);
		assert.strictEqual(
			opts.emphasizedAction,
			"OK",
			"emphasizedAction index translated to the resolved action text",
		);
		assert.strictEqual(
			opts.icon,
			MessageBox.Icon.QUESTION,
			"confirm always uses the QUESTION icon",
		);

		handler.destroy();
	},
);

QUnit.test(
	"sync onClose receives the index of the selected action",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler(makeComponent(confirmI18n));
		const onClose = this.spy();

		handler.confirm({
			messageKey: "msg.q",
			actions: ["btn.ok", "btn.cancel"],
			onClose,
		});

		// confirm() runs synchronously when the bundle is already available
		// (sync-bundle test setup), so MessageBox.show was called inside
		// confirm(); whenReady() is a no-op safety net here.
		await handler.whenReady();
		const opts = showStub.firstCall.args[1] as ConfirmShowOptions;

		opts.onClose("Cancel");

		assert.strictEqual(onClose.callCount, 1, "Sync onClose invoked exactly once");
		assert.strictEqual(
			onClose.firstCall.args[0],
			1,
			"Sync onClose received the index of the selected action",
		);

		handler.destroy();
	},
);

QUnit.test(
	"onClose receives -1 when the dialog is dismissed without selecting an action",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler(makeComponent(confirmI18n));
		const onClose = this.spy();

		handler.confirm({
			messageKey: "msg.q",
			actions: ["btn.ok", "btn.cancel"],
			onClose,
		});

		await handler.whenReady();
		const opts = showStub.firstCall.args[1] as ConfirmShowOptions;

		// MessageBox.show invokes onClose with whatever string the user picked.
		// Dismissing the dialog (Esc, backdrop click) yields a value that does
		// not match any resolved action; indexOf returns -1 and the consumer
		// callback receives -1, the documented "no action selected" sentinel.
		opts.onClose("CLOSE");

		assert.strictEqual(onClose.callCount, 1, "onClose invoked exactly once on dismiss");
		assert.strictEqual(
			onClose.firstCall.args[0],
			-1,
			"Dismissed dialog yields the documented -1 sentinel",
		);

		handler.destroy();
	},
);

QUnit.test(
	"sync onClose does not trigger the async-rejection log path",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler(makeComponent(confirmI18n));

		handler.confirm({
			messageKey: "msg.q",
			actions: ["btn.ok", "btn.cancel"],
			onClose: () => undefined,
		});

		await handler.whenReady();
		const opts = showStub.firstCall.args[1] as ConfirmShowOptions;

		opts.onClose("OK");

		assert.ok(
			logErrorStub.getCalls().every((c) => c.args[0] !== "Confirm onClose callback rejected"),
			"Sync onClose does not trigger the async-rejection log path",
		);

		handler.destroy();
	},
);

QUnit.test(
	"async confirm onClose rejection is routed through Log.error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler(makeComponent(confirmI18n));

		handler.confirm({
			messageKey: "msg.q",
			actions: ["btn.ok", "btn.cancel"],
			onClose: () => Promise.reject(new Error("confirm boom")),
		});

		await handler.whenReady();
		const opts = showStub.firstCall.args[1] as ConfirmShowOptions;

		opts.onClose("OK");

		// One microtask tick is enough: result.catch(fn) on an already-
		// rejected Promise schedules fn as a single microtask, and fn here
		// is the sync _onCallbackRejection helper. (The _whenBundleReady
		// deferred-task test uses two flushes because its chain has an
		// extra .then() hop; ours does not.)
		await Promise.resolve();

		const rejectionCall = logErrorStub
			.getCalls()
			.find((c) => c.args[0] === "Confirm onClose callback rejected");
		assert.ok(rejectionCall, "Rejected confirm onClose Promise logged via Log.error");
		assert.strictEqual(
			rejectionCall?.args[2],
			"ui5.misc.util.messaging.MessageHandler",
			"Log scoped to MessageHandler component",
		);
		assert.ok(
			typeof rejectionCall?.args[1] === "string" &&
				rejectionCall.args[1].includes("confirm boom"),
			"Original error surfaced in the log details (Error.stack includes the message)",
		);

		handler.destroy();
	},
);

QUnit.test(
	"async onClose rejection that resolves after destroy is not logged",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler(makeComponent(confirmI18n));
		// Hold the rejection so we can sequence destroy() before the .catch
		// microtask runs.
		let reject: (error: Error) => void = () => undefined;
		const pending = new Promise<void>((_, r) => {
			reject = r;
		});

		handler.confirm({
			messageKey: "msg.q",
			actions: ["btn.ok", "btn.cancel"],
			onClose: () => pending,
		});

		await handler.whenReady();
		const opts = showStub.firstCall.args[1] as ConfirmShowOptions;

		opts.onClose("OK");
		// Destroy before the consumer's Promise rejects. The .catch should
		// short-circuit on _destroyed and skip the Log.error call.
		handler.destroy();
		reject(new Error("post-destroy boom"));

		// One microtask tick is enough; see the rejection test above.
		await Promise.resolve();

		assert.ok(
			logErrorStub.getCalls().every((c) => c.args[0] !== "Confirm onClose callback rejected"),
			"Post-destroy rejection is suppressed by the destroy guard",
		);
	},
);
