import { all, disabled, enabled, type Rule } from "ui5/misc/util/actions/ActionState";

/**
 * Pure domain types, OData V2 response parsers, barcode classifier, compartment
 * projection, and `ActionState` rules for the EWM Pick & Pack Workstation (PK01).
 * No UI5 controls or models; unit-tested directly as decision tables.
 */

export const WAREHOUSE = "1710";
export const WORK_CENTER = "PK01";

export type EwmPackAction =
	| "scan"
	| "createShippingHu"
	| "pickOne"
	| "pickAll"
	| "unpackItem"
	| "reportException"
	| "weighHu"
	| "printLabel"
	| "closeHu"
	| "reloadHu"
	| "simulateConflict";

export type TaskStatus = "OPEN" | "PART" | "CONF" | "EXCP";
export type DeliveryType = "STANDARD" | "EXPRESS";

export interface SourceCompartment {
	logPos: number;
	columnSpan: number;
	rowSpan: number;
	product: string;
	productDescription: string;
	batch: string;
	sled: string;
	availableQuantity: number;
	unitOfMeasure: string;
	stockBlocked: boolean;
}

export interface PickPackTask {
	warehouseTask: string;
	sourceHu: string;
	warehouseOrder: string;
	outboundDeliveryOrder: string;
	activityType: string;
	sourceLogPos: number;
	product: string;
	productDescription: string;
	ean: string;
	batch: string;
	sled: string;
	targetQuantity: number;
	packedQuantity: number;
	unitOfMeasure: string;
	unitWeight: number;
	weightUnit: string;
	footprintX: number;
	footprintY: number;
	status: TaskStatus;
	exceptionCode: string;
	exceptionNote: string;
}

export interface SourceHandlingUnit {
	warehouse: string;
	huId: string;
	workCenter: string;
	sourceStorageBin: string;
	stagingBin: string;
	packagingMaterial: string;
	packagingMaterialDesc: string;
	columns: number;
	rows: number;
	warehouseOrder: string;
	outboundDeliveryOrder: string;
	customerName: string;
	carrier: string;
	deliveryType: DeliveryType;
	route: string;
	status: string;
	compartments: SourceCompartment[];
	tasks: PickPackTask[];
}

export interface ShippingHUItem {
	itemNumber: string;
	warehouseTask: string;
	sourceHu: string;
	sourceLogPos: number;
	product: string;
	productDescription: string;
	batch: string;
	quantity: number;
	unitOfMeasure: string;
	netWeight: number;
	weightUnit: string;
	gridColumn: number;
	gridRow: number;
	columnSpan: number;
	rowSpan: number;
}

export interface ShippingHandlingUnit {
	warehouse: string;
	shippingHu: string;
	outboundDeliveryOrder: string;
	packagingMaterial: string;
	packagingMaterialDesc: string;
	tareWeight: number;
	netWeight: number;
	grossWeight: number;
	maxWeight: number;
	weightUnit: string;
	gridCols: number;
	gridRows: number;
	weighed: boolean;
	labelPrinted: boolean;
	isClosed: boolean;
	stagingTask: string;
	stagingBin: string;
	lastChangedBy: string;
	etag: string;
	items: ShippingHUItem[];
}

export interface CompartmentViewItem {
	key: string;
	logPos: number;
	columnSpan: number;
	rowSpan: number;
	product: string;
	productDescription: string;
	batch: string;
	sled: string;
	availableQuantity: number;
	unitOfMeasure: string;
	stockBlocked: boolean;
	taskId: string;
	taskStatus: TaskStatus | "";
	targetQuantity: number;
	packedQuantity: number;
	remainingQuantity: number;
	state: string;
}

export interface EwmPackstationState {
	sourceHuLoaded: boolean;
	deliveryType: DeliveryType;
	selectedTaskOpen: boolean;
	activeShipHuExists: boolean;
	activeShipHuClosed: boolean;
	activeShipHuHasItems: boolean;
	activeShipHuWeighed: boolean;
	activeShipHuLabelPrinted: boolean;
	stale: boolean;
}

