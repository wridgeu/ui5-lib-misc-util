/** @file Internal CellGrid resize controller. @internal */
import BaseObject from "sap/ui/base/Object";
import Localization from "sap/base/i18n/Localization";
import type DropAction from "../DropAction";
import type { GridTrackGeometry } from "../GridDomUtils";
import { checkCollision, resizeGrowthSigns } from "./CellGridHelper";
import type CellGridItem from "./CellGridItem";
import type DisplacementPlacement from "./DisplacementPlacement";
import type Rotation from "./Rotation";

/** @internal */
export interface PointerResizeState {
	item: CellGridItem;
	startCol: number;
	startRow: number;
	startColSpan: number;
	startRowSpan: number;
	anchorRect: DOMRect;
	cellSize: { width: number; height: number };
	axesSwapped: boolean;
	rtl: boolean;
	lastPreviewKey: string | undefined;
	proposal: { columnSpan: number; rowSpan: number } | undefined;
	grip: HTMLElement;
	pointerId: number;
	abort: AbortController;
}

/** @internal */
export interface KeyboardResizeState {
	item: CellGridItem;
	proposedColSpan: number;
	proposedRowSpan: number;
}

/** @internal */
export interface ResizeFrame {
	columns: number;
	rows: number;
	rotation: Rotation;
	items: CellGridItem[];
}

/** @internal */
export interface ResizeEventParams {
	item: CellGridItem;
	oldColumnSpan: number;
	oldRowSpan: number;
	newColumnSpan: number;
	newRowSpan: number;
	browserEvent: object | undefined;
}

/** @internal */
export interface CellGridResizeHost {
	getPointerState(): PointerResizeState | undefined;
	setPointerState(state: PointerResizeState | undefined): void;
	getKeyboardState(): KeyboardResizeState | undefined;
	setKeyboardState(state: KeyboardResizeState | undefined): void;
	isGestureItemAlive(item: CellGridItem): boolean;
	getResizeEnabled(): boolean;
	getAutoUpdate(): boolean;
	getGridDomRef(): HTMLElement | null;
	getDomListenerSignal(): AbortSignal | undefined;
	getItemById(id: string): CellGridItem | null;
	getNestParentItem(item: CellGridItem): CellGridItem | null;
	getFrameOf(item: CellGridItem): ResizeFrame;
	readGridTracks(domRef: Element): GridTrackGeometry;
	axesSwapped(item: CellGridItem): boolean;
	visualSpansFor(
		item: CellGridItem,
		colSpan: number,
		rowSpan: number,
	): { columnSpan: number; rowSpan: number };
	showDropIndicatorIn(
		frameParent: CellGridItem | null,
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
		labelKey?: string,
	): void;
	removeDropIndicator(): void;
	fireResizeRequested(params: ResizeEventParams): boolean;
	fireResize(params: ResizeEventParams): void;
	announce(key: string, ...args: (string | number)[]): void;
	cancelKeyboardDrag(): void;
	cancelTapMove(): void;
}

function axisPitch(sizePx: number, span: number, gapPx: number): number | null {
	if (!Number.isFinite(span) || span < 1 || !Number.isFinite(sizePx) || sizePx <= 0) {
		return null;
	}
	const track = (sizePx - (span - 1) * gapPx) / span;
	return track > 0 ? track + gapPx : sizePx / span;
}

function lockResizeAxis(
	spans: { colSpan: number; rowSpan: number },
	start: { colSpan: number; rowSpan: number },
	axesSwapped: boolean,
	visualColDelta: number,
	visualRowDelta: number,
): { colSpan: number; rowSpan: number } {
	if (Math.abs(visualColDelta) >= Math.abs(visualRowDelta)) {
		return axesSwapped
			? { colSpan: start.colSpan, rowSpan: spans.rowSpan }
			: { colSpan: spans.colSpan, rowSpan: start.rowSpan };
	}
	return axesSwapped
		? { colSpan: spans.colSpan, rowSpan: start.rowSpan }
		: { colSpan: start.colSpan, rowSpan: spans.rowSpan };
}

