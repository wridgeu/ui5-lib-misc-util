// fe-mockserver V2 unbound-action dispatcher for the EWM Pick & Pack Workstation
// service (`API_EWM_PACKSTATION`).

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

function envelope(code: string, value: string, forBatch412 = false): object {
	return {
		error: {
			code,
			message: { lang: "en", value },
			innererror: {},
			...(forBatch412 ? { details: [] } : {}),
		},
	};
}

function etagOf(hu: Entry): string {
	return `W/"${[hu.Version ?? 1, hu.IsClosed ? "C" : "O", hu.Weighed ? "W" : "U", hu.LabelPrinted ? "L" : "N", hu.GrossWeight ?? "0.000"].join("-")}"`;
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

async function findShippingHU(
	handler: ContainerHandler,
	warehouse: string,
	shippingHU: string,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const set = await handler.base.getEntityInterface("ShippingHandlingUnitSet");
	const hu = (
		await set.fetchEntries({ Warehouse: warehouse, ShippingHU: shippingHU }, odataRequest)
	)?.[0];
	if (!hu) {
		handler.throwError(
			`Shipping HU ${shippingHU} not found`,
			404,
			envelope("EWM/404/HU", `Shipping HU ${shippingHU} not found`),
			false,
		);
	}
	return hu;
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
	if (!task) {
		handler.throwError(
			`Warehouse task ${taskId} not found`,
			404,
			envelope("EWM/404/WT", `Warehouse task ${taskId} not found`),
			false,
		);
	}
	return task;
}

async function handleCreateShippingHU(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const odo = readParam(odataRequest, "OutboundDeliveryOrder") ?? "";
	const pkgMat = readParam(odataRequest, "PackagingMaterial") ?? "CART-M";
	const spec = PACKAGING_SPECS[pkgMat];
	if (!spec) {
		this.throwError(
			`Unknown packaging material ${pkgMat}`,
			400,
			envelope("EWM/PACK/PKG", `Unknown packaging material ${pkgMat}`),
			false,
		);
	}
	const huSet = await this.base.getEntityInterface("ShippingHandlingUnitSet");
	const existing = await huSet.fetchEntries({ Warehouse: warehouse }, odataRequest);
	const nextSeq = String(existing.length + 1).padStart(3, "0");
	const shippingHU = `HU-SHP-${warehouse}-${nextSeq}`;
	const entry: Entry = {
		Warehouse: warehouse,
		ShippingHU: shippingHU,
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
			if (!collides(items, c, r, spanX, spanY)) {
				return { col: c, row: r };
			}
		}
	}
	return null;
}

