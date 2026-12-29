import Log from "sap/base/Log";
import Dialog from "sap/m/Dialog";
import InstanceManager from "sap/m/InstanceManager";
import MessageBox from "sap/m/MessageBox";
import MessageToast from "sap/m/MessageToast";
import type MessageView from "sap/m/MessageView";
import Device from "sap/ui/Device";
import Lib from "sap/ui/core/Lib";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import MessageProcessor from "sap/ui/core/message/MessageProcessor";
import MessageType from "sap/ui/core/message/MessageType";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageHandler, {
	ErrorCategory,
	MessageDisplayMode,
	MessageType as MessageTypeExport,
	type AttachOptions,
	type HttpError,
	type HttpErrorCategorizer,
	type HttpErrorCategory,
	type ShowOnClose,
} from "ui5/misc/util/messaging/MessageHandler";

// ---------------------------------------------------------------------------
// Typed mock shapes and accessors for MessageHandler tests.
// ---------------------------------------------------------------------------

interface ModelSubscriptionShape {
	handler: (...args: unknown[]) => void;
	options: AttachOptions;
	keyByOriginal: Map<Message, string>;
}

interface MessageHandlerInternals {
	_modelSubscriptions: Map<MessageProcessor, ModelSubscriptionShape>;
	_liveBinding: { hasListeners(name: string): boolean } | null;
	_activeMessageViewDialog: Dialog | null;
	_openBoxIds: Set<string>;
	_categorize(
		error: { status?: number | string; statusCode?: number | string },
		status: number | undefined,
	): HttpErrorCategory;
	_getHardestSeverity(messages: Message[]): string;
	_dedupeKey(message: Message, normalizePunctuation: boolean): string;
}

/**
 * Stubs `Messaging.addMessages` / `removeMessages` / `getMessageModel` to a
 * shared in-memory message list keyed off this MessageProcessor scope, so
 * tests can exercise the per-processor query path inside `clearMessages()`
 * without writing to the real global MessageModel.
 */
function stubMessagingScope(sandbox: sinon.SinonSandbox): {
	messages: Message[];
	addStub: sinon.SinonStub;
	removeStub: sinon.SinonStub;
} {
	const messages: Message[] = [];
	const addStub = sandbox.stub(Messaging, "addMessages").callsFake((m: Message | Message[]) => {
		if (Array.isArray(m)) messages.push(...m);
		else messages.push(m);
	});
	const removeStub = sandbox
		.stub(Messaging, "removeMessages")
		.callsFake((m: Message | Message[]) => {
			const toRemove = Array.isArray(m) ? m : [m];
			for (const msg of toRemove) {
				const idx = messages.indexOf(msg);
				if (idx >= 0) messages.splice(idx, 1);
			}
		});
	// Stub getProperty on the REAL message model so clearMessages's query
	// reads our in-memory list, without replacing getMessageModel itself
	// (which would also break the destroy-driven _updateMessageModel call
	// that needs the real setData).
	const realModel = Messaging.getMessageModel();
	sandbox
		.stub(realModel, "getProperty")
		.callsFake((path: string) => (path === "/" ? messages : null));
	return { messages, addStub, removeStub };
}

const internals = (h: InstanceType<typeof MessageHandler>) =>
	h as unknown as MessageHandlerInternals;

// ============================================================
// Module: MessageHandler - exported runtime enums
// ============================================================
QUnit.module("MessageHandler - exported runtime enums");

QUnit.test("the MessageType re-export is UI5's MessageType enum", (assert: Assert) => {
	assert.strictEqual(MessageTypeExport, MessageType, "re-exported at runtime, not type-only");
});

// ============================================================
// Module: MessageHandler - error categorization
// ============================================================
QUnit.module("MessageHandler - error categorization");

function categorize(status: number | undefined) {
	const handler = new MessageHandler();
	const error = { status, message: "test" };
	const result = internals(handler)._categorize(error, status).category;
	handler.destroy();
	return result;
}

QUnit.test("maps HTTP status codes to ErrorCategory buckets", (assert: Assert) => {
	const cases: [number | undefined, string, string][] = [
		[0, ErrorCategory.Network, "status 0 -> NETWORK"],
		[undefined, ErrorCategory.Network, "undefined status -> NETWORK"],
		[401, ErrorCategory.Authentication, "401 -> AUTHENTICATION"],
		[403, ErrorCategory.Authorization, "403 -> AUTHORIZATION"],
		[404, ErrorCategory.NotFound, "404 -> NOT_FOUND"],
		[422, ErrorCategory.Validation, "422 -> VALIDATION"],
		[400, ErrorCategory.BusinessLogic, "400 -> BUSINESS_LOGIC"],
		[409, ErrorCategory.BusinessLogic, "409 -> BUSINESS_LOGIC"],
		[500, ErrorCategory.Technical, "500 -> TECHNICAL"],
		[503, ErrorCategory.Technical, "503 -> TECHNICAL"],
		[600, ErrorCategory.Unknown, "600 -> UNKNOWN"],
	];
	for (const [status, expected, msg] of cases) {
		assert.strictEqual(categorize(status), expected, msg);
	}
});

// ============================================================
// Module: MessageHandler - HTTP categorize seam
// ============================================================
QUnit.module("MessageHandler - HTTP categorize seam");

QUnit.test(
	"constructor categorize option is invoked with (error, status) and its result drives routing",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warnStub = this.stub(MessageBox, "warning");
		const categorizer = this.spy(
			(_error: HttpError, _status: number | undefined): HttpErrorCategory => ({
				category: ErrorCategory.Validation,
				type: MessageType.Warning,
				displayMode: MessageDisplayMode.Box,
				displayTitle: "Custom Title",
			}),
		);
		const handler = new MessageHandler({ categorize: categorizer });
		const error = { status: 422, message: "validation failed" } as HttpError;

		handler.handleHttpError(error, "Input invalid", { logToConsole: false });

		assert.ok(categorizer.calledOnce, "categorizer invoked once");
		assert.strictEqual(categorizer.firstCall.args[0], error, "error forwarded");
		assert.strictEqual(
			categorizer.firstCall.args[1],
			422,
			"status extracted from error.status",
		);
		assert.ok(warnStub.calledOnce, "Warning MessageBox used per categorizer.type");
		assert.strictEqual(warnStub.firstCall.args[0], "Input invalid", "Text forwarded verbatim");
		const boxOpts = warnStub.firstCall.args[1] as { title?: string };
		assert.strictEqual(
			boxOpts.title,
			"Custom Title",
			"displayTitle forwarded as MessageBox title",
		);

		handler.destroy();
	},
);

QUnit.test(
	"setCategorize swaps the categorizer at runtime",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const errorStub = this.stub(MessageBox, "error");
		const infoStub = this.stub(MessageBox, "information");
		const handler = new MessageHandler();

		// Default: status 500 -> Error + BOX -> MessageBox.error.
		handler.handleHttpError({ status: 500, message: "boom" } as HttpError, "Server down", {
			logToConsole: false,
		});
		assert.strictEqual(
			errorStub.callCount,
			1,
			"Default categorizer routes 500 to MessageBox.error",
		);

		// Swap in a categorizer that forces Information + BOX for any status.
		handler.setCategorize(() => ({
			category: ErrorCategory.Technical,
			type: MessageType.Information,
			displayMode: MessageDisplayMode.Box,
		}));
		handler.handleHttpError({ status: 500, message: "boom" } as HttpError, "Server down", {
			logToConsole: false,
		});
		assert.strictEqual(
			infoStub.callCount,
			1,
			"Swapped categorizer routes 500 to MessageBox.information",
		);
		assert.strictEqual(errorStub.callCount, 1, "MessageBox.error not called again after swap");

		// Reset to default.
		handler.setCategorize(undefined);
		handler.handleHttpError({ status: 500, message: "boom" } as HttpError, "Server down", {
			logToConsole: false,
		});
		assert.strictEqual(errorStub.callCount, 2, "Passing undefined restores the default");

		handler.destroy();
	},
);

QUnit.test(
	"per-call HttpErrorOptions overrides win over the categorizer result",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const toastStub = this.stub(MessageToast, "show");
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler({
			categorize: () => ({
				category: ErrorCategory.Technical,
				type: MessageType.Error,
				displayMode: MessageDisplayMode.Box,
			}),
		});

		handler.handleHttpError({ status: 500, message: "boom" } as HttpError, "Server down", {
			displayMode: MessageDisplayMode.Toast,
			logToConsole: false,
		});

		assert.ok(toastStub.calledOnce, "Per-call TOAST wins over categorizer BOX");
		assert.ok(boxStub.notCalled, "MessageBox.error not invoked when displayMode is overridden");
		assert.strictEqual(toastStub.firstCall.args[0], "Server down", "Text forwarded verbatim");

		handler.destroy();
	},
);

QUnit.test(
	"handleHttpError coerces string statusCode (V2 batched-response shape) before categorizing",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "error");
		const categorizer = this.spy(
			(_error: HttpError, _status: number | undefined): HttpErrorCategory => ({
				category: ErrorCategory.NotFound,
				type: MessageType.Error,
				displayMode: MessageDisplayMode.Box,
			}),
		);
		const handler = new MessageHandler({ categorize: categorizer });

		// V2 ODataModel batched-response errors carry statusCode as a string;
		// non-batched and aborts give a number. The categorizer must see a
		// number so its === / >= checks behave uniformly.
		handler.handleHttpError({ statusCode: "404", message: "not found" } as HttpError, "x", {
			logToConsole: false,
		});

		assert.strictEqual(
			categorizer.firstCall.args[1],
			404,
			"string '404' coerced to number 404",
		);

		handler.destroy();
	},
);

QUnit.test(
	"handleHttpError default categorizer maps numeric-string status into the specific bucket",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "error");
		const logSpy = this.spy(Log, "error");
		const handler = new MessageHandler();

		// Pin the boundary cases that the explicit-bucket coercion must catch:
		// without `Number(status)`, '404' slips past `=== 404` and falls into
		// BUSINESS_LOGIC via the `>= 400 && < 500` branch, and '500' falls into
		// TECHNICAL via the relational branch. Both must hit the explicit
		// bucket.
		handler.handleHttpError({ statusCode: "404" } as HttpError, "Not found");
		handler.handleHttpError({ status: "401" } as HttpError, "Auth");
		handler.handleHttpError({ status: "500" } as HttpError, "Server");

		assert.ok(String(logSpy.getCall(0).args[0]).includes("[NotFound]"), "'404' -> NOT_FOUND");
		assert.ok(
			String(logSpy.getCall(1).args[0]).includes("[Authentication]"),
			"'401' -> AUTHENTICATION",
		);
		assert.ok(String(logSpy.getCall(2).args[0]).includes("[Technical]"), "'500' -> TECHNICAL");

		handler.destroy();
	},
);

