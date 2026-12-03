sap.ui.define(["sap/ui/util/XMLHelper"], function (XMLHelper) {
  "use strict";

  /**
   * Normalized severity of a parsed SAP Gateway / OData error message.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * A single structured error entry extracted from an OData V2 or V4 error.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  /**
   * Options for {@link extractODataErrorText}.
   *
   * @namespace ui5.misc.util.odata
   * @since 0.1.0
   */

  const NUMERIC_SEVERITY = new Map([[1, "success"], [2, "info"], [3, "warning"], [4, "error"]]);
  const STRING_SEVERITY = new Map([["error", "error"], ["warning", "warning"], ["info", "info"], ["information", "info"], ["success", "success"]]);
  const isRecord = value => typeof value === "object" && value !== null;
  const nonEmpty = value => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  };

  /** Reads a message field that may be a string (V4 / V2 detail) or `{ value: string }` (V2 top-level). */
  function readText(value) {
    return nonEmpty(value) ?? (isRecord(value) ? nonEmpty(value.value) : undefined);
  }
  function normalizeSeverity(raw, numeric) {
    if (typeof raw === "string") {
      const mapped = STRING_SEVERITY.get(raw.trim().toLowerCase());
      if (mapped !== undefined) return mapped;
    }
    return typeof numeric === "number" ? NUMERIC_SEVERITY.get(numeric) : undefined;
  }
  function toEntry(item) {
    const message = readText(item.message);
    if (message === undefined) return undefined;
    const entry = {
      message
    };
    const code = nonEmpty(item.code);
    if (code !== undefined) entry.code = code;
    const severity = normalizeSeverity(item.severity, item["@SAP__common.numericSeverity"]);
    if (severity !== undefined) entry.severity = severity;
    const target = nonEmpty(item.target);
    if (target !== undefined) entry.target = target;
    return entry;
  }
  function parseDetails(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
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
  function dedupe(messages) {
    const result = [];
    for (const entry of messages) {
      const match = result.find(prev => prev.message === entry.message && (!prev.target || !entry.target || prev.target === entry.target));
      if (!match) {
        result.push({
          ...entry
        });
        continue;
      }
      match.code ??= entry.code;
      match.severity ??= entry.severity;
      match.target ??= entry.target;
    }
    return result;
  }
  function parseEnvelope(errObj) {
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
  function xmlChildText(parent, localName) {
    const node = parent.getElementsByTagNameNS("*", localName)[0];
    return nonEmpty(node?.textContent);
  }
  function parseXmlElement(el) {
    const message = xmlChildText(el, "message");
    if (message === undefined) return undefined;
    const entry = {
      message
    };
    const code = xmlChildText(el, "code");
    if (code !== undefined) entry.code = code;
    const severity = normalizeSeverity(xmlChildText(el, "severity"));
    if (severity !== undefined) entry.severity = severity;
    const target = xmlChildText(el, "target");
    if (target !== undefined) entry.target = target;
    return entry;
  }
  function parseXmlError(xml) {
    const doc = XMLHelper.parse(xml);
    if (XMLHelper.getParseError(doc).errorCode) return [];
    const details = [];
    for (const node of Array.from(doc.getElementsByTagNameNS("*", "errordetail"))) {
      const entry = parseXmlElement(node);
      if (entry !== undefined) details.push(entry);
    }
    if (details.length > 0) return dedupe(details);
    const top = parseXmlElement(doc);
    return top ? [top] : [];
  }
  function parseResponseText(responseText) {
    const trimmed = responseText.trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (isRecord(parsed)) {
          return parseEnvelope(isRecord(parsed.error) ? parsed.error : parsed);
        }
      } catch {
        return [];
      }
    }
    return trimmed.startsWith("<") ? parseXmlError(trimmed) : [];
  }
  function rawResponseText(error) {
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
  function extractODataErrorMessages(error) {
    if (typeof error === "string") {
      const text = nonEmpty(error);
      return text !== undefined ? [{
        message: text
      }] : [];
    }
    if (!isRecord(error)) return [];
    if (Array.isArray(error.errors) && error.errors.length > 0) {
      return dedupe(error.errors.flatMap(inner => extractODataErrorMessages(inner)));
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

  function extractODataErrorText(error, options) {
    const messages = extractODataErrorMessages(error);
    if (messages.length === 0) return options?.fallback;
    return messages.map(m => m.message).join(options?.separator ?? "\n");
  }
  var __exports = {
    __esModule: true
  };
  __exports.extractODataErrorMessages = extractODataErrorMessages;
  __exports.extractODataErrorText = extractODataErrorText;
  __exports.extractODataErrorText = extractODataErrorText;
  __exports.extractODataErrorText = extractODataErrorText;
  return __exports;
});
//# sourceMappingURL=ODataErrorParser-dbg.js.map
