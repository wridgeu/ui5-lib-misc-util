import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	default as AdvancedTablar,
	AdvancedTablar$DropRequestedEvent,
	AdvancedTablar$DropEvent,
	AdvancedTablarDragResult,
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

interface InitialNesting {
	childKey: string;
	parentKey: string;
}

export default class GridvisAdvancedTablarStacking extends BaseController {
	private static readonly MAX_LOG_ENTRIES = 50;

	private static readonly INITIAL_NESTING: ReadonlyArray<InitialNesting> = [
		{ childKey: "HU-2001", parentKey: "HU-1001" },
		{ childKey: "HU-2002", parentKey: "HU-1001" },
		{ childKey: "HU-2003", parentKey: "HU-1001" },
		{ childKey: "HU-3001", parentKey: "HU-2001" },
		{ childKey: "HU-3002", parentKey: "HU-2001" },
	];

	private _initialPositions = new Map<string, { column: number; row: number }>();

	private _pendingCommitTimeouts = new Set<ReturnType<typeof setTimeout>>();

	public onInit(): void {
		const playgroundModel = new JSONModel({
			dragDropAutoUpdate: true,
			simulateBackendDelay: false,
			eventLog: [] as EventLogEntry[],
		});
		this.getView()!.setModel(playgroundModel, "playground");

		// Wire the initial stackParent associations once the view's model
		// context settles. `attachAfterRendering` would also work, but the
		// model-context hook fires earlier and only once per binding cycle,
		// avoiding redundant invalidations on every re-render.
		const tablar = this.byId("stackingTablar") as AdvancedTablar;
		tablar.attachEventOnce("modelContextChange", () => {
			for (const item of tablar.getItems()) {
				const key = item.getKey();
				if (key) {
					this._initialPositions.set(key, {
						column: item.getColumn(),
						row: item.getRow(),
					});
				}
			}
			this._seedInitialStack();
		});
	}

	public onDropRequested(event: AdvancedTablar$DropRequestedEvent): void {
		const action = event.getParameter("action") as string;
		const draggedItem = event.getParameter("draggedItem") as AdvancedTablarItem | undefined;
		const targetParent = event.getParameter("targetParent") as AdvancedTablarItem | undefined;
		const targetColumn = event.getParameter("targetColumn") as number;
		const targetRow = event.getParameter("targetRow") as number;
		const occupyingItems =
			(event.getParameter("occupyingItems") as AdvancedTablarItem[] | undefined) ?? [];

		const targetParentLabel = targetParent ? targetParent.getKey() : "(root)";
		const occupantLabel = occupyingItems.length
			? occupyingItems.map((it) => it.getKey()).join(",")
			: "-";
		this._log(
			"dropRequested",
			`action=${action} dragged=${draggedItem?.getKey() ?? "?"} target=${targetParentLabel}@(${targetColumn},${targetRow}) occupants=${occupantLabel}`,
		);

		// HU-X is sealed: a drop landing on its cell reports it as an
		// occupant, so vetoing on occupancy covers every route to it.
		if (occupyingItems.some((it) => it.getKey() === "HU-X")) {
			event.preventDefault();
			this._log("veto", "HU-X is sealed; drop rejected");
		}
	}

