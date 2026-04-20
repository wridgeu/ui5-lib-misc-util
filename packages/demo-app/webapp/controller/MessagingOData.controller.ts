import type Button from "sap/m/Button";
import MessageItem from "sap/m/MessageItem";
import MessagePopover from "sap/m/MessagePopover";
import type Event from "sap/ui/base/Event";
import MessageType from "sap/ui/core/message/MessageType";
import V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import V4ODataModel from "sap/ui/model/odata/v4/ODataModel";
import BaseController from "./BaseController";

const V2_SERVICE_URL = "/sap/opu/odata/sap/API_WAREHOUSEORDER_2/";
const V4_SERVICE_URL =
	"/sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001/";

const HAPPY_READ_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')";
const HAPPY_READ_KEY_V4 = "/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000001')";

const NOT_FOUND_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000999')";
const NOT_FOUND_KEY_V4 = "/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000999')";

const LAYER_C_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000042')";
const LAYER_C_KEY_V4 = "/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000042')";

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
 * @namespace demo.util.app.controller
 */
export default class MessagingOData extends BaseController {
	private _v2Popover?: MessagePopover;
	private _v4Popover?: MessagePopover;

	public onInit(): void {
		const view = this.getView()!;
		const v2 = new V2ODataModel({ serviceUrl: V2_SERVICE_URL, useBatch: true });
		const v4 = new V4ODataModel({
			serviceUrl: V4_SERVICE_URL,
			operationMode: "Server",
		});
		view.setModel(v2, "v2");
		view.setModel(v4, "v4");

		const handler = this.getOwnerComponent().getMessageHandler();
		handler.attachToModel(v2);
		handler.attachToModel(v4);
	}

	public async onV2HappyRead(): Promise<void> {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		try {
			await new Promise<void>((resolve, reject) => {
				v2.read(HAPPY_READ_KEY_V2, {
					success: () => resolve(),
					error: reject,
				});
			});
			handler.showSuccess("WarehouseOrder 1000001 loaded");
		} catch (err) {
			handler.showError("Read failed", { error: err });
		}
	}

	public async onV4HappyRead(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		try {
			await v4.bindContext(HAPPY_READ_KEY_V4).requestObject();
			handler.showSuccess("WarehouseOrder 1000001 loaded (V4)");
		} catch (err) {
			handler.showError("Read failed", { error: err });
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
	 * not know about this sibling, so we parse it out of the body and push
	 * it onto the MessageModel by hand.
	 */
	public onV2LayerC(): void {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		v2.read(LAYER_C_KEY_V2, {
			success: (data: ILayerCPayload) => {
				const custom = data?._customError;
				if (custom) {
					handler.addMessage({
						type: mapSeverity(custom.severity),
						messageKey: custom.text,
						descriptionKey: custom.code,
					});
				}
			},
		});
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
			const context = v4.bindContext(BATCH_TASK_KEY_V4).getBoundContext();
			await context.requestObject();
			context.setProperty("WarehouseTaskStatus", "CONF");
			await v4.submitBatch(v4.getUpdateGroupId());
		} catch {
			// See onV4NotFound.
		}
	}

	public async onV4LayerC(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		const handler = this.getOwnerComponent().getMessageHandler();
		try {
			const payload = (await v4
				.bindContext(LAYER_C_KEY_V4)
				.requestObject()) as ILayerCPayload;
			const custom = payload?._customError;
			if (custom) {
				handler.addMessage({
					type: mapSeverity(custom.severity),
					messageKey: custom.text,
					descriptionKey: custom.code,
				});
			}
		} catch (err) {
			handler.showError("Layer C read failed", { error: err });
		}
	}

	// ---------------------------------------------------------------------------
	// Popovers + nav
	// ---------------------------------------------------------------------------

	public onOpenV2Popover(event: Event): void {
		if (!this._v2Popover) {
			this._v2Popover = buildMessagePopover();
			this.getView()!.addDependent(this._v2Popover);
		}
		this._v2Popover.toggle(event.getSource() as Button);
	}

	public onOpenV4Popover(event: Event): void {
		if (!this._v4Popover) {
			this._v4Popover = buildMessagePopover();
			this.getView()!.addDependent(this._v4Popover);
		}
		this._v4Popover.toggle(event.getSource() as Button);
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
