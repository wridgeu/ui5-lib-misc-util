import type { Button$PressEvent } from "sap/m/Button";
import MessageItem from "sap/m/MessageItem";
import MessagePopover from "sap/m/MessagePopover";
import Messaging from "sap/ui/core/Messaging";
import ControlMessageProcessor from "sap/ui/core/message/ControlMessageProcessor";
import Message from "sap/ui/core/message/Message";
import MessageType from "sap/ui/core/message/MessageType";
import type MessageProcessor from "sap/ui/core/message/MessageProcessor";
import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import V4ODataModel from "sap/ui/model/odata/v4/ODataModel";
import type { DialogHandle } from "ui5/misc/util/dialog/DialogProvider";
import BaseController from "./BaseController";

// Standalone V2 model URL kept in code on purpose: the dispatcher demo needs a
// SECOND v2 model instance so its messageChange subscription can route through
// a custom dispatcher option without competing with the shared component-level
// `v2` subscription. The shared model URL itself is declared once in
// manifest.json under `sap.app.dataSources.ewmV2`.
const V2_DISPATCH_SERVICE_URL = "/sap/opu/odata/sap/API_WAREHOUSEORDER_2/";

// Same rationale for V4: a second model instance lets the dispatcher demo
// register its own `attachToModel` subscription without competing with the
// shared component-level `v4` subscription. The shared URL is declared in
// manifest.json under `sap.app.dataSources.ewmV4`.
const V4_DISPATCH_SERVICE_URL =
	"/sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001/";

const HAPPY_READ_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')";
const HAPPY_READ_KEY_V4 = "/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000001')";

const NOT_FOUND_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000999')";
const NOT_FOUND_KEY_V4 = "/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000999')";

const LAYER_C_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000042')";
// V4 Layer C key is built inline in `onV4LayerC` from `v4.getServiceUrl()`
// because the demo side-channels a `fetch()` past the binding layer; see
// the comment in `onV4LayerC` for the "V4 strips unknown fields" rationale.
const LAYER_C_URL_V4 = "WarehouseOrder(Warehouse='1710',WarehouseOrder='1000042')";

const CUSTOM_HEADER_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000007')";
// Listed in the v2 model's `bindableResponseHeaders` (manifest.json), lowercase as the model stores it.
const CUSTOM_HEADER = "x-demo-messages";

const BATCH_TASK_KEY_V2 = "/WarehouseTaskSet(Warehouse='1710',WarehouseTask='2000010')";
const BATCH_TASK_KEY_V4 = "/WarehouseTask(Warehouse='1710',WarehouseTask='2000010')";

/**
 * Shape of the `_customError` sibling a Layer C response carries; the
 * handlers push it via `Messaging.updateMessages`. Kept loose on purpose: the
 * mock handlers emit plain objects, not typed errors.
 */
interface ILayerCPayload {
	_customError?: unknown;
}

/**
 * Row shape the DispatchedMessagesDialog list binding expects. Dispatched
 * messages are flattened to plain JSON rather than exposed as `Message`
 * instances so the fragment can data-bind against JSON paths.
 */
interface IDispatchedEntry {
	message: string;
	code: string;
	severity: string;
}

/**
 * MessagingOData demo controller.
 *
 * Message UX conventions the view commits to, documented here so a reader of
 * the controller does not have to reverse-engineer them from the view:
 *
 * - MessagePopover items are not individually deletable. Scenario output is
 *   transient: re-pressing a button regenerates it, so per-item dismiss would
 *   only hide state that is about to be replaced. The popover is a read-only
 *   trace of the last scenario's messages.
 * - One "Clear messages" button in the page footer, next to the Messages
 *   button (`onClearMessages`, calling `Messaging.removeAllMessages()`),
 *   resets the popover for V2, V4 and validation alike.
 * - Each error scenario first calls `clearModelMessages(model)`: without it,
 *   `attachToModel`'s dedupe skips re-displaying a message while an
 *   identical one is still live, so a second press showed nothing, and a
 *   repeated V4 PATCH piled up copies of the same messages.
 *
 * @namespace demo.util.app.controller
 */
