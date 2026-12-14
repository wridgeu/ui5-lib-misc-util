import { parsePayload } from "./parsers";
import formatMessage from "sap/base/strings/formatMessage";
import DateFormat from "sap/ui/core/format/DateFormat";
import NumberFormat from "sap/ui/core/format/NumberFormat";
import type Message from "sap/ui/core/message/Message";

// UTC: false reads local fields, matching the GS1 symbol's local-time
// semantics. toISOString() would convert to UTC and shift the displayed
// day at boundaries.
const GS1_DATE_FORMAT = DateFormat.getDateInstance({ pattern: "yyyy-MM-dd", UTC: false });

/** Formats a decimal weight/measurement with 2 locale-aware fraction digits. */
export function decimal2(amount: number | string | null | undefined): string {
	if (amount === null || amount === undefined || amount === "") return "";
	const numeric = typeof amount === "string" ? Number.parseFloat(amount) : amount;
	if (!Number.isFinite(numeric)) return "";
	return NumberFormat.getFloatInstance({ minFractionDigits: 2, maxFractionDigits: 2 }).format(
		numeric,
	);
}

/**
 * View formatter for the GS1 parser's `parsedCodeItems[i].data` field.
 * The parser yields `string | number | Date` on a single binding path,
 * which rules out `sap.ui.model.type.Date` as a binding type; the `Date`
 * branch routes through `DateFormat` to keep the symbol's calendar day
 * intact.
 */
function gs1FieldValue(value: string | number | Date | null | undefined): string {
	if (value === null || value === undefined) return "";
	if (value instanceof Date) return GS1_DATE_FORMAT.format(value);
	return String(value);
}

/**
 * Locale-aware number-with-unit formatter for the EWM HU demo.
 *
 * Real EWM consumers in non-English locales expect locale-correct grouping
 * and decimal separators (e.g. "1.234,500 KG" in de-DE), so the demo binds
 * weight and quantity through NumberFormat instead of literal string
 * concatenation. NumberFormat picks up the current Localization locale
 * implicitly when no explicit locale argument is passed.
 */
export function quantityWithUnit(
	amount: number | string | null | undefined,
	unit: string | null | undefined,
): string {
	if (amount === null || amount === undefined || amount === "") return "";
	const numeric = typeof amount === "string" ? Number.parseFloat(amount) : amount;
	if (!Number.isFinite(numeric)) return "";
	const fmt = NumberFormat.getFloatInstance({ decimals: 3 });
	const cleanUnit = (unit ?? "").trim();
	const formatted = fmt.format(numeric);
	return cleanUnit ? `${formatted} ${cleanUnit}` : formatted;
}

/**
 * Maps an HU header's EWM lock flags onto the demo's EWM-status state
 * classes (see webapp/css/gridvis-ewm-status.css). Movement-blocked is
 * the strongest signal, then content-blocked, then closed, with the
 * default in-stock case last. Material (HandlingUnitTypeOfContent="1")
 * items short-circuit to "Material" before the lock flags are read.
 */
// #region doc:cellgrid-hu-state
function huState(
	typeOfContent: string | null | undefined,
	movementBlocked: boolean | null | undefined,
	contentBlocked: boolean | null | undefined,
	isClosed: boolean | null | undefined,
	inStock: boolean | null | undefined,
): string {
	if (typeOfContent === "1") return "Material";
	if (movementBlocked) return "MovementBlocked";
	if (contentBlocked) return "ContentBlocked";
	if (isClosed) return "Closed";
	if (inStock) return "InStock";
	return "";
}
// #endregion doc:cellgrid-hu-state

/**
 * HU-item tile formatters. Title, subtitle, and the movable-flag map all
 * branch on `HandlingUnitTypeOfContent` ("1" = material item, "2" = nested
 * HU) and the subtitle flows through `quantityWithUnit` for locale-aware
 * numbers. Grouped so a view can bind through a single `formatter.grid.huItem.*`
 * namespace and the related JSDoc stays adjacent.
 */
