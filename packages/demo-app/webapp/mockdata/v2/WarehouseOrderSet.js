"use strict";

// fe-mockserver handler for V2 WarehouseOrderSet.
//
// Auto-discovered by @sap-ux/fe-mockserver-core because the filename matches
// the entity set name in the metadata. Exported object is typed as
// MockDataContributor<T>; fe-mockserver wraps it in FunctionBasedMockData and
// injects `throwError` and `base` at construction time.
//
// Written in CommonJS .js because ts-node is not part of the dev-server
// dependency graph, so the built-in TypeScript support in fe-mockserver's
// FileSystemLoader is inactive.

const path = require("path");

const SEED_PATH = path.join(__dirname, "WarehouseOrderSet.json");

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
	/**
	 * fe-mockserver calls this once per tenant to seed the in-memory dataset.
	 * We reuse the sibling JSON so the handler only overrides behaviour.
	 */
	getInitialDataSet() {
		return loadSeed();
	},

	/**
	 * Custom GET-by-key routing for the three error scenarios.
	 *
	 * - 1000999 -> 404 with SAP error envelope (isSAPMessage=false so the
	 *   body is the JSON envelope, not a sap-messages header).
	 * - 1000042 -> fall through to the default read so the base data is
	 *   returned; onAfterRead attaches the Layer C `_customError` sibling.
	 * - Anything else -> fall through to the default fetchEntries.
	 */
	fetchEntries(keyValues, odataRequest) {
		if (keyValues.Warehouse === "1710" && keyValues.WarehouseOrder === "1000999") {
			this.throwError(
				"Warehouse order 1000999 not found",
				404,
				{
					error: {
						code: "EWM/404/001",
						message: {
							lang: "en",
							value: "Warehouse order 1000999 not found",
						},
						innererror: {},
					},
				},
				false,
			);
		}
		return this.base.fetchEntries(keyValues, odataRequest);
	},

	/**
	 * Layer C synthesis: augment the happy response for key 1000042 with a
	 * `_customError` sibling so the client-side attachToModel demo can
	 * reason about data-shape errors that never reach HTTP status codes.
	 */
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