export default class MessagingOData extends BaseController {
	private _messagePopover?: MessagePopover;
	private readonly _lifetime = new AbortController();
	private readonly _validationModel = new JSONModel({ quantity: 10 });
	private _dispatchedModel = new JSONModel({ messages: [] as IDispatchedEntry[] });
	private _dispatchedDialog?: DialogHandle;
	private _v2Dispatch!: V2ODataModel;
	private _v4Dispatch!: V4ODataModel;

	public onInit(): void {
		const view = this.getView()!;
		// v2 and v4 are manifest-declared and component-scoped. Component.init
		// already subscribed MessageHandler to both so error envelopes surface
		// through the standard display pipeline without per-controller wiring.
		this._v2Dispatch = new V2ODataModel({
			serviceUrl: V2_DISPATCH_SERVICE_URL,
			useBatch: true,
		});
		this._v4Dispatch = new V4ODataModel({
			serviceUrl: V4_DISPATCH_SERVICE_URL,
			operationMode: "Server",
		});
		view.setModel(this._v2Dispatch, "v2dispatch");
		view.setModel(this._v4Dispatch, "v4dispatch");
		view.setModel(this._validationModel, "validation");

		// #region doc:odata-attach-dispatcher
		// dedupe off: a repeated failed PATCH returns the same messages, and each
		// press must reopen the dialog.
		const handler = this.getOwnerComponent().getMessageHandler();
		handler.attachToModel(this._v2Dispatch, {
			dedupe: false,
			dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
		});
		handler.attachToModel(this._v4Dispatch, {
			dedupe: false,
			dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
		});
		// #endregion doc:odata-attach-dispatcher
	}

	// #region doc:odata-detach-dispatcher
	public onExit(): void {
		this._lifetime.abort();
		this._dispatchedDialog = undefined;
		this._validationModel.destroy();
		const handler = this.getOwnerComponent().getMessageHandler();
		handler.detachFromModel(this._v4Dispatch);
		handler.detachFromModel(this._v2Dispatch);
		this._v4Dispatch.destroy();
		this._v2Dispatch.destroy();
		this._dispatchedModel.destroy();
	}
	// #endregion doc:odata-detach-dispatcher

	public async onV2HappyRead(): Promise<void> {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		const bundle = await this.getResourceBundle();
		if (this._lifetime.signal.aborted) return;
		try {
			await new Promise<void>((resolve, reject) => {
				v2.read(HAPPY_READ_KEY_V2, {
					success: () => resolve(),
					error: reject,
				});
			});
			if (this._lifetime.signal.aborted) return;
			handler.showSuccess(bundle.getText("messagingOData.readSuccess", ["1000001"]) ?? "");
		} catch (err) {
			if (this._lifetime.signal.aborted) return;
			handler.showError(bundle.getText("messagingOData.readFailed") ?? "", { error: err });
		}
	}

	public async onV4HappyRead(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		const bundle = await this.getResourceBundle();
		if (this._lifetime.signal.aborted) return;
		const binding = v4.bindContext(HAPPY_READ_KEY_V4);
		try {
			await binding.requestObject();
			if (this._lifetime.signal.aborted) return;
			handler.showSuccess(bundle.getText("messagingOData.readSuccess", ["1000001"]) ?? "");
		} catch (err) {
			if (this._lifetime.signal.aborted) return;
			handler.showError(bundle.getText("messagingOData.readFailed") ?? "", { error: err });
		} finally {
			binding.destroy();
		}
	}

	// ---------------------------------------------------------------------------
	// Error scenarios (V2)
	// ---------------------------------------------------------------------------

	/** The view's `name` model with its messages cleared, so a repeated press displays again. */
	private _freshModel(name: "v2" | "v4"): MessageProcessor {
		const model = this.getView()!.getModel(name) as unknown as MessageProcessor;
		this.getOwnerComponent().getMessageHandler().clearModelMessages(model);
		return model;
	}

