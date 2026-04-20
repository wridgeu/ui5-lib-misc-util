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

/**
 * V4 envelope for parent-order-locked rejection. Shared between the batch
 * PATCH rule and the bound ConfirmWarehouseTaskProduct action.
 */
function buildLockedOrderEnvelope(parentOrderId) {
	return {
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
	};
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
				buildLockedOrderEnvelope(parentOrderId),
				false,
			);
		}
	},

	/**
	 * V4 bound action ConfirmWarehouseTaskProduct.
	 *
	 * `keys` carries the bound task key; non-`_it` parameters (ActualQuantity,
	 * UnitOfMeasure) arrive on `actionData`. We mutate through the live store
	 * entry returned by `base.fetchEntries`. The parent-LOCK check consults
	 * the live WarehouseOrder store (not the seed JSON) so Lock actions
	 * executed earlier in the session are observed.
	 */
	async executeAction(_actionDefinition, _actionData, keys, odataRequest) {
		const taskId = keys?.WarehouseTask;
		const matches = await this.base.fetchEntries(keys ?? {}, odataRequest);
		const task = matches?.[0];
		if (!task) {
			this.throwError(
				`Warehouse task ${taskId} not found`,
				404,
				{
					error: {
						code: "EWM/404/002",
						message: `Warehouse task ${taskId} not found`,
						"@Common.numericSeverity": 4,
					},
				},
				false,
			);
		}
		const parentOrderId = task.WarehouseOrder;
		if (parentOrderId) {
			const orderSet = await this.base.getEntityInterface("WarehouseOrder");
			const parents = await orderSet.fetchEntries(
				{ Warehouse: keys?.Warehouse, WarehouseOrder: parentOrderId },
				odataRequest,
			);
			if (parents?.[0]?.WarehouseOrderStatus === "LOCK") {
				this.throwError(
					`Cannot confirm tasks of locked order ${parentOrderId}`,
					400,
					buildLockedOrderEnvelope(parentOrderId),
					false,
				);
			}
		}
		task.WarehouseTaskStatus = "CONF";
		task.ConfirmationUTCDateTime = new Date().toISOString();
		return task;
	},
};