const huItem = {
	/**
	 * Tile title. Nested-HU items show the nested HU's external ID; material
	 * items show the material number. Real EWM tiles often show the material
	 * description as well; the demo keeps the tile compact and surfaces the
	 * description elsewhere (tooltip, side pane).
	 */
	title(
		typeOfContent: string | null | undefined,
		nestedExternalID: string | null | undefined,
		material: string | null | undefined,
	): string {
		if (typeOfContent === "2") return nestedExternalID ?? "";
		if (typeOfContent === "1") return material ?? "";
		return "";
	},

	/**
	 * Tile subtitle. Nested-HU items show their gross weight (read through
	 * the `_NestedHandlingUnit` navigation); material items show
	 * Quantity + UoM. Both flow through the locale-aware
	 * {@link quantityWithUnit}.
	 */
	subtitle(
		typeOfContent: string | null | undefined,
		nestedGrossWeight: number | string | null | undefined,
		nestedWeightUnit: string | null | undefined,
		quantity: number | string | null | undefined,
		quantityUnit: string | null | undefined,
	): string {
		if (typeOfContent === "2") return quantityWithUnit(nestedGrossWeight, nestedWeightUnit);
		if (typeOfContent === "1") return quantityWithUnit(quantity, quantityUnit);
		return "";
	},

	/**
	 * Tile-level movability, bound to both `movable` and `displaceable`:
	 * an EWM movement block pins the HU, so it neither moves nor is moved.
	 * Only nested-HU items can be blocked in this demo, mirroring real EWM
	 * where movement-block / content-block are header-level flags on the
	 * contained HU. Material items stay movable: the parent's content-block
	 * flag, if any, governs the collection's mutability at a higher level
	 * than the per-item drag.
	 */
	movable(
		typeOfContent: string | null | undefined,
		nestedMovementBlocked: boolean | null | undefined,
	): boolean {
		return !(typeOfContent === "2" && Boolean(nestedMovementBlocked));
	},
};

/**
 * The handling-unit tray service's `HandlingUnitOrientation` values, mapped
 * onto `CellGrid.rotation`.
 *
 * The field is `Edm.String(40)` whose `sap:label` reads "HU Identification"
 * and whose `sap:quickinfo` reads "Alternative Handling Unit
 * Identification", neither of which describes an orientation, so the field
 * looks overloaded and its real value domain is unconfirmed. The mock uses
 * the explicit set below; pointing it at the real one is a one-line change.
 */
// #region doc:cellgrid-tray-rotation
const TRAY_ORIENTATIONS: Record<string, number> = {
	ROT000: 0,
	ROT090: 90,
	ROT180: 180,
	ROT270: 270,
};

/**
 * Maps a tray orientation string to the degrees `CellGrid.rotation`
 * expects. An unknown or absent value reads as unrotated rather than
 * throwing, because a formatter runs with undefined inputs during binding
 * setup and a bad orientation should not cost the whole grid.
 */
function trayRotation(orientation: string | null | undefined): number {
	// Own keys only. The field is backend-supplied `Edm.String(40)`, so a
	// value like "toString" would otherwise resolve to the inherited
	// prototype member and reach a numeric property as a function.
	const key = orientation ?? "";
	return Object.hasOwn(TRAY_ORIENTATIONS, key) ? TRAY_ORIENTATIONS[key] : 0;
}
// #endregion doc:cellgrid-tray-rotation

const TASK_STATUS_STATES: Record<string, string> = {
	CONF: "Success",
	PART: "Warning",
	EXCP: "Error",
	OPEN: "Information",
};

/**
 * Pure XML formatters for the EWM Pick & Pack Workstation (`EwmPackstation.view.xml`
 * and `EwmPackstationCompartment.fragment.xml`), keeping multi-branch state/label
 * logic out of nested XML expression bindings.
 */
