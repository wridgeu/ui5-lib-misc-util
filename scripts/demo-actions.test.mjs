import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { require as requireTs } from "tsx/cjs/api";
import { parseXmlElements } from "./check-xml-controls.mjs";

/** @type {typeof import("../packages/demo-app/webapp/mockdata/v2-packstation/EntityContainer.ts")} */
const packstation = requireTs(
	"../packages/demo-app/webapp/mockdata/v2-packstation/EntityContainer.ts",
	import.meta.url,
);

test("V2 function parameters preserve apostrophes and unwrap typed GUIDs", () => {
	/** @type {typeof import("../packages/demo-app/webapp/mockdata/v2Request.ts")} */
	const { readParam, matchesETag } = requireTs(
		"../packages/demo-app/webapp/mockdata/v2Request.ts",
		import.meta.url,
	);
	const request = { url: "/PackOnTray?Name='D''Angelo%20%26%20Co'&Id=guid'parent'&N=123" };
	assert.equal(readParam(request, "Name"), "D'Angelo & Co");
	assert.equal(readParam(request, "Id"), "parent");
	assert.equal(readParam(request, "N"), "123");
	assert.equal(readParam(request, "Other"), undefined);
	for (const literal of ["'", "guid'"]) {
		assert.equal(readParam({ url: "/X?A=" + literal }, "A"), literal);
	}
	for (const literal of ["''", "guid''"]) {
		assert.equal(readParam({ url: "/X?A=" + literal }, "A"), "");
	}
	assert.ok(matchesETag('"x", W/"v2"', '"v2"'));
	assert.ok(!matchesETag('"v1"', 'W/"v2"'));
});

/** @typedef {import("../packages/demo-app/webapp/mockdata/contracts.d.ts").Entry} Entry */

/** Run a function import against live rows as fe-mockserver does in a single tenant.
 * @param {typeof packstation} service
 * @param {Record<string, Entry[]>} [sets] Omit to stop at the first entity access.
 */
function actions(service, sets) {
	/** @type {import("../packages/demo-app/webapp/mockdata/contracts.d.ts").ShippingHandler} */
	const handler = {
		base: {
			async getEntityInterface(name) {
				if (!sets) throw dispatched;
				const rows = sets[name];
				assert.ok(rows, name);
				return {
					async fetchEntries(keys) {
						return rows.filter((row) =>
							Object.entries(keys).every(([key, value]) => row[key] === value),
						);
					},
					async addEntry(entry) {
						rows.push(entry);
					},
					async removeEntry() {
						assert.fail("Unexpected removal");
					},
				};
			},
		},
		throwError(message, statusCode, data) {
			throw Object.assign(new Error(message), { statusCode, data });
		},
	};
	/** @param {string} name @param {string} [query] @param {string} [etagReference] */
	return (name, query = "", etagReference) =>
		service.executeAction.call(
			handler,
			{ name },
			{},
			{},
			{ url: "/" + name + "?" + query, etagReference },
		);
}

const dispatched = new Error("Reached an entity set");

const dispatch = actions(packstation);

test("all declared packstation actions reach a handler", async () => {
	const url = new URL(
		"../packages/demo-app/webapp/mockdata/v2-packstation/metadata.xml",
		import.meta.url,
	);
	const { elements, parseErrors } = parseXmlElements(readFileSync(url, "utf8"));
	assert.deepEqual(parseErrors, []);
	const imports = elements.filter((el) => el.localName === "FunctionImport");
	assert.ok(imports.length);
	await Promise.all(
		imports.map(async ({ attributes }) => {
			const name = attributes.find((a) => a.name === "Name")?.value;
			assert.ok(name);
			await assert.rejects(
				dispatch(name),
				(error) =>
					error === dispatched ||
					(error instanceof Error && "statusCode" in error && error.statusCode === 400),
				name,
			);
		}),
	);
});

test("unknown action names never invoke an inherited method", async () => {
	await assert.rejects(dispatch("Unknown"), { statusCode: 501 });
	await assert.rejects(dispatch("toString"), { statusCode: 501 });
});

test("only configured packaging materials can create a shipping unit", async () => {
	await assert.rejects(dispatch("CreateShippingHU", "PackagingMaterial='constructor'"), {
		statusCode: 400,
	});
});

