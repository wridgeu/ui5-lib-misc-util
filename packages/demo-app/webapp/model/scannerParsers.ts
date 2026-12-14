// #region doc:scanner-compose
import { alphaInput, pipe, stripLeadingZeros } from "ui5/misc/util/scanner/parsers";
import { digitsOnly } from "./formatter";

export const digitsThenStrip = pipe(digitsOnly, stripLeadingZeros);
export const padded = pipe(digitsOnly, (digits: string) => alphaInput(digits, 8));
// #endregion doc:scanner-compose

export function rejectFail(rawValue: string): string {
	if (rawValue.startsWith("FAIL")) throw new Error("Demo parser rejected the scan");
	return rawValue.toUpperCase();
}
