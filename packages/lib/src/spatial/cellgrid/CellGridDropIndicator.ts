/** @file Internal CellGrid drop-indicator controller. @internal */
import BaseObject from "sap/ui/base/Object";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type DropAction from "../DropAction";
import type CellGridItem from "./CellGridItem";
import type DisplacementPlacement from "./DisplacementPlacement";
import { rotateCoordinates } from "./CellGridHelper";
import type Rotation from "./Rotation";

/** @internal */
export interface DropIndicatorFrame {
	columns: number;
	rows: number;
	rotation: Rotation;
}

/** @internal */
export interface DropIndicatorHost {
	getGridDomRef(): HTMLElement | null;
	getOverlayDomRef(): HTMLElement | null;
	getIndicatorDomRef(): HTMLElement | null;
	getColumns(): number;
	getRows(): number;
	getRotation(): Rotation;
	getShowSwapDestination(): boolean;
	getFrame(parent: CellGridItem | null): DropIndicatorFrame;
	getResourceBundle(): ResourceBundle | undefined;
}

const ACTION_TEXT_KEYS: Record<DropAction, string> = {
	Move: "CELLGRID_DROP_MOVE",
	Swap: "CELLGRID_DROP_SWAP",
	Nest: "CELLGRID_DROP_NEST",
	Unnest: "CELLGRID_DROP_UNNEST",
	Blocked: "CELLGRID_DROP_BLOCKED",
};

/**
 * UI5 event delegate managing the renderer-owned primary drop indicator overlay
 * and dynamically created swap-destination overlays for `CellGrid`.
 *
 * Attached to `CellGrid` via `addEventDelegate(delegate, delegate)`: UI5
 * invokes `onBeforeRendering()` automatically so stale overlay maps and cached
 * track styles are cleared before each re-render. Overlay tracks are synced
 * once per drag/resize session rather than on every `dragover`/`pointermove` frame.
 *
 * @internal
 */
export class CellGridDropIndicator extends BaseObject {
	readonly canSkipRendering = true;

	private _host: DropIndicatorHost | null;
	private _swapDestinationIndicators: Map<string, HTMLElement> | undefined;
	private _tracksSynced: boolean;
	private _resizeObserver: ResizeObserver | undefined;

	constructor(host: DropIndicatorHost) {
		super();
		this._host = host;
		this._swapDestinationIndicators = undefined;
		this._tracksSynced = false;
		this._resizeObserver = undefined;
	}

	/**
	 * UI5 event-delegate lifecycle hook: clears stale swap-destination map
	 * entries and marks overlay tracks stale before the renderer patches DOM.
	 */
	onBeforeRendering(): void {
		this._swapDestinationIndicators?.clear();
		this.invalidateOverlayTracks();
	}

	/**
	 * UI5 event-delegate lifecycle hook: marks cached overlay tracks stale when
	 * a runtime theme switch alters CSS custom properties, borders, or padding
	 * without re-rendering the control.
	 */
	onThemeChanged(): void {
		this.invalidateOverlayTracks();
	}

	/**
	 * Marks the overlay track sync as stale so the next indicator update syncs
	 * fresh computed tracks. Disconnects any active resize observer.
	 */
	invalidateOverlayTracks(): void {
		this._tracksSynced = false;
		this._resizeObserver?.disconnect();
		this._resizeObserver = undefined;
	}

	/**
	 * Syncs the overlay's grid template + padding to the grid's resolved
	 * computed values once per gesture session, and observes `gridRef` for
	 * mid-gesture layout resizes (e.g. FlexibleColumnLayout / window resize)
	 * so cached track widths never drift.
	 */
	syncOverlayTracks(): void {
		const host = this._host;
		if (!host) return;
		const gridRef = host.getGridDomRef();
		const overlay = host.getOverlayDomRef();
		if (!gridRef || !overlay) return;
		const computed = window.getComputedStyle(gridRef);
		overlay.style.gridTemplateColumns = computed.gridTemplateColumns;
		overlay.style.gridTemplateRows = computed.gridTemplateRows;
		overlay.style.gap = computed.gap || `${computed.rowGap} ${computed.columnGap}`;
		overlay.style.padding = `${computed.paddingTop} ${computed.paddingRight} ${computed.paddingBottom} ${computed.paddingLeft}`;
		this._tracksSynced = true;
		this._observeGridResize(gridRef);
	}

	private _observeGridResize(gridRef: HTMLElement): void {
		this._resizeObserver?.disconnect();
		// Skip the initial observation callback that fires synchronously/immediately
		// upon observe() with the current size we just synced.
		let initial = true;
		const observer = new ResizeObserver(() => {
			if (initial) {
				initial = false;
				return;
			}
			this.invalidateOverlayTracks();
		});
		observer.observe(gridRef);
		this._resizeObserver = observer;
	}

	showIn(
		frameParent: CellGridItem | null,
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
		labelKey?: string,
	): void {
		if (frameParent) {
			this._updateAtRect(frameParent, action, displacedPlacements, labelKey);
			return;
		}
		this.update(column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey);
	}

