import type { ContainerHandler, FunctionRequest } from "./contracts";

/** Resolve path-only requests and unquote OData V2 literals, including escaped apostrophes. */
export function readParam(request: FunctionRequest, name: string): string | undefined {
	const raw = new URL(request.url, "http://localhost").searchParams.get(name);
	if (raw === null) return undefined;
	if (raw.length > 1 && raw.startsWith("'") && raw.endsWith("'")) {
		return raw.slice(1, -1).replaceAll("''", "'");
	}
	const prefix = "guid'";
	if (raw.length > prefix.length && raw.startsWith(prefix) && raw.endsWith("'")) {
		return raw.slice(prefix.length, -1);
	}
	return raw;
}

function stripWeak(tag: string): string {
	return tag.startsWith("W/") ? tag.slice(2) : tag;
}

/** Compare the mock service's weak or strong tags against a list of If-Match values. */
export function matchesETag(ifMatch: string, current: string): boolean {
	const target = stripWeak(current);
	return ifMatch.split(",").some((part) => stripWeak(part.trim()) === target);
}

/** Throw the same SAP error payload for all V2 function imports. */
export function fail(
	handler: Pick<ContainerHandler, "throwError">,
	status: number,
	code: string,
	message: string,
): never {
	handler.throwError(message, status, errorEnvelope(code, message, status === 412), false);
}

/** `forBatch412`: fe-mockserver merges a batch 412 V4-style and iterates `error.details`. */
export function errorEnvelope(code: string, value: string, forBatch412 = false): object {
	return {
		error: {
			code,
			message: { lang: "en", value },
			innererror: {},
			...(forBatch412 ? { details: [] } : {}),
		},
	};
}
