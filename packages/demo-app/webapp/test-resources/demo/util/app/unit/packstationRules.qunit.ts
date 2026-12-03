import {
	errorKey,
	initialPackstationState,
	orderPath,
	packstationRules,
	parseOrder,
	type Order,
	type PackstationState,
} from "demo/util/app/model/packstation";

const order: Order = {
	warehouse: "1710",
	orderId: "1000001",
	status: "OPEN",
	statusName: "Open",
	resource: "RES01",
	weight: "10.5",
	unit: "KG",
	etag: 'W/"OPEN-RES01-10.5"',
};

QUnit.module("packstation: order parsing");

QUnit.test("parseOrder maps a V2 entity and keeps its ETag", (assert) => {
	const parsed = parseOrder({
		__metadata: { etag: order.etag },
		Warehouse: "1710",
		WarehouseOrder: "1000001",
		WarehouseOrderStatus: "OPEN",
		WarehouseOrderStatusName: "Open",
		ExecutingResource: "RES01",
		TotalWeight: 10.5,
		WeightUnit: "KG",
	});
	assert.deepEqual(parsed, order);
	assert.strictEqual(
		parseOrder({ __metadata: { etag: "e" }, WarehouseOrder: "1", ExecutingResource: null })
			.resource,
		"",
		"a null resource reads as empty",
	);
});

QUnit.test("parseOrder throws without an ETag or an order number", (assert) => {
	assert.throws(() => parseOrder({ WarehouseOrder: "1000001" }), /ETag/, "no __metadata.etag");
	assert.throws(() => parseOrder({ __metadata: { etag: "e" } }), /ETag/, "no order number");
	assert.throws(() => parseOrder(undefined), /ETag/, "no data");
});

QUnit.test("orderPath builds the V2 key", (assert) => {
	assert.strictEqual(
		orderPath("1000001"),
		"/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')",
	);
});

QUnit.module("packstation: rules and errors");

QUnit.test("complete guards, in the order the worker has to fix them", (assert) => {
	const loaded: PackstationState = { order, stale: false };
	const rows: [PackstationState, unknown, string][] = [
		[loaded, "enabled", "open order completes"],
		[initialPackstationState, { disabled: "packstation.reason.scanFirst" }, "nothing scanned"],
		[{ ...loaded, stale: true }, { disabled: "packstation.reason.reloadFirst" }, "after a 412"],
		[
			{ order: { ...order, status: "LOCK" }, stale: false },
			{ disabled: "packstation.reason.locked" },
			"locked order",
		],
		[
			{ order: { ...order, status: "LOCK" }, stale: true },
			{ disabled: "packstation.reason.reloadFirst" },
			"stale takes precedence over locked so worker reloads first",
		],
		[
			{ order: { ...order, status: "CONF" }, stale: false },
			{ disabled: "packstation.reason.completed" },
			"already completed",
		],
	];
	for (const [state, expected, label] of rows) {
		assert.deepEqual(packstationRules.complete(state), expected, label);
	}
	assert.deepEqual(
		packstationRules.reload(initialPackstationState),
		{ disabled: "packstation.reason.scanFirst" },
		"reload needs an order",
	);
	assert.strictEqual(
		packstationRules.reload({ order, stale: true }),
		"enabled",
		"reload after 412",
	);
	assert.strictEqual(packstationRules.lookup(initialPackstationState), "enabled", "scan always");
});

QUnit.test("errorKey picks the words by status, string or number", (assert) => {
	assert.strictEqual(errorKey({ statusCode: "404" }), "packstation.error.notFound", "batch 404");
	assert.strictEqual(errorKey({ statusCode: 412 }), "packstation.error.conflict", "412");
	assert.strictEqual(errorKey({ statusCode: "400" }), "packstation.error.rejected", "400");
	assert.strictEqual(errorKey(new Error("parse")), "packstation.error.failed", "no status");
	assert.strictEqual(errorKey(null), "packstation.error.failed", "null");
});