export const ewmPackstation = {
	/** Semantic ValueState for a Pick & Pack task status badge. */
	taskStatusState(status: string | null | undefined): string {
		const key = status ?? "";
		return Object.hasOwn(TASK_STATUS_STATES, key) ? TASK_STATUS_STATES[key] : "Information";
	},

	/** Semantic ValueState for a Pick & Pack task quantity indicator. */
	taskNumberState(status: string | null | undefined): string {
		if (status === "CONF") return "Success";
		if (status === "EXCP") return "Error";
		return "None";
	},

	/** Compact status text inside a Source HU `CompartmentGrid` tile. */
	compartmentStatusText(
		stockBlocked: boolean | null | undefined,
		product: string | null | undefined,
		taskId: string | null | undefined,
		packedQty: number | null | undefined,
		targetQty: number | null | undefined,
		uom: string | null | undefined,
		blockedText: string | null | undefined,
		emptyText: string | null | undefined,
		otherWoText: string | null | undefined,
	): string {
		if (stockBlocked) return blockedText ?? "";
		if (!product) return emptyText ?? "";
		if (!taskId) return otherWoText ?? "";
		return `${packedQty ?? 0}/${targetQty ?? 0} ${uom ?? ""}`.trim();
	},

	/** Semantic ValueState for a Source HU `CompartmentGrid` tile badge. */
	compartmentStatusState(
		stockBlocked: boolean | null | undefined,
		taskStatus: string | null | undefined,
		taskId: string | null | undefined,
	): string {
		if (stockBlocked || taskStatus === "EXCP") return "Error";
		if (taskStatus === "CONF") return "Success";
		if (taskId) return "Information";
		return "None";
	},

	/** Whether Source HU compartments can currently be dragged into the Shipping HU. */
	canDragTransfer(
		activeShipHu: unknown,
		isClosed: boolean | null | undefined,
		destViewMode: string | null | undefined,
	): boolean {
		return Boolean(activeShipHu) && !isClosed && destViewMode === "layout";
	},

	/** DOM attribute value ("true" | "false") for `data-dnd-ready` on the Source HU grid. */
	dragReadyAttr(
		activeShipHu: unknown,
		isClosed: boolean | null | undefined,
		destViewMode: string | null | undefined,
	): string {
		return ewmPackstation.canDragTransfer(activeShipHu, isClosed, destViewMode)
			? "true"
			: "false";
	},

	/** Whether Partial Removal should be available (requires at least 2 remaining units). */
	canPartialTransfer(maxQty: number | null | undefined): boolean {
		return typeof maxQty === "number" && maxQty > 1;
	},

	/** True when the transfer dialog is in Partial Removal mode. */
	isPartialTransferMode(mode: string | null | undefined): boolean {
		return mode === "partial";
	},

	/** Whether the drag-and-drop transfer dialog confirm button should be enabled. */
	isTransferConfirmEnabled(
		busy: boolean | null | undefined,
		qty: number | null | undefined,
		maxQty: number | null | undefined,
	): boolean {
		return (
			!busy &&
			typeof qty === "number" &&
			typeof maxQty === "number" &&
			Number.isInteger(qty) &&
			qty >= 1 &&
			qty <= maxQty
		);
	},
};

/**
 * Pure XML formatters for the 1×N Virtual Pick/Put Light Bar recipe
 * (`GridvisCompartmentGrid.view.xml` and `CompartmentGridLightBarSlot.fragment.xml`).
 */
export const lightBar = {
	/** True when a slot is actively illuminated for an operator. */
	isActive(state: string | null | undefined): boolean {
		return state === "lightbar-opA" || state === "lightbar-opB";
	},

	/** True when a slot's put has been confirmed. */
	isDone(state: string | null | undefined): boolean {
		return state === "lightbar-done";
	},

	/** True when a slot is assigned to an operator. */
	hasOperator(operator: string | null | undefined): boolean {
		return operator === "opA" || operator === "opB";
	},

	/** Operator badge text derived from the domain operator key. */
	operatorTag(operator: string | null | undefined): string {
		if (operator === "opA") return "OP-A";
		if (operator === "opB") return "OP-B";
		return "";
	},

	/** Semantic ValueState for an operator badge and quantity cue. */
	operatorState(operator: string | null | undefined): string {
		if (operator === "opA") return "Information";
		if (operator === "opB") return "Warning";
		return "None";
	},

	/** High-contrast quantity cue (`×4`) for an illuminated slot. */
	quantityCue(qty: number | null | undefined): string {
		return typeof qty === "number" && qty > 0 ? `×${qty}` : "";
	},

	/** Emphasizes `Next Put Step` once all active puts for the current step are confirmed. */
	nextStepButtonType(instructionState: string | null | undefined): string {
		return instructionState === "Success" ? "Emphasized" : "Default";
	},

	/** Formats the light bar station header with 1-based step progress. */
	stationStepText(
		template: string | null | undefined,
		baseTitle: string | null | undefined,
		step: number | null | undefined,
		totalSteps: number | null | undefined,
	): string {
		return formatMessage(template ?? "{0} · Step {1} / {2}", [
			baseTitle ?? "",
			(step ?? 0) + 1,
			totalSteps ?? 1,
		]);
	},
};