function updateResizeAxisClasses(
	cellNode: HTMLElement | null,
	shiftKey: boolean,
	axesSwapped: boolean,
	colUnchanged: boolean,
	rowUnchanged: boolean,
): void {
	if (!cellNode) return;
	const visualXLocked = axesSwapped ? colUnchanged : rowUnchanged;
	const visualYLocked = axesSwapped ? rowUnchanged : colUnchanged;
	cellNode.classList.toggle("ui5MiscUtilCellGridCell--resizeAxisX", shiftKey && visualXLocked);
	cellNode.classList.toggle("ui5MiscUtilCellGridCell--resizeAxisY", shiftKey && visualYLocked);
}

/**
 * UI5 event delegate encapsulating pointer-driven and keyboard-driven cell
 * resizing for `CellGrid`.
 *
 * Attached to `CellGrid` via `addEventDelegate(delegate, delegate)`: UI5
 * invokes `onBeforeRendering()` (cancelling active pointer resizes and pruning
 * stale keyboard resizes) and `onAfterRendering()` (attaching the single
 * delegated `pointerdown` listener on the grid root and repainting any active
 * keyboard resize indicator) automatically.
 *
 * @internal
 */
export class CellGridResizeController extends BaseObject {
	private _host: CellGridResizeHost | null;

	constructor(host: CellGridResizeHost) {
		super();
		this._host = host;
	}

	/**
	 * UI5 event-delegate lifecycle hook: cancels any in-flight pointer resize
	 * and prunes a keyboard resize whose item or flags are no longer valid.
	 */
	onBeforeRendering(): void {
		const host = this._host;
		if (!host) return;
		const resizeState = host.getKeyboardState();
		if (
			resizeState &&
			(!host.isGestureItemAlive(resizeState.item) ||
				!resizeState.item.getResizable() ||
				!host.getResizeEnabled())
		) {
			this.cancelKeyboardResize();
		}
		if (host.getPointerState()) {
			this.cancelPointerResize();
		}
	}

	/**
	 * UI5 event-delegate lifecycle hook: attaches the single delegated
	 * `pointerdown` listener for resize grips and repaints any active keyboard
	 * resize indicator after DOM patching.
	 */
	onAfterRendering(): void {
		const host = this._host;
		if (!host) return;
		const gridRef = host.getGridDomRef();
		const signal = host.getDomListenerSignal();
		if (gridRef) {
			gridRef.addEventListener(
				"pointerdown",
				(event) => {
					const grip = (event.target as HTMLElement | null)?.closest?.<HTMLElement>(
						"[data-cellgrid-resize-grip]",
					);
					if (grip && gridRef.contains(grip)) {
						this.onPointerDown(event, grip);
					}
				},
				signal ? { capture: true, signal } : { capture: true },
			);
		}
		const resizeState = host.getKeyboardState();
		if (resizeState) {
			this._showResizeIndicator(
				resizeState.item,
				resizeState.proposedColSpan,
				resizeState.proposedRowSpan,
				"Move",
				"CELLGRID_DROP_RESIZE",
			);
		}
	}

	override destroy(): void {
		this.cancelKeyboardResize();
		this.cancelPointerResize();
		this._host = null;
		super.destroy();
	}

	validateResize(
		item: CellGridItem,
		newColSpan: number,
		newRowSpan: number,
	): { fits: boolean; collidingItems: CellGridItem[] } {
		const host = this._host;
		if (!host || newColSpan < 1 || newRowSpan < 1) {
			return { fits: false, collidingItems: [] };
		}
		const visual = host.visualSpansFor(item, newColSpan, newRowSpan);
		const frame = host.getFrameOf(item);
		const { fits, occupyingItems } = checkCollision(
			item.getColumn(),
			item.getRow(),
			visual.columnSpan,
			visual.rowSpan,
			frame.columns,
			frame.rows,
			frame.items,
			item.getId(),
		);
		return { fits, collidingItems: occupyingItems };
	}

