import { all, disabled, enabled, type Rule } from "ui5/misc/util/actions/ActionState";

/**
 * Packstation: pure order parsing and action rules for the integrated scanner workflow
 * demo. No UI5 controls, no models; the controller wires these to the view and the unit
 * test checks them as decision tables.
 */

export const WAREHOUSE = "1710";

export type PackstationAction = "lookup" | "complete" | "reload" | "simulateChange";

/** The order fields the packstation shows and writes back, plus the ETag it read. */
export type Order = {
	warehouse: string;
	orderId: string;
	status: string;
	statusName: string;
	resource: string;
	weight: string;
	unit: string;
	etag: string;
};

export type PackstationState = {
	order: Order | null;
	/** Set after a 412: the order changed on the server, so its ETag is stale. */
	stale: boolean;
};

export const initialPackstationState: PackstationState = { order: null, stale: false };

/** Scanned order numbers are digits only, so the key needs no quote escaping. */
export function orderPath(orderId: string): string {
	return `/WarehouseOrderSet(Warehouse='${WAREHOUSE}',WarehouseOrder='${orderId}')`;
}

// #region doc:packstation-parse
/**
 * A function parser for `ODataV2ModelPromisifier.read`: returns the order or throws. The
 * ETag comes from the V2 entity's `__metadata`; without it the write could not be guarded.
 */
export function parseOrder(data: unknown): Order {
	if (typeof data !== "object" || data === null) {
		throw new Error("Expected a warehouse order with an ETag");
	}
	const entry = data as Record<string, unknown>;
	const etag = (entry.__metadata as { etag?: unknown } | undefined)?.etag;
	if (
		typeof entry.WarehouseOrder !== "string" ||
		!entry.WarehouseOrder.trim() ||
		typeof etag !== "string" ||
		!etag.trim()
	) {
		throw new Error("Expected a warehouse order with an ETag");
	}
	return {
		warehouse: String(entry.Warehouse ?? ""),
		orderId: entry.WarehouseOrder,
		status: String(entry.WarehouseOrderStatus ?? ""),
		statusName: String(entry.WarehouseOrderStatusName ?? ""),
		resource: String(entry.ExecutingResource ?? ""),
		weight: String(entry.TotalWeight ?? ""),
		unit: String(entry.WeightUnit ?? ""),
		etag,
	};
}
// #endregion doc:packstation-parse

/**
 * The i18n key for a failed request. V2 batch errors carry `statusCode` as a string, so
 * compare as a number. `handleHttpError` picks the severity and display; this picks the words.
 */
export function errorKey(error: unknown): string {
	switch (Number((error as { statusCode?: unknown } | null)?.statusCode)) {
		case 404:
			return "packstation.error.notFound";
		case 412:
			return "packstation.error.conflict";
		case 400:
			return "packstation.error.rejected";
		default:
			return "packstation.error.failed";
	}
}

const orderLoaded: Rule<PackstationState> = (s) =>
	s.order ? enabled() : disabled("packstation.reason.scanFirst");

export const packstationRules: Record<PackstationAction, Rule<PackstationState>> = {
	lookup: () => enabled(),
	complete: all(
		orderLoaded,
		(s) => (s.stale ? disabled("packstation.reason.reloadFirst") : enabled()),
		(s) => (s.order?.status === "LOCK" ? disabled("packstation.reason.locked") : enabled()),
		(s) => (s.order?.status === "CONF" ? disabled("packstation.reason.completed") : enabled()),
	),
	reload: orderLoaded,
	simulateChange: orderLoaded,
};
