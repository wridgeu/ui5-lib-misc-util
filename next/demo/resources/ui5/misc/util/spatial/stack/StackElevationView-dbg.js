sap.ui.define(["./StackHelper", "./StackViewBase", "./StackElevationViewRenderer", "../GridDomUtils"], function (___StackHelper, __StackViewBase, __StackElevationViewRenderer, ___GridDomUtils) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const computeElevationLayout = ___StackHelper["computeElevationLayout"];
  const orientSnapshotBoxes = ___StackHelper["orientSnapshotBoxes"];
  const StackViewBase = _interopRequireDefault(__StackViewBase);
  const StackElevationViewRenderer = _interopRequireDefault(__StackElevationViewRenderer);
  const applyRovingTabIndex = ___GridDomUtils["applyRovingTabIndex"];
  /**
   * Orthographic 2D side-elevation control and interactive layer stepper for
   * `spatial/stack`. Displays vertical stack profile, carrier deck, `maxHeight`
   * clearance line, and keyboard/pointer-accessible layer bands (`L1`, `L2`, …)
   * that drive two-way bound `activeLayer`.
   *
   * Syncs with `StackIsoView` and `StackLayerView` through shared model bindings
   * (`items`, `selectedKey`, `activeLayer`, `orientation`).
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  const StackElevationView = StackViewBase.extend("ui5.misc.util.spatial.stack.StackElevationView", {
    renderer: StackElevationViewRenderer,
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * When `true` (default), clicking or activating the currently active layer
         * band toggles `activeLayer` back to `0` (All layers). When `false`,
         * activating a band always selects that layer.
         */
        allowToggleAll: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
         * Clamped to `[0.05, 1]`.
         */
        dimmedLayerOpacity: {
          type: "float",
          group: "Appearance",
          defaultValue: 0.3
        },
        /** Logical SVG viewBox width in pixels (clamped to a minimum of `120`). */
        viewBoxWidth: {
          type: "int",
          group: "Dimension",
          defaultValue: 320
        },
        /** Logical SVG viewBox height in pixels (clamped to a minimum of `120`). */
        viewBoxHeight: {
          type: "int",
          group: "Dimension",
          defaultValue: 260
        }
      }
    },
    constructor: function _constructor(id, settings) {
      StackViewBase.prototype.constructor.call(this, id, settings);
    },
    /**
     * Computes the 2D elevation layout transform for rendering or subclass overlays.
     */
    computeLayout: function _computeLayout(snapshot = this.getStackSnapshot(), orientedBoxes, baseDepth, wallHeight) {
      const orientation = this.getOrientation();
      const oriented = orientedBoxes ?? orientSnapshotBoxes(snapshot, orientation);
      const vw = Number.isFinite(this.getViewBoxWidth()) ? Math.max(120, this.getViewBoxWidth()) : 320;
      const vh = Number.isFinite(this.getViewBoxHeight()) ? Math.max(120, this.getViewBoxHeight()) : 260;
      const carrier = baseDepth === undefined || wallHeight === undefined ? this.resolveCarrierRenderer(this.getCarrier()) : undefined;
      return computeElevationLayout(snapshot, orientation, oriented, baseDepth ?? this.getBaseDepth(carrier), this.getShowMaxHeight(), vw, vh, wallHeight ?? this.getCarrierWallHeight(snapshot, carrier));
    },
    /** Handles layer band activation, toggling back to `0` (all) when `allowToggleAll` is enabled. */onLayerBandTap: function _onLayerBandTap(layer, browserEvent) {
      const nextLayer = this.getAllowToggleAll() && this.getActiveLayer() === layer ? 0 : layer;
      this.activateLayer(nextLayer, browserEvent);
    },
    /** Preserves focus on the active layer band across re-renders triggered by `setActiveLayer`. */getFocusInfo: function _getFocusInfo() {
      const info = StackViewBase.prototype.getFocusInfo.call(this);
      const dom = this.getDomRef();
      const active = document.activeElement;
      const bandEl = active instanceof Element ? active.closest("[data-stackvis-band-layer]") : null;
      if (bandEl && dom?.contains(bandEl) && bandEl.id) {
        info.bandId = bandEl.id;
      }
      return info;
    },
    _syncBandRovingTabIndex: function _syncBandRovingTabIndex(dom, activeBand) {
      applyRovingTabIndex(dom.querySelectorAll("[data-stackvis-band-layer]"), activeBand);
    },
    /** Keeps layer-band roving tabindex synced on direct pointer or programmatic focus. */onfocusin: function _onfocusin(oEvent) {
      const target = oEvent.target instanceof Element ? oEvent.target : null;
      const dom = this.getDomRef();
      const bandEl = target?.closest("[data-stackvis-band-layer]");
      if (bandEl && dom?.contains(bandEl)) {
        this._syncBandRovingTabIndex(dom, bandEl);
        return;
      }
      StackViewBase.prototype.onfocusin.call(this, oEvent);
    },
    /** Restores focus onto the previously focused layer band without jump-scrolling the viewport. */applyFocusInfo: function _applyFocusInfo(oFocusInfo) {
      const dom = this.getDomRef();
      if (oFocusInfo?.bandId && dom) {
        const bandEl = document.getElementById(oFocusInfo.bandId);
        if (bandEl && dom.contains(bandEl) && (bandEl instanceof HTMLElement || bandEl instanceof SVGElement)) {
          this._syncBandRovingTabIndex(dom, bandEl);
          bandEl.focus({
            preventScroll: oFocusInfo.preventScroll !== false
          });
          return this;
        }
      }
      return StackViewBase.prototype.applyFocusInfo.call(this, oFocusInfo);
    },
    _moveBandFocus: function _moveBandFocus(oEvent, getNextIndex) {
      const marked = oEvent;
      const target = oEvent.target instanceof Element ? oEvent.target : null;
      const bandEl = target?.closest("[data-stackvis-band-layer]");
      const dom = this.getDomRef();
      if (marked.isMarked?.() || !bandEl || !dom?.contains(bandEl)) return false;
      const bands = Array.from(dom.querySelectorAll("[data-stackvis-band-layer]"));
      const idx = bands.indexOf(bandEl);
      if (idx < 0) return false;
      oEvent.preventDefault();
      marked.setMarked?.();
      const next = bands[getNextIndex(idx, bands.length)];
      this._syncBandRovingTabIndex(dom, next);
      if (next instanceof HTMLElement || next instanceof SVGElement) {
        next.focus();
      }
      return true;
    },
    onsapup: function _onsapup(oEvent) {
      if (!this._moveBandFocus(oEvent, (i, n) => (i + 1) % n)) {
        StackViewBase.prototype.onsapup.call(this, oEvent);
      }
    },
    onsapdown: function _onsapdown(oEvent) {
      if (!this._moveBandFocus(oEvent, (i, n) => (i - 1 + n) % n)) {
        StackViewBase.prototype.onsapdown.call(this, oEvent);
      }
    },
    onsaphome: function _onsaphome(oEvent) {
      if (!this._moveBandFocus(oEvent, () => 0)) {
        StackViewBase.prototype.onsaphome.call(this, oEvent);
      }
    },
    onsapend: function _onsapend(oEvent) {
      if (!this._moveBandFocus(oEvent, (_i, n) => n - 1)) {
        StackViewBase.prototype.onsapend.call(this, oEvent);
      }
    }
  });
  return StackElevationView;
});
//# sourceMappingURL=StackElevationView-dbg.js.map