QUnit.test(
	"handleHttpError unparseable status falls into UNKNOWN and preserves the raw value in the log",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "error");
		const logSpy = this.spy(Log, "error");
		const handler = new MessageHandler();

		handler.handleHttpError({ status: "abc" } as HttpError, "Garbage");

		const logArg = String(logSpy.firstCall.args[0]);
		assert.ok(logArg.includes("[Unknown]"), `expected UNKNOWN; got: ${logArg}`);
		assert.ok(logArg.includes("status: abc"), `raw status preserved; got: ${logArg}`);

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - getMessageModel
// ============================================================
QUnit.module("MessageHandler - getMessageModel");

QUnit.test("returns the global Messaging MessageModel", (assert: Assert) => {
	const handler = new MessageHandler();
	assert.strictEqual(
		handler.getMessageModel(),
		Messaging.getMessageModel(),
		"returns the global Messaging MessageModel",
	);
	handler.destroy();
});

// ============================================================
// Module: MessageHandler - show() display modes
// ============================================================
QUnit.module("MessageHandler - show() display modes");

QUnit.test(
	"show() in TOAST mode calls MessageToast.show with the verbatim text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const toastStub = this.stub(MessageToast, "show");
		const handler = new MessageHandler();

		handler.show({
			type: MessageType.Information,
			text: "Hello world",
			displayMode: MessageDisplayMode.Toast,
		});

		assert.ok(toastStub.calledOnce, "MessageToast.show called once");
		assert.strictEqual(
			toastStub.firstCall.args[0],
			"Hello world",
			"Text passed verbatim to MessageToast.show",
		);

		handler.destroy();
	},
);

QUnit.test(
	"show() in BOX mode for Error calls MessageBox.error",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const errorStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();

		handler.show({
			type: MessageType.Error,
			text: "Boom",
			displayMode: MessageDisplayMode.Box,
		});

		assert.ok(errorStub.calledOnce, "MessageBox.error called once");
		assert.strictEqual(errorStub.firstCall.args[0], "Boom", "Text passed verbatim");

		handler.destroy();
	},
);

QUnit.test(
	"show() in BOX mode defaults to information for Information type",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const infoStub = this.stub(MessageBox, "information");
		const handler = new MessageHandler();

		handler.show({
			type: MessageType.Information,
			text: "Just so you know",
			displayMode: MessageDisplayMode.Box,
		});

		assert.ok(infoStub.calledOnce, "MessageBox.information called once");

		handler.destroy();
	},
);

QUnit.test(
	"show() in BOX mode for Warning calls MessageBox.warning",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warnStub = this.stub(MessageBox, "warning");
		const handler = new MessageHandler();

		handler.show({
			type: MessageType.Warning,
			text: "Careful",
			displayMode: MessageDisplayMode.Box,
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
		const handler = new MessageHandler();

		handler.show({
			type: MessageType.Success,
			text: "Saved",
			displayMode: MessageDisplayMode.Box,
		});

		assert.ok(successStub.calledOnce, "MessageBox.success called once");

		handler.destroy();
	},
);

QUnit.test(
	"show() in POPOVER mode adds a message via Messaging.addMessages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const addStub = this.stub(Messaging, "addMessages");
		const handler = new MessageHandler();

		handler.show({
			type: MessageType.Error,
			text: "Popover text",
			displayMode: MessageDisplayMode.Popover,
		});

		assert.ok(addStub.calledOnce, "Messaging.addMessages called once");
		const addedMessage = addStub.firstCall.args[0] as Message;
		assert.strictEqual(addedMessage.getMessage(), "Popover text", "Message has verbatim text");
		assert.strictEqual(addedMessage.getType(), MessageType.Error, "Message type is Error");

		handler.destroy();
	},
);

QUnit.test(
	"show() with persist=true adds a persistent message in addition to display",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const addStub = this.stub(Messaging, "addMessages");
		this.stub(MessageBox, "error");
		const handler = new MessageHandler();

		handler.show({
			type: MessageType.Error,
			text: "Persistent",
			displayMode: MessageDisplayMode.Box,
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
		const handler = new MessageHandler();
		const showSpy = this.spy(handler, "show");

		handler.showError("Save failed");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Error, "type is Error");
		assert.strictEqual(opts.text, "Save failed", "text forwarded verbatim");
		assert.strictEqual(opts.displayMode, MessageDisplayMode.Box, "default displayMode is BOX");

		handler.destroy();
	},
);

QUnit.test(
	"showError() forwards an Error instance to Log.error directly",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler();
		this.stub(handler, "show");

		const err = new Error("boom");
		handler.showError("Save failed", { error: err });

		const call = logErrorStub
			.getCalls()
			.find(
				(c) =>
					typeof c.args[0] === "string" && (c.args[0] as string).includes("Save failed"),
			);
		assert.ok(call, "Log.error called with the message text in the log message");
		assert.strictEqual(
			call?.args[1],
			err,
			"Error object is forwarded as vDetails so UI5 prints the source-mapped stack",
		);
		assert.strictEqual(
			call?.args[2],
			"ui5.misc.util.messaging.MessageHandler",
			"Log.error called with the component name as the third argument",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showError() serializes a non-Error error payload as JSON",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler();
		this.stub(handler, "show");

		const odataLikeRejection = {
			statusCode: 400,
			message: "Cannot confirm tasks of locked order 1000091",
		};
		handler.showError("Confirm failed", { error: odataLikeRejection });

		const call = logErrorStub
			.getCalls()
			.find(
				(c) =>
					typeof c.args[0] === "string" &&
					(c.args[0] as string).includes("Confirm failed"),
			);
		assert.ok(call, "Log.error called with the message text");
		assert.strictEqual(
			call?.args[1],
			JSON.stringify(odataLikeRejection),
			"non-Error payload is logged as JSON, not '[object Object]'",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showError() falls back to String(err) when JSON.stringify throws (circular)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler();
		this.stub(handler, "show");

		const circular: Record<string, unknown> = { code: "X" };
		circular.self = circular;
		handler.showError("Boom", { error: circular });

		const call = logErrorStub
			.getCalls()
			.find((c) => typeof c.args[0] === "string" && (c.args[0] as string).includes("Boom"));
		assert.ok(call, "Log.error called with the message text");
		assert.strictEqual(
			call?.args[1],
			String(circular),
			"circular payload falls back to String(err) without throwing",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showWarning() delegates to show() with Warning type and BOX default",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const showSpy = this.spy(handler, "show");

		handler.showWarning("Careful");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Warning, "type is Warning");
		assert.strictEqual(opts.displayMode, MessageDisplayMode.Box, "default displayMode is BOX");

		handler.destroy();
	},
);

QUnit.test(
	"showSuccess() delegates to show() with Success type and TOAST default",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const showSpy = this.spy(handler, "show");

		handler.showSuccess("Saved");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Success, "type is Success");
		assert.strictEqual(
			opts.displayMode,
			MessageDisplayMode.Toast,
			"default displayMode is TOAST",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showInfo() delegates to show() with Information type and TOAST default",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const showSpy = this.spy(handler, "show");

		handler.showInfo("Hint");

		assert.ok(showSpy.calledOnce, "show() called once");
		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.type, MessageType.Information, "type is Information");
		assert.strictEqual(
			opts.displayMode,
			MessageDisplayMode.Toast,
			"default displayMode is TOAST",
		);

		handler.destroy();
	},
);

QUnit.test(
	"show* methods forward title, persist, description, displayMode",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const showSpy = this.spy(handler, "show");

		handler.showWarning("Careful", {
			title: "Warning",
			persist: true,
			description: "More detail",
			displayMode: MessageDisplayMode.Popover,
		});

		const opts = showSpy.firstCall.args[0];
		assert.strictEqual(opts.title, "Warning");
		assert.strictEqual(opts.persist, true);
		assert.strictEqual(opts.description, "More detail");
		assert.strictEqual(opts.displayMode, MessageDisplayMode.Popover);

		handler.destroy();
	},
);

QUnit.test(
	"showSuccess passes the text verbatim to MessageToast.show",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const toastStub = this.stub(MessageToast, "show");
		const handler = new MessageHandler();

		handler.showSuccess("All done");

		assert.ok(toastStub.calledOnce, "MessageToast.show called once");
		assert.strictEqual(
			toastStub.firstCall.args[0],
			"All done",
			"Text passed straight through, no i18n resolution",
		);

		handler.destroy();
	},
);

// ============================================================
// Module: MessageHandler - messaging service interactions
// ============================================================
QUnit.module("MessageHandler - messaging service interactions");

QUnit.test(
	"addMessage creates a Message with verbatim text and calls Messaging.addMessages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { addStub } = stubMessagingScope(this);
		const handler = new MessageHandler();

		const msg = handler.addMessage({
			type: MessageType.Warning,
			text: "Hello World",
			description: "Description",
			target: "/path",
			persistent: true,
		});

		assert.ok(addStub.calledOnce, "Messaging.addMessages called once");
		assert.strictEqual(msg.getMessage(), "Hello World", "Message text passed verbatim");
		assert.strictEqual(msg.getDescription(), "Description", "Description passed verbatim");
		assert.strictEqual(msg.getType(), MessageType.Warning, "Type forwarded");
		assert.deepEqual(msg.getTargets(), ["/path"], "Target forwarded");
		assert.strictEqual(msg.getPersistent(), true, "Persistent flag forwarded");
		assert.strictEqual(
			msg.getMessageProcessor(),
			handler,
			"Message scoped to this handler as its MessageProcessor",
		);

		handler.destroy();
	},
);

