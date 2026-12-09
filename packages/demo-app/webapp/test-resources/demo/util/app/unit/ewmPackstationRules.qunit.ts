import {
	classifyScan,
	computeSpaceGauge,
	computeWeightGauge,
	ewmPackstationRules,
	findOpenTaskByScan,
	initialEwmPackstationState,
	packstationErrorKey,
	parseShippingHu,
	parseSourceHu,
	projectCompartments,
	shippingHuPath,
	sourceHuPath,
	type EwmPackstationState,
	type PickPackTask,
	type ShippingHandlingUnit,
	type SourceCompartment,
} from "demo/util/app/model/ewmPackstation";

const sampleTask: PickPackTask = {
	warehouseTask: "30000101",
	sourceLogPos: 11,
	product: "MAT-VALVE-25",
	productDescription: "Brass Ball Valve DN25",
	ean: "4006381333931",
	batch: "B2604A",
	targetQuantity: 3,
	packedQuantity: 1,
	unitOfMeasure: "EA",
	unitWeight: 1.25,
	weightUnit: "KG",
	footprintX: 2,
	footprintY: 1,
	status: "PART",
};

const readyToCloseState: EwmPackstationState = {
	sourceHuLoaded: true,
	deliveryType: "EXPRESS",
	selectedTaskOpen: true,
	activeShipHuExists: true,
	activeShipHuClosed: false,
	activeShipHuHasItems: true,
	activeShipHuWeighed: true,
	activeShipHuLabelPrinted: true,
	stale: false,
};

QUnit.module("ewmPackstation: scan classification & OData paths");

QUnit.test("classifyScan routes Source HU, Shipping HU, and Product EAN", (assert) => {
	assert.deepEqual(
		classifyScan("  hu-tote-1710-01 "),
		{ kind: "sourceHu", code: "HU-TOTE-1710-01" },
		"source tote prefix",
	);
	assert.deepEqual(
		classifyScan("HU-SHP-1710-001"),
		{ kind: "shippingHu", code: "HU-SHP-1710-001" },
		"shipping HU prefix",
	);
	assert.deepEqual(
		classifyScan("4006381333931"),
		{ kind: "product", code: "4006381333931" },
		"EAN falls through to product",
	);
	assert.strictEqual(classifyScan("   "), null, "blank scan returns null");
});

QUnit.test("key path builders escape single quotes and URI-encode reserved chars", (assert) => {
	assert.strictEqual(
		sourceHuPath("HU-TOTE-1710-01"),
		"/SourceHandlingUnitSet(Warehouse='1710',HandlingUnitExternalID='HU-TOTE-1710-01')",
	);
	assert.strictEqual(
		shippingHuPath("HU'A#1"),
		"/ShippingHandlingUnitSet(Warehouse='1710',ShippingHU='HU''A%231')",
		"doubles single quotes and URI-encodes reserved characters",
	);
});

QUnit.module("ewmPackstation: parsers & projections");

QUnit.test("parseSourceHu parses expanded compartments and tasks", (assert) => {
	const parsed = parseSourceHu({
		Warehouse: "1710",
		HandlingUnitExternalID: "HU-TOTE-1710-01",
		Columns: 3,
		Rows: 2,
		DeliveryType: "EXPRESS",
		to_Compartment: {
			results: [{ LogPos: 11, Product: "MAT-VALVE-25", AvailableQuantity: "12.000" }],
		},
		to_Task: { results: [{ WarehouseTask: "30000101", SourceLogPos: 11, Status: "OPEN" }] },
	});
	assert.strictEqual(parsed.huId, "HU-TOTE-1710-01");
	assert.strictEqual(parsed.deliveryType, "EXPRESS");
	assert.strictEqual(parsed.compartments.length, 1);
	assert.strictEqual(parsed.tasks.length, 1);
	assert.throws(() => parseSourceHu({}), /HandlingUnitExternalID/, "missing ID throws");
});

