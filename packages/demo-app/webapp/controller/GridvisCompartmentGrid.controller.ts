import MessageToast from "sap/m/MessageToast";
import type { CheckBox$SelectEvent } from "sap/m/CheckBox";
import type { Select$ChangeEvent } from "sap/m/Select";
import type { SegmentedButton$SelectionChangeEvent } from "sap/m/SegmentedButton";
import type Input from "sap/m/Input";
import type { InputBase$ChangeEvent } from "sap/m/InputBase";
import DataType from "sap/ui/base/DataType";
import type Control from "sap/ui/core/Control";
import { InvisibleMessageMode, ValueState } from "sap/ui/core/library";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { CompartmentGrid$ItemPressEvent } from "ui5/misc/util/spatial/compartmentgrid/CompartmentGrid";
import BaseController from "./BaseController";

interface CompartmentGridItemData {
	key: string;
	logPos: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
	subtitle: string;
	state: string;
}

interface CompartmentGridScenario {
	name: string;
	columns: number;
	rows: number;
	items: CompartmentGridItemData[];
}

type LightBarMode = "opA" | "opB" | "both";
type LightBarOperator = "opA" | "opB" | "";

interface LightBarSlotData {
	key: string;
	logPos: number;
	slotLabel: string;
	toteId: string;
	state: string;
	operator: LightBarOperator;
	operatorTag: string;
	operatorState: ValueState;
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

const LIGHTBAR_OPERATOR_META: Readonly<
	Record<Exclude<LightBarOperator, "">, { state: string; tag: string; valueState: ValueState }>
> = {
	opA: { state: "lightbar-opA", tag: "OP-A", valueState: ValueState.Information },
	opB: { state: "lightbar-opB", tag: "OP-B", valueState: ValueState.Warning },
};

/**
 * Controller for the CompartmentGrid demo page. The view ships three variants on one
 * page: a generic playground, an EWM-flavoured variant demonstrating the content
 * aggregation slot, and a 1xN virtual pick/put light bar strip.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisCompartmentGrid extends BaseController {
	private static readonly DEFAULT_ITEMS: CompartmentGridItemData[] = [
		{
			key: "A",
			logPos: 11,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin A",
			subtitle: "Picked",
			state: "success",
		},
		{
			key: "B",
			logPos: 12,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin B",
			subtitle: "Empty",
			state: "",
		},
		{
			key: "C",
			logPos: 21,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin C",
			subtitle: "Reserved",
			state: "warning",
		},
		{
			key: "D",
			logPos: 22,
			columnSpan: 1,
			rowSpan: 1,
			title: "Bin D",
			subtitle: "Empty",
			state: "",
		},
	];

	private static readonly SCENARIOS: CompartmentGridScenario[] = [
		{
			name: "Default 2x2 with states",
			columns: 2,
			rows: 2,
			items: GridvisCompartmentGrid.DEFAULT_ITEMS,
		},
		{
			name: "3x3 plain",
			columns: 3,
			rows: 3,
			items: (() => {
				const rowLabels = ["A", "B", "C"];
				const segs: CompartmentGridItemData[] = [];
				for (let r = 1; r <= 3; r++) {
					for (let c = 1; c <= 3; c++) {
						segs.push({
							key: `${r}-${c}`,
							logPos: r * 10 + c,
							columnSpan: 1,
							rowSpan: 1,
							title: `${rowLabels[r - 1]}${c}`,
							subtitle: "",
							state: "",
						});
					}
				}
				return segs;
			})(),
		},
		{
			name: "Spanning top row",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "top",
					logPos: 11,
					columnSpan: 2,
					rowSpan: 1,
					title: "Wide top",
					subtitle: "Spans 2 columns",
					state: "success",
				},
				{
					key: "bl",
					logPos: 21,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin A",
					subtitle: "Empty",
					state: "",
				},
				{
					key: "br",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin B",
					subtitle: "Reserved",
					state: "warning",
				},
			],
		},
		{
			name: "Mixed states",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "s1",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 1",
					subtitle: "Picked",
					state: "success",
				},
				{
					key: "s2",
					logPos: 12,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 2",
					subtitle: "Near expiry",
					state: "warning",
				},
				{
					key: "s3",
					logPos: 21,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 3",
					subtitle: "Damaged",
					state: "error",
				},
				{
					key: "s4",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 4",
					subtitle: "In transit",
					state: "information",
				},
			],
		},
		{
			name: "Sparse (placeholders visible)",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "sp1",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "HU-A",
					subtitle: "Occupied",
					state: "success",
				},
				{
					key: "sp2",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "HU-D",
					subtitle: "Warning",
					state: "warning",
				},
			],
		},
		{
			name: "Custom states",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "c1",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 1",
					subtitle: "picked",
					state: "picked",
				},
				{
					key: "c2",
					logPos: 12,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 2",
					subtitle: "no CSS rule",
					state: "unstyled",
				},
				{
					key: "c3",
					logPos: 21,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 3",
					subtitle: "success",
					state: "success",
				},
				{
					key: "c4",
					logPos: 22,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bin 4",
					subtitle: "",
					state: "",
				},
			],
		},
		{
			name: "Bad data (see console)",
			columns: 2,
			rows: 2,
			items: [
				{
					key: "b1",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "Valid",
					subtitle: "11",
					state: "success",
				},
				{
					key: "b2",
					logPos: 11,
					columnSpan: 1,
					rowSpan: 1,
					title: "Overlap",
					subtitle: "also 11",
					state: "warning",
				},
				{
					key: "b3",
					logPos: 5,
					columnSpan: 1,
					rowSpan: 1,
					title: "Bad logPos",
					subtitle: "5",
					state: "error",
				},
				{
					key: "b4",
					logPos: 99,
					columnSpan: 1,
					rowSpan: 1,
					title: "Out of range",
					subtitle: "99",
					state: "error",
				},
			],
		},
		{
			name: "Tall and wide (arrow navigation)",
			columns: 3,
			rows: 3,
			items: [
				{
					key: "t1",
					logPos: 11,
					columnSpan: 2,
					rowSpan: 2,
					title: "2x2",
					subtitle: "",
					state: "success",
				},
				{
					key: "t2",
					logPos: 13,
					columnSpan: 1,
					rowSpan: 2,
					title: "Tall",
					subtitle: "rowSpan 2",
					state: "information",
				},
				{
					key: "t3",
					logPos: 31,
					columnSpan: 1,
					rowSpan: 1,
					title: "C1",
					subtitle: "",
					state: "",
				},
				{
					key: "t4",
					logPos: 32,
					columnSpan: 1,
					rowSpan: 1,
					title: "C2",
					subtitle: "",
					state: "",
				},
				{
					key: "t5",
					logPos: 33,
					columnSpan: 1,
					rowSpan: 1,
					title: "C3",
					subtitle: "",
					state: "",
				},
			],
		},
	];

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
		const playgroundModel = new JSONModel({ ...GridvisCompartmentGrid.PLAYGROUND_DEFAULTS });
		this.getView()!.setModel(playgroundModel, "playground");

		const compartmentGridModel = new JSONModel({
			items: GridvisCompartmentGrid.DEFAULT_ITEMS,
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

	public onScenarioChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey();
		const idx = Number.parseInt(key, 10);
		if (Number.isNaN(idx) || idx < 0 || idx >= GridvisCompartmentGrid.SCENARIOS.length) return;

		const scenario = GridvisCompartmentGrid.SCENARIOS[idx];
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/columns", scenario.columns);
		playgroundModel.setProperty("/rows", scenario.rows);
		playgroundModel.setProperty("/selectedKey", "");

		const compartmentGridModel = this.getView()!.getModel("compartmentgrid") as JSONModel;
		compartmentGridModel.setProperty("/items", scenario.items);

		this.logEvent(`Scenario changed to: ${scenario.name}`);
	}

	public onResetToDefaults(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setData({ ...GridvisCompartmentGrid.PLAYGROUND_DEFAULTS }, true);

		const compartmentGridModel = this.getView()!.getModel("compartmentgrid") as JSONModel;
		compartmentGridModel.setProperty("/items", GridvisCompartmentGrid.DEFAULT_ITEMS);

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
		if (DataType.getType("sap.ui.core.CSSSize")?.isValid(value)) {
			(this.getView()!.getModel("playground") as JSONModel).setProperty(
				input.getBindingPath("value")!,
				value,
			);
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

	/** The newest entry of the newline-separated event log. */
	public formatLastEvent(log?: string): string {
		return log?.split("\n", 1)[0] ?? "";
	}

