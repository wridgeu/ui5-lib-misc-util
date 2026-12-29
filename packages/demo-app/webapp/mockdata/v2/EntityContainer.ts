// fe-mockserver V2 unbound-action dispatcher.
//
// V2 FunctionImports declared without an `EntitySet` attribute flow through
// the entity-container branch of DataAccess.performAction and land on this
// module's `executeAction`. Compare with WarehouseOrderSet.ts which handles
// reads/merges on the entity set itself; bound hooks and container hooks
// are separate surfaces in fe-mockserver.
//
// Cross-entity access is via `this.base.getEntityInterface(entitySetName)`,
// which returns a FileBasedMockData whose `fetchEntries` yields live
// references into the per-tenant store so direct mutation persists for the
// dev-server session.
//
// V2 function-import parameters arrive as URL query-string entries, not on
// `actionData`. We parse them from the public `odataRequest.url` field
// (the private `allParams` member works today but is not part of the
// supported surface). SAP-style single quotes around string values and
// the V2 `''` escape for an embedded quote are unwrapped by readParam in ../v2Request.ts.
//
// NOTE: the mockserver normalizes empty POST bodies to the string `"{}"`.
// When invoking these function imports, always pass a JSON body
// (`{}` plus `Content-Type: application/json`) to avoid the upstream
// `_type` assignment crash.

import type { ActionDefinition, ContainerHandler, Entry, FunctionRequest } from "../contracts";
import { fail, matchesETag, readParam } from "../v2Request";
import { buildLockedOrderEnvelopeV2, etagOf } from "./orderRules";

export = {
	async executeAction(
		this: ContainerHandler,
		actionDefinition: ActionDefinition,
		_actionData: unknown,
		_keys: unknown,
		odataRequest: FunctionRequest,
	): Promise<Entry | undefined> {
		const name = actionDefinition.name;
		switch (name) {
			case "LockWarehouseOrder":
			case "UnlockWarehouseOrder":
			case "CompleteWarehouseOrder":
				return handleOrder.call(this, name, odataRequest);
			case "ConfirmWarehouseTaskProduct":
				return handleConfirmTask.call(this, odataRequest);
			default:
				fail(this, 501, "EWM/NOT_IMPLEMENTED", `FunctionImport ${name} not mocked`);
		}
	},
};

type OrderAction = "LockWarehouseOrder" | "UnlockWarehouseOrder" | "CompleteWarehouseOrder";

async function handleOrder(
	this: ContainerHandler,
	action: OrderAction,
	request: FunctionRequest,
): Promise<Entry> {
	const warehouse = readParam(request, "Warehouse");
	const orderId = readParam(request, "WarehouseOrder");
	const orders = await this.base.getEntityInterface("WarehouseOrderSet");
	const [order] = await orders.fetchEntries(
		{ Warehouse: warehouse, WarehouseOrder: orderId },
		request,
	);
	if (!order) fail(this, 404, "EWM/404/001", `Warehouse order ${orderId} not found`);

	// Check the live version first. With an entity MERGE fe-mockserver would already
	// have written the patch before a hook could return 412.
	if (action === "CompleteWarehouseOrder") {
		const ifMatch = request.etagReference?.trim();
		if (!ifMatch)
			fail(
				this,
				428,
				"EWM/428/001",
				`If-Match header is required to complete warehouse order ${orderId}`,
			);
		if (ifMatch !== "*" && !matchesETag(ifMatch, etagOf(order))) {
			fail(
				this,
				412,
				"EWM/412/001",
				`Warehouse order ${orderId} was changed by another user`,
			);
		}
	}

	if (order.WarehouseOrderStatus === "CONF") {
		fail(this, 400, "EWM/WO/CONF", `Warehouse order ${orderId} is already confirmed`);
	}
	switch (action) {
		case "LockWarehouseOrder":
			order.WarehouseOrderStatus = "LOCK";
			order.WarehouseOrderStatusName = "Locked";
			return order;
		case "UnlockWarehouseOrder":
			if (order.WarehouseOrderStatus === "LOCK") {
				order.WarehouseOrderStatus = "OPEN";
				order.WarehouseOrderStatusName = "Open";
			}
			return order;
		case "CompleteWarehouseOrder":
			if (order.WarehouseOrderStatus === "LOCK") {
				fail(this, 400, "EWM/LOCK/001", `Warehouse order ${orderId} is locked`);
			}
			order.WarehouseOrderStatus = "CONF";
			order.WarehouseOrderStatusName = "Confirmed";
			return stampOrder(order);
	}
}

function stampOrder(order: Entry): Entry {
	const uri = `/sap/opu/odata/sap/API_WAREHOUSEORDER_2/WarehouseOrderSet(Warehouse='${encodeURIComponent(String(order.Warehouse))}',WarehouseOrder='${encodeURIComponent(String(order.WarehouseOrder))}')`;
	return {
		...order,
		__metadata: {
			id: uri,
			uri,
			type: "EWM.WarehouseOrder.WarehouseOrder",
			etag: etagOf(order),
		},
	};
}

async function handleConfirmTask(
	this: ContainerHandler,
	odataRequest: FunctionRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse");
	const taskId = readParam(odataRequest, "WarehouseTask");
	const taskSet = await this.base.getEntityInterface("WarehouseTaskSet");
	const [task] = await taskSet.fetchEntries(
		{ Warehouse: warehouse, WarehouseTask: taskId },
		odataRequest,
	);
	if (!task) fail(this, 404, "EWM/404/002", `Warehouse task ${taskId} not found`);
	const parentOrderId = task.WarehouseOrder;
	if (parentOrderId) {
		const orderSet = await this.base.getEntityInterface("WarehouseOrderSet");
		const parents = await orderSet.fetchEntries(
			{ Warehouse: warehouse, WarehouseOrder: parentOrderId },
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
	}
	if (task.WarehouseTaskStatus === "CONF") {
		fail(this, 400, "EWM/WT/CONF", `Warehouse task ${taskId} is already confirmed`);
	}
	task.WarehouseTaskStatus = "CONF";
	// V2 wire format for Edm.DateTimeOffset: `/Date(ms)/`, not ISO.
	task.ConfirmationUTCDateTime = `/Date(${Date.now()})/`;
	return task;
}
