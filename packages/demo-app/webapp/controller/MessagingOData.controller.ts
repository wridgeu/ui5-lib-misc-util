import type Button from "sap/m/Button";
import MessageItem from "sap/m/MessageItem";
import MessagePopover from "sap/m/MessagePopover";
import type Event from "sap/ui/base/Event";
import V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import V4ODataModel from "sap/ui/model/odata/v4/ODataModel";
import BaseController from "./BaseController";

const V2_SERVICE_URL = "/sap/opu/odata/sap/API_WAREHOUSEORDER_2/";
const V4_SERVICE_URL =
	"/sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001/";

const HAPPY_READ_KEY_V2 = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')";
const HAPPY_READ_KEY_V4 = "/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000001')";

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
