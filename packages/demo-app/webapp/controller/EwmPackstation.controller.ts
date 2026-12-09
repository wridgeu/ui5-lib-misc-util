import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type { Button$PressEvent } from "sap/m/Button";
import type { ListBase$SelectionChangeEvent } from "sap/m/ListBase";
import type { SegmentedButton$SelectionChangeEvent } from "sap/m/SegmentedButton";
import type { Select$ChangeEvent } from "sap/m/Select";
import type { DragSession } from "sap/ui/core/dnd/DragAndDrop";
import type { DragInfo$DragStartEvent } from "sap/ui/core/dnd/DragInfo";
import type { DropInfo$DragEnterEvent, DropInfo$DropEvent } from "sap/ui/core/dnd/DropInfo";
import { InvisibleMessageMode } from "sap/ui/core/library";
import MessageType from "sap/ui/core/message/MessageType";
import type View from "sap/ui/core/mvc/View";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import Filter from "sap/ui/model/Filter";
import FilterOperator from "sap/ui/model/FilterOperator";
import JSONModel from "sap/ui/model/json/JSONModel";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import ActionState from "ui5/misc/util/actions/ActionState";
import type { DialogHandle } from "ui5/misc/util/dialog/DialogProvider";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";
import type { CellGrid$DropEvent } from "ui5/misc/util/spatial/cellgrid/CellGrid";
import type { CompartmentGrid$ItemPressEvent } from "ui5/misc/util/spatial/compartmentgrid/CompartmentGrid";
import type MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import { extractODataErrorText } from "ui5/misc/util/odata/ODataErrorParser";
import type ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import {
	classifyScan,
	computeSpaceGauge,
	computeWeightGauge,
	DEFAULT_SOURCE_BIN,
	DEFAULT_STAGING_BIN,
	derivePackstationState,
	ewmPackstationRules,
	findOpenTaskByScan,
	initialEwmPackstationState,
	isTaskOpen,
	packstationErrorKey,
	parseShippingHu,
	parseShippingHuList,
	parseSourceHu,
	projectCompartments,
	shippingHuPath,
	sourceHuPath,
	WAREHOUSE,
	WORK_CENTER,
	type CompartmentViewItem,
	type EwmPackAction,
	type EwmPackstationState,
	type PickPackTask,
	type ShippingHUItem,
	type ShippingHandlingUnit,
	type SourceHandlingUnit,
} from "../model/ewmPackstation";
import { decimal2 } from "../model/formatter";
import BaseController from "./BaseController";

interface MoveItemPayload {
	itemKey: string;
	col: number;
	row: number;
}

interface WorkstationViewData {
	warehouse: string;
	workCenter: string;
	defaultSourceBin: string;
	defaultStagingBin: string;
	sourceHu: SourceHandlingUnit | null;
	compartments: CompartmentViewItem[];
	selectedTaskId: string;
	selectedTask: PickPackTask | null;
	selectedTaskRemaining: number;
	selectedCompartmentKey: string;
	shippingHus: ShippingHandlingUnit[];
	activeShipHuId: string;
	activeShipHu: ShippingHandlingUnit | null;
	weightGauge: { percent: number; state: "Warning" | "Error" | "None" };
	spaceGauge: { usedCells: number; totalCells: number };
	destViewMode: "layout" | "summary";
	dialogOpen: boolean;
	stale: boolean;
	deliveryProgressText: string;
	deliveryComplete: boolean;
	dialog: {
		packagingMaterial: string;
		exceptionCode: string;
		exceptionNote: string;
		transferMode: "full" | "partial";
		transferQty: number;
		transferQtyInvalid: boolean;
	};
}

