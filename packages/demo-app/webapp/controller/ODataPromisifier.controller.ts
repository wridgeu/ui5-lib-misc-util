import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import { z } from "zod";
import BaseController from "./BaseController";

const DEMO_ORDER_KEY = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')";
const DEMO_CREATED_ORDER_KEY = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='9999999')";

/** The `WarehouseOrderSet` fields the demo relies on; other properties pass through. */
const WarehouseOrder = z.looseObject({
	Warehouse: z.string(),
	WarehouseOrder: z.string(),
	WarehouseOrderStatus: z.string(),
});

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
	private _odata!: ODataV2ModelPromisifier;

	public onInit(): void {
		const view = this.getView()!;
		this._odata = this.getOwnerComponent().getODataService();
		const resultState: IResultState = {
			operation: "",
			status: "",
			elapsedMs: 0,
			payload: "",
		};
		view.setModel(new TypedJSONModel<IResultState>(resultState), "result");
	}

	public async onV2Read(): Promise<void> {
		await this._run("read", () => this._odata.read(DEMO_ORDER_KEY, { parse: WarehouseOrder }));
	}

	public async onV2ReadExpand(): Promise<void> {
		await this._run("read+expand", () =>
			this._odata.read(DEMO_ORDER_KEY, {
				urlParameters: { $expand: "to_WarehouseTask" },
			}),
		);
	}

	public async onV2Create(): Promise<void> {
		await this._run("create", () =>
			this._odata.create("/WarehouseOrderSet", {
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
			this._odata.update(DEMO_CREATED_ORDER_KEY, { TotalWeight: "2.000" }),
		);
	}

	public async onV2Remove(): Promise<void> {
		await this._run("remove", () => this._odata.remove(DEMO_CREATED_ORDER_KEY));
	}

	public async onV2Lock(): Promise<void> {
		await this._run("LockWarehouseOrder", () =>
			this._odata.callFunction("/LockWarehouseOrder", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
			}),
		);
	}

	public async onV2Unlock(): Promise<void> {
		await this._run("UnlockWarehouseOrder", () =>
			this._odata.callFunction("/UnlockWarehouseOrder", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
			}),
		);
	}

	public async onV2Confirm(): Promise<void> {
		await this._run("ConfirmWarehouseTaskProduct", () =>
			this._odata.callFunction("/ConfirmWarehouseTaskProduct", {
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
			this._odata.callFunction("/ConfirmWarehouseTaskProduct", {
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

	private async _run(label: string, invoke: () => Promise<unknown>): Promise<void> {
		const t0 = performance.now();
		const resultModel = this.getView()!.getModel("result") as TypedJSONModel<IResultState>;
		try {
			const payload = await invoke();
			// `remove` resolves with `undefined`; JSON.stringify(undefined) returns
			// undefined, which would blank the pane.
			const serialized =
				payload === undefined ? "(no response body)" : JSON.stringify(payload, null, 2);
			resultModel.setData({
				operation: label,
				status: "resolved",
				elapsedMs: Math.round(performance.now() - t0),
				payload: serialized,
			});
		} catch (err) {
			const message = (err as { message?: string } | null)?.message ?? String(err);
			resultModel.setData({
				operation: label,
				status: "rejected",
				elapsedMs: Math.round(performance.now() - t0),
				payload: message,
			});
			const bundle = await this.getResourceBundle();
			this.getOwnerComponent()
				.getMessageHandler()
				.showError(bundle.getText("odataPromisifier.callFailed", [label]) ?? "", {
					error: err,
				});
		}
	}
}
