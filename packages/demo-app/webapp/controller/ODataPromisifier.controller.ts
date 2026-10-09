import Filter from "sap/ui/model/Filter";
import FilterOperator from "sap/ui/model/FilterOperator";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type ODataV4ModelHelper from "ui5/misc/util/odata/ODataV4ModelHelper";
import { z } from "zod";
import BaseController from "./BaseController";

const DEMO_ORDER_KEY = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')";
const DEMO_CREATED_ORDER_KEY = "/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='9999999')";

/** Schema namespace of the V4 service, for the qualified name in _confirmTask. */
const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";
const V4_ORDER = {
	entitySet: "WarehouseOrder",
	key: { Warehouse: "1710", WarehouseOrder: "1000001" },
};
const V4_ORDER_SELECT = { $select: "Warehouse,WarehouseOrder,WarehouseOrderStatus" };

/** The `WarehouseOrderSet` fields the demo relies on; other properties pass through. */
const WarehouseOrder = z.looseObject({
	Warehouse: z.string(),
	WarehouseOrder: z.string(),
	WarehouseOrderStatus: z.string(),
});

/** The V4 `WarehouseOrder` fields the demo relies on; other properties pass through. */
const V4Order = z.looseObject({
	Warehouse: z.string(),
	WarehouseOrder: z.string(),
	WarehouseOrderStatus: z.string(),
});

/** The V4 `WarehouseTask` fields the demo relies on; other properties pass through. */
const V4Task = z.looseObject({
	Warehouse: z.string(),
	WarehouseTask: z.string(),
	WarehouseOrder: z.string(),
	WarehouseTaskStatus: z.string(),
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
	private _odataV4!: ODataV4ModelHelper;

	public onInit(): void {
		const view = this.getView()!;
		this._odata = this.getOwnerComponent().getODataService();
		this._odataV4 = this.getOwnerComponent().getODataV4Helper();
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

	public async onV4Read(): Promise<void> {
		await this._run("V4 requestObject", () =>
			this._odataV4.requestObject(V4_ORDER, { parameters: V4_ORDER_SELECT, parse: V4Order }),
		);
	}

	public async onV4ReadMissing(): Promise<void> {
		await this._run("V4 requestObject (missing)", () =>
			this._odataV4.requestObject(
				{ entitySet: "WarehouseOrder", key: { Warehouse: "1710", WarehouseOrder: "1000999" } },
				{ parameters: V4_ORDER_SELECT, parse: V4Order },
			),
		);
	}

	public async onV4ParseFailure(): Promise<void> {
		await this._run("V4 requestObject (parse failure)", () =>
			this._odataV4.requestObject(V4_ORDER, {
				parameters: V4_ORDER_SELECT,
				parse: V4Order.extend({ WarehouseOrderStatus: z.literal("LOCK") }),
			}),
		);
	}

	public async onV4ListTasks(): Promise<void> {
		await this._run("V4 requestList", () =>
			this._odataV4.requestList("/WarehouseTask", {
				filters: new Filter("WarehouseOrder", FilterOperator.EQ, "1000002"),
				parse: z.array(V4Task),
			}),
		);
	}

	public async onV4Lock(): Promise<void> {
		await this._run("V4 LockWarehouseOrder", () =>
			this._odataV4.invoke("LockWarehouseOrder", { entity: V4_ORDER, parse: V4Order }),
		);
	}

	public async onV4Unlock(): Promise<void> {
		await this._run("V4 UnlockWarehouseOrder", () =>
			this._odataV4.invoke("UnlockWarehouseOrder", { entity: V4_ORDER, parse: V4Order }),
		);
	}

	public async onV4Confirm(): Promise<void> {
		await this._run("V4 ConfirmWarehouseTaskProduct", () => this._confirmTask("2000001"));
	}

	public async onV4ConfirmBatch(): Promise<void> {
		await this._run("V4 submitBatch confirmBatch", async () => {
			// 2000011 belongs to the locked order 1000091, so the changeset fails.
			const calls = [
				this._confirmTask("2000003", "confirmBatch"),
				this._confirmTask("2000011", "confirmBatch"),
			];
			await this._odataV4.submitBatch("confirmBatch");
			return Promise.all(calls);
		});
	}

	private _confirmTask(task: string, groupId?: string): Promise<z.infer<typeof V4Task>> {
		return this._odataV4.invoke(NS + ".ConfirmWarehouseTaskProduct", {
			entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: task } },
			parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" },
			groupId,
			parse: V4Task,
		});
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
			if (reportedToMessaging(err)) return;
			const bundle = await this.getResourceBundle();
			this.getOwnerComponent()
				.getMessageHandler()
				.showError(bundle.getText("odataPromisifier.callFailed", [label]) ?? "", {
					error: err,
				});
		}
	}
}

/**
 * A backend failure is already in Messaging, where the component's
 * MessageHandler shows it; a second dialog would repeat it. V4 errors carry an
 * HTTP `status`; V2 errors carry `statusCode`, which is 0 for an aborted
 * request that never reached Messaging. A batch counts when every failed call
 * is one.
 */
function reportedToMessaging(error: unknown): boolean {
	if (error instanceof AggregateError) return error.errors.every(reportedToMessaging);
	const e = error as { status?: unknown; statusCode?: unknown; canceled?: unknown } | null;
	if (typeof e?.status === "number") return !e.canceled;
	return e?.statusCode !== undefined && Number(e.statusCode) !== 0;
}
