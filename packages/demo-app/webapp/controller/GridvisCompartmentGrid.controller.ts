import type { CheckBox$SelectEvent } from "sap/m/CheckBox";
import type Input from "sap/m/Input";
import type { InputBase$ChangeEvent } from "sap/m/InputBase";
import MessageToast from "sap/m/MessageToast";
import type { SegmentedButton$SelectionChangeEvent } from "sap/m/SegmentedButton";
import type { Select$ChangeEvent } from "sap/m/Select";
import DataType from "sap/ui/base/DataType";
import type Control from "sap/ui/core/Control";
import { InvisibleMessageMode, ValueState } from "sap/ui/core/library";
import JSONModel from "sap/ui/model/json/JSONModel";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import type { CompartmentGrid$ItemPressEvent } from "ui5/misc/util/spatial/compartmentgrid/CompartmentGrid";
import { DEFAULT_ITEMS, SCENARIOS } from "../model/compartmentScenarios";
import { lightBar as lightBarFormatter } from "../model/formatter";
import BaseController from "./BaseController";

type LightBarMode = "opA" | "opB" | "both";
type LightBarOperator = "opA" | "opB" | "";

interface LightBarSlotData {
	key: string;
	logPos: number;
	slotLabel: string;
	toteId: string;
	state: string;
	operator: LightBarOperator;
	qty: number;
}

interface LightBarAssignment {
	slotIndex: number;
	qty: number;
}

interface LightBarStep {
	opA: LightBarAssignment;
	opB: LightBarAssignment;
}

const LIGHTBAR_SLOT_COUNT = 5;

const LIGHTBAR_OPERATOR_STATE: Readonly<Record<Exclude<LightBarOperator, "">, string>> = {
	opA: "lightbar-opA",
	opB: "lightbar-opB",
};

