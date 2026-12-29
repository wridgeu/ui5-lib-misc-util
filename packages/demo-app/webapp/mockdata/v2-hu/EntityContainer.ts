// fe-mockserver V2 unbound-action dispatcher for the handling-unit tray
// service. Mirrors the mechanics documented in ../v2/EntityContainer.ts:
// V2 FunctionImports declared without an `EntitySet` attribute land here,
// their parameters arrive as URL query-string entries rather than on
// `actionData`, and the mockserver normalizes an empty POST body to the
// string `"{}"`, so callers must send a JSON body.
//
// PackOnTray is the only write this service offers. Every entity set is
// read-only, which is the whole reason the demo binds with
// `autoUpdate="false"` and commits from the `drop` event.

import type { ActionDefinition, ContainerHandler, Entry, FunctionRequest } from "../contracts";
import { fail, readParam } from "../v2Request";

export = {
	async executeAction(
		this: ContainerHandler,
		actionDefinition: ActionDefinition,
		_actionData: unknown,
		_keys: unknown,
		odataRequest: FunctionRequest,
	): Promise<Entry | undefined> {
		if (actionDefinition.name === "PackOnTray") {
			return handlePackOnTray.call(this, odataRequest);
		}
		fail(
			this,
			501,
			"EWM/NOT_IMPLEMENTED",
			`FunctionImport ${actionDefinition.name} not mocked`,
		);
	},
};

function isEdmInt16(value: number): boolean {
	return Number.isInteger(value) && value >= -32768 && value <= 32767;
}

/**
 * Moves one handling unit to a position on a destination frame.
 *
 * `TrayUUID` names the destination: the tray for a root-level pack, or
 * another box for a pack into that box. Both land on the same foreign key,
 * which is how the service models nesting in the first place.
 *
 * Rejects a pack into the unit itself or into one of its own descendants,
 * so a client bug cannot orphan a whole subtree from the tray.
 */
async function handlePackOnTray(
	this: ContainerHandler,
	odataRequest: FunctionRequest,
): Promise<Entry> {
	const huUuid = readParam(odataRequest, "HandlingUnitUUID");
	const trayUuid = readParam(odataRequest, "TrayUUID");
	const rawStartX = readParam(odataRequest, "StartPositionX");
	const rawStartY = readParam(odataRequest, "StartPositionY");
	const startX =
		rawStartX !== undefined && rawStartX.trim() !== "" ? Number(rawStartX) : Number.NaN;
	const startY =
		rawStartY !== undefined && rawStartY.trim() !== "" ? Number(rawStartY) : Number.NaN;
	if (!isEdmInt16(startX) || !isEdmInt16(startY)) {
		fail(this, 400, "EWM/PACK/002", `Invalid pack position (${rawStartX}, ${rawStartY})`);
	}

	const boxSet = await this.base.getEntityInterface("BoxSet");
	const boxes = await boxSet.fetchEntries({}, odataRequest);
	const box = boxes.find((entry) => entry.HandlingUnitUUID === huUuid);
	if (!box) {
		fail(this, 404, "EWM/404/001", `Handling unit ${huUuid} not found`);
	}

	if (!trayUuid) {
		fail(this, 404, "EWM/404/002", `Destination ${trayUuid} not found`);
	}
	if (!boxes.some((entry) => entry.HandlingUnitUUID === trayUuid)) {
		const trays = await this.base.getEntityInterface("TraySet");
		const [tray] = await trays.fetchEntries({ HandlingUnitUUID: trayUuid }, odataRequest);
		if (!tray) fail(this, 404, "EWM/404/002", `Destination ${trayUuid} not found`);
	}

	if (isSelfOrDescendant(boxes, trayUuid, huUuid)) {
		fail(
			this,
			400,
			"EWM/PACK/001",
			`Cannot pack handling unit ${huUuid} into itself or one of its own contents`,
		);
	}

	box.EWMHghstLvlHandlingUnitUUID = trayUuid;
	box.StartPositionX = startX;
	box.StartPositionY = startY;
	return box;
}

/**
 * Whether `candidateParent` is `huUuid` itself or sits anywhere below it.
 * Walks the foreign key upward; `seen` stops a chain that is already
 * cyclic from spinning forever.
 */
function isSelfOrDescendant(
	boxes: Entry[],
	candidateParent: string | undefined,
	huUuid: string | undefined,
): boolean {
	const seen = new Set<string>();
	let current = candidateParent;
	while (current && !seen.has(current)) {
		if (current === huUuid) return true;
		seen.add(current);
		current = boxes.find((entry) => entry.HandlingUnitUUID === current)
			?.EWMHghstLvlHandlingUnitUUID as string | undefined;
	}
	return false;
}