export const initialEwmPackstationState: EwmPackstationState = {
	sourceHuLoaded: false,
	deliveryType: "STANDARD",
	selectedTaskOpen: false,
	activeShipHuExists: false,
	activeShipHuClosed: false,
	activeShipHuHasItems: false,
	activeShipHuWeighed: false,
	activeShipHuLabelPrinted: false,
	stale: false,
};

export type ScanIntent =
	| { kind: "sourceHu"; code: string }
	| { kind: "shippingHu"; code: string }
	| { kind: "product"; code: string };

// #region doc:ewm-packstation-scan-classify
/**
 * Classifies a unified workstation barcode scan by prefix so operators never
 * switch input fields between Source HU totes, Shipping HUs, and product EANs.
 */
export function classifyScan(raw: string): ScanIntent | null {
	const code = raw.trim().toUpperCase();
	if (!code) return null;
	if (code.startsWith("HU-TOTE-")) return { kind: "sourceHu", code };
	if (code.startsWith("HU-SHP-")) return { kind: "shippingHu", code };
	return { kind: "product", code };
}
// #endregion doc:ewm-packstation-scan-classify

function quoteOData(value: string): string {
	return `'${value.replace(/'/g, "''")}'`;
}

export function sourceHuPath(huId: string): string {
	return `/SourceHandlingUnitSet(Warehouse=${quoteOData(WAREHOUSE)},HandlingUnitExternalID=${quoteOData(huId)})`;
}

export function shippingHuPath(huId: string): string {
	return `/ShippingHandlingUnitSet(Warehouse=${quoteOData(WAREHOUSE)},ShippingHU=${quoteOData(huId)})`;
}

function unwrapResults(nav: unknown): Record<string, unknown>[] {
	if (Array.isArray(nav)) return nav as Record<string, unknown>[];
	if (
		typeof nav === "object" &&
		nav !== null &&
		Array.isArray((nav as { results?: unknown }).results)
	) {
		return (nav as { results: Record<string, unknown>[] }).results;
	}
	return [];
}

function asRecord(data: unknown, message: string): Record<string, unknown> {
	if (typeof data !== "object" || data === null) {
		throw new Error(message);
	}
	return data as Record<string, unknown>;
}

function str(value: unknown, fallback = ""): string {
	return value === undefined || value === null ? fallback : String(value);
}

function num(value: unknown, fallback = 0): number {
	return value === undefined || value === null ? fallback : Number(value);
}

function parseCompartment(raw: Record<string, unknown>): SourceCompartment {
	return {
		logPos: num(raw.LogPos),
		columnSpan: Math.max(1, num(raw.ColumnSpan, 1)),
		rowSpan: Math.max(1, num(raw.RowSpan, 1)),
		product: str(raw.Product),
		productDescription: str(raw.ProductDescription),
		batch: str(raw.Batch),
		sled: str(raw.SLED),
		availableQuantity: num(raw.AvailableQuantity),
		unitOfMeasure: str(raw.UnitOfMeasure),
		stockBlocked: Boolean(raw.StockBlocked),
	};
}

