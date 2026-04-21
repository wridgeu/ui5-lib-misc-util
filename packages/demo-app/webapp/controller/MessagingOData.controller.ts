// @ts-expect-error -- sap/base/util/restricted/_debounce has no public type declaration; used here to collapse rapid dispatcher clicks into a single dialog open.
import _debounce from "sap/base/util/restricted/_debounce";
import MessageItem from "sap/m/MessageItem";
import MessagePopover from "sap/m/MessagePopover";
import type Event from "sap/ui/base/Event";
import type Control from "sap/ui/core/Control";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import MessageType from "sap/ui/core/message/MessageType";
import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import type ODataMetadata from "sap/ui/model/odata/ODataMetadata";
import ODataMessageParser from "sap/ui/model/odata/ODataMessageParser";
import V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import V4ODataModel from "sap/ui/model/odata/v4/ODataModel";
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

const CUSTOM_PARSER_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000007')";

const BATCH_TASK_KEY_V2 = "/WarehouseTaskSet(Warehouse='1710',WarehouseTask='2000010')";
const BATCH_TASK_KEY_V4 = "/WarehouseTask(Warehouse='1710',WarehouseTask='2000010')";

interface ILayerCErrorInfo {
	severity: string;
	code: string;
	text: string;
}

/**
 * Shape a Layer C synthesis entry (`_customError` sibling) is parsed into so
 * the handler can feed it through `messageHandler.addMessage`. Kept loose on
 * purpose: the mock handlers emit plain objects, not typed errors.
 */
interface ILayerCPayload {
	_customError?: ILayerCErrorInfo;
}

