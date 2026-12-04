// fe-mockserver handler for V2 ShippingHandlingUnitSet.
// Stamps a content-derived ETag onto `__metadata.etag` on every read so
// `CloseShippingHU` can enforce optimistic concurrency via `If-Match`.

import seed from "./ShippingHandlingUnitSet.json";

type KeyValues = Record<string, unknown>;
type Entry = Record<string, unknown>;

interface MockDataHandler {
	base: {
		fetchEntries(keyValues: KeyValues, odataRequest: unknown): Promise<unknown[]>;
	};
}

function etagOf(hu: Entry): string {
	return `W/"${[hu.Version ?? 1, hu.IsClosed ? "C" : "O", hu.Weighed ? "W" : "U", hu.LabelPrinted ? "L" : "N", hu.GrossWeight ?? "0.000"].join("-")}"`;
}

export = {
	getInitialDataSet(): unknown[] {
		return seed as unknown[];
	},

	async onAfterRead(
		this: MockDataHandler,
		data: Entry | Entry[],
		odataRequest: unknown,
	): Promise<Entry | Entry[]> {
		const stamp = async (entry: Entry) => {
			if (entry?.__metadata) {
				const full =
					entry.Warehouse !== undefined && entry.ShippingHU !== undefined
						? ((
								await this.base.fetchEntries(
									{ Warehouse: entry.Warehouse, ShippingHU: entry.ShippingHU },
									odataRequest,
								)
							)?.[0] as Entry | undefined)
						: undefined;
				(entry.__metadata as Entry).etag = etagOf(full ?? entry);
			}
			return entry;
		};
		return Array.isArray(data) ? Promise.all(data.map(stamp)) : stamp(data);
	},
};
