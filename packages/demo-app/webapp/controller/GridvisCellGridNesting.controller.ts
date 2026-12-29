import MessageToast from "sap/m/MessageToast";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import type ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type {
	CellGrid$DropRequestedEvent,
	CellGrid$DropEvent,
	CellGrid$DragStartEvent,
	CellGrid$DragEndEvent,
	CellGrid$PressEvent,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import { type PackMove, SEED_MOVES } from "../model/handlingUnitLayouts";
import BaseController from "./BaseController";

interface EventLogEntry {
	time: string;
	type: string;
	detail: string;
}

interface NestingState {
	eventLog: EventLogEntry[];
	depthCap: boolean;
}

/** External id of the sealed unit the demo refuses to pack into. */
const SEALED_EXTERNAL_ID = "HU-X";

/**
 * Nesting driven entirely by a model.
 *
 * The bound collection is flat: one `BoxSet` read returns every handling
 * unit on the tray, at every nesting level, and the tree comes from each
 * box's `EWMHghstLvlHandlingUnitUUID` foreign key bound to
 * `parentKey`. Nothing here walks or seeds the nesting.
 *
 * Every entity set on the service is read-only, so the control commits
 * nothing (`autoUpdate="false"`). This controller calls the
 * `PackOnTray` function import from the `drop` event and refreshes the
 * binding, which is the supported flow whenever positions move through a
 * function import rather than a PATCH.
 *
 * @namespace demo.util.app.controller
 */
export default class GridvisCellGridNesting extends BaseController<TypedJSONModel<NestingState>> {
	private static readonly MAX_LOG_ENTRIES = 50;

	public onInit(): void {
		this.getView()!.setModel(
			new TypedJSONModel<NestingState>({ eventLog: [], depthCap: false }),
			"playground",
		);
	}

	/**
	 * Whether the depth cap refuses a drop into `targetParent`: with the cap
	 * on, a container that is itself nested (has an ancestor) takes no more
	 * contents. A root-level drop has no target parent and is never capped.
	 */
	public static exceedsDepthCap(
		targetParent: CellGridItem | null | undefined,
		capEnabled: boolean,
	): boolean {
		return capEnabled && !!targetParent && targetParent.getAncestorItems().length >= 1;
	}

	public onDropRequested(event: CellGrid$DropRequestedEvent): void {
		const occupyingItems = event.getParameter("occupyingItems") ?? [];
		const targetParent = event.getParameter("targetParent");

		this._log(
			"dropRequested",
			`action=${event.getParameter("action")} dragged=${this._label(event.getParameter("draggedItem"))} ` +
				`target=${this._label(targetParent) || "(tray)"}@(${event.getParameter("targetColumn")},${event.getParameter("targetRow")}) ` +
				`occupants=${occupyingItems.map((it) => this._label(it)).join(",") || "-"} ` +
				`draggedChildren=${event.getParameter("draggedItem")?.getChildItemCount() ?? 0}`,
		);

		// The sealed unit is refused as both an occupant and a destination.
		// Occupancy alone would miss a drop into its inner frame if it ever
		// gained capacity.
		const sealed =
			occupyingItems.some((it) => this._label(it) === SEALED_EXTERNAL_ID) ||
			this._label(targetParent) === SEALED_EXTERNAL_ID;
		if (sealed) {
			event.preventDefault();
			this._veto(`${SEALED_EXTERNAL_ID} is sealed; drop rejected`);
			return;
		}
		const capped = GridvisCellGridNesting.exceedsDepthCap(
			targetParent,
			this._depthCapEnabled(),
		);
		if (capped) {
			event.preventDefault();
			this._veto(
				`${this._label(targetParent)} is already nested; depth cap rejected the drop`,
			);
		}
	}

	/** The hover indicator cannot know about a veto, so say it where the user looks. */
	private _veto(reason: string): void {
		MessageToast.show(reason);
		this._log("veto", reason);
	}

	/** A Move back onto the unit's own cell in its own frame, which changes nothing. */
	public static isNoOpDrop(event: CellGrid$DropEvent): boolean {
		return (
			event.getParameter("action") === "Move" &&
			event.getParameter("sourceParentKey") === event.getParameter("targetParentKey") &&
			event.getParameter("sourceColumn") === event.getParameter("targetColumn") &&
			event.getParameter("sourceRow") === event.getParameter("targetRow") &&
			!event.getParameter("displacedPlacements")?.length
		);
	}

	public onPress(event: CellGrid$PressEvent): void {
		const item = event.getParameter("item");
		this._log(
			"press",
			`${this._label(item) || "empty cell"}@(${event.getParameter("column")},${event.getParameter("row")})`,
		);
	}

	public onDragStart(event: CellGrid$DragStartEvent): void {
		this._log("dragStart", this._label(event.getParameter("draggedItem")));
	}

	public onDragEnd(event: CellGrid$DragEndEvent): void {
		this._log("dragEnd", this._label(event.getParameter("draggedItem")));
	}

	/**
	 * Commits a drop on the service-free grid the way a backend-gated consumer
	 * would: the control writes nothing, so the handler applies the move once
	 * the (simulated) backend call has succeeded.
	 */
	public async onLiteralDrop(event: CellGrid$DropEvent): Promise<void> {
		const item = event.getParameter("draggedItem");
		const result = event.getParameter("result");
		if (!result?.success || !item) return;
		const parentKey = event.getParameter("targetParentKey")!;
		const column = event.getParameter("targetColumn")!;
		const row = event.getParameter("targetRow")!;
		const view = this.getView()!;
		await Promise.resolve();
		if (view.isDestroyed() || item.isDestroyed()) return;
		item.setParentKey(parentKey).setColumn(column).setRow(row);
		this._log("literal drop", `${this._label(item)} -> ${parentKey}@(${column},${row})`);
	}

	public async onDrop(event: CellGrid$DropEvent): Promise<void> {
		const action = event.getParameter("action");
		const result = event.getParameter("result");
		const draggedItem = event.getParameter("draggedItem");
		const targetColumn = event.getParameter("targetColumn")!;
		const targetRow = event.getParameter("targetRow")!;
		// The destination frame's domain key: the container HU's UUID for a
		// nested frame, the tray's own for the root. A control reference
		// would not survive the refresh below, which destroys and recreates
		// every item clone.
		const targetParentKey = event.getParameter("targetParentKey")!;
		// Every displaced unit lands in the frame the dragged one left: the
		// same frame for a swap, the vacated one for a cross-frame exchange.
		const sourceParentKey = event.getParameter("sourceParentKey")!;

		this._log(
			"drop",
			`action=${action} ${this._label(draggedItem)} ${this._label(event.getParameter("sourceParent")) || "(tray)"} -> ` +
				`${this._label(event.getParameter("targetParent")) || "(tray)"}@(${targetColumn},${targetRow}) ` +
				(result?.success ? "resolved" : `not committed (${result?.reason})`),
		);

		if (!result?.success || !draggedItem) return;
		// Nothing moved, so there is nothing to write.
		if (GridvisCellGridNesting.isNoOpDrop(event)) return;

		// One write per moved unit, displaced ones included. Read keys now: the
		// closing refresh recreates the item clones `displacedPlacements` points at.
		const moves: PackMove[] = [
			{
				key: draggedItem.getKey(),
				parentKey: targetParentKey,
				column: targetColumn,
				row: targetRow,
			},
			...(event.getParameter("displacedPlacements") ?? []).map((placement) => ({
				key: placement.item.getKey(),
				parentKey: sourceParentKey,
				column: placement.column,
				row: placement.row,
			})),
		];
		await this._packOnTray(moves, "drop");
	}

	public onRefresh(): void {
		this._getService().getModel().refresh(true);
		this._log("refresh", "Re-read TraySet and BoxSet");
	}

	private _depthCapEnabled(): boolean {
		return this.findPlaygroundModel()?.getProperty("/depthCap") ?? false;
	}

	/** Puts every unit back on its seeded cell; moves persist server-side until then. */
	public onReset(): Promise<void> {
		this._log("reset", "Replaying the seeded positions");
		return this._packOnTray(SEED_MOVES, "reset");
	}

	/**
	 * Reset moves depend on their parents. Swap writes are independent, so submit
	 * them together and wait even if one fails before refreshing the server state.
	 */
	private async _packOnTray(
		moves: readonly PackMove[],
		operation: "drop" | "reset",
	): Promise<void> {
		const view = this.getView()!;
		const service = this._getService();
		const pack = (move: PackMove) =>
			service.callFunction("/PackOnTray", {
				httpMethod: HTTPMethod.POST,
				urlParameters: {
					HandlingUnitUUID: move.key,
					EWMWarehouse: "1710",
					Workstation: "WS-01",
					TrayUUID: move.parentKey,
					StartPositionX: String(move.column),
					StartPositionY: String(move.row),
				},
			});
		try {
			if (operation === "reset") {
				for (const move of moves) {
					if (view.isDestroyed()) return;
					// oxlint-disable-next-line no-await-in-loop -- each box needs its parent in place first
					await pack(move);
				}
			} else {
				const results = await Promise.allSettled(moves.map(pack));
				const failed = results.find((result) => result.status === "rejected");
				if (failed) throw failed.reason;
			}
			if (view.isDestroyed()) return;
			this._log(
				"PackOnTray",
				`Committed ${moves.map((m) => `(${m.column},${m.row})`).join(" + ")}; binding refreshed`,
			);
		} catch (error) {
			if (view.isDestroyed()) return;
			this._log("PackOnTray failed", error instanceof Error ? error.message : String(error));
		}
		// Earlier writes can persist even when a later one failed.
		service.getModel().refresh(true);
	}

	private _getService(): ODataV2ModelPromisifier {
		return this.getOwnerComponent().getHuTrayService();
	}

	/** An item's external id, which is what the cell shows. */
	private _label(item?: CellGridItem | null): string {
		return item?.getTitle() ?? "";
	}

	/**
	 * Prepends an entry to `playground>/eventLog` and clamps to MAX_LOG_ENTRIES.
	 * `setProperty` is required for arrays; `setData(merge)` cannot shrink an
	 * existing array.
	 */
	private _log(type: string, detail: string): void {
		const playgroundModel = this.playground();
		const current = playgroundModel.getProperty("/eventLog") ?? [];
		const entry: EventLogEntry = {
			time: new Date().toLocaleTimeString(),
			type,
			detail,
		};
		const next = [entry, ...current].slice(0, GridvisCellGridNesting.MAX_LOG_ENTRIES);
		playgroundModel.setProperty("/eventLog", next);
	}
}
