// fe-mockserver handler for V4 WarehouseOrder (same scenarios as V2 but with
// V4 envelope shape: no `d` wrapper, top-level `error.message` is a string,
// inner errors live under `details[]`. `@Common.numericSeverity` is per-detail
// only and is emitted by the sibling WarehouseTask handler, not here, since
// WarehouseOrder error scenarios in this file produce single top-level errors.

import seed from "./WarehouseOrder.json";

type KeyValues = Record<string, unknown>;
type Entry = Record<string, unknown>;

type ODataRequest = object;

interface ActionDefinition {
	name: string;
}

interface MockDataHandler {
	base: {
		fetchEntries(keyValues: KeyValues, odataRequest: ODataRequest): Promise<Entry[]>;
	};
	throwError(
		message: string,
		statusCode: number,
		messageData: object,
		isSAPMessage: boolean,
	): never;
}

export = {
	getInitialDataSet(): unknown[] {
		return seed as unknown[];
	},

	fetchEntries(this: MockDataHandler, keyValues: KeyValues, odataRequest: ODataRequest) {
		if (keyValues.Warehouse === "1710" && keyValues.WarehouseOrder === "1000999") {
			this.throwError(
				"Warehouse order 1000999 not found",
				404,
				{
					error: {
						code: "EWM/404/001",
						message: "Warehouse order 1000999 not found",
					},
				},
				false,
			);
		}
		return this.base.fetchEntries(keyValues, odataRequest);
	},

	async onAfterRead(
		data: Entry | Entry[],
		_odataRequest: ODataRequest,
	): Promise<Entry | Entry[]> {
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
	async executeAction(
		this: MockDataHandler,
		actionDefinition: ActionDefinition,
		_actionData: unknown,
		keys: KeyValues | undefined,
		odataRequest: ODataRequest,
	): Promise<Entry> {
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