function emptyViewData(): WorkstationViewData {
	return {
		warehouse: WAREHOUSE,
		workCenter: WORK_CENTER,
		defaultSourceBin: DEFAULT_SOURCE_BIN,
		defaultStagingBin: DEFAULT_STAGING_BIN,
		sourceHu: null,
		compartments: [],
		selectedTaskId: "",
		selectedTask: null,
		selectedTaskRemaining: 0,
		selectedCompartmentKey: "",
		shippingHus: [],
		activeShipHuId: "",
		activeShipHu: null,
		weightGauge: { percent: 0, state: "None" },
		spaceGauge: { usedCells: 0, totalCells: 0 },
		destViewMode: "layout",
		dialogOpen: false,
		stale: false,
		deliveryProgressText: "",
		deliveryComplete: false,
		dialog: {
			packagingMaterial: "CART-M",
			exceptionCode: "BIDP",
			exceptionNote: "",
			transferMode: "full",
			transferQty: 1,
			transferQtyInvalid: false,
		},
	};
}

/**
 * Goods-to-Person Pick & Pack Workstation (PK01) showcase controller.
 *
 * @namespace demo.util.app.controller
 */
export default class EwmPackstation extends BaseController {
	private actions!: ActionState<EwmPackstationState, EwmPackAction>;
	private odata!: ODataV2ModelPromisifier;
	private messages!: MessageHandler;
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
		const owner = this.getOwnerComponent();
		this.odata = owner.getEwmPackstationService();
		this.messages = owner.getMessageHandler();
		this.focusHandler = new FocusHandler(view);
		this.wsModel = new JSONModel(emptyViewData());
		this.actions = new ActionState({
			state: { ...initialEwmPackstationState },
			rules: ewmPackstationRules,
			explainWhenDisabled: ["pickOne", "pickAll", "weighHu", "closeHu"],
			dropWhileBusy: true,
			i18n: owner.getModel("i18n") as ResourceModel,
			handlers: {
				scan: (code) => (typeof code === "string" ? this.handleScan(code) : undefined),
				createShippingHu: () => this.createShippingHu(),
				pickOne: () => this.confirmSelectedTask(1),
				pickAll: () => this.confirmSelectedTask("all"),
				pickQty: (qty) =>
					typeof qty === "number" && qty >= 1
						? this.confirmSelectedTask(qty, { closeDialog: true })
						: undefined,
				moveItem: (payload) =>
					typeof payload === "object" && payload !== null
						? this.movePackedItem(payload as MoveItemPayload)
						: undefined,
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
		});
		view.setModel(this.wsModel, "ws");
		view.setModel(this.actions.getModel(), "actions");
		this.getRouter()?.attachRouteMatched(this.onRouteMatched, this);
		void this.getResourceBundle().then((bundle) => {
			if (!this.destroyed) {
				this.bundle = bundle;
			}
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
		this.actions.setMessage("", "Information");
	}

	private isStaleVisit(epoch: number): boolean {
		return this.destroyed || !this.active || epoch !== this.visitEpoch;
	}

	public onScan(event: ScannerInput$SubmitEvent): void {
		this.submitScan(event.getParameter("value"));
	}

	public onQuickScan(barcode: string): void {
		this.submitScan(barcode);
	}

	public onQuickScanActiveEan(): void {
		this.submitScan(this.getSelectedTask()?.ean);
	}

	private submitScan(code: unknown): void {
		if (typeof code === "string" && code && !this.activeDialog) {
			void this.onAction("scan", code);
		}
	}

	public async onAction(action: EwmPackAction, arg?: unknown): Promise<void> {
		const result = await this.actions.execute(action, arg);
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

	public onPackedItemDrop(event: CellGrid$DropEvent): void {
		if (!event.getParameter("result")?.success) return;
		const itemKey = event.getParameter("draggedItem")?.getKey();
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		if (
			itemKey &&
			col &&
			row &&
			(col !== event.getParameter("sourceColumn") || row !== event.getParameter("sourceRow"))
		) {
			void this.onAction("moveItem", { itemKey, col, row } satisfies MoveItemPayload);
		}
	}

	public onSourceCompartmentDragStart(event: DragInfo$DragStartEvent): void {
		const logPos = Number(
			event.getParameter("target")?.getBindingContext("ws")?.getProperty("logPos"),
		);
		const task = this.sourceHu?.tasks.find((t) => t.sourceLogPos === logPos);
		if (
			!this.canTransferTask(task) ||
			this.activeDialog ||
			this.actions.getModel().getProperty("/busy")
		) {
			event.preventDefault();
			return;
		}
		event.getParameter("dragSession")?.setComplexData("ewmTaskId", task.warehouseTask);
	}

	public onShippingHuExternalDragEnter(event: DropInfo$DragEnterEvent): void {
		if (!this.canTransferTask(this.getDraggedTask(event.getParameter("dragSession")))) {
			event.preventDefault();
		}
	}

	public onShippingHuExternalDrop(event: DropInfo$DropEvent): void {
		const task = this.getDraggedTask(event.getParameter("dragSession"));
		if (
			!this.canTransferTask(task) ||
			this.activeDialog ||
			this.actions.getModel().getProperty("/busy")
		) {
			return;
		}

		const remaining = Math.max(0, task.targetQuantity - task.packedQuantity);
		if (remaining <= 0) return;

		this.selectedTaskId = task.warehouseTask;
		this.syncViewModel();

		const currentDialog = this.wsModel.getProperty("/dialog") as WorkstationViewData["dialog"];
		this.wsModel.setProperty("/dialog", {
			...currentDialog,
			transferMode: "full",
			transferQty: remaining,
			transferQtyInvalid: false,
		});
		this.openModal("ewmTransferQuantity", "EwmTransferQuantity");
	}

	public onTransferModeChange(event: SegmentedButton$SelectionChangeEvent): void {
		const mode = (event.getParameter("item")?.getKey() ?? "full") as "full" | "partial";
		const maxQty = Number(this.wsModel.getProperty("/selectedTaskRemaining") ?? 1);
		this.wsModel.setProperty("/dialog/transferQtyInvalid", false);
		if (mode === "full") {
			this.focusHandler.cancel();
			this.wsModel.setProperty("/dialog/transferQty", maxQty);
			return;
		}
		const current = Number(this.wsModel.getProperty("/dialog/transferQty") ?? 1);
		this.wsModel.setProperty(
			"/dialog/transferQty",
			current >= maxQty ? Math.max(1, maxQty - 1) : Math.max(1, current),
		);
		this.focusHandler.set("ewmTransferQuantity--transferQtyStepInput");
	}

	public onTransferQtyChange(): void {
		this.wsModel.setProperty("/dialog/transferQtyInvalid", false);
	}

	public onTransferQtyValidationError(): void {
		this.wsModel.setProperty("/dialog/transferQtyInvalid", true);
	}

	public onConfirmTransferDialog(): void {
		if (this.wsModel.getProperty("/dialog/transferQtyInvalid")) return;
		const mode = String(this.wsModel.getProperty("/dialog/transferMode") ?? "full");
		const maxQty = Number(this.wsModel.getProperty("/selectedTaskRemaining") ?? 1);
		const requested =
			mode === "full" ? maxQty : Number(this.wsModel.getProperty("/dialog/transferQty") ?? 1);
		if (!Number.isInteger(requested) || requested < 1 || requested > maxQty) return;
		void this.onAction("pickQty", requested);
	}

	private getDraggedTask(session?: DragSession): PickPackTask | undefined {
		const taskId = session?.getComplexData("ewmTaskId");
		if (typeof taskId !== "string") return undefined;
		return this.sourceHu?.tasks.find((t) => t.warehouseTask === taskId);
	}

	private canTransferTask(task: PickPackTask | undefined): task is PickPackTask {
		const shipHu = this.getActiveShipHu();
		const comp = task
			? this.sourceHu?.compartments.find((c) => c.logPos === task.sourceLogPos)
			: undefined;
		return Boolean(
			task &&
			isTaskOpen(task) &&
			!comp?.stockBlocked &&
			shipHu &&
			!shipHu.isClosed &&
			this.wsModel.getProperty("/destViewMode") === "layout",
		);
	}

	public onUnpackItem(event: Button$PressEvent): void {
		const item = event.getSource().getBindingContext("ws")?.getObject() as
			| ShippingHUItem
			| undefined;
		if (item) {
			void this.onAction("unpackItem", item);
		}
	}

	public onOpenCreateShippingHu(): void {
		if (!this.sourceHu || this.activeDialog || this.actions.getModel().getProperty("/busy"))
			return;
		this.wsModel.setProperty("/dialog/packagingMaterial", "CART-M");
		this.openModal("ewmCreateShippingHu", "EwmCreateShippingHu");
	}

	public onOpenReportException(): void {
		if (
			!isTaskOpen(this.getSelectedTask()) ||
			this.activeDialog ||
			this.actions.getModel().getProperty("/busy")
		) {
			return;
		}
		this.wsModel.setProperty("/dialog/exceptionCode", "BIDP");
		this.wsModel.setProperty("/dialog/exceptionNote", "");
		this.openModal("ewmReportException", "EwmReportException");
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
		this.wsModel.setProperty("/dialogOpen", true);
		void provider
			.once("afterClose")
			.catch(() => undefined)
			.finally(() => {
				if (this.activeDialog !== provider) return;
				this.activeDialog = undefined;
				if (!this.destroyed) {
					this.wsModel.setProperty("/dialogOpen", false);
				}
				this.refocusScanner();
			});
	}

	private async runAsync(
		subject: string,
		work: (epoch: number) => Promise<void>,
		opts: { refocus?: boolean; onError?: (error: unknown) => void } = {},
	): Promise<void> {
		const { refocus = true, onError } = opts;
		const epoch = this.visitEpoch;
		try {
			await work(epoch);
			if (this.isStaleVisit(epoch)) return;
			if (refocus) this.refocusScanner();
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			onError?.(error);
			this.showHttpError(error, subject, refocus ? () => this.refocusScanner() : undefined);
		}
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

	private async fetchWorkstation(
		huId: string,
		knownOdo?: string,
	): Promise<{ loaded: SourceHandlingUnit; shipHus: ShippingHandlingUnit[] }> {
		const readSource = () =>
			this.odata.read(sourceHuPath(huId), {
				urlParameters: { $expand: "to_Compartment,to_Task" },
				parse: parseSourceHu,
			});
		const readShipping = (odo: string) =>
			this.odata.read("/ShippingHandlingUnitSet", {
				filters: [new Filter("OutboundDeliveryOrder", FilterOperator.EQ, odo)],
				urlParameters: { $expand: "to_Item" },
				parse: parseShippingHuList,
			});
		if (knownOdo) {
			const [loaded, shipHus] = await Promise.all([readSource(), readShipping(knownOdo)]);
			return { loaded, shipHus };
		}
		const loaded = await readSource();
		const shipHus = await readShipping(loaded.outboundDeliveryOrder);
		return { loaded, shipHus };
	}

	private async loadSourceHu(huId: string): Promise<void> {
		await this.runAsync(huId, async (epoch) => {
			const { loaded, shipHus } = await this.fetchWorkstation(huId);
			if (this.isStaleVisit(epoch)) return;
			this.sourceHu = loaded;
			this.shippingHus = shipHus;
			this.staleHuIds.clear();
			this.selectedTaskId =
				loaded.tasks.find(isTaskOpen)?.warehouseTask ??
				loaded.tasks[0]?.warehouseTask ??
				"";
			this.activeShipHuId =
				shipHus.find((h) => !h.isClosed)?.shippingHu ?? shipHus[0]?.shippingHu ?? "";
			this.syncViewModel();
			this.messages.showInfo(
				this.text(
					"ewmPackstation.msgSourceLoaded",
					loaded.huId,
					loaded.outboundDeliveryOrder,
				),
			);
		});
	}

	private selectScannedShippingHu(huId: string): void {
		const match = this.shippingHus.find((h) => h.shippingHu.toUpperCase() === huId);
		if (!match) {
			this.warnAndRefocus(this.text("ewmPackstation.error.notFound", huId));
			return;
		}
		this.activeShipHuId = match.shippingHu;
		this.syncViewModel();
		this.messages.showInfo(this.text("ewmPackstation.msgShipHuSelected", match.shippingHu));
		this.refocusScanner();
	}

	private async handleProductScan(code: string): Promise<void> {
		if (!this.sourceHu) {
			this.warnAndRefocus(this.text("ewmPackstation.reason.loadSourceFirst"));
			return;
		}
		const task = findOpenTaskByScan(this.sourceHu.tasks, code);
		if (!task) {
			this.warnAndRefocus(this.text("ewmPackstation.msgNoTaskForScan", code));
			return;
		}
		this.selectedTaskId = task.warehouseTask;
		this.syncViewModel();
		const availability = this.actions.getAvailability("pickOne");
		if (availability !== "enabled") {
			const reason = String(this.actions.getModel().getProperty("/pickOne/reason") ?? "");
			if (reason) {
				this.warnAndRefocus(reason);
			} else {
				this.refocusScanner();
			}
			return;
		}
		await this.confirmSelectedTask(1);
	}

	private async createShippingHu(): Promise<void> {
		if (!this.sourceHu) return;
		const odo = this.sourceHu.outboundDeliveryOrder;
		const pkgMat = String(this.wsModel.getProperty("/dialog/packagingMaterial") ?? "CART-M");
		await this.runAsync(
			pkgMat,
			async (epoch) => {
				const created = await this.odata.callFunction("/CreateShippingHU", {
					httpMethod: HTTPMethod.POST,
					urlParameters: {
						Warehouse: WAREHOUSE,
						OutboundDeliveryOrder: odo,
						PackagingMaterial: pkgMat,
					},
					parse: parseShippingHu,
				});
				if (this.isStaleVisit(epoch)) return;
				this.shippingHus = [...this.shippingHus, created];
				this.activeShipHuId = created.shippingHu;
				this.staleHuIds.delete(created.shippingHu);
				this.syncViewModel();
				this.messages.showSuccess(
					this.text("ewmPackstation.msgShipHuCreated", created.shippingHu),
				);
				this.activeDialog?.close();
			},
			{ refocus: false },
		);
	}

	private async confirmSelectedTask(
		mode: number | "all",
		opts?: { closeDialog?: boolean },
	): Promise<void> {
		const closeDialog = opts?.closeDialog ?? false;
		const task = this.getSelectedTask();
		const shipHu = this.getActiveShipHu();
		if (!this.sourceHu || !task || !shipHu) return;
		const remaining = Math.max(0, task.targetQuantity - task.packedQuantity);
		const qty = mode === "all" ? remaining : Math.min(mode, remaining);
		if (qty <= 0) return;

		await this.runAsync(
			task.warehouseTask,
			async (epoch) => {
				await this.odata.callFunction("/ConfirmPickPackTask", {
					httpMethod: HTTPMethod.POST,
					urlParameters: {
						Warehouse: WAREHOUSE,
						WarehouseTask: task.warehouseTask,
						ShippingHU: shipHu.shippingHu,
						Quantity: qty.toFixed(3),
					},
				});
				if (this.isStaleVisit(epoch)) return;
				if (closeDialog) {
					this.activeDialog?.close();
				}
				await this.refreshWorkstation(epoch);
				if (this.isStaleVisit(epoch)) return;
				this.messages.showSuccess(
					this.text(
						"ewmPackstation.msgPacked",
						String(qty),
						task.unitOfMeasure,
						task.product,
						shipHu.shippingHu,
					),
				);
			},
			{ refocus: !closeDialog },
		);
	}

	private async movePackedItem(payload: MoveItemPayload): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		await this.runAsync(payload.itemKey, async (epoch) => {
			await this.odata.callFunction("/MovePackedItem", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					Warehouse: WAREHOUSE,
					ShippingHU: shipHu.shippingHu,
					ItemNumber: payload.itemKey,
					GridColumn: String(payload.col),
					GridRow: String(payload.row),
				},
			});
			if (this.isStaleVisit(epoch)) return;
			await this.refreshWorkstation(epoch);
		});
	}

	private async unpackShippingItem(item: ShippingHUItem): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!this.sourceHu || !shipHu) return;
		await this.runAsync(item.itemNumber, async (epoch) => {
			await this.odata.callFunction("/UnpackShippingItem", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					Warehouse: WAREHOUSE,
					ShippingHU: shipHu.shippingHu,
					ItemNumber: item.itemNumber,
				},
			});
			if (this.isStaleVisit(epoch)) return;
			await this.refreshWorkstation(epoch);
			if (this.isStaleVisit(epoch)) return;
			this.messages.showInfo(
				this.text(
					"ewmPackstation.msgUnpacked",
					String(item.quantity),
					item.unitOfMeasure,
					item.product,
					String(item.sourceLogPos),
				),
			);
		});
	}

	private async submitException(): Promise<void> {
		const task = this.getSelectedTask();
		if (!this.sourceHu || !task) return;
		const code = String(this.wsModel.getProperty("/dialog/exceptionCode") ?? "BIDP");
		const note = String(this.wsModel.getProperty("/dialog/exceptionNote") ?? "").trim();
		await this.runAsync(
			task.warehouseTask,
			async (epoch) => {
				await this.odata.callFunction("/ReportPackException", {
					httpMethod: HTTPMethod.POST,
					urlParameters: {
						Warehouse: WAREHOUSE,
						WarehouseTask: task.warehouseTask,
						ExceptionCode: code,
						Note: note,
					},
				});
				if (this.isStaleVisit(epoch)) return;
				await this.refreshWorkstation(epoch);
				if (this.isStaleVisit(epoch)) return;
				this.activeDialog?.close();
				this.messages.showSuccess(
					this.text("ewmPackstation.msgException", code, task.warehouseTask),
				);
			},
			{ refocus: false },
		);
	}

	private async weighActiveHu(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		await this.runAsync(shipHu.shippingHu, async (epoch) => {
			const updated = await this.odata.callFunction("/WeighShippingHU", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.replaceShippingHu(updated, true);
			this.messages.showSuccess(
				this.text(
					"ewmPackstation.msgWeighed",
					updated.shippingHu,
					decimal2(updated.grossWeight),
					updated.weightUnit,
				),
			);
		});
	}

	private async printActiveLabel(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		await this.runAsync(shipHu.shippingHu, async (epoch) => {
			const updated = await this.odata.callFunction("/PrintShippingLabel", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.replaceShippingHu(updated, true);
			this.messages.showSuccess(
				this.text("ewmPackstation.msgLabelPrinted", updated.shippingHu),
			);
		});
	}

	// #region doc:ewm-packstation-close-etag
	private async closeActiveHu(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		await this.runAsync(
			shipHu.shippingHu,
			async (epoch) => {
				const closed = await this.odata.callFunction("/CloseShippingHU", {
					httpMethod: HTTPMethod.POST,
					urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
					eTag: shipHu.etag,
					parse: parseShippingHu,
				});
				if (this.isStaleVisit(epoch)) return;
				this.staleHuIds.delete(closed.shippingHu);
				this.replaceShippingHu(closed, true);
				this.messages.showSuccess(
					this.text(
						"ewmPackstation.msgClosed",
						closed.shippingHu,
						closed.stagingTask,
						closed.stagingBin,
					),
				);
			},
			{
				onError: (error) => {
					if (packstationErrorKey(error) === "ewmPackstation.error.conflict") {
						this.staleHuIds.add(shipHu.shippingHu);
						this.syncViewModel();
					}
				},
			},
		);
	}
	// #endregion doc:ewm-packstation-close-etag

	private async reloadActiveHu(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		await this.runAsync(shipHu.shippingHu, async (epoch) => {
			const fresh = await this.odata.read(shippingHuPath(shipHu.shippingHu), {
				urlParameters: { $expand: "to_Item" },
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.staleHuIds.delete(fresh.shippingHu);
			this.replaceShippingHu(fresh, false);
			this.messages.showInfo(this.text("ewmPackstation.msgReloaded", fresh.shippingHu));
		});
	}

	private async simulateExternalConflict(): Promise<void> {
		const shipHu = this.getActiveShipHu();
		if (!shipHu) return;
		await this.runAsync(shipHu.shippingHu, async (epoch) => {
			await this.odata.callFunction("/SimulateExternalHUChange", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
			});
			if (this.isStaleVisit(epoch)) return;
			this.messages.showInfo(this.text("ewmPackstation.msgSimulated", shipHu.shippingHu));
		});
	}

	private async refreshWorkstation(epoch: number): Promise<void> {
		if (!this.sourceHu) return;
		const { loaded, shipHus } = await this.fetchWorkstation(
			this.sourceHu.huId,
			this.sourceHu.outboundDeliveryOrder,
		);
		if (this.isStaleVisit(epoch)) return;
		this.sourceHu = loaded;
		this.shippingHus = shipHus;
		for (const hu of shipHus) {
			this.staleHuIds.delete(hu.shippingHu);
		}
		const currentTask = loaded.tasks.find((t) => t.warehouseTask === this.selectedTaskId);
		if (!isTaskOpen(currentTask)) {
			this.selectedTaskId =
				loaded.tasks.find(isTaskOpen)?.warehouseTask ?? currentTask?.warehouseTask ?? "";
		}
		this.syncViewModel();
	}

	private replaceShippingHu(updated: ShippingHandlingUnit, preserveItems: boolean): void {
		const prev = preserveItems
			? this.shippingHus.find((h) => h.shippingHu === updated.shippingHu)
			: undefined;
		const merged: ShippingHandlingUnit = prev ? { ...updated, items: prev.items } : updated;
		this.staleHuIds.delete(merged.shippingHu);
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
		const current = this.wsModel.getData() as WorkstationViewData;

		this.wsModel.setData({
			...current,
			sourceHu: this.sourceHu,
			compartments,
			selectedTaskId: this.selectedTaskId,
			selectedTask,
			selectedTaskRemaining: selectedTask
				? Math.max(0, selectedTask.targetQuantity - selectedTask.packedQuantity)
				: 0,
			selectedCompartmentKey: selectedTask ? String(selectedTask.sourceLogPos) : "",
			shippingHus: this.shippingHus,
			activeShipHuId: this.activeShipHuId,
			activeShipHu,
			weightGauge: computeWeightGauge(activeShipHu),
			spaceGauge: computeSpaceGauge(activeShipHu),
			stale: isStale,
			deliveryProgressText: `${doneCount} / ${tasks.length}`,
			deliveryComplete: tasks.length > 0 && doneCount === tasks.length,
		});
		this.actions.setState(
			derivePackstationState(this.sourceHu, selectedTask, activeShipHu, isStale),
		);
	}

	private showHttpError(error: unknown, subject: string, onClose?: () => void): void {
		const key = packstationErrorKey(error);
		const fallback = this.text(key, subject);
		const text =
			key === "ewmPackstation.error.rejected"
				? (extractODataErrorText(error, { fallback }) ?? fallback)
				: fallback;
		this.messages.handleHttpError(error, text, {
			type: key === "ewmPackstation.error.conflict" ? MessageType.Warning : undefined,
			onClose,
		});
	}

	private warnAndRefocus(message: string): void {
		this.messages.showWarning(message, { onClose: () => this.refocusScanner() });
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
