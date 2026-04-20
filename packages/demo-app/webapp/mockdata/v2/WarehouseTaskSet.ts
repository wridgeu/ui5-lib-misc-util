// fe-mockserver handler for V2 WarehouseTaskSet.
//
// Scenario: PATCH on a task whose parent WarehouseOrder is in status LOCK
// with WarehouseTaskStatus='CONF' must reject with an SAP-flavoured
// multi-item errordetails envelope.

import taskSeed from "./WarehouseTaskSet.json";

type KeyValues = Record<string, unknown>;
type Entry = Record<string, unknown>;

interface EntityInterface {
	fetchEntries(keyValues: KeyValues, odataRequest: unknown): Promise<Entry[]>;
}

interface MockDataHandler {
	base: {
		getEntityInterface(entitySetName: string): Promise<EntityInterface>;
	};
	throwError(
		message: string,
		statusCode: number,
		messageData: object,
		isSAPMessage: boolean,
	): never;
}

/**
 * V2 envelope for parent-order-locked rejection. Duplicated in
 * EntityContainer.ts's handleConfirmTask to avoid a cross-file import,
 * mirroring how V4 keeps its local helper in WarehouseTask.ts.
 */
function buildLockedOrderEnvelopeV2(parentOrderId: unknown): object {
	return {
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
	};
}

export = {
	getInitialDataSet(): unknown[] {
		return taskSeed as unknown[];
	},

	/**
	 * Reject confirmations against tasks belonging to locked orders.
	 *
	 * fe-mockserver calls `onBeforeUpdateEntry` with the *merged* final state
	 * (base data overlaid with the PATCH body). We resolve the parent order
	 * via the live WarehouseOrderSet store so a prior LockWarehouseOrder
	 * function-import call in the same session is observed (reading the
	 * sibling seed JSON would miss that runtime mutation).
	 */
	async onBeforeUpdateEntry(
		this: MockDataHandler,
		keyValues: KeyValues,
		updatedData: Entry | undefined,
		odataRequest: unknown,
	): Promise<void> {
		const parentOrderId = updatedData?.WarehouseOrder;
		const desiredStatus = updatedData?.WarehouseTaskStatus;
		if (desiredStatus !== "CONF" || !parentOrderId) {
			return;
		}
		const orderSet = await this.base.getEntityInterface("WarehouseOrderSet");
		const parents = await orderSet.fetchEntries(
			{ Warehouse: keyValues.Warehouse, WarehouseOrder: parentOrderId },
			odataRequest,
		);
		if (parents?.[0]?.WarehouseOrderStatus === "LOCK") {
			this.throwError(
				`Cannot confirm tasks of locked order ${parentOrderId}`,
				400,
				buildLockedOrderEnvelopeV2(parentOrderId),
				false,
			);
		}
	},
};
