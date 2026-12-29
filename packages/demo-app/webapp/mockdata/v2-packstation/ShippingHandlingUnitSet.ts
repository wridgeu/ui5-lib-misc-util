// fe-mockserver handler for V2 ShippingHandlingUnitSet.
// Stamps a content-derived ETag onto `__metadata.etag` on every read so
// `CloseShippingHU` can enforce optimistic concurrency via `If-Match`.

import type { Entry } from "../contracts";

function etagOf(hu: Entry): string {
	return `W/"${[hu.Version ?? 1, hu.IsClosed ? "C" : "O", hu.Weighed ? "W" : "U", hu.LabelPrinted ? "L" : "N", hu.GrossWeight ?? "0.000"].join("-")}"`;
}

function stamp(entry: Entry): Entry {
	if (entry?.__metadata) {
		(entry.__metadata as Entry).etag = etagOf(entry);
	}
	return entry;
}

export = {
	etagOf,

	getInitialDataSet(): unknown[] {
		return [];
	},

	onAfterRead(data: Entry | Entry[]): Entry | Entry[] {
		return Array.isArray(data) ? data.map(stamp) : stamp(data);
	},
};
