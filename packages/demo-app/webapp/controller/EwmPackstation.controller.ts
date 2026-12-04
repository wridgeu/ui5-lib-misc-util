import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type { Button$PressEvent } from "sap/m/Button";
import type { ListBase$SelectionChangeEvent } from "sap/m/ListBase";
import type { Select$ChangeEvent } from "sap/m/Select";
import { InvisibleMessageMode } from "sap/ui/core/library";
import MessageType from "sap/ui/core/message/MessageType";
import type View from "sap/ui/core/mvc/View";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import Filter from "sap/ui/model/Filter";
import FilterOperator from "sap/ui/model/FilterOperator";
import JSONModel from "sap/ui/model/json/JSONModel";
import ActionState from "ui5/misc/util/actions/ActionState";
import type { DialogHandle } from "ui5/misc/util/dialog/DialogProvider";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";
import type { CellGrid$DropEvent } from "ui5/misc/util/gridvis/cellgrid/CellGrid";
import type { CompartmentGrid$ItemPressEvent } from "ui5/misc/util/gridvis/compartmentgrid/CompartmentGrid";
import type ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import {
	classifyScan,
	computeSpaceGauge,
	computeWeightGauge,
	derivePackstationState,
	ewmPackstationRules,
	findOpenTaskByScan,
	initialEwmPackstationState,
	isTaskOpen,
	packstationErrorKey,
	parseShippingHu,
	parseShippingHuList,
	parseSourceHu,
	parseTask,
	projectCompartments,
	shippingHuPath,
	sourceHuPath,
	WAREHOUSE,
	type CompartmentViewItem,
	type EwmPackAction,
	type EwmPackstationState,
	type PickPackTask,
	type ShippingHUItem,
	type ShippingHandlingUnit,
	type SourceHandlingUnit,
} from "../model/ewmPackstation";
import BaseController from "./BaseController";

interface WorkstationViewData {
	sourceHu: SourceHandlingUnit | null;
	compartments: CompartmentViewItem[];
	tasks: PickPackTask[];
	selectedTaskId: string;
	selectedTask: PickPackTask | null;
	selectedCompartmentKey: string;
	shippingHus: ShippingHandlingUnit[];
	activeShipHuId: string;
	activeShipHu: ShippingHandlingUnit | null;
	weightGauge: { percent: number; state: "Success" | "Warning" | "Error" | "None" };
	weightGaugeText: string;
	spaceGaugeText: string;
	destViewMode: "layout" | "summary";
	stale: boolean;
	deliveryProgressText: string;
	deliveryComplete: boolean;
	dialog: {
		packagingMaterial: string;
		exceptionCode: string;
		exceptionNote: string;
	};
}

function emptyViewData(): WorkstationViewData {
	return {
		sourceHu: null,
		compartments: [],
		tasks: [],
		selectedTaskId: "",
		selectedTask: null,
		selectedCompartmentKey: "",
		shippingHus: [],
		activeShipHuId: "",
		activeShipHu: null,
		weightGauge: { percent: 0, state: "None" },
		weightGaugeText: "",
		spaceGaugeText: "",
		destViewMode: "layout",
		stale: false,
		deliveryProgressText: "",
		deliveryComplete: false,
		dialog: {
			packagingMaterial: "CART-M",
			exceptionCode: "BIDP",
			exceptionNote: "",
		},
	};
}

/**
 * Goods-to-Person Pick & Pack Workstation (PK01):
 * combines a divided Source HU (`CompartmentGrid`), Shipping HU layout (`CellGrid`)
 * with Layout/Summary toggle, lower `IconTabBar` for Warehouse Tasks and Packed
 * Contents, unified `ScannerInput`, `FocusHandler`, `ActionState`, `DialogManager`,
 * `MessageHandler`, and ETag-guarded OData V2 writes via `ODataV2ModelPromisifier`.
 *
 * @namespace demo.util.app.controller
 */
export default class EwmPackstation extends BaseController {
	private actions!: ActionState<EwmPackstationState, EwmPackAction>;
	private odata!: ODataV2ModelPromisifier;
	private focusHandler!: FocusHandler;
	private wsModel!: JSONModel;
	private activeDialog?: DialogHandle;
	private bundle?: ResourceBundle;
	private destroyed = false;
	private active = true;
	private visitEpoch = 0;

	private sourceHu: SourceHandlingUnit | null = null;
	private shippingHus: ShippingHandlingUnit[] = [];
	private selectedTaskId = "";
	private activeShipHuId = "";
	private staleHuIds = new Set<string>();