QUnit.test(
	"clearMessages removes only messages whose processor is this handler",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { messages, removeStub } = stubMessagingScope(this);
		const handler = new MessageHandler();
		const otherProcessor = new MessageProcessorCtor();

		handler.addMessage({ type: MessageType.Information, text: "mine 1" });
		handler.addMessage({ type: MessageType.Warning, text: "mine 2" });
		// Inject a foreign-processor message into the same model bucket
		// directly so the test exercises the per-processor filter.
		const foreign = new Message({
			message: "foreign",
			type: MessageType.Error,
			processor: otherProcessor,
		});
		messages.push(foreign);

		handler.clearMessages();

		assert.ok(removeStub.calledOnce, "Messaging.removeMessages called once");
		const removedArg = removeStub.firstCall.args[0] as Message[];
		assert.strictEqual(removedArg.length, 2, "Only this handler's messages were removed");
		assert.ok(
			removedArg.every((m) => m.getMessageProcessor() === handler),
			"Every removed message belongs to this handler",
		);
		assert.ok(messages.includes(foreign), "Foreign-processor message is left in place");

		handler.destroy();
		otherProcessor.destroy();
	},
);

QUnit.test(
	"clearMessages is a no-op when no own messages exist",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { removeStub } = stubMessagingScope(this);
		const handler = new MessageHandler();

		handler.clearMessages();

		assert.ok(removeStub.notCalled, "Messaging.removeMessages not called when no own messages");

		handler.destroy();
	},
);

QUnit.test(
	"destroy unregisters the handler so UI5 auto-clears its messages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// destroy() relies on UI5's MessageProcessor.prototype.destroy patch,
		// which calls Messaging.unregisterMessageProcessor(this) and removes
		// every message scoped to this processor from mAllMessages.
		const unregisterSpy = this.spy(Messaging, "unregisterMessageProcessor");
		const handler = new MessageHandler();
		handler.addMessage({ type: MessageType.Information, text: "Hi" });

		handler.destroy();

		assert.ok(
			unregisterSpy.calledWith(handler),
			"Messaging.unregisterMessageProcessor called with the handler on destroy",
		);
	},
);

QUnit.test("attachToModel(self) throws to prevent the self-listener loop", (assert: Assert) => {
	const handler = new MessageHandler();
	assert.throws(
		() => handler.attachToModel(handler),
		/cannot attach a handler to itself/,
		"throws when called with this handler instance",
	);
	handler.destroy();
});

// ---------------------------------------------------------------------------
// Helpers for attachToModel / showMessageView tests
// ---------------------------------------------------------------------------

// MessageProcessor is marked `abstract` in the published UI5 TS types but
// its runtime constructor is instantiable (it just forwards to
// EventProvider). A real instance is needed to exercise
// attachMessageChange / fireEvent through the actual UI5 event-provider
// plumbing. The cast lets `new` compile; the factory tracks instances so the
// QUnit.testDone hook below destroys them instead of leaking element registry
// entries across tests.
const MessageProcessorCtor = MessageProcessor as unknown as new () => MessageProcessor;
const trackedProcessors: MessageProcessor[] = [];
function makeProcessor(): MessageProcessor {
	const processor = new MessageProcessorCtor();
	trackedProcessors.push(processor);
	return processor;
}
QUnit.testDone(() => {
	while (trackedProcessors.length) {
		trackedProcessors.pop()!.destroy();
	}
});

function makeMessage(opts: {
	type?: MessageType;
	text?: string;
	target?: string;
	description?: string;
	processor?: MessageProcessor;
}): Message {
	return new Message({
		message: opts.text ?? "m",
		type: opts.type ?? MessageType.Error,
		target: opts.target,
		description: opts.description,
		processor: opts.processor,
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
	const handler = new MessageHandler();
	const model = makeProcessor();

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
		const handler = new MessageHandler();
		const model = makeProcessor();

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
	const handler = new MessageHandler();
	const modelA = makeProcessor();
	const modelB = makeProcessor();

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
		const handler = new MessageHandler();
		const model = makeProcessor();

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
	const handler = new MessageHandler();
	const model = makeProcessor();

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
		const handler = new MessageHandler();
		const modelA = makeProcessor();
		const modelB = makeProcessor();

		handler.attachToModel(modelA);
		handler.attachToModel(modelB);

		handler.destroy();

		fireMessageChange(modelA, [makeMessage({ text: "boom A" })]);
		fireMessageChange(modelB, [makeMessage({ text: "boom B" })]);

		assert.ok(boxStub.notCalled, "Neither model dispatches after the handler is destroyed");
	},
);

QUnit.test(
	"dedupe subscriptions share one MessageModel observer, released with the last of them",
	(assert: Assert) => {
		const handler = new MessageHandler();
		const modelA = new JSONModel();
		const modelB = new JSONModel();
		const modelC = new JSONModel();

		handler.attachToModel(modelC, { dedupe: false });
		assert.strictEqual(internals(handler)._liveBinding, null, "dedupe=false needs no observer");

		handler.attachToModel(modelA);
		const binding = internals(handler)._liveBinding!;
		handler.attachToModel(modelB);
		assert.strictEqual(internals(handler)._liveBinding, binding, "one observer per handler");
		assert.ok(binding.hasListeners("change"), "observer listens to the MessageModel");

		handler.detachFromModel(modelA);
		assert.ok(binding.hasListeners("change"), "kept while a dedupe subscription remains");
		handler.detachFromModel(modelB);
		assert.notOk(binding.hasListeners("change"), "released with the last dedupe subscription");

		handler.attachToModel(modelA);
		const second = internals(handler)._liveBinding!;
		handler.destroy();
		assert.notOk(second.hasListeners("change"), "destroy releases the observer");

		modelA.destroy();
		modelB.destroy();
		modelC.destroy();
	},
);

// ============================================================
// Module: MessageHandler - attachToModel message pipeline
// ============================================================
QUnit.module("MessageHandler - attachToModel message pipeline");

for (const change of ["detach", "replace", "destroy"] as const) {
	QUnit.test(
		`an earlier listener can ${change} a snapshotted subscription`,
		function (this: sinon.SinonSandbox, assert: Assert) {
			const box = this.stub(MessageBox, "error");
			const handler = new MessageHandler();
			const model = makeProcessor();
			const next = sinon.spy();
			const before = () => {
				model.detachMessageChange(before);
				if (change === "destroy") handler.destroy();
				else if (change === "detach") handler.detachFromModel(model);
				else handler.attachToModel(model, { dispatcher: next });
			};
			model.attachMessageChange(before);
			handler.attachToModel(model);
			try {
				fireMessageChange(model, [makeMessage({})]);
				assert.ok(box.notCalled && next.notCalled, "stale listener does not dispatch");
				assert.strictEqual(internals(handler)._openBoxIds.size, 0);
				fireMessageChange(model, [makeMessage({})]);
				assert.strictEqual(next.callCount, change === "replace" ? 1 : 0);
			} finally {
				handler.destroy();
			}
		},
	);
}

QUnit.test("destroy inside a filter stops the current batch before transformation", (assert) => {
	const handler = new MessageHandler();
	const model = makeProcessor();
	const transform = sinon.spy((message: Message) => message);
	const dispatcher = sinon.spy();
	const filter = sinon.spy(() => {
		handler.destroy();
		return true;
	});
	handler.attachToModel(model, { filter, transform, dispatcher });
	fireMessageChange(model, [makeMessage({ text: "first" }), makeMessage({ text: "second" })]);
	assert.ok(filter.calledOnce);
	assert.ok(transform.notCalled && dispatcher.notCalled);
});

QUnit.test(
	"a replacement subscription invalidates pending removals",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const model = makeProcessor();
		const remove = this.stub(Messaging, "removeMessages");
		const dispatcher = sinon.spy();
		const first = makeMessage({ text: "first" });
		handler.attachToModel(model, {
			transform(message) {
				if (message === first) return null;
				handler.attachToModel(model);
				return message;
			},
			dispatcher,
		});
		try {
			fireMessageChange(model, [first, makeMessage({ text: "second" })]);
			assert.ok(remove.notCalled && dispatcher.notCalled);
		} finally {
			handler.destroy();
		}
	},
);

QUnit.test(
	"a global removal listener may detach before dispatch",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const model = makeProcessor();
		const first = makeMessage({ text: "drop" });
		const dispatcher = sinon.spy();
		this.stub(Messaging, "removeMessages").callsFake(() => {
			handler.detachFromModel(model);
		});
		handler.attachToModel(model, { transform: (m) => (m === first ? null : m), dispatcher });
		try {
			fireMessageChange(model, [first, makeMessage({ text: "keep" })]);
			assert.ok(dispatcher.notCalled);
		} finally {
			handler.destroy();
		}
	},
);

QUnit.test(
	"filter returning false suppresses display but keeps the message in the MessageModel",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const removeStub = this.stub(Messaging, "removeMessages");
		const handler = new MessageHandler();
		const model = makeProcessor();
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
		const handler = new MessageHandler();
		const model = makeProcessor();
		const msg = makeMessage({ type: MessageType.Error, text: "drop me" });

		handler.attachToModel(model, { transform: () => null });
		fireMessageChange(model, [msg]);

		assert.ok(boxStub.notCalled, "No MessageBox shown for a dropped transform");
		assert.ok(removeStub.calledOnce, "Messaging.removeMessages called for transform=null");
		assert.deepEqual(
			removeStub.firstCall.args[0],
			[msg],
			"The original message instance is removed",
		);

		handler.destroy();
	},
);

QUnit.test(
	"transform returning a new Message uses the transformed one for display",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "warning");
		const handler = new MessageHandler();
		const model = makeProcessor();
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
		const handler = new MessageHandler();
		const viewSpy = this.spy(handler, "showMessageView");
		const model = makeProcessor();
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
		const handler = new MessageHandler();
		const viewSpy = this.spy(handler, "showMessageView");
		const model = makeProcessor();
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
	"dedupe permits re-trigger after the original message clears",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();
		const opts = {
			type: MessageType.Error,
			text: "Required",
			target: "/Foo",
			processor: model,
		};

		handler.attachToModel(model);

		const first = makeMessage(opts);
		Messaging.updateMessages([], [first]);
		assert.strictEqual(boxStub.callCount, 1, "first trigger dispatches");

		// Same-key re-fire within the dedupe window is still suppressed.
		const duplicate = makeMessage(opts);
		Messaging.updateMessages([], [duplicate]);
		assert.strictEqual(boxStub.callCount, 1, "in-window duplicate stays suppressed");

		// Both copies leave the model; the dedupe key must be released.
		Messaging.updateMessages([first, duplicate], []);

		// Same-key re-fire after the clear must dispatch again.
		Messaging.updateMessages([], [makeMessage(opts)]);
		assert.strictEqual(boxStub.callCount, 2, "re-trigger after clear dispatches");

		handler.destroy();
		model.destroy();
	},
);