	// #region doc:compartmentgrid-item-press
	public onItemPress(event: CompartmentGrid$ItemPressEvent): void {
		const key = event.getParameter("key");
		const item = event.getParameter("item");
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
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
				operatorTag: "",
				operatorState: ValueState.None,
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

		const toast = `${slot.operatorTag} confirmed: ${slot.qty} into ${slot.slotLabel}`;
		const announcement =
			this._lightBarModel.getProperty("/instructionState") === ValueState.Success
				? `${toast}. ${this._lightBarModel.getProperty("/instruction") as string}`
				: toast;
		MessageToast.show(toast);
		this.announce(announcement, InvisibleMessageMode.Polite);
		this.logEvent(`Light bar confirmed: ${slot.slotLabel} (${slot.operatorTag}, ×${slot.qty})`);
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
				const meta = LIGHTBAR_OPERATOR_META[operator];
				const done =
					operator === "opA" ? this._lightBarConfirmedA : this._lightBarConfirmedB;
				const qty = operator === "opA" ? opA.qty : opB.qty;
				this._lightBarModel.setProperty(
					`${base}/state`,
					done ? "lightbar-done" : meta.state,
				);
				this._lightBarModel.setProperty(`${base}/operator`, operator);
				this._lightBarModel.setProperty(`${base}/operatorTag`, meta.tag);
				this._lightBarModel.setProperty(`${base}/operatorState`, meta.valueState);
				this._lightBarModel.setProperty(`${base}/qty`, qty);
			} else {
				this._lightBarModel.setProperty(`${base}/state`, "lightbar-dim");
				this._lightBarModel.setProperty(`${base}/operator`, "");
				this._lightBarModel.setProperty(`${base}/operatorTag`, "");
				this._lightBarModel.setProperty(`${base}/operatorState`, ValueState.None);
				this._lightBarModel.setProperty(`${base}/qty`, 0);
			}
		});

		this._lightBarModel.setProperty("/mode", mode);
		this._lightBarModel.setProperty("/step", step);
		this._syncLightBarInstruction();
	}

	private _syncLightBarInstruction(): void {
		const slots = this._lightBarModel.getProperty("/slots") as LightBarSlotData[];
		const active = slots.filter(
			(s) => s.state === "lightbar-opA" || s.state === "lightbar-opB",
		);
		if (active.length === 0) {
			this._lightBarModel.setProperty(
				"/instruction",
				"All active puts confirmed · Ready for next step",
			);
			this._lightBarModel.setProperty("/instructionState", ValueState.Success);
			return;
		}
		const text = active
			.map((s) => `${s.operatorTag}: Put ${s.qty} into ${s.slotLabel}`)
			.join(" · ");
		this._lightBarModel.setProperty("/instruction", text);
		this._lightBarModel.setProperty("/instructionState", ValueState.Information);
	}
}