export function parseTask(data: unknown): PickPackTask {
	const raw = asRecord(data, "Expected a PickPackTask entity");
	return {
		warehouseTask: str(raw.WarehouseTask),
		sourceHu: str(raw.HandlingUnitExternalID),
		warehouseOrder: str(raw.WarehouseOrder),
		outboundDeliveryOrder: str(raw.OutboundDeliveryOrder),
		activityType: str(raw.ActivityType, "PICK"),
		sourceLogPos: num(raw.SourceLogPos),
		product: str(raw.Product),
		productDescription: str(raw.ProductDescription),
		ean: str(raw.EAN),
		batch: str(raw.Batch),
		sled: str(raw.SLED),
		targetQuantity: num(raw.TargetQuantity),
		packedQuantity: num(raw.PackedQuantity),
		unitOfMeasure: str(raw.UnitOfMeasure, "EA"),
		unitWeight: num(raw.UnitWeight),
		weightUnit: str(raw.WeightUnit, "KG"),
		footprintX: Math.max(1, num(raw.FootprintX, 1)),
		footprintY: Math.max(1, num(raw.FootprintY, 1)),
		status: str(raw.Status, "OPEN") as TaskStatus,
		exceptionCode: str(raw.ExceptionCode),
		exceptionNote: str(raw.ExceptionNote),
	};
}

export function parseSourceHu(data: unknown): SourceHandlingUnit {
	const raw = asRecord(data, "Expected a SourceHandlingUnit entity");
	const huId = str(raw.HandlingUnitExternalID).trim();
	if (!huId) throw new Error("Expected HandlingUnitExternalID on SourceHandlingUnit");
	return {
		warehouse: str(raw.Warehouse, WAREHOUSE),
		huId,
		workCenter: str(raw.WorkCenter, WORK_CENTER),
		sourceStorageBin: str(raw.SourceStorageBin),
		stagingBin: str(raw.StagingBin),
		packagingMaterial: str(raw.PackagingMaterial),
		packagingMaterialDesc: str(raw.PackagingMaterialDesc),
		columns: Math.max(1, num(raw.Columns, 1)),
		rows: Math.max(1, num(raw.Rows, 1)),
		warehouseOrder: str(raw.WarehouseOrder),
		outboundDeliveryOrder: str(raw.OutboundDeliveryOrder),
		customerName: str(raw.CustomerName),
		carrier: str(raw.Carrier),
		deliveryType: raw.DeliveryType === "EXPRESS" ? "EXPRESS" : "STANDARD",
		route: str(raw.Route),
		status: str(raw.Status, "OPEN"),
		compartments: unwrapResults(raw.to_Compartment).map(parseCompartment),
		tasks: unwrapResults(raw.to_Task).map(parseTask),
	};
}

function parseShippingItem(raw: Record<string, unknown>): ShippingHUItem {
	return {
		itemNumber: str(raw.ItemNumber),
		warehouseTask: str(raw.WarehouseTask),
		sourceHu: str(raw.SourceHU),
		sourceLogPos: num(raw.SourceLogPos),
		product: str(raw.Product),
		productDescription: str(raw.ProductDescription),
		batch: str(raw.Batch),
		quantity: num(raw.Quantity),
		unitOfMeasure: str(raw.UnitOfMeasure, "EA"),
		netWeight: num(raw.NetWeight),
		weightUnit: str(raw.WeightUnit, "KG"),
		gridColumn: Math.max(1, num(raw.GridColumn, 1)),
		gridRow: Math.max(1, num(raw.GridRow, 1)),
		columnSpan: Math.max(1, num(raw.ColumnSpan, 1)),
		rowSpan: Math.max(1, num(raw.RowSpan, 1)),
	};
}

export function parseShippingHu(data: unknown): ShippingHandlingUnit {
	const raw = asRecord(data, "Expected a ShippingHandlingUnit entity");
	const shippingHu = str(raw.ShippingHU).trim();
	const etag = str((raw.__metadata as { etag?: unknown } | undefined)?.etag).trim();
	if (!shippingHu || !etag) {
		throw new Error("Expected a ShippingHandlingUnit with an ETag");
	}
	return {
		warehouse: str(raw.Warehouse, WAREHOUSE),
		shippingHu,
		outboundDeliveryOrder: str(raw.OutboundDeliveryOrder),
		packagingMaterial: str(raw.PackagingMaterial),
		packagingMaterialDesc: str(raw.PackagingMaterialDesc),
		tareWeight: num(raw.TareWeight),
		netWeight: num(raw.NetWeight),
		grossWeight: num(raw.GrossWeight),
		maxWeight: num(raw.MaxWeight),
		weightUnit: str(raw.WeightUnit, "KG"),
		gridCols: Math.max(1, num(raw.GridCols, 4)),
		gridRows: Math.max(1, num(raw.GridRows, 3)),
		weighed: Boolean(raw.Weighed),
		labelPrinted: Boolean(raw.LabelPrinted),
		isClosed: Boolean(raw.IsClosed),
		stagingTask: str(raw.StagingTask),
		stagingBin: str(raw.StagingBin),
		lastChangedBy: str(raw.LastChangedBy),
		etag,
		items: unwrapResults(raw.to_Item).map(parseShippingItem),
	};
}

