import JSONModel from "sap/ui/model/json/JSONModel";
import type V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import type ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type {
	AdvancedTablar$DropRequestedEvent,
	AdvancedTablar$DropEvent,
	AdvancedTablarDragResult,
	DisplacementPlacement,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import BaseController from "./BaseController";
import * as formatter from "../model/formatter";

/** One unit's destination, captured before any await. */
interface PackMove {
	key: string;
	parentKey: string;
	column: number;
	row: number;
}

interface EventLogEntry {
	time: string;
	type: string;
	detail: string;
}

/** External id of the sealed unit the demo refuses to pack into. */
const SEALED_EXTERNAL_ID = "HU-X";

/**
 * Nested stacking driven entirely by a model.
 *
 * The bound collection is flat: one `BoxSet` read returns every handling
 * unit on the tray, at every nesting level, and the tree comes from each
 * box's `EWMHghstLvlHandlingUnitUUID` foreign key bound to
 * `stackParentKey`. Nothing here walks or seeds the nesting.
 *
 * Every entity set on the service is read-only, so the control commits
 * nothing (`dragDropAutoUpdate="false"`). This controller calls the
 * `PackOnTray` function import from the `drop` event and refreshes the
 * binding, which is the supported flow whenever positions move through a
 * function import rather than a PATCH.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisAdvancedTablarStacking extends BaseController {
	private static readonly MAX_LOG_ENTRIES = 50;

	public formatter = formatter;

	public onInit(): void {
		this.getView()!.setModel(new JSONModel({ eventLog: [] as EventLogEntry[] }), "playground");
	}

	public onDropRequested(event: AdvancedTablar$DropRequestedEvent): void {
		const occupyingItems = event.getParameter("occupyingItems") ?? [];
		const targetParent = event.getParameter("targetParent");

		this._log(
			"dropRequested",
			`action=${event.getParameter("action")} dragged=${this._label(event.getParameter("draggedItem"))} ` +
				`target=${this._label(targetParent) || "(tray)"}@(${event.getParameter("targetColumn")},${event.getParameter("targetRow")}) ` +
				`occupants=${occupyingItems.map((it) => this._label(it)).join(",") || "-"}`,
		);

		// The sealed unit is refused as both an occupant and a destination.
		// Occupancy alone would miss a drop into its inner frame if it ever
		// gained capacity.
		const sealed =
			occupyingItems.some((it) => this._label(it) === SEALED_EXTERNAL_ID) ||
			this._label(targetParent) === SEALED_EXTERNAL_ID;
		if (sealed) {
			event.preventDefault();
			this._log("veto", `${SEALED_EXTERNAL_ID} is sealed; drop rejected`);
		}
	}

	public onDrop(event: AdvancedTablar$DropEvent): void {
		const action = event.getParameter("action");
		const result = event.getParameter("result") as AdvancedTablarDragResult | undefined;
		const draggedItem = event.getParameter("draggedItem");
		const targetColumn = event.getParameter("targetColumn")!;
		const targetRow = event.getParameter("targetRow")!;
		// The destination frame's domain key: the container HU's UUID for a
		// nested frame, the tray's own for the root. A control reference
		// would not survive the refresh below, which destroys and recreates
		// every item clone.
		const targetParentKey = event.getParameter("targetParentKey")!;

		this._log(
			"drop",
			`action=${action} ${this._label(draggedItem)} ${this._label(event.getParameter("sourceParent")) || "(tray)"} -> ` +
				`${this._label(event.getParameter("targetParent")) || "(tray)"}@(${targetColumn},${targetRow}) ` +
				`${result?.success ? "resolved" : `not committed (${result?.reason})`}`,
		);

		if (!result?.success || !draggedItem) return;

		// A swap moves its occupants too, and the service writes one unit per
		// call, so every displaced unit needs its own. Keys and destinations
		// are read now, before the first await: the refresh at the end
		// recreates every item clone, so the control references in
		// `displacedPlacements` do not survive it. Displacement only ever
		// happens within one frame, so each displaced unit keeps its own
		// parent.
		const moves: PackMove[] = [
			{
				key: draggedItem.getKey(),
				parentKey: targetParentKey,
				column: targetColumn,
				row: targetRow,
			},
			...((event.getParameter("displacedPlacements") ?? []) as DisplacementPlacement[]).map(
				(placement) => ({
					key: placement.item.getKey(),
					parentKey: placement.item.getStackParentKey(),
					column: placement.column,
					row: placement.row,
				}),
			),
		];
		void this._packOnTray(moves);
	}

	public onRefresh(): void {
		this._getModel().refresh(true);
		this._log("refresh", "Re-read TraySet and BoxSet");
	}

	/**
	 * The service's only write, issued once per moved unit. On success the
	 * binding is refreshed so the grid shows what the service stored, not
	 * what the gesture intended; on failure nothing was written locally
	 * either, so the grid already shows the pre-drop state and only the log
	 * needs the reason.
	 *
	 * The refresh runs once at the end rather than per call, so a swap does
	 * not repaint the grid in a half-moved state between its two writes.
	 */
	private async _packOnTray(moves: PackMove[]): Promise<void> {
		try {
			// Each call writes one unit's own position, so they are independent
			// and go out together. A real service enforcing occupancy would need
			// a bulk operation instead: a swap is not expressible as two
			// single-unit writes, in either order, without a transaction.
			await Promise.all(
				moves.map((move) =>
					this._getService().callFunction("/PackOnTray", {
						httpMethod: HTTPMethod.POST,
						urlParameters: {
							HandlingUnitUUID: move.key,
							EWMWarehouse: "1710",
							Workstation: "WS-01",
							TrayUUID: move.parentKey,
							StartPositionX: String(move.column),
							StartPositionY: String(move.row),
						},
					}),
				),
			);
			this._getModel().refresh(true);
			this._log(
				"PackOnTray",
				`Committed ${moves.map((m) => `(${m.column},${m.row})`).join(" + ")}; binding refreshed`,
			);
		} catch (error) {
			// A later call failing leaves the earlier ones written. The refresh
			// still runs so the grid shows what the service actually holds.
			this._getModel().refresh(true);
			this._log("PackOnTray failed", (error as Error).message);
		}
	}

	private _getService(): ODataV2ModelPromisifier {
		return this.getOwnerComponent().getHuTrayService();
	}

	private _getModel(): V2ODataModel {
		return this.getOwnerComponent().getModel("v2hu") as V2ODataModel;
	}

	/** An item's external id, which is what the cell shows. */
	private _label(item?: AdvancedTablarItem | null): string {
		return item?.getTitle() ?? "";
	}

	/**
	 * Prepends an entry to `playground>/eventLog` and clamps to MAX_LOG_ENTRIES.
	 * `setProperty` is required for arrays; `setData(merge)` cannot shrink an
	 * existing array (project memory: setdata-merge).
	 */
	private _log(type: string, detail: string): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const current = (playgroundModel.getProperty("/eventLog") as EventLogEntry[]) ?? [];
		const entry: EventLogEntry = {
			time: new Date().toLocaleTimeString(),
			type,
			detail,
		};
		const next = [entry, ...current].slice(0, GridvisAdvancedTablarStacking.MAX_LOG_ENTRIES);
		playgroundModel.setProperty("/eventLog", next);
	}
}
