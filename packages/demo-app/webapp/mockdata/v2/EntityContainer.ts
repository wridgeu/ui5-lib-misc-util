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
// the V2 `''` escape for an embedded quote are unwrapped below.
//
// NOTE: the mockserver normalizes empty POST bodies to the string `"{}"`.
// When invoking these function imports, always pass a JSON body
// (`{}` plus `Content-Type: application/json`) to avoid the upstream
// `_type` assignment crash.

type Entry = Record<string, unknown>;

interface ODataRequest {
	url: string;
	/** The request's `If-Match` header, parsed by fe-mockserver (batch parts included). */
	etagReference?: string;
}

interface EntityInterface {
	fetchEntries(keyValues: Record<string, unknown>, odataRequest: ODataRequest): Promise<Entry[]>;
}

interface ActionDefinition {
	name: string;
}

interface ContainerHandler {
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
 * V2 envelope for parent-order-locked rejection. Duplicated from
 * WarehouseTaskSet.ts to avoid a cross-file import, mirroring how V4
 * keeps its local helper in WarehouseTask.ts.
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

/**
 * Parse the request URL's query string into URLSearchParams. The URL is
 * typically absolute path only (`/foo?a=1`), so we prepend a dummy origin
 * for the WHATWG URL parser.
 */
function parseQuery(odataRequest: ODataRequest): URLSearchParams {
	const url = new URL(odataRequest.url, "http://localhost");
	return url.searchParams;
}

/**
 * Read and unquote a V2 function-import parameter from the query string.
 * SAP V2 URLs look like `Warehouse='1710'`; strip the outer quotes and
 * unescape any embedded `''` pairs. Non-string values pass through.
 */
function readParam(odataRequest: ODataRequest, name: string): string | undefined {
	const raw = parseQuery(odataRequest).get(name);
	if (raw === null) {
		return undefined;
	}
	if (raw.startsWith("'") && raw.endsWith("'")) {
		return raw.substring(1, raw.length - 1).replace(/''/g, "'");
	}
	return raw;
}

export = {
	async executeAction(
		this: ContainerHandler,
		actionDefinition: ActionDefinition,
		_actionData: unknown,
		_keys: unknown,
		odataRequest: ODataRequest,
	): Promise<Entry | undefined> {
		const name = actionDefinition.name;
		if (name === "LockWarehouseOrder" || name === "UnlockWarehouseOrder") {
			return handleOrderLockToggle.call(this, name, odataRequest);
		}
		if (name === "CompleteWarehouseOrder") {
			return handleCompleteOrder.call(this, odataRequest);
		}
		if (name === "ConfirmWarehouseTaskProduct") {
			return handleConfirmTask.call(this, odataRequest);
		}
		this.throwError(
			`FunctionImport ${name} not mocked`,
			501,
			{
				error: {
					code: "EWM/NOT_IMPLEMENTED",
					message: { lang: "en", value: `FunctionImport ${name} not mocked` },
					innererror: {},
				},
			},
			false,
		);
	},
};

async function handleOrderLockToggle(
	this: ContainerHandler,
	name: string,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse");
	const orderId = readParam(odataRequest, "WarehouseOrder");
	const keyValues = { Warehouse: warehouse, WarehouseOrder: orderId };
	const orderSet = await this.base.getEntityInterface("WarehouseOrderSet");
	const matches = await orderSet.fetchEntries(keyValues, odataRequest);
	const order = matches?.[0];
	if (!order) {
		this.throwError(
			`Warehouse order ${orderId} not found`,
			404,
			{
				error: {
					code: "EWM/404/001",
					message: { lang: "en", value: `Warehouse order ${orderId} not found` },
					innererror: {},
				},
			},
			false,
		);
	}
	if (name === "LockWarehouseOrder") {
		order.WarehouseOrderStatus = "LOCK";
		order.WarehouseOrderStatusName = "Locked";
	} else if (order.WarehouseOrderStatus === "LOCK") {
		order.WarehouseOrderStatus = "OPEN";
		order.WarehouseOrderStatusName = "Open";
	}
	return order;
}

/** Same content-derived ETag WarehouseOrderSet.ts stamps on reads. */
function etagOf(order: Entry): string {
	return `W/"${[order.WarehouseOrderStatus, order.ExecutingResource ?? "", order.TotalWeight].join("-")}"`;
}

const stripWeak = (tag: string): string => (tag.startsWith("W/") ? tag.slice(2) : tag);

function matchesETag(ifMatch: string, current: string): boolean {
	const target = stripWeak(current);
	return ifMatch.split(",").some((part) => stripWeak(part.trim()) === target);
}

/** `forBatch412`: fe-mockserver merges a batch 412 V4-style and iterates `error.details`. */
function envelope(code: string, value: string, forBatch412 = false): object {
	return {
		error: {
			code,
			message: { lang: "en", value },
			innererror: {},
			...(forBatch412 ? { details: [] } : {}),
		},
	};
}

/**
 * Warehouse order completion. Checks `If-Match` before touching the order, so a
 * 412 leaves the store unchanged (an entity MERGE could not: fe-mockserver
 * merges the patch into the stored entry before any update hook runs).
 */
async function handleCompleteOrder(
	this: ContainerHandler,
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse");
	const orderId = readParam(odataRequest, "WarehouseOrder");
	const orderSet = await this.base.getEntityInterface("WarehouseOrderSet");
	const order = (
		await orderSet.fetchEntries({ Warehouse: warehouse, WarehouseOrder: orderId }, odataRequest)
	)?.[0];
	if (!order) {
		this.throwError(
			`Warehouse order ${orderId} not found`,
			404,
			envelope("EWM/404/001", `Warehouse order ${orderId} not found`),
			false,
		);
	}
	const ifMatch = odataRequest.etagReference?.trim();
	if (!ifMatch) {
		this.throwError(
			`If-Match header is required to complete warehouse order ${orderId}`,
			428,
			envelope(
				"EWM/428/001",
				`If-Match header is required to complete warehouse order ${orderId}`,
			),
			false,
		);
	}
	if (ifMatch !== "*" && !matchesETag(ifMatch, etagOf(order))) {
		this.throwError(
			`Warehouse order ${orderId} was changed by another user`,
			412,
			envelope("EWM/412/001", `Warehouse order ${orderId} was changed by another user`, true),
			false,
		);
	}
	if (order.WarehouseOrderStatus === "LOCK") {
		this.throwError(
			`Warehouse order ${orderId} is locked`,
			400,
			envelope("EWM/LOCK/001", `Warehouse order ${orderId} is locked`),
			false,
		);
	}
	order.WarehouseOrderStatus = "CONF";
	order.WarehouseOrderStatusName = "Confirmed";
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
	odataRequest: ODataRequest,
): Promise<Entry> {
	const warehouse = readParam(odataRequest, "Warehouse");
	const taskId = readParam(odataRequest, "WarehouseTask");
	const taskKey = { Warehouse: warehouse, WarehouseTask: taskId };
	const taskSet = await this.base.getEntityInterface("WarehouseTaskSet");
	const taskMatches = await taskSet.fetchEntries(taskKey, odataRequest);
	const task = taskMatches?.[0];
	if (!task) {
		this.throwError(
			`Warehouse task ${taskId} not found`,
			404,
			{
				error: {
					code: "EWM/404/002",
					message: { lang: "en", value: `Warehouse task ${taskId} not found` },
					innererror: {},
				},
			},
			false,
		);
	}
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
	task.WarehouseTaskStatus = "CONF";
	// V2 wire format for Edm.DateTimeOffset: `/Date(ms)/`, not ISO.
	task.ConfirmationUTCDateTime = `/Date(${Date.now()})/`;
	return task;
}
