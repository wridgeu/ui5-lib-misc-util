sap.ui.define(["sap/ui/base/Object", "./CellGridHelper"], function (BaseObject, ___CellGridHelper) {
  "use strict";

  const rotateCoordinates = ___CellGridHelper["rotateCoordinates"];
  /** @internal */
  /** @internal */
  const ACTION_TEXT_KEYS = {
    Move: "CELLGRID_DROP_MOVE",
    Swap: "CELLGRID_DROP_SWAP",
    Nest: "CELLGRID_DROP_NEST",
    Unnest: "CELLGRID_DROP_UNNEST",
    Blocked: "CELLGRID_DROP_BLOCKED"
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
  class CellGridDropIndicator extends BaseObject {
    _host;
    _swapDestinationIndicators;
    _tracksSynced;
    _resizeObserver;
    constructor(host) {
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
    onBeforeRendering() {
      this._swapDestinationIndicators?.clear();
      this.invalidateOverlayTracks();
    }

    /**
     * UI5 event-delegate lifecycle hook: marks cached overlay tracks stale when
     * a runtime theme switch alters CSS custom properties, borders, or padding
     * without re-rendering the control.
     */
    onThemeChanged() {
      this.invalidateOverlayTracks();
    }

    /**
     * Marks the overlay track sync as stale so the next indicator update syncs
     * fresh computed tracks. Disconnects any active resize observer.
     */
    invalidateOverlayTracks() {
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
    syncOverlayTracks() {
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
    _observeGridResize(gridRef) {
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
    showIn(frameParent, column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey) {
      if (frameParent) {
        this._updateAtRect(frameParent, action, displacedPlacements, labelKey);
        return;
      }
      this.update(column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey);
    }
    update(column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey) {
      const host = this._host;
      if (!host) return;
      const indicator = this._resolveIndicatorEl();
      if (!indicator) return;
      const rotated = rotateCoordinates(column, row, columnSpan, rowSpan, host.getColumns(), host.getRows(), host.getRotation());
      indicator.classList.remove("ui5MiscUtilCellGridDropIndicator--hidden");
      indicator.style.position = "";
      indicator.style.left = "";
      indicator.style.top = "";
      indicator.style.width = "";
      indicator.style.height = "";
      const startCol = Math.max(1, rotated.column);
      const startRow = Math.max(1, rotated.row);
      const spanCol = Math.max(1, rotated.column < 1 ? rotated.columnSpan + rotated.column - 1 : rotated.columnSpan);
      const spanRow = Math.max(1, rotated.row < 1 ? rotated.rowSpan + rotated.row - 1 : rotated.rowSpan);
      indicator.style.gridColumn = `${startCol} / span ${spanCol}`;
      indicator.style.gridRow = `${startRow} / span ${spanRow}`;
      this._paint(indicator, action, displacedPlacements, null, labelKey);
    }
    remove() {
      this.invalidateOverlayTracks();
      if (this._swapDestinationIndicators) {
        for (const node of this._swapDestinationIndicators.values()) node.remove();
        this._swapDestinationIndicators.clear();
      }
      const indicator = this._host?.getIndicatorDomRef() ?? null;
      if (indicator) {
        indicator.classList.add("ui5MiscUtilCellGridDropIndicator--hidden");
        indicator.classList.remove("ui5MiscUtilCellGridDropIndicator--valid", "ui5MiscUtilCellGridDropIndicator--swap", "ui5MiscUtilCellGridDropIndicator--nest", "ui5MiscUtilCellGridDropIndicator--unnest", "ui5MiscUtilCellGridDropIndicator--blocked");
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
    destroy() {
      this.remove();
      this._host = null;
      super.destroy();
    }
    _resolveIndicatorEl() {
      const indicator = this._host?.getIndicatorDomRef() ?? null;
      if (!indicator) return null;
      if (!this._tracksSynced) {
        this.syncOverlayTracks();
      }
      return indicator;
    }
    _updateAtRect(targetParent, action, displacedPlacements, labelKey) {
      const host = this._host;
      if (!host) return;
      const targetEl = targetParent.getDomRef();
      if (!targetEl) return;
      const overlay = host.getOverlayDomRef();
      const indicator = host.getIndicatorDomRef();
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
      this._paint(indicator, action, displacedPlacements, targetParent, labelKey);
    }
    _paint(indicator, action, displacedPlacements, frameParent, labelKey) {
      const host = this._host;
      if (!host) return;
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--valid", action === "Move");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--swap", action === "Swap");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--nest", action === "Nest");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--unnest", action === "Unnest");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--blocked", action === "Blocked");
      const rb = host.getResourceBundle();
      const key = action === "Move" && labelKey ? labelKey : ACTION_TEXT_KEYS[action];
      indicator.textContent = rb?.getText(key) ?? action;
      this._syncSwapDestinationOverlays(action, displacedPlacements, frameParent);
    }
    _syncSwapDestinationOverlays(action, displacedPlacements, frameParent) {
      const host = this._host;
      if (!host) return;
      const container = frameParent?.getDomRef("inner") ?? host.getOverlayDomRef();
      if (!container) return;
      this._swapDestinationIndicators ??= new Map();
      const overlays = this._swapDestinationIndicators;
      const showDestinations = action === "Swap" && host.getShowSwapDestination();
      const wanted = showDestinations ? displacedPlacements : [];
      const wantedIds = new Set(wanted.map(p => p.item.getId()));
      for (const [id, node] of overlays) {
        if (!wantedIds.has(id)) {
          node.remove();
          overlays.delete(id);
        }
      }
      const frame = host.getFrame(frameParent);
      for (const p of wanted) {
        const id = p.item.getId();
        let node = overlays.get(id);
        if (!node) {
          node = document.createElement("div");
          node.classList.add("ui5MiscUtilCellGridSwapDestination");
          node.setAttribute("aria-hidden", "true");
          overlays.set(id, node);
        }
        if (node.parentElement !== container) container.appendChild(node);
        const destSpans = p.item.getEffectiveSpans();
        const destRotated = rotateCoordinates(p.column, p.row, destSpans.columnSpan, destSpans.rowSpan, frame.columns, frame.rows, frame.rotation);
        node.style.gridColumn = `${destRotated.column} / span ${destRotated.columnSpan}`;
        node.style.gridRow = `${destRotated.row} / span ${destRotated.rowSpan}`;
        node.style.display = "flex";
        node.textContent = p.item.getIndicatorLabel() || p.item.getKey() || p.item.getTitle();
      }
    }
  }
  var __exports = {
    __esModule: true
  };
  __exports.CellGridDropIndicator = CellGridDropIndicator;
  return __exports;
});
//# sourceMappingURL=CellGridDropIndicator-dbg.js.map
