sap.ui.define(["./StackHelper", "./StackShapeRegistry", "./StackViewBaseRenderer"], function (___StackHelper, ___StackShapeRegistry, ___StackViewBaseRenderer) {
  "use strict";

  const formatSvgPoints = ___StackHelper["formatSvgPoints"];
  const getOrientedBaseSize = ___StackHelper["getOrientedBaseSize"];
  const isInLayer = ___StackHelper["isInLayer"];
  const isPointInPolygon = ___StackHelper["isPointInPolygon"];
  const orientSnapshotBoxes = ___StackHelper["orientSnapshotBoxes"];
  const sortBoxesForIso = ___StackHelper["sortBoxesForIso"];
  const computeIsoBoxCorners = ___StackShapeRegistry["computeIsoBoxCorners"];
  const extendStackRenderer = ___StackViewBaseRenderer["extendStackRenderer"];
  function safeDimension(raw, fallback, min) {
    return Number.isFinite(raw) ? Math.max(min, raw) : fallback;
  }

  /** Screen-space bounding rectangle of the 8 projected corners of an oriented box. */
  function projectedBounds(ob, proj) {
    const xs = [];
    const ys = [];
    for (const x of [ob.rx, ob.rx + ob.rLength]) {
      for (const y of [ob.ry, ob.ry + ob.rWidth]) {
        for (const z of [ob.box.z, ob.box.z + ob.box.height]) {
          const p = proj.project(x, y, z);
          xs.push(p.x);
          ys.push(p.y);
        }
      }
    }
    return {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys)
    };
  }

  /**
   * Computes the 3 visible face polygons of an oriented box for 2D screen-space
   * label occlusion testing.
   */
  function boxFacePolygons(ob, proj) {
    const {
      top,
      left,
      right
    } = computeIsoBoxCorners({
      oriented: ob,
      projection: proj
    });
    return [top, left, right];
  }
  function isLabelOccludedInIso(center, itemIndex, sorted, faceCache, proj, activeLayer) {
    // Test center + slight left/right horizontal probe so labels aren't sliced mid-word
    const probes = [center, {
      x: center.x - 10,
      y: center.y
    }, {
      x: center.x + 10,
      y: center.y
    }];
    for (let j = itemIndex + 1; j < sorted.length; j++) {
      // Ignore translucent Sheet items and dimmed layers when checking label occlusion.
      if (sorted[j].box.shape === "Sheet") continue;
      if (!isInLayer(sorted[j].box, activeLayer)) continue;
      const faces = faceCache[j] ??= boxFacePolygons(sorted[j], proj);
      for (const probe of probes) {
        if (faces.some(poly => isPointInPolygon(probe, poly))) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Renderer for `StackIsoView` (OpenUI5 Semantic Rendering `apiVersion: 4`).
   * Inherits `render`, `renderOuter`, `renderHeader`, `renderShell`, `openSvg`,
   * `renderDefs`, `renderCarrierPart`, `openItemsContainer`, and `openItemGroup`
   * from `StackViewBaseRenderer`.
   *
   * Extension points (all invoked via `this.*`): `renderOuter`, `renderHeader`,
   * `renderShell`, `renderSvg`, `renderDefs`, `renderBase`,
   * `renderMaxHeightBack`, `renderItems`, `renderItem`, `renderItemLabel`,
   * `renderCarrierFront`, `renderMaxHeightFront`, `renderOverlay`, `renderCameraBadge`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  const StackIsoViewRenderer = extendStackRenderer("ui5.misc.util.spatial.stack.StackIsoViewRenderer", {
    apiVersion: 4,
    getRootClass() {
      return "ui5MiscUtilStackIsoView";
    },
    renderSvg(rm, control) {
      const snapshot = control.getStackSnapshot();
      const orientation = control.getOrientation();
      const {
        orientedLength,
        orientedWidth
      } = getOrientedBaseSize(snapshot.baseLength, snapshot.baseWidth, orientation);
      const vw = safeDimension(control.getViewBoxWidth(), 440, 120);
      const vh = safeDimension(control.getViewBoxHeight(), 300, 120);
      const carrier = control.resolveCarrierRenderer(control.getCarrier());
      const carrierGeo = control.getCarrierGeometry(snapshot, carrier);
      const baseDepth = carrierGeo.deckHeight;
      const minZFloor = Math.max(1, Math.min(200, Math.max(orientedLength, orientedWidth) * 0.25));
      const wallHeight = control.getCarrierWallHeight(snapshot, carrier);
      const maxVisualZ = Math.max(snapshot.totalHeight, control.getShowMaxHeight() ? snapshot.maxHeight : 0, wallHeight, minZFloor);
      const orientedBoxes = orientSnapshotBoxes(snapshot, orientation);
      const sorted = sortBoxesForIso(orientedBoxes);
      const {
        strategy,
        scale
      } = control.createProjection(orientedLength, orientedWidth, maxVisualZ, baseDepth, vw, vh, orientedBoxes);
      this.openSvg(rm, control, vw, vh);
      const shapeMap = this.renderDefs(rm, control, snapshot, carrier);
      const L = orientedLength;
      const D = orientedWidth;
      const carrierCtx = {
        ...carrierGeo,
        wallHeight,
        projection: strategy,
        scale,
        farOutline: [[0, D], [0, 0], [L, 0]],
        nearOutline: [[L, 0], [L, D], [0, D]]
      };
      this.renderBase(rm, control, carrier, carrierCtx);
      const showMax = control.getShowMaxHeight() && snapshot.maxHeight > 0;
      if (showMax) {
        this.renderMaxHeightBack(rm, control, snapshot, orientedLength, orientedWidth, strategy);
      }
      this.renderItems(rm, control, sorted, strategy, scale, shapeMap);
      this.renderCarrierFront(rm, control, carrier, carrierCtx);
      if (showMax) {
        this.renderMaxHeightFront(rm, control, snapshot, orientedLength, orientedWidth, strategy, vw, sorted);
      }
      this.renderOverlay(rm, control, snapshot, strategy, scale, vw, vh);
      this.renderCameraBadge(rm, control, vw, vh);
      rm.close("svg");
    },
    renderItems(rm, control, sorted, proj, scale, shapeMap) {
      this.openItemsContainer(rm, control);
      const selectedKey = control.getSelectedKey();
      const activeLayer = control.getActiveLayer();
      const rawDimmed = control.getDimmedLayerOpacity();
      const dimmedOpacity = Number.isFinite(rawDimmed) ? Math.max(0.05, Math.min(1, rawDimmed)) : 0.2;
      const isAutoLabels = control.getShowLabels() === "Auto";
      const faceCache = [];
      for (let i = 0; i < sorted.length; i++) {
        const ob = sorted[i];
        const isSelected = selectedKey !== "" && ob.box.key === selectedKey;
        const isDimmed = !isInLayer(ob.box, activeLayer);
        const eligibleAutoLabel = isAutoLabels && !isDimmed && (activeLayer > 0 || !ob.box.isTopCovered) && Math.min(ob.rLength, ob.rWidth) * scale >= 20;
        const isLabelOccluded = eligibleAutoLabel && isLabelOccludedInIso(proj.project(ob.rx + ob.rLength / 2, ob.ry + ob.rWidth / 2, ob.box.z + ob.box.height), i, sorted, faceCache, proj, activeLayer);
        this.renderItem(rm, control, ob, proj, scale, isSelected, isDimmed, dimmedOpacity, isLabelOccluded, shapeMap, i + 1, sorted.length);
      }
      rm.close("g");
    },
    /**
     * Extension hook rendered after `renderMaxHeightFront` and before `renderCameraBadge`
     * for custom annotations, center-of-gravity markers, or carrier overlays.
     */
    renderOverlay(_rm, _control, _snapshot, _proj, _scale, _vw, _vh) {
      // Extension point for subclasses.
    },
    /**
     * Renders the carrier's back part (deck, far walls) behind the items.
     */
    renderBase(rm, control, carrier, ctx) {
      this.renderCarrierPart(rm, control, "back", () => carrier.renderIso(rm, ctx));
    },
    /**
     * Renders the carrier's front part (near walls) over the items. Skipped when
     * the carrier has no `renderIsoFront`.
     */
    renderCarrierFront(rm, control, carrier, ctx) {
      const front = carrier.renderIsoFront;
      if (front) {
        this.renderCarrierPart(rm, control, "front", () => front.call(carrier, rm, ctx));
      }
    },
    /**
     * Renders the rear vertical post and rear top edges of the `maxHeight` envelope
     * behind the stack items so depth order stays physically consistent.
     */
    renderMaxHeightBack(rm, _control, snapshot, W, D, proj) {
      const mh = snapshot.maxHeight;
      const b0 = proj.project(0, 0, 0);
      const c0 = proj.project(0, 0, mh);
      const c1 = proj.project(W, 0, mh);
      const c3 = proj.project(0, D, mh);
      rm.openStart("g").class("ui5MiscUtilStackMaxHeight").attr("aria-hidden", "true");
      if (snapshot.exceedsMaxHeight) rm.class("ui5MiscUtilStackMaxHeight--exceeded");
      rm.openEnd();
      rm.openStart("line").class("ui5MiscUtilStackMaxHeight__post").attr("x1", b0.x.toFixed(1)).attr("y1", b0.y.toFixed(1)).attr("x2", c0.x.toFixed(1)).attr("y2", c0.y.toFixed(1)).openEnd().close("line");
      rm.openStart("polyline").class("ui5MiscUtilStackMaxHeight__frame").attr("points", formatSvgPoints([c3, c0, c1])).openEnd().close("polyline");
      rm.close("g");
    },
    /**
     * Renders the front top edges and pill label of the `maxHeight` envelope
     * above the stack items, anchored above the first top corner (`c0`, `c3`, `c1`)
     * where the pill does not cover any of `boxes` (falls back to `c0`).
     */
    renderMaxHeightFront(rm, control, snapshot, W, D, proj, vw, boxes = []) {
      const mh = snapshot.maxHeight;
      const c0 = proj.project(0, 0, mh);
      const c1 = proj.project(W, 0, mh);
      const c2 = proj.project(W, D, mh);
      const c3 = proj.project(0, D, mh);
      rm.openStart("g").class("ui5MiscUtilStackMaxHeight").attr("aria-hidden", "true");
      if (snapshot.exceedsMaxHeight) rm.class("ui5MiscUtilStackMaxHeight--exceeded");
      rm.openEnd();
      rm.openStart("polyline").class("ui5MiscUtilStackMaxHeight__frame").attr("points", formatSvgPoints([c1, c2, c3])).openEnd().close("polyline");
      const unit = control.getUnitLabel() || "mm";
      const label = control.getLibraryText("STACKVIS_MAX_HEIGHT_LABEL", [Math.round(mh), unit], `Max ${Math.round(mh)} ${unit}`);
      const pillW = Math.max(54, label.length * 5.6 + 12);
      const pillH = 16;
      const maxX = (vw ?? control.getViewBoxWidth()) - pillW - 2;
      const boxRects = boxes.map(ob => projectedBounds(ob, proj));
      const pills = [c0, c3, c1].map(c => ({
        x: Math.max(2, Math.min(maxX, c.x - pillW / 2)),
        y: Math.max(2, c.y - pillH - 5)
      }));
      const pill = pills.find(p => boxRects.every(r => p.x >= r.maxX || r.minX >= p.x + pillW || p.y >= r.maxY || r.minY >= p.y + pillH)) ?? pills[0];
      this.renderMaxHeightPill(rm, label, pill.x, pill.y, pillW, pillH);
      rm.close("g");
    },
    renderItem(rm, control, ob, proj, scale, isSelected, isDimmed, dimmedOpacity, isLabelOccluded, shapeMap, posInSet, setSize) {
      this.openItemGroup(rm, control, ob.box, isSelected, isDimmed, posInSet, setSize, undefined, r => {
        if (isDimmed) {
          r.style("--ui5MiscUtilStackItem-dimmedOpacity", String(dimmedOpacity));
        }
      });
      const shapeRenderer = shapeMap.get(ob.box.shape) ?? control.resolveShapeRenderer(ob.box.shape);
      shapeRenderer.renderIso(rm, {
        controlId: control.getId(),
        orientation: control.getOrientation(),
        oriented: ob,
        item: ob.box.ref,
        projection: proj,
        scale,
        isSelected,
        isDimmed
      });
      this.renderItemLabel(rm, control, ob, proj, scale, isDimmed, isLabelOccluded);
      rm.close("g");
    },
    renderItemLabel(rm, control, ob, proj, scale, isDimmed, isLabelOccluded) {
      const mode = control.getShowLabels();
      if (mode === "Never") return;
      if (mode === "Auto") {
        const activeLayer = control.getActiveLayer();
        if (isDimmed || activeLayer === 0 && ob.box.isTopCovered || isLabelOccluded) return;
        const minScreenSpan = Math.min(ob.rLength, ob.rWidth) * scale;
        if (minScreenSpan < 20) return;
      }
      const center = proj.project(ob.rx + ob.rLength / 2, ob.ry + ob.rWidth / 2, ob.box.z + ob.box.height);
      const label = this.formatItemLabel(control, ob.box);
      if (!label) return;
      rm.openStart("text").class("ui5MiscUtilStackItem__label").attr("x", center.x.toFixed(1)).attr("y", (center.y + 3.5).toFixed(1)).attr("text-anchor", "middle").attr("aria-hidden", "true");
      if (ob.box.shape === "Sheet") rm.class("ui5MiscUtilStackItem__label--onSurface");
      rm.openEnd().text(label).close("text");
    },
    renderCameraBadge(rm, control, _vw, vh) {
      const badgeText = control.getViewBadgeText();
      rm.openStart("text").class("ui5MiscUtilStackView__annotation").attr("x", "10").attr("y", String(vh - 8)).attr("aria-hidden", "true").openEnd().text(badgeText).close("text");
    }
  });
  return StackIsoViewRenderer;
});
//# sourceMappingURL=StackIsoViewRenderer-dbg.js.map