interface IDemoHeaderMessage {
	severity: string;
	code: string;
	text: string;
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
 * Minimal ODataMessageParser subclass that forwards to the built-in parser
 * and additionally lifts a non-standard `x-demo-messages` response header
 * into the MessageModel.
 *
 * Matches the parent 5-argument signature exactly: (oResponse, oRequest,
 * mGetEntities, mChangeEntities, bMessageScopeSupported). Aggregated
 * message handling, message scope, and target resolution stay exactly as
 * UI5 ships them.
 *
 * New messages are pushed through `Messaging.addMessages(...)`, which fires
 * `messageChange` on the registered processor (this parser's model). The
 * demo's `MessageHandler.attachToModel(v2)` already listens on that event,
 * so the lifted header entries flow through the standard display pipeline.
 *
 * Declared inside the controller module so the demo reads top-to-bottom;
 * if another scenario needs it we can promote to `model/` later.
 */
class DemoMessageParser extends ODataMessageParser {
	public parse(
		oResponse: object,
		oRequest: object,
		mGetEntities?: object,
		mChangeEntities?: object,
		bMessageScopeSupported?: boolean,
	): void {
		super.parse(oResponse, oRequest, mGetEntities, mChangeEntities, bMessageScopeSupported);
		const headers = ((oResponse as { headers?: Record<string, string> }).headers ??
			{}) as Record<string, string>;
		const raw = headers["x-demo-messages"];
		if (!raw) return;
		let entries: IDemoHeaderMessage[];
		try {
			entries = JSON.parse(raw) as IDemoHeaderMessage[];
		} catch {
			return;
		}
		if (!Array.isArray(entries) || entries.length === 0) return;
		const processor = this.getProcessor();
		// Non-persistent so the next request clears previously-lifted entries and
		// repeated button presses do not accumulate duplicates in the popover.
		const messages = entries.map(
			(entry) =>
				new Message({
					type: mapSeverity(entry.severity),
					message: entry.text,
					code: entry.code,
					processor: processor ?? undefined,
					persistent: false,
				}),
		);
		Messaging.addMessages(messages);
	}
}

function buildMessagePopover(): MessagePopover {
	return new MessagePopover({
		items: {
			path: "message>/",
			template: new MessageItem({
				type: "{message>type}",
				title: "{message>message}",
			}),
		},
	});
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
 * - A single "Clear messages" button (`onClearMessages`, calling
 *   `Messaging.removeAllMessages()`) is the one supported way to reset the
 *   popover. It lives next to the scenario buttons in each panel.
 * - `DemoMessageParser` and the Layer C handlers push `persistent: false`
 *   Messages. Non-persistent messages are flushed automatically on the next
 *   request against the same MessageProcessor, so repeated scenario presses
 *   do not accumulate duplicates in the popover.
 *
 * @namespace demo.util.app.controller
 */
export default class MessagingOData extends BaseController {
	private _v2Popover?: MessagePopover;
	private _v4Popover?: MessagePopover;
	private _dispatchedModel = new JSONModel({ messages: [] as IDispatchedEntry[] });
	private _dispatchedDialogOpen = false;

	public onInit(): void {
		const view = this.getView()!;
		// v2 and v4 are manifest-declared and component-scoped. Component.init
		// already subscribed MessageHandler to both so error envelopes surface
		// through the standard display pipeline without per-controller wiring.
		const v2 = this.getOwnerComponent().getModel("v2") as V2ODataModel;
		const v2Dispatch = new V2ODataModel({
			serviceUrl: V2_DISPATCH_SERVICE_URL,
			useBatch: true,
		});
		const v4Dispatch = new V4ODataModel({
			serviceUrl: V4_DISPATCH_SERVICE_URL,
			operationMode: "Server",
		});
		view.setModel(v2Dispatch, "v2dispatch");
		view.setModel(v4Dispatch, "v4dispatch");
		view.setModel(new JSONModel({ quantity: 10 }), "validation");

		// `sap.ui5.handleValidation: true` in manifest.json wires the
		// ControlMessageProcessor and registers this component's views with
		// the Messaging service, so no manual register calls are needed.

		const handler = this.getOwnerComponent().getMessageHandler();
		handler.attachToModel(v2Dispatch, {
			dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
		});
		handler.attachToModel(v4Dispatch, {
			dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
		});

		// Install the custom parser AFTER attachToModel so the parser's
		// Messaging.addMessages push reaches the already-subscribed
		// messageChange listener.
		//
		// ODataMessageParser needs (serviceUrl, metadata, persistTechnical)
		// to compute message targets via ODataMetadata._getEntitySetByPath.
		// Both internals are set synchronously by the V2 model constructor.
		const v2Internals = v2 as unknown as {
			sServiceUrl: string;
			oMetadata: ODataMetadata;
		};
		const parser = new DemoMessageParser(v2Internals.sServiceUrl, v2Internals.oMetadata, false);
		// setMessageParser exists on the V2 model runtime but is absent from
		// the 1.127 public .d.ts.
		(v2 as unknown as { setMessageParser(p: ODataMessageParser): unknown }).setMessageParser(
			parser,
		);
	}

	public async onV2HappyRead(): Promise<void> {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		const bundle = await this.getResourceBundle();
		try {
			await new Promise<void>((resolve, reject) => {
				v2.read(HAPPY_READ_KEY_V2, {
					success: () => resolve(),
					error: reject,
				});
			});
			handler.showSuccess(bundle.getText("messagingOData.readSuccessV2", ["1000001"]) ?? "");
		} catch (err) {
			handler.showError(bundle.getText("messagingOData.readFailed") ?? "", { error: err });
		}
	}

	public async onV4HappyRead(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		const bundle = await this.getResourceBundle();
		try {
			await v4.bindContext(HAPPY_READ_KEY_V4).requestObject();
			handler.showSuccess(bundle.getText("messagingOData.readSuccessV4", ["1000001"]) ?? "");
		} catch (err) {
			handler.showError(bundle.getText("messagingOData.readFailed") ?? "", { error: err });
		}
	}

	// ---------------------------------------------------------------------------
	// Error scenarios (V2)
	// ---------------------------------------------------------------------------

	/**
	 * Reads a non-existent key. The handler turns this into a 404 with an SAP
	 * error envelope; `attachToModel` routes the parsed error through the
	 * MessageHandler pipeline.
	 */
	public onV2NotFound(): void {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		v2.read(NOT_FOUND_KEY_V2, {});
	}

	/**
	 * Updates a child task of a LOCK'ed order with a confirmation status.
	 * The handler rejects with a multi-item errordetails envelope; the V2
	 * model surfaces the inner details as individual Messages via the
	 * MessageModel.
	 */
	public onV2BatchErrors(): void {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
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
	 * The parsed entry is pushed via `Messaging.addMessages` with the V2
	 * model as the MessageProcessor so the existing `attachToModel`
	 * subscription surfaces it through the standard display pipeline
	 * without going through `MessageHandler.addMessage`'s i18n-key contract.
	 */
	public onV2LayerC(): void {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		v2.read(LAYER_C_KEY_V2, {
			success: (_oData: unknown, response: { body: string }) => {
				try {
					const parsed = JSON.parse(response.body) as { d?: ILayerCPayload };
					const custom = parsed.d?._customError;
					if (!custom) return;
					// Non-persistent so the next request flushes this synthesized
					// entry and repeated Layer C presses don't duplicate rows.
					Messaging.addMessages([
						new Message({
							type: mapSeverity(custom.severity),
							message: custom.text,
							code: custom.code,
							processor: v2,
							persistent: false,
						}),
					]);
				} catch {
					// Ignore JSON parse failures; only Layer C responses carry
					// the synthesized sibling and the mock wire format is stable.
				}
			},
		});
	}

	/**
	 * Reads key 1000007, whose mock handler stamps an `x-demo-messages`
	 * response header. The custom `DemoMessageParser` installed in
	 * `onInit` lifts the header entries into the MessageModel; the
	 * attachToModel subscription then surfaces them through the standard
	 * display pipeline.
	 */
	public onV2CustomParser(): void {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		v2.read(CUSTOM_PARSER_KEY_V2, {});
	}

	// ---------------------------------------------------------------------------
	// Error scenarios (V4)
	// ---------------------------------------------------------------------------

	public async onV4NotFound(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		try {
			await v4.bindContext(NOT_FOUND_KEY_V4).requestObject();
		} catch {
			// attachToModel surfaces the envelope; the rejected promise is
			// only awaited so the caller has a clean control flow.
		}
	}

	public async onV4BatchErrors(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		try {
			// V4 ODataContextBinding.getBoundContext() returns the context
			// synchronously after requestObject() resolves. The default
			// `$auto` update group auto-submits the PATCH, so no explicit
			// submitBatch call is needed; the rejection envelope is surfaced
			// via the attachToModel subscription.
			const binding = v4.bindContext(BATCH_TASK_KEY_V4);
			await binding.requestObject();
			binding.getBoundContext().setProperty("WarehouseTaskStatus", "CONF");
		} catch {
			// attachToModel surfaces the rejection envelope; the catch only
			// keeps the controller's control flow clean.
		}
	}

	/**
	 * V4 counterpart to `onV2LayerC`. Same root cause: `bindContext(...).
	 * requestObject()` returns the parsed entity, which strips unknown
	 * fields, so `payload._customError` would always be `undefined`. V4
	 * does not expose the raw response off the binding, so the demo
	 * side-channels a `fetch()` against the same URL and parses the body.
	 * The synthesized entry is pushed with the V4 model as the
	 * MessageProcessor so `attachToModel` surfaces it through the standard
	 * display pipeline.
	 */
	public async onV4LayerC(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		try {
			const url = v4.getServiceUrl() + LAYER_C_URL_V4;
			const response = await fetch(url, { headers: { Accept: "application/json" } });
			const body = (await response.json()) as ILayerCPayload;
			const custom = body?._customError;
			if (!custom) return;
			// Non-persistent so the next request flushes this synthesized
			// entry and repeated Layer C presses don't duplicate rows.
			Messaging.addMessages([
				new Message({
					type: mapSeverity(custom.severity),
					message: custom.text,
					code: custom.code,
					processor: v4,
					persistent: false,
				}),
			]);
		} catch (err) {
			const bundle = await this.getResourceBundle();
			handler.showError(bundle.getText("messagingOData.layerCFailed") ?? "", { error: err });
		}
	}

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
		v2d.update(
			BATCH_TASK_KEY_V2,
			{ WarehouseOrder: "1000091", WarehouseTaskStatus: "CONF" },
			// `error` only suppresses the V2 model's per-request console log;
			// attachToModel's `dispatcher` option is what actually routes
			// the resulting messages to the dialog fragment.
			{ error: () => undefined },
		);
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
		try {
			const binding = v4d.bindContext(BATCH_TASK_KEY_V4);
			await binding.requestObject();
			binding.getBoundContext().setProperty("WarehouseTaskStatus", "CONF");
		} catch {
			// attachToModel surfaces the rejection envelope via the
			// dispatcher option; the catch keeps control flow clean.
		}
	}

	private _dispatchToDialog(messages: Message[]): void {
		const current = this._dispatchedModel.getProperty("/messages") as IDispatchedEntry[];
		const entries = messages.map((m) => ({
			message: m.getMessage(),
			code: m.getCode(),
			severity: m.getType(),
		}));
		this._dispatchedModel.setProperty("/messages", [...current, ...entries]);
		this._openDispatchedDialogDebounced();
	}

	// Debounced so successive dispatcher callbacks within 50ms collapse to a
	// single DialogManager.open(). Without this, two rapid clicks both observe
	// `_dispatchedDialogOpen === false` (the flag flips only after .open()
	// returns) and race to open the dialog twice.
	private _openDispatchedDialogDebounced = _debounce(
		() => this._openDispatchedDialog(),
		50,
	) as () => void;

	private _openDispatchedDialog(): void {
		if (this._dispatchedDialogOpen) return;
		this._dispatchedDialogOpen = true;
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "dispatchedMessages",
				rootView: this.getView() as View,
				data: this._dispatchedModel,
				configuration: {
					fragmentName: "DispatchedMessagesDialog",
					controllerName: "DispatchedMessagesDialogController",
					cacheMode: "destroy",
				},
			})
			.on("CLOSE", () => {
				this._dispatchedDialogOpen = false;
				this._dispatchedModel.setProperty("/messages", []);
			});
	}

	// ---------------------------------------------------------------------------
	// Popovers + nav
	// ---------------------------------------------------------------------------

	public onOpenV2Popover(event: Event): void {
		if (!this._v2Popover) {
			this._v2Popover = buildMessagePopover();
			this.getView()!.addDependent(this._v2Popover);
		}
		this._v2Popover.toggle(event.getSource<Control>());
	}

	public onOpenV4Popover(event: Event): void {
		if (!this._v4Popover) {
			this._v4Popover = buildMessagePopover();
			this.getView()!.addDependent(this._v4Popover);
		}
		this._v4Popover.toggle(event.getSource<Control>());
	}

	public onClearMessages(): void {
		Messaging.removeAllMessages();
	}

	/**
	 * Formatter for the BadgeCustomData on the Messages buttons. Returns the
	 * count as a string when there are messages, empty string otherwise so
	 * the badge bubble disappears when the model is empty.
	 */
	public formatMessageCount(messages: unknown[] | undefined): string {
		const count = messages?.length ?? 0;
		return count > 0 ? String(count) : "";
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}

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