QUnit.test(
	"dedupe releases a key when its message leaves the MessageModel without a messageChange",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();
		const opts = { text: "Not found", target: "/x", processor: model };

		handler.attachToModel(model);
		const first = makeMessage(opts);
		Messaging.updateMessages([], [first]);
		assert.strictEqual(boxStub.callCount, 1, "first error dispatches");

		// Transition messages (V4 reportError) never appear in a later event's
		// oldMessages; the app clears them with removeMessages /
		// removeAllMessages, which fire no messageChange.
		Messaging.removeMessages(first);
		Messaging.updateMessages([], [makeMessage(opts)]);
		assert.strictEqual(boxStub.callCount, 2, "identical error after the removal dispatches");

		Messaging.updateMessages([], [makeMessage(opts)]);
		assert.strictEqual(boxStub.callCount, 2, "duplicate of a live message stays suppressed");

		handler.destroy();
		model.destroy();
	},
);

QUnit.test(
	"dedupe suppresses a backend replay that swaps old and new messages in one event",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();
		const opts = { text: "Required", target: "/Foo", processor: model };

		handler.attachToModel(model);
		const first = makeMessage(opts);
		Messaging.updateMessages([], [first]);

		// V2 ODataMessageParser and V4 reportStateMessages replace the state
		// messages under a path with a single updateMessages(old, new) call.
		const replay = makeMessage(opts);
		Messaging.updateMessages([first], [replay]);
		assert.strictEqual(boxStub.callCount, 1, "replay is suppressed");

		Messaging.updateMessages([replay], [makeMessage(opts)]);
		assert.strictEqual(boxStub.callCount, 1, "second replay is suppressed");

		handler.destroy();
		model.destroy();
	},
);

QUnit.test(
	"dedupe dispatches a backend replay after removeAllMessages cleared the original",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();
		const opts = { text: "Required", target: "/Foo", processor: model };

		handler.attachToModel(model);
		const first = makeMessage(opts);
		Messaging.updateMessages([], [first]);
		assert.strictEqual(boxStub.callCount, 1, "first trigger dispatches");

		await Promise.resolve();
		const replay = makeMessage(opts);
		Messaging.updateMessages([first], [replay]);
		assert.strictEqual(
			boxStub.callCount,
			1,
			"replay across an await stays suppressed while the original is live",
		);

		// V2 ODataMessageParser keeps removed messages in its private
		// _lastMessages and reports them as oldMessages on the next response;
		// backend replies arrive in a later task.
		Messaging.removeAllMessages();
		await Promise.resolve();

		Messaging.updateMessages([replay], [makeMessage(opts)]);
		assert.strictEqual(boxStub.callCount, 2, "replay after removeAllMessages dispatches");

		handler.destroy();
		model.destroy();
	},
);

QUnit.test(
	"dedupe release does not re-invoke transform for messages leaving the model",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();
		const opts = { text: "Boom", target: "/x", processor: model };

		// Side-effecting transform: counts every call. Releasing a key must not
		// run it again for removed messages.
		let counter = 0;
		const transform = (m: Message): Message => {
			counter += 1;
			return m;
		};

		handler.attachToModel(model, { transform });

		const first = makeMessage(opts);
		Messaging.updateMessages([], [first]);
		Messaging.updateMessages([first], []);
		Messaging.updateMessages([], [makeMessage(opts)]);

		assert.strictEqual(counter, 2, "transform ran once per incoming message only");
		assert.strictEqual(boxStub.callCount, 2, "key released after the removal");

		handler.destroy();
		model.destroy();
	},
);

QUnit.test(
	"normalizePunctuation treats 'Foo' and 'Foo.' as the same message",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();

		handler.attachToModel(model, { normalizePunctuation: true });
		Messaging.updateMessages(
			[],
			[makeMessage({ text: "Foo", target: "/x", processor: model })],
		);
		Messaging.updateMessages(
			[],
			[makeMessage({ text: "Foo.", target: "/x", processor: model })],
		);

		assert.strictEqual(boxStub.callCount, 1, "Trailing-punctuation variant is deduped");

		handler.destroy();
		model.destroy();
	},
);

QUnit.test(
	"normalizePunctuation strips a long punctuation run in linear time",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();

		handler.attachToModel(model, { normalizePunctuation: true });

		// A long punctuation run followed by a non-punctuation char makes a
		// naive `/[.!?;:,]+$/` regex backtrack quadratically (seconds at 100k).
		const text = ".".repeat(100_000) + "a";
		const start = performance.now();
		Messaging.updateMessages([], [makeMessage({ text, target: "/x", processor: model })]);
		const elapsed = performance.now() - start;

		assert.ok(elapsed < 500, `dedupe key computed in ${Math.round(elapsed)} ms`);

		handler.destroy();
		model.destroy();
	},
);

QUnit.test(
	"dedupe=false lets duplicate messages through",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = new JSONModel();

		handler.attachToModel(model, { dedupe: false });
		Messaging.updateMessages(
			[],
			[makeMessage({ text: "same", target: "/x", processor: model })],
		);
		Messaging.updateMessages(
			[],
			[makeMessage({ text: "same", target: "/x", processor: model })],
		);

		assert.strictEqual(boxStub.callCount, 2, "Both duplicates dispatch when dedupe is off");

		handler.destroy();
		model.destroy();
	},
);

// ============================================================
// Module: MessageHandler - attachToModel dispatch
// ============================================================
QUnit.module("MessageHandler - attachToModel dispatch");

QUnit.test(
	"single surviving message routes to MessageBox with the verbatim backend text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const handler = new MessageHandler();
		const model = makeProcessor();

		handler.attachToModel(model);
		fireMessageChange(model, [
			makeMessage({ type: MessageType.Error, text: "Backend-ready text" }),
		]);

		assert.ok(boxStub.calledOnce, "MessageBox.error called");
		assert.strictEqual(
			boxStub.firstCall.args[0],
			"Backend-ready text",
			"Displayed text is the backend string, passed verbatim",
		);

		handler.destroy();
	},
);

QUnit.test(
	"displayMode=TOAST routes a single message to MessageToast",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const toastStub = this.stub(MessageToast, "show");
		const handler = new MessageHandler();
		const model = makeProcessor();

		handler.attachToModel(model, { displayMode: MessageDisplayMode.Toast });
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
		const handler = new MessageHandler();
		const model = makeProcessor();

		handler.attachToModel(model, { displayMode: MessageDisplayMode.Popover });
		fireMessageChange(model, [makeMessage({ type: MessageType.Error, text: "quiet" })]);

		assert.ok(boxStub.notCalled, "No MessageBox for POPOVER mode");
		assert.ok(toastStub.notCalled, "No MessageToast for POPOVER mode");

		handler.destroy();
	},
);

QUnit.test(
	"multiple surviving messages delegate to showMessageView",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const viewSpy = this.spy(handler, "showMessageView");
		const model = makeProcessor();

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
		const handler = new MessageHandler();
		const viewSpy = this.spy(handler, "showMessageView");
		const dispatcher = this.spy();
		const model = makeProcessor();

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
		const handler = new MessageHandler();
		const dispatcher = this.spy();
		const model = makeProcessor();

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
		const handler = new MessageHandler();
		const model = makeProcessor();
		const dispatcher = () => Promise.reject(new Error("dispatcher boom"));

		handler.attachToModel(model, { dispatcher });
		fireMessageChange(model, [makeMessage({ text: "m" })]);

		// One microtask tick is enough: result.catch(fn) on an already-
		// rejected Promise schedules fn as a single microtask, and fn here
		// is the sync _onCallbackRejection helper.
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
		const handler = new MessageHandler();
		const model = makeProcessor();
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
		const handler = new MessageHandler();
		const model = makeProcessor();
		const dispatcher = () => {
			throw new Error("sync boom");
		};

		handler.attachToModel(model, { dispatcher });
		// Whether UI5's EventProvider propagates or swallows the sync throw is
		// not part of this library's contract. Wrap defensively so the test
		// passes regardless of framework behavior; the only invariant we own
		// is that the .catch path does not log a sync throw as an async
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
	const handler = new MessageHandler();

	handler.showMessageView([]);

	assert.strictEqual(
		internals(handler)._activeMessageViewDialog,
		null,
		"No dialog opened for empty input",
	);

	handler.destroy();
});

QUnit.test(
	"showMessageView escapes braces in message text, description, title, and closeLabel",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

		handler.showMessageView(
			[
				makeMessage({
					text: 'Invalid JSON {"id": 1}',
					description: "Expected {0} at {2026-01-01}",
				}),
			],
			{ title: "Errors {1}", closeLabel: "Dismiss {now}", groupName: "Group {A}" },
		);

		const dialog = internals(handler)._activeMessageViewDialog!;
		assert.strictEqual(
			dialog.getTitle(),
			"Errors {1}",
			"dialog title preserves braces literally",
		);
		assert.strictEqual(
			dialog.getButtons()[0]?.getText(),
			"Dismiss {now}",
			"close button preserves braces literally",
		);
		const mv = dialog.getContent()[0] as MessageView;
		const item = mv.getItems()[0];
		assert.strictEqual(
			item.getTitle(),
			'Invalid JSON {"id": 1}',
			"item title preserves braces literally",
		);
		assert.strictEqual(
			item.getDescription(),
			"Expected {0} at {2026-01-01}",
			"item description preserves braces literally",
		);
		assert.strictEqual(
			item.getGroupName(),
			"Group {A}",
			"groupName preserves braces literally",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showMessageView replacement clears active slot before invoking previous onClose",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();
		let calls = 0;

		handler.showMessageView([makeMessage({ text: "first" })], {
			onClose: () => {
				calls++;
				assert.strictEqual(
					internals(handler)._activeMessageViewDialog,
					null,
					"active dialog slot is cleared before previousOnClose runs",
				);
			},
		});
		handler.showMessageView([makeMessage({ text: "second" })]);

		assert.strictEqual(calls, 1, "previous onClose invoked exactly once");
		handler.destroy();
	},
);

QUnit.test(
	"public entry points are no-ops after destroy()",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const openStub = this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();
		const model = makeProcessor();
		handler.destroy();

		handler.showMessageView([makeMessage({ text: "late" })]);
		handler.attachToModel(model);
		assert.ok(openStub.notCalled, "showMessageView does not open after destroy");
		assert.strictEqual(
			internals(handler)._modelSubscriptions.size,
			0,
			"attachToModel does not subscribe after destroy",
		);
	},
);

