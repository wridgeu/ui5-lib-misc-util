import MessageToast from "sap/m/MessageToast";
import JSONModel from "sap/ui/model/json/JSONModel";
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

const TRAY_KEY = "67ad5142-7848-415e-9855-28e03cbe8755";

/**
 * Positions the mock BoxSet starts with (HU-4001 has none and is omitted).
 * Parents come before their contents so a replay never packs a unit into a
 * container that has not been put back yet. Keep in step with
 * mockdata/v2-hu/BoxSet.json.
 */
const SEED_MOVES: PackMove[] = [
	{ key: "530156a9-481e-4477-af04-1a4d92b7a380", parentKey: TRAY_KEY, column: 1, row: 1 },
	{ key: "553d2068-9224-48c5-8f98-386531491221", parentKey: TRAY_KEY, column: 3, row: 1 },
	{ key: "14196db2-f553-4846-8d55-0d66767e2988", parentKey: TRAY_KEY, column: 5, row: 1 },
	{ key: "a9c321b5-4c37-4a68-a092-d296cb7bf58a", parentKey: TRAY_KEY, column: 1, row: 3 },
	{
		key: "c93264ec-5e8f-483e-a18c-7b4cfdf4e322",
		parentKey: "530156a9-481e-4477-af04-1a4d92b7a380",
		column: 1,
		row: 1,
	},
	{
		key: "1d3b127a-9612-4324-b961-c334cded3b70",
		parentKey: "530156a9-481e-4477-af04-1a4d92b7a380",
		column: 2,
		row: 1,
	},
	{
		key: "51843264-cbd4-4994-b56f-ad226183d5a4",
		parentKey: "530156a9-481e-4477-af04-1a4d92b7a380",
		column: 3,
		row: 1,
	},
	{
		key: "88429c15-c491-4de9-9dc8-8bb9d07b2408",
		parentKey: "c93264ec-5e8f-483e-a18c-7b4cfdf4e322",
		column: 1,
		row: 1,
	},
	{
		key: "9353eca5-7655-458d-b463-eacd174c7bab",
		parentKey: "c93264ec-5e8f-483e-a18c-7b4cfdf4e322",
		column: 2,
		row: 1,
	},
];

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
export default class GridvisCellGridNesting extends BaseController {
	private static readonly MAX_LOG_ENTRIES = 50;

	public formatter = formatter;

	public onInit(): void {
		this.getView()!.setModel(
			new JSONModel({ eventLog: [] as EventLogEntry[], depthCap: false }),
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
	public onLiteralDrop(event: CellGrid$DropEvent): void {
		const item = event.getParameter("draggedItem");
		const result = event.getParameter("result");
		if (!result?.success || !item) return;
		const parentKey = event.getParameter("targetParentKey")!;
		const column = event.getParameter("targetColumn")!;
		const row = event.getParameter("targetRow")!;
		void Promise.resolve().then(() => {
			item.setParentKey(parentKey).setColumn(column).setRow(row);
			this._log("literal drop", `${this._label(item)} -> ${parentKey}@(${column},${row})`);
		});
	}

	public onDrop(event: CellGrid$DropEvent): void {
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
				`${result?.success ? "resolved" : `not committed (${result?.reason})`}`,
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
		void this._packOnTray(moves);
	}

	public onRefresh(): void {
		this._getService().getModel().refresh(true);
		this._log("refresh", "Re-read TraySet and BoxSet");
	}

	private _depthCapEnabled(): boolean {
		return (
			(this.getView()?.getModel("playground")?.getProperty("/depthCap") as boolean) ?? false
		);
	}

	/** Puts every unit back on its seeded cell; moves persist server-side until then. */
	public onReset(): void {
		this._log("reset", "Replaying the seeded positions");
		void this._packOnTray(SEED_MOVES);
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
			// Independent single-unit writes; a service enforcing occupancy would
			// need one bulk call, since a swap is not two sequential writes.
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
			this._getService().getModel().refresh(true);
			this._log(
				"PackOnTray",
				`Committed ${moves.map((m) => `(${m.column},${m.row})`).join(" + ")}; binding refreshed`,
			);
		} catch (error) {
			// A later call failing leaves the earlier ones written. The refresh
			// still runs so the grid shows what the service actually holds.
			this._getService().getModel().refresh(true);
			this._log("PackOnTray failed", (error as Error).message);
		}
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
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const current = (playgroundModel.getProperty("/eventLog") as EventLogEntry[]) ?? [];
		const entry: EventLogEntry = {
			time: new Date().toLocaleTimeString(),
			type,
			detail,
		};
		const next = [entry, ...current].slice(0, GridvisCellGridNesting.MAX_LOG_ENTRIES);
		playgroundModel.setProperty("/eventLog", next);
	}
}
