import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import MessageType from "sap/ui/core/message/MessageType";
import type {
	CellGrid$DropEvent,
	CellGrid$DropRequestedEvent,
	CellGridDragResult,
	DisplacementPlacement,
} from "ui5/misc/util/gridvis/cellgrid/CellGrid";
import BaseController from "./BaseController";
import * as formatter from "../model/formatter";

interface RoundTripEntry {
	label: string;
	detail: string;
	status: "OK" | "BLOCKED" | "ERR";
}

interface RoundTripState {
	entries: RoundTripEntry[];
}

interface ViewState {
	strip: {
		text: string;
		type: MessageType;
	};
}

const STRIP_DEFAULT: ViewState["strip"] = {
	text: "Live binding against a SAP-shaped V4 handling-unit service. Drag any movable sub-HU or material line to a free slot inside HU-T-1710-001 to PATCH the per-item _LayoutPosition entity back through the OData V4 model. The movement-blocked sub-HU (HU-1000003, EWMHUMovementChangeIsBlocked) is neither movable nor displaceable: it cannot be picked up, and dropping over its slot is blocked. Property names on HandlingUnit and HandlingUnitItem mirror SAP S/4HANA OP_HANDLINGUNIT_0001; HandlingUnitItemLayoutPosition is a side-store entity carrying coordinates, one of many shapes a real consumer might use.",
	type: MessageType.Information,
};

/**
 * Demo controller proving that CellGrid binds against a SAP-shaped
 * OData V4 EWM handling-unit service without a consumer-side reshape. The
 * top HU is HU-T-1710-001; the bound items collection is its
 * _HandlingUnitItem navigation, which carries both nested-HU lines
 * (HandlingUnitTypeOfContent="2", HandlingUnitNestedExternalID set) and
 * material lines (HandlingUnitTypeOfContent="1", Material/Batch set).
 * Drag-drop writes back to a sibling HandlingUnitItemLayoutPosition entity
 * reached through the _LayoutPosition navigation, demonstrating one shape
 * a consumer might use to carry spatial coordinates alongside the standard
 * EWM HU model.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisCellGridV4 extends BaseController {
	public formatter = formatter;

	public onInit(): void {
		this.getView()!.setModel(new TypedJSONModel<RoundTripState>({ entries: [] }), "round");
		this.getView()!.setModel(
			new TypedJSONModel<ViewState>({ strip: { ...STRIP_DEFAULT } }),
			"viewState",
		);
	}

	/**
	 * Explain drops onto cells occupied by a movement-blocked sub-HU. The
	 * item's `movable` / `displaceable` flags (both sourced from the nested
	 * HU's EWMHUMovementChangeIsBlocked) already keep it from being dragged
	 * or displaced, so such a drop resolves to "Blocked"; this handler only
	 * tells the user why.
	 */
	public onHuDropRequested(event: CellGrid$DropRequestedEvent): void {
		const draggedItem = event.getParameter("draggedItem");
		const occupyingItems = event.getParameter("occupyingItems") ?? [];
		const targetColumn = event.getParameter("targetColumn");
		const targetRow = event.getParameter("targetRow");

		const blockingItem = occupyingItems.find((item) => !item.getDisplaceable());
		if (blockingItem) {
			event.preventDefault();
			this._setStrip(
				`Drop blocked: HU-T-1710-001 item ${blockingItem.getKey()} carries EWMHUMovementChangeIsBlocked. Pick a free slot.`,
				MessageType.Warning,
			);
			this._log({
				label: `Drop ${draggedItem?.getKey() ?? "?"} → (${targetColumn},${targetRow})`,
				detail: `Blocked by movement-blocked sub-HU ${blockingItem.getKey()}`,
				status: "BLOCKED",
			});
		}
	}

	/**
	 * Drop event. Fires on every drop including vetoed ones. With
	 * `dragDropAutoUpdate: true` the control writes setColumn / setRow
	 * (and span counterparts) on the CellGridItem only when
	 * `result.success` is true; the TwoWay bindings then PATCH the
	 * sibling HandlingUnitItemLayoutPosition entity through the V4 model.
	 * On a vetoed drop the writeback is skipped and this handler returns
	 * early so the BLOCKED entry recorded by `onHuDropRequested` is not
	 * duplicated by a misleading "OK PATCH" line.
	 */
	public onHuDrop(event: CellGrid$DropEvent): void {
		const draggedItem = event.getParameter("draggedItem");
		const targetColumn = event.getParameter("targetColumn");
		const targetRow = event.getParameter("targetRow");
		const displacedPlacements = (event.getParameter("displacedPlacements") ??
			[]) as DisplacementPlacement[];
		const result = event.getParameter("result") as CellGridDragResult;

		if (!result.success) return;

		const detail =
			displacedPlacements.length > 0
				? `Swap with ${displacedPlacements.map((p) => p.item.getKey()).join(", ")}`
				: "Plain move";
		this._setStrip(
			`PATCH committed for ${draggedItem?.getKey() ?? "?"} → _LayoutPosition Column=${targetColumn}, Row=${targetRow}.`,
			MessageType.Success,
		);
		this._log({
			label: `PATCH ${draggedItem?.getKey() ?? "?"} → _LayoutPosition Column=${targetColumn}, Row=${targetRow}`,
			detail,
			status: "OK",
		});
	}

	private _setStrip(text: string, type: MessageType): void {
		const model = this.getView()!.getModel("viewState") as TypedJSONModel<ViewState>;
		model.setProperty("/strip/text", text);
		model.setProperty("/strip/type", type);
	}

	private _log(entry: RoundTripEntry): void {
		const model = this.getView()!.getModel("round") as TypedJSONModel<RoundTripState>;
		const entries = model.getProperty("/entries").slice();
		entries.unshift(entry);
		model.setProperty("/entries", entries);
	}
}
