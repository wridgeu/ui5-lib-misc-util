// fe-mockserver handler for V2 WarehouseTaskSet.
//
// Scenario: PATCH on a task whose parent WarehouseOrder is in status LOCK
// with WarehouseTaskStatus='CONF' must reject with an SAP-flavoured
// multi-item errordetails envelope.

import taskSeed from "./WarehouseTaskSet.json";

import type { ContainerHandler, Entry } from "../contracts";
import { buildLockedOrderEnvelopeV2 } from "./orderRules";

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
		this: ContainerHandler,
		keyValues: Entry,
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