/** @type {typeof import("../packages/demo-app/webapp/mockdata/v2/EntityContainer.ts")} */
const orders = requireTs(
	"../packages/demo-app/webapp/mockdata/v2/EntityContainer.ts",
	import.meta.url,
);

test("confirmation is terminal for warehouse orders and tasks", async () => {
	const order = { Warehouse: "1710", WarehouseOrder: "O1", WarehouseOrderStatus: "OPEN" };
	const task = {
		Warehouse: "1710",
		WarehouseOrder: "O1",
		WarehouseTask: "T1",
		WarehouseTaskStatus: "OPEN",
	};
	const call = actions(orders, { WarehouseOrderSet: [order], WarehouseTaskSet: [task] });
	const orderKey = "Warehouse='1710'&WarehouseOrder='O1'";
	const taskKey = "Warehouse='1710'&WarehouseTask='T1'";
	await call("LockWarehouseOrder", orderKey);
	await assert.rejects(call("ConfirmWarehouseTaskProduct", taskKey), { statusCode: 400 });
	await call("UnlockWarehouseOrder", orderKey);
	await call("ConfirmWarehouseTaskProduct", taskKey);
	await assert.rejects(call("ConfirmWarehouseTaskProduct", taskKey), { statusCode: 400 });
	await assert.rejects(call("CompleteWarehouseOrder", orderKey), { statusCode: 428 });
	await assert.rejects(call("CompleteWarehouseOrder", orderKey, '"stale"'), {
		statusCode: 412,
		data: {
			error: {
				code: "EWM/412/001",
				details: [],
				innererror: {},
				message: { lang: "en", value: "Warehouse order O1 was changed by another user" },
			},
		},
	});
	assert.equal(order.WarehouseOrderStatus, "OPEN");
	await call("CompleteWarehouseOrder", orderKey, "*");
	await assert.rejects(call("CompleteWarehouseOrder", orderKey, "*"), { statusCode: 400 });
	await assert.rejects(call("LockWarehouseOrder", orderKey), { statusCode: 400 });
	assert.equal(order.WarehouseOrderStatus, "CONF");
	assert.equal(task.WarehouseTaskStatus, "CONF");
});

/** @type {typeof import("../packages/demo-app/webapp/mockdata/v2-hu/EntityContainer.ts")} */
const handlingUnits = requireTs(
	"../packages/demo-app/webapp/mockdata/v2-hu/EntityContainer.ts",
	import.meta.url,
);

test("PackOnTray rejects invalid Int16 coordinates without moving the box", async () => {
	const initial = {
		HandlingUnitUUID: "hu-1",
		EWMHghstLvlHandlingUnitUUID: "tray-0",
		StartPositionX: 1,
		StartPositionY: 2,
	};
	const box = { ...initial };
	const call = actions(handlingUnits, {
		BoxSet: [box],
		TraySet: [{ HandlingUnitUUID: "tray-1" }],
	});
	/** @param {string} position */
	const pack = (position) =>
		call("PackOnTray", "HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&" + position);
	const invalid = ["abc", "", "Infinity", "1.5", "40000"].map(
		(x) => `StartPositionX=${x}&StartPositionY=1`,
	);
	invalid.push("StartPositionX=1");
	await Promise.all(
		invalid.map((position) => assert.rejects(pack(position), { statusCode: 400 })),
	);
	assert.deepEqual(box, initial);
	const moved = await pack("StartPositionX=3&StartPositionY=4");
	assert.deepEqual(moved, {
		...box,
		StartPositionX: 3,
		StartPositionY: 4,
		EWMHghstLvlHandlingUnitUUID: "tray-1",
	});
});

