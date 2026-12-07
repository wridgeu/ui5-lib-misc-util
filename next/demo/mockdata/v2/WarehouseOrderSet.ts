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
		hasEntry(keyValues: KeyValues, odataRequest: ODataRequest): boolean;
		removeEntry(keyValues: KeyValues, odataRequest: ODataRequest): Promise<void>;
	};
	throwError(
		message: string,
		statusCode: number,
		messageData: object,
		isSAPMessage: boolean,
	): never;
}

type Entry = Record<string, unknown>;

/** The order key fields of an entry or key map. */
function orderKey(values: KeyValues): KeyValues {
	return { Warehouse: values.Warehouse, WarehouseOrder: values.WarehouseOrder };
}

/** An SAP error envelope, the shape the other failures here return. */
function envelope(code: string, value: string): object {
	return { error: { code, message: { lang: "en", value }, innererror: {} } };
}

/**
 * Content-derived ETag over the fields a write can change, so any change by
 * another user (MERGE, lock toggle) invalidates it. Duplicated in
 * EntityContainer.ts, which checks it on CompleteWarehouseOrder.
 */
function etagOf(order: Entry): string {
	return `W/"${[order.WarehouseOrderStatus, order.ExecutingResource ?? "", order.TotalWeight].join("-")}"`;
}

export = {
	/**
	 * fe-mockserver calls this once per tenant to seed the in-memory dataset.
	 * We reuse the sibling JSON so the handler only overrides behaviour.
	 */
	getInitialDataSet(): unknown[] {
		return seed as unknown[];
	},

	/**
	 * Custom GET-by-key routing.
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

	/** The stock mock accepts a duplicate key; a real service answers 409 Conflict. */
	async onBeforeAddEntry(
		this: MockDataHandler,
		_keyValues: KeyValues,
		data: Entry,
		odataRequest: ODataRequest,
	) {
		if (this.base.hasEntry(orderKey(data), odataRequest)) {
			const text = `Warehouse order ${String(data.WarehouseOrder)} already exists`;
			this.throwError(text, 409, envelope("EWM/409/001", text), false);
		}
	},

	/** The stock mock accepts removing a missing key; a real service answers 404 Not Found. */
	async removeEntry(this: MockDataHandler, keyValues: KeyValues, odataRequest: ODataRequest) {
		if (!this.base.hasEntry(orderKey(keyValues), odataRequest)) {
			const text = `Warehouse order ${String(keyValues.WarehouseOrder)} not found`;
			this.throwError(text, 404, envelope("EWM/404/001", text), false);
		}
		return this.base.removeEntry(keyValues, odataRequest);
	},

	/**
	 * ETag stamping: attaches a content-derived ETag onto `__metadata.etag`
	 * for optimistic-concurrency checks (e.g. `CompleteWarehouseOrder`).
	 *
	 * Layer C synthesis: augment the happy response for key 1000042 with a
	 * `_customError` sibling so the client-side attachToModel demo can
	 * reason about data-shape errors that never reach HTTP status codes.
	 *
	 * Custom header scenario: only the GET-by-key response for 1000007 gets
	 * a non-standard `x-demo-messages` response header via
	 * `odataRequest.addResponseHeader`. The stock ODataMessageParser ignores
	 * it; the v2 model's `bindableResponseHeaders` exposes it so the
	 * controller can push its entries into Messaging. Header value is JSON so
	 * we can ship structured entries (severity/code/text).
	 */
	async onAfterRead(
		this: MockDataHandler,
		data: Entry | Entry[],
		odataRequest: ODataRequest,
	): Promise<Entry | Entry[]> {
		const stamp = async (entry: Entry) => {
			// fe-mockserver enriches V2 `__metadata` after `$select` and before this hook;
			// look up the unprojected store entry so `$select` cannot alter the ETag.
			if (entry?.__metadata) {
				const full =
					entry.Warehouse !== undefined && entry.WarehouseOrder !== undefined
						? ((
								await this.base.fetchEntries(
									{
										Warehouse: entry.Warehouse,
										WarehouseOrder: entry.WarehouseOrder,
									},
									odataRequest,
								)
							)?.[0] as Entry | undefined)
						: undefined;
				(entry.__metadata as Entry).etag = etagOf(full ?? entry);
			}
			if (entry?.Warehouse === "1710" && entry.WarehouseOrder === "1000042") {
				entry._customError = {
					severity: "error",
					code: "DEMO/LAYERC/001",
					text: "Order 1000042 is flagged by the custom rule",
				};
			}
			return entry;
		};
		if (Array.isArray(data)) {
			return Promise.all(data.map(stamp));
		}
		if (data?.Warehouse === "1710" && data.WarehouseOrder === "1000007") {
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
						text: "The controller lifted this from x-demo-messages",
					},
				]),
			);
		}
		return stamp(data);
	},
};
