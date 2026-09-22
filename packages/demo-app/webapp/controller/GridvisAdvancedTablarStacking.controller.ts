import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	default as AdvancedTablar,
	AdvancedTablar$DropRequestedEvent,
	AdvancedTablar$DropEvent,
	AdvancedTablarDragResult,
	DisplacementPlacement,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import type AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
interface EventLogEntry {
	time: string;
	type: string;
	detail: string;
}

/** Placement of one item as the view declared it, for the Reset button. */
interface InitialPlacement {
	stackParentKey: string;
	column: number;
	row: number;
}

export default class GridvisAdvancedTablarStacking extends BaseController {
	private static readonly MAX_LOG_ENTRIES = 50;

	private _initialPlacements = new Map<AdvancedTablarItem, InitialPlacement>();

	private _pendingCommitTimeouts = new Set<ReturnType<typeof setTimeout>>();

	public onInit(): void {
		const playgroundModel = new JSONModel({
			dragDropAutoUpdate: true,
			simulateBackendDelay: false,
			eventLog: [] as EventLogEntry[],
		});
		this.getView()!.setModel(playgroundModel, "playground");

		// The nesting itself is declared in the view (`stackParentKey="HU-1001"`);
		// snapshot it here only so Reset can restore it after drags.
		for (const item of this._getTablar().getItems()) {
			this._initialPlacements.set(item, {
				stackParentKey: item.getStackParentKey(),
				column: item.getColumn(),
				row: item.getRow(),
			});
		}
	}

	public onDropRequested(event: AdvancedTablar$DropRequestedEvent): void {
		const targetParent = event.getParameter("targetParent");
		const occupyingItems = event.getParameter("occupyingItems") ?? [];

		this._log(
			"dropRequested",
			`action=${event.getParameter("action")} dragged=${event.getParameter("draggedItem")?.getKey()} ` +
				`target=${targetParent?.getKey() ?? "(root)"}@(${event.getParameter("targetColumn")},${event.getParameter("targetRow")}) ` +
				`occupants=${occupyingItems.map((it) => it.getKey()).join(",") || "-"}`,
		);

		// HU-X is sealed: a drop landing on its cell reports it as an
		// occupant, so vetoing on occupancy covers every route to it.
		if (occupyingItems.some((it) => it.getKey() === "HU-X")) {
			event.preventDefault();
			this._log("veto", "HU-X is sealed; drop rejected");
		}
	}

	public onDrop(event: AdvancedTablar$DropEvent): void {
		const action = event.getParameter("action");
		const result = event.getParameter("result") as AdvancedTablarDragResult | undefined;
		const draggedItem = event.getParameter("draggedItem");
		const sourceParent = event.getParameter("sourceParent");
		const targetParent = event.getParameter("targetParent");
		const targetColumn = event.getParameter("targetColumn")!;
		const targetRow = event.getParameter("targetRow")!;
		const targetLabel = targetParent?.getKey() ?? "(root)";

		this._log(
			"drop",
			`action=${action} ${draggedItem?.getKey()} ${sourceParent?.getKey() ?? "(root)"} -> ` +
				`${targetLabel}@(${targetColumn},${targetRow}) ` +
				`${result?.success ? "OK" : `FAIL (${result?.reason})`}`,
		);

		const playgroundModel = this._getPlaygroundModel();
		const autoUpdate = playgroundModel.getProperty("/dragDropAutoUpdate") as boolean;
		const simulateDelay = playgroundModel.getProperty("/simulateBackendDelay") as boolean;

		// Consumer-side commit: only when the library is NOT writing the
		// model itself (autoUpdate off) AND the resolution succeeded. The
		// 500ms delay simulates an EWM round-trip.
		if (autoUpdate || !simulateDelay || !result?.success || !draggedItem) return;

		const displacedPlacements = (event.getParameter("displacedPlacements") ??
			[]) as DisplacementPlacement[];
		const handle = setTimeout(() => {
			this._pendingCommitTimeouts.delete(handle);
			draggedItem.setStackParentKey(event.getParameter("targetParentKey") ?? "");
			draggedItem.setColumn(targetColumn);
			draggedItem.setRow(targetRow);
			for (const dp of displacedPlacements) {
				dp.item.setColumn(dp.column);
				dp.item.setRow(dp.row);
			}
			this._log(
				"commit applied",
				`${draggedItem.getKey()} -> ${targetLabel}@(${targetColumn},${targetRow})`,
			);
		}, 500);
		this._pendingCommitTimeouts.add(handle);
	}

	public onExit(): void {
		for (const handle of this._pendingCommitTimeouts) clearTimeout(handle);
		this._pendingCommitTimeouts.clear();
	}

	public onResetLayout(): void {
		// Re-seed parents first so each item lands directly in its original
		// frame, then restore the original column/row. Reversing the order
		// (clear the parent key, then restore positions) lets items collide
		// in the root frame, which the control resolves by mutating
		// column/row before the parent re-seed can move them away.
		for (const [item, initial] of this._initialPlacements) {
			item.setStackParentKey(initial.stackParentKey);
		}
		for (const [item, initial] of this._initialPlacements) {
			item.setColumn(initial.column);
			item.setRow(initial.row);
		}

		this._getPlaygroundModel().setProperty("/eventLog", [] as EventLogEntry[]);
		this._log("reset", "Layout restored to initial nesting");
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	private _getTablar(): AdvancedTablar {
		return this.byId("stackingTablar") as AdvancedTablar;
	}

	private _getPlaygroundModel(): JSONModel {
		return this.getView()!.getModel("playground") as JSONModel;
	}

	/**
	 * Prepends an entry to `playground>/eventLog` and clamps to MAX_LOG_ENTRIES.
	 * `setProperty` is required for arrays; `setData(merge)` cannot shrink an
	 * existing array (project memory: setdata-merge).
	 */
	private _log(type: string, detail: string): void {
		const playgroundModel = this._getPlaygroundModel();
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
