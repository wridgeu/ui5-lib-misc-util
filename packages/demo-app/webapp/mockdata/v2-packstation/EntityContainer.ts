// fe-mockserver V2 unbound-action dispatcher for the EWM Pick & Pack Workstation
// service (`API_EWM_PACKSTATION`).

import { etagOf } from "./ShippingHandlingUnitSet";

type Entry = Record<string, unknown>;

interface ODataRequest {
	url: string;
	etagReference?: string;
}

interface EntityInterface {
	fetchEntries(keyValues: Record<string, unknown>, odataRequest: ODataRequest): Promise<Entry[]>;
	addEntry(mockEntry: Entry, odataRequest: ODataRequest): Promise<void>;
	removeEntry(keyValues: Record<string, unknown>, odataRequest: ODataRequest): Promise<void>;
}

interface ActionDefinition {
	name: string;
}

interface ContainerHandler {
	base: {
		getEntityInterface(entitySetName: string): Promise<EntityInterface>;
	};
	throwError(
		message: string,
		statusCode: number,
		messageData: object,
		isSAPMessage: boolean,
	): never;
}

interface PackagingSpec {
	desc: string;
	tare: number;
	max: number;
	cols: number;
	rows: number;
}

const PACKAGING_SPECS: Record<string, PackagingSpec> = {
	"CART-M": { desc: "Medium Carton 400x300x200", tare: 0.45, max: 15.0, cols: 4, rows: 3 },
	"CART-L": { desc: "Large Carton 600x400x300", tare: 0.75, max: 25.0, cols: 5, rows: 4 },
	"PAL-EU": { desc: "Euro Pallet 1200x800", tare: 22.0, max: 500.0, cols: 6, rows: 4 },
};

function readParam(odataRequest: ODataRequest, name: string): string | undefined {
	const raw = new URL(odataRequest.url, "http://localhost").searchParams.get(name);
	if (raw === null) return undefined;
	if (raw.startsWith("'") && raw.endsWith("'")) {
		return raw.substring(1, raw.length - 1).replace(/''/g, "'");
	}
	return raw;
}

function readDecimalParam(odataRequest: ODataRequest, name: string): number {
	const raw = readParam(odataRequest, name);
	if (!raw) return Number.NaN;
	// OData V2 serializes Edm.Decimal URL parameters with a trailing `m` suffix (e.g. `1.000m`).
	const cleaned = raw.endsWith("m") || raw.endsWith("M") ? raw.slice(0, -1) : raw;
	return Number(cleaned);
}

function fail(
	handler: ContainerHandler,
	status: number,
	code: string,
	message: string,
	forBatch412 = false,
): never {
	handler.throwError(
		message,
		status,
		{
			error: {
				code,
				message: { lang: "en", value: message },
				innererror: {},
				...(forBatch412 ? { details: [] } : {}),
			},
		},
		false,
	);
}

function stripWeak(tag: string): string {
	return tag.startsWith("W/") ? tag.slice(2) : tag;
}

function matchesETag(ifMatch: string, current: string): boolean {
	const target = stripWeak(current);
	return ifMatch.split(",").some((part) => stripWeak(part.trim()) === target);
}

function stampShippingHU(hu: Entry): Entry {
	const uri = `/sap/opu/odata/sap/API_EWM_PACKSTATION/ShippingHandlingUnitSet(Warehouse='${encodeURIComponent(String(hu.Warehouse))}',ShippingHU='${encodeURIComponent(String(hu.ShippingHU))}')`;
	return {
		...hu,
		__metadata: {
			id: uri,
			uri,
			type: "EWM.Packstation.ShippingHandlingUnit",
			etag: etagOf(hu),
		},
	};
}

function formatDec(n: number): string {
	return Math.max(0, n).toFixed(3);
}

function assertOpen(handler: ContainerHandler, hu: Entry): void {
	if (hu.IsClosed) {
		fail(handler, 400, "EWM/HU/CLOSED", `Shipping HU ${hu.ShippingHU} is already closed`);
	}
}

async function readShippingHU(
	handler: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<{ warehouse: string; shippingHUId: string; hu: Entry }> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const set = await handler.base.getEntityInterface("ShippingHandlingUnitSet");
	const hu = (
		await set.fetchEntries({ Warehouse: warehouse, ShippingHU: shippingHUId }, odataRequest)
	)?.[0];
	if (!hu) fail(handler, 404, "EWM/404/HU", `Shipping HU ${shippingHUId} not found`);
	return { warehouse, shippingHUId, hu };
}