QUnit.test("_getHardestSeverity returns Error when any message is Error", (assert: Assert) => {
	const handler = new MessageHandler();

	const result = internals(handler)._getHardestSeverity([
		makeMessage({ type: MessageType.Information }),
		makeMessage({ type: MessageType.Error }),
		makeMessage({ type: MessageType.Warning }),
	]);

	assert.strictEqual(result, MessageType.Error, "Hardest severity is Error");

	handler.destroy();
});

QUnit.test("_getHardestSeverity returns Warning when no Error is present", (assert: Assert) => {
	const handler = new MessageHandler();

	const result = internals(handler)._getHardestSeverity([
		makeMessage({ type: MessageType.Information }),
		makeMessage({ type: MessageType.Warning }),
		makeMessage({ type: MessageType.Success }),
	]);

	assert.strictEqual(result, MessageType.Warning, "Hardest severity is Warning");

	handler.destroy();
});

QUnit.test("_getHardestSeverity returns None for an empty array", (assert: Assert) => {
	const handler = new MessageHandler();

	const result = internals(handler)._getHardestSeverity([]);

	assert.strictEqual(result, MessageType.None, "Empty array returns None");

	handler.destroy();
});

QUnit.test(
	"showMessageView opens a Dialog and tracks it as the active dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Stub open so the dialog does not actually attach to the DOM during tests.
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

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

		handler.destroy();
	},
);

QUnit.test(
	"showMessageView stretches the dialog to full screen on a phone",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		this.stub(Device.system, "phone").value(true);
		const handler = new MessageHandler();

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "boom" })]);

		assert.strictEqual(internals(handler)._activeMessageViewDialog?.getStretch(), true);
		handler.destroy();
	},
);

QUnit.test(
	"showMessageView default title and close label come from the sap.m resource bundle",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "boom" })]);

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog opened");
		// The sap.m bundle ships MSGBOX_TITLE_ERROR and MSGBOX_CLOSE in every
		// supported locale. With the defaults (no title/closeLabel), the
		// handler resolves both against that bundle rather than hardcoded
		// English. The exact text depends on the test locale, but it must
		// equal whatever sap.m returns for these keys.
		const sapmBundle = Lib.getResourceBundleFor("sap.m");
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

		handler.destroy();
	},
);

QUnit.test(
	"showMessageView uses provided title and closeLabel verbatim",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "boom" })], {
			title: "Custom Title",
			closeLabel: "Dismiss",
		});

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog opened");
		assert.strictEqual(dialog?.getTitle(), "Custom Title", "Title passed verbatim");
		const closeButton = dialog?.getButtons()[0];
		assert.strictEqual(closeButton?.getText(), "Dismiss", "Close label passed verbatim");

		handler.destroy();
	},
);

QUnit.test(
	"second showMessageView call destroys the first dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

		const onCloseA = this.spy();
		handler.showMessageView([makeMessage({ text: "one" })], { onClose: onCloseA });
		const first = internals(handler)._activeMessageViewDialog;
		assert.ok(first, "First dialog tracked");
		const firstDestroySpy = this.spy(first!, "destroy");

		handler.showMessageView([makeMessage({ text: "two" })]);

		assert.ok(onCloseA.calledOnce, "Previous onClose invoked when a replacing call arrives");
		assert.ok(
			onCloseA.calledBefore(firstDestroySpy),
			"Previous onClose fires before the previous dialog is destroyed",
		);
		assert.strictEqual(
			onCloseA.firstCall.args[0],
			false,
			"Previous onClose received closedByUser=false on replace",
		);
		assert.strictEqual(
			onCloseA.firstCall.args[1],
			true,
			"Previous onClose received replaced=true on replace",
		);
		assert.ok(firstDestroySpy.calledOnce, "First dialog destroyed when the second opens");
		const second = internals(handler)._activeMessageViewDialog;
		assert.notStrictEqual(second, first, "Active dialog is now the second one");

		handler.destroy();
	},
);

QUnit.test(
	"showMessageView during the previous dialog's close animation keeps closedByUser=true",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

		const onCloseA = this.spy();
		handler.showMessageView([makeMessage({ text: "one" })], { onClose: onCloseA });
		const first = internals(handler)._activeMessageViewDialog!;
		first.getButtons()[0].firePress();
		// open() is stubbed, so close() skips beforeClose; fire it to start the close.
		first.fireEvent("beforeClose", {});

		// A batch arrives before sap.m.Dialog fires afterClose (300ms animation).
		handler.showMessageView([makeMessage({ text: "two" })]);
		const second = internals(handler)._activeMessageViewDialog;
		first.fireEvent("afterClose", {});

		assert.ok(onCloseA.calledOnce, "Previous onClose fired once");
		assert.strictEqual(onCloseA.firstCall.args[0], true, "closedByUser=true");
		assert.strictEqual(onCloseA.firstCall.args[1], undefined, "Not reported as replaced");
		assert.ok(second && second !== first, "Second dialog is active");
		assert.strictEqual(
			internals(handler)._activeMessageViewDialog,
			second,
			"Closing dialog's afterClose leaves the successor pointer intact",
		);

		second?.destroy();
		handler.destroy();
	},
);

QUnit.test(
	"showMessageView groups items under groupName only when one is passed",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

		handler.showMessageView([makeMessage({ text: "one" }), makeMessage({ text: "two" })], {
			groupName: "Batch",
		});
		const grouped = (
			internals(handler)._activeMessageViewDialog!.getContent() as MessageView[]
		)[0];
		assert.strictEqual(grouped.getGroupItems(), true, "groupName turns on grouping");
		assert.ok(
			grouped.getItems().every((item) => item.getGroupName() === "Batch"),
			"Every item carries the group name",
		);

		handler.showMessageView([makeMessage({ text: "three" })]);
		const plain = (
			internals(handler)._activeMessageViewDialog!.getContent() as MessageView[]
		)[0];
		assert.strictEqual(plain.getGroupItems(), false, "No grouping without groupName");

		internals(handler)._activeMessageViewDialog?.destroy();
		handler.destroy();
	},
);

QUnit.test(
	"replace path does not invoke the second call's onClose",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

		const onCloseA = this.spy();
		const onCloseB = this.spy();
		handler.showMessageView([makeMessage({ text: "one" })], { onClose: onCloseA });
		handler.showMessageView([makeMessage({ text: "two" })], { onClose: onCloseB });

		assert.strictEqual(onCloseA.callCount, 1, "Previous onClose fired once");
		assert.strictEqual(onCloseB.callCount, 0, "Successor onClose stays untouched");

		handler.destroy();
	},
);

QUnit.test(
	"single-call onClose still receives closedByUser=true and replaced=undefined",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();
		const onClose = this.spy();

		handler.showMessageView([makeMessage({ text: "m" })], { onClose });

		const dialog = internals(handler)._activeMessageViewDialog;
		dialog!.getButtons()[0].firePress();
		// Synthesize afterClose to drive the handler's close lifecycle
		// without depending on UI5's close animation or DOM attachment.
		dialog!.fireEvent("afterClose", {});

		assert.strictEqual(onClose.firstCall.args[0], true, "closedByUser=true on user dismissal");
		assert.strictEqual(
			onClose.firstCall.args[1],
			undefined,
			"replaced is undefined on user dismissal",
		);

		handler.destroy();
	},
);

QUnit.test(
	"replace path logs async onClose rejection from the previous callback",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler();
		const onCloseA = () => Promise.reject(new Error("replace boom"));

		handler.showMessageView([makeMessage({ text: "one" })], { onClose: onCloseA });
		handler.showMessageView([makeMessage({ text: "two" })]);

		await Promise.resolve();

		const rejectionCall = logErrorStub
			.getCalls()
			.find((c) => c.args[0] === "ShowMessageView onClose callback rejected");
		assert.ok(rejectionCall, "Rejected previous-onClose Promise logged via Log.error");

		handler.destroy();
	},
);

QUnit.test(
	"replace path survives a synchronously throwing previous onClose",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler();
		const throwing = () => {
			throw new Error("replace sync boom");
		};

		handler.showMessageView([makeMessage({ text: "one" })], { onClose: throwing });
		let threw = false;
		try {
			handler.showMessageView([makeMessage({ text: "two" })]);
		} catch {
			threw = true;
		}

		assert.strictEqual(threw, false, "replace does not propagate the previous onClose throw");
		assert.ok(
			logErrorStub
				.getCalls()
				.some((c) => c.args[0] === "ShowMessageView onClose callback threw"),
			"sync throw logged via Log.error",
		);

		handler.destroy();
	},
);

QUnit.test(
	"destroy() while a dialog is open destroys the dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();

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
		const handler = new MessageHandler();

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "solo" })]);

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog tracked for a single-message direct call");
		const view = (dialog!.getContent() as MessageView[])[0];
		const items = view?.getItems();
		assert.strictEqual(items?.length, 1, "MessageView carries one MessageItem");
		assert.strictEqual(items?.[0]?.getTitle(), "solo", "MessageItem title is the message text");
		assert.ok(
			boxStub.notCalled,
			"showMessageView does not delegate to MessageBox for a 1-message direct call",
		);

		handler.destroy();
	},
);

QUnit.test(
	"three-message batch close lifecycle: destroy, clear pointer, fire onClose(true)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const onClose = this.spy();
		const handler = new MessageHandler();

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

		dialog!.getButtons()[0].firePress();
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
		const handler = new MessageHandler();
		const onClose = () => Promise.reject(new Error("onClose boom"));

		handler.showMessageView([makeMessage({ text: "m" })], { onClose });

		const dialog = internals(handler)._activeMessageViewDialog;
		assert.ok(dialog, "Dialog tracked");
		dialog!.getButtons()[0].firePress();
		dialog!.fireEvent("afterClose", {});

		// One microtask tick is enough: result.catch(fn) on an already-
		// rejected Promise schedules fn as a single microtask, and fn here
		// is the sync _onCallbackRejection helper.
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
// Module: MessageHandler - confirm()
// ============================================================
QUnit.module("MessageHandler - confirm()");

QUnit.test(
	"confirm passes text, title, and action labels verbatim to MessageBox.show",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();

		handler.confirm({
			text: "Are you sure?",
			title: "Confirmation",
			actions: ["Proceed", "Cancel"],
			emphasizedAction: 0,
			onClose: () => undefined,
		});

		assert.ok(showStub.calledOnce, "MessageBox.show called once");
		assert.strictEqual(showStub.firstCall.args[0], "Are you sure?", "Text passed verbatim");
		const opts = showStub.firstCall.args[1] as {
			icon: unknown;
			title?: string;
			actions: string[];
			emphasizedAction?: string;
		};
		assert.strictEqual(opts.title, "Confirmation", "Title passed verbatim");
		assert.deepEqual(opts.actions, ["Proceed", "Cancel"], "Actions passed verbatim");
		assert.strictEqual(opts.emphasizedAction, "Proceed", "emphasizedAction resolved to label");
		assert.strictEqual(
			opts.icon,
			MessageBox.Icon.QUESTION,
			"confirm always uses the QUESTION icon",
		);

		handler.destroy();
	},
);

