import {
	applyPackingAction,
	initialPackingState,
	packingRules,
	type PackingState,
} from "demo/util/app/model/packingActions";

/** Open HU with one item packed: the state most rules branch from. */
const packing: PackingState = {
	...initialPackingState,
	step: "packing",
	itemsOpen: 3,
	itemsPacked: 1,
};

QUnit.module("packingActions: rules as decision tables");

QUnit.test("the state machine decides which step accepts an action", (assert) => {
	assert.strictEqual(
		packingRules.openHu(initialPackingState),
		"enabled",
		"no HU: open is allowed",
	);
	assert.deepEqual(
		packingRules.packItem(initialPackingState),
		{ disabled: "actions.reason.openHuFirst" },
		"no HU: pack explains",
	);
	assert.deepEqual(
		packingRules.openHu(packing),
		{ disabled: "actions.reason.huAlreadyOpen" },
		"open HU: open again explains",
	);
	assert.deepEqual(
		packingRules.printLabel(packing),
		{ disabled: "actions.reason.closeHuFirst" },
		"open HU: print waits for close",
	);
	assert.strictEqual(
		packingRules.printLabel({ ...packing, step: "closed" }),
		"enabled",
		"closed HU: print allowed",
	);
});

QUnit.test("closeHu guards, in the order the worker has to fix them", (assert) => {
	const rows: [Partial<PackingState>, unknown, string][] = [
		[{}, "enabled", "box with an item closes"],
		[{ itemsPacked: 0 }, { disabled: "actions.reason.huEmpty" }, "empty HU"],
		[
			{ packagingType: "CRATE" },
			{ disabled: "actions.reason.weighCrateFirst" },
			"crate not weighed",
		],
		[{ packagingType: "CRATE", weighed: true }, "enabled", "crate weighed"],
		[
			{ deliveryType: "EXPRESS" },
			{ disabled: "actions.reason.expressPackAll" },
			"express with items open",
		],
		[
			{ deliveryType: "EXPRESS", itemsOpen: 1 },
			{ disabled: "actions.reason.expressPackAll" },
			"express, last item open",
		],
		[{ deliveryType: "EXPRESS", itemsOpen: 0 }, "enabled", "express fully packed"],
		[
			{ step: "noHu", itemsPacked: 0 },
			{ disabled: "actions.reason.openHuFirst" },
			"step reason comes first",
		],
		[
			{ itemsPacked: 0, packagingType: "CRATE" },
			{ disabled: "actions.reason.huEmpty" },
			"crate just opened",
		],
		[
			{ itemsPacked: 0, deliveryType: "EXPRESS" },
			{ disabled: "actions.reason.huEmpty" },
			"express just opened",
		],
		[
			{ packagingType: "CRATE", deliveryType: "EXPRESS" },
			{ disabled: "actions.reason.expressPackAll" },
			"express crate: pack everything before weighing",
		],
	];
	for (const [patch, expected, label] of rows) {
		assert.deepEqual(packingRules.closeHu({ ...packing, ...patch }), expected, label);
	}
});

QUnit.test(
	"weighing is allowed only for crates; printing exists only on printer stations",
	(assert) => {
		assert.deepEqual(
			packingRules.weighHu(initialPackingState),
			{ disabled: "actions.reason.openHuFirst" },
			"no HU: weigh explains the step first",
		);
		assert.deepEqual(
			packingRules.weighHu(packing),
			{ disabled: "actions.reason.noWeighingForBox" },
			"box: blocked with reason",
		);
		assert.strictEqual(
			packingRules.weighHu({ ...packing, packagingType: "CRATE" }),
			"enabled",
			"crate: allowed",
		);
		assert.strictEqual(
			packingRules.printLabel({ ...packing, step: "closed", stationHasPrinter: false }),
			"hidden",
			"no printer: hidden, even when the step would allow it",
		);
	},
);

