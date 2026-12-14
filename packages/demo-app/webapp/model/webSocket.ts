export function parsePayload(raw: string): unknown {
	if (!raw.trim()) return undefined;
	try {
		return JSON.parse(raw);
	} catch {
		return raw;
	}
}

export function formatActionWire(
	mode: "pcp" | "plain" | undefined,
	action: string | undefined,
	summary: string | undefined,
): string {
	const body = summary || "(empty)";
	if (mode === "pcp") {
		return `wire: PCP headers [pcp-action:MESSAGE · pcp-body-type:text]  +  custom field [action:${action ?? ""}]  +  body ${body}`;
	}
	let envelope: string;
	try {
		const parsedData: unknown = summary ? JSON.parse(summary) : undefined;
		envelope = JSON.stringify({ action: action ?? "", data: parsedData });
	} catch {
		envelope = `{ "action": ${JSON.stringify(action ?? "")}, "data": ${JSON.stringify(summary)} }`;
	}
	return `wire: body ${envelope}`;
}

export function formatWirePreview(usePcp: boolean, action: string, payload: string): string {
	const rawAction = typeof action === "string" ? action : "";
	const rawPayload = typeof payload === "string" && payload.trim() ? payload : "";
	const emptyActionNote =
		rawAction.length === 0
			? " (empty action: dispatches only if a handler is registered for the empty string)"
			: "";
	const parsedData = parsePayload(rawPayload);
	if (usePcp) {
		const body = parsedData === undefined ? "(empty)" : JSON.stringify(parsedData);
		return `PCP wire: header action:${rawAction}, body ${body}${emptyActionNote}`;
	}
	return `Plain wire: ${JSON.stringify({ action: rawAction, data: parsedData })}${emptyActionNote}`;
}
