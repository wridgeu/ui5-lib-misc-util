sap.ui.define(["sap/base/Log"], function (Log) {
  "use strict";

  const LOG_COMPONENT = "ui5.misc.util.spatial.stack.StackHelper";
  const LAYER_Z_TOLERANCE = 1e-3;
  const LIMIT_RELATIVE_EPSILON = 1e-9;
  const SAFE_CATEGORY_TOKEN_RE = /^[A-Za-z0-9_-]+$/;

  /**
   * Default Euro-pallet carrier length in world units when `baseLength` is non-positive.
   *
   * @internal
   */
  const DEFAULT_BASE_LENGTH = 1200;

  /**
   * Default Euro-pallet carrier width in world units when `baseWidth` is non-positive.
   *
   * @internal
   */
  const DEFAULT_BASE_WIDTH = 800;

  /**
   * Raw 3D item geometry passed into `StackHelper` functions.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Normalized, validated 3D item with resolved layer index and structural diagnostics.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Pair of visible items whose 3D bounding volumes intersect.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Read-only placement evaluation returned by `checkStackPlacement` and
   * `StackViewBase#checkPlacement`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Aggregated layer band metadata for elevation steppers and layer selectors.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Optional carrier tare, height/weight limit basis, and capacity inputs for
   * {@link buildStackSnapshot}.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Complete normalized snapshot of a stack carrier and its visible items.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Box coordinates transformed into a rotated viewing frame.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * 2D screen point produced by a projection strategy.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Strategy interface for projecting 3D stack coordinates into 2D SVG space.
   * Implement this interface to plug in custom axonometric or dimetric projections
   * without modifying the core renderer.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Computed 2D layout transform for `StackLayerView` and custom subclasses.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Computed 2D layout transform for `StackElevationView` and custom subclasses.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  const ORIENTATION_ORDER = ["Front", "Right", "Back", "Left"];
  function defaultWarn(message) {
    Log.warning(message, undefined, LOG_COMPONENT);
  }

  /**
   * Returns the next orientation 90° clockwise (`Front -> Right -> Back -> Left -> Front`).
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function rotateOrientationClockwise(current) {
    const idx = ORIENTATION_ORDER.indexOf(current);
    return ORIENTATION_ORDER[((idx < 0 ? 0 : idx) + 1) % 4];
  }

  /**
   * Returns the next orientation 90° counter-clockwise (`Front -> Left -> Back -> Right -> Front`).
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function rotateOrientationCounterClockwise(current) {
    const idx = ORIENTATION_ORDER.indexOf(current);
    return ORIENTATION_ORDER[((idx < 0 ? 0 : idx) + 3) % 4];
  }

  /**
   * Validates a packaging/HU category token for safe CSS class emission.
   * Returns `""` (with a `Log.warning`) when invalid characters are present.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function normalizeCategoryToken(category, onWarning = defaultWarn) {
    const trimmed = category.trim();
    if (!trimmed) return "";
    if (!SAFE_CATEGORY_TOKEN_RE.test(trimmed)) {
      onWarning(`Ignoring invalid stackvis category CSS token "${category}"; only [A-Za-z0-9_-] characters are allowed.`);
      return "";
    }
    return trimmed;
  }

  /**
   * Computes whether two 3D axis-aligned boxes overlap in volume (positive intersection on all 3 axes).
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function checkBoxCollision(a, b, epsilon = 1e-3) {
    const ox = Math.min(a.x + a.length, b.x + b.length) - Math.max(a.x, b.x);
    const oy = Math.min(a.y + a.width, b.y + b.width) - Math.max(a.y, b.y);
    const oz = Math.min(a.z + a.height, b.z + b.height) - Math.max(a.z, b.z);
    return ox > epsilon && oy > epsilon && oz > epsilon;
  }

  /**
   * Tests whether a 2D point lies inside a simple polygon (ray-casting).
   * Used to suppress isometric labels that are visually covered by boxes in front.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function isPointInPolygon(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect = yi > pt.y !== yj > pt.y && pt.x < (xj - xi) * (pt.y - yi) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }
  /**
   * Computes the exact 2D union area of axis-aligned rectangles via X-coordinate
   * sweep-line interval merging (used to evaluate top-face coverage without
   * double-counting overlapping upper items).
   */
  function unionRectArea(rects) {
    if (rects.length === 0) return 0;
    if (rects.length === 1) {
      return Math.max(0, rects[0].x1 - rects[0].x0) * Math.max(0, rects[0].y1 - rects[0].y0);
    }
    const xs = Array.from(new Set(rects.flatMap(r => [r.x0, r.x1]))).toSorted((a, b) => a - b);
    let total = 0;
    for (let i = 0; i < xs.length - 1; i++) {
      const dx = xs[i + 1] - xs[i];
      const midX = (xs[i] + xs[i + 1]) / 2;
      const intervals = [];
      for (const r of rects) {
        if (r.x0 <= midX && r.x1 >= midX) {
          intervals.push([r.y0, r.y1]);
        }
      }
      if (intervals.length === 0) continue;
      intervals.sort((a, b) => a[0] - b[0]);
      let [curStart, curEnd] = intervals[0];
      let ySpan = 0;
      for (let j = 1; j < intervals.length; j++) {
        const [s, e] = intervals[j];
        if (s <= curEnd) {
          curEnd = Math.max(curEnd, e);
        } else {
          ySpan += curEnd - curStart;
          curStart = s;
          curEnd = e;
        }
      }
      ySpan += curEnd - curStart;
      total += dx * ySpan;
    }
    return total;
  }

  /** Returns `value` when finite and `> 0`, otherwise `0`. */
  function positiveFinite(value) {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  /**
   * Returns `true` when the item's 2D footprint extends past `[0, baseLength] x [0, baseWidth]`
   * beyond `LAYER_Z_TOLERANCE`.
   */
  function isOverhanging(x, y, length, width, baseLength, baseWidth) {
    return x < -LAYER_Z_TOLERANCE || y < -LAYER_Z_TOLERANCE || x + length > baseLength + LAYER_Z_TOLERANCE || y + width > baseWidth + LAYER_Z_TOLERANCE;
  }

  /**
   * Collects distinct ascending Z elevations from items without an explicit `layer >= 1`,
   * clustering elevations within `LAYER_Z_TOLERANCE` into a single auto-inferred layer.
   */
  function collectAutoZLevels(validItems) {
    const rawZs = validItems.filter(it => !(Number.isFinite(it.layer) && it.layer >= 1)).map(it => Number.isFinite(it.z) ? Math.max(0, it.z) : 0).toSorted((a, b) => a - b);
    const levels = [];
    for (const z of rawZs) {
      if (levels.length === 0 || Math.abs(levels[levels.length - 1] - z) > LAYER_Z_TOLERANCE) {
        levels.push(z);
      }
    }
    return levels;
  }

  /** Resolves an item's 1-based seat layer from its explicit `layer` or clustered Z level. */
  function resolveLayerIndex(explicitLayer, z, autoZLevels) {
    if (Number.isFinite(explicitLayer) && explicitLayer >= 1) return Math.floor(explicitLayer);
    const idx = autoZLevels.findIndex(lv => Math.abs(lv - z) <= LAYER_Z_TOLERANCE);
    return idx >= 0 ? idx + 1 : 1;
  }

  /** Sanitizes a coordinate axis value, logging a warning and defaulting non-finite values to `0`. */
  function sanitizeCoord(value, axis, key, onWarning) {
    if (Number.isFinite(value)) return value;
    onWarning(`StackView: non-finite ${axis} coordinate on item '${key}'; defaulting to 0.`);
    return 0;
  }

  /** Sanitizes an item weight, warning and clamping negative or non-finite values to `0`. */
  function sanitizeBoxWeight(rawWeight, key, onWarning) {
    const value = rawWeight ?? 0;
    if (!Number.isFinite(value) || value < 0) {
      onWarning(`StackView: invalid weight (${value}) on item '${key}'; clamping to 0.`);
      return 0;
    }
    return value;
  }

  /** Formats the deduplicated `maxHeight` violation warning for `"Load"` or `"Total"` mode. */
  function formatExceedsHeightWarning(key, top, maxHeight, maxHeightMode, effectiveMaxLoadHeight) {
    const limitDesc = maxHeightMode === "Total" ? `effective load height (${Math.round(effectiveMaxLoadHeight)}) for total maxHeight (${Math.round(maxHeight)})` : `maxHeight (${Math.round(effectiveMaxLoadHeight)})`;
    return `StackView: item '${key}' top (${Math.round(top)}) exceeds ${limitDesc}.`;
  }

  /**
   * Normalizes one validated `StackBoxInput` into a `NormalizedStackBox`, clamping
   * coordinates/weights, resolving seat layer, computing overhang and height-limit flags,
   * and emitting diagnostic warnings.
   */
  function normalizeBoxInput(it, autoZLevels, baseLength, baseWidth, hasHeightLimit, maxHeight, maxHeightMode, effectiveMaxLoadHeight, deckExceedsTotal, onWarning) {
    const x = sanitizeCoord(it.x, "x", it.key, onWarning);
    const y = sanitizeCoord(it.y, "y", it.key, onWarning);
    let z = sanitizeCoord(it.z, "z", it.key, onWarning);
    if (z < 0) {
      onWarning(`StackView: clamping negative z (${z}) on item '${it.key}' to 0.`);
      z = 0;
    }
    const weight = sanitizeBoxWeight(it.weight, it.key, onWarning);
    if (!Number.isFinite(it.layer) || it.layer < 0) {
      onWarning(`StackView: invalid layer (${it.layer}) on item '${it.key}'; auto-inferring layer.`);
    }
    if (!Number.isFinite(it.sequence) || it.sequence < 0) {
      onWarning(`StackView: invalid sequence (${it.sequence}) on item '${it.key}'; omitting badge.`);
    }
    const overhang = isOverhanging(x, y, it.length, it.width, baseLength, baseWidth);
    const exceedsMaxHeight = deckExceedsTotal || hasHeightLimit && z + it.height > effectiveMaxLoadHeight + LAYER_Z_TOLERANCE;
    if (overhang) {
      onWarning(`StackView: item '${it.key}' overhangs carrier bounds (${baseLength}x${baseWidth}).`);
    }
    if (exceedsMaxHeight) {
      onWarning(formatExceedsHeightWarning(it.key, z + it.height, maxHeight, maxHeightMode, effectiveMaxLoadHeight));
    }
    return {
      key: it.key,
      x,
      y,
      z,
      length: it.length,
      width: it.width,
      height: it.height,
      weight,
      volume: it.length * it.width * it.height,
      layer: resolveLayerIndex(it.layer, z, autoZLevels),
      layers: [],
      shape: it.shape.trim() || "Box",
      category: normalizeCategoryToken(it.category, onWarning),
      title: it.title,
      subtitle: it.subtitle,
      state: it.state,
      sequence: Math.floor(positiveFinite(it.sequence)),
      overhang,
      exceedsMaxHeight,
      isTopCovered: false,
      ref: it.ref
    };
  }

  /** Collects pairwise 3D AABB collisions across normalized items and logs overlap warnings. */
  function collect3DCollisions(boxes, onWarning) {
    const collisions = [];
    for (let i = 1; i < boxes.length; i++) {
      let overlapCount = 0;
      for (let j = 0; j < i; j++) {
        if (checkBoxCollision(boxes[i], boxes[j])) {
          overlapCount++;
          collisions.push({
            keyA: boxes[j].key,
            keyB: boxes[i].key
          });
        }
      }
      if (overlapCount > 0) {
        onWarning(`StackView: item '${boxes[i].key}' overlaps ${overlapCount} prior item(s) in 3D space.`);
      }
    }
    return collisions;
  }

  /** Returns `true` when candidate placement coordinates and dimensions are all finite and positive. */
  function hasValidPlacementDims(x, y, z, length, width, height) {
    return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) && z >= -LAYER_Z_TOLERANCE && positiveFinite(length) > 0 && positiveFinite(width) > 0 && positiveFinite(height) > 0;
  }

  /**
   * Evaluates whether a candidate 3D box fits on the carrier without overhang,
   * max-height violation, or 3D collision against existing snapshot items.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function checkStackPlacement(snapshot, x, y, z, length, width, height, excludeKey) {
    if (!hasValidPlacementDims(x, y, z, length, width, height)) {
      return {
        fits: false,
        overhang: true,
        exceedsMaxHeight: true,
        collidingKeys: []
      };
    }
    const candidate = {
      x,
      y,
      z: Math.max(0, z),
      length,
      width,
      height
    };
    const overhang = isOverhanging(x, y, length, width, snapshot.baseLength, snapshot.baseWidth);
    const deckExceedsTotal = snapshot.maxHeight > 0 && snapshot.maxHeightMode === "Total" && snapshot.baseHeight > snapshot.maxHeight + LAYER_Z_TOLERANCE;
    const exceedsMaxHeight = deckExceedsTotal || snapshot.maxHeight > 0 && candidate.z + height > snapshot.effectiveMaxLoadHeight + LAYER_Z_TOLERANCE;
    const collidingKeys = snapshot.boxes.filter(box => (!excludeKey || box.key !== excludeKey) && checkBoxCollision(candidate, box)).map(box => box.key);
    return {
      fits: !overhang && !exceedsMaxHeight && collidingKeys.length === 0,
      overhang,
      exceedsMaxHeight,
      collidingKeys
    };
  }

  /**
   * Flags `box.isTopCovered = true` for each item whose top face is at least 50% covered
   * by the exact 2D union of non-`Sheet` items resting at or above `box.z + box.height`.
   */
  function markTopCoverage(boxes) {
    for (const box of boxes) {
      const area = box.length * box.width;
      if (area <= 0) continue;
      const topZ = box.z + box.height;
      const overlaps = [];
      for (const other of boxes) {
        if (other === box || other.shape === "Sheet" || other.z < topZ - LAYER_Z_TOLERANCE) continue;
        const x0 = Math.max(box.x, other.x);
        const x1 = Math.min(box.x + box.length, other.x + other.length);
        const y0 = Math.max(box.y, other.y);
        const y1 = Math.min(box.y + box.width, other.y + other.width);
        if (x1 > x0 && y1 > y0) {
          overlaps.push({
            x0,
            x1,
            y0,
            y1
          });
        }
      }
      box.isTopCovered = unionRectArea(overlaps) >= area * 0.5;
    }
  }

  /** Lowest item z per seat layer: where each layer starts. */
  function collectSeatLevels(boxes) {
    const seats = new Map();
    for (const box of boxes) seats.set(box.layer, Math.min(seats.get(box.layer) ?? box.z, box.z));
    return seats;
  }

  /**
   * Populates `box.layers` (ascending) for every item: its seat layer plus every higher
   * layer whose seat elevation falls strictly inside `(box.z, box.z + box.height)`.
   */
  function assignOccupiedLayers(boxes, seats) {
    const sortedSeats = Array.from(seats).toSorted((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const box of boxes) {
      const top = box.z + box.height - LAYER_Z_TOLERANCE;
      const minZ = box.z + LAYER_Z_TOLERANCE;
      const layers = [];
      for (const [l, z] of sortedSeats) {
        if (l === box.layer || l > box.layer && z > minZ && z < top) {
          layers.push(l);
        }
      }
      box.layers = layers;
    }
  }

  /** Adds one box's share of each layer it occupies: from the layer's seat to the next one it crosses. */
  function addLayerSegments(layerMap, box, seats) {
    const footprint = box.length * box.width;
    box.layers.forEach((layer, i) => {
      const isSeat = layer === box.layer;
      const isTopSegment = i === box.layers.length - 1;
      const minZ = isSeat ? box.z : seats.get(layer);
      const maxZ = Math.max(minZ, isTopSegment ? box.z + box.height : seats.get(box.layers[i + 1]));
      const sliceVolume = footprint * (maxZ - minZ);
      const seatedWeight = isSeat ? box.weight : 0;
      const exceedsMaxHeight = isTopSegment && box.exceedsMaxHeight;
      const existing = layerMap.get(layer);
      if (!existing) {
        layerMap.set(layer, {
          layer,
          minZ,
          maxZ,
          itemCount: isSeat ? 1 : 0,
          usedArea: footprint,
          areaUtilization: 0,
          usedVolume: sliceVolume,
          weight: seatedWeight,
          hasOverhang: box.overhang,
          exceedsMaxHeight
        });
        return;
      }
      existing.minZ = Math.min(existing.minZ, minZ);
      existing.maxZ = Math.max(existing.maxZ, maxZ);
      if (isSeat) existing.itemCount += 1;
      existing.usedArea += footprint;
      existing.usedVolume += sliceVolume;
      existing.weight += seatedWeight;
      existing.hasOverhang ||= box.overhang;
      existing.exceedsMaxHeight ||= exceedsMaxHeight;
    });
  }

  /**
   * Aggregates per-layer summaries (`minZ`, `maxZ`, seat-based `itemCount` and `weight`,
   * occupancy-based `usedArea`/`areaUtilization`/`usedVolume`, and segment flags) plus
   * stack-wide `totalHeight`, `hasOverhang`, and `exceedsMaxHeight`.
   */
  function aggregateLayers(boxes, baseArea) {
    const seats = collectSeatLevels(boxes);
    assignOccupiedLayers(boxes, seats);
    const layerMap = new Map();
    let totalHeight = 0;
    let hasOverhang = false;
    let exceedsMaxHeight = false;
    for (const box of boxes) {
      totalHeight = Math.max(totalHeight, box.z + box.height);
      hasOverhang ||= box.overhang;
      exceedsMaxHeight ||= box.exceedsMaxHeight;
      addLayerSegments(layerMap, box, seats);
    }
    const layers = Array.from(layerMap.values()).toSorted((a, b) => a.layer - b.layer);
    for (const layer of layers) {
      layer.areaUtilization = baseArea > 0 ? layer.usedArea / baseArea : 0;
    }
    return {
      layers,
      totalHeight,
      hasOverhang,
      exceedsMaxHeight
    };
  }

  /**
   * Whether a normalized item is in focus for `activeLayer`: always when `activeLayer <= 0`
   * (all layers), otherwise when the item occupies that layer (see `NormalizedStackBox.layers`).
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function isInLayer(box, activeLayer) {
    return activeLayer <= 0 || box.layers.includes(activeLayer);
  }

  /** Filters out hidden or non-positive-dimension items and warns on skipped items or duplicate keys. */
  function filterValidVisibleItems(items, onWarning) {
    const valid = [];
    const seenKeys = new Set();
    for (const it of items) {
      if (!it.visible) continue;
      if (positiveFinite(it.length) === 0 || positiveFinite(it.width) === 0 || positiveFinite(it.height) === 0) {
        onWarning(`StackView: skipping item '${it.key}' with non-positive dimensions (${it.length}x${it.width}x${it.height}).`);
        continue;
      }
      if (it.key && seenKeys.has(it.key)) {
        onWarning(`StackView: duplicate StackItem key '${it.key}' detected; keep keys unique within a view.`);
      } else if (it.key) {
        seenKeys.add(it.key);
      }
      valid.push(it);
    }
    return valid;
  }

  /** Validates an optional non-negative numeric option, warning and clamping invalid values to `0`. */
  function sanitizeNonNegative(raw, name, onWarning) {
    if (raw === undefined) return 0;
    if (!Number.isFinite(raw) || raw < 0) {
      onWarning(`StackView: invalid ${name} (${raw}); treating as 0.`);
      return 0;
    }
    return raw;
  }

  /**
   * Computes tare, net (`usedVolume`), gross, bounding, and capacity volumes plus
   * `volumeUtilization`, `packingEfficiency`, and `exceedsMaxVolume`.
   *
   * Capacity precedence: explicit `maxVolume` > carrier `getCapacityVolume()` >
   * rectangular envelope `baseArea * effectiveMaxLoadHeight` > `0` (unlimited).
   */
  function computeVolumeMetrics(boxes, baseArea, baseHeight, totalHeight, effectiveMaxLoadHeight, maxVolume, carrierCapacityVolume) {
    const tareVolume = baseArea * baseHeight;
    let usedVolume = 0;
    for (const box of boxes) {
      usedVolume += box.volume;
    }
    const grossVolume = tareVolume + usedVolume;
    const boundingVolume = baseArea * totalHeight;
    const capacityVolume = maxVolume > 0 ? maxVolume : carrierCapacityVolume > 0 ? carrierCapacityVolume : effectiveMaxLoadHeight > 0 ? baseArea * effectiveMaxLoadHeight : 0;
    const volumeUtilization = capacityVolume > 0 ? usedVolume / capacityVolume : null;
    const packingEfficiency = boundingVolume > 0 ? usedVolume / boundingVolume : null;
    const volEps = Math.max(LIMIT_RELATIVE_EPSILON, capacityVolume * LIMIT_RELATIVE_EPSILON);
    const exceedsMaxVolume = capacityVolume > 0 && usedVolume > capacityVolume + volEps;
    return {
      tareVolume,
      usedVolume,
      grossVolume,
      boundingVolume,
      capacityVolume,
      volumeUtilization,
      packingEfficiency,
      exceedsMaxVolume
    };
  }

  /**
   * Computes `netWeight`, `grossWeight`, `effectiveMaxLoadWeight`, `weightUtilization`,
   * and `exceedsMaxWeight` according to `maxWeightMode` (`"Total"` evaluates gross weight
   * against `maxWeight`; `"Load"` evaluates net cargo weight only).
   */
  function computeWeightMetrics(boxes, tareWeight, maxWeight, maxWeightMode) {
    let netWeight = 0;
    for (const box of boxes) {
      netWeight += box.weight;
    }
    const grossWeight = tareWeight + netWeight;
    const effectiveMaxLoadWeight = maxWeight > 0 ? maxWeightMode === "Total" ? Math.max(0, maxWeight - tareWeight) : maxWeight : 0;
    const activeWeight = maxWeightMode === "Total" ? grossWeight : netWeight;
    const weightUtilization = maxWeight > 0 ? activeWeight / maxWeight : null;
    const weightEps = Math.max(LIMIT_RELATIVE_EPSILON, maxWeight * LIMIT_RELATIVE_EPSILON);
    const exceedsMaxWeight = maxWeight > 0 && activeWeight > maxWeight + weightEps;
    return {
      tareWeight,
      netWeight,
      grossWeight,
      maxWeight,
      maxWeightMode,
      effectiveMaxLoadWeight,
      weightUtilization,
      exceedsMaxWeight
    };
  }

  /**
   * Converts `maxHeight` into the available cargo height above the deck (`z = 0`):
   * subtracts `safeBaseHeight` in `"Total"` mode (clamped to `>= 0`), or passes through
   * unchanged in `"Load"` mode.
   */
  function resolveEffectiveMaxLoadHeight(safeMaxHeight, safeBaseHeight, mode) {
    if (safeMaxHeight <= 0) return 0;
    return mode === "Total" ? Math.max(0, safeMaxHeight - safeBaseHeight) : safeMaxHeight;
  }

  /**
   * Sanitizes carrier dimensions, height/volume/weight limits, and mode options for
   * `buildStackSnapshot`, emitting warnings for invalid inputs and applying Euro-pallet
   * defaults (`1200 x 800`) when base dimensions are non-positive.
   */
  function sanitizeSnapshotInputs(baseLength, baseWidth, maxHeight, options, onWarning) {
    const safeBaseLength = positiveFinite(baseLength) || DEFAULT_BASE_LENGTH;
    const safeBaseWidth = positiveFinite(baseWidth) || DEFAULT_BASE_WIDTH;
    const safeBaseHeight = positiveFinite(options.baseHeight ?? 0);
    const safeMaxHeight = positiveFinite(maxHeight);
    const maxHeightMode = options.maxHeightMode === "Total" ? "Total" : "Load";
    const effectiveMaxLoadHeight = resolveEffectiveMaxLoadHeight(safeMaxHeight, safeBaseHeight, maxHeightMode);
    if (positiveFinite(baseLength) === 0 || positiveFinite(baseWidth) === 0) {
      onWarning(`StackView: invalid carrier dimensions (${baseLength}x${baseWidth}); falling back to ${safeBaseLength}x${safeBaseWidth}.`);
    }
    if (!Number.isFinite(maxHeight) || maxHeight < 0) {
      onWarning(`StackView: invalid maxHeight (${maxHeight}); treating as 0 (no limit).`);
    }
    return {
      safeBaseLength,
      safeBaseWidth,
      safeBaseHeight,
      safeMaxHeight,
      maxHeightMode,
      effectiveMaxLoadHeight,
      safeMaxVolume: sanitizeNonNegative(options.maxVolume, "maxVolume", onWarning),
      safeCarrierCapVol: positiveFinite(options.carrierCapacityVolume ?? 0),
      safeTareWeight: sanitizeNonNegative(options.tareWeight, "tareWeight", onWarning),
      safeMaxWeight: sanitizeNonNegative(options.maxWeight, "maxWeight", onWarning),
      maxWeightMode: options.maxWeightMode === "Load" ? "Load" : "Total"
    };
  }

  /**
   * Normalizes raw stack items, infers layers where `layer <= 0`, and computes
   * overhang, max-height, volume, weight, 3D collision warnings, top-coverage,
   * and per-layer summaries.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function buildStackSnapshot(items, baseLength, baseWidth, maxHeight, onWarning = defaultWarn, options = {}) {
    const cfg = sanitizeSnapshotInputs(baseLength, baseWidth, maxHeight, options, onWarning);
    const hasHeightLimit = cfg.safeMaxHeight > 0;
    const deckExceedsTotal = hasHeightLimit && cfg.maxHeightMode === "Total" && cfg.safeBaseHeight > cfg.safeMaxHeight + LAYER_Z_TOLERANCE;
    const validItems = filterValidVisibleItems(items, onWarning);
    const autoZLevels = collectAutoZLevels(validItems);
    const boxes = validItems.map(it => normalizeBoxInput(it, autoZLevels, cfg.safeBaseLength, cfg.safeBaseWidth, hasHeightLimit, cfg.safeMaxHeight, cfg.maxHeightMode, cfg.effectiveMaxLoadHeight, deckExceedsTotal, onWarning));
    const collisions = collect3DCollisions(boxes, onWarning);
    markTopCoverage(boxes);
    const baseArea = cfg.safeBaseLength * cfg.safeBaseWidth;
    const summary = aggregateLayers(boxes, baseArea);
    const volume = computeVolumeMetrics(boxes, baseArea, cfg.safeBaseHeight, summary.totalHeight, cfg.effectiveMaxLoadHeight, cfg.safeMaxVolume, cfg.safeCarrierCapVol);
    const weight = computeWeightMetrics(boxes, cfg.safeTareWeight, cfg.safeMaxWeight, cfg.maxWeightMode);
    return {
      baseLength: cfg.safeBaseLength,
      baseWidth: cfg.safeBaseWidth,
      baseHeight: cfg.safeBaseHeight,
      maxHeight: cfg.safeMaxHeight,
      maxHeightMode: cfg.maxHeightMode,
      effectiveMaxLoadHeight: cfg.effectiveMaxLoadHeight,
      totalHeight: summary.totalHeight,
      overallHeight: summary.totalHeight + cfg.safeBaseHeight,
      exceedsMaxHeight: summary.exceedsMaxHeight || deckExceedsTotal,
      ...volume,
      ...weight,
      hasOverhang: summary.hasOverhang,
      hasCollisions: collisions.length > 0,
      collisions,
      boxes,
      layers: summary.layers
    };
  }

  /**
   * Returns the oriented carrier dimensions `(orientedLength, orientedWidth)` for a given viewing side.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function getOrientedBaseSize(baseLength, baseWidth, orientation) {
    if (orientation === "Right" || orientation === "Left") {
      return {
        orientedLength: baseWidth,
        orientedWidth: baseLength
      };
    }
    return {
      orientedLength: baseLength,
      orientedWidth: baseWidth
    };
  }

  /**
   * Transforms a normalized box into the rotated viewing frame for `orientation`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function orientBox(box, baseLength, baseWidth, orientation) {
    if (orientation === "Right") {
      return {
        box,
        rx: baseWidth - (box.y + box.width),
        ry: box.x,
        rLength: box.width,
        rWidth: box.length
      };
    }
    if (orientation === "Back") {
      return {
        box,
        rx: baseLength - (box.x + box.length),
        ry: baseWidth - (box.y + box.width),
        rLength: box.length,
        rWidth: box.width
      };
    }
    if (orientation === "Left") {
      return {
        box,
        rx: box.y,
        ry: baseLength - (box.x + box.length),
        rLength: box.width,
        rWidth: box.length
      };
    }
    return {
      box,
      rx: box.x,
      ry: box.y,
      rLength: box.length,
      rWidth: box.width
    };
  }

  /**
   * Inverse of `orientBox` for a 2D point: converts oriented carrier coordinates `(rx, ry)`
   * back into world carrier coordinates `(x, y)` for the given `orientation`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function unorientPoint(rx, ry, baseLength, baseWidth, orientation) {
    switch (orientation) {
      case "Right":
        return {
          x: ry,
          y: baseWidth - rx
        };
      case "Back":
        return {
          x: baseLength - rx,
          y: baseWidth - ry
        };
      case "Left":
        return {
          x: baseLength - ry,
          y: rx
        };
      default:
        return {
          x: rx,
          y: ry
        };
    }
  }

  /**
   * Inverse of `unorientPoint`: maps a carrier-frame point (`x` along `baseLength`,
   * `y` along `baseWidth`, the same frame as item `x`/`y`) into oriented coordinates
   * for `orientation`. Use it for carrier geometry that is not symmetric (e.g. a
   * ULD's sloped side).
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function orientPoint(x, y, baseLength, baseWidth, orientation) {
    switch (orientation) {
      case "Right":
        return {
          x: baseWidth - y,
          y: x
        };
      case "Back":
        return {
          x: baseLength - x,
          y: baseWidth - y
        };
      case "Left":
        return {
          x: y,
          y: baseLength - x
        };
      default:
        return {
          x,
          y
        };
    }
  }

  /**
   * Orients every box in a snapshot into the viewer's coordinate frame.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function orientSnapshotBoxes(snapshot, orientation) {
    return snapshot.boxes.map(b => orientBox(b, snapshot.baseLength, snapshot.baseWidth, orientation));
  }

  /**
   * Compares two oriented 3D boxes along the `(1, 1, 1)` isometric viewing ray.
   * Returns `-1` when `a` must paint before `b`, `1` when `b` must paint before `a`,
   * or `0` when their screen projections do not overlap (or their 3D volumes intersect).
   */
  function compareIsoPair(a, b, eps) {
    const tMin = Math.max(b.rx - (a.rx + a.rLength), b.ry - (a.ry + a.rWidth), b.box.z - (a.box.z + a.box.height));
    const tMax = Math.min(b.rx + b.rLength - a.rx, b.ry + b.rWidth - a.ry, b.box.z + b.box.height - a.box.z);
    if (tMin >= tMax - eps) return 0;
    if (a.box.z + a.box.height <= b.box.z + eps) return -1;
    if (b.box.z + b.box.height <= a.box.z + eps) return 1;
    if (a.rx + a.rLength <= b.rx + eps) return -1;
    if (b.rx + b.rLength <= a.rx + eps) return 1;
    if (a.ry + a.rWidth <= b.ry + eps) return -1;
    if (b.ry + b.rWidth <= a.ry + eps) return 1;
    return 0;
  }

  /**
   * Sorts oriented axis-aligned boxes in exact back-to-front painter's order
   * for isometric projection (where +X goes down-right, +Y goes down-left, +Z goes up).
   * Uses Kahn's topological sort with a `1e-3` tolerance; on cyclic 3D occlusion
   * graphs (Penrose pinwheels), remaining boxes fall back to centroid depth order.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function sortBoxesForIso(oriented) {
    const n = oriented.length;
    if (n <= 1) return [...oriented];
    const eps = 1e-3;
    const inDegree = new Int32Array(n);
    const adj = Array.from({
      length: n
    }, () => []);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const cmp = compareIsoPair(oriented[i], oriented[j], eps);
        if (cmp < 0) {
          adj[i].push(j);
          inDegree[j]++;
        } else if (cmp > 0) {
          adj[j].push(i);
          inDegree[i]++;
        }
      }
    }
    const depthScores = oriented.map(o => o.rx + o.rLength / 2 + (o.ry + o.rWidth / 2) + (o.box.z + o.box.height / 2));
    const ready = [];
    for (let i = 0; i < n; i++) {
      if (inDegree[i] === 0) ready.push(i);
    }
    ready.sort((a, b) => depthScores[a] - depthScores[b]);
    const result = [];
    const visited = new Uint8Array(n);
    while (ready.length > 0) {
      const curr = ready.shift();
      visited[curr] = 1;
      result.push(oriented[curr]);
      let pushed = false;
      for (const next of adj[curr]) {
        inDegree[next]--;
        if (inDegree[next] === 0) {
          ready.push(next);
          pushed = true;
        }
      }
      if (pushed) {
        ready.sort((a, b) => depthScores[a] - depthScores[b]);
      }
    }
    if (result.length < n) {
      const remaining = Array.from({
        length: n
      }, (_, i) => i).filter(i => !visited[i]).toSorted((a, b) => depthScores[a] - depthScores[b]);
      for (const idx of remaining) {
        result.push(oriented[idx]);
      }
    }
    return result;
  }

  /**
   * Default isometric projection strategy fitting the oriented carrier, stack
   * height, and any overhanging items inside an SVG viewBox.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function createIsometricProjection(orientedLength, orientedWidth, maxVisualZ, baseDepth, viewWidth, viewHeight, padding = 30, orientedBoxes = []) {
    const cos30 = 0.8660254;
    const sin30 = 0.5;
    const rawProject = (x, y, z) => ({
      x: (x - y) * cos30,
      y: (x + y) * sin30 - z
    });
    let minPx = Infinity;
    let maxPx = -Infinity;
    let minPy = Infinity;
    let maxPy = -Infinity;
    const includePoint = (x, y, z) => {
      const p = rawProject(x, y, z);
      if (p.x < minPx) minPx = p.x;
      if (p.x > maxPx) maxPx = p.x;
      if (p.y < minPy) minPy = p.y;
      if (p.y > maxPy) maxPy = p.y;
    };
    for (const x of [0, orientedLength]) {
      for (const y of [0, orientedWidth]) {
        includePoint(x, y, -baseDepth);
        includePoint(x, y, maxVisualZ);
      }
    }
    for (const ob of orientedBoxes) {
      for (const x of [ob.rx, ob.rx + ob.rLength]) {
        for (const y of [ob.ry, ob.ry + ob.rWidth]) {
          includePoint(x, y, ob.box.z);
          includePoint(x, y, ob.box.z + ob.box.height);
        }
      }
    }
    const spanX = Math.max(1, maxPx - minPx);
    const spanY = Math.max(1, maxPy - minPy);
    const availW = Math.max(40, viewWidth - padding * 2);
    const availH = Math.max(40, viewHeight - padding * 2);
    const scale = Math.min(availW / spanX, availH / spanY);
    const offsetX = (viewWidth - spanX * scale) / 2 - minPx * scale;
    const offsetY = (viewHeight - spanY * scale) / 2 - minPy * scale + 4;
    const strategy = {
      project(x, y, z) {
        const p = rawProject(x, y, z);
        return {
          x: offsetX + p.x * scale,
          y: offsetY + p.y * scale
        };
      }
    };
    return {
      strategy,
      scale
    };
  }

  /**
   * Computes the 2D top-down layout transform for `StackLayerView` and subclasses.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function computeLayerLayout(snapshot, orientation, orientedBoxes, viewWidth, viewHeight, padX = 24, padY = 26) {
    const {
      orientedLength,
      orientedWidth
    } = getOrientedBaseSize(snapshot.baseLength, snapshot.baseWidth, orientation);
    let minX = 0;
    let minY = 0;
    let maxX = orientedLength;
    let maxY = orientedWidth;
    for (const ob of orientedBoxes) {
      minX = Math.min(minX, ob.rx);
      minY = Math.min(minY, ob.ry);
      maxX = Math.max(maxX, ob.rx + ob.rLength);
      maxY = Math.max(maxY, ob.ry + ob.rWidth);
    }
    const domainW = Math.max(1, maxX - minX);
    const domainH = Math.max(1, maxY - minY);
    const scale = Math.min(Math.max(40, viewWidth - padX * 2) / domainW, Math.max(40, viewHeight - padY * 2) / domainH);
    const ox = (viewWidth - domainW * scale) / 2 - minX * scale;
    const oy = (viewHeight - domainH * scale) / 2 - minY * scale;
    return {
      vw: viewWidth,
      vh: viewHeight,
      ox,
      oy,
      scale,
      orientedLength,
      orientedWidth,
      toSvg: (x, y) => ({
        x: ox + x * scale,
        y: oy + y * scale
      }),
      fromSvg: (sx, sy) => ({
        x: (sx - ox) / scale,
        y: (sy - oy) / scale
      })
    };
  }

  /**
   * Computes the 2D side-elevation layout transform for `StackElevationView`.
   * The vertical fit covers the load, `maxHeight` (when shown), and the carrier's
   * `wallHeight`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function computeElevationLayout(snapshot, orientation, orientedBoxes, baseDepth, showMaxHeight, viewWidth, viewHeight, wallHeight = 0) {
    const {
      orientedLength,
      orientedWidth
    } = getOrientedBaseSize(snapshot.baseLength, snapshot.baseWidth, orientation);
    const padL = 38;
    const padR = 14;
    const padT = 24;
    const padB = 34;
    let minX = 0;
    let maxX = orientedLength;
    for (const ob of orientedBoxes) {
      minX = Math.min(minX, ob.rx);
      maxX = Math.max(maxX, ob.rx + ob.rLength);
    }
    const domainX = Math.max(1, maxX - minX);
    const minZFloor = Math.max(1, Math.min(200, orientedLength * 0.25));
    const maxZ = Math.max(snapshot.totalHeight, showMaxHeight && snapshot.maxHeight > 0 ? snapshot.effectiveMaxLoadHeight : 0, wallHeight, minZFloor);
    const drawW = Math.max(40, viewWidth - padL - padR);
    const drawH = Math.max(40, viewHeight - padT - padB);
    const scale = Math.min(drawW / domainX, drawH / Math.max(1, maxZ * 1.08 + baseDepth));
    const ox = padL + (drawW - domainX * scale) / 2;
    const baseY = padT + drawH - baseDepth * scale;
    return {
      vw: viewWidth,
      vh: viewHeight,
      padL,
      padR,
      scale,
      sx: scale,
      sz: scale,
      baseY,
      baseDepth,
      orientedLength,
      orientedWidth,
      toX: x => ox + (x - minX) * scale,
      toY: z => baseY - z * scale
    };
  }

  /**
   * Formats an array of 2D points as an SVG `points` attribute string.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function formatSvgPoints(points) {
    return points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  }

  /**
   * Supported linear dimension units for {@link convertStackVolume}.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Supported target volume units for {@link convertStackVolume}.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  const LINEAR_UNIT_TO_MM = {
    mm: 1,
    cm: 10,
    m: 1000,
    in: 25.4,
    ft: 304.8
  };
  const VOLUME_UNIT_TO_MM3 = {
    mm3: 1,
    cm3: 1e3,
    dm3: 1e6,
    L: 1e6,
    m3: 1e9,
    in3: 25.4 ** 3,
    ft3: 304.8 ** 3
  };

  /**
   * Converts a volume expressed in cubic linear units (such as `StackSnapshot.usedVolume`
   * or `capacityVolume` in `mm³` or `in³`) into a target display volume unit (`m³`, `L`, `ft³`, ...).
   * Returns `0` for non-finite inputs.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function convertStackVolume(cubicValue, fromLinearUnit, toVolumeUnit) {
    if (!Number.isFinite(cubicValue) || !Object.hasOwn(LINEAR_UNIT_TO_MM, fromLinearUnit) || !Object.hasOwn(VOLUME_UNIT_TO_MM3, toVolumeUnit)) {
      return 0;
    }
    const linearFactor = LINEAR_UNIT_TO_MM[fromLinearUnit];
    const targetFactor = VOLUME_UNIT_TO_MM3[toVolumeUnit];
    return cubicValue * (linearFactor ** 3 / targetFactor);
  }
  var __exports = {
    __esModule: true
  };
  __exports.DEFAULT_BASE_LENGTH = DEFAULT_BASE_LENGTH;
  __exports.DEFAULT_BASE_WIDTH = DEFAULT_BASE_WIDTH;
  __exports.rotateOrientationClockwise = rotateOrientationClockwise;
  __exports.rotateOrientationCounterClockwise = rotateOrientationCounterClockwise;
  __exports.normalizeCategoryToken = normalizeCategoryToken;
  __exports.checkBoxCollision = checkBoxCollision;
  __exports.isPointInPolygon = isPointInPolygon;
  __exports.checkStackPlacement = checkStackPlacement;
  __exports.isInLayer = isInLayer;
  __exports.buildStackSnapshot = buildStackSnapshot;
  __exports.getOrientedBaseSize = getOrientedBaseSize;
  __exports.orientBox = orientBox;
  __exports.unorientPoint = unorientPoint;
  __exports.orientPoint = orientPoint;
  __exports.orientSnapshotBoxes = orientSnapshotBoxes;
  __exports.sortBoxesForIso = sortBoxesForIso;
  __exports.createIsometricProjection = createIsometricProjection;
  __exports.computeLayerLayout = computeLayerLayout;
  __exports.computeElevationLayout = computeElevationLayout;
  __exports.formatSvgPoints = formatSvgPoints;
  __exports.convertStackVolume = convertStackVolume;
  return __exports;
});
//# sourceMappingURL=StackHelper-dbg.js.map