async function findTask(
	handler: ContainerHandler,
	warehouse: string,
	taskId: string,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const set = await handler.base.getEntityInterface("PickPackTaskSet");
	const task = (
		await set.fetchEntries({ Warehouse: warehouse, WarehouseTask: taskId }, odataRequest)
	)?.[0];
	if (!task) fail(handler, 404, "EWM/404/WT", `Warehouse task ${taskId} not found`);
	return task;
}

async function findCompartment(
	handler: ContainerHandler,
	warehouse: string,
	huId: unknown,
	logPos: unknown,
	odataRequest: ODataRequest,
): Promise<Entry | undefined> {
	const compSet = await handler.base.getEntityInterface("SourceCompartmentSet");
	return (
		await compSet.fetchEntries(
			{ Warehouse: warehouse, HandlingUnitExternalID: huId, LogPos: logPos },
			odataRequest,
		)
	)?.[0];
}

async function handleCreateShippingHU(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const odo = readParam(odataRequest, "OutboundDeliveryOrder") ?? "";
	const pkgMat = readParam(odataRequest, "PackagingMaterial") ?? "CART-M";
	const spec = PACKAGING_SPECS[pkgMat];
	if (!spec) fail(this, 400, "EWM/PACK/PKG", `Unknown packaging material ${pkgMat}`);

	const huSet = await this.base.getEntityInterface("ShippingHandlingUnitSet");
	const existing = await huSet.fetchEntries({ Warehouse: warehouse }, odataRequest);
	const nextSeq = String(existing.length + 1).padStart(3, "0");
	const entry: Entry = {
		Warehouse: warehouse,
		ShippingHU: `HU-SHP-${warehouse}-${nextSeq}`,
		OutboundDeliveryOrder: odo,
		PackagingMaterial: pkgMat,
		PackagingMaterialDesc: spec.desc,
		TareWeight: formatDec(spec.tare),
		NetWeight: formatDec(0),
		GrossWeight: formatDec(spec.tare),
		MaxWeight: formatDec(spec.max),
		WeightUnit: "KG",
		GridCols: spec.cols,
		GridRows: spec.rows,
		Weighed: false,
		LabelPrinted: false,
		IsClosed: false,
		StagingTask: "",
		StagingBin: "",
		LastChangedBy: "PACK-OP-01",
		Version: 1,
	};
	await huSet.addEntry(entry, odataRequest);
	return stampShippingHU(entry);
}

function collides(items: Entry[], col: number, row: number, spanX: number, spanY: number): boolean {
	return items.some((it) => {
		const c = Number(it.GridColumn ?? 1);
		const r = Number(it.GridRow ?? 1);
		const sx = Math.max(1, Number(it.ColumnSpan ?? 1));
		const sy = Math.max(1, Number(it.RowSpan ?? 1));
		return col < c + sx && col + spanX > c && row < r + sy && row + spanY > r;
	});
}

function findFreeSlot(
	items: Entry[],
	gridCols: number,
	gridRows: number,
	spanX: number,
	spanY: number,
): { col: number; row: number } | null {
	for (let r = 1; r <= gridRows - spanY + 1; r += 1) {
		for (let c = 1; c <= gridCols - spanX + 1; c += 1) {
			if (!collides(items, c, r, spanX, spanY)) return { col: c, row: r };
		}
	}
	return null;
}

function validatePickPack(
	handler: ContainerHandler,
	task: Entry,
	hu: Entry,
	comp: Entry | undefined,
	qty: number,
): { addedWeight: number; nextGross: number } {
	assertOpen(handler, hu);
	const remaining = Number(task.TargetQuantity) - Number(task.PackedQuantity);
	if (
		task.Status === "CONF" ||
		task.Status === "EXCP" ||
		!Number.isFinite(qty) ||
		qty <= 0 ||
		qty > remaining
	) {
		fail(
			handler,
			400,
			"EWM/WT/QTY",
			`Invalid pick quantity (${qty}) for task ${task.WarehouseTask}`,
		);
	}
	if (comp?.StockBlocked) {
		fail(
			handler,
			400,
			"EWM/STOCK/BLK",
			`Compartment #${task.SourceLogPos} is blocked in quality inspection`,
		);
	}
	const addedWeight = qty * Number(task.UnitWeight);
	const nextGross = Number(hu.GrossWeight) + addedWeight;
	if (nextGross > Number(hu.MaxWeight)) {
		fail(
			handler,
			400,
			"EWM/HU/MAXW",
			`Exceeds max weight of ${hu.ShippingHU} (${hu.MaxWeight} ${hu.WeightUnit}). Create a new Shipping HU.`,
		);
	}
	return { addedWeight, nextGross };
}

