sap.ui.define([], function () {
  "use strict";

  /** @file Internal BasicCellGrid geometry helper. @internal */

  /**
   * Find which 1-based track index contains a given pixel position along one
   * axis. Walks the computed track sizes plus inter-track gaps. A position that
   * falls in an inter-track gap is assigned to the next track. Clamps to the
   * first or last track when the position is outside the range.
   */
  function findTrackIndex(tracks, gap, pos) {
    if (pos <= 0) return 1;
    let cursor = 0;
    for (let i = 0; i < tracks.length; i++) {
      const trackEnd = cursor + tracks[i];
      if (pos < trackEnd) return i + 1;
      cursor = trackEnd + gap;
    }
    return tracks.length;
  }

  /**
   * Map pixel coordinates to a 1-based grid cell position.
   *
   * The caller is expected to pass already-parsed pixel track sizes (read from
   * `getComputedStyle().gridTemplateColumns` / `gridTemplateRows`, split on
   * spaces, and `Number.parseFloat`d). The browser resolves flexible tracks
   * (`1fr`, `%`) to `px` strings, so a single parse pass at read time
   * eliminates per-frame regex parsing on the drag hot path.
   *
   * @param colTracks - Pixel widths of each column, e.g. `[100, 200]`
   * @param rowTracks - Pixel heights of each row
   * @param colGap - Gap between columns in pixels
   * @param rowGap - Gap between rows in pixels
   * @param x - Horizontal pixel offset from grid container left edge
   * @param y - Vertical pixel offset from grid container top edge
   * @returns The 1-based `{ column, row }`
   */
  function calculatePosition(colTracks, rowTracks, colGap, rowGap, x, y) {
    if (colTracks.length === 0 || rowTracks.length === 0) {
      return {
        column: 1,
        row: 1
      };
    }
    const column = findTrackIndex(colTracks, colGap, x);
    const row = findTrackIndex(rowTracks, rowGap, y);
    return {
      column,
      row
    };
  }
  function isValidPlacementRect(col, row, colSpan, rowSpan, maxCol, maxRow) {
    return Number.isFinite(col) && Number.isFinite(row) && Number.isFinite(colSpan) && Number.isFinite(rowSpan) && Number.isFinite(maxCol) && Number.isFinite(maxRow) && colSpan >= 1 && rowSpan >= 1 && col >= 1 && row >= 1 && col + colSpan - 1 <= maxCol && row + rowSpan - 1 <= maxRow;
  }

  /**
   * Check whether an item of given dimensions fits at a position without
   * overlapping existing items or exceeding grid bounds.
   *
   * @param col - 1-based target column
   * @param row - 1-based target row
   * @param colSpan - Number of columns the item spans
   * @param rowSpan - Number of rows the item spans
   * @param maxCol - Total columns in the grid
   * @param maxRow - Total rows in the grid
   * @param items - Currently placed items to check against
   * @param excludeId - Optional id to exclude from collision checks (the item being moved)
   * @returns Whether the item fits, and which existing items occupy the target area
   */
  function checkCollision(col, row, colSpan, rowSpan, maxCol, maxRow, items, excludeId) {
    // A zero, negative, or non-finite span/coord is invalid and must never report fits: true.
    if (!isValidPlacementRect(col, row, colSpan, rowSpan, maxCol, maxRow)) {
      return {
        fits: false,
        occupyingItems: []
      };
    }
    const occupyingItems = [];
    for (const item of items) {
      if (excludeId && item.getId() === excludeId) continue;
      const itemCol = item.getColumn();
      const itemRow = item.getRow();
      const itemColSpan = item.getColumnSpan();
      const itemRowSpan = item.getRowSpan();
      const noOverlap = itemCol >= col + colSpan || col >= itemCol + itemColSpan || itemRow >= row + rowSpan || row >= itemRow + itemRowSpan;
      if (!noOverlap) {
        occupyingItems.push(item);
      }
    }
    return {
      fits: occupyingItems.length === 0,
      occupyingItems
    };
  }

  /**
   * Calculate where within a multi-span item the user grabbed it.
   * Used to offset the drop position so the item stays under the pointer.
   *
   * @param draggedCol - 1-based column of the dragged item's origin
   * @param draggedRow - 1-based row of the dragged item's origin
   * @param grabCol - 1-based column where the user clicked to start dragging
   * @param grabRow - 1-based row where the user clicked to start dragging
   * @returns The column and row offset to apply when dropping
   */
  function calculateDragOffset(draggedCol, draggedRow, grabCol, grabRow) {
    return {
      offsetColumn: draggedCol - grabCol,
      offsetRow: draggedRow - grabRow
    };
  }

  /**
   * Find the item whose span covers the given physical cell.
   * With no rotation, physical and logical cells are identical.
   *
   * @param col - 1-based physical column
   * @param row - 1-based physical row
   * @param items - Items to search
   * @returns The item occupying `(col, row)`, or `undefined` if none
   */
  function findItemAtPhysicalCell(col, row, items) {
    for (const item of items) {
      const itemCol = item.getColumn();
      const itemRow = item.getRow();
      const itemColSpan = item.getColumnSpan();
      const itemRowSpan = item.getRowSpan();
      if (col >= itemCol && col < itemCol + itemColSpan && row >= itemRow && row < itemRow + itemRowSpan) {
        return item;
      }
    }
    return undefined;
  }
  var __exports = {
    __esModule: true
  };
  __exports.calculatePosition = calculatePosition;
  __exports.checkCollision = checkCollision;
  __exports.calculateDragOffset = calculateDragOffset;
  __exports.findItemAtPhysicalCell = findItemAtPhysicalCell;
  return __exports;
});
//# sourceMappingURL=BasicCellGridHelper-dbg.js.map
