import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	AdvancedTablar$DropEvent,
	AdvancedTablar$DropRequestedEvent,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import type AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import BaseController from "./BaseController";

interface RoundTripEntry {
	label: string;
	detail: string;
	status: "OK" | "BLOCKED" | "ERR";
}

interface DisplacedPlacement {
	item: AdvancedTablarItem;
}

/**
 * Demo controller proving that AdvancedTablar binds against an OData V4
 * EWM service (HandlingUnit + StorageBin) without a consumer-side reshape,
 * including a two-way write-back path: drag a HU to a free slot, the
 * control invokes setColumn / setRow on the item element, and the V4
 * model PATCHes HandlingUnit/GridColumn and HandlingUnit/GridRow back
 * to the mock service.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisAdvancedTablarV4 extends BaseController {
	public onInit(): void {
		this.getView()!.setModel(
			new JSONModel({ entries: [] satisfies RoundTripEntry[] }),
			"round",
		);
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	/**
	 * Block drops onto cells occupied by a locked HU (event-driven veto,
	 * complementing the per-item `locked` flag which already prevents the
	 * locked HU itself from being dragged).
	 */
	public onHuDropRequested(event: AdvancedTablar$DropRequestedEvent): void {
		const draggedItem = event.getParameter("draggedItem");
		const occupyingItems = event.getParameter("occupyingItems") ?? [];
		const targetColumn = event.getParameter("targetColumn");
		const targetRow = event.getParameter("targetRow");

		const blockingItem = occupyingItems.find((item) => item.getLocked());
		if (blockingItem) {
			event.preventDefault();
			this._log({
				label: `Drop ${draggedItem?.getKey() ?? "?"} → (${targetColumn},${targetRow})`,
				detail: `Blocked by locked HU ${blockingItem.getKey()}`,
				status: "BLOCKED",
			});
		}
	}

	/**
	 * Successful drop. With `dragDropAutoUpdate: true`, the control has
	 * already invoked `setColumn` / `setRow` on the item Element, which
	 * propagates through the TwoWay property bindings into V4 PATCH
	 * requests on `HandlingUnit/GridColumn` and `HandlingUnit/GridRow`.
	 * We just record the round-trip in the view's log model.
	 */
	public onHuDrop(event: AdvancedTablar$DropEvent): void {
		const draggedItem = event.getParameter("draggedItem");
		const targetColumn = event.getParameter("targetColumn");
		const targetRow = event.getParameter("targetRow");
		const displacedPlacements = (event.getParameter("displacedPlacements") ??
			[]) as DisplacedPlacement[];

		const detail =
			displacedPlacements.length > 0
				? `Swap with ${displacedPlacements.map((p) => p.item.getKey()).join(", ")}`
				: "Plain move";
		this._log({
			label: `PATCH ${draggedItem?.getKey() ?? "?"} → GridColumn=${targetColumn}, GridRow=${targetRow}`,
			detail,
			status: "OK",
		});
	}

	private _log(entry: RoundTripEntry): void {
		const model = this.getView()!.getModel("round") as JSONModel;
		const entries = (model.getProperty("/entries") as RoundTripEntry[]).slice();
		entries.unshift(entry);
		model.setProperty("/entries", entries);
	}
}