	/**
	 * Reads a non-existent key. The handler turns this into a 404 with an SAP
	 * error envelope; `attachToModel` routes the parsed error through the
	 * MessageHandler pipeline.
	 */
	public onV2NotFound(): void {
		const v2 = this._freshModel("v2") as V2ODataModel;
		v2.read(NOT_FOUND_KEY_V2, {});
	}

	/**
	 * Updates a child task of a LOCK'ed order with a confirmation status.
	 * The handler rejects with a multi-item errordetails envelope; the V2
	 * model surfaces the inner details as individual Messages via the
	 * MessageModel.
	 */
	public onV2BatchErrors(): void {
		const v2 = this._freshModel("v2") as V2ODataModel;
		v2.update(
			BATCH_TASK_KEY_V2,
			{ WarehouseOrder: "1000091", WarehouseTaskStatus: "CONF" },
			{},
		);
	}

	/**
	 * Reads a key that resolves to a normal 200 payload with an extra
	 * `_customError` sibling synthesized by the handler. The V2 model does
	 * not know about this sibling, so we read it off the raw HTTP body
	 * rather than the parsed `data` argument: the V2 client strips unknown
	 * fields from `data` before invoking the success callback, so
	 * `data._customError` is always `undefined`. The second argument
	 * (`response.body`) is the unparsed JSON string and preserves the
	 * sibling field.
	 *
	 * The parsed entry is pushed via `Messaging.updateMessages` (which fires
	 * `messageChange`; `Messaging.addMessages` does not) with the V2 model
	 * as the MessageProcessor so the existing `attachToModel` subscription
	 * surfaces it through the standard display pipeline without going
	 * through `MessageHandler.addMessage`'s i18n-key contract.
	 */
	// #region doc:odata-v2-layer-c
	public onV2LayerC(): void {
		const v2 = this._freshModel("v2") as V2ODataModel;
		v2.read(LAYER_C_KEY_V2, {
			success: (_oData: unknown, response: { body: string }) => {
				if (this._lifetime.signal.aborted) return;
				try {
					const parsed = JSON.parse(response.body) as { d?: ILayerCPayload };
					const message = demoMessage(parsed.d?._customError, v2);
					if (message) Messaging.updateMessages([], [message]);
				} catch {
					// Ignore JSON parse failures; only Layer C responses carry
					// the synthesized sibling and the mock wire format is stable.
				}
			},
		});
	}
	// #endregion doc:odata-v2-layer-c

	/**
	 * Reads key 1000007, whose mock handler stamps a non-standard
	 * `x-demo-messages` response header. The v2 model lists it in
	 * `bindableResponseHeaders`, so it lands at the entity's
	 * `__metadata/headers`; the entries are pushed via
	 * `Messaging.updateMessages` with v2 as processor, which the
	 * attachToModel subscription surfaces like any other v2 message.
	 */
	// #region doc:odata-v2-custom-header
	public onV2CustomHeader(): void {
		const v2 = this._freshModel("v2") as V2ODataModel;
		v2.read(CUSTOM_HEADER_KEY_V2, {
			success: () => {
				if (this._lifetime.signal.aborted) return;
				const raw = v2.getProperty(
					`${CUSTOM_HEADER_KEY_V2}/__metadata/headers/${CUSTOM_HEADER}`,
				) as string | undefined;
				const messages = headerMessages(raw, v2);
				if (messages.length > 0) Messaging.updateMessages([], messages);
			},
		});
	}
	// #endregion doc:odata-v2-custom-header

	// ---------------------------------------------------------------------------
	// Error scenarios (V4)
	// ---------------------------------------------------------------------------

	public async onV4NotFound(): Promise<void> {
		const v4 = this._freshModel("v4") as V4ODataModel;
		const binding = v4.bindContext(NOT_FOUND_KEY_V4);
		try {
			await binding.requestObject();
		} catch {
			// attachToModel surfaces the envelope; the rejected promise is
			// only awaited so the caller has a clean control flow.
		} finally {
			binding.destroy();
		}
	}