/**
 * Pure XML formatters for the SSCC / Shipping Label preview recipe (`Barcode.view.xml`).
 */
export const barcodeLabel = {
	/** True when a non-blank text value should render its label block. */
	hasText(value: string | null | undefined): boolean {
		return Boolean(value?.trim());
	},

	/** Display badge text for the selected thermal label stock format. */
	formatLabel(
		format: string | null | undefined,
		label4x6: string | null | undefined,
		labelA6: string | null | undefined,
	): string {
		return format === "A6" ? (labelA6 ?? "A6") : (label4x6 ?? "4×6 in");
	},

	/** Input ValueState derived from the raw SSCC value and latest barcode encoding error. */
	ssccValueState(sscc: string | null | undefined, ssccError: string | null | undefined): string {
		if (!sscc?.trim()) return "Warning";
		if (ssccError) return "Error";
		return "None";
	},

	/** Input ValueStateText derived from the raw SSCC value, error message, and required hint. */
	ssccValueStateText(
		sscc: string | null | undefined,
		ssccError: string | null | undefined,
		requiredText: string | null | undefined,
	): string {
		if (!sscc?.trim()) return requiredText ?? "";
		return ssccError ?? "";
	},

	/** True when SSCC-18 is non-blank and has no encoding error. */
	isExportable(sscc: string | null | undefined, ssccError: string | null | undefined): boolean {
		return Boolean(sscc?.trim()) && !ssccError;
	},
};

/** Message types by descending severity, with the Fiori message button type and icon for each. */
const MESSAGE_SEVERITY = [
	["Error", "Negative", "sap-icon://error"],
	["Warning", "Critical", "sap-icon://alert"],
	["Success", "Success", "sap-icon://sys-enter-2"],
] as const;

function highestSeverity(messages: Message[] | null | undefined) {
	return MESSAGE_SEVERITY.find(([type]) => messages?.some((m) => m.getType() === type));
}

/** Fiori message button: the most severe message picks the button type. */
function messageButtonType(messages: Message[] | null | undefined): string {
	return highestSeverity(messages)?.[1] ?? "Neutral";
}

/** Fiori message button: the most severe message picks the icon. */
function messageButtonIcon(messages: Message[] | null | undefined): string {
	return highestSeverity(messages)?.[2] ?? "sap-icon://information";
}

function lastEvent(log?: string): string {
	return log?.split("\n", 1)[0] ?? "";
}

/** "Title (key)" for a known key, the bare key otherwise, `noneText` when nothing is selected. */
function selectedCompartment(
	key?: string,
	noneText?: string,
	items?: { key?: string; huident?: string; title?: string }[],
): string {
	if (!key) return noneText ?? "";
	const title = items?.find((i) => (i.key ?? i.huident) === key)?.title;
	return title && title !== key ? `${title} (${key})` : key;
}

/**
 * Quotes a log value so whitespace-only differences between the raw and
 * parsed value are visible; an empty string reads "(empty)".
 */
function visibleWhitespace(value: string | null | undefined): string {
	return value ? JSON.stringify(value) : "(empty)";
}

function formatActionWire(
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

function formatWirePreview(usePcp: boolean, action: string, payload: string): string {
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

function messageCount(messages: Message[] | null | undefined): string {
	return messages?.length ? String(messages.length) : "";
}

export const grid = { huItem, huState, trayRotation, lastEvent, selectedCompartment };

export const messaging = { messageButtonIcon, messageButtonType, messageCount };

export const scanner = { gs1FieldValue, visibleWhitespace };

export const websocket = { formatActionWire, formatWirePreview };
