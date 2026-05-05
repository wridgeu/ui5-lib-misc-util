import JSONModel from "sap/ui/model/json/JSONModel";
import { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import BaseController from "./BaseController";

const DEMO_ORDER_KEY = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')";
const DEMO_CREATED_ORDER_KEY = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='9999999')";

interface IResultState {
	operation: string;
	status: string;
	elapsedMs: number;
	payload: string;
}

/**
 * @namespace demo.util.app.controller
 */
export default class ODataPromisifier extends BaseController {
	public onInit(): void {
		const view = this.getView()!;
		const resultState: IResultState = {
			operation: "",
			status: "",
			elapsedMs: 0,
			payload: "",
		};
		view.setModel(new JSONModel(resultState), "result");
	}

	public async onV2Read(): Promise<void> {
		await this._run("read", () =>
			this.getOwnerComponent().getODataService().read(DEMO_ORDER_KEY, {}),
		);
	}

	public async onV2ReadExpand(): Promise<void> {
		await this._run("read+expand", () =>
			this.getOwnerComponent()
				.getODataService()
				.read(DEMO_ORDER_KEY, {
					urlParameters: { $expand: "to_WarehouseTask" },
				}),
		);
	}

	public async onV2Create(): Promise<void> {
		await this._run("create", () =>
			this.getOwnerComponent()
				.getODataService()
				.create("/WarehouseOrderSet", {
					Warehouse: "1710",
					WarehouseOrder: "9999999",
					WarehouseOrderStatus: "OPEN",
					WarehouseOrderStatusName: "Open",
					CreationDateTime: `/Date(${Date.now()})/`,
					ExecutingResource: null,
					TotalWeight: "1.000",
					WeightUnit: "KG",
				}),
		);
	}

	public async onV2Update(): Promise<void> {
		await this._run("update", () =>
			this.getOwnerComponent()
				.getODataService()
				.update(DEMO_CREATED_ORDER_KEY, { TotalWeight: "2.000" }),
		);
	}

	public async onV2Remove(): Promise<void> {
		await this._run("remove", () =>
			this.getOwnerComponent().getODataService().remove(DEMO_CREATED_ORDER_KEY),
		);
	}

	public async onV2Lock(): Promise<void> {
		await this._run("LockWarehouseOrder", () =>
			this.getOwnerComponent()
				.getODataService()
				.callFunction("/LockWarehouseOrder", {
					httpMethod: HTTPMethod.POST,
					urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
				}),
		);
	}

	public async onV2Unlock(): Promise<void> {
		await this._run("UnlockWarehouseOrder", () =>
			this.getOwnerComponent()
				.getODataService()
				.callFunction("/UnlockWarehouseOrder", {
					httpMethod: HTTPMethod.POST,
					urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
				}),
		);
	}

	public async onV2Confirm(): Promise<void> {
		await this._run("ConfirmWarehouseTaskProduct", () =>
			this.getOwnerComponent()
				.getODataService()
				.callFunction("/ConfirmWarehouseTaskProduct", {
					httpMethod: HTTPMethod.POST,
					urlParameters: {
						Warehouse: "1710",
						WarehouseTask: "2000002",
						ActualQuantity: "1.000",
						UnitOfMeasure: "PC",
					},
				}),
		);
	}

	public async onV2ConfirmLocked(): Promise<void> {
		await this._run("ConfirmWarehouseTaskProduct (locked)", () =>
			this.getOwnerComponent()
				.getODataService()
				.callFunction("/ConfirmWarehouseTaskProduct", {
					httpMethod: HTTPMethod.POST,
					urlParameters: {
						Warehouse: "1710",
						WarehouseTask: "2000010",
						ActualQuantity: "1.000",
						UnitOfMeasure: "PC",
					},
				}),
		);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	private async _run(label: string, invoke: () => Promise<unknown>): Promise<void> {
		const t0 = performance.now();
		const resultModel = this.getView()!.getModel("result") as JSONModel;
		try {
			const payload = await invoke();
			// `remove` resolves with `undefined`; JSON.stringify would return the
			// literal string "undefined", which is confusing in the pane.
			const serialized =
				payload === undefined ? "(no response body)" : JSON.stringify(payload, null, 2);
			resultModel.setData({
				operation: label,
				status: "resolved",
				elapsedMs: Math.round(performance.now() - t0),
				payload: serialized,
			} satisfies IResultState);
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			resultModel.setData({
				operation: label,
				status: "rejected",
				elapsedMs: Math.round(performance.now() - t0),
				payload: message,
			} satisfies IResultState);
			const bundle = await this.getResourceBundle();
			this.getOwnerComponent()
				.getMessageHandler()
				.showError(bundle.getText("odataPromisifier.callFailed", [label]) ?? "", {
					error: err,
				});
		}
	}
}