	public async onV4BatchErrors(): Promise<void> {
		const v4 = this._freshModel("v4") as V4ODataModel;
		const binding = v4.bindContext(BATCH_TASK_KEY_V4);
		try {
			// V4 ODataContextBinding.getBoundContext() returns the context
			// synchronously after requestObject() resolves. The default
			// `$auto` update group auto-submits the PATCH, so no explicit
			// submitBatch call is needed; the rejection envelope is surfaced
			// via the attachToModel subscription.
			await binding.requestObject();
			if (this._lifetime.signal.aborted) return;
			await binding.getBoundContext().setProperty("WarehouseTaskStatus", "CONF");
		} catch {
			// attachToModel surfaces the rejection envelope; the catch only
			// keeps the controller's control flow clean.
		} finally {
			binding.destroy();
		}
	}

	/**
	 * V4 counterpart to `onV2LayerC`. Same root cause: `bindContext(...).
	 * requestObject()` returns the parsed entity, which strips unknown
	 * fields, so `payload._customError` would always be `undefined`. V4
	 * does not expose the raw response off the binding, so the demo
	 * side-channels a `fetch()` against the same URL and parses the body.
	 * The synthesized entry is pushed via `Messaging.updateMessages` with
	 * the V4 model as the MessageProcessor so `attachToModel` surfaces it
	 * through the standard display pipeline.
	 */
	// #region doc:odata-v4-layer-c
	public async onV4LayerC(): Promise<void> {
		const v4 = this._freshModel("v4") as V4ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		try {
			const url = v4.getServiceUrl() + LAYER_C_URL_V4;
			const { signal } = this._lifetime;
			const response = await fetch(url, { headers: { Accept: "application/json" }, signal });
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const body = (await response.json()) as ILayerCPayload;
			if (signal.aborted) return;
			const message = demoMessage(body?._customError, v4);
			if (message) Messaging.updateMessages([], [message]);
		} catch (err) {
			if (this._lifetime.signal.aborted) return;
			const bundle = await this.getResourceBundle();
			if (this._lifetime.signal.aborted) return;
			handler.showError(bundle.getText("messagingOData.layerCFailed") ?? "", { error: err });
		}
	}
	// #endregion doc:odata-v4-layer-c

	// ---------------------------------------------------------------------------
	// Dispatcher → DialogManager
	// ---------------------------------------------------------------------------

	/**
	 * Triggers a PATCH on a task of LOCK'ed order 1000091 via the
	 * `v2dispatch` model. The mock handler rejects with a multi-item
	 * errordetails envelope; the dispatcher option on `attachToModel`
	 * routes the messages into the DialogManager-owned fragment instead of
	 * the default MessageHandler display.
	 */
	public onV2Dispatcher(): void {
		const v2d = this.getView()!.getModel("v2dispatch") as V2ODataModel;
		v2d.update(BATCH_TASK_KEY_V2, { WarehouseOrder: "1000091", WarehouseTaskStatus: "CONF" });
	}

	/**
	 * Triggers a PATCH on a task of LOCK'ed order 1000091 via the
	 * `v4dispatch` model. The mock handler rejects with a multi-detail V4
	 * error envelope; the dispatcher option on `attachToModel` routes the
	 * messages into the DialogManager-owned fragment instead of the default
	 * MessageHandler display.
	 */
	public async onV4Dispatcher(): Promise<void> {
		const v4d = this.getView()!.getModel("v4dispatch") as V4ODataModel;
		const binding = v4d.bindContext(BATCH_TASK_KEY_V4);
		try {
			await binding.requestObject();
			if (this._lifetime.signal.aborted) return;
			await binding.getBoundContext().setProperty("WarehouseTaskStatus", "CONF");
		} catch {
			// attachToModel surfaces the rejection envelope via the
			// dispatcher option; the catch keeps control flow clean.
		} finally {
			binding.destroy();
		}
	}

