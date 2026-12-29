import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type List from "sap/m/List";
import type { ListBase$ItemPressEvent } from "sap/m/ListBase";
import MessageToast from "sap/m/MessageToast";
import ObjectIdentifier from "sap/m/ObjectIdentifier";
import type VBox from "sap/m/VBox";
import { InvisibleMessageMode } from "sap/ui/core/library";
import Filter from "sap/ui/model/Filter";
import FilterOperator from "sap/ui/model/FilterOperator";
import Sorter from "sap/ui/model/Sorter";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import type Context from "sap/ui/model/odata/v4/Context";
import type ODataListBinding from "sap/ui/model/odata/v4/ODataListBinding";
import type ODataModel from "sap/ui/model/odata/v4/ODataModel";
import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type ODataV4ModelHelper from "ui5/misc/util/odata/ODataV4ModelHelper";
import { z } from "zod";
import BaseController from "./BaseController";

const DEMO_ORDER = "1000001";
const DEMO_CREATED_ORDER = "9999999";

// #region doc:odata-v4-constants
/** Schema namespace of the V4 service, for the qualified name in _confirmTask. */
const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";
const V4_ORDER = {
	entitySet: "WarehouseOrder",
	key: { Warehouse: "1710", WarehouseOrder: "1000001" },
};
const V4_ORDER_SELECT = { $select: "Warehouse,WarehouseOrder,WarehouseOrderStatus" };
// #endregion doc:odata-v4-constants

// #region doc:odata-zod-schema
/** The V2 and V4 order fields the demo relies on; other properties pass through. */
const WarehouseOrder = z.looseObject({
	Warehouse: z.string(),
	WarehouseOrder: z.string(),
	WarehouseOrderStatus: z.string(),
});
// #endregion doc:odata-zod-schema

// #region doc:odata-v4-task-schema
/** The V4 `WarehouseTask` fields the demo relies on; other properties pass through. */
const V4Task = z.looseObject({
	Warehouse: z.string(),
	WarehouseTask: z.string(),
	WarehouseOrder: z.string(),
	WarehouseTaskStatus: z.string(),
});
// #endregion doc:odata-v4-task-schema