async function handleConfirmPickPackTask(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const { warehouse, shippingHUId, hu } = await readShippingHU(this, odataRequest);
	const taskId = readParam(odataRequest, "WarehouseTask") ?? "";
	const qty = readDecimalParam(odataRequest, "Quantity");

	const task = await findTask(this, warehouse, taskId, odataRequest);
	const comp = await findCompartment(
		this,
		warehouse,
		task.HandlingUnitExternalID,
		task.SourceLogPos,
		odataRequest,
	);
	const { addedWeight, nextGross } = validatePickPack(this, task, hu, comp, qty);

	const itemSet = await this.base.getEntityInterface("ShippingHUItemSet");
	const existingItems = await itemSet.fetchEntries(
		{ Warehouse: hu.Warehouse, ShippingHU: hu.ShippingHU },
		odataRequest,
	);
	const match = existingItems.find((item) => item.WarehouseTask === task.WarehouseTask);
	const spanX = Math.max(1, Number(task.FootprintX ?? 1));
	const spanY = Math.max(1, Number(task.FootprintY ?? 1));
	const freeSlot = match
		? null
		: findFreeSlot(
				existingItems,
				Math.max(1, Number(hu.GridCols ?? 4)),
				Math.max(1, Number(hu.GridRows ?? 3)),
				spanX,
				spanY,
			);
	if (!match && !freeSlot) {
		fail(
			this,
			400,
			"EWM/HU/SPACE",
			`No free space in ${shippingHUId} for a ${spanX}x${spanY} item. Create a new Shipping HU.`,
		);
	}

	const nextPacked = Number(task.PackedQuantity) + qty;
	task.PackedQuantity = formatDec(nextPacked);
	task.Status = nextPacked >= Number(task.TargetQuantity) ? "CONF" : "PART";
	if (comp) {
		comp.AvailableQuantity = formatDec(Number(comp.AvailableQuantity) - qty);
	}
	if (match) {
		match.Quantity = formatDec(Number(match.Quantity) + qty);
		match.NetWeight = formatDec(Number(match.NetWeight) + addedWeight);
	} else {
		const target = freeSlot ?? { col: 1, row: 1 };
		const maxItemNum = existingItems.reduce(
			(max, it) => Math.max(max, Number(it.ItemNumber) || 0),
			0,
		);
		const itemNumber = String(maxItemNum + 10).padStart(4, "0");
		await itemSet.addEntry(
			{
				Warehouse: hu.Warehouse,
				ShippingHU: hu.ShippingHU,
				ItemNumber: itemNumber,
				WarehouseTask: task.WarehouseTask,
				SourceHU: task.HandlingUnitExternalID,
				SourceLogPos: task.SourceLogPos,
				Product: task.Product,
				ProductDescription: task.ProductDescription,
				Batch: task.Batch,
				Quantity: formatDec(qty),
				UnitOfMeasure: task.UnitOfMeasure,
				NetWeight: formatDec(addedWeight),
				WeightUnit: task.WeightUnit,
				GridColumn: target.col,
				GridRow: target.row,
				ColumnSpan: spanX,
				RowSpan: spanY,
			},
			odataRequest,
		);
	}
	hu.NetWeight = formatDec(Number(hu.NetWeight) + addedWeight);
	hu.GrossWeight = formatDec(nextGross);
	hu.Weighed = false;
	hu.Version = Number(hu.Version ?? 1) + 1;
	return task;
}