export function parseShippingHuList(data: unknown): ShippingHandlingUnit[] {
	return unwrapResults(data).map(parseShippingHu);
}

// #region doc:ewm-packstation-compartment-projection
/**
 * Projects raw tote compartments + open Pick & Pack tasks into `CompartmentGrid`
 * items with shopfloor visual states:
 * - `error`: quality-blocked compartment or recorded exception
 * - `information`: active pick target (selected task's compartment)
 * - `warning`: open or partially picked compartment waiting for pick
 * - `success`: pick task confirmed
 * - `""`: empty or belongs to another warehouse order
 */
export function projectCompartments(
	compartments: readonly SourceCompartment[],
	tasks: readonly PickPackTask[],
	selectedTaskId: string,
): CompartmentViewItem[] {
	const taskByPos = new Map(tasks.map((t) => [t.sourceLogPos, t]));
	return compartments.map((comp) => {
		const task = taskByPos.get(comp.logPos);
		const remaining = task ? Math.max(0, task.targetQuantity - task.packedQuantity) : 0;
		return {
			...comp,
			key: String(comp.logPos),
			taskId: task?.warehouseTask ?? "",
			taskStatus: task?.status ?? "",
			targetQuantity: task?.targetQuantity ?? 0,
			packedQuantity: task?.packedQuantity ?? 0,
			remainingQuantity: remaining,
			state: deriveCompartmentState(comp, task, selectedTaskId),
		};
	});
}
// #endregion doc:ewm-packstation-compartment-projection

function deriveCompartmentState(
	comp: SourceCompartment,
	task: PickPackTask | undefined,
	selectedTaskId: string,
): string {
	if (comp.stockBlocked || task?.status === "EXCP") return "error";
	if (!task) return "";
	if (task.status === "CONF") return "success";
	if (task.warehouseTask === selectedTaskId) return "information";
	return "warning";
}

export function isTaskOpen(task: PickPackTask | null | undefined): boolean {
	return Boolean(task && (task.status === "OPEN" || task.status === "PART"));
}

export function findOpenTaskByScan(
	tasks: readonly PickPackTask[],
	code: string,
): PickPackTask | undefined {
	const upper = code.trim().toUpperCase();
	return tasks.find(
		(t) => isTaskOpen(t) && (t.ean.toUpperCase() === upper || t.product.toUpperCase() === upper),
	);
}

export function computeWeightGauge(hu: ShippingHandlingUnit | null): {
	percent: number;
	state: "Success" | "Warning" | "Error" | "None";
} {
	if (!hu || hu.maxWeight <= 0) return { percent: 0, state: "None" };
	const percent = Math.min(100, Math.round((hu.grossWeight / hu.maxWeight) * 100));
	if (percent >= 95) return { percent, state: "Error" };
	if (percent >= 80) return { percent, state: "Warning" };
	return { percent, state: "Success" };
}