// #region doc:odata-require-array
/** A function parser: returns the value or throws, here to demand a collection. */
function requireArray(value: unknown): unknown[] {
	if (!Array.isArray(value)) throw new Error("Expected a list of tasks");
	return value;
}
// #endregion doc:odata-require-array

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
	private _keptTask?: Context;
	private _exited = false;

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
		// The router caches this view, so navigation does not trigger onExit.
		view.addEventDelegate({ onBeforeHide: () => this.onReleaseTask() });
	}

	public onLoadTasks(): void {
		const list = this.byId("liveTaskList") as List;
		list.setVisible(true);
		const binding = list.getBinding("items") as ODataListBinding;
		if (binding.isSuspended()) binding.resume();
		else binding.refresh();
	}

	public onKeepTask(event: ListBase$ItemPressEvent): void {
		const row = event.getParameter("listItem")!.getBindingContext("liveTasks")!;
		const model = row.getModel() as ODataModel;
		this._clearKeptTask();
		this._keptTask = model.getKeepAliveContext(row.getPath());
		(this.byId("taskDetails") as VBox).addItem(
			new ObjectIdentifier({
				title: "{liveTasks>WarehouseTask}",
				text: "{liveTasks>Product}",
			}).setBindingContext(this._keptTask, "liveTasks"),
		);
		(this.byId("keptTask") as VBox).setVisible(true);
		const binding = event.getSource().getBinding("items") as ODataListBinding;
		binding.filter(
			new Filter("WarehouseTask", FilterOperator.NE, row.getProperty("WarehouseTask")),
		);
	}

	public onReleaseTask(): void {
		if (!this._keptTask) return;
		this._clearKeptTask();
		const list = this.byId("liveTaskList") as List;
		(list.getBinding("items") as ODataListBinding).filter([]);
	}

	public onExit(): void {
		this._exited = true;
		this._clearKeptTask();
		this.getView()?.getModel("result")?.destroy();
	}

	private _clearKeptTask(): void {
		if (!this._keptTask) return;
		(this.byId("taskDetails") as VBox | undefined)?.destroyItems();
		(this.byId("keptTask") as VBox | undefined)?.setVisible(false);
		this._keptTask.setKeepAlive(false);
		this._keptTask = undefined;
	}

	public async onV2Read(): Promise<void> {
		await this._run("odataPromisifier.read", () =>
			this._odata.read(this._orderKey(DEMO_ORDER), { parse: WarehouseOrder }),
		);
	}

	public async onV2ReadFiltered(): Promise<void> {
		await this._run("odataPromisifier.readFiltered", () =>
			this._odata.read("/WarehouseTaskSet", {
				filters: [new Filter("WarehouseOrder", FilterOperator.EQ, "1000002")],
				sorters: [new Sorter("WarehouseTask", true)],
			}),
		);
	}

	public async onV2ReadExpand(): Promise<void> {
		await this._run("odataPromisifier.readExpand", () =>
			this._odata.read(this._orderKey(DEMO_ORDER), {
				urlParameters: { $expand: "to_WarehouseTask" },
			}),
		);
	}

	public async onV2Create(): Promise<void> {
		await this._run("odataPromisifier.create", () =>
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
		await this._run("odataPromisifier.update", () =>
			this._odata.update(this._orderKey(DEMO_CREATED_ORDER), { TotalWeight: "2.000" }),
		);
	}

	public async onV2UpdateIfMatch(): Promise<void> {
		await this._run("odataPromisifier.updateIfMatch", () =>
			this._odata.update(
				this._orderKey(DEMO_CREATED_ORDER),
				{ TotalWeight: "2.000" },
				{ eTag: "*" },
			),
		);
	}

	public async onV2Remove(): Promise<void> {
		await this._run("odataPromisifier.remove", () =>
			this._odata.remove(this._orderKey(DEMO_CREATED_ORDER)),
		);
	}

	public async onV2ReadCreated(): Promise<void> {
		await this._run("odataPromisifier.readCreated", () =>
			this._odata.read(this._orderKey(DEMO_CREATED_ORDER), { parse: WarehouseOrder }),
		);
	}

	// #region doc:odata-v2-lock
	public async onV2Lock(): Promise<void> {
		await this._run("odataPromisifier.lock", () =>
			this._odata.callFunction("/LockWarehouseOrder", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
			}),
		);
	}
	// #endregion doc:odata-v2-lock

	public async onV2Unlock(): Promise<void> {
		await this._run("odataPromisifier.unlock", () =>
			this._odata.callFunction("/UnlockWarehouseOrder", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
			}),
		);
	}

	public async onV2Confirm(): Promise<void> {
		await this._run("odataPromisifier.confirm", () =>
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

	// #region doc:odata-v2-confirm-locked
	public async onV2ConfirmLocked(): Promise<void> {
		await this._run("odataPromisifier.confirmLocked", () =>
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
	// #endregion doc:odata-v2-confirm-locked

	// #region doc:odata-v4-reads
	public async onV4Read(): Promise<void> {
		await this._run("odataPromisifier.v4Read", () =>
			this._odataV4.requestObject(V4_ORDER, {
				parameters: V4_ORDER_SELECT,
				parse: WarehouseOrder,
			}),
		);
	}

	public async onV4ReadMissing(): Promise<void> {
		await this._run("odataPromisifier.v4ReadMissing", () =>
			this._odataV4.requestObject(
				{
					entitySet: "WarehouseOrder",
					key: { Warehouse: "1710", WarehouseOrder: "1000999" },
				},
				{ parameters: V4_ORDER_SELECT, parse: WarehouseOrder },
			),
		);
	}

	public async onV4ParseFailure(): Promise<void> {
		await this._run("odataPromisifier.v4ParseFailure", () =>
			this._odataV4.requestObject(V4_ORDER, {
				parameters: V4_ORDER_SELECT,
				parse: WarehouseOrder.extend({ WarehouseOrderStatus: z.literal("LOCK") }),
			}),
		);
	}
	// #endregion doc:odata-v4-reads

	public async onV4ReadIncompleteKey(): Promise<void> {
		await this._run("odataPromisifier.v4ReadIncompleteKey", () =>
			this._odataV4.requestObject({
				entitySet: "WarehouseOrder",
				key: { Warehouse: "1710" },
			}),
		);
	}

	public async onV4InvokeUnknown(): Promise<void> {
		await this._run("odataPromisifier.v4InvokeUnknown", () =>
			this._odataV4.invoke("NoSuchOperation"),
		);
	}

	// #region doc:odata-v4-list
	public async onV4ListTasks(): Promise<void> {
		await this._run("odataPromisifier.v4ListTasks", () =>
			this._odataV4.requestList("/WarehouseTask", {
				filters: new Filter("WarehouseOrder", FilterOperator.EQ, "1000002"),
				sorters: new Sorter("WarehouseTask", true),
				length: 2,
				parameters: {
					$select: "Warehouse,WarehouseTask,WarehouseOrder,WarehouseTaskStatus",
				},
				parse: requireArray,
			}),
		);
	}
	// #endregion doc:odata-v4-list

	public async onCopyResult(): Promise<void> {
		const model = this.getView()!.getModel("result") as TypedJSONModel<IResultState>;
		let key = "odataPromisifier.copied";
		try {
			await navigator.clipboard.writeText(model.getProperty("/payload"));
		} catch {
			key = "odataPromisifier.copyFailed";
		}
		if (this._exited) return;
		const bundle = await this.getResourceBundle();
		if (this._exited) return;
		const text = bundle.getText(key) ?? "";
		MessageToast.show(text);
		this.announce(text, InvisibleMessageMode.Polite);
	}

	// #region doc:odata-v4-lock-unlock
	public async onV4Lock(): Promise<void> {
		await this._run("odataPromisifier.v4Lock", () =>
			this._odataV4.invoke("LockWarehouseOrder", { entity: V4_ORDER, parse: WarehouseOrder }),
		);
	}

	public async onV4Unlock(): Promise<void> {
		await this._run("odataPromisifier.v4Unlock", () =>
			this._odataV4.invoke("UnlockWarehouseOrder", {
				entity: V4_ORDER,
				parse: WarehouseOrder,
			}),
		);
	}
	// #endregion doc:odata-v4-lock-unlock

	// #region doc:odata-v4-confirm
	public async onV4Confirm(): Promise<void> {
		await this._run("odataPromisifier.v4Confirm", () => this._confirmTask("2000001"));
	}
	// #endregion doc:odata-v4-confirm

	// #region doc:odata-v4-batch
	public async onV4ConfirmBatch(): Promise<void> {
		await this._run("odataPromisifier.v4ConfirmBatch", async () => {
			// 2000011 belongs to the locked order 1000091, so the changeset fails.
			const calls = [
				this._confirmTask("2000003", "confirmBatch"),
				this._confirmTask("2000011", "confirmBatch"),
			];
			await this._odataV4.submitBatch("confirmBatch");
			return Promise.all(calls);
		});
	}
	// #endregion doc:odata-v4-batch

	// #region doc:odata-v4-confirm-helper
	private _confirmTask(task: string, groupId?: string): Promise<z.infer<typeof V4Task>> {
		return this._odataV4.invoke(NS + ".ConfirmWarehouseTaskProduct", {
			entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: task } },
			parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" },
			groupId,
			parse: V4Task,
		});
	}
	// #endregion doc:odata-v4-confirm-helper

	/** The V2 key path of a demo order, built by the model's `createKey`. */
	private _orderKey(order: string): string {
		return this._odata.createKey("/WarehouseOrderSet", {
			Warehouse: "1710",
			WarehouseOrder: order,
		});
	}

	private _publish(
		bundle: ResourceBundle,
		label: string,
		status: "resolved" | "rejected",
		t0: number,
		payload: string,
	): void {
		const resultModel = this.getView()!.getModel("result") as TypedJSONModel<IResultState>;
		resultModel.setData({
			operation: label,
			status,
			elapsedMs: Math.round(performance.now() - t0),
			payload,
		});
		this.announce(
			bundle.getText(`odataPromisifier.announce.${status}`, [label]) ?? "",
			InvisibleMessageMode.Polite,
		);
	}

	/** Runs one call and publishes its outcome under the pressed button's text (`labelKey`). */
	private async _run(labelKey: string, invoke: () => Promise<unknown>): Promise<void> {
		const bundle = await this.getResourceBundle();
		if (this._exited) return;
		const protocol = labelKey.startsWith("odataPromisifier.v4") ? "V4" : "V2";
		const label = `${protocol}: ${bundle.getText(labelKey) ?? labelKey}`;
		const t0 = performance.now();
		try {
			const payload = await invoke();
			if (this._exited) return;
			// `remove` resolves with `undefined`; JSON.stringify(undefined) returns
			// undefined, which would blank the pane.
			const serialized =
				payload === undefined ? "(no response body)" : JSON.stringify(payload, null, 2);
			this._publish(bundle, label, "resolved", t0, serialized);
		} catch (err) {
			if (this._exited) return;
			const message = (err as { message?: string } | null)?.message ?? String(err);
			this._publish(bundle, label, "rejected", t0, describeRejection(err));
			if (reportedToMessaging(err)) return;
			this.getOwnerComponent()
				.getMessageHandler()
				.showError(bundle.getText("odataPromisifier.callFailed", [label, message]) ?? "", {
					error: err,
				});
		}
	}
}

/**
 * The rejection as pane text: its message, then the HTTP status and the
 * response body a backend failure carries (V2: `statusCode` and
 * `responseText`; V4: `status` and the parsed `error`).
 */
function describeRejection(error: unknown): string {
	const e = error as {
		message?: string;
		status?: unknown;
		statusCode?: unknown;
		statusText?: string;
		responseText?: string;
		error?: unknown;
	} | null;
	const lines = [e?.message ?? String(error)];
	const status = e?.status ?? e?.statusCode;
	if (status !== undefined) lines.push(`HTTP ${String(status)} ${e?.statusText ?? ""}`.trim());
	if (e?.responseText) lines.push(prettyJson(e.responseText));
	else if (e?.error !== undefined) lines.push(JSON.stringify(e.error, null, 2));
	return lines.join("\n\n");
}

/** `text` re-indented when it is JSON, else unchanged. */
function prettyJson(text: string): string {
	try {
		return JSON.stringify(JSON.parse(text), null, 2);
	} catch {
		return text;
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