QUnit.test(
	"confirm without a title falls back to the localized sap.m confirmation title",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose: () => undefined,
		});

		const expected = Lib.getResourceBundleFor("sap.m")?.getText("MSGBOX_TITLE_CONFIRM");
		assert.ok(expected, "sap.m bundle provides MSGBOX_TITLE_CONFIRM");
		const opts = showStub.firstCall.args[1] as { title?: string };
		assert.strictEqual(opts.title, expected, "Default title comes from MSGBOX_TITLE_CONFIRM");

		handler.destroy();
	},
);

QUnit.test(
	"confirm onClose callback receives the index of the selected action",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();
		let selectedIndex = -999;

		handler.confirm({
			text: "Pick",
			actions: ["A", "B", "C"],
			onClose: (index) => {
				selectedIndex = index;
			},
		});

		const opts = showStub.firstCall.args[1] as {
			onClose: (selectedAction: string) => void;
		};
		opts.onClose("B");

		assert.strictEqual(selectedIndex, 1, "Index of selected action forwarded");

		handler.destroy();
	},
);

QUnit.test(
	"onClose receives -1 when the dialog is dismissed without selecting an action",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();
		const onClose = this.spy();

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose,
		});

		const opts = showStub.firstCall.args[1] as {
			onClose: (selectedAction: string | null) => void;
		};

		// MessageBox passes null when the dialog closes without a button
		// press (ESC, closeAllDialogs).
		opts.onClose(null);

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
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose: () => undefined,
		});

		const opts = showStub.firstCall.args[1] as {
			onClose: (selectedAction: string) => void;
		};

		opts.onClose("OK");

		assert.ok(
			logErrorStub.getCalls().every((c) => c.args[0] !== "Confirm onClose callback rejected"),
			"Sync onClose does not trigger the async-rejection log path",
		);

		handler.destroy();
	},
);

QUnit.test(
	"sync throw from confirm onClose is contained and logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose: () => {
				throw new Error("confirm sync boom");
			},
		});
		const opts = showStub.firstCall.args[1] as { onClose: (selectedAction: string) => void };

		let threw = false;
		try {
			opts.onClose("OK");
		} catch {
			threw = true;
		}

		assert.strictEqual(threw, false, "MessageBox's onclose never sees the consumer's throw");
		assert.ok(
			logErrorStub.getCalls().some((c) => c.args[0] === "Confirm onClose callback threw"),
			"sync throw logged via Log.error",
		);

		handler.destroy();
	},
);

QUnit.test(
	"async confirm onClose rejection is routed through Log.error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose: () => Promise.reject(new Error("confirm boom")),
		});

		const opts = showStub.firstCall.args[1] as {
			onClose: (selectedAction: string) => void;
		};

		opts.onClose("OK");

		// One microtask tick is enough: result.catch(fn) on an already-
		// rejected Promise schedules fn as a single microtask, and fn here
		// is the sync _onCallbackRejection helper.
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
		const handler = new MessageHandler();
		// Hold the rejection so we can sequence destroy() before the .catch
		// microtask runs.
		let reject: (error: Error) => void = () => undefined;
		const pending = new Promise<void>((_, r) => {
			reject = r;
		});

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose: () => pending,
		});

		const opts = showStub.firstCall.args[1] as {
			onClose: (selectedAction: string) => void;
		};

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

// ============================================================
// Module: MessageHandler - destroy fires pending consumer callbacks
// ============================================================
// `UI5 Dialog.destroy()` does not fire `afterClose`, so a `showMessageView`
// or `confirm` whose dialog is still on screen at destroy time would silently
// drop the consumer's onClose callback. That hangs awaited Promises and
// leaves consumer-side cleanup unrun. destroy() invokes any pending
// callback with the documented "library-driven close" sentinel before
// tearing the dialog down.
QUnit.module("MessageHandler - destroy fires pending consumer callbacks");

QUnit.test(
	"showMessageView onClose fires with (closedByUser=false, replaced=true) on destroy",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();
		const onClose = this.spy();

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "boom" })], {
			onClose,
		});

		assert.ok(internals(handler)._activeMessageViewDialog, "Dialog is active before destroy");

		handler.destroy();

		assert.strictEqual(onClose.callCount, 1, "onClose invoked exactly once from destroy");
		assert.strictEqual(
			onClose.firstCall.args[0],
			false,
			"closedByUser=false (library-driven, not user-driven)",
		);
		assert.strictEqual(
			onClose.firstCall.args[1],
			true,
			"replaced=true sentinel signals library-driven teardown",
		);
	},
);

QUnit.test(
	"showMessageView onClose still fires once when destroy() lands while the dialog is closing",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Dialog.prototype, "open");
		const handler = new MessageHandler();
		const onClose = this.spy();
		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "boom" })], {
			onClose,
		});
		const dialog = internals(handler)._activeMessageViewDialog as Dialog;
		// The user pressed Close: the dialog is animating out and the handler no longer owns the slot.
		dialog.fireBeforeClose({});

		handler.destroy();

		assert.deepEqual(
			onClose.args,
			[[false, true]],
			"settled once with the library-driven sentinel",
		);
		dialog.fireAfterClose({});
		assert.strictEqual(
			onClose.callCount,
			1,
			"the late afterClose does not report a second time",
		);
	},
);

QUnit.test(
	"confirm onClose fires with -1 on destroy",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "show");
		const handler = new MessageHandler();
		const onClose = this.spy();

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose,
		});

		handler.destroy();

		assert.strictEqual(
			onClose.callCount,
			1,
			"confirm onClose invoked exactly once from destroy",
		);
		assert.strictEqual(
			onClose.firstCall.args[0],
			-1,
			"index=-1 sentinel signals dismissal without action",
		);
	},
);

QUnit.test(
	"destroy() settles every open confirm even when one onClose throws synchronously",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Component.exit relies on destroy() finishing; a consumer bug must not leave the handler half torn down.
		this.stub(MessageBox, "show");
		this.stub(Log, "error");
		const handler = new MessageHandler();
		const actions = ["OK", "Cancel"];
		const second = this.spy();
		handler.confirm({
			text: "A?",
			actions,
			onClose: () => {
				throw new Error("consumer bug");
			},
		});
		handler.confirm({ text: "B?", actions, onClose: second });

		let thrown: unknown;
		try {
			handler.destroy();
		} catch (error) {
			thrown = error;
		}

		assert.strictEqual(thrown, undefined, "destroy() does not throw");
		assert.deepEqual(second.args, [[-1]], "The other box is still settled");
	},
);

QUnit.test(
	"destroy() closes the message boxes it opened, so none is stranded on screen",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const before = new Set(InstanceManager.getOpenDialogs());
		handler.confirm({ text: "Proceed?", actions: ["OK", "Cancel"], onClose: () => undefined });
		handler.show({ type: MessageType.Error, text: "boom" });
		const opened = (InstanceManager.getOpenDialogs() as Dialog[]).filter((d) => !before.has(d));
		assert.strictEqual(opened.length, 2, "a confirm box and an error box are open");

		const closing: string[] = [];
		for (const box of opened) box.attachBeforeClose(() => closing.push(box.getId()));

		handler.destroy();

		// isOpen() stays true while a Popup closes, so the close request is the observable.
		assert.strictEqual(closing.length, 2, "both boxes are asked to close by destroy()");
		// Close what a failing run left open so it cannot strand boxes for later tests.
		for (const box of opened) if (box.isOpen()) box.close();
		await Promise.all(
			opened.map(
				(d) =>
					new Promise<void>((resolve) =>
						d.attachEventOnce("afterClose", () => resolve()),
					),
			),
		);
	},
);

QUnit.test(
	"destroy() during a confirm box's close animation reports the action the user clicked",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const onClose = this.spy();
		const before = new Set(InstanceManager.getOpenDialogs());
		handler.confirm({ text: "Proceed?", actions: ["OK", "Cancel"], onClose });
		const box = (InstanceManager.getOpenDialogs() as Dialog[]).find((d) => !before.has(d))!;
		const closed = new Promise<void>((resolve) =>
			box.attachEventOnce("afterClose", () => resolve()),
		);

		box.getButtons()[1].firePress();
		handler.destroy();

		assert.deepEqual(
			onClose.args,
			[[1]],
			"the clicked action (Cancel is index 1), not the -1 sentinel",
		);
		await closed;
		assert.strictEqual(
			onClose.callCount,
			1,
			"the box finishing its close does not report again",
		);
	},
);

QUnit.test(
	"a box the user closes is forgotten, so ids do not pile up on a long-lived handler",
	async (assert: Assert) => {
		const handler = new MessageHandler();
		const before = new Set(InstanceManager.getOpenDialogs());
		handler.show({ type: MessageType.Error, text: "boom" });
		const box = (InstanceManager.getOpenDialogs() as Dialog[]).find((d) => !before.has(d))!;
		assert.strictEqual(internals(handler)._openBoxIds.size, 1, "tracked while on screen");
		const closed = new Promise<void>((resolve) =>
			box.attachEventOnce("afterClose", () => resolve()),
		);

		box.close();
		await closed;

		assert.strictEqual(internals(handler)._openBoxIds.size, 0, "forgotten once closed");
		handler.destroy();
	},
);

QUnit.test(
	"confirm onClose is NOT fired again if user clicks after destroy",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();
		const onClose = this.spy();

		handler.confirm({
			text: "Proceed?",
			actions: ["OK", "Cancel"],
			onClose,
		});

		const opts = showStub.firstCall.args[1] as {
			onClose: (selectedAction: string) => void;
		};

		handler.destroy();
		// User dismisses the leftover MessageBox after destroy. The wrapper
		// must short-circuit on `_destroyed` so the consumer callback does
		// not fire against a torn-down owner component.
		opts.onClose("OK");

		assert.strictEqual(
			onClose.callCount,
			1,
			"Total invocations stay at 1 (from destroy); post-destroy click is suppressed",
		);
		assert.strictEqual(
			onClose.firstCall.args[0],
			-1,
			"The single invocation is the destroy-time -1",
		);
	},
);

