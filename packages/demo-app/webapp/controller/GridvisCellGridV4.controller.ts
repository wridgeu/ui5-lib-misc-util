import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import { InvisibleMessageMode } from "sap/ui/core/library";
import Messaging from "sap/ui/core/Messaging";
import type Message from "sap/ui/core/message/Message";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import MessageType from "sap/ui/core/message/MessageType";
import type {
	default as ODataContextBinding,
	ODataContextBinding$PatchCompletedEvent,
} from "sap/ui/model/odata/v4/ODataContextBinding";
import type Switch from "sap/m/Switch";
import type Event from "sap/ui/base/Event";
import type {
	CellGrid$DragEndEvent,
	CellGrid$DragStartEvent,
	CellGrid$DropEvent,
	CellGrid$DropRequestedEvent,
	CellGrid$PressEvent,
	CellGrid$ResizeEvent,
	CellGrid$RotateRequestedEvent,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import type CellGrid from "ui5/misc/util/spatial/cellgrid/CellGrid";
import type CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import BaseController from "./BaseController";
import * as formatter from "../model/formatter";

interface RoundTripEntry {
	label: string;
	detail: string;
	status: "OK" | "BLOCKED" | "REJECTED" | "INFO" | "ERR";
}

/** A queued PATCH: the log row plus the plain-language summary the strip shows. */
interface PendingPatch extends Omit<RoundTripEntry, "status"> {
	summary: string;
}

interface Layout {
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
}

interface RoundTripState {
	entries: RoundTripEntry[];
}

interface ViewState {
	strip: {
		text: string;
		type: MessageType;
	};
	options: {
		swapMode: "None" | "Single" | "Multi";
		placementMode: "Strict" | "NearestFit";
		resize: boolean;
		accent: "Grey" | "Blue" | "Red" | "White" | "None";
		cornerShape: "Rounded" | "Sharp";
	};
}

/** Layout the mock service starts with, keyed by tile title. */
const ORIGINAL_LAYOUT: Record<string, Layout> = {
	"HU-1000001": { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
	"HU-1000002": { column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
	"HU-1000003": { column: 4, row: 1, columnSpan: 1, rowSpan: 1 },
	"HU-1000004": { column: 1, row: 2, columnSpan: 2, rowSpan: 1 },
	"MAT-COFFEE-100": { column: 4, row: 2, columnSpan: 1, rowSpan: 1 },
};

/** Row the optional drop filter keeps free. */
const FILTERED_ROW = 2;

/** What users read in messages: the tile's title, the consumer key only as fallback. */
function name(item: Pick<CellGridItem, "getTitle" | "getKey">): string {
	return item.getTitle() || item.getKey();
}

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

	/** True when `onHuDropRequested` already logged the veto of the drop in flight. */
	private _vetoLogged = false;

	/** Drops whose PATCH is queued on `$auto` and not yet answered. */
	private _pendingPatches: PendingPatch[] = [];

	private _bundle: ResourceBundle | undefined;

	/** Strip texts; the log rows stay a technical PATCH trace. */
	private _text(key: string, args?: Array<string | number>): string {
		return this._bundle?.getText(key, args) ?? key;
	}

	public onInit(): void {
		void this.getResourceBundle().then((bundle) => {
			this._bundle = bundle;
		});
		this.getView()!.setModel(new TypedJSONModel<RoundTripState>({ entries: [] }), "round");
		this.getView()!.setModel(
			new TypedJSONModel<ViewState>({
				// Empty text: the view falls back to its idle sentence until the first live status.
				strip: { text: "", type: MessageType.Information },
				options: {
					swapMode: "Single",
					placementMode: "NearestFit",
					resize: false,
					accent: "Grey",
					cornerShape: "Rounded",
				},
			}),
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
			this._setStrip(this._text("v4StripBlocked", [name(blockingItem)]), MessageType.Warning);
			this._log({
				label: `Drop ${draggedItem ? name(draggedItem) : "?"} → (${targetColumn},${targetRow})`,
				detail: `Blocked by movement-blocked sub-HU ${name(blockingItem)}`,
				status: "BLOCKED",
			});
			this._vetoLogged = true;
		}
	}

	/**
	 * Drop event. Fires on every drop including vetoed ones. With
	 * `autoUpdate: true` the control writes setColumn / setRow
	 * (and span counterparts) on the CellGridItem only when
	 * `result.success` is true; the TwoWay bindings then PATCH the
	 * sibling HandlingUnitItemLayoutPosition entity through the V4 model;
	 * `onPatchCompleted` reports the back end's answer. On a vetoed drop the
	 * writeback is skipped and no PATCH line is logged. A veto already logged by
	 * `onHuDropRequested` is not repeated; any other rejection (occupied target
	 * with swap off, `dropFilter`, unresolved swap) gets a REJECTED row.
	 */
	public onHuDrop(event: CellGrid$DropEvent): void {
		const draggedItem = event.getParameter("draggedItem");
		const targetColumn = event.getParameter("targetColumn");
		const targetRow = event.getParameter("targetRow");
		const displacedPlacements = event.getParameter("displacedPlacements") ?? [];
		const result = event.getParameter("result");

		const vetoLogged = this._vetoLogged;
		this._vetoLogged = false;
		const dragged = draggedItem ? name(draggedItem) : "?";
		if (!result?.success) {
			if (!vetoLogged) {
				this._log({
					label: `Drop ${dragged} → (${targetColumn},${targetRow})`,
					detail: "Rejected: target occupied without swap, or vetoed by the drop filter",
					status: "REJECTED",
				});
			}
			return;
		}

		const detail =
			displacedPlacements.length > 0
				? `Swap with ${displacedPlacements.map((p) => name(p.item)).join(", ")}`
				: "Plain move";
		const label = `PATCH ${dragged} → _LayoutPosition Column=${targetColumn}, Row=${targetRow}`;
		this._queuePatch({
			label,
			detail,
			summary: this._text("v4SummaryMove", [dragged, targetColumn ?? "", targetRow ?? ""]),
		});
	}

	/** Press on a cell or tile: INFO row, no back-end traffic. */
	public onHuPress(event: CellGrid$PressEvent): void {
		const item = event.getParameter("item");
		this._log({
			label: `Press (${event.getParameter("column")},${event.getParameter("row")})`,
			detail: item ? `Tile ${name(item)}` : "Empty cell",
			status: "INFO",
		});
	}

	public onHuDragStart(event: CellGrid$DragStartEvent): void {
		const item = event.getParameter("draggedItem");
		this._log({
			label: `Drag start ${item ? name(item) : "?"}`,
			detail: `From (${event.getParameter("sourceColumn")},${event.getParameter("sourceRow")})`,
			status: "INFO",
		});
	}

	public onHuDragEnd(event: CellGrid$DragEndEvent): void {
		const item = event.getParameter("draggedItem");
		this._log({ label: `Drag end ${item ? name(item) : "?"}`, detail: "", status: "INFO" });
	}

	/** R key. Rotation itself is not bound to the back end, so this is an INFO row, never a PATCH. */
	public onHuRotateRequested(event: CellGrid$RotateRequestedEvent): void {
		const item = event.getParameter("item");
		this._log({
			label: `Rotate ${item ? name(item) : "?"} ${event.getParameter("oldRotation")}° → ${event.getParameter("newRotation")}°`,
			detail: `Footprint lands at (${event.getParameter("newColumn")},${event.getParameter("newRow")}); PATCHes only if the position or spans change`,
			status: "INFO",
		});
	}

	/** Resize committed (Shift+Space or grip); `autoUpdate` writes the spans, the TwoWay bindings PATCH them. */
	public onHuResize(event: CellGrid$ResizeEvent): void {
		const item = event.getParameter("item");
		const tile = item ? name(item) : "?";
		const newColumnSpan = event.getParameter("newColumnSpan") ?? "";
		const newRowSpan = event.getParameter("newRowSpan") ?? "";
		this._queuePatch({
			label: `PATCH ${tile} → _LayoutPosition ColumnSpan=${newColumnSpan}, RowSpan=${newRowSpan}`,
			detail: `Resize from ${event.getParameter("oldColumnSpan")}x${event.getParameter("oldRowSpan")}`,
			summary: this._text("v4SummaryResize", [tile, newColumnSpan, newRowSpan]),
		});
	}

	/** Advanced options switch: reject drops into the filtered row. */
	public onRowFilterChange(event: Event): void {
		const on = (event.getSource() as Switch).getState();
		(this.byId("huGrid") as CellGrid).setDropFilter(on ? GridvisCellGridV4.rowFilter : null);
	}

	/** Pure `dropFilter`: false vetoes the drop. */
	public static rowFilter(_item: unknown, _column: number, row: number): boolean {
		return row !== FILTERED_ROW;
	}

	/** Tiles (by title) whose current layout differs from the original, with the layout to restore. */
	public static layoutChanges<T extends Layout & { title: string }>(
		tiles: T[],
	): { tile: T; target: Layout }[] {
		const changes: { tile: T; target: Layout }[] = [];
		for (const tile of tiles) {
			const target = ORIGINAL_LAYOUT[tile.title];
			if (
				target &&
				(tile.column !== target.column ||
					tile.row !== target.row ||
					tile.columnSpan !== target.columnSpan ||
					tile.rowSpan !== target.rowSpan)
			) {
				changes.push({ tile, target });
			}
		}
		return changes;
	}

	/** Write the original layout back through the TwoWay bindings; the V4 model PATCHes the differences. */
	public onResetLayout(): void {
		const items = (this.byId("huGrid") as CellGrid).getItems();
		let rotationReset = false;
		for (const item of items) {
			if (item.getRotation() !== 0) {
				item.setRotation(0);
				rotationReset = true;
			}
		}
		const changes = GridvisCellGridV4.layoutChanges(
			items.map((item) => ({
				item,
				title: item.getTitle(),
				column: item.getColumn(),
				row: item.getRow(),
				columnSpan: item.getColumnSpan(),
				rowSpan: item.getRowSpan(),
			})),
		);
		for (const { tile, target } of changes) {
			tile.item.setColumn(target.column);
			tile.item.setRow(target.row);
			tile.item.setColumnSpan(target.columnSpan);
			tile.item.setRowSpan(target.rowSpan);
		}
		if (!changes.length) {
			this._log({
				label: "Reset layout",
				detail: rotationReset ? "Rotation reset to 0°" : "Already original",
				status: "INFO",
			});
			return;
		}
		this._queuePatch({
			label: `PATCH reset layout (${changes.map((c) => c.tile.title).join(", ")})`,
			detail: "Original positions restored",
			summary: this._text("v4SummaryReset"),
		});
	}

	private _queuePatch(patch: PendingPatch): void {
		this._pendingPatches.push(patch);
		this._setStrip(this._text("v4StripSaving", [patch.summary]), MessageType.Information);
	}

	/** Panel binding `patchCompleted`: the back end answered the queued PATCHes. */
	public onPatchCompleted(event: ODataContextBinding$PatchCompletedEvent): void {
		const success = event.getParameter("success") === true;
		const pending = this._pendingPatches;
		// Any other PATCH on the panel binding fires this too; only a queued drop is ours to report.
		if (!pending.length) return;
		this._pendingPatches = [];
		for (const entry of pending) {
			this._log({ ...entry, status: success ? "OK" : "ERR" });
		}
		const summary = pending.map((p) => p.summary).join("; ");
		let text = this._text("v4StripSaved", [summary]);
		if (!success) {
			// The failed values stay in the binding as pending changes; drop
			// them so the grid shows what the service still holds.
			void (event.getSource() as ODataContextBinding).resetChanges().catch(() => undefined);
			text = this._text("v4StripFailed", [this._latestError()]);
		}
		this._setStrip(text, success ? MessageType.Success : MessageType.Error);
		// The answer arrives after the drop gesture; the strip is no live region.
		this.announce(text, success ? InvisibleMessageMode.Polite : InvisibleMessageMode.Assertive);
	}

	/** The newest back-end error the V4 model reported to `Messaging`, or a generic reason. */
	private _latestError(): string {
		const messages = (Messaging.getMessageModel().getData() ?? []) as Message[];
		const error = messages.findLast((message) => message.getType() === MessageType.Error);
		return error?.getMessage() || this._text("v4ErrorFallback");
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