async function handleReportPackException(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const taskId = readParam(odataRequest, "WarehouseTask") ?? "";
	const code = readParam(odataRequest, "ExceptionCode") ?? "BIDP";
	const note = readParam(odataRequest, "Note") ?? "";
	const task = await findTask(this, warehouse, taskId, odataRequest);
	if (task.Status === "CONF") {
		fail(this, 400, "EWM/WT/CONF", `Task ${taskId} is already confirmed`);
	}
	task.Status = "EXCP";
	task.ExceptionCode = code;
	task.ExceptionNote = note;
	if (code === "DIFW") {
		const comp = await findCompartment(
			this,
			warehouse,
			task.HandlingUnitExternalID,
			task.SourceLogPos,
			odataRequest,
		);
		if (comp) comp.StockBlocked = true;
	}
	return task;
}

async function handleWeighShippingHU(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const { shippingHUId, hu } = await readShippingHU(this, odataRequest);
	if (hu.IsClosed || Number(hu.NetWeight) <= 0) {
		fail(this, 400, "EWM/HU/WEIGH", `Cannot weigh ${shippingHUId} while empty or closed`);
	}
	hu.Weighed = true;
	hu.Version = Number(hu.Version ?? 1) + 1;
	return stampShippingHU(hu);
}

async function handlePrintShippingLabel(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const { hu } = await readShippingHU(this, odataRequest);
	hu.LabelPrinted = true;
	hu.Version = Number(hu.Version ?? 1) + 1;
	return stampShippingHU(hu);
}

function assertIfMatch(
	handler: ContainerHandler,
	odataRequest: ODataRequest,
	hu: Entry,
	shippingHUId: string,
): void {
	const ifMatch = odataRequest.etagReference?.trim();
	if (!ifMatch) {
		fail(handler, 428, "EWM/428/001", `If-Match header is required to close ${shippingHUId}`);
	}
	if (ifMatch !== "*" && !matchesETag(ifMatch, etagOf(hu))) {
		fail(
			handler,
			412,
			"EWM/412/001",
			`Shipping HU ${shippingHUId} was changed by another user`,
			true,
		);
	}
}

async function handleCloseShippingHU(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const { warehouse, shippingHUId, hu } = await readShippingHU(this, odataRequest);
	assertIfMatch(this, odataRequest, hu, shippingHUId);
	if (hu.IsClosed || !hu.Weighed || Number(hu.NetWeight) <= 0) {
		fail(
			this,
			400,
			"EWM/HU/CLOSE",
			`Shipping HU ${shippingHUId} must be open, non-empty, and weighed before closing`,
		);
	}
	const srcSet = await this.base.getEntityInterface("SourceHandlingUnitSet");
	const srcHu = (
		await srcSet.fetchEntries(
			{ Warehouse: warehouse, OutboundDeliveryOrder: hu.OutboundDeliveryOrder },
			odataRequest,
		)
	)?.[0];
	if (srcHu?.DeliveryType === "EXPRESS" && !hu.LabelPrinted) {
		fail(
			this,
			400,
			"EWM/HU/LABEL",
			`Shipping label must be printed before closing Express HU ${shippingHUId}`,
		);
	}
	hu.IsClosed = true;
	hu.StagingBin = String(srcHu?.StagingBin ?? "GI-ZONE-01");
	hu.StagingTask = `WT-STAG-${String(9000 + Number(hu.Version ?? 1))}`;
	hu.Version = Number(hu.Version ?? 1) + 1;
	return stampShippingHU(hu);
}

async function handleSimulateExternalHUChange(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const { hu } = await readShippingHU(this, odataRequest);
	hu.LastChangedBy = hu.LastChangedBy === "RF-OP-07" ? "RF-OP-09" : "RF-OP-07";
	hu.Version = Number(hu.Version ?? 1) + 1;
	return stampShippingHU(hu);
}

function isValidSlot(hu: Entry, item: Entry, allItems: Entry[], col: number, row: number): boolean {
	const spanX = Math.max(1, Number(item.ColumnSpan ?? 1));
	const spanY = Math.max(1, Number(item.RowSpan ?? 1));
	const maxCol = Math.max(1, Number(hu.GridCols ?? 4)) - spanX + 1;
	const maxRow = Math.max(1, Number(hu.GridRows ?? 3)) - spanY + 1;
	if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
	if (col < 1 || col > maxCol || row < 1 || row > maxRow) return false;
	const others = allItems.filter((entry) => entry.ItemNumber !== item.ItemNumber);
	return !collides(others, col, row, spanX, spanY);
}