QUnit.test(
	"overlapping confirm() boxes each deliver their own click",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// MessageBox stacks dialogs and reports a click only after the close
		// animation, so a second confirm() can open before the first one's answer lands.
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();
		const firstOnClose = this.spy();
		const secondOnClose = this.spy();
		const clickBox = (call: number, action: string) =>
			(showStub.getCall(call).args[1] as { onClose: (a: string) => void }).onClose(action);

		handler.confirm({ text: "First?", actions: ["OK", "Cancel"], onClose: firstOnClose });
		handler.confirm({ text: "Second?", actions: ["OK", "Cancel"], onClose: secondOnClose });
		assert.strictEqual(
			firstOnClose.callCount,
			0,
			"Opening a second box does not settle the first",
		);

		clickBox(0, "OK");
		clickBox(1, "Cancel");
		assert.deepEqual(firstOnClose.args, [[0]], "The first box delivers its own click");
		assert.deepEqual(secondOnClose.args, [[1]], "The second box delivers its own click");

		handler.destroy();
		assert.strictEqual(
			firstOnClose.callCount + secondOnClose.callCount,
			2,
			"destroy() settles nothing twice",
		);
	},
);

QUnit.test(
	"a shared onClose passed to several confirm() calls is settled per box",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();
		const shared = this.spy();
		const clickBox = (call: number, action: string) =>
			(showStub.getCall(call).args[1] as { onClose: (a: string) => void }).onClose(action);
		const actions = ["OK", "Cancel"];

		handler.confirm({ text: "A?", actions, onClose: shared });
		handler.confirm({ text: "B?", actions, onClose: shared });
		clickBox(1, "Cancel");
		clickBox(0, "OK");
		assert.deepEqual(
			shared.args,
			[[1], [0]],
			"Each box delivers its own click, in click order",
		);

		handler.confirm({ text: "C?", actions, onClose: shared });
		handler.confirm({ text: "D?", actions, onClose: shared });
		handler.destroy();
		assert.deepEqual(
			shared.args.slice(2),
			[[-1], [-1]],
			"destroy() settles each open box once",
		);

		clickBox(2, "OK");
		assert.strictEqual(shared.callCount, 4, "A click after destroy() stays suppressed");
	},
);

QUnit.test(
	"confirm() returns a Promise resolving to selected index, or -1 on destroy / post-destroy",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		const handler = new MessageHandler();
		const clickBox = (call: number, action: string | null) =>
			(showStub.getCall(call).args[1] as { onClose: (a: string | null) => void }).onClose(
				action,
			);

		const p1 = handler.confirm({ text: "Proceed?", actions: ["Yes", "No"] });
		clickBox(0, "No");
		assert.strictEqual(await p1, 1, "resolves to selected action index without onClose");

		const p2 = handler.confirm({ text: "Open when destroyed?", actions: ["Yes", "No"] });
		handler.destroy();
		assert.strictEqual(await p2, -1, "destroy() settles open confirm Promise with -1");

		const p3 = handler.confirm({ text: "After destroy?", actions: ["Yes", "No"] });
		assert.strictEqual(await p3, -1, "confirm() after destroy() resolves immediately with -1");
	},
);

// ============================================================
// Module: MessageHandler - clearModelMessages & show* onClose
// ============================================================
QUnit.module("MessageHandler - clearModelMessages & show* onClose");

QUnit.test(
	"clearModelMessages(model) removes only that model's messages and resets dedupe",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const boxStub = this.stub(MessageBox, "error");
		const scope = stubMessagingScope(this);
		const handler = new MessageHandler();
		const modelA = new JSONModel();
		const modelB = new JSONModel();

		handler.attachToModel(modelA, { dedupe: true, displayMode: MessageDisplayMode.Box });
		handler.attachToModel(modelB, { dedupe: true, displayMode: MessageDisplayMode.Box });

		const ownMsg = handler.addMessage({ type: MessageType.Error, text: "Own message" });
		const msgA1 = new Message({
			message: "HU 4711 is blocked",
			type: MessageType.Error,
			processor: modelA,
		});
		const msgB1 = new Message({
			message: "Model B warning",
			type: MessageType.Warning,
			processor: modelB,
		});
		scope.messages.push(msgA1, msgB1);

		fireMessageChange(modelA, [msgA1], []);
		assert.strictEqual(boxStub.callCount, 1, "first blocked HU error displayed");

		// Duplicate while msgA1 is still in MessageModel -> suppressed
		const msgA2 = new Message({
			message: "HU 4711 is blocked",
			type: MessageType.Error,
			processor: modelA,
		});
		scope.messages.push(msgA2);
		fireMessageChange(modelA, [msgA2], [msgA1]);
		assert.strictEqual(
			boxStub.callCount,
			1,
			"duplicate suppressed while message lives in model",
		);

		// Clear modelA's messages: removes msgA1/msgA2, keeps ownMsg & msgB1, resets dedupe
		handler.clearModelMessages(modelA);
		assert.deepEqual(
			scope.messages,
			[ownMsg, msgB1],
			"only modelA messages removed; handler's own and modelB messages preserved",
		);

		// Rescanning the same blocked HU immediately (same tick) displays again!
		const msgA3 = new Message({
			message: "HU 4711 is blocked",
			type: MessageType.Error,
			processor: modelA,
		});
		scope.messages.push(msgA3);
		fireMessageChange(modelA, [msgA3], [msgA2]);
		assert.strictEqual(
			boxStub.callCount,
			2,
			"rescanning the same blocked HU after clearModelMessages displays again immediately",
		);

		// Omitting model clears all attached models
		handler.clearModelMessages();
		assert.deepEqual(
			scope.messages,
			[ownMsg],
			"clearModelMessages() with no arg clears all attached models, leaving handler's own messages",
		);

		handler.destroy();
		modelA.destroy();
		modelB.destroy();
	},
);

QUnit.test(
	"show*, handleHttpError forward onClose in BOX mode and settle with null on destroy",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const errBoxStub = this.stub(MessageBox, "error");
		const warnBoxStub = this.stub(MessageBox, "warning");
		const handler = new MessageHandler();

		const onErrorClose = this.spy();
		handler.showError("Scan failed", { onClose: onErrorClose });
		const errOpts = errBoxStub.firstCall.args[1] as { onClose: (a: string | null) => void };
		errOpts.onClose("CLOSE");
		assert.deepEqual(onErrorClose.args, [["CLOSE"]], "showError onClose invoked with action");

		const onHttpClose = this.spy();
		handler.handleHttpError(
			{ status: 400, message: "Bad request" } as HttpError,
			"Invalid HU",
			{
				logToConsole: false,
				onClose: onHttpClose,
			},
		);
		const httpOpts = errBoxStub.secondCall.args[1] as { onClose: (a: string | null) => void };
		httpOpts.onClose("OK");
		assert.deepEqual(onHttpClose.args, [["OK"]], "handleHttpError onClose invoked with action");

		const onWarnClose = this.spy();
		handler.showWarning("Still open when destroyed", { onClose: onWarnClose });
		const warnOpts = warnBoxStub.firstCall.args[1] as { onClose: (a: string | null) => void };
		handler.destroy();
		assert.deepEqual(
			onWarnClose.args,
			[[null]],
			"destroy() settles open show* onClose with null",
		);

		warnOpts.onClose("OK");
		assert.strictEqual(
			onWarnClose.callCount,
			1,
			"late box close after destroy() is suppressed",
		);
	},
);

QUnit.test(
	"show* onClose is invoked immediately with null in TOAST and POPOVER modes",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageToast, "show");
		stubMessagingScope(this);
		const handler = new MessageHandler();

		const toastClose = this.spy();
		handler.showSuccess("Packed", { onClose: toastClose });
		assert.deepEqual(toastClose.args, [[null]], "TOAST invokes onClose(null) immediately");

		const popoverClose = this.spy();
		handler.showInfo("Logged", {
			displayMode: MessageDisplayMode.Popover,
			onClose: popoverClose,
		});
		assert.deepEqual(popoverClose.args, [[null]], "POPOVER invokes onClose(null) immediately");

		// Custom categorizer routing handleHttpError to TOAST still invokes onClose(null)
		handler.setCategorize(() => ({
			category: ErrorCategory.Validation,
			type: MessageType.Warning,
			displayMode: MessageDisplayMode.Toast,
		}));
		const httpToastClose = this.spy();
		handler.handleHttpError({ status: 422, message: "bad" } as HttpError, "Invalid", {
			logToConsole: false,
			onClose: httpToastClose,
		});
		assert.deepEqual(
			httpToastClose.args,
			[[null]],
			"handleHttpError invokes onClose(null) when categorizer routes to TOAST",
		);

		handler.destroy();
	},
);

QUnit.module("MessageHandler - escaping, rollback & lifecycle guards (#174)");

QUnit.test(
	"showError and confirm escape UI5 binding syntax in title and actions and preserve action indices",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const errorStub = this.stub(MessageBox, "error");
		const confirmStub = this.stub(MessageBox, "confirm");
		const handler = new MessageHandler();

		handler.showError("Body", { title: "HU {00012345} locked" });
		const errorOpts = errorStub.firstCall.args[1] as { title?: string };
		assert.strictEqual(
			errorOpts.title,
			"HU \\{00012345\\} locked",
			"show* escapes braces in MessageBox title",
		);

		const confirmPromise = handler.confirm({
			text: "Proceed?",
			title: "Order {4711}",
			actions: ["Repack {HU}", "Cancel"],
			emphasizedAction: 0,
		});
		const confirmOpts = confirmStub.firstCall.args[1] as {
			title?: string;
			actions?: string[];
			emphasizedAction?: string;
			onClose?: (action: string | null) => void;
		};
		assert.strictEqual(confirmOpts.title, "Order \\{4711\\}", "confirm escapes title");
		assert.deepEqual(
			confirmOpts.actions,
			["Repack \\{HU\\}", "Cancel"],
			"confirm escapes action labels",
		);
		assert.strictEqual(
			confirmOpts.emphasizedAction,
			"Repack \\{HU\\}",
			"emphasizedAction matches escaped action",
		);

		confirmOpts.onClose?.("Repack \\{HU\\}");
		assert.strictEqual(await confirmPromise, 0, "maps escaped selectedAction back to index 0");

		handler.destroy();
	},
);