QUnit.test("nothing left to pack blocks pack and open", (assert) => {
	const done = { ...packing, itemsOpen: 0 };
	assert.strictEqual(
		packingRules.packItem({ ...packing, itemsOpen: 1 }),
		"enabled",
		"the last open item packs",
	);
	assert.deepEqual(
		packingRules.packItem(done),
		{ disabled: "actions.reason.deliveryPacked" },
		"pack blocked",
	);
	assert.deepEqual(
		packingRules.openHu({ ...done, step: "closed" }),
		{ disabled: "actions.reason.deliveryPacked" },
		"open blocked",
	);
	assert.deepEqual(
		packingRules.packItem({ ...done, step: "closed" }),
		{ disabled: "actions.reason.deliveryPacked" },
		"closed and fully packed: pack names the packed delivery, not the HU",
	);
	assert.deepEqual(
		packingRules.openHu(done),
		{ disabled: "actions.reason.huAlreadyOpen" },
		"open HU and fully packed: close comes first",
	);
});

QUnit.test("a complete delivery points weigh and close at the packed delivery", (assert) => {
	// Regression: after the last HU closed, Weigh HU and Close HU said "Open an HU first."
	// while Open HU was blocked, a dead end.
	const complete: PackingState = { ...packing, step: "closed", itemsOpen: 0 };
	const crate: PackingState = { ...packing, packagingType: "CRATE", itemsOpen: 0 };
	for (const action of ["weighHu", "closeHu"] as const) {
		assert.deepEqual(
			packingRules[action]({ ...complete, packagingType: "CRATE" }),
			{ disabled: "actions.reason.deliveryPacked" },
			`${action}: closed and fully packed`,
		);
	}
	assert.strictEqual(packingRules.weighHu(crate), "enabled", "the last open crate still weighs");
	assert.strictEqual(
		packingRules.closeHu({ ...crate, weighed: true }),
		"enabled",
		"the last open crate still closes",
	);
});

QUnit.module("packingActions: state updates");

QUnit.test("updates advance the step and keep the counts consistent", (assert) => {
	assert.deepEqual(
		applyPackingAction("openHu", initialPackingState),
		{ step: "packing", itemsPacked: 0, weighed: false },
		"open starts an empty HU",
	);
	assert.deepEqual(
		applyPackingAction("openHu", { ...packing, step: "closed", itemsPacked: 2, weighed: true }),
		{ step: "packing", itemsPacked: 0, weighed: false },
		"next HU after a close",
	);
	assert.deepEqual(
		applyPackingAction("packItem", { ...packing, weighed: true }),
		{ itemsOpen: 2, itemsPacked: 2, weighed: false },
		"packing moves one item and invalidates the weight",
	);
	assert.deepEqual(
		applyPackingAction("weighHu", { ...packing, packagingType: "CRATE" }),
		{ weighed: true },
		"weighing marks the crate weighed",
	);
	assert.deepEqual(
		applyPackingAction("closeHu", packing),
		{ step: "closed" },
		"close ends the HU",
	);
	assert.throws(
		() => applyPackingAction("closeHu", initialPackingState),
		/does not accept/,
		"the state machine guards the update",
	);
});

QUnit.test("a closed HU accepts only open and print", (assert) => {
	const closed: PackingState = { ...packing, step: "closed" };
	assert.deepEqual(
		packingRules.closeHu(closed),
		{ disabled: "actions.reason.openHuFirst" },
		"closed HU: close again explains",
	);
	assert.deepEqual(
		packingRules.packItem(closed),
		{ disabled: "actions.reason.openHuFirst" },
		"closed HU, items left: pack explains",
	);
	assert.deepEqual(
		packingRules.printLabel(initialPackingState),
		{ disabled: "actions.reason.closeHuFirst" },
		"no HU: print waits for close",
	);
	assert.deepEqual(applyPackingAction("printLabel", closed), {}, "printing changes no state");
});
