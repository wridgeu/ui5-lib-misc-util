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
};