QUnit.test(
	"_dedupeKey handles undefined message text when normalizePunctuation is enabled",
	(assert: Assert) => {
		const handler = new MessageHandler();
		const msg = new Message({ type: MessageType.Error });
		const key = internals(handler)._dedupeKey(msg, true);
		assert.strictEqual(
			typeof key,
			"string",
			"does not throw TypeError on undefined message text",
		);
		handler.destroy();
	},
);

QUnit.test(
	"synchronous MessageBox throw rolls back tracking state in show* and rejects confirm() Promise",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "error").throws(new Error("sync show boom"));
		this.stub(MessageBox, "confirm").throws(new Error("sync confirm boom"));
		const handler = new MessageHandler();
		const showOnClose = this.spy();
		const confirmOnClose = this.spy();

		assert.throws(
			() => handler.showError("fail", { onClose: showOnClose }),
			/sync show boom/,
			"rethrows synchronous MessageBox.error failure",
		);
		let caughtConfirmError: unknown;
		try {
			await handler.confirm({ text: "fail", actions: ["OK"], onClose: confirmOnClose });
		} catch (error) {
			caughtConfirmError = error;
		}
		assert.ok(
			caughtConfirmError instanceof Error &&
				/sync confirm boom/.test(caughtConfirmError.message),
			"confirm() rejects its returned Promise instead of throwing synchronously",
		);
		assert.strictEqual(internals(handler)._openBoxIds.size, 0, "_openBoxIds rolled back");

		// destroy() must not invoke callbacks for dialogs that never opened.
		handler.destroy();
		assert.ok(showOnClose.notCalled, "rolled-back show onClose not called on destroy");
		assert.ok(confirmOnClose.notCalled, "rolled-back confirm onClose not called on destroy");
	},
);

QUnit.test(
	"showMessageView bails out if replacing previous dialog triggers handler.destroy()",
	(assert: Assert) => {
		const handler = new MessageHandler();
		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "first" })], {
			onClose: () => {
				handler.destroy();
			},
		});

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "second" })]);
		assert.strictEqual(
			internals(handler)._activeMessageViewDialog,
			null,
			"no new MessageView dialog opened after previousOnClose destroyed the handler",
		);
	},
);

QUnit.module("MessageHandler - P0 correctness regressions");

QUnit.test(
	"handleHttpError maps empty and whitespace status strings to UNKNOWN, not NETWORK",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageBox, "error");
		const logSpy = this.spy(Log, "error");
		const handler = new MessageHandler();

		handler.handleHttpError({ status: "" } as HttpError, "Empty status");
		handler.handleHttpError({ statusCode: "   " } as HttpError, "Whitespace status");

		assert.ok(
			String(logSpy.getCall(0).args[0]).includes("[Unknown]"),
			'empty status "" maps to UNKNOWN',
		);
		assert.ok(
			String(logSpy.getCall(1).args[0]).includes("[Unknown]"),
			'whitespace status "   " maps to UNKNOWN',
		);
		handler.destroy();
	},
);

QUnit.test(
	"attachToModel with displayMode=POPOVER does not open modal showMessageView for batches of 2+",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const handler = new MessageHandler();
		const viewSpy = this.spy(handler, "showMessageView");
		const boxStub = this.stub(MessageBox, "error");
		const model = makeProcessor();

		handler.attachToModel(model, { displayMode: MessageDisplayMode.Popover });
		fireMessageChange(model, [
			makeMessage({ type: MessageType.Error, text: "first" }),
			makeMessage({ type: MessageType.Warning, text: "second" }),
		]);

		assert.ok(viewSpy.notCalled, "showMessageView is not opened in POPOVER mode");
		assert.ok(boxStub.notCalled, "no MessageBox opened in POPOVER mode");

		handler.destroy();
	},
);

QUnit.test(
	"showError() and handleHttpError() are no-ops after destroy()",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const boxStub = this.stub(MessageBox, "error");
		const categorizer = this.spy((): HttpErrorCategory => ({
			category: ErrorCategory.Technical,
			type: MessageType.Error,
			displayMode: MessageDisplayMode.Box,
		}));
		const handler = new MessageHandler({ categorize: categorizer });
		handler.destroy();

		handler.showError("after destroy", { error: new Error("boom") });
		handler.handleHttpError({ status: 500 }, "after destroy");

		assert.ok(logErrorStub.notCalled, "no Log.error after destroy()");
		assert.ok(categorizer.notCalled, "categorizer not called after destroy()");
		assert.ok(boxStub.notCalled, "no MessageBox after destroy()");
	},
);

QUnit.test(
	"re-entrant showMessageView inside previousOnClose does not leak an untracked Dialog",
	(assert: Assert) => {
		const handler = new MessageHandler();
		let reentrantDialog: Dialog | null = null;
		const reentrantOnClose = sinon.spy();

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "first" })], {
			onClose: () => {
				handler.showMessageView(
					[makeMessage({ type: MessageType.Warning, text: "re-entrant" })],
					{
						onClose: reentrantOnClose,
					},
				);
				reentrantDialog = internals(handler)._activeMessageViewDialog;
			},
		});

		handler.showMessageView([
			makeMessage({ type: MessageType.Information, text: "outer-second" }),
		]);
		const finalDialog = internals(handler)._activeMessageViewDialog;

		assert.ok(reentrantDialog, "re-entrant dialog was created during previousOnClose");
		assert.ok(
			(reentrantDialog as Dialog | null)?.isDestroyed(),
			"re-entrant dialog was destroyed instead of leaked",
		);
		assert.deepEqual(
			reentrantOnClose.args,
			[[false, true]],
			"re-entrant dialog onClose was settled as replaced",
		);
		assert.ok(
			finalDialog && !finalDialog.isDestroyed(),
			"outer second dialog is the active one",
		);
		assert.notStrictEqual(
			finalDialog,
			reentrantDialog,
			"active dialog is the outer second dialog",
		);

		handler.destroy();
	},
);

QUnit.test(
	"destroy() during showMessageView close animation preserves closedByUser=true when user clicked Close",
	(assert: Assert) => {
		const handler = new MessageHandler();
		const onClose = sinon.spy();

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "closing" })], {
			onClose,
		});
		const dialog = internals(handler)._activeMessageViewDialog!;
		// Click the Close button so closedByUser becomes true and beforeClose moves it to _closingMessageViews.
		dialog.getButtons()[0]!.firePress();

		handler.destroy();

		assert.deepEqual(
			onClose.args,
			[[true]],
			"destroy() during close animation reports closedByUser=true (and no replaced flag)",
		);
	},
);

QUnit.test(
	"synchronous throws in dispatcher and showMessageView afterClose onClose are caught and logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const handler = new MessageHandler();
		const model = makeProcessor();

		handler.attachToModel(model, {
			dispatcher: () => {
				throw new Error("sync dispatcher boom");
			},
		});
		fireMessageChange(model, [makeMessage({ type: MessageType.Error, text: "m1" })]);

		assert.ok(
			logErrorStub
				.getCalls()
				.some((c) => String(c.args[0]).includes("Dispatcher callback threw")),
			"sync dispatcher throw caught and logged",
		);

		handler.showMessageView([makeMessage({ type: MessageType.Error, text: "m2" })], {
			onClose: () => {
				throw new Error("sync afterClose boom");
			},
		});
		const dialog = internals(handler)._activeMessageViewDialog!;
		dialog.fireEvent("afterClose");

		assert.ok(
			logErrorStub
				.getCalls()
				.some((c) => String(c.args[0]).includes("ShowMessageView onClose callback threw")),
			"sync showMessageView afterClose onClose throw caught and logged",
		);

		handler.destroy();
	},
);

QUnit.test(
	"showError() logs falsy non-undefined errors and handleHttpError() formats plain non-Error payloads as JSON",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		this.stub(MessageBox, "error");
		const handler = new MessageHandler();

		handler.showError("falsy zero", { error: 0 });
		handler.showError("falsy empty string", { error: "" });
		handler.showError("falsy null", { error: null });

		assert.strictEqual(logErrorStub.getCall(0).args[1], "0", "error: 0 logged as '0'");
		assert.strictEqual(logErrorStub.getCall(1).args[1], "", "error: '' logged as ''");
		assert.strictEqual(logErrorStub.getCall(2).args[1], "null", "error: null logged as 'null'");

		const plainPayload = { status: 400, code: "LOCKED", detail: "HU locked" };
		handler.handleHttpError(plainPayload, "Confirm failed");

		assert.strictEqual(
			logErrorStub.getCall(3).args[1],
			JSON.stringify(plainPayload),
			"handleHttpError formats plain non-Error object as JSON",
		);

		handler.destroy();
	},
);

QUnit.module("MessageHandler - isDestroyed / getCategorize");

QUnit.test("isDestroyed reflects teardown state", (assert: Assert) => {
	const handler = new MessageHandler();
	assert.strictEqual(handler.isDestroyed(), false, "isDestroyed is false on a live handler");
	handler.destroy();
	assert.strictEqual(handler.isDestroyed(), true, "isDestroyed is true after destroy()");
});

QUnit.test(
	"getCategorize returns the active categorizer and reflects setCategorize",
	(assert: Assert) => {
		const handler = new MessageHandler();
		const defaultFn = handler.getCategorize();
		assert.strictEqual(
			typeof defaultFn,
			"function",
			"getCategorize returns the built-in default categorizer",
		);
		assert.strictEqual(
			defaultFn({ status: 404, message: "not found" } as HttpError, 404).category,
			ErrorCategory.NotFound,
			"returned default categorizer maps 404 to NOT_FOUND",
		);

		const custom: HttpErrorCategorizer = () => ({
			category: ErrorCategory.Validation,
			type: MessageType.Warning,
			displayMode: MessageDisplayMode.Box,
		});
		handler.setCategorize(custom);
		assert.strictEqual(
			handler.getCategorize(),
			custom,
			"getCategorize returns the custom callback",
		);

		handler.setCategorize(undefined);
		assert.strictEqual(
			handler.getCategorize(),
			defaultFn,
			"getCategorize returns the default categorizer after reset",
		);

		// Verify exported ShowOnClose type compiles cleanly with show().
		const onClose: ShowOnClose = () => {};
		handler.destroy();
		handler.show({ type: MessageType.Information, text: "post-destroy", onClose });
		assert.strictEqual(handler.isDestroyed(), true, "handler remains destroyed");
	},
);