	update(
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
		labelKey?: string,
	): void {
		const host = this._host;
		if (!host) return;
		const indicator = this._resolveIndicatorEl();
		if (!indicator) return;

		const rotated = rotateCoordinates(
			column,
			row,
			columnSpan,
			rowSpan,
			host.getColumns(),
			host.getRows(),
			host.getRotation(),
		);

		indicator.classList.remove("ui5MiscUtilCellGridDropIndicator--hidden");
		indicator.style.position = "";
		indicator.style.left = "";
		indicator.style.top = "";
		indicator.style.width = "";
		indicator.style.height = "";
		const startCol = Math.max(1, rotated.column);
		const startRow = Math.max(1, rotated.row);
		const spanCol = Math.max(
			1,
			rotated.column < 1 ? rotated.columnSpan + rotated.column - 1 : rotated.columnSpan,
		);
		const spanRow = Math.max(
			1,
			rotated.row < 1 ? rotated.rowSpan + rotated.row - 1 : rotated.rowSpan,
		);
		indicator.style.gridColumn = `${startCol} / span ${spanCol}`;
		indicator.style.gridRow = `${startRow} / span ${spanRow}`;

		this._paint(indicator, action, displacedPlacements, labelKey);
	}

	remove(): void {
		this.invalidateOverlayTracks();
		if (this._swapDestinationIndicators) {
			for (const node of this._swapDestinationIndicators.values()) node.remove();
			this._swapDestinationIndicators.clear();
		}
		const indicator = this._host?.getIndicatorDomRef() ?? null;
		if (indicator) {
			indicator.classList.add("ui5MiscUtilCellGridDropIndicator--hidden");
			indicator.classList.remove(
				"ui5MiscUtilCellGridDropIndicator--valid",
				"ui5MiscUtilCellGridDropIndicator--swap",
				"ui5MiscUtilCellGridDropIndicator--nest",
				"ui5MiscUtilCellGridDropIndicator--unnest",
				"ui5MiscUtilCellGridDropIndicator--blocked",
			);
			indicator.style.gridColumn = "";
			indicator.style.gridRow = "";
			indicator.style.position = "";
			indicator.style.left = "";
			indicator.style.top = "";
			indicator.style.width = "";
			indicator.style.height = "";
			indicator.textContent = "";
		}
	}

	override destroy(): void {
		this.remove();
		this._host = null;
		super.destroy();
	}

	private _resolveIndicatorEl(): HTMLElement | null {
		const indicator = this._host?.getIndicatorDomRef() ?? null;
		if (!indicator) return null;
		if (!this._tracksSynced) {
			this.syncOverlayTracks();
		}
		return indicator;
	}

	private _updateAtRect(
		targetParent: CellGridItem,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
		labelKey?: string,
	): void {
		const host = this._host;
		if (!host) return;
		const targetEl = targetParent.getDomRef() as HTMLElement | null;
		if (!targetEl) return;
		const overlay = host.getOverlayDomRef();
		// Nested exchanges can paint a swap destination on the root tracks.
		const indicator = this._resolveIndicatorEl();
		if (!overlay || !indicator) return;
		const overlayRect = overlay.getBoundingClientRect();
		const targetRect = targetEl.getBoundingClientRect();
		indicator.classList.remove("ui5MiscUtilCellGridDropIndicator--hidden");
		indicator.style.gridColumn = "";
		indicator.style.gridRow = "";
		indicator.style.position = "absolute";
		indicator.style.left = `${targetRect.left - overlayRect.left}px`;
		indicator.style.top = `${targetRect.top - overlayRect.top}px`;
		indicator.style.width = `${targetRect.width}px`;
		indicator.style.height = `${targetRect.height}px`;

		this._paint(indicator, action, displacedPlacements, labelKey);
	}

	private _paint(
		indicator: HTMLElement,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
		labelKey?: string,
	): void {
		const host = this._host;
		if (!host) return;
		indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--valid", action === "Move");
		indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--swap", action === "Swap");
		indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--nest", action === "Nest");
		indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--unnest", action === "Unnest");
		indicator.classList.toggle(
			"ui5MiscUtilCellGridDropIndicator--blocked",
			action === "Blocked",
		);

		const rb = host.getResourceBundle();
		const key = action === "Move" && labelKey ? labelKey : ACTION_TEXT_KEYS[action];
		indicator.textContent = rb?.getText(key) ?? action;

		this._syncSwapDestinationOverlays(displacedPlacements);
	}

	private _syncSwapDestinationOverlays(displacedPlacements: DisplacementPlacement[]): void {
		const host = this._host;
		if (!host) return;
		this._swapDestinationIndicators ??= new Map();
		const overlays = this._swapDestinationIndicators;

		const showDestinations = displacedPlacements.length > 0 && host.getShowSwapDestination();
		const wanted = showDestinations ? displacedPlacements : [];

		const wantedIds = new Set(wanted.map((p) => p.item.getId()));
		for (const [id, node] of overlays) {
			if (!wantedIds.has(id)) {
				node.remove();
				overlays.delete(id);
			}
		}

		for (const p of wanted) {
			const container = (p.parent?.getDomRef("inner") ??
				host.getOverlayDomRef()) as HTMLElement | null;
			if (!container) continue;
			const id = p.item.getId();
			let node = overlays.get(id);
			if (!node) {
				node = document.createElement("div");
				node.classList.add("ui5MiscUtilCellGridSwapDestination");
				node.setAttribute("aria-hidden", "true");
				overlays.set(id, node);
			}
			if (node.parentElement !== container) container.appendChild(node);
			const frame = host.getFrame(p.parent);
			const destSpans = p.item.getEffectiveSpans();
			const destRotated = rotateCoordinates(
				p.column,
				p.row,
				destSpans.columnSpan,
				destSpans.rowSpan,
				frame.columns,
				frame.rows,
				frame.rotation,
			);
			node.style.gridColumn = `${destRotated.column} / span ${destRotated.columnSpan}`;
			node.style.gridRow = `${destRotated.row} / span ${destRotated.rowSpan}`;
			node.style.display = "flex";
			node.textContent = p.item.getIndicatorLabel() || p.item.getKey() || p.item.getTitle();
		}
	}
}