export function computeSpaceGauge(hu: ShippingHandlingUnit | null): {
	usedCells: number;
	totalCells: number;
	percent: number;
} {
	if (!hu) return { usedCells: 0, totalCells: 0, percent: 0 };
	const totalCells = Math.max(1, hu.gridCols * hu.gridRows);
	const usedCells = hu.items.reduce((sum, item) => sum + item.columnSpan * item.rowSpan, 0);
	return {
		usedCells,
		totalCells,
		percent: Math.min(100, Math.round((usedCells / totalCells) * 100)),
	};
}

export function derivePackstationState(
	sourceHu: SourceHandlingUnit | null,
	selectedTask: PickPackTask | null,
	activeShipHu: ShippingHandlingUnit | null,
	stale: boolean,
): EwmPackstationState {
	return {
		sourceHuLoaded: Boolean(sourceHu),
		deliveryType: sourceHu?.deliveryType ?? "STANDARD",
		selectedTaskOpen: isTaskOpen(selectedTask),
		activeShipHuExists: Boolean(activeShipHu),
		activeShipHuClosed: Boolean(activeShipHu?.isClosed),
		activeShipHuHasItems: Boolean(activeShipHu && activeShipHu.netWeight > 0),
		activeShipHuWeighed: Boolean(activeShipHu?.weighed),
		activeShipHuLabelPrinted: Boolean(activeShipHu?.labelPrinted),
		stale,
	};
}

export function packstationErrorKey(error: unknown): string {
	switch (Number((error as { statusCode?: unknown } | null)?.statusCode)) {
		case 404:
			return "ewmPackstation.error.notFound";
		case 412:
			return "ewmPackstation.error.conflict";
		case 400:
			return "ewmPackstation.error.rejected";
		default:
			return "ewmPackstation.error.failed";
	}
}

// #region doc:ewm-packstation-rules
const hasSourceHu: Rule<EwmPackstationState> = (s) =>
	s.sourceHuLoaded ? enabled() : disabled("ewmPackstation.reason.loadSourceFirst");

const hasOpenShipHu: Rule<EwmPackstationState> = all(
	hasSourceHu,
	(s) => (s.activeShipHuExists ? enabled() : disabled("ewmPackstation.reason.createShipHuFirst")),
	(s) => (s.activeShipHuClosed ? disabled("ewmPackstation.reason.shipHuClosed") : enabled()),
);

const hasOpenTask: Rule<EwmPackstationState> = all(hasSourceHu, (s) =>
	s.selectedTaskOpen ? enabled() : disabled("ewmPackstation.reason.selectOpenTask"),
);

const canPickPack: Rule<EwmPackstationState> = all(hasOpenShipHu, hasOpenTask);

const hasPackedItems: Rule<EwmPackstationState> = all(hasOpenShipHu, (s) =>
	s.activeShipHuHasItems ? enabled() : disabled("ewmPackstation.reason.packItemFirst"),
);

export const ewmPackstationRules: Record<EwmPackAction, Rule<EwmPackstationState>> = {
	scan: () => enabled(),
	createShippingHu: hasSourceHu,
	pickOne: canPickPack,
	pickAll: canPickPack,
	unpackItem: hasPackedItems,
	reportException: hasOpenTask,
	weighHu: hasPackedItems,
	printLabel: all(hasSourceHu, (s) =>
		s.activeShipHuExists ? enabled() : disabled("ewmPackstation.reason.createShipHuFirst"),
	),
	closeHu: all(
		hasPackedItems,
		(s) => (s.stale ? disabled("ewmPackstation.reason.reloadFirst") : enabled()),
		(s) => (s.activeShipHuWeighed ? enabled() : disabled("ewmPackstation.reason.weighFirst")),
		(s) =>
			s.deliveryType === "EXPRESS" && !s.activeShipHuLabelPrinted
				? disabled("ewmPackstation.reason.printLabelFirst")
				: enabled(),
	),
	reloadHu: (s) =>
		s.activeShipHuExists && s.stale ? enabled() : disabled("ewmPackstation.reason.notStale"),
	simulateConflict: hasOpenShipHu,
};
// #endregion doc:ewm-packstation-rules