async function handleMovePackedItem(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const { warehouse, shippingHUId, hu } = await readShippingHU(this, odataRequest);
	assertOpen(this, hu);
	const itemNumber = readParam(odataRequest, "ItemNumber") ?? "";
	const col = Number(readParam(odataRequest, "GridColumn") ?? "1");
	const row = Number(readParam(odataRequest, "GridRow") ?? "1");
	const itemSet = await this.base.getEntityInterface("ShippingHUItemSet");
	const allItems = await itemSet.fetchEntries(
		{ Warehouse: warehouse, ShippingHU: shippingHUId },
		odataRequest,
	);
	const item = allItems.find((entry) => entry.ItemNumber === itemNumber);
	if (!item) fail(this, 404, "EWM/404/ITEM", `Packed item ${itemNumber} not found`);
	if (!isValidSlot(hu, item, allItems, col, row)) {
		fail(this, 400, "EWM/HU/SLOT", `Cannot place item ${itemNumber} at (${col}, ${row})`);
	}
	item.GridColumn = col;
	item.GridRow = row;
	return item;
}

async function handleUnpackShippingItem(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const { warehouse, shippingHUId, hu } = await readShippingHU(this, odataRequest);
	assertOpen(this, hu);
	const itemNumber = readParam(odataRequest, "ItemNumber") ?? "";
	const itemSet = await this.base.getEntityInterface("ShippingHUItemSet");
	const item = (
		await itemSet.fetchEntries(
			{ Warehouse: warehouse, ShippingHU: shippingHUId, ItemNumber: itemNumber },
			odataRequest,
		)
	)?.[0];
	if (!item) fail(this, 404, "EWM/404/ITEM", `Packed item ${itemNumber} not found`);

	const qty = Number(item.Quantity ?? 0);
	const weight = Number(item.NetWeight ?? 0);
	const taskSet = await this.base.getEntityInterface("PickPackTaskSet");
	const task = (
		await taskSet.fetchEntries(
			{ Warehouse: warehouse, WarehouseTask: item.WarehouseTask },
			odataRequest,
		)
	)?.[0];
	if (task) {
		const nextPacked = Math.max(0, Number(task.PackedQuantity) - qty);
		task.PackedQuantity = formatDec(nextPacked);
		if (task.Status !== "EXCP") {
			task.Status = nextPacked <= 0 ? "OPEN" : "PART";
		}
	}
	const comp = await findCompartment(
		this,
		warehouse,
		item.SourceHU,
		item.SourceLogPos,
		odataRequest,
	);
	if (comp) {
		comp.AvailableQuantity = formatDec(Number(comp.AvailableQuantity) + qty);
	}
	await itemSet.removeEntry(
		{ Warehouse: warehouse, ShippingHU: shippingHUId, ItemNumber: itemNumber },
		odataRequest,
	);
	const nextNet = Math.max(0, Number(hu.NetWeight) - weight);
	hu.NetWeight = formatDec(nextNet);
	hu.GrossWeight = formatDec(Number(hu.TareWeight) + nextNet);
	hu.Weighed = false;
	hu.Version = Number(hu.Version ?? 1) + 1;
	return stampShippingHU(hu);
}

const ACTION_HANDLERS: Record<
	string,
	(this: ContainerHandler, odataRequest: ODataRequest) => Promise<Entry>
> = {
	CreateShippingHU: handleCreateShippingHU,
	ConfirmPickPackTask: handleConfirmPickPackTask,
	ReportPackException: handleReportPackException,
	WeighShippingHU: handleWeighShippingHU,
	PrintShippingLabel: handlePrintShippingLabel,
	CloseShippingHU: handleCloseShippingHU,
	SimulateExternalHUChange: handleSimulateExternalHUChange,
	MovePackedItem: handleMovePackedItem,
	UnpackShippingItem: handleUnpackShippingItem,
};

export = {
	async executeAction(
		this: ContainerHandler,
		actionDefinition: ActionDefinition,
		_actionData: unknown,
		_keys: unknown,
		odataRequest: ODataRequest,
	): Promise<Entry | undefined> {
		const fn = ACTION_HANDLERS[actionDefinition.name];
		if (fn) return fn.call(this, odataRequest);
		fail(
			this,
			501,
			"EWM/NOT_IMPLEMENTED",
			`FunctionImport ${actionDefinition.name} not mocked`,
		);
	},
};
