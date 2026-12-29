/** @file Standard Schema validators for inbound demo data. @internal */
// #region doc:odata-zod-schema
import { z } from "zod/mini";

// Keep detailed diagnostics local to these schemas. Other launchpad apps may share Zod.
const errors = { error: z.config().localeError ?? z.locales.en().localeError };
const text = z.string(errors);

/** V2 and V4 order fields the demo uses. Additional response properties pass through. */
export const WarehouseOrder = z.looseObject(
	{
		Warehouse: text,
		WarehouseOrder: text,
		WarehouseOrderStatus: text,
	},
	errors,
);
// #endregion doc:odata-zod-schema

// #region doc:odata-v4-locked-schema
/** A stricter read for the V4 validation failure example. */
export const LockedWarehouseOrder = z.extend(WarehouseOrder, {
	WarehouseOrderStatus: z.literal("LOCK", errors),
});
// #endregion doc:odata-v4-locked-schema

// #region doc:odata-v4-task-schema
/** Task fields returned by the V4 confirmation action. */
export const V4Task = z.looseObject(
	{
		Warehouse: text,
		WarehouseTask: text,
		WarehouseOrder: text,
		WarehouseTaskStatus: text,
	},
	errors,
);
// #endregion doc:odata-v4-task-schema

/** Greeting frame sent by the WebSocket mock. */
export const Hello = z.object({ greeting: text, mode: text, at: text }, errors);
