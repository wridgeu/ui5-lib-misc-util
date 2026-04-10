sap.ui.define(
	[
		"ui5/misc/util/messaging/MessageHandler",
		"ui5/misc/util/messaging/types",
		"sap/m/MessageBox",
		"sap/m/MessageToast",
		"sap/ui/core/Messaging",
		"sap/ui/core/message/MessageType",
		"sap/base/Log",
	],
	(
		MessageHandler: typeof import("ui5/misc/util/messaging/MessageHandler").default,
		Types: typeof import("ui5/misc/util/messaging/types"),
		MessageBox: typeof import("sap/m/MessageBox").default,
		MessageToast: typeof import("sap/m/MessageToast").default,
		Messaging: typeof import("sap/ui/core/Messaging").default,
		MessageType: typeof import("sap/ui/core/message/MessageType").default,
		Log: typeof import("sap/base/Log").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		type Component = import("sap/ui/core/Component").default;
		type ResourceBundle = import("sap/base/i18n/ResourceBundle").default;
		type Message = import("sap/ui/core/message/Message").default;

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
			resourceBundle?: ResourceBundle;
			ownMessages: Set<Message>;
			parseI18nBinding(binding: string | undefined): string | undefined;
			categorizeHttpError(error: { status?: number; statusCode?: number }): string;
			resolveText(key: string | undefined, args?: string[]): string;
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

		// ---------------------------------------------------------------------------
		// Module loading
		// ---------------------------------------------------------------------------

		module("MessageHandler - module loading", () => {
			test("MessageHandler module is loadable", (assert) => {
				assert.ok(MessageHandler, "MessageHandler class is defined");
			});

			test("types module is loadable", (assert) => {
				assert.ok(Types.ErrorCategory, "ErrorCategory enum is defined");
				assert.ok(Types.MessageDisplayMode, "MessageDisplayMode enum is defined");
				assert.ok(Types.MessageType, "MessageType re-export is available");
			});
		});

		// ---------------------------------------------------------------------------
		// i18n binding parsing
		// ---------------------------------------------------------------------------

		module("MessageHandler - parseI18nBinding", () => {
			test("extracts key from {i18n>my.key} binding syntax", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const result = internals(handler).parseI18nBinding("{i18n>my.key}");
				assert.strictEqual(result, "my.key", "Key extracted from i18n binding");
				handler.destroy();
			});

			test("passes through plain keys unchanged", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const result = internals(handler).parseI18nBinding("some.plain.key");
				assert.strictEqual(result, "some.plain.key", "Plain key returned as-is");
				handler.destroy();
			});

			test("returns undefined for undefined input", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const result = internals(handler).parseI18nBinding(undefined);
				assert.strictEqual(result, undefined, "undefined input returns undefined");
				handler.destroy();
			});
		});

		// ---------------------------------------------------------------------------
		// Error categorization
		// ---------------------------------------------------------------------------

		module("MessageHandler - error categorization", () => {
			const { ErrorCategory } = Types;

			function categorize(status: number | undefined) {
				const handler = new MessageHandler(makeComponent());
				const error = { status, message: "test" };
				const result = internals(handler).categorizeHttpError(error);
				handler.destroy();
				return result;
			}

			test("status 0 maps to NETWORK", (assert) => {
				assert.strictEqual(categorize(0), ErrorCategory.NETWORK);
			});

			test("undefined status maps to NETWORK", (assert) => {
				assert.strictEqual(categorize(undefined), ErrorCategory.NETWORK);
			});

			test("status 401 maps to AUTHENTICATION", (assert) => {
				assert.strictEqual(categorize(401), ErrorCategory.AUTHENTICATION);
			});

			test("status 403 maps to AUTHORIZATION", (assert) => {
				assert.strictEqual(categorize(403), ErrorCategory.AUTHORIZATION);
			});

			test("status 404 maps to NOT_FOUND", (assert) => {
				assert.strictEqual(categorize(404), ErrorCategory.NOT_FOUND);
			});

			test("status 422 maps to VALIDATION", (assert) => {
				assert.strictEqual(categorize(422), ErrorCategory.VALIDATION);
			});

			test("status 400 maps to BUSINESS_LOGIC", (assert) => {
				assert.strictEqual(categorize(400), ErrorCategory.BUSINESS_LOGIC);
			});

			test("status 409 maps to BUSINESS_LOGIC", (assert) => {
				assert.strictEqual(categorize(409), ErrorCategory.BUSINESS_LOGIC);
			});

			test("status 500 maps to TECHNICAL", (assert) => {
				assert.strictEqual(categorize(500), ErrorCategory.TECHNICAL);
			});

			test("status 503 maps to TECHNICAL", (assert) => {
				assert.strictEqual(categorize(503), ErrorCategory.TECHNICAL);
			});

			test("statusCode property is also checked", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const error = { statusCode: 404, message: "test" };
				const result = internals(handler).categorizeHttpError(error);
				handler.destroy();
				assert.strictEqual(result, ErrorCategory.NOT_FOUND, "statusCode fallback works");
			});
		});

		// ---------------------------------------------------------------------------
		// getMessageModel
		// ---------------------------------------------------------------------------

		module("MessageHandler - getMessageModel", () => {
			test("returns a MessageModel instance", (assert) => {
				const handler = new MessageHandler(makeComponent());
				const model = handler.getMessageModel();
				assert.ok(model, "getMessageModel returns a value");
				assert.ok(
					typeof model.getObject === "function",
					"Returned model has getObject method (is a Model)",
				);
				handler.destroy();
			});
		});

		// ---------------------------------------------------------------------------
		// Component-scoped independence
		// ---------------------------------------------------------------------------

		module("MessageHandler - component-scoped independence", () => {
			test("two instances are independent (not singleton)", (assert) => {
				const handler1 = new MessageHandler(makeComponent({ "msg.key": "Hello" }));
				const handler2 = new MessageHandler(makeComponent({ "msg.key": "World" }));

				assert.notStrictEqual(handler1, handler2, "Different instances");

				// Each handler uses its own resourceBundle
				const text1 = internals(handler1).resolveText("msg.key");
				const text2 = internals(handler2).resolveText("msg.key");

				assert.strictEqual(text1, "Hello", "Handler 1 resolves from its own bundle");
				assert.strictEqual(text2, "World", "Handler 2 resolves from its own bundle");

				handler1.destroy();
				handler2.destroy();
			});

			test("destroy completes without error", (assert) => {
				const handler = new MessageHandler(makeComponent());
				handler.destroy();
				assert.ok(true, "destroy completes");
			});
		});

		// ---------------------------------------------------------------------------
		// show() - display mode routing
		// ---------------------------------------------------------------------------

		module("MessageHandler - show() display modes", {
			beforeEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox = sinon.createSandbox();
			},
			afterEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox.restore();
			},
		});

		test("show() in TOAST mode calls MessageToast.show with resolved text", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const toastStub = this.sandbox.stub(MessageToast, "show");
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
		});

		test("show() in BOX mode for Error calls MessageBox.error", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const errorStub = this.sandbox.stub(MessageBox, "error");
			const handler = new MessageHandler(makeComponent({ "msg.err": "Boom" }));

			handler.show({
				type: MessageType.Error,
				messageKey: "msg.err",
				displayMode: Types.MessageDisplayMode.BOX,
			});

			assert.ok(errorStub.calledOnce, "MessageBox.error called once");
			assert.strictEqual(errorStub.firstCall.args[0], "Boom", "Resolved text passed");

			handler.destroy();
		});

		test("show() in BOX mode defaults to information for Information type", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const infoStub = this.sandbox.stub(MessageBox, "information");
			const handler = new MessageHandler(makeComponent({ "msg.info": "Just so you know" }));

			handler.show({
				type: MessageType.Information,
				messageKey: "msg.info",
				displayMode: Types.MessageDisplayMode.BOX,
			});

			assert.ok(infoStub.calledOnce, "MessageBox.information called once");

			handler.destroy();
		});

		test("show() in BOX mode for Warning calls MessageBox.warning", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const warnStub = this.sandbox.stub(MessageBox, "warning");
			const handler = new MessageHandler(makeComponent({ "msg.warn": "Careful" }));

			handler.show({
				type: MessageType.Warning,
				messageKey: "msg.warn",
				displayMode: Types.MessageDisplayMode.BOX,
			});

			assert.ok(warnStub.calledOnce, "MessageBox.warning called once");
			assert.strictEqual(warnStub.firstCall.args[0], "Careful");

			handler.destroy();
		});

		test("show() in BOX mode for Success calls MessageBox.success", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const successStub = this.sandbox.stub(MessageBox, "success");
			const handler = new MessageHandler(makeComponent({ "msg.ok": "Saved" }));

			handler.show({
				type: MessageType.Success,
				messageKey: "msg.ok",
				displayMode: Types.MessageDisplayMode.BOX,
			});

			assert.ok(successStub.calledOnce, "MessageBox.success called once");

			handler.destroy();
		});

		test("show() in POPOVER mode adds a message via Messaging.addMessages", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const addStub = this.sandbox.stub(Messaging, "addMessages");
			const handler = new MessageHandler(makeComponent({ "msg.popover": "Popover text" }));

			handler.show({
				type: MessageType.Error,
				messageKey: "msg.popover",
				displayMode: Types.MessageDisplayMode.POPOVER,
			});

			assert.ok(addStub.calledOnce, "Messaging.addMessages called once");
			const addedMessage = addStub.firstCall.args[0] as Message;
			assert.strictEqual(
				addedMessage.getMessage(),
				"Popover text",
				"Message has resolved text",
			);
			assert.strictEqual(addedMessage.getType(), MessageType.Error, "Message type is Error");

			handler.destroy();
		});

		test("show() with persist=true adds a persistent message in addition to display", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const addStub = this.sandbox.stub(Messaging, "addMessages");
			this.sandbox.stub(MessageBox, "error");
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
		});

		// ---------------------------------------------------------------------------
		// show*() convenience delegation
		// ---------------------------------------------------------------------------

		module("MessageHandler - show* delegation", {
			beforeEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox = sinon.createSandbox();
			},
			afterEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox.restore();
			},
		});

		test("showError() delegates to show() with Error type and BOX default", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const handler = new MessageHandler(makeComponent());
			const showSpy = this.sandbox.spy(handler, "show");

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
		});

		test("showError() logs stack when an error object is provided", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const loggerErrorSpy = this.sandbox.spy(
				Log.getLogger("ui5.misc.util.messaging.MessageHandler"),
				"error",
			);
			const handler = new MessageHandler(makeComponent());
			this.sandbox.stub(handler, "show");

			const err = new Error("boom");
			handler.showError("msg.err", { error: err });

			assert.ok(loggerErrorSpy.called, "logger.error was called");

			handler.destroy();
		});

		test("showWarning() delegates to show() with Warning type and BOX default", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const handler = new MessageHandler(makeComponent());
			const showSpy = this.sandbox.spy(handler, "show");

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
		});

		test("showSuccess() delegates to show() with Success type and TOAST default", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const handler = new MessageHandler(makeComponent());
			const showSpy = this.sandbox.spy(handler, "show");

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
		});

		test("showInfo() delegates to show() with Information type and TOAST default", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const handler = new MessageHandler(makeComponent());
			const showSpy = this.sandbox.spy(handler, "show");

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
		});

		test("show* methods forward titleKey, messageArgs, persist, group, descriptionKey", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const handler = new MessageHandler(makeComponent());
			const showSpy = this.sandbox.spy(handler, "show");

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
		});

		// ---------------------------------------------------------------------------
		// initResourceBundle regression: promise rejection handling
		// ---------------------------------------------------------------------------

		module("MessageHandler - initResourceBundle", {
			beforeEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox = sinon.createSandbox();
			},
			afterEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox.restore();
			},
		});

		test("catches rejected ResourceBundle promise without unhandled rejection", async function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const loggerErrorSpy = this.sandbox.spy(
				Log.getLogger("ui5.misc.util.messaging.MessageHandler"),
				"error",
			);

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

			assert.ok(
				loggerErrorSpy.calledWith("Failed to load i18n ResourceBundle"),
				"Error logged for rejected ResourceBundle promise",
			);
			assert.strictEqual(
				internals(handler).resourceBundle,
				undefined,
				"resourceBundle remains undefined after rejection",
			);

			handler.destroy();
		});

		test("accepts a synchronously-returned ResourceBundle", (assert) => {
			const bundle: MockResourceBundle = { getText: (k: string) => `T:${k}` };
			const mockComponent = asComponent({
				getModel: (name: string) =>
					name === "i18n" ? { getResourceBundle: () => bundle } : undefined,
			});

			const handler = new MessageHandler(mockComponent);
			assert.strictEqual(
				internals(handler).resourceBundle,
				bundle as unknown as ResourceBundle,
				"Bundle assigned synchronously",
			);

			handler.destroy();
		});

		test("resolves bundle when getResourceBundle returns a fulfilled promise", async (assert) => {
			const bundle: MockResourceBundle = { getText: (k: string) => `P:${k}` };
			const mockComponent = asComponent({
				getModel: (name: string) =>
					name === "i18n"
						? { getResourceBundle: () => Promise.resolve(bundle) }
						: undefined,
			});

			const handler = new MessageHandler(mockComponent);

			await new Promise((resolve) => setTimeout(resolve, 0));

			assert.strictEqual(
				internals(handler).resourceBundle,
				bundle as unknown as ResourceBundle,
				"Bundle assigned after promise resolves",
			);

			handler.destroy();
		});

		// ---------------------------------------------------------------------------
		// addMessage / removeMessages / clearMessages
		// ---------------------------------------------------------------------------

		module("MessageHandler - messaging service interactions", {
			beforeEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox = sinon.createSandbox();
			},
			afterEach(this: { sandbox: sinon.SinonSandbox }) {
				this.sandbox.restore();
			},
		});

		test("addMessage creates a Message and calls Messaging.addMessages", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const addStub = this.sandbox.stub(Messaging, "addMessages");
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
			assert.strictEqual(msg.getTarget(), "/path", "Target forwarded");
			assert.strictEqual(msg.getPersistent(), true, "Persistent flag forwarded");
			assert.strictEqual(
				internals(handler).ownMessages.size,
				1,
				"Message tracked in ownMessages",
			);

			handler.destroy();
		});

		test("removeMessages removes a single message from Messaging and ownMessages", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			this.sandbox.stub(Messaging, "addMessages");
			const removeStub = this.sandbox.stub(Messaging, "removeMessages");
			const handler = new MessageHandler(makeComponent({ "msg.key": "Hi" }));

			const msg = handler.addMessage({
				type: MessageType.Information,
				messageKey: "msg.key",
			});

			handler.removeMessages(msg);

			assert.ok(removeStub.calledOnce, "Messaging.removeMessages called");
			assert.strictEqual(removeStub.firstCall.args[0], msg, "Correct message forwarded");
			assert.strictEqual(
				internals(handler).ownMessages.size,
				0,
				"Message removed from ownMessages",
			);

			handler.destroy();
		});

		test("removeMessages removes an array of messages", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			this.sandbox.stub(Messaging, "addMessages");
			const removeStub = this.sandbox.stub(Messaging, "removeMessages");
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
				internals(handler).ownMessages.size,
				0,
				"Both messages removed from ownMessages",
			);

			handler.destroy();
		});

		test("clearMessages removes only messages created by this instance", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			this.sandbox.stub(Messaging, "addMessages");
			const removeStub = this.sandbox.stub(Messaging, "removeMessages");
			const handler = new MessageHandler(makeComponent({ "msg.key": "Hi" }));

			handler.addMessage({ type: MessageType.Information, messageKey: "msg.key" });
			handler.addMessage({ type: MessageType.Warning, messageKey: "msg.key" });

			handler.clearMessages();

			assert.ok(removeStub.calledOnce, "Messaging.removeMessages called once");
			const removedArg = removeStub.firstCall.args[0];
			assert.ok(Array.isArray(removedArg), "Called with array of own messages");
			assert.strictEqual((removedArg as unknown[]).length, 2, "All own messages included");
			assert.strictEqual(internals(handler).ownMessages.size, 0, "ownMessages cleared");

			handler.destroy();
		});

		test("clearMessages is a no-op when no own messages exist", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			const removeStub = this.sandbox.stub(Messaging, "removeMessages");
			const handler = new MessageHandler(makeComponent());

			handler.clearMessages();

			assert.ok(
				removeStub.notCalled,
				"Messaging.removeMessages not called when no own messages",
			);

			handler.destroy();
		});

		test("destroy clears own messages via clearMessages", function (this: {
			sandbox: sinon.SinonSandbox;
		}, assert) {
			this.sandbox.stub(Messaging, "addMessages");
			const removeStub = this.sandbox.stub(Messaging, "removeMessages");
			const handler = new MessageHandler(makeComponent({ "msg.key": "Hi" }));

			handler.addMessage({ type: MessageType.Information, messageKey: "msg.key" });

			handler.destroy();

			assert.ok(
				removeStub.calledOnce,
				"Messaging.removeMessages called during destroy to clean up own messages",
			);
		});
	},
);