async function upsertShippingItem(
	handler: ContainerHandler,
	task: Entry,
	hu: Entry,
	qty: number,
	addedWeight: number,
	slot: { col: number; row: number } | null,
	odataRequest: ODataRequest,
): Promise<void> {
	const itemSet = await handler.base.getEntityInterface("ShippingHUItemSet");
	const existingItems = await itemSet.fetchEntries(
		{ Warehouse: hu.Warehouse, ShippingHU: hu.ShippingHU },
		odataRequest,
	);
	const match = existingItems.find((item) => item.WarehouseTask === task.WarehouseTask);
	if (match) {
		match.Quantity = formatDec(Number(match.Quantity) + qty);
		match.NetWeight = formatDec(Number(match.NetWeight) + addedWeight);
		return;
	}
	const spanX = Math.max(1, Number(task.FootprintX ?? 1));
	const spanY = Math.max(1, Number(task.FootprintY ?? 1));
	const target = slot ?? { col: 1, row: 1 };
	const itemNumber = String((existingItems.length + 1) * 10).padStart(4, "0");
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

function validatePickPack(
	handler: ContainerHandler,
	task: Entry,
	hu: Entry,
	comp: Entry | undefined,
	qty: number,
): { addedWeight: number; nextGross: number } {
	if (hu.IsClosed) {
		handler.throwError(
			`Shipping HU ${hu.ShippingHU} is already closed`,
			400,
			envelope("EWM/HU/CLOSED", `Shipping HU ${hu.ShippingHU} is already closed`),
			false,
		);
	}
	const remaining = Number(task.TargetQuantity) - Number(task.PackedQuantity);
	if (
		task.Status === "CONF" ||
		task.Status === "EXCP" ||
		!Number.isFinite(qty) ||
		qty <= 0 ||
		qty > remaining
	) {
		handler.throwError(
			`Invalid pick quantity for task ${task.WarehouseTask}`,
			400,
			envelope("EWM/WT/QTY", `Invalid pick quantity (${qty}) for task ${task.WarehouseTask}`),
			false,
		);
	}
	if (comp?.StockBlocked) {
		handler.throwError(
			`Compartment #${task.SourceLogPos} is blocked in quality inspection`,
			400,
			envelope(
				"EWM/STOCK/BLK",
				`Compartment #${task.SourceLogPos} is blocked in quality inspection`,
			),
			false,
		);
	}
	const addedWeight = qty * Number(task.UnitWeight);
	const nextGross = Number(hu.GrossWeight) + addedWeight;
	if (nextGross > Number(hu.MaxWeight)) {
		handler.throwError(
			`Exceeds max weight of ${hu.ShippingHU} (${hu.MaxWeight} ${hu.WeightUnit})`,
			400,
			envelope(
				"EWM/HU/MAXW",
				`Exceeds max weight of ${hu.ShippingHU} (${hu.MaxWeight} ${hu.WeightUnit}). Create a new Shipping HU.`,
			),
			false,
		);
	}
	return { addedWeight, nextGross };
}

async function handleConfirmPickPackTask(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const taskId = readParam(odataRequest, "WarehouseTask") ?? "";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const qty = readDecimalParam(odataRequest, "Quantity");

	const task = await findTask(this, warehouse, taskId, odataRequest);
	const hu = await findShippingHU(this, warehouse, shippingHUId, odataRequest);
	const compSet = await this.base.getEntityInterface("SourceCompartmentSet");
	const comp = (
		await compSet.fetchEntries(
			{
				Warehouse: warehouse,
				HandlingUnitExternalID: task.HandlingUnitExternalID,
				LogPos: task.SourceLogPos,
			},
			odataRequest,
		)
	)?.[0];

	const { addedWeight, nextGross } = validatePickPack(this, task, hu, comp, qty);
	const itemSet = await this.base.getEntityInterface("ShippingHUItemSet");
	const existingItems = await itemSet.fetchEntries(
		{ Warehouse: hu.Warehouse, ShippingHU: hu.ShippingHU },
		odataRequest,
	);
	const alreadyPacked = existingItems.some((item) => item.WarehouseTask === task.WarehouseTask);
	const spanX = Math.max(1, Number(task.FootprintX ?? 1));
	const spanY = Math.max(1, Number(task.FootprintY ?? 1));
	const freeSlot = alreadyPacked
		? null
		: findFreeSlot(
				existingItems,
				Math.max(1, Number(hu.GridCols ?? 4)),
				Math.max(1, Number(hu.GridRows ?? 3)),
				spanX,
				spanY,
			);
	if (!alreadyPacked && !freeSlot) {
		this.throwError(
			`No free space in ${shippingHUId} for a ${spanX}x${spanY} item`,
			400,
			envelope(
				"EWM/HU/SPACE",
				`No free space in ${shippingHUId} for a ${spanX}x${spanY} item. Create a new Shipping HU.`,
			),
			false,
		);
	}
	const nextPacked = Number(task.PackedQuantity) + qty;
	task.PackedQuantity = formatDec(nextPacked);
	task.Status = nextPacked >= Number(task.TargetQuantity) ? "CONF" : "PART";
	if (comp) {
		comp.AvailableQuantity = formatDec(Number(comp.AvailableQuantity) - qty);
	}
	await upsertShippingItem(this, task, hu, qty, addedWeight, freeSlot, odataRequest);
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
		this.throwError(
			`Task ${taskId} is already confirmed`,
			400,
			envelope("EWM/WT/CONF", `Task ${taskId} is already confirmed`),
			false,
		);
	}
	task.Status = "EXCP";
	task.ExceptionCode = code;
	task.ExceptionNote = note;
	if (code === "DIFW") {
		const compSet = await this.base.getEntityInterface("SourceCompartmentSet");
		const comp = (
			await compSet.fetchEntries(
				{
					Warehouse: warehouse,
					HandlingUnitExternalID: task.HandlingUnitExternalID,
					LogPos: task.SourceLogPos,
				},
				odataRequest,
			)
		)?.[0];
		if (comp) comp.StockBlocked = true;
	}
	return task;
}

async function handleWeighShippingHU(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const hu = await findShippingHU(this, warehouse, shippingHUId, odataRequest);
	if (hu.IsClosed || Number(hu.NetWeight) <= 0) {
		this.throwError(
			`Cannot weigh ${shippingHUId} while empty or closed`,
			400,
			envelope("EWM/HU/WEIGH", `Cannot weigh ${shippingHUId} while empty or closed`),
			false,
		);
	}
	hu.Weighed = true;
	hu.Version = Number(hu.Version ?? 1) + 1;
	return stampShippingHU(hu);
}

async function handlePrintShippingLabel(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const hu = await findShippingHU(this, warehouse, shippingHUId, odataRequest);
	hu.LabelPrinted = true;
	hu.Version = Number(hu.Version ?? 1) + 1;
	return stampShippingHU(hu);
}