	commitResize(
		item: CellGridItem,
		newColSpan: number,
		newRowSpan: number,
		browserEvent: object | undefined,
	): void {
		const host = this._host;
		if (!host) return;
		const oldColumnSpan = item.getColumnSpan();
		const oldRowSpan = item.getRowSpan();
		if (oldColumnSpan === newColSpan && oldRowSpan === newRowSpan) {
			return;
		}
		const allowed = host.fireResizeRequested({
			item,
			oldColumnSpan,
			oldRowSpan,
			newColumnSpan: newColSpan,
			newRowSpan: newRowSpan,
			browserEvent,
		});
		if (!allowed) return;

		if (host.getAutoUpdate()) {
			item.setColumnSpan(newColSpan);
			item.setRowSpan(newRowSpan);
		}

		host.fireResize({
			item,
			oldColumnSpan,
			oldRowSpan,
			newColumnSpan: newColSpan,
			newRowSpan: newRowSpan,
			browserEvent,
		});

		host.announce(
			"CELLGRID_A11Y_RESIZE_COMMITTED",
			item.getTitle() || item.getKey(),
			newColSpan,
			newRowSpan,
		);
	}

	private _computeResizeGeometry(
		item: CellGridItem,
		cellRect: DOMRect,
		axesSwapped: boolean,
	): { cellSize: { width: number; height: number }; rtl: boolean } | null {
		const host = this._host;
		if (!host) return null;
		const visualColSpan = axesSwapped ? item.getRowSpan() : item.getColumnSpan();
		const visualRowSpan = axesSwapped ? item.getColumnSpan() : item.getRowSpan();
		const frameGridEl =
			host.getNestParentItem(item)?.getDomRef("inner") ?? host.getGridDomRef();
		const tracks = frameGridEl ? host.readGridTracks(frameGridEl) : null;
		const width = axisPitch(cellRect.width, visualColSpan, tracks?.columnGap ?? 0);
		const height = axisPitch(cellRect.height, visualRowSpan, tracks?.rowGap ?? 0);
		if (width === null || height === null) return null;
		return { cellSize: { width, height }, rtl: tracks?.rtl ?? Localization.getRTL() };
	}

	private static _computeProposedSpans(
		event: PointerEvent,
		state: PointerResizeState,
		rotation: Rotation,
	): { newColSpan: number; newRowSpan: number } {
		const { axesSwapped, rtl } = state;
		const growth = resizeGrowthSigns(rotation, rtl);
		const dx =
			growth.x > 0
				? event.clientX - state.anchorRect.right
				: state.anchorRect.left - event.clientX;
		const dy =
			growth.y > 0
				? event.clientY - state.anchorRect.bottom
				: state.anchorRect.top - event.clientY;
		const visualColDelta = Math.round(dx / state.cellSize.width);
		const visualRowDelta = Math.round(dy / state.cellSize.height);
		const colDelta = axesSwapped ? visualRowDelta : visualColDelta;
		const rowDelta = axesSwapped ? visualColDelta : visualRowDelta;
		let newColSpan = Math.max(1, state.startColSpan + colDelta);
		let newRowSpan = Math.max(1, state.startRowSpan + rowDelta);
		if (event.shiftKey) {
			const locked = lockResizeAxis(
				{ colSpan: newColSpan, rowSpan: newRowSpan },
				{ colSpan: state.startColSpan, rowSpan: state.startRowSpan },
				axesSwapped,
				visualColDelta,
				visualRowDelta,
			);
			newColSpan = locked.colSpan;
			newRowSpan = locked.rowSpan;
		}
		return { newColSpan, newRowSpan };
	}

