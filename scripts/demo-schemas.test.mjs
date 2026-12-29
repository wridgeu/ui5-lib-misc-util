import assert from "node:assert/strict";
import { test } from "node:test";
import ordersV2 from "../packages/demo-app/webapp/mockdata/v2/WarehouseOrderSet.json" with { type: "json" };
import ordersV4 from "../packages/demo-app/webapp/mockdata/v4/WarehouseOrder.json" with { type: "json" };
import tasks from "../packages/demo-app/webapp/mockdata/v4/WarehouseTask.json" with { type: "json" };
import {
	Hello,
	LockedWarehouseOrder,
	V4Task,
	WarehouseOrder,
} from "../packages/demo-app/webapp/model/inboundSchemas.ts";

test("OData schemas preserve unselected fields on the actual V2 and V4 entities", async () => {
	for (const order of [...ordersV2, ...ordersV4]) {
		assert.deepEqual(await WarehouseOrder["~standard"].validate(order), { value: order });
	}
	for (const task of tasks) {
		assert.deepEqual(await V4Task["~standard"].validate(task), { value: task });
	}
});

test("the strict order read reports the failing field and expected status", async () => {
	const locked = ordersV4.find((order) => order.WarehouseOrderStatus === "LOCK");
	const open = ordersV4.find((order) => order.WarehouseOrderStatus === "OPEN");
	assert.ok(locked && open);
	const schema = LockedWarehouseOrder["~standard"];
	assert.deepEqual(await schema.validate(locked), { value: locked });
	const { issues } = await schema.validate(open);
	assert.ok(issues);
	assert.deepEqual(issues[0].path, ["WarehouseOrderStatus"]);
	assert.match(issues[0].message, /LOCK/);
});

test("HELLO validates synchronously for the WebSocket router and selects only its payload fields", () => {
	const payload = { greeting: "hi", mode: "plain", at: new Date().toISOString() };
	const schema = Hello["~standard"];
	assert.deepEqual(schema.validate({ ...payload, extra: true }), { value: payload });
	const invalid = schema.validate({ ...payload, at: null });
	assert.ok(!(invalid instanceof Promise) && invalid.issues);
	assert.deepEqual(invalid.issues[0].path, ["at"]);
	assert.match(invalid.issues[0].message, /string/);
});
