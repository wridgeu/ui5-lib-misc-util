// fe-mockserver handler for V4 WarehouseTask.

import taskSeed from "./WarehouseTask.json";

type KeyValues = Record<string, unknown>;
type Entry = Record<string, unknown>;
type ODataRequest = object;

interface EntityInterface {
	fetchEntries(keyValues: KeyValues, odataRequest: ODataRequest): Promise<Entry[]>;
}

interface MockDataHandler {
	base: {
		fetchEntries(keyValues: KeyValues, odataRequest: ODataRequest): Promise<Entry[]>;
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
 * V4 envelope for parent-order-locked rejection. Shared between the batch
 * PATCH rule and the bound ConfirmWarehouseTaskProduct action.
 */
function buildLockedOrderEnvelope(parentOrderId: unknown): object {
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

export = {
	getInitialDataSet(): unknown[] {
		return taskSeed as unknown[];
	},

	/** Make the order lookup visibly slower than the task list in the live binding demo. */
	async onAfterRead(
		data: Entry | Entry[],
		request: { expandProperties: Record<string, unknown> },
	): Promise<Entry | Entry[]> {
		if (Array.isArray(data) && request.expandProperties._WarehouseOrder) {
			await new Promise((resolve) => setTimeout(resolve, 1500));
		}
		return data;
	},

	/**
	 * Reject confirmations against tasks belonging to locked orders.
	 *
	 * Parent lookup goes through the live WarehouseOrder store so a prior
	 * LockWarehouseOrder bound action in the same session is observed
	 * (reading the sibling seed JSON would miss that runtime mutation).
	 */
	async onBeforeUpdateEntry(
		this: MockDataHandler,
		keyValues: KeyValues,
		updatedData: Entry | undefined,
		odataRequest: ODataRequest,
	): Promise<void> {
		const parentOrderId = updatedData?.WarehouseOrder;
		const desiredStatus = updatedData?.WarehouseTaskStatus;
		if (desiredStatus !== "CONF" || !parentOrderId) {
			return;
		}
		const orderSet = await this.base.getEntityInterface("WarehouseOrder");
		const parents = await orderSet.fetchEntries(
			{ Warehouse: keyValues.Warehouse, WarehouseOrder: parentOrderId },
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
	async executeAction(
		this: MockDataHandler,
		_actionDefinition: unknown,
		_actionData: unknown,
		keys: KeyValues | undefined,
		odataRequest: ODataRequest,
	): Promise<Entry> {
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