	onPointerDown(event: PointerEvent, grip: HTMLElement): void {
		const host = this._host;
		if (!host || event.button !== 0 || !host.getResizeEnabled()) return;
		const cell = grip.closest(".ui5MiscUtilCellGridCell") as HTMLElement | null;
		if (!cell) return;
		const item = host.getItemById(cell.id);
		if (!item || !item.getResizable()) return;

		event.preventDefault();
		event.stopPropagation();

		if (host.getPointerState()) this.cancelPointerResize();
		host.cancelTapMove();

		const cellRect = cell.getBoundingClientRect();
		const axesSwapped = host.axesSwapped(item);
		const geom = this._computeResizeGeometry(item, cellRect, axesSwapped);
		if (!geom) return;

		const abort = new AbortController();
		const hostSignal = host.getDomListenerSignal();
		const signal = hostSignal ? AbortSignal.any([abort.signal, hostSignal]) : abort.signal;
		const move = (e: PointerEvent): void => this.onPointerMove(e, item);
		const up = (e: PointerEvent): void => this.onPointerUp(e, item);
		const cancel = (e: PointerEvent): void => {
			if (host.getPointerState()?.pointerId === e.pointerId) this.cancelPointerResize();
		};
		grip.addEventListener("pointermove", move, { signal });
		grip.addEventListener("pointerup", up, { signal });
		grip.addEventListener("pointercancel", cancel, { signal });

		host.setPointerState({
			item,
			startCol: item.getColumn(),
			startRow: item.getRow(),
			startColSpan: item.getColumnSpan(),
			startRowSpan: item.getRowSpan(),
			anchorRect: cellRect,
			cellSize: geom.cellSize,
			axesSwapped,
			rtl: geom.rtl,
			lastPreviewKey: undefined,
			proposal: undefined,
			grip,
			pointerId: event.pointerId,
			abort,
		});
		try {
			grip.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic or detached pointer events may not be capturable.
		}
	}

	onPointerMove(event: PointerEvent, item: CellGridItem): void {
		const host = this._host;
		if (!host) return;
		const state = host.getPointerState();
		if (!state || state.item !== item || state.pointerId !== event.pointerId) return;

		const { newColSpan, newRowSpan } = CellGridResizeController._computeProposedSpans(
			event,
			state,
			host.getFrameOf(item).rotation,
		);

		// Short-circuit 1px pointer jitter when the proposed footprint and
		// Shift axis-lock state have not changed.
		const previewKey = `${newColSpan}:${newRowSpan}:${event.shiftKey ? 1 : 0}`;
		if (state.lastPreviewKey === previewKey) return;
		state.lastPreviewKey = previewKey;

		const result = this.validateResize(item, newColSpan, newRowSpan);
		const previewLogicalCol = result.fits ? newColSpan : state.startColSpan;
		const previewLogicalRow = result.fits ? newRowSpan : state.startRowSpan;
		const previewVisual = host.visualSpansFor(item, previewLogicalCol, previewLogicalRow);
		host.showDropIndicatorIn(
			host.getNestParentItem(item),
			state.startCol,
			state.startRow,
			previewVisual.columnSpan,
			previewVisual.rowSpan,
			result.fits ? "Move" : "Blocked",
			[],
			"CELLGRID_DROP_RESIZE",
		);

		updateResizeAxisClasses(
			item.getDomRef() as HTMLElement | null,
			event.shiftKey,
			state.axesSwapped,
			newColSpan === state.startColSpan,
			newRowSpan === state.startRowSpan,
		);

		state.proposal = result.fits ? { columnSpan: newColSpan, rowSpan: newRowSpan } : undefined;
	}

	onPointerUp(event: PointerEvent, item: CellGridItem): void {
		const host = this._host;
		if (!host) return;
		const state = host.getPointerState();
		if (!state || state.item !== item || state.pointerId !== event.pointerId) return;
		const proposal = state.proposal;
		state.abort.abort();
		this._clearPointerIndicator(item);
		host.setPointerState(undefined);

		if (!proposal) return;
		if (proposal.columnSpan === state.startColSpan && proposal.rowSpan === state.startRowSpan) {
			return;
		}
		this.commitResize(item, proposal.columnSpan, proposal.rowSpan, event);
	}

	cancelPointerResize(): void {
		const host = this._host;
		if (!host) return;
		const state = host.getPointerState();
		if (!state) return;
		state.abort.abort();
		this._clearPointerIndicator(state.item);
		if (state.grip.hasPointerCapture(state.pointerId)) {
			state.grip.releasePointerCapture(state.pointerId);
		}
		host.setPointerState(undefined);
	}

