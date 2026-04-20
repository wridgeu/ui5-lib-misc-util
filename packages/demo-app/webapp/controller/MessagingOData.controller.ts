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

/**
 * @namespace demo.util.app.controller
 */
export default class MessagingOData extends BaseController {
	private _v2Popover?: MessagePopover;
	private _v4Popover?: MessagePopover;

	public onInit(): void {
		const v2 = new V2ODataModel({ serviceUrl: V2_SERVICE_URL, useBatch: true });
		const v4 = new V4ODataModel({
			serviceUrl: V4_SERVICE_URL,
			operationMode: "Server",
		});
		this.getView()!.setModel(v2, "v2");
		this.getView()!.setModel(v4, "v4");

		const handler = this.getOwnerComponent().getMessageHandler();
		handler.attachToModel(v2);
		handler.attachToModel(v4);
	}

	public async onV2HappyRead(): Promise<void> {
		const v2 = this.getView()!.getModel("v2") as V2ODataModel;
		try {
			await new Promise<void>((resolve, reject) => {
				v2.read("/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')", {
					success: () => {
						resolve();
					},
					error: (err: unknown) => {
						reject(err as Error);
					},
				});
			});
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess("WarehouseOrder 1000001 loaded");
		} catch (err) {
			this.getOwnerComponent()
				.getMessageHandler()
				.showError("Read failed", {
					error: err as Error,
				});
		}
	}

	public async onV4HappyRead(): Promise<void> {
		const v4 = this.getView()!.getModel("v4") as V4ODataModel;
		try {
			await v4
				.bindContext("/WarehouseOrder(Warehouse='1710',WarehouseOrder='1000001')")
				.requestObject();
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess("WarehouseOrder 1000001 loaded (V4)");
		} catch (err) {
			this.getOwnerComponent()
				.getMessageHandler()
				.showError("Read failed", {
					error: err as Error,
				});
		}
	}

	public onOpenV2Popover(event: Event): void {
		this._openPopover(event, "_v2Popover");
	}

	public onOpenV4Popover(event: Event): void {
		this._openPopover(event, "_v4Popover");
	}

	private _openPopover(event: Event, key: "_v2Popover" | "_v4Popover"): void {
		if (!this[key]) {
			this[key] = new MessagePopover({
				items: {
					path: "message>/",
					template: new MessageItem({
						type: "{message>type}",
						title: "{message>message}",
					}),
				},
			});
			this.getView()!.addDependent(this[key]!);
		}
		this[key]!.toggle(event.getSource() as Button);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
