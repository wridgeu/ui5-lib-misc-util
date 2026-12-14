import { alphaInput, pipe, stripLeadingZeros } from "ui5/misc/util/scanner/parsers";

/** Strips non-digit characters from scanned order/identifier inputs. */
// #region doc:scanner-parse-digits
export function digitsOnly(raw: string): string {
	return raw.replace(/\D/g, "");
}
// #endregion doc:scanner-parse-digits

/** Canonicalizes workstation barcodes (trim + uppercase) before dedupe/routing. */
export function normalizeBarcode(raw: string): string {
	return raw.trim().toUpperCase();
}

// #region doc:scanner-compose
export const digitsThenStrip = pipe(digitsOnly, stripLeadingZeros);
export const padded = pipe(digitsOnly, (digits: string) => alphaInput(digits, 8));
// #endregion doc:scanner-compose

export function rejectFail(rawValue: string): string {
	if (rawValue.startsWith("FAIL")) throw new Error("Demo parser rejected the scan");
	return rawValue.toUpperCase();
}

export function parsePayload(raw: string): unknown {
	if (!raw.trim()) return undefined;
	try {
		return JSON.parse(raw);
	} catch {
		return raw;
	}
}
