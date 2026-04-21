// fe-mockserver handler for V2 WarehouseOrderSet.
//
// Auto-discovered by @sap-ux/fe-mockserver-core because the filename matches
// the entity set name in the metadata. Exported object is typed as
// MockDataContributor<T>; fe-mockserver wraps it in FunctionBasedMockData and
// injects `throwError` and `base` at construction time.

import seed from "./WarehouseOrderSet.json";

type KeyValues = Record<string, unknown>;

interface ODataRequest {
	addResponseHeader(name: string, value: string): void;
}

interface MockDataHandler {
	base: {
		fetchEntries(keyValues: KeyValues, odataRequest: ODataRequest): Promise<unknown[]>;
	};
	throwError(
		message: string,
		statusCode: number,
		messageData: object,
		isSAPMessage: boolean,
	): never;
}

type Entry = Record<string, unknown>;

export = {
	/**
	 * fe-mockserver calls this once per tenant to seed the in-memory dataset.
	 * We reuse the sibling JSON so the handler only overrides behaviour.
	 */
	getInitialDataSet(): unknown[] {
		return seed as unknown[];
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
	fetchEntries(this: MockDataHandler, keyValues: KeyValues, odataRequest: ODataRequest) {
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
	 *
	 * Custom parser scenario: for key 1000007 we stamp a non-standard
	 * `x-demo-messages` response header via `odataRequest.addResponseHeader`.
	 * UI5's stock ODataMessageParser ignores this header; a subclass
	 * installed via `model.setMessageParser(...)` lifts it into the
	 * MessageModel. Header value is JSON so we can ship structured entries
	 * (severity/code/text) without inventing yet another wire format.
	 */
	async onAfterRead(data: Entry | Entry[], odataRequest: ODataRequest): Promise<Entry | Entry[]> {
		const stamp = (entry: Entry) => {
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
			if (
				entry &&
				typeof entry === "object" &&
				entry.Warehouse === "1710" &&
				entry.WarehouseOrder === "1000007"
			) {
				odataRequest.addResponseHeader(
					"x-demo-messages",
					JSON.stringify([
						{
							severity: "warning",
							code: "DEMO/PARSER/001",
							text: "Order 1000007 carries a non-standard advisory",
						},
						{
							severity: "info",
							code: "DEMO/PARSER/002",
							text: "Custom parser lifted this from x-demo-messages",
						},
					]),
				);
			}
			return entry;
		};
		if (Array.isArray(data)) {
			return data.map(stamp);
		}
		return stamp(data);
	},
};
