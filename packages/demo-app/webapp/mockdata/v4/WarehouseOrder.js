"use strict";

// fe-mockserver handler for V4 WarehouseOrder (same scenarios as V2 but with
// V4 envelope shape: no `d` wrapper, `details` list for inner errors,
// `@Common.numericSeverity` instead of `severity`).

const path = require("path");

const SEED_PATH = path.join(__dirname, "WarehouseOrder.json");

/** @type {unknown[]} */
let seedCache;
function loadSeed() {
	if (!seedCache) {
		// eslint-disable-next-line @typescript-eslint/no-var-requires
		seedCache = require(SEED_PATH);
	}
	return seedCache;
}

module.exports = {
	getInitialDataSet() {
		return loadSeed();
	},

	fetchEntries(keyValues, odataRequest) {
		if (keyValues.Warehouse === "1710" && keyValues.WarehouseOrder === "1000999") {
			this.throwError(
				"Warehouse order 1000999 not found",
				404,
				{
					error: {
						code: "EWM/404/001",
						message: "Warehouse order 1000999 not found",
						"@Common.numericSeverity": 4,
					},
				},
				false,
			);
		}
		return this.base.fetchEntries(keyValues, odataRequest);
	},

	async onAfterRead(data, _odataRequest) {
		const stamp = (entry) => {
			if (
				entry &&
				typeof entry === "object" &&
				entry.Warehouse === "1710" &&
				entry.WarehouseOrder === "1000042"
			) {
				entry._customError = {
					severity: "error",
					code: "DEMO/LAYERC/001",
					text: "Order 1000042 is flagged by the custom rule",
				};
			}
			return entry;
		};
		if (Array.isArray(data)) {
			return data.map(stamp);
		}
		return stamp(data);
	},

	/**
	 * V4 bound actions LockWarehouseOrder / UnlockWarehouseOrder.
	 *
	 * fe-mockserver resolves the binding segment and passes the parent entity
	 * key as `keys`. We re-fetch through `base.fetchEntries` so mutations land
	 * on the live store entry (not on the snapshot clone that might sit on
	 * `actionData._it`).
	 */
	async executeAction(actionDefinition, _actionData, keys, odataRequest) {
		const orderId = keys?.WarehouseOrder;
		const matches = await this.base.fetchEntries(keys ?? {}, odataRequest);
		const order = matches?.[0];
		if (!order) {
			this.throwError(
				`Warehouse order ${orderId} not found`,
				404,
				{
					error: {
						code: "EWM/404/001",
						message: `Warehouse order ${orderId} not found`,
						"@Common.numericSeverity": 4,
					},
				},
				false,
			);
		}
		if (actionDefinition.name === "LockWarehouseOrder") {
			order.WarehouseOrderStatus = "LOCK";
			order.WarehouseOrderStatusName = "Locked";
		} else if (actionDefinition.name === "UnlockWarehouseOrder") {
			if (order.WarehouseOrderStatus === "LOCK") {
				order.WarehouseOrderStatus = "OPEN";
				order.WarehouseOrderStatusName = "Open";
			}
		}
		return order;
	},
};
