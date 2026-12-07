import { all, disabled, enabled, hidden, type Rule } from "ui5/misc/util/actions/ActionState";
import { can, next, type StateMachine } from "ui5/misc/util/actions/StateMachine";

/**
 * Packing station: pure rules and state updates for the ActionState demo. No UI5 controls,
 * no models; the controller wires these to the view and the unit test checks them as
 * decision tables.
 */

export type PackingStep = "noHu" | "packing" | "closed";
export type PackingAction = "openHu" | "packItem" | "weighHu" | "closeHu" | "printLabel";

export type PackingState = {
	step: PackingStep;
	packagingType: "BOX" | "CRATE";
	deliveryType: "STANDARD" | "EXPRESS";
	itemsOpen: number;
	itemsPacked: number;
	weighed: boolean;
	/** Fixed for the session (station hardware), so it may hide an action. */
	stationHasPrinter: boolean;
};

export const DELIVERY_ITEMS = 4;

export const initialPackingState: PackingState = {
	step: "noHu",
	packagingType: "BOX",
	deliveryType: "STANDARD",
	itemsOpen: DELIVERY_ITEMS,
	itemsPacked: 0,
	weighed: false,
	stationHasPrinter: true,
};

/** Which step accepts which action. Conditions on data (weight, counts) live in the rules. */
// #region doc:actions-machine
export const packingMachine: StateMachine<PackingStep, PackingAction> = {
	noHu: { openHu: "packing" },
	packing: { packItem: "packing", weighHu: "packing", closeHu: "closed" },
	closed: { openHu: "packing", printLabel: "closed" },
};

function inStep(action: PackingAction, reason: string): Rule<PackingState> {
	return (s) => (can(packingMachine, s.step, action) ? enabled() : disabled(reason));
}
// #endregion doc:actions-machine

const itemsLeft: Rule<PackingState> = (s) =>
	s.itemsOpen > 0 ? enabled() : disabled("actions.reason.deliveryPacked");

/** Outside the packing step, a fully packed delivery leaves nothing to weigh or close. */
const deliveryOpen: Rule<PackingState> = (s) =>
	s.step !== "packing" && s.itemsOpen === 0
		? disabled("actions.reason.deliveryPacked")
		: enabled();

export const packingRules: Record<PackingAction, Rule<PackingState>> = {
	openHu: all(inStep("openHu", "actions.reason.huAlreadyOpen"), itemsLeft),
	packItem: all(itemsLeft, inStep("packItem", "actions.reason.openHuFirst")),
	weighHu: all(deliveryOpen, inStep("weighHu", "actions.reason.openHuFirst"), (s) =>
		s.packagingType === "CRATE" ? enabled() : disabled("actions.reason.noWeighingForBox"),
	),
	closeHu: all(
		deliveryOpen,
		inStep("closeHu", "actions.reason.openHuFirst"),
		(s) => (s.itemsPacked > 0 ? enabled() : disabled("actions.reason.huEmpty")),
		(s) =>
			s.deliveryType === "EXPRESS" && s.itemsOpen > 0
				? disabled("actions.reason.expressPackAll")
				: enabled(),
		(s) =>
			s.packagingType === "CRATE" && !s.weighed
				? disabled("actions.reason.weighCrateFirst")
				: enabled(),
	),
	printLabel: all(
		(s) => (s.stationHasPrinter ? enabled() : hidden()),
		inStep("printLabel", "actions.reason.closeHuFirst"),
	),
};

/** Finalizing action: stays pressable while disabled and explains why on press. */
export const explainWhenDisabled: PackingAction[] = ["closeHu"];

/**
 * What an action changes, as a partial state (like a Redux reducer, but returning a patch).
 * Called only after the rule allowed the action. The scenario panel is read-only while an
 * action runs, so nothing outside `execute()` moves the step in between and `next` does not
 * throw here.
 */
export function applyPackingAction(action: PackingAction, s: PackingState): Partial<PackingState> {
	switch (action) {
		case "openHu":
			return { step: next(packingMachine, s.step, action), itemsPacked: 0, weighed: false };
		case "packItem":
			// A new item changes the weight, so a crate has to be weighed again.
			return { itemsOpen: s.itemsOpen - 1, itemsPacked: s.itemsPacked + 1, weighed: false };
		case "weighHu":
			return { weighed: true };
		case "closeHu":
			return { step: next(packingMachine, s.step, action) };
		case "printLabel":
			return {};
	}
}