	// #region doc:odata-dispatch-dialog
	private _dispatchToDialog(messages: Message[]): void {
		if (this._lifetime.signal.aborted) return;
		const current = this._dispatchedModel.getProperty("/messages") as IDispatchedEntry[];
		const entries = messages.map((m) => ({
			message: m.getMessage(),
			code: m.getCode(),
			severity: m.getType(),
		}));
		this._dispatchedModel.setProperty("/messages", [...current, ...entries]);
		this._openDispatchedDialog();
	}

	private _openDispatchedDialog(): void {
		if (this._dispatchedDialog) return;
		const dialog = this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "dispatchedMessages",
				owner: this.getView() as View,
				data: this._dispatchedModel,
				fragmentName: "DispatchedMessagesDialog",
				controllerName: "DispatchedMessagesDialogController",
				cacheMode: "destroy",
			});
		this._dispatchedDialog = dialog;
		dialog.on("afterClose", () => {
			if (this._dispatchedDialog !== dialog) return;
			this._dispatchedDialog = undefined;
			this._dispatchedModel.setProperty("/messages", []);
		});
		void dialog.once("afterOpen").catch(() => {
			// A failed fragment load has no afterClose. Keep unseen messages for the next dispatch.
			if (this._dispatchedDialog === dialog) this._dispatchedDialog = undefined;
		});
	}
	// #endregion doc:odata-dispatch-dialog

	// ---------------------------------------------------------------------------
	// Popovers + nav
	// ---------------------------------------------------------------------------

	/** Popover group of a message: the protocol of its model, else validation or other. */
	public static messageGroup(
		processor: unknown,
		v2: string,
		v4: string,
		validation: string,
		other: string,
	): string {
		if (processor instanceof V2ODataModel) return v2;
		if (processor instanceof V4ODataModel) return v4;
		return processor instanceof ControlMessageProcessor ? validation : other;
	}

	/** One popover for the page: it lists every message in `message>/`, grouped by source. */
	public onOpenMessagePopover(event: Button$PressEvent): void {
		if (!this._messagePopover) {
			this._messagePopover = new MessagePopover({
				groupItems: true,
				items: {
					path: "message>/",
					template: new MessageItem({
						type: "{message>type}",
						title: "{message>message}",
						subtitle: "{message>code}",
						groupName: {
							parts: [
								"message>processor",
								"i18n>messagingOData.groupV2",
								"i18n>messagingOData.groupV4",
								"i18n>messagingOData.groupValidation",
								"i18n>messagingOData.groupOther",
							],
							formatter: MessagingOData.messageGroup,
						},
					}),
				},
			});
			this.getView()!.addDependent(this._messagePopover);
		}
		this._messagePopover.toggle(event.getSource());
	}

	public onClearMessages(): void {
		Messaging.removeAllMessages();
	}
}

// #region doc:odata-v2-header-parser
/** The `x-demo-messages` header value (a JSON list) as Messages owned by `processor`. */
function headerMessages(raw: string | undefined, processor: V2ODataModel): Message[] {
	if (!raw) return [];
	let entries: unknown;
	try {
		entries = JSON.parse(raw);
	} catch {
		return [];
	}
	if (!Array.isArray(entries)) return [];
	return entries
		.map((entry) => demoMessage(entry, processor))
		.filter((message) => message !== undefined);
}

/** V2 and V4 custom bodies and headers use the same demo message format. */
function demoMessage(entry: unknown, processor: MessageProcessor): Message | undefined {
	if (
		typeof entry !== "object" ||
		entry === null ||
		!("severity" in entry) ||
		typeof entry.severity !== "string" ||
		!("text" in entry) ||
		typeof entry.text !== "string" ||
		!("code" in entry) ||
		typeof entry.code !== "string"
	)
		return;
	return new Message({
		type: mapSeverity(entry.severity),
		message: entry.text,
		code: entry.code,
		processor,
		persistent: false,
	});
}
// #endregion doc:odata-v2-header-parser

function mapSeverity(severity: string): MessageType {
	switch (severity) {
		case "error":
			return MessageType.Error;
		case "warning":
			return MessageType.Warning;
		case "success":
			return MessageType.Success;
		case "info":
		case "information":
			return MessageType.Information;
		default:
			return MessageType.None;
	}
}