async function handleCloseShippingHU(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const hu = await findShippingHU(this, warehouse, shippingHUId, odataRequest);

	const ifMatch = odataRequest.etagReference?.trim();
	if (!ifMatch) {
		this.throwError(
			`If-Match header is required to close ${shippingHUId}`,
			428,
			envelope("EWM/428/001", `If-Match header is required to close ${shippingHUId}`),
			false,
		);
	}
	if (ifMatch !== "*" && !matchesETag(ifMatch, etagOf(hu))) {
		this.throwError(
			`Shipping HU ${shippingHUId} was changed by another user`,
			412,
			envelope("EWM/412/001", `Shipping HU ${shippingHUId} was changed by another user`, true),
			false,
		);
	}
	if (hu.IsClosed || !hu.Weighed || Number(hu.NetWeight) <= 0) {
		this.throwError(
			`Shipping HU ${shippingHUId} must be open, non-empty, and weighed before closing`,
			400,
			envelope(
				"EWM/HU/CLOSE",
				`Shipping HU ${shippingHUId} must be open, non-empty, and weighed before closing`,
			),
			false,
		);
	}
	const srcSet = await this.base.getEntityInterface("SourceHandlingUnitSet");
	const srcHu = (
		await srcSet.fetchEntries(
			{ Warehouse: warehouse, OutboundDeliveryOrder: hu.OutboundDeliveryOrder },
			odataRequest,
		)
	)?.[0];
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
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const hu = await findShippingHU(this, warehouse, shippingHUId, odataRequest);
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
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const itemNumber = readParam(odataRequest, "ItemNumber") ?? "";
	const col = Number(readParam(odataRequest, "GridColumn") ?? "1");
	const row = Number(readParam(odataRequest, "GridRow") ?? "1");
	const hu = await findShippingHU(this, warehouse, shippingHUId, odataRequest);
	if (hu.IsClosed) {
		this.throwError(
			`Shipping HU ${shippingHUId} is already closed`,
			400,
			envelope("EWM/HU/CLOSED", `Shipping HU ${shippingHUId} is already closed`),
			false,
		);
	}
	const itemSet = await this.base.getEntityInterface("ShippingHUItemSet");
	const allItems = await itemSet.fetchEntries(
		{ Warehouse: warehouse, ShippingHU: shippingHUId },
		odataRequest,
	);
	const item = allItems.find((entry) => entry.ItemNumber === itemNumber);
	if (!item) {
		this.throwError(
			`Packed item ${itemNumber} not found`,
			404,
			envelope("EWM/404/ITEM", `Packed item ${itemNumber} not found`),
			false,
		);
	}
	if (!isValidSlot(hu, item, allItems, col, row)) {
		this.throwError(
			`Cannot place item ${itemNumber} at (${col}, ${row})`,
			400,
			envelope("EWM/HU/SLOT", `Cannot place item ${itemNumber} at (${col}, ${row})`),
			false,
		);
	}
	item.GridColumn = col;
	item.GridRow = row;
	return item;
}

async function handleUnpackShippingItem(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse") ?? "1710";
	const shippingHUId = readParam(odataRequest, "ShippingHU") ?? "";
	const itemNumber = readParam(odataRequest, "ItemNumber") ?? "";
	const hu = await findShippingHU(this, warehouse, shippingHUId, odataRequest);
	if (hu.IsClosed) {
		this.throwError(
			`Shipping HU ${shippingHUId} is already closed`,
			400,
			envelope("EWM/HU/CLOSED", `Shipping HU ${shippingHUId} is already closed`),
			false,
		);
	}
	const itemSet = await this.base.getEntityInterface("ShippingHUItemSet");
	const item = (
		await itemSet.fetchEntries(
			{ Warehouse: warehouse, ShippingHU: shippingHUId, ItemNumber: itemNumber },
			odataRequest,
		)
	)?.[0];
	if (!item) {
		this.throwError(
			`Packed item ${itemNumber} not found`,
			404,
			envelope("EWM/404/ITEM", `Packed item ${itemNumber} not found`),
			false,
		);
	}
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
		task.Status = nextPacked <= 0 ? "OPEN" : "PART";
	}
	const compSet = await this.base.getEntityInterface("SourceCompartmentSet");
	const comp = (
		await compSet.fetchEntries(
			{
				Warehouse: warehouse,
				HandlingUnitExternalID: item.SourceHU,
				LogPos: item.SourceLogPos,
			},
			odataRequest,
		)
	)?.[0];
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
		if (fn) {
			return fn.call(this, odataRequest);
		}
		this.throwError(
			`FunctionImport ${actionDefinition.name} not mocked`,
			501,
			envelope("EWM/NOT_IMPLEMENTED", `FunctionImport ${actionDefinition.name} not mocked`),
			false,
		);
	},
};
