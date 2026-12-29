/** @file Shared drag configuration lifecycle for the two cell grids. @internal */
import Control from "sap/ui/core/Control";
import DragInfo, {
	type DragInfo$DragStartEvent,
	type DragInfo$DragEndEvent,
} from "sap/ui/core/dnd/DragInfo";
import DropInfo, {
	type DropInfo$DragOverEvent,
	type DropInfo$DropEvent,
} from "sap/ui/core/dnd/DropInfo";

interface Handlers {
	start(event: DragInfo$DragStartEvent): void;
	end(event: DragInfo$DragEndEvent): void;
	over(event: DropInfo$DragOverEvent): void;
	drop(event: DropInfo$DropEvent): void;
}

type CloneOptions = { cloneChildren?: boolean; cloneBindings?: boolean };

/** Owns only the grid's internal pair. Consumer configurations stay in the aggregation. */
export default class GridDragDrop {
	private pair?: [DragInfo, DropInfo];

	sync(grid: Control, enabled: boolean, handlers: Handlers): void {
		if (
			enabled &&
			this.pair?.every((entry) => !entry.isDestroyed() && entry.getParent() === grid)
		)
			return;
		this.destroy();
		if (!enabled) return;

		// Isolate each grid, including a clone, from drags in other grids.
		const groupName = grid.getId();
		const drag = new DragInfo({ sourceAggregation: "items", groupName });
		drag.attachDragStart(handlers.start, grid);
		drag.attachDragEnd(handlers.end, grid);
		const drop = new DropInfo({ groupName });
		// UI5's full-box indicator obscures our cell indicators in high contrast themes.
		drop.attachDragEnter((event) => {
			event.getParameter("dragSession")?.setIndicatorConfig?.({ display: "none" });
		});
		drop.attachDragOver(handlers.over, grid);
		drop.attachDrop(handlers.drop, grid);
		this.pair = [drag, drop];
		grid.addDragDropConfig(drag);
		grid.addDragDropConfig(drop);
	}

	/** Temporarily detach grid-bound listeners, restoring source order even if cloning fails. */
	cloneGrid<T extends Control>(
		grid: T,
		suffix?: string,
		localIds?: string[],
		options?: CloneOptions,
	): T {
		const detached = grid
			.getDragDropConfig()
			.map((item, index) => ({ item, index }))
			.filter(({ item }) => this.pair?.some((config) => item === config));
		try {
			for (const { item } of detached) grid.removeAggregation("dragDropConfig", item, true);
			// ManagedObject also accepts clone options, omitted in the Element typings.
			const clone = Control.prototype.clone as (
				this: Control,
				suffix?: string,
				localIds?: string[],
				options?: CloneOptions,
			) => T;
			return clone.call(grid, suffix, localIds, options);
		} finally {
			for (const { item, index } of detached)
				grid.insertAggregation("dragDropConfig", item, index, true);
		}
	}

	destroy(): void {
		for (const entry of this.pair ?? []) entry.destroy();
		this.pair = undefined;
	}
}
