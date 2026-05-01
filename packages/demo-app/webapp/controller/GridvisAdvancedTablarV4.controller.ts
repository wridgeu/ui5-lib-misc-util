import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	AdvancedTablar$DropEvent,
	AdvancedTablar$DropRequestedEvent,
	AdvancedTablarDragResult,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import type AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import BaseController from "./BaseController";
import * as formatter from "../model/formatter";

interface RoundTripEntry {
	label: string;
	detail: string;
	status: "OK" | "BLOCKED" | "ERR";
}

interface DisplacedPlacement {
	item: AdvancedTablarItem;
}

interface ViewState {
	strip: {
		text: string;
		type: "Information" | "Warning" | "Error" | "Success" | "None";
	};
}

const STRIP_DEFAULT: ViewState["strip"] = {
	text: "Live binding against a SAP-shaped V4 handling-unit service. Drag any non-locked sub-HU or material line to a free slot inside HU-T-1710-001 to PATCH the per-item _LayoutPosition entity back through the OData V4 model. The locked sub-HU (HU-1000003, EWMHUMovementChangeIsBlocked) cannot be picked up; dropping over its slot is also blocked. Property names on HandlingUnit and HandlingUnitItem mirror SAP S/4HANA OP_HANDLINGUNIT_0001; HandlingUnitItemLayoutPosition is a side-store entity carrying coordinates, one of many shapes a real consumer might use.",
	type: "Information",
};

/**
 * Demo controller proving that AdvancedTablar binds against a SAP-shaped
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
export default class GridvisAdvancedTablarV4 extends BaseController {
	public formatter = formatter;

	public onInit(): void {
		this.getView()!.setModel(
			new JSONModel({ entries: [] satisfies RoundTripEntry[] }),
			"round",
		);
		this.getView()!.setModel(
			new JSONModel({ strip: { ...STRIP_DEFAULT } } satisfies ViewState),
			"viewState",
		);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	/**
	 * Veto drops onto cells occupied by a locked sub-HU. The locked flag
	 * on the AdvancedTablarItem (sourced from the nested HU's
	 * EWMHUMovementChangeIsBlocked) already prevents the locked item
	 * itself from being dragged; this handler covers the complementary
	 * case where a movable item is dropped onto a locked occupant.
	 */
	public onHuDropRequested(event: AdvancedTablar$DropRequestedEvent): void {
		const draggedItem = event.getParameter("draggedItem");
		const occupyingItems = event.getParameter("occupyingItems") ?? [];
		const targetColumn = event.getParameter("targetColumn");
		const targetRow = event.getParameter("targetRow");

		const blockingItem = occupyingItems.find((item) => item.getLocked());
		if (blockingItem) {
			event.preventDefault();
			this._setStrip(
				`Drop blocked: HU-T-1710-001 item ${blockingItem.getKey()} carries EWMHUMovementChangeIsBlocked. Pick a free slot.`,
				"Warning",
			);
			this._log({
				label: `Drop ${draggedItem?.getKey() ?? "?"} → (${targetColumn},${targetRow})`,
				detail: `Blocked by locked sub-HU ${blockingItem.getKey()}`,
				status: "BLOCKED",
			});
		}
	}

	/**
	 * Drop event. Fires on every drop including vetoed ones. With
	 * `dragDropAutoUpdate: true` the control writes setColumn / setRow
	 * (and span counterparts) on the AdvancedTablarItem only when
	 * `result.success` is true; the TwoWay bindings then PATCH the
	 * sibling HandlingUnitItemLayoutPosition entity through the V4 model.
	 * On a vetoed drop the writeback is skipped and this handler returns
	 * early so the BLOCKED entry recorded by `onHuDropRequested` is not
	 * duplicated by a misleading "OK PATCH" line.
	 */
	public onHuDrop(event: AdvancedTablar$DropEvent): void {
		const draggedItem = event.getParameter("draggedItem");
		const targetColumn = event.getParameter("targetColumn");
		const targetRow = event.getParameter("targetRow");
		const displacedPlacements = (event.getParameter("displacedPlacements") ??
			[]) as DisplacedPlacement[];
		const result = event.getParameter("result") as AdvancedTablarDragResult;

		if (!result.success) return;

		const detail =
			displacedPlacements.length > 0
				? `Swap with ${displacedPlacements.map((p) => p.item.getKey()).join(", ")}`
				: "Plain move";
		this._setStrip(
			`PATCH committed for ${draggedItem?.getKey() ?? "?"} → _LayoutPosition Column=${targetColumn}, Row=${targetRow}.`,
			"Success",
		);
		this._log({
			label: `PATCH ${draggedItem?.getKey() ?? "?"} → _LayoutPosition Column=${targetColumn}, Row=${targetRow}`,
			detail,
			status: "OK",
		});
	}

	private _setStrip(text: string, type: ViewState["strip"]["type"]): void {
		const model = this.getView()!.getModel("viewState") as JSONModel;
		model.setProperty("/strip/text", text);
		model.setProperty("/strip/type", type);
	}

	private _log(entry: RoundTripEntry): void {
		const model = this.getView()!.getModel("round") as JSONModel;
		const entries = (model.getProperty("/entries") as RoundTripEntry[]).slice();
		entries.unshift(entry);
		model.setProperty("/entries", entries);
	}
}