	public onInit(): void {
		const view = this.getView() as View;
		this.odata = this.getOwnerComponent().getEwmPackstationService();
		this.focusHandler = new FocusHandler(view);
		this.wsModel = new JSONModel(emptyViewData());
		this.actions = new ActionState({
			state: { ...initialEwmPackstationState },
			rules: ewmPackstationRules,
			explainWhenDisabled: ["pickOne", "pickAll", "weighHu", "closeHu"],
			dropWhileBusy: true,
			handlers: {
				scan: (code) => (typeof code === "string" ? this.handleScan(code) : undefined),
				createShippingHu: () => this.createShippingHu(),
				pickOne: () => this.confirmSelectedTask(1),
				pickAll: () => this.confirmSelectedTask("all"),
				unpackItem: (item) =>
					typeof item === "object" && item !== null
						? this.unpackShippingItem(item as ShippingHUItem)
						: undefined,
				reportException: () => this.submitException(),
				weighHu: () => this.weighActiveHu(),
				printLabel: () => this.printActiveLabel(),
				closeHu: () => this.closeActiveHu(),
				reloadHu: () => this.reloadActiveHu(),
				simulateConflict: () => this.simulateExternalConflict(),
			},
			getText: (key) => this.text(key),
		});
		view.setModel(this.wsModel, "ws");
		view.setModel(this.actions.getModel(), "actions");
		this.getRouter()?.attachRouteMatched(this.onRouteMatched, this);
		void this.getResourceBundle().then((bundle) => {
			if (this.destroyed) return;
			this.bundle = bundle;
			this.actions.refresh();
		});
	}

	public onExit(): void {
		this.destroyed = true;
		this.active = false;
		this.visitEpoch += 1;
		this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
		this.activeDialog?.destroy();
		this.activeDialog = undefined;
		this.actions.destroy();
		this.focusHandler.destroy();
		this.wsModel.destroy();
	}

	private onRouteMatched(event: Router$RouteMatchedEvent): void {
		if (event.getParameter("name") === "ewmPackstation") {
			this.active = true;
			this.focusHandler.set("workstationScanInput");
			return;
		}
		if (!this.active) return;
		this.active = false;
		this.visitEpoch += 1;
		this.activeDialog?.destroy();
		this.activeDialog = undefined;
		this.focusHandler.clear();
		this.resetLocalState();
	}

	private resetLocalState(): void {
		this.sourceHu = null;
		this.shippingHus = [];
		this.selectedTaskId = "";
		this.activeShipHuId = "";
		this.staleHuIds.clear();
		this.wsModel.setData(emptyViewData());
		this.actions.setState({ ...initialEwmPackstationState });
	}

	private isStaleVisit(epoch: number): boolean {
		return this.destroyed || !this.active || epoch !== this.visitEpoch;
	}

	public onScan(event: ScannerInput$SubmitEvent): void {
		const code = event.getParameter("value");
		if (code && !this.activeDialog) {
			void this.actions.execute("scan", code);
		}
	}

	public onQuickScan(event: Button$PressEvent): void {
		const barcode = event.getSource().data("barcode");
		if (typeof barcode === "string" && !this.activeDialog) {
			void this.actions.execute("scan", barcode);
		}
	}

	public onQuickScanActiveEan(): void {
		const task = this.getSelectedTask();
		if (task?.ean && !this.activeDialog) {
			void this.actions.execute("scan", task.ean);
		}
	}

	public async onAction(action: EwmPackAction): Promise<void> {
		const result = await this.actions.execute(action);
		if (this.destroyed) return;
		const message = String(this.actions.getModel().getProperty("/message") ?? "");
		if (message) {
			this.announce(
				message,
				result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
			);
		}
	}

	// #region doc:ewm-packstation-bidirectional-sync
	public onCompartmentPress(event: CompartmentGrid$ItemPressEvent): void {
		const logPos = Number(event.getParameter("key"));
		const task = this.sourceHu?.tasks.find((t) => t.sourceLogPos === logPos);
		if (!task || !event.getParameter("selected")) {
			// Veto empty/other-WO taps and accidental toggle-off so the active pick target stays locked.
			event.preventDefault();
			return;
		}
		this.selectedTaskId = task.warehouseTask;
		this.syncViewModel();
	}