QUnit.test("parseShippingHu requires ShippingHU and __metadata.etag", (assert) => {
	const parsed = parseShippingHu({
		__metadata: { etag: 'W/"1-O-U-N-0.450"' },
		Warehouse: "1710",
		ShippingHU: "HU-SHP-1710-001",
		TareWeight: "0.450",
		NetWeight: "0.000",
		GrossWeight: "0.450",
		MaxWeight: "15.000",
		to_Item: { results: [] },
	});
	assert.strictEqual(parsed.shippingHu, "HU-SHP-1710-001");
	assert.strictEqual(parsed.etag, 'W/"1-O-U-N-0.450"');
	assert.throws(() => parseShippingHu({ ShippingHU: "HU-SHP-1710-001" }), /ETag/, "missing ETag");
});

QUnit.test(
	"projectCompartments assigns semantic states for active, open, done, and blocked slots",
	(assert) => {
		const compartments: SourceCompartment[] = [
			{
				logPos: 11,
				columnSpan: 1,
				rowSpan: 1,
				product: "MAT-VALVE-25",
				batch: "B1",
				availableQuantity: 10,
				unitOfMeasure: "EA",
				stockBlocked: false,
			},
			{
				logPos: 12,
				columnSpan: 1,
				rowSpan: 1,
				product: "MAT-SEAL-KIT",
				batch: "B2",
				availableQuantity: 5,
				unitOfMeasure: "EA",
				stockBlocked: false,
			},
			{
				logPos: 21,
				columnSpan: 1,
				rowSpan: 1,
				product: "MAT-FILTER-09",
				batch: "B3",
				availableQuantity: 5,
				unitOfMeasure: "EA",
				stockBlocked: true,
			},
		];
		const tasks: PickPackTask[] = [
			sampleTask,
			{
				...sampleTask,
				warehouseTask: "30000102",
				sourceLogPos: 12,
				status: "CONF",
				packedQuantity: 3,
			},
		];
		const projected = projectCompartments(compartments, tasks, "30000101");
		assert.strictEqual(projected[0].state, "information", "selected open task is highlighted");
		assert.strictEqual(projected[1].state, "success", "confirmed task is success");
		assert.strictEqual(projected[2].state, "error", "blocked stock is error");
		assert.strictEqual(
			findOpenTaskByScan(tasks, "4006381333931")?.warehouseTask,
			"30000101",
			"finds open task by EAN",
		);
	},
);

QUnit.test("computeWeightGauge maps fill ratio to semantic ValueState", (assert) => {
	const baseHu: ShippingHandlingUnit = {
		shippingHu: "HU-SHP-1710-001",
		packagingMaterial: "CART-M",
		packagingMaterialDesc: "Medium Carton",
		tareWeight: 0.45,
		netWeight: 5,
		grossWeight: 5.45,
		maxWeight: 15,
		weightUnit: "KG",
		gridCols: 4,
		gridRows: 3,
		weighed: false,
		labelPrinted: false,
		isClosed: false,
		stagingTask: "",
		stagingBin: "",
		etag: "e1",
		items: [],
	};
	assert.deepEqual(computeWeightGauge(baseHu), { percent: 36, state: "None" });
	assert.deepEqual(computeWeightGauge({ ...baseHu, grossWeight: 12.5 }), {
		percent: 83,
		state: "Warning",
	});
	assert.deepEqual(computeWeightGauge({ ...baseHu, grossWeight: 14.5 }), {
		percent: 97,
		state: "Error",
	});
	assert.deepEqual(
		computeSpaceGauge({
			...baseHu,
			items: [
				{
					itemNumber: "0010",
					sourceLogPos: 11,
					product: "MAT-VALVE-25",
					productDescription: "Valve",
					batch: "B1",
					quantity: 2,
					unitOfMeasure: "EA",
					netWeight: 2.5,
					weightUnit: "KG",
					gridColumn: 1,
					gridRow: 1,
					columnSpan: 2,
					rowSpan: 2,
				},
			],
		}),
		{ usedCells: 4, totalCells: 12 },
		"computes occupied slots from product footprint",
	);
});