	enterKeyboardResize(item: CellGridItem): void {
		const host = this._host;
		if (!host) return;
		if (host.getPointerState()) this.cancelPointerResize();
		host.cancelKeyboardDrag();
		host.cancelTapMove();
		const startColSpan = item.getColumnSpan();
		const startRowSpan = item.getRowSpan();
		host.setKeyboardState({
			item,
			proposedColSpan: startColSpan,
			proposedRowSpan: startRowSpan,
		});
		this._showResizeIndicator(item, startColSpan, startRowSpan, "Move", "CELLGRID_DROP_RESIZE");
		host.announce(
			"CELLGRID_A11Y_RESIZE_ENTERED",
			item.getTitle() || item.getKey(),
			startColSpan,
			startRowSpan,
		);
	}

	cancelKeyboardResize(): void {
		const host = this._host;
		if (!host || !host.getKeyboardState()) return;
		host.setKeyboardState(undefined);
		host.removeDropIndicator();
	}

	commitKeyboardResize(keyboardEvent: KeyboardEvent | undefined): void {
		const host = this._host;
		if (!host) return;
		const state = host.getKeyboardState();
		if (!state) return;
		const { item, proposedColSpan, proposedRowSpan } = state;
		host.setKeyboardState(undefined);
		host.removeDropIndicator();
		this.commitResize(item, proposedColSpan, proposedRowSpan, keyboardEvent);
	}

	adjustKeyboardResize(screenDeltaCol: number, screenDeltaRow: number): void {
		const host = this._host;
		if (!host) return;
		const state = host.getKeyboardState();
		if (!state) return;
		const gridRef = host.getGridDomRef();
		const rtl = gridRef
			? window.getComputedStyle(gridRef).direction === "rtl"
			: Localization.getRTL();
		const growth = resizeGrowthSigns(host.getFrameOf(state.item).rotation, rtl);
		const growDeltaX = screenDeltaCol * growth.x;
		const growDeltaY = screenDeltaRow * growth.y;
		const axesSwapped = host.axesSwapped(state.item);
		const dCol = axesSwapped ? growDeltaY : growDeltaX;
		const dRow = axesSwapped ? growDeltaX : growDeltaY;
		const newCol = Math.max(1, state.proposedColSpan + dCol);
		const newRow = Math.max(1, state.proposedRowSpan + dRow);
		const result = this.validateResize(state.item, newCol, newRow);
		if (!result.fits) {
			this._showResizeIndicator(
				state.item,
				state.proposedColSpan,
				state.proposedRowSpan,
				"Blocked",
			);
			host.announce("CELLGRID_A11Y_RESIZE_BLOCKED");
			return;
		}
		state.proposedColSpan = newCol;
		state.proposedRowSpan = newRow;
		this._showResizeIndicator(state.item, newCol, newRow, "Move", "CELLGRID_DROP_RESIZE");
		host.announce("CELLGRID_A11Y_RESIZE_CHANGED", newCol, newRow);
	}

	private _showResizeIndicator(
		item: CellGridItem,
		colSpan: number,
		rowSpan: number,
		action: DropAction,
		labelKey?: string,
	): void {
		const host = this._host;
		if (!host) return;
		const visual = host.visualSpansFor(item, colSpan, rowSpan);
		host.showDropIndicatorIn(
			host.getNestParentItem(item),
			item.getColumn(),
			item.getRow(),
			visual.columnSpan,
			visual.rowSpan,
			action,
			[],
			labelKey,
		);
	}

	private _clearPointerIndicator(item: CellGridItem): void {
		this._host?.removeDropIndicator();
		const cellNode = item.getDomRef() as HTMLElement | null;
		cellNode?.classList.remove(
			"ui5MiscUtilCellGridCell--resizeAxisX",
			"ui5MiscUtilCellGridCell--resizeAxisY",
		);
	}
}