test("PackOnTray requires an existing parent and rejects cycles before moving a box", async () => {
	const box = { HandlingUnitUUID: "child", EWMHghstLvlHandlingUnitUUID: "tray" };
	const parent = { HandlingUnitUUID: "parent", EWMHghstLvlHandlingUnitUUID: "tray" };
	const call = actions(handlingUnits, {
		BoxSet: [box, parent],
		TraySet: [{ HandlingUnitUUID: "tray" }],
	});
	/** @param {string} hu @param {string} target */
	const pack = (hu, target) =>
		call(
			"PackOnTray",
			`HandlingUnitUUID=guid'${hu}'&TrayUUID=guid'${target}'&StartPositionX=1&StartPositionY=1`,
		);
	await pack("child", "parent");
	await assert.rejects(pack("parent", "child"), { statusCode: 400 });
	await assert.rejects(pack("child", "missing"), { statusCode: 404 });
	assert.equal(box.EWMHghstLvlHandlingUnitUUID, "parent");
	await pack("child", "tray");
	assert.equal(box.EWMHghstLvlHandlingUnitUUID, "tray");
});

test("shipping and staging identifiers stay unique across gaps and matching versions", async () => {
	const existing = { Warehouse: "1710", ShippingHU: "HU-SHP-1710-002", Version: 1 };
	/** @type {Entry[]} */
	const units = [existing];
	const call = actions(packstation, {
		ShippingHandlingUnitSet: units,
		SourceHandlingUnitSet: [],
	});
	const created = await call("CreateShippingHU", "Warehouse='1710'");
	assert.ok(created);
	assert.notEqual(existing.ShippingHU, created.ShippingHU);
	for (const unit of units) Object.assign(unit, { NetWeight: "1.000", Weighed: true });
	const closed = await Promise.all(
		units.map((unit) =>
			call("CloseShippingHU", `Warehouse='1710'&ShippingHU='${unit.ShippingHU}'`, "*"),
		),
	);
	const stagingTasks = closed.map((unit) => unit?.StagingTask);
	assert.ok(stagingTasks.every((id) => typeof id === "string" && id.length > 0));
	assert.equal(new Set(stagingTasks).size, 2);
});

function packFixture() {
	const unit = {
		Warehouse: "1710",
		ShippingHU: "HU1",
		NetWeight: "0.000",
		GrossWeight: "0.450",
		MaxWeight: "15.000",
	};
	const task = {
		Warehouse: "1710",
		WarehouseTask: "T1",
		HandlingUnitExternalID: "H1",
		SourceLogPos: 1,
		UnitWeight: "1.000",
		TargetQuantity: "0.300",
		PackedQuantity: "0.100",
		Status: "PART",
	};
	const stock = {
		Warehouse: "1710",
		HandlingUnitExternalID: "H1",
		LogPos: 1,
		AvailableQuantity: "0.200",
	};
	const call = actions(packstation, {
		ShippingHandlingUnitSet: [unit],
		ShippingHUItemSet: [],
		PickPackTaskSet: [task],
		SourceCompartmentSet: [stock],
	});
	return {
		task,
		stock,
		unit,
		/** @param {string} quantity */
		pick: (quantity) =>
			call(
				"ConfirmPickPackTask",
				`ShippingHU='HU1'&WarehouseTask='T1'&Quantity=${quantity}m`,
			),
	};
}

test("the last decimal quantity can be picked exactly", async () => {
	const { task, stock, pick } = packFixture();
	await pick("0.200");
	assert.equal(task.PackedQuantity, "0.300");
	assert.equal(task.Status, "CONF");
	assert.equal(stock.AvailableQuantity, "0.000");
});

test("the quantity and maximum weight respect the service decimal scale", async () => {
	const { unit, task, pick } = packFixture();
	unit.GrossWeight = "0.100";
	unit.MaxWeight = "0.300";
	await assert.rejects(pick("0.0001"), { statusCode: 400 });
	await pick("0.200");
	assert.equal(unit.GrossWeight, "0.300");
	assert.equal(task.Status, "CONF");
});

test("a missing source compartment leaves the task open", async () => {
	const { task, pick } = packFixture();
	task.SourceLogPos = 17;
	await assert.rejects(pick("0.100"), { statusCode: 404 });
	assert.equal(task.PackedQuantity, "0.100");
});

test("insufficient stock cannot change the item, task or shipping unit", async () => {
	const { task, stock, unit, pick } = packFixture();
	stock.AvailableQuantity = "0.100";
	await assert.rejects(pick("0.150"), { statusCode: 400 });
	assert.equal(stock.AvailableQuantity, "0.100");
	assert.equal(task.PackedQuantity, "0.100");
	assert.equal(unit.NetWeight, "0.000");
});
