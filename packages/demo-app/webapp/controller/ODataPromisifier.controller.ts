import type V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import JSONModel from "sap/ui/model/json/JSONModel";
import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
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
	private _promisifier!: ODataV2ModelPromisifier;

	public onInit(): void {
		const view = this.getView()!;
		// v2 is manifest-declared and component-scoped; Component.init wires
		// the MessageHandler subscription once for the whole app.
		const v2 = this.getOwnerComponent().getModel("v2") as V2ODataModel;
		this._promisifier = new ODataV2ModelPromisifier(v2);
		const resultState: IResultState = {
			operation: "",
			status: "",
			elapsedMs: 0,
			payload: "",
		};
		view.setModel(new JSONModel(resultState), "result");
	}

	public onExit(): void {
		this._promisifier?.destroy();
	}

	public async onV2Read(): Promise<void> {
		await this._run("read", () => this._promisifier.read(DEMO_ORDER_KEY, {}));
	}

	public async onV2ReadExpand(): Promise<void> {
		await this._run("read+expand", () =>
			this._promisifier.read(DEMO_ORDER_KEY, {
				urlParameters: { $expand: "to_WarehouseTask" },
			}),
		);
	}

	public async onV2Create(): Promise<void> {
		await this._run("create", () =>
			this._promisifier.create("/WarehouseOrderSet", {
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
			this._promisifier.update(DEMO_CREATED_ORDER_KEY, { TotalWeight: "2.000" }),
		);
	}

	public async onV2Remove(): Promise<void> {
		await this._run("remove", () => this._promisifier.remove(DEMO_CREATED_ORDER_KEY));
	}

	public async onV2Lock(): Promise<void> {
		await this._run("LockWarehouseOrder", () =>
			this._promisifier.callFunction("/LockWarehouseOrder", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
			}),
		);
	}

	public async onV2Unlock(): Promise<void> {
		await this._run("UnlockWarehouseOrder", () =>
			this._promisifier.callFunction("/UnlockWarehouseOrder", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
			}),
		);
	}

	public async onV2Confirm(): Promise<void> {
		await this._run("ConfirmWarehouseTaskProduct", () =>
			this._promisifier.callFunction("/ConfirmWarehouseTaskProduct", {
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
			this._promisifier.callFunction("/ConfirmWarehouseTaskProduct", {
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