QUnit.module("ewmPackstation: ActionState rules & error mapping");

QUnit.test("closeHu enforces weight, label (for Express), and ETag freshness", (assert) => {
	const cases: [EwmPackstationState, unknown, string][] = [
		[readyToCloseState, "enabled", "weighed + labeled Express HU closes"],
		[
			initialEwmPackstationState,
			{ disabled: "ewmPackstation.reason.loadSourceFirst" },
			"no Source HU",
		],
		[
			{ ...readyToCloseState, activeShipHuExists: false },
			{ disabled: "ewmPackstation.reason.createShipHuFirst" },
			"no Shipping HU",
		],
		[
			{ ...readyToCloseState, activeShipHuHasItems: false },
			{ disabled: "ewmPackstation.reason.packItemFirst" },
			"empty Shipping HU",
		],
		[
			{ ...readyToCloseState, stale: true },
			{ disabled: "ewmPackstation.reason.reloadFirst" },
			"stale ETag blocks close",
		],
		[
			{ ...readyToCloseState, activeShipHuWeighed: false },
			{ disabled: "ewmPackstation.reason.weighFirst" },
			"unweighed HU",
		],
		[
			{ ...readyToCloseState, activeShipHuLabelPrinted: false },
			{ disabled: "ewmPackstation.reason.printLabelFirst" },
			"Express delivery requires label",
		],
		[
			{ ...readyToCloseState, deliveryType: "STANDARD", activeShipHuLabelPrinted: false },
			"enabled",
			"Standard delivery can close without label",
		],
	];
	for (const [state, expected, label] of cases) {
		assert.deepEqual(ewmPackstationRules.closeHu(state), expected, label);
	}
	assert.strictEqual(
		ewmPackstationRules.reloadHu({ ...readyToCloseState, stale: true }),
		"enabled",
		"reloadHu enabled when stale",
	);
	assert.deepEqual(
		ewmPackstationRules.reloadHu(readyToCloseState),
		{ disabled: "ewmPackstation.reason.notStale" },
		"reloadHu disabled when fresh",
	);
	assert.strictEqual(
		ewmPackstationRules.printLabel({ ...readyToCloseState, activeShipHuClosed: true }),
		"enabled",
		"printLabel allows label reprint on a closed Shipping HU",
	);
	assert.deepEqual(
		ewmPackstationRules.moveItem({ ...readyToCloseState, activeShipHuClosed: true }),
		{ disabled: "ewmPackstation.reason.shipHuClosed" },
		"moveItem is blocked on a closed Shipping HU",
	);
	assert.strictEqual(
		ewmPackstationRules.moveItem(readyToCloseState),
		"enabled",
		"moveItem is enabled on an open Shipping HU",
	);
	assert.deepEqual(
		ewmPackstationRules.closeHu({ ...readyToCloseState, activeShipHuClosed: true }),
		{ disabled: "ewmPackstation.reason.shipHuClosed" },
		"closed Shipping HU cannot be closed again",
	);
	assert.strictEqual(
		ewmPackstationRules.pickQty(readyToCloseState),
		"enabled",
		"pickQty is enabled when Source HU, open task, and open Shipping HU are ready",
	);
	assert.deepEqual(
		ewmPackstationRules.pickQty({ ...readyToCloseState, activeShipHuClosed: true }),
		{ disabled: "ewmPackstation.reason.shipHuClosed" },
		"pickQty is blocked on a closed Shipping HU",
	);
});

QUnit.test("packstationErrorKey maps HTTP status codes", (assert) => {
	assert.strictEqual(packstationErrorKey({ statusCode: "404" }), "ewmPackstation.error.notFound");
	assert.strictEqual(packstationErrorKey({ statusCode: 412 }), "ewmPackstation.error.conflict");
	assert.strictEqual(packstationErrorKey({ statusCode: 400 }), "ewmPackstation.error.rejected");
	assert.strictEqual(packstationErrorKey(new Error("boom")), "ewmPackstation.error.failed");
});
