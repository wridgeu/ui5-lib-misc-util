// fe-mockserver handler for V2 WarehouseTaskSet.
//
// Scenario: PATCH on a task whose parent WarehouseOrder is in status LOCK
// with WarehouseTaskStatus='CONF' must reject with an SAP-flavoured
// multi-item errordetails envelope.

import taskSeed from "./WarehouseTaskSet.json";
import orderSeed from "./WarehouseOrderSet.json";

type KeyValues = Record<string, unknown>;
type Entry = Record<string, unknown>;

interface MockDataHandler {
	throwError(
		message: string,
		statusCode: number,
		messageData: object,
		isSAPMessage: boolean,
	): never;
}

/**
 * The parent order lookup is synchronous by design: fe-mockserver reloads the
 * handler module on every request when watch mode fires, and require-cache of
 * a JSON sibling is cheap enough to keep this a straight function. We do NOT
 * read the in-memory order entity set because this handler and the order
 * handler live in the same process but different MockDataEntitySet instances
 * and the cross-entity access helper (`base.getEntityInterface`) is async.
 */
function parentOrderIsLocked(orderId: unknown): boolean {
	const orders = orderSeed as Entry[];
	const parent = orders.find((o) => o.Warehouse === "1710" && o.WarehouseOrder === orderId);
	return parent?.WarehouseOrderStatus === "LOCK";
}

export = {
	getInitialDataSet(): unknown[] {
		return taskSeed as unknown[];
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
	async onBeforeUpdateEntry(
		this: MockDataHandler,
		keyValues: KeyValues,
		updatedData: Entry | undefined,
		_odataRequest: unknown,
	): Promise<void> {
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