	public onDrop(event: AdvancedTablar$DropEvent): void {
		const action = event.getParameter("action") as string;
		const result = event.getParameter("result") as AdvancedTablarDragResult | undefined;
		const draggedItem = event.getParameter("draggedItem") as AdvancedTablarItem | undefined;
		const sourceParent = event.getParameter("sourceParent") as AdvancedTablarItem | undefined;
		const targetParent = event.getParameter("targetParent") as AdvancedTablarItem | undefined;
		const targetColumn = event.getParameter("targetColumn") as number;
		const targetRow = event.getParameter("targetRow") as number;

		const sourceLabel = sourceParent ? sourceParent.getKey() : "(root)";
		const targetLabel = targetParent ? targetParent.getKey() : "(root)";
		const status = result?.success ? "OK" : `FAIL (${result?.reason ?? "?"})`;
		this._log(
			"drop",
			`action=${action} ${draggedItem?.getKey() ?? "?"} ${sourceLabel} -> ${targetLabel}@(${targetColumn},${targetRow}) ${status}`,
		);

		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const autoUpdate = playgroundModel.getProperty("/dragDropAutoUpdate") === true;
		const simulateDelay = playgroundModel.getProperty("/simulateBackendDelay") === true;

		const displacedPlacements =
			(event.getParameter("displacedPlacements") as
				| { item: AdvancedTablarItem; column: number; row: number }[]
				| undefined) ?? [];

		// Consumer-side commit: only when the library is NOT writing the
		// model itself (autoUpdate off) AND the resolution succeeded. The
		// 500ms delay simulates an EWM round-trip.
		if (!autoUpdate && simulateDelay && result?.success && draggedItem) {
			const handle = setTimeout(() => {
				this._pendingCommitTimeouts.delete(handle);
				if (draggedItem.isDestroyed()) return;
				draggedItem.setStackParent(targetParent ?? null);
				draggedItem.setColumn(targetColumn);
				draggedItem.setRow(targetRow);
				for (const dp of displacedPlacements) {
					if (!dp.item.isDestroyed()) {
						dp.item.setColumn(dp.column);
						dp.item.setRow(dp.row);
					}
				}
				this._log(
					"commit applied",
					`${draggedItem.getKey()} -> ${targetLabel}@(${targetColumn},${targetRow})`,
				);
			}, 500);
			this._pendingCommitTimeouts.add(handle);
		}
	}

	public onExit(): void {
		for (const handle of this._pendingCommitTimeouts) clearTimeout(handle);
		this._pendingCommitTimeouts.clear();
	}

	public onResetLayout(): void {
		const tablar = this.byId("stackingTablar") as AdvancedTablar;

		// Re-seed parents first so each item lands directly in its original
		// frame, then restore the original column/row. Reversing the order
		// (clear stackParent, then restore positions) lets items collide in
		// the root frame, which the control resolves by mutating column/row
		// before the parent re-seed can move them away.
		const byKey = new Map<string, AdvancedTablarItem>();
		for (const item of tablar.getItems()) {
			const key = item.getKey();
			if (key) byKey.set(key, item);
		}
		for (const item of tablar.getItems()) {
			item.setStackParent(null);
		}
		for (const { childKey, parentKey } of GridvisAdvancedTablarStacking.INITIAL_NESTING) {
			const child = byKey.get(childKey);
			const parent = byKey.get(parentKey);
			if (child && parent) {
				child.setStackParent(parent);
			}
		}
		for (const item of tablar.getItems()) {
			const key = item.getKey();
			const initial = key ? this._initialPositions.get(key) : undefined;
			if (initial) {
				item.setColumn(initial.column);
				item.setRow(initial.row);
			}
		}
		tablar.invalidate();

		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/eventLog", [] as EventLogEntry[]);
		this._log("reset", "Layout restored to initial nesting");
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	/**
	 * Idempotent: if the first child already has a stackParent, the seed has
	 * run and is left alone. Otherwise wires every entry in INITIAL_NESTING
	 * and invalidates the tablar so the renderer rebuilds the frame tree.
	 */
	private _seedInitialStack(): void {
		const tablar = this.byId("stackingTablar") as AdvancedTablar;
		const items = tablar.getItems();
		const byKey = new Map<string, AdvancedTablarItem>();
		for (const item of items) {
			const key = item.getKey();
			if (key) byKey.set(key, item);
		}

		const probe = byKey.get(GridvisAdvancedTablarStacking.INITIAL_NESTING[0].childKey);
		if (probe?.getStackParent()) {
			return;
		}

		for (const { childKey, parentKey } of GridvisAdvancedTablarStacking.INITIAL_NESTING) {
			const child = byKey.get(childKey);
			const parent = byKey.get(parentKey);
			if (child && parent) {
				child.setStackParent(parent);
			}
		}

		tablar.invalidate();
	}

	/**
	 * Prepends an entry to `playground>/eventLog` and clamps to MAX_LOG_ENTRIES.
	 * `setProperty` is required for arrays; `setData(merge)` cannot shrink an
	 * existing array (project memory: setdata-merge).
	 */
	private _log(type: string, detail: string): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const current =
			(playgroundModel.getProperty("/eventLog") as EventLogEntry[] | undefined) ?? [];
		const entry: EventLogEntry = {
			time: new Date().toLocaleTimeString(),
			type,
			detail,
		};
		const next = [entry, ...current].slice(0, GridvisAdvancedTablarStacking.MAX_LOG_ENTRIES);
		playgroundModel.setProperty("/eventLog", next);
	}
}