	public onTaskSelectionChange(event: ListBase$SelectionChangeEvent): void {
		const item = event.getParameter("listItem");
		const ctx = item?.getBindingContext("ws");
		const taskId = ctx?.getProperty("warehouseTask");
		if (typeof taskId === "string") {
			this.selectedTaskId = taskId;
			this.syncViewModel();
		}
	}
	// #endregion doc:ewm-packstation-bidirectional-sync

	public onShippingHuChange(event: Select$ChangeEvent): void {
		const key = event.getParameter("selectedItem")?.getKey();
		if (key) {
			this.activeShipHuId = key;
			this.syncViewModel();
		}
	}

	public async onPackedItemDrop(event: CellGrid$DropEvent): Promise<void> {
		const shipHu = this.getActiveShipHu();
		const itemKey = event.getParameter("draggedItem")?.getKey();
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		if (!shipHu || !itemKey || !col || !row) return;
		const epoch = this.visitEpoch;
		try {
			await this.odata.callFunction("/MovePackedItem", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					Warehouse: WAREHOUSE,
					ShippingHU: shipHu.shippingHu,
					ItemNumber: itemKey,
					GridColumn: String(col),
					GridRow: String(row),
				},
			});
			if (this.isStaleVisit(epoch)) return;
			await this.refreshWorkstation(epoch);
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, itemKey, () => this.refocusScanner());
		}
	}

	public onUnpackItem(event: Button$PressEvent): void {
		const ctx = event.getSource().getBindingContext("ws");
		const item = ctx?.getObject() as ShippingHUItem | undefined;
		if (item) {
			void this.actions.execute("unpackItem", item);
		}
	}

	public onOpenCreateShippingHu(): void {
		if (!this.sourceHu || this.activeDialog) return;
		this.wsModel.setProperty("/dialog/packagingMaterial", "CART-M");
		this.openModal("ewmCreateShippingHu", "EwmCreateShippingHu");
	}

	public onConfirmCreateShippingHu(): void {
		void this.onAction("createShippingHu");
	}

	public onOpenReportException(): void {
		if (!isTaskOpen(this.getSelectedTask()) || this.activeDialog) return;
		this.wsModel.setProperty("/dialog/exceptionCode", "BIDP");
		this.wsModel.setProperty("/dialog/exceptionNote", "");
		this.openModal("ewmReportException", "EwmReportException");
	}

	public onConfirmReportException(): void {
		void this.onAction("reportException");
	}

	public onCloseActiveDialog(): void {
		this.activeDialog?.close();
	}

	public onEscapeDialog(promise: { resolve(): void; reject(): void }): void {
		if (this.actions.getModel().getProperty("/busy")) {
			promise.reject();
		} else {
			promise.resolve();
		}
	}

	private openModal(id: string, fragmentName: string): void {
		const provider = this.getOwnerComponent()
			.getDialogManager()
			.open({ id, owner: this.getView() as View, fragmentName });
		this.activeDialog = provider;
		void provider
			.once("afterClose")
			.catch(() => undefined)
			.finally(() => {
				if (this.activeDialog !== provider) return;
				this.activeDialog = undefined;
				this.refocusScanner();
			});
	}

	private async handleScan(raw: string): Promise<void> {
		const intent = classifyScan(raw);
		if (!intent) return;
		if (intent.kind === "sourceHu") {
			await this.loadSourceHu(intent.code);
			return;
		}
		if (intent.kind === "shippingHu") {
			this.selectScannedShippingHu(intent.code);
			return;
		}
		await this.handleProductScan(intent.code);
	}

	private async loadSourceHu(huId: string): Promise<void> {
		const epoch = this.visitEpoch;
		try {
			const loaded = await this.odata.read(sourceHuPath(huId), {
				urlParameters: { $expand: "to_Compartment,to_Task" },
				parse: parseSourceHu,
			});
			const shipHus = await this.odata.read("/ShippingHandlingUnitSet", {
				filters: [
					new Filter("OutboundDeliveryOrder", FilterOperator.EQ, loaded.outboundDeliveryOrder),
				],
				urlParameters: { $expand: "to_Item" },
				parse: parseShippingHuList,
			});
			if (this.isStaleVisit(epoch)) return;
			this.sourceHu = loaded;
			this.shippingHus = shipHus;
			this.staleHuIds.clear();
			this.selectedTaskId =
				loaded.tasks.find(isTaskOpen)?.warehouseTask ?? loaded.tasks[0]?.warehouseTask ?? "";
			this.activeShipHuId =
				shipHus.find((h) => !h.isClosed)?.shippingHu ?? shipHus[0]?.shippingHu ?? "";
			this.syncViewModel();
			this.getOwnerComponent()
				.getMessageHandler()
				.showInfo(
					this.text("ewmPackstation.msgSourceLoaded", loaded.huId, loaded.outboundDeliveryOrder),
				);
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, huId, () => this.refocusScanner());
		}
	}

	private selectScannedShippingHu(huId: string): void {
		const match = this.shippingHus.find((h) => h.shippingHu.toUpperCase() === huId);
		if (!match) {
			this.getOwnerComponent()
				.getMessageHandler()
				.showWarning(this.text("ewmPackstation.error.notFound", huId));
			this.refocusScanner();
			return;
		}
		this.activeShipHuId = match.shippingHu;
		this.syncViewModel();
		this.getOwnerComponent()
			.getMessageHandler()
			.showInfo(this.text("ewmPackstation.msgShipHuSelected", match.shippingHu));
		this.refocusScanner();
	}

	private async handleProductScan(code: string): Promise<void> {
		if (!this.sourceHu) {
			this.getOwnerComponent()
				.getMessageHandler()
				.showWarning(this.text("ewmPackstation.reason.loadSourceFirst"));
			this.refocusScanner();
			return;
		}
		const task = findOpenTaskByScan(this.sourceHu.tasks, code);
		if (!task) {
			this.getOwnerComponent()
				.getMessageHandler()
				.showWarning(this.text("ewmPackstation.msgNoTaskForScan", code));
			this.refocusScanner();
			return;
		}
		this.selectedTaskId = task.warehouseTask;
		this.syncViewModel();
		const decision = ewmPackstationRules.pickOne(this.actions.getState());
		if (typeof decision === "object" && "disabled" in decision) {
			this.getOwnerComponent().getMessageHandler().showWarning(this.text(decision.disabled));
			this.refocusScanner();
			return;
		}
		await this.confirmSelectedTask(1);
	}

	private async createShippingHu(): Promise<void> {
		if (!this.sourceHu) return;
		const epoch = this.visitEpoch;
		const pkgMat = String(this.wsModel.getProperty("/dialog/packagingMaterial") ?? "CART-M");
		try {
			const created = await this.odata.callFunction("/CreateShippingHU", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					Warehouse: WAREHOUSE,
					OutboundDeliveryOrder: this.sourceHu.outboundDeliveryOrder,
					PackagingMaterial: pkgMat,
				},
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.shippingHus = [...this.shippingHus, created];
			this.activeShipHuId = created.shippingHu;
			this.staleHuIds.delete(created.shippingHu);
			this.syncViewModel();
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess(this.text("ewmPackstation.msgShipHuCreated", created.shippingHu));
			this.activeDialog?.close();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, pkgMat);
		}
	}

	private async confirmSelectedTask(mode: 1 | "all"): Promise<void> {
		const task = this.getSelectedTask();
		const shipHu = this.getActiveShipHu();
		if (!this.sourceHu || !task || !shipHu) return;
		const remaining = Math.max(0, task.targetQuantity - task.packedQuantity);
		const qty = mode === "all" ? remaining : Math.min(1, remaining);
		if (qty <= 0) return;

		const epoch = this.visitEpoch;
		try {
			await this.odata.callFunction("/ConfirmPickPackTask", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					Warehouse: WAREHOUSE,
					WarehouseTask: task.warehouseTask,
					ShippingHU: shipHu.shippingHu,
					Quantity: qty.toFixed(3),
				},
				parse: parseTask,
			});
			if (this.isStaleVisit(epoch)) return;
			await this.refreshWorkstation(epoch);
			if (this.isStaleVisit(epoch)) return;
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess(
					this.text(
						"ewmPackstation.msgPacked",
						String(qty),
						task.unitOfMeasure,
						task.product,
						shipHu.shippingHu,
					),
				);
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, task.warehouseTask, () => this.refocusScanner());
		}
	}

	private async unpackShippingItem(item: ShippingHUItem): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!this.sourceHu || !shipHu) return;
		const epoch = this.visitEpoch;
		try {
			await this.odata.callFunction("/UnpackShippingItem", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					Warehouse: WAREHOUSE,
					ShippingHU: shipHu.shippingHu,
					ItemNumber: item.itemNumber,
				},
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			await this.refreshWorkstation(epoch);
			if (this.isStaleVisit(epoch)) return;
			this.getOwnerComponent()
				.getMessageHandler()
				.showInfo(
					this.text(
						"ewmPackstation.msgUnpacked",
						String(item.quantity),
						item.unitOfMeasure,
						item.product,
						String(item.sourceLogPos),
					),
				);
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, item.itemNumber, () => this.refocusScanner());
		}
	}

	private async submitException(): Promise<void> {
		const task = this.getSelectedTask();
		if (!this.sourceHu || !task) return;
		const epoch = this.visitEpoch;
		const code = String(this.wsModel.getProperty("/dialog/exceptionCode") ?? "BIDP");
		const note = String(this.wsModel.getProperty("/dialog/exceptionNote") ?? "").trim();
		try {
			await this.odata.callFunction("/ReportPackException", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					Warehouse: WAREHOUSE,
					WarehouseTask: task.warehouseTask,
					ExceptionCode: code,
					Note: note,
				},
				parse: parseTask,
			});
			if (this.isStaleVisit(epoch)) return;
			await this.refreshWorkstation(epoch);
			if (this.isStaleVisit(epoch)) return;
			this.getOwnerComponent()
				.getMessageHandler()
				.showWarning(this.text("ewmPackstation.msgException", code, task.warehouseTask));
			this.activeDialog?.close();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, task.warehouseTask);
		}
	}

	private async weighActiveHu(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		const epoch = this.visitEpoch;
		try {
			const updated = await this.odata.callFunction("/WeighShippingHU", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.replaceShippingHu(updated);
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess(
					this.text(
						"ewmPackstation.msgWeighed",
						updated.shippingHu,
						updated.grossWeight.toFixed(2),
						updated.weightUnit,
					),
				);
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, shipHu.shippingHu, () => this.refocusScanner());
		}
	}

	private async printActiveLabel(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		const epoch = this.visitEpoch;
		try {
			const updated = await this.odata.callFunction("/PrintShippingLabel", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.replaceShippingHu(updated);
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess(this.text("ewmPackstation.msgLabelPrinted", updated.shippingHu));
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, shipHu.shippingHu, () => this.refocusScanner());
		}
	}

	// #region doc:ewm-packstation-close-etag
	private async closeActiveHu(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		const epoch = this.visitEpoch;
		try {
			const closed = await this.odata.callFunction("/CloseShippingHU", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
				eTag: shipHu.etag,
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.staleHuIds.delete(closed.shippingHu);
			this.replaceShippingHu(closed);
			this.getOwnerComponent()
				.getMessageHandler()
				.showSuccess(
					this.text(
						"ewmPackstation.msgClosed",
						closed.shippingHu,
						closed.stagingTask,
						closed.stagingBin,
					),
				);
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			if (packstationErrorKey(error) === "ewmPackstation.error.conflict") {
				this.staleHuIds.add(shipHu.shippingHu);
				this.syncViewModel();
			}
			this.showHttpError(error, shipHu.shippingHu, () => this.refocusScanner());
		}
	}
	// #endregion doc:ewm-packstation-close-etag

	private async reloadActiveHu(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		const epoch = this.visitEpoch;
		try {
			const fresh = await this.odata.read(shippingHuPath(shipHu.shippingHu), {
				urlParameters: { $expand: "to_Item" },
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.staleHuIds.delete(fresh.shippingHu);
			this.replaceShippingHu(fresh);
			this.getOwnerComponent()
				.getMessageHandler()
				.showInfo(this.text("ewmPackstation.msgReloaded", fresh.shippingHu));
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, shipHu.shippingHu, () => this.refocusScanner());
		}
	}

	private async simulateExternalConflict(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		const epoch = this.visitEpoch;
		try {
			await this.odata.callFunction("/SimulateExternalHUChange", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
			});
			if (this.isStaleVisit(epoch)) return;
			this.getOwnerComponent()
				.getMessageHandler()
				.showInfo(this.text("ewmPackstation.msgSimulated", shipHu.shippingHu));
			this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, shipHu.shippingHu, () => this.refocusScanner());
		}
	}

	private async refreshWorkstation(epoch: number): Promise<void> {
		if (!this.sourceHu) return;
		const loaded = await this.odata.read(sourceHuPath(this.sourceHu.huId), {
			urlParameters: { $expand: "to_Compartment,to_Task" },
			parse: parseSourceHu,
		});
		const shipHus = await this.odata.read("/ShippingHandlingUnitSet", {
			filters: [
				new Filter("OutboundDeliveryOrder", FilterOperator.EQ, loaded.outboundDeliveryOrder),
			],
			urlParameters: { $expand: "to_Item" },
			parse: parseShippingHuList,
		});
		if (this.isStaleVisit(epoch)) return;
		this.sourceHu = loaded;
		this.shippingHus = shipHus;
		const currentTask = loaded.tasks.find((t) => t.warehouseTask === this.selectedTaskId);
		if (!isTaskOpen(currentTask)) {
			this.selectedTaskId =
				loaded.tasks.find(isTaskOpen)?.warehouseTask ?? currentTask?.warehouseTask ?? "";
		}
		this.syncViewModel();
	}

	private replaceShippingHu(updated: ShippingHandlingUnit): void {
		const prev = this.shippingHus.find((h) => h.shippingHu === updated.shippingHu);
		const merged: ShippingHandlingUnit =
			updated.items.length === 0 && prev ? { ...updated, items: prev.items } : updated;
		this.shippingHus = this.shippingHus.map((h) =>
			h.shippingHu === merged.shippingHu ? merged : h,
		);
		this.syncViewModel();
	}

	private getSelectedTask(): PickPackTask | null {
		return this.sourceHu?.tasks.find((t) => t.warehouseTask === this.selectedTaskId) ?? null;
	}

	private getActiveShipHu(): ShippingHandlingUnit | null {
		return this.shippingHus.find((h) => h.shippingHu === this.activeShipHuId) ?? null;
	}

	private syncViewModel(): void {
		const selectedTask = this.getSelectedTask();
		const activeShipHu = this.getActiveShipHu();
		const isStale = Boolean(activeShipHu && this.staleHuIds.has(activeShipHu.shippingHu));
		const tasks = this.sourceHu?.tasks ?? [];
		const compartments = this.sourceHu
			? projectCompartments(this.sourceHu.compartments, tasks, this.selectedTaskId)
			: [];
		const doneCount = tasks.filter((t) => t.status === "CONF" || t.status === "EXCP").length;
		const dialog = this.wsModel.getProperty("/dialog") as WorkstationViewData["dialog"];
		const destViewMode =
			(this.wsModel.getProperty("/destViewMode") as WorkstationViewData["destViewMode"]) ||
			"layout";
		const weightGaugeText = activeShipHu
			? `${activeShipHu.grossWeight.toFixed(2)} / ${activeShipHu.maxWeight.toFixed(2)} ${activeShipHu.weightUnit}`
			: "";
		const space = computeSpaceGauge(activeShipHu);
		const spaceGaugeText = activeShipHu
			? this.text("ewmPackstation.slotsFormat", String(space.usedCells), String(space.totalCells))
			: "";

		this.wsModel.setData({
			sourceHu: this.sourceHu,
			compartments,
			tasks,
			selectedTaskId: this.selectedTaskId,
			selectedTask,
			selectedCompartmentKey: selectedTask ? String(selectedTask.sourceLogPos) : "",
			shippingHus: this.shippingHus,
			activeShipHuId: this.activeShipHuId,
			activeShipHu,
			weightGauge: computeWeightGauge(activeShipHu),
			weightGaugeText,
			spaceGaugeText,
			destViewMode,
			stale: isStale,
			deliveryProgressText: `${doneCount} / ${tasks.length}`,
			deliveryComplete: tasks.length > 0 && doneCount === tasks.length,
			dialog,
		});
		this.actions.setState(
			derivePackstationState(this.sourceHu, selectedTask, activeShipHu, isStale),
		);
	}

	public formatTaskStatus(status: string | undefined): string {
		switch (status) {
			case "OPEN":
				return this.text("ewmPackstation.statusOpen");
			case "PART":
				return this.text("ewmPackstation.statusPart");
			case "CONF":
				return this.text("ewmPackstation.statusConf");
			case "EXCP":
				return this.text("ewmPackstation.statusExcp");
			default:
				return status ?? "";
		}
	}

	private showHttpError(error: unknown, subject: string, onClose?: () => void): void {
		const key = packstationErrorKey(error);
		this.getOwnerComponent()
			.getMessageHandler()
			.handleHttpError(error, this.text(key, subject), {
				type: key === "ewmPackstation.error.conflict" ? MessageType.Warning : undefined,
				onClose,
			});
	}

	private refocusScanner(): void {
		if (!this.destroyed && this.active) {
			this.focusHandler.set("workstationScanInput");
		}
	}

	private text(key: string, ...args: string[]): string {
		return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
	}
}
