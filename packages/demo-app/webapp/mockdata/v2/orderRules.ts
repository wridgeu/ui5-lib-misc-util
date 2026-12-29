import type { Entry } from "../contracts";

/** Reads and CompleteWarehouseOrder must agree on which changed fields invalidate the tag. */
export function etagOf(order: Entry): string {
	return `W/"${[order.WarehouseOrderStatus, order.ExecutingResource ?? "", order.TotalWeight].join("-")}"`;
}

/** Both direct task updates and the confirmation action reject locked orders identically. */
export function buildLockedOrderEnvelopeV2(parentOrderId: unknown): object {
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
