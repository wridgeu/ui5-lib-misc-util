"use strict";

// fe-mockserver handler for V4 WarehouseTask.

const path = require("path");

const TASK_SEED_PATH = path.join(__dirname, "WarehouseTask.json");
const ORDER_SEED_PATH = path.join(__dirname, "WarehouseOrder.json");

/** @type {unknown[]} */
let taskSeedCache;
function loadTaskSeed() {
	if (!taskSeedCache) {
		// eslint-disable-next-line @typescript-eslint/no-var-requires
		taskSeedCache = require(TASK_SEED_PATH);
	}
	return taskSeedCache;
}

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
						message: `Cannot confirm tasks of locked order ${parentOrderId}`,
						details: [
							{
								code: "EWM/LOCK/002",
								message: "Unlock the order before confirmation",
								"@Common.numericSeverity": 4,
							},
							{
								code: "EWM/LOCK/003",
								message: "Related picks on the same bin are blocked",
								"@Common.numericSeverity": 3,
							},
						],
					},
				},
				false,
			);
		}
	},
};