/**
 * Controller for the CompartmentGrid demo page. The view ships three variants on one
 * page: a generic playground, an EWM-flavoured variant demonstrating the content
 * aggregation slot, and a 1xN virtual pick/put light bar strip.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisCompartmentGrid extends BaseController<
	TypedJSONModel<typeof GridvisCompartmentGrid.PLAYGROUND_DEFAULTS>
> {
	private static readonly PLAYGROUND_DEFAULTS = {
		title: "HU-001",
		subtitle: "",
		headerTextAlign: "Begin",
		vetoSelection: false,
		scenario: "0",
		columns: 2,
		rows: 2,
		startCorner: "TopLeft",
		cornerShape: "Rounded",
		// Shared by the generic and the EWM grid, so sizing effects show on both.
		width: "30rem",
		height: "20rem",
		themed: false,
		selectedKey: "",
		eventLog: "",
	};

	public onInit(): void {
		const playgroundModel = new TypedJSONModel({
			...GridvisCompartmentGrid.PLAYGROUND_DEFAULTS,
		});
		this.getView()!.setModel(playgroundModel, "playground");

		const compartmentGridModel = new JSONModel({
			items: DEFAULT_ITEMS,
		});
		this.getView()!.setModel(compartmentGridModel, "compartmentgrid");

		const shortcutsModel = new JSONModel([
			{
				keys: "<span><kbd>Arrow</kbd> keys</span>",
				description: "Navigate between items",
			},
			{
				keys: "<span><kbd>Enter</kbd> / <kbd>Space</kbd></span>",
				description: "Press focused item",
			},
			{
				keys: "<span><kbd>Enter</kbd> / <kbd>Space</kbd> on the selected item</span>",
				description: "Deselect it",
			},
			{
				keys: "<span><kbd>Home</kbd> / <kbd>End</kbd></span>",
				description: "Jump to first / last item",
			},
		]);
		this.getView()!.setModel(shortcutsModel, "shortcuts");

		this._setupEwmModel();
		this._setupLightBarModel();
	}

	public override onExit(): void {
		this._lightBarModel?.destroy();
	}

	public onScenarioChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey();
		const idx = Number.parseInt(key, 10);
		if (Number.isNaN(idx) || idx < 0 || idx >= SCENARIOS.length) return;

		const scenario = SCENARIOS[idx];
		const playgroundModel = this.playground();
		playgroundModel.setProperty("/columns", scenario.columns);
		playgroundModel.setProperty("/rows", scenario.rows);
		playgroundModel.setProperty("/selectedKey", "");

		const compartmentGridModel = this.getView()!.getModel("compartmentgrid") as JSONModel;
		compartmentGridModel.setProperty("/items", scenario.items);

		this.logEvent(`Scenario changed to: ${scenario.name}`);
	}

	public onResetToDefaults(): void {
		const playgroundModel = this.playground();
		playgroundModel.setData({ ...GridvisCompartmentGrid.PLAYGROUND_DEFAULTS }, true);

		const compartmentGridModel = this.getView()!.getModel("compartmentgrid") as JSONModel;
		compartmentGridModel.setProperty("/items", DEFAULT_ITEMS);

		(this.getView()!.getModel("ewm") as JSONModel).setProperty("/selectedKey", "");

		for (const id of ["demo-compartmentgrid-generic", "demo-compartmentgrid-ewm"]) {
			(this.byId(id) as Control | undefined)?.removeStyleClass("demoCompartmentGridThemed");
		}

		this.logEvent("Playground reset to defaults");
	}

	public onCornerShapeChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		this.logEvent(`Corner shape changed to: ${selectedItem.getKey()}`);
	}

	/** Writes a valid CSS size to the model; flags anything else instead of letting the grid setter throw. */
	public onSizeChange(event: InputBase$ChangeEvent): void {
		const input = event.getSource<Input>();
		const value = (event.getParameter("value") ?? "").trim();
		const path = input.getBindingPath("value");
		if (
			(path === "/width" || path === "/height") &&
			DataType.getType("sap.ui.core.CSSSize")?.isValid(value)
		) {
			this.playground().setProperty(path, value);
			input.setValueState("None");
		} else {
			input.setValueState("Error");
		}
	}

	public onWidthPresetChange(event: SegmentedButton$SelectionChangeEvent): void {
		const key = event.getParameter("item")?.getKey();
		const widthInput = this.byId("compartmentGridWidthInput") as Input | undefined;
		if (!widthInput) return;
		widthInput.setValueState("None");
		if (key) {
			widthInput.setValue(key);
		}
	}

	public onThemedToggle(event: CheckBox$SelectEvent): void {
		const selected = event.getParameter("selected") ?? false;
		for (const id of ["demo-compartmentgrid-generic", "demo-compartmentgrid-ewm"]) {
			(this.byId(id) as Control | undefined)?.toggleStyleClass(
				"demoCompartmentGridThemed",
				selected,
			);
		}
	}

	/** "Title (key)" for a known key, the bare key otherwise, `noneText` when nothing is selected. */
	public formatSelected(
		key?: string,
		noneText?: string,
		items?: { key?: string; huident?: string; title?: string }[],
	): string {
		if (!key) return noneText ?? "";
		const title = items?.find((i) => (i.key ?? i.huident) === key)?.title;
		return title && title !== key ? `${title} (${key})` : key;
	}

	// #region doc:compartmentgrid-item-press
	public onItemPress(event: CompartmentGrid$ItemPressEvent): void {
		const key = event.getParameter("key");
		const item = event.getParameter("item");
		const playgroundModel = this.playground();
		if (playgroundModel.getProperty("/vetoSelection") && item?.getState() === "error") {
			event.preventDefault();
			this.logEvent(`Item press vetoed: ${key} (state error)`);
			return;
		}
		const selectionChanged = event.getParameter("selectionChanged");
		const previousSelectedKey = event.getParameter("previousSelectedKey");
		const label = item?.getTitle() || key;
		const isToggleOff = key === previousSelectedKey;
		MessageToast.show(isToggleOff ? `Deselected ${label}` : `Selected ${label}`);
		const entry = [`Item pressed: ${label === key ? key : `${label} (${key})`}`];
		if (previousSelectedKey) entry.push(`previous selection: ${previousSelectedKey}`);
		if (!selectionChanged) entry.push("selection unchanged");
		this.logEvent(entry.join(", "));
	}
	// #endregion doc:compartmentgrid-item-press

	private readonly _ewmItems = [
		{
			huident: "HU-A1",
			logPos: 11,
			columnSpan: 2,
			rowSpan: 1,
			state: "",
			matnr: "MAT-100",
			description: "Component body",
			batch: "B-0042",
			quantity: 20,
			uom: "PC",
			sled: "2026-08-01",
		},
		{
			huident: "HU-B1",
			logPos: 21,
			columnSpan: 1,
			rowSpan: 1,
			state: "warning",
			matnr: "MAT-101",
			description: "Seal ring",
			batch: "B-0043",
			quantity: 100,
			uom: "PC",
			sled: "2026-06-15",
		},
		{
			huident: "HU-B2",
			logPos: 22,
			columnSpan: 1,
			rowSpan: 1,
			state: "",
			matnr: "MAT-102",
			description: "Bolt set",
			batch: "B-0043",
			quantity: 50,
			uom: "PC",
			sled: "2026-09-10",
		},
	];

	private _setupEwmModel(): void {
		const ewm = new JSONModel({
			huident: "HU-TOP-001",
			columns: 2,
			rows: 2,
			selectedKey: "",
			items: this._ewmItems,
		});
		this.getView()!.setModel(ewm, "ewm");
	}

	public onSimulatePickTarget(): void {
		const ewm = this.getView()!.getModel("ewm") as JSONModel;
		const keys = this._ewmItems.map((s) => s.huident);
		const current = ewm.getProperty("/selectedKey") as string;
		const next = keys[(keys.indexOf(current) + 1) % keys.length];
		ewm.setProperty("/selectedKey", next);
		this.logEvent(`EWM pick target simulated: ${next}`);
	}

	private static readonly LIGHTBAR_STEPS: readonly LightBarStep[] = [
		{ opA: { slotIndex: 2, qty: 4 }, opB: { slotIndex: 4, qty: 3 } },
		{ opA: { slotIndex: 0, qty: 2 }, opB: { slotIndex: 2, qty: 5 } },
		{ opA: { slotIndex: 4, qty: 6 }, opB: { slotIndex: 1, qty: 2 } },
		{ opA: { slotIndex: 1, qty: 3 }, opB: { slotIndex: 3, qty: 4 } },
		{ opA: { slotIndex: 3, qty: 1 }, opB: { slotIndex: 0, qty: 1 } },
	];

	private _lightBarModel!: JSONModel;
	private _lightBarConfirmedA = false;
	private _lightBarConfirmedB = false;

	private _setupLightBarModel(): void {
		const initialSlots: LightBarSlotData[] = Array.from(
			{ length: LIGHTBAR_SLOT_COUNT },
			(_, idx) => ({
				key: `SLOT-${idx + 1}`,
				logPos: 11 + idx,
				slotLabel: `Slot ${idx + 1}`,
				toteId: `TOTE-10${idx + 1}`,
				state: "lightbar-dim",
				operator: "",
				qty: 0,
			}),
		);
		this._lightBarModel = new JSONModel({
			columns: LIGHTBAR_SLOT_COUNT,
			mode: "opA" as LightBarMode,
			step: 0,
			totalSteps: GridvisCompartmentGrid.LIGHTBAR_STEPS.length,
			instruction: "",
			instructionState: ValueState.Information,
			slots: initialSlots,
		});
		this.getView()!.setModel(this._lightBarModel, "lightBar");
		this._applyLightBarState("opA", 0);
	}

	public onLightBarModeChange(event: SegmentedButton$SelectionChangeEvent): void {
		const mode = (event.getParameter("item")?.getKey() ?? "opA") as LightBarMode;
		const step = this._lightBarModel.getProperty("/step") as number;
		this._applyLightBarState(mode, step);
		this.announce(
			this._lightBarModel.getProperty("/instruction") as string,
			InvisibleMessageMode.Polite,
		);
		this.logEvent(`Light bar operator mode: ${mode}`);
	}

	public onLightBarNextStep(): void {
		const mode = this._lightBarModel.getProperty("/mode") as LightBarMode;
		const nextStep =
			((this._lightBarModel.getProperty("/step") as number) + 1) %
			GridvisCompartmentGrid.LIGHTBAR_STEPS.length;
		this._lightBarConfirmedA = false;
		this._lightBarConfirmedB = false;
		this._applyLightBarState(mode, nextStep);
		this.announce(
			this._lightBarModel.getProperty("/instruction") as string,
			InvisibleMessageMode.Polite,
		);
		this.logEvent(`Light bar advanced to step ${nextStep + 1}`);
	}

	public onLightBarReset(): void {
		const mode = this._lightBarModel.getProperty("/mode") as LightBarMode;
		this._lightBarConfirmedA = false;
		this._lightBarConfirmedB = false;
		this._applyLightBarState(mode, 0);
		this.announce(
			`Light bar reset. ${this._lightBarModel.getProperty("/instruction") as string}`,
			InvisibleMessageMode.Polite,
		);
		this.logEvent("Light bar strip reset");
	}

	// #region doc:compartmentgrid-lightbar-press
	public onLightBarItemPress(event: CompartmentGrid$ItemPressEvent): void {
		const key = event.getParameter("key");
		const slots = this._lightBarModel.getProperty("/slots") as LightBarSlotData[];
		const index = slots.findIndex((slot) => slot.key === key);
		if (index < 0) return;

		const slot = slots[index];
		if (slot.state === "lightbar-done") {
			const msg = `${slot.slotLabel} is already confirmed`;
			MessageToast.show(msg);
			this.announce(msg, InvisibleMessageMode.Polite);
			return;
		}
		if (!slot.operator) {
			const msg = `${slot.slotLabel} is not active`;
			MessageToast.show(msg);
			this.announce(msg, InvisibleMessageMode.Assertive);
			return;
		}

		if (slot.operator === "opA") this._lightBarConfirmedA = true;
		if (slot.operator === "opB") this._lightBarConfirmedB = true;

		// Update the leaf property in place so UI5 keeps the DOM element and keyboard focus intact.
		this._lightBarModel.setProperty(`/slots/${index}/state`, "lightbar-done");
		this._syncLightBarInstruction();

		const operatorTag = lightBarFormatter.operatorTag(slot.operator);
		const toast = `${operatorTag} confirmed: ${slot.qty} into ${slot.slotLabel}`;
		const announcement =
			this._lightBarModel.getProperty("/instructionState") === ValueState.Success
				? `${toast}. ${this._lightBarModel.getProperty("/instruction") as string}`
				: toast;
		MessageToast.show(toast);
		this.announce(announcement, InvisibleMessageMode.Polite);
		this.logEvent(`Light bar confirmed: ${slot.slotLabel} (${operatorTag}, ×${slot.qty})`);
	}
	// #endregion doc:compartmentgrid-lightbar-press

	private _applyLightBarState(mode: LightBarMode, step: number): void {
		const { opA, opB } = GridvisCompartmentGrid.LIGHTBAR_STEPS[step];
		const showA = mode === "opA" || mode === "both";
		const showB = mode === "opB" || mode === "both";
		const slots = this._lightBarModel.getProperty("/slots") as LightBarSlotData[];

		slots.forEach((_, idx) => {
			const operator: LightBarOperator =
				showA && idx === opA.slotIndex
					? "opA"
					: showB && idx === opB.slotIndex
						? "opB"
						: "";
			const base = `/slots/${idx}`;
			if (operator) {
				const done =
					operator === "opA" ? this._lightBarConfirmedA : this._lightBarConfirmedB;
				const qty = operator === "opA" ? opA.qty : opB.qty;
				this._lightBarModel.setProperty(
					`${base}/state`,
					done ? "lightbar-done" : LIGHTBAR_OPERATOR_STATE[operator],
				);
				this._lightBarModel.setProperty(`${base}/operator`, operator);
				this._lightBarModel.setProperty(`${base}/qty`, qty);
			} else {
				this._lightBarModel.setProperty(`${base}/state`, "lightbar-dim");
				this._lightBarModel.setProperty(`${base}/operator`, "");
				this._lightBarModel.setProperty(`${base}/qty`, 0);
			}
		});

		this._lightBarModel.setProperty("/mode", mode);
		this._lightBarModel.setProperty("/step", step);
		this._syncLightBarInstruction();
	}

	private _syncLightBarInstruction(): void {
		const slots = this._lightBarModel.getProperty("/slots") as LightBarSlotData[];
		const active = slots.filter((s) => lightBarFormatter.isActive(s.state));
		if (active.length === 0) {
			this._lightBarModel.setProperty(
				"/instruction",
				"All active puts confirmed · Ready for next step",
			);
			this._lightBarModel.setProperty("/instructionState", ValueState.Success);
			return;
		}
		const text = active
			.map(
				(s) =>
					`${lightBarFormatter.operatorTag(s.operator)}: Put ${s.qty} into ${s.slotLabel}`,
			)
			.join(" · ");
		this._lightBarModel.setProperty("/instruction", text);
		this._lightBarModel.setProperty("/instructionState", ValueState.Information);
	}
}
