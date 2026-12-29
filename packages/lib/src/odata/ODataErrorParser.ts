import XMLHelper from "sap/ui/util/XMLHelper";

/**
 * Normalized severity of a parsed SAP Gateway / OData error message.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export type ODataErrorSeverity = "error" | "warning" | "info" | "success";

/**
 * A single structured error entry extracted from an OData V2 or V4 error.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface ODataErrorMessage {
	/** Human-readable message text. */
	message: string;
	/** Backend error code (e.g. `"/SCWM/L3/001"` or `"SY/530"`), if provided. */
	code?: string;
	/** Text severity, falling back to the V4 SAP__common or Common numeric annotation. */
	severity?: ODataErrorSeverity;
	/** Property or entity target path, if provided. */
	target?: string;
}

/**
 * Options for {@link extractODataErrorText}.
 *
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export interface ExtractODataErrorTextOptions {
	/** Separator used to join multiple extracted messages. Default `"\n"`. */
	separator?: string;
	/** Fallback text returned when no message can be extracted. When omitted, returns `undefined`. */
	fallback?: string;
}

const NUMERIC_SEVERITY = new Map<number, ODataErrorSeverity>([
	[1, "success"],
	[2, "info"],
	[3, "warning"],
	[4, "error"],
]);

const STRING_SEVERITY = new Map<string, ODataErrorSeverity>([
	["error", "error"],
	["warning", "warning"],
	["info", "info"],
	["information", "info"],
	["success", "success"],
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

const nonEmpty = (value: unknown): string | undefined => {
	if (typeof value !== "string") return undefined;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
};

/** Reads a message field that may be a string (V4 / V2 detail) or `{ value: string }` (V2 top-level). */
function readText(value: unknown): string | undefined {
	return nonEmpty(value) ?? (isRecord(value) ? nonEmpty(value.value) : undefined);
}

function normalizeSeverity(
	raw: unknown,
	...annotations: unknown[]
): ODataErrorSeverity | undefined {
	if (typeof raw === "string") {
		const mapped = STRING_SEVERITY.get(raw.trim().toLowerCase());
		if (mapped !== undefined) return mapped;
	}
	for (const value of annotations) {
		if (typeof value !== "number") continue;
		const severity = NUMERIC_SEVERITY.get(value);
		if (severity !== undefined) return severity;
	}
	return undefined;
}

function toEntry(item: Record<string, unknown>): ODataErrorMessage | undefined {
	const message = readText(item.message);
	if (message === undefined) return undefined;
	const entry: ODataErrorMessage = { message };
	const code = nonEmpty(item.code);
	if (code !== undefined) entry.code = code;
	const severity = normalizeSeverity(
		item.severity,
		item["@SAP__common.numericSeverity"],
		item["@Common.numericSeverity"],
	);
	if (severity !== undefined) entry.severity = severity;
	const target = nonEmpty(item.target);
	if (target !== undefined) entry.target = target;
	return entry;
}

function parseDetails(list: unknown): ODataErrorMessage[] {
	if (!Array.isArray(list)) return [];
	const out: ODataErrorMessage[] = [];
	for (const item of list) {
		if (!isRecord(item)) continue;
		const entry = toEntry(item);
		if (entry !== undefined) out.push(entry);
	}
	return out;
}

/**
 * Deduplicates entries with identical message text when they target the same
 * path (or either side omits `target`), merging metadata onto the kept entry.
 */
function dedupe(messages: ODataErrorMessage[]): ODataErrorMessage[] {
	const result: ODataErrorMessage[] = [];
	for (const entry of messages) {
		const match = result.find(
			(prev) =>
				prev.message === entry.message &&
				(!prev.target || !entry.target || prev.target === entry.target),
		);
		if (!match) {
			result.push({ ...entry });
			continue;
		}
		match.code ??= entry.code;
		match.severity ??= entry.severity;
		match.target ??= entry.target;
	}
	return result;
}

function parseEnvelope(errObj: Record<string, unknown>): ODataErrorMessage[] {
	// V2 SAP Gateway: error.innererror.errordetails
	const inner = isRecord(errObj.innererror) ? errObj.innererror : undefined;
	const v2Details = parseDetails(inner?.errordetails);
	if (v2Details.length > 0) return dedupe(v2Details);

	const top = toEntry(errObj);
	// V4 SAP Gateway / OData V4: error.details
	const v4Details = parseDetails(errObj.details);
	if (v4Details.length > 0) return dedupe(top ? [top, ...v4Details] : v4Details);

	return top ? [top] : [];
}

function xmlChildText(parent: Document | Element, localName: string): string | undefined {
	const node = parent.getElementsByTagNameNS("*", localName)[0];
	return nonEmpty(node?.textContent);
}

function parseXmlElement(el: Document | Element): ODataErrorMessage | undefined {
	const message = xmlChildText(el, "message");
	if (message === undefined) return undefined;
	const entry: ODataErrorMessage = { message };
	const code = xmlChildText(el, "code");
	if (code !== undefined) entry.code = code;
	const severity = normalizeSeverity(xmlChildText(el, "severity"));
	if (severity !== undefined) entry.severity = severity;
	const target = xmlChildText(el, "target");
	if (target !== undefined) entry.target = target;
	return entry;
}

function parseXmlError(xml: string): ODataErrorMessage[] {
	const doc = XMLHelper.parse(xml);
	if (XMLHelper.getParseError(doc).errorCode) return [];

	const details: ODataErrorMessage[] = [];
	for (const node of Array.from(doc.getElementsByTagNameNS("*", "errordetail"))) {
		const entry = parseXmlElement(node);
		if (entry !== undefined) details.push(entry);
	}
	if (details.length > 0) return dedupe(details);

	const top = parseXmlElement(doc);
	return top ? [top] : [];
}

function parseResponseText(responseText: string): ODataErrorMessage[] {
	const trimmed = responseText.trim();
	if (trimmed.startsWith("{")) {
		try {
			const parsed: unknown = JSON.parse(trimmed);
			if (isRecord(parsed)) {
				return parseEnvelope(isRecord(parsed.error) ? parsed.error : parsed);
			}
		} catch {
			return [];
		}
	}
	return trimmed.startsWith("<") ? parseXmlError(trimmed) : [];
}

function rawResponseText(error: Record<string, unknown>): string | undefined {
	if (typeof error.responseText === "string") return error.responseText;
	if (isRecord(error.response) && typeof error.response.body === "string") {
		return error.response.body;
	}
	return undefined;
}

/**
 * Extracts structured error messages from an OData V2 or V4 error, SAP Gateway
 * error envelope, `AggregateError` (e.g. from `ODataV4ModelHelper#submitBatch`),
 * or generic `Error` / string rejection.
 *
 * Top-level vs. detail rules:
 * - **OData V2 (JSON `error.innererror.errordetails` and XML `<errordetail>`)**:
 *   when one or more detail entries are present, they replace the top-level
 *   `error.message` (which SAP Gateway typically populates with a generic
 *   wrapper text); when details are absent or empty, the top-level message is
 *   returned.
 * - **OData V4 (`error.details`)**: the top-level `error.message` is retained
 *   alongside `error.details` and deduplicated by `(message, target)`.
 *
 * @param error - Any rejected value or OData error envelope
 * @returns Deduplicated array of extracted messages (empty when none found)
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export function extractODataErrorMessages(error: unknown): ODataErrorMessage[] {
	if (typeof error === "string") {
		const text = nonEmpty(error);
		return text !== undefined ? [{ message: text }] : [];
	}
	if (!isRecord(error)) return [];

	if (Array.isArray(error.errors) && error.errors.length > 0) {
		return dedupe(error.errors.flatMap((inner) => extractODataErrorMessages(inner)));
	}

	if (isRecord(error.error)) {
		const fromEnvelope = parseEnvelope(error.error);
		if (fromEnvelope.length > 0) return fromEnvelope;
	}

	const body = rawResponseText(error);
	if (body !== undefined) {
		const fromResponse = parseResponseText(body);
		if (fromResponse.length > 0) return fromResponse;
	}

	return parseEnvelope(error);
}

/**
 * Extracts a human-readable error text from an OData V2 or V4 error, joining
 * extracted messages with `options.separator` (default `"\n"`).
 *
 * Returns `options.fallback` (`undefined` by default) when no message can be
 * extracted, making it directly usable in `ActionState`'s `getErrorText` hook.
 *
 * @param error - Any rejected value or OData error envelope
 * @param options - Optional separator and fallback text
 * @returns Joined error text, or `options.fallback` / `undefined` when none found
 * @namespace ui5.misc.util.odata
 * @since 0.1.0
 */
export function extractODataErrorText(
	error: unknown,
	options: ExtractODataErrorTextOptions & { fallback: string },
): string;
export function extractODataErrorText(
	error: unknown,
	options?: ExtractODataErrorTextOptions,
): string | undefined;
export function extractODataErrorText(
	error: unknown,
	options?: ExtractODataErrorTextOptions,
): string | undefined {
	const messages = extractODataErrorMessages(error);
	if (messages.length === 0) return options?.fallback;
	return messages.map((m) => m.message).join(options?.separator ?? "\n");
}
