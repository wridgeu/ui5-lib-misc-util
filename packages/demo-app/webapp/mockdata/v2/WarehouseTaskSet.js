"use strict";

// fe-mockserver handler for V2 WarehouseTaskSet.
//
// Scenario: PATCH on a task whose parent WarehouseOrder is in status LOCK
// with WarehouseTaskStatus='CONF' must reject with an SAP-flavoured
// multi-item errordetails envelope.

const path = require("path");

const TASK_SEED_PATH = path.join(__dirname, "WarehouseTaskSet.json");
const ORDER_SEED_PATH = path.join(__dirname, "WarehouseOrderSet.json");

/** @type {unknown[]} */
let taskSeedCache;
function loadTaskSeed() {
	if (!taskSeedCache) {
		// eslint-disable-next-line @typescript-eslint/no-var-requires
		taskSeedCache = require(TASK_SEED_PATH);
	}
	return taskSeedCache;
}

/**
 * The parent order lookup is synchronous by design: fe-mockserver reloads the
 * handler module on every request when watch mode fires, and require-cache of
 * a JSON sibling is cheap enough to keep this a straight function. We do NOT
 * read the in-memory order entity set because this handler and the order
 * handler live in the same process but different MockDataEntitySet instances
 * and the cross-entity access helper (`base.getEntityInterface`) is async.
 */
function parentOrderIsLocked(orderId) {
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	const orders = require(ORDER_SEED_PATH);
	const parent = orders.find((o) => o.Warehouse === "1710" && o.WarehouseOrder === orderId);
	return parent?.WarehouseOrderStatus === "LOCK";
}

module.exports = {
	getInitialDataSet() {
		return loadTaskSeed();
	},

	/**
	 * Reject confirmations against tasks belonging to locked orders.
	 *
	 * fe-mockserver calls `onBeforeUpdateEntry` with the *merged* final state
	 * (base data overlaid with the PATCH body). We re-resolve the parent
	 * order from the seed so the rule still fires when the patch doesn't
	 * carry the WarehouseOrder field (typical PATCH/MERGE against a bound
	 * key).
	 */
	async onBeforeUpdateEntry(keyValues, updatedData, _odataRequest) {
		const parentOrderId = updatedData?.WarehouseOrder;
		const desiredStatus = updatedData?.WarehouseTaskStatus;
		if (desiredStatus === "CONF" && parentOrderId && parentOrderIsLocked(parentOrderId)) {
			this.throwError(
				`Cannot confirm tasks of locked order ${parentOrderId}`,
				400,
				{
					error: {
						code: "EWM/LOCK/001",
						message: {
							lang: "en",
							value: `Cannot confirm tasks of locked order ${parentOrderId}`,
						},
						innererror: {
							errordetails: [
								{
									code: "EWM/LOCK/002",
									message: "Unlock the order before confirmation",
									severity: "error",
								},
								{
									code: "EWM/LOCK/003",
									message: "Related picks on the same bin are blocked",
									severity: "warning",
								},
							],
						},
					},
				},
				false,
			);
		}
	},
};
