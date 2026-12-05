sap.ui.define([], function () {
  "use strict";

  /**
   * @file Shared 2D directional spatial focus-picking algorithm for spatial grid controls.
   * @internal
   */

  /** Cardinal navigation direction in visual grid coordinates. @internal */

  /** Axis-aligned rectangle in visual grid coordinates. @internal */

  /** Candidate item paired with its visual rectangle. @internal */

  /** Optional tolerances and tie-breaking for {@link findSpatialNeighbor}. @internal */

  /**
   * Picks the nearest candidate overlapping the current rectangle on the
   * perpendicular axis in `direction`, or `null` when none exists.
   *
   * @internal
   */
  function findSpatialNeighbor(currentRect, candidates, direction, options) {
    const eps = options?.eps ?? 0;
    const tieBreak = options?.tieBreak;
    const rowOverlap = (a, b) => a.y < b.y + b.spanY - eps && b.y < a.y + a.spanY - eps;
    const colOverlap = (a, b) => a.x < b.x + b.spanX - eps && b.x < a.x + a.spanX - eps;
    let filtered;
    if (direction === "right") {
      filtered = candidates.filter(c => c.rect.x >= currentRect.x + currentRect.spanX - eps && rowOverlap(c.rect, currentRect));
      filtered.sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y || (tieBreak?.(a.target, b.target) ?? 0));
    } else if (direction === "left") {
      filtered = candidates.filter(c => c.rect.x + c.rect.spanX <= currentRect.x + eps && rowOverlap(c.rect, currentRect));
      filtered.sort((a, b) => b.rect.x + b.rect.spanX - (a.rect.x + a.rect.spanX) || a.rect.y - b.rect.y || (tieBreak?.(a.target, b.target) ?? 0));
    } else if (direction === "down") {
      filtered = candidates.filter(c => c.rect.y >= currentRect.y + currentRect.spanY - eps && colOverlap(c.rect, currentRect));
      filtered.sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x || (tieBreak?.(a.target, b.target) ?? 0));
    } else {
      filtered = candidates.filter(c => c.rect.y + c.rect.spanY <= currentRect.y + eps && colOverlap(c.rect, currentRect));
      filtered.sort((a, b) => b.rect.y + b.rect.spanY - (a.rect.y + a.rect.spanY) || a.rect.x - b.rect.x || (tieBreak?.(a.target, b.target) ?? 0));
    }
    return filtered[0]?.target ?? null;
  }
  var __exports = {
    __esModule: true
  };
  __exports.findSpatialNeighbor = findSpatialNeighbor;
  return __exports;
});
//# sourceMappingURL=SpatialNavigation-dbg.js.map
