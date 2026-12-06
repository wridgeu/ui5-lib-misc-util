sap.ui.define(["sap/base/Log", "./StackHelper"], function (Log, ___StackHelper) {
  "use strict";

  const formatSvgPoints = ___StackHelper["formatSvgPoints"];
  const LOG_COMPONENT = "ui5.misc.util.spatial.stack.StackShapeRegistry";

  /**
   * Geometry context passed to `StackShapeRenderer.renderIso`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Geometry context passed to `StackShapeRenderer.renderElevation` and `renderTop`.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  /**
   * Extensibility interface for item geometries in `spatial/stack`.
   *
   * Built-in shapes (`Box`, `OpenCrate`, `Cylinder`, `Sheet`) implement this
   * interface. Consumers can register additional domain shapes (e.g. barrels,
   * shrink-wrapped bundles, roll-cage frames) globally via {@link registerStackShape}
   * or per-control by overriding `StackViewBase#resolveShapeRenderer`.
   *
   * CSS contract: custom shapes should apply `.ui5MiscUtilStackItem__backing`,
   * `.ui5MiscUtilStackItem__faceTop`, `.ui5MiscUtilStackItem__faceLeft`,
   * `.ui5MiscUtilStackItem__faceRight` (or `.ui5MiscUtilStackItem__sheetTop`),
   * and `.ui5MiscUtilStackItem__underlayFace` (when `isUnderlay` is `true`) so theme
   * tokens, semantic states, selection contours, overhang cues, and high-contrast
   * styles apply automatically.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */

  function emitPolygon(rm, pts, cssClass) {
    rm.openStart("polygon").class(cssClass).attr("points", formatSvgPoints(pts)).openEnd().close("polygon");
  }
  function emitRect(rm, cssClass, x, y, width, height, rx) {
    rm.openStart("rect").class(cssClass).attr("x", x.toFixed(1)).attr("y", y.toFixed(1)).attr("width", width.toFixed(1)).attr("height", height.toFixed(1));
    if (rx) rm.attr("rx", rx);
    rm.openEnd().close("rect");
  }
  function emitEllipse(rm, cssClass, cx, cy, rx, ry, angleDeg = 0) {
    rm.openStart("ellipse").class(cssClass).attr("cx", cx.toFixed(1)).attr("cy", cy.toFixed(1)).attr("rx", rx.toFixed(1)).attr("ry", ry.toFixed(1));
    if (Math.abs(angleDeg) > 0.05) {
      rm.attr("transform", `rotate(${angleDeg.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
    }
    rm.openEnd().close("ellipse");
  }

  /**
   * Computes the three visible isometric face polygons (`top`, `left`, `right`)
   * for an oriented axis-aligned box. Exported for reuse by custom shape renderers.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function computeIsoBoxCorners(ctx) {
    const {
      oriented,
      projection
    } = ctx;
    const x0 = oriented.rx;
    const x1 = oriented.rx + oriented.rLength;
    const y0 = oriented.ry;
    const y1 = oriented.ry + oriented.rWidth;
    const z0 = oriented.box.z;
    const z1 = oriented.box.z + oriented.box.height;
    const t0 = projection.project(x0, y0, z1);
    const t1 = projection.project(x1, y0, z1);
    const t2 = projection.project(x1, y1, z1);
    const t3 = projection.project(x0, y1, z1);
    const b1 = projection.project(x1, y0, z0);
    const b2 = projection.project(x1, y1, z0);
    const b3 = projection.project(x0, y1, z0);
    return {
      top: [t0, t1, t2, t3],
      left: [t3, t2, b2, b3],
      right: [t1, t2, b2, b1]
    };
  }
  const BoxShapeRenderer = {
    renderIso(rm, ctx) {
      const {
        top,
        left,
        right
      } = computeIsoBoxCorners(ctx);
      emitPolygon(rm, left, "ui5MiscUtilStackItem__backing");
      emitPolygon(rm, right, "ui5MiscUtilStackItem__backing");
      emitPolygon(rm, top, "ui5MiscUtilStackItem__backing");
      emitPolygon(rm, left, "ui5MiscUtilStackItem__faceLeft");
      emitPolygon(rm, right, "ui5MiscUtilStackItem__faceRight");
      emitPolygon(rm, top, "ui5MiscUtilStackItem__faceTop");
    },
    renderElevation(rm, ctx) {
      emitRect(rm, "ui5MiscUtilStackItem__backing", ctx.x, ctx.y, ctx.width, ctx.height, "2.5");
      emitRect(rm, "ui5MiscUtilStackItem__faceTop", ctx.x, ctx.y, ctx.width, ctx.height, "2.5");
    },
    renderTop(rm, ctx) {
      if (!ctx.isUnderlay) {
        emitRect(rm, "ui5MiscUtilStackItem__backing", ctx.x, ctx.y, ctx.width, ctx.height, "3");
      }
      emitRect(rm, ctx.isUnderlay ? "ui5MiscUtilStackItem__underlayFace" : "ui5MiscUtilStackItem__faceTop", ctx.x, ctx.y, ctx.width, ctx.height, "3");
    }
  };
  const OpenCrateShapeRenderer = {
    renderIso(rm, ctx) {
      BoxShapeRenderer.renderIso(rm, ctx);
      const {
        oriented,
        projection
      } = ctx;
      const insetX = Math.min(oriented.rLength * 0.14, 45);
      const insetY = Math.min(oriented.rWidth * 0.14, 45);
      const z1 = oriented.box.z + oriented.box.height;
      const inner = [projection.project(oriented.rx + insetX, oriented.ry + insetY, z1), projection.project(oriented.rx + oriented.rLength - insetX, oriented.ry + insetY, z1), projection.project(oriented.rx + oriented.rLength - insetX, oriented.ry + oriented.rWidth - insetY, z1), projection.project(oriented.rx + insetX, oriented.ry + oriented.rWidth - insetY, z1)];
      emitPolygon(rm, inner, "ui5MiscUtilStackItem__crateInner");
    },
    renderElevation(rm, ctx) {
      BoxShapeRenderer.renderElevation(rm, ctx);
      const rimH = Math.min(ctx.height, Math.max(2, Math.min(ctx.height * 0.18, 7)));
      emitRect(rm, "ui5MiscUtilStackItem__crateRim", ctx.x, ctx.y, ctx.width, rimH);
    },
    renderTop(rm, ctx) {
      BoxShapeRenderer.renderTop(rm, ctx);
      if (!ctx.isUnderlay && ctx.width > 16 && ctx.height > 16) {
        const inset = Math.max(3, Math.min(ctx.width, ctx.height) * 0.12);
        emitRect(rm, "ui5MiscUtilStackItem__crateInner", ctx.x + inset, ctx.y + inset, ctx.width - inset * 2, ctx.height - inset * 2, "2");
      }
    }
  };

  /**
   * Projects a horizontal ellipse inscribed in `[rx .. rx+rLength] x [ry .. ry+rWidth]`
   * through any linear `StackProjectionStrategy`, returning exact semi-axes, tilt angle,
   * and horizontal silhouette tangent offsets.
   */
  function projectHorizontalEllipse(center, edgeRight, edgeFront) {
    const ux = edgeRight.x - center.x;
    const uy = edgeRight.y - center.y;
    const vx = edgeFront.x - center.x;
    const vy = edgeFront.y - center.y;
    const mxx = ux * ux + vx * vx;
    const myy = uy * uy + vy * vy;
    const mxy = ux * uy + vx * vy;
    const avg = (mxx + myy) / 2;
    const diff = (mxx - myy) / 2;
    const disc = Math.hypot(diff, mxy);
    const rx = Math.max(3, Math.sqrt(Math.max(0, avg + disc)));
    const ry = Math.max(2, Math.sqrt(Math.max(0, avg - disc)));
    const angleDeg = 0.5 * Math.atan2(2 * mxy, mxx - myy) * 180 / Math.PI;
    const extX = Math.max(3, Math.sqrt(Math.max(0, mxx)));
    const extY = mxx > 1e-6 ? mxy / extX : 0;
    return {
      rx,
      ry,
      angleDeg,
      extX,
      extY
    };
  }
  const CYLINDER_SHADE_STOPS = [["0%", "#000000", "0.14"], ["24%", "#ffffff", "0.18"], ["55%", "#ffffff", "0"], ["100%", "#000000", "0.24"]];
  const CylinderShapeRenderer = {
    renderDefs(rm, controlId) {
      rm.openStart("linearGradient", `${controlId}-cyl-shade`).attr("x1", "0%").attr("y1", "0%").attr("x2", "100%").attr("y2", "0%").openEnd();
      for (const [offset, color, opacity] of CYLINDER_SHADE_STOPS) {
        rm.openStart("stop").attr("offset", offset).attr("stop-color", color).attr("stop-opacity", opacity).openEnd().close("stop");
      }
      rm.close("linearGradient");
    },
    renderIso(rm, ctx) {
      const {
        oriented,
        projection
      } = ctx;
      const cx3 = oriented.rx + oriented.rLength / 2;
      const cy3 = oriented.ry + oriented.rWidth / 2;
      const z0 = oriented.box.z;
      const z1 = oriented.box.z + oriented.box.height;
      const topCenter = projection.project(cx3, cy3, z1);
      const botCenter = projection.project(cx3, cy3, z0);
      const edgeRight = projection.project(oriented.rx + oriented.rLength, cy3, z1);
      const edgeFront = projection.project(cx3, oriented.ry + oriented.rWidth, z1);
      const ell = projectHorizontalEllipse(topCenter, edgeRight, edgeFront);

      // Cylinder body path: left tangent down -> lower elliptical arc -> right tangent up
      const lxTop = topCenter.x - ell.extX;
      const lyTop = topCenter.y - ell.extY;
      const lxBot = botCenter.x - ell.extX;
      const lyBot = botCenter.y - ell.extY;
      const rxBot = botCenter.x + ell.extX;
      const ryBot = botCenter.y + ell.extY;
      const rxTop = topCenter.x + ell.extX;
      const ryTop = topCenter.y + ell.extY;
      const bodyPath = `M ${lxTop.toFixed(1)},${lyTop.toFixed(1)} ` + `L ${lxBot.toFixed(1)},${lyBot.toFixed(1)} ` + `A ${ell.rx.toFixed(1)},${ell.ry.toFixed(1)} ${ell.angleDeg.toFixed(1)} 0,0 ${rxBot.toFixed(1)},${ryBot.toFixed(1)} ` + `L ${rxTop.toFixed(1)},${ryTop.toFixed(1)} Z`;
      rm.openStart("path").class("ui5MiscUtilStackItem__backing").attr("d", bodyPath).openEnd().close("path");
      rm.openStart("path").class("ui5MiscUtilStackItem__faceLeft").attr("d", bodyPath).openEnd().close("path");
      emitEllipse(rm, "ui5MiscUtilStackItem__backing", topCenter.x, topCenter.y, ell.rx, ell.ry, ell.angleDeg);
      emitEllipse(rm, "ui5MiscUtilStackItem__faceTop", topCenter.x, topCenter.y, ell.rx, ell.ry, ell.angleDeg);
    },
    renderElevation(rm, ctx) {
      emitRect(rm, "ui5MiscUtilStackItem__backing", ctx.x, ctx.y, ctx.width, ctx.height, "4");
      emitRect(rm, "ui5MiscUtilStackItem__faceTop", ctx.x, ctx.y, ctx.width, ctx.height, "4");
      rm.openStart("rect").class("ui5MiscUtilStackItem__cylShade").attr("x", ctx.x.toFixed(1)).attr("y", ctx.y.toFixed(1)).attr("width", ctx.width.toFixed(1)).attr("height", ctx.height.toFixed(1)).attr("rx", "4").attr("fill", `url(#${ctx.controlId}-cyl-shade)`).openEnd().close("rect");
      if (ctx.height > 18 && ctx.width > 4) {
        const y1 = ctx.y + ctx.height * 0.33;
        const y2 = ctx.y + ctx.height * 0.67;
        const x1 = ctx.x + 1.5;
        const x2 = ctx.x + ctx.width - 1.5;
        rm.openStart("line").class("ui5MiscUtilStackItem__detailLine").attr("x1", x1.toFixed(1)).attr("y1", y1.toFixed(1)).attr("x2", x2.toFixed(1)).attr("y2", y1.toFixed(1)).openEnd().close("line");
        rm.openStart("line").class("ui5MiscUtilStackItem__detailLine").attr("x1", x1.toFixed(1)).attr("y1", y2.toFixed(1)).attr("x2", x2.toFixed(1)).attr("y2", y2.toFixed(1)).openEnd().close("line");
      }
    },
    renderTop(rm, ctx) {
      const cx = ctx.x + ctx.width / 2;
      const cy = ctx.y + ctx.height / 2;
      const rx = Math.max(2, ctx.width / 2);
      const ry = Math.max(2, ctx.height / 2);
      if (!ctx.isUnderlay) {
        emitEllipse(rm, "ui5MiscUtilStackItem__backing", cx, cy, rx, ry);
      }
      emitEllipse(rm, ctx.isUnderlay ? "ui5MiscUtilStackItem__underlayFace" : "ui5MiscUtilStackItem__faceTop", cx, cy, rx, ry);
    }
  };
  const SheetShapeRenderer = {
    occludesLabels: false,
    labelOnSurface: true,
    skipGap: true,
    renderIso(rm, ctx) {
      const {
        top,
        left,
        right
      } = computeIsoBoxCorners(ctx);
      emitPolygon(rm, left, "ui5MiscUtilStackItem__sheetEdge");
      emitPolygon(rm, right, "ui5MiscUtilStackItem__sheetEdge");
      emitPolygon(rm, top, "ui5MiscUtilStackItem__sheetTop");
    },
    renderElevation(rm, ctx) {
      const h = Math.max(4, ctx.height);
      emitRect(rm, "ui5MiscUtilStackItem__sheetTop", ctx.x, ctx.y + (ctx.height - h) / 2, ctx.width, h, "1.5");
    },
    renderTop(rm, ctx) {
      emitRect(rm, ctx.isUnderlay ? "ui5MiscUtilStackItem__underlayFace" : "ui5MiscUtilStackItem__sheetTop", ctx.x, ctx.y, ctx.width, ctx.height, "2");
    }
  };

  /** Immutable built-in shape table; custom registrations layer on top without destroying built-ins. */
  const BUILTIN_SHAPES = new Map([["Box", BoxShapeRenderer], ["OpenCrate", OpenCrateShapeRenderer], ["Cylinder", CylinderShapeRenderer], ["Sheet", SheetShapeRenderer]]);

  /**
   * Custom shape registrations layered over {@link BUILTIN_SHAPES}.
   * In FLP multi-app environments, unregister custom shapes in `Component.exit()`
   * or prefer instance-scoped overrides via `StackViewBase#resolveShapeRenderer`.
   */
  const customShapes = new Map();

  /**
   * Registers a custom geometric shape renderer under `name`.
   * Overriding a built-in name is reversible via {@link unregisterStackShape}.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function registerStackShape(name, renderer) {
    const trimmed = name.trim();
    if (!trimmed) {
      Log.warning("registerStackShape: shape name must be non-empty.", undefined, LOG_COMPONENT);
      return;
    }
    customShapes.set(trimmed, renderer);
  }

  /**
   * Unregisters a custom shape registration (or restores a built-in shape if it was
   * overridden). Returns `false` if `name` has no custom registration.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function unregisterStackShape(name) {
    return customShapes.delete(name.trim());
  }

  /**
   * Clears all custom shape registrations, restoring the built-in defaults.
   * Useful in tests and FLP `Component.exit()` cleanup.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function resetStackShapes() {
    customShapes.clear();
  }

  /**
   * Resolves a shape renderer by name, checking custom registrations before built-ins
   * and falling back to `"Box"` (with a warning) when unknown.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function getStackShape(name) {
    const trimmed = name.trim();
    const found = customShapes.get(trimmed) ?? BUILTIN_SHAPES.get(trimmed);
    if (found) return found;
    Log.warning(`StackView: unknown shape "${name}"; falling back to "Box".`, undefined, LOG_COMPONENT);
    return customShapes.get("Box") ?? BoxShapeRenderer;
  }

  /**
   * Returns the list of all currently registered shape names (built-ins + custom).
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  function listStackShapes() {
    return Array.from(new Set([...BUILTIN_SHAPES.keys(), ...customShapes.keys()]));
  }
  var __exports = {
    __esModule: true
  };
  __exports.computeIsoBoxCorners = computeIsoBoxCorners;
  __exports.registerStackShape = registerStackShape;
  __exports.unregisterStackShape = unregisterStackShape;
  __exports.resetStackShapes = resetStackShapes;
  __exports.getStackShape = getStackShape;
  __exports.listStackShapes = listStackShapes;
  return __exports;
});
//# sourceMappingURL=StackShapeRegistry-dbg.js.map
