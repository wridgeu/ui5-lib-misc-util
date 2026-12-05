sap.ui.define(["sap/ui/core/Control", "sap/ui/core/ControlBehavior", "sap/ui/core/Element", "sap/ui/core/InvisibleMessage", "sap/ui/core/library", "sap/base/i18n/Localization", "sap/base/Log", "sap/ui/core/Lib", "../StateText", "./StackHelper", "./StackCarrierRegistry", "./StackShapeRegistry"], function (Control, ControlBehavior, UI5Element, InvisibleMessage, sap_ui_core_library, Localization, Log, Lib, ___StateText, ___StackHelper, ___StackCarrierRegistry, ___StackShapeRegistry) {
  "use strict";

  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const getStateText = ___StateText["getStateText"];
  const buildStackSnapshot = ___StackHelper["buildStackSnapshot"];
  const checkStackPlacement = ___StackHelper["checkStackPlacement"];
  const getOrientedBaseSize = ___StackHelper["getOrientedBaseSize"];
  const orientPoint = ___StackHelper["orientPoint"];
  const rotateOrientationClockwise = ___StackHelper["rotateOrientationClockwise"];
  const rotateOrientationCounterClockwise = ___StackHelper["rotateOrientationCounterClockwise"];
  const getStackCarrier = ___StackCarrierRegistry["getStackCarrier"];
  const getStackShape = ___StackShapeRegistry["getStackShape"];
  /**
   * Abstract base control for `spatial/stack` views (`StackIsoView`,
   * `StackElevationView`, `StackLayerView`).
   *
   * Encapsulates shared carrier geometry, two-way bindable selection and
   * layer focus (`selectedKey`, `activeLayer`, `orientation`), accessibility
   * labelling, roving-tabindex keyboard navigation via UI5 `onsap*` pseudo-events,
   * and cached snapshot calculation with deduplicated `sap/base/Log` warnings.
   *
   * Subclasses can extend `StackViewBase` directly and override protected hooks
   * such as {@link resolveShapeRenderer}, {@link resolveCarrierRenderer},
   * {@link onLayerBandTap}, and {@link activateItem}.
   *
   * @namespace ui5.misc.util.spatial.stack
   * @since 0.2.0
   */
  const StackViewBase = Control.extend("ui5.misc.util.spatial.stack.StackViewBase", {
    renderer: null,
    metadata: {
      library: "ui5.misc.util",
      abstract: true,
      properties: {
        /** Outer container width (CSS size). */
        width: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: ""
        },
        /** Outer container height (CSS size). */
        height: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: ""
        },
        /**
         * Optional header title rendered above the shell. Ignored when the `header`
         * aggregation is populated (mutually exclusive with `header`).
         */
        title: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Optional header subtitle rendered above the shell. Ignored when the `header`
         * aggregation is populated (mutually exclusive with `header`).
         */
        subtitle: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Text alignment for the property-driven `title`/`subtitle` header. Ignored when
         * the `header` aggregation is populated.
         */
        headerTextAlign: {
          type: "sap.ui.core.TextAlign",
          group: "Appearance",
          defaultValue: "Begin"
        },
        /** Shell corner style (`Rounded` or `Sharp`). */
        cornerShape: {
          type: "ui5.misc.util.spatial.CornerShape",
          group: "Appearance",
          defaultValue: "Rounded"
        },
        /** Carrier base length along the X axis (default Euro pallet: `1200`). */
        baseLength: {
          type: "float",
          group: "Dimension",
          defaultValue: 1200
        },
        /** Carrier base width along the Y axis (default Euro pallet: `800`). */
        baseWidth: {
          type: "float",
          group: "Dimension",
          defaultValue: 800
        },
        /**
         * Optional maximum stack height limit (`0` = no limit).
         * Visual guide lines render in `StackIsoView` and `StackElevationView` when
         * `showMaxHeight` is `true`, while `--exceedsHeight` highlighting and ARIA are gated
         * by `showMaxHeight` in all three views. `getStackSnapshot()` and `checkPlacement()`
         * always evaluate `maxHeight > 0` regardless of `showMaxHeight`.
         */
        maxHeight: {
          type: "float",
          group: "Dimension",
          defaultValue: 0
        },
        /**
         * Load carrier drawn beneath and around the items: a built-in (`"Pallet"`,
         * `"Platform"`, `"None"`) or any carrier registered via `registerStackCarrier`.
         * Unknown names log a warning and fall back to `"Pallet"`. In `StackLayerView`,
         * `"Pallet"` and `"Platform"` render identically (filled top-down deck).
         */
        carrier: {
          type: "ui5.misc.util.spatial.stack.StackCarrier",
          group: "Appearance",
          defaultValue: "Pallet"
        },
        /**
         * Opacity of the carrier's front part (near walls drawn over the items),
         * clamped to `[0, 1]`. Only carriers with a front part (e.g. walled carriers)
         * are affected.
         */
        carrierFrontOpacity: {
          type: "float",
          group: "Appearance",
          defaultValue: 0.35
        },
        /**
         * Visual thickness of the carrier deck in coordinate units (Euro pallet: `144`).
         * Ignored for deckless carriers (`"None"`, or `hasDeck: false`) and in `StackLayerView`.
         * Values `<= 0` or non-finite treat deck thickness as `0` (rendered as an outline/line).
         */
        baseHeight: {
          type: "float",
          group: "Dimension",
          defaultValue: 144
        },
        /**
         * Display unit suffix appended to height/dimension annotations (e.g. `"mm"`, `"cm"`).
         * Empty string (`""`) falls back to `"mm"`.
         */
        unitLabel: {
          type: "string",
          group: "Data",
          defaultValue: "mm"
        },
        /**
         * Key of the currently selected item (`""` = none). Two-way bindable across
         * sibling views. Activating the already-selected item toggles it back to `""`;
         * unmatched keys are retained without throwing. Updates `--selected`,
         * `aria-selected` (or `aria-current` when `selectionEnabled` is `false`),
         * and roving tabindex in place without re-rendering.
         */
        selectedKey: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Whether user activation updates `selectedKey`. When `false`, the item
         * cursor switches to `default` and `itemPress` still fires with
         * `nextSelectedKey: ""` and `selectionChanged: false`; programmatic
         * `setSelectedKey()` still works. Keyless items (`key=""`) never change `selectedKey`.
         */
        selectionEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Focused 1-based layer number (`0` = all layers). Two-way bindable across
         * `StackIsoView`, `StackElevationView`, and `StackLayerView`:
         * - `StackIsoView` / `StackElevationView`: dims items that do not occupy the active layer,
         *   using `dimmedLayerOpacity` (`StackElevationView` bands also drive `activeLayer`,
         *   governed by `allowToggleAll`).
         * - `StackLayerView`: slices to the items occupying the active layer (with lower-layer
         *   `showUnderlay` when `> 1`), or shows all layers when `0`.
         *
         * An item occupies its seat layer (`StackItem` `layer`) and every higher layer whose
         * seat level lies inside its height, so a tall item standing beside two tiers stays in
         * focus for both. In a layer above its seat it is drawn as taken space
         * (`ui5MiscUtilStackItem--continued`: faded, dashed faces), not as a placement in that
         * layer, and layer band item counts include only seated items.
         * Negative or non-finite values clamp to `0` with a `sap/base/Log` warning.
         */
        activeLayer: {
          type: "int",
          group: "Data",
          defaultValue: 0
        },
        /**
         * Four-way viewing orientation (`Front`, `Right`, `Back`, `Left`).
         * Two-way bindable across sibling views.
         */
        orientation: {
          type: "ui5.misc.util.spatial.stack.StackOrientation",
          group: "Appearance",
          defaultValue: "Front"
        },
        /**
         * Item label policy (`Auto`, `Always`, or `Never`).
         * Because `#N` build-order prefixes (`showSequence` / `StackItem.sequence`) are
         * rendered as part of the item label, they are also hidden when `showLabels="Never"`
         * or suppressed by `showLabels="Auto"`.
         */
        showLabels: {
          type: "ui5.misc.util.spatial.stack.StackLabelMode",
          group: "Appearance",
          defaultValue: "Auto"
        },
        /** Highlights items whose footprint extends past `baseLength x baseWidth`. */
        showOverhang: {
          type: "boolean",
          group: "Appearance",
          defaultValue: true
        },
        /**
         * Controls `maxHeight` visual/ARIA indicators when `maxHeight > 0`.
         * The height guide renders in `StackIsoView` and `StackElevationView` only, while
         * `showMaxHeight` gates `--exceedsHeight` highlighting and ARIA in all three views.
         * `getStackSnapshot()` and `checkPlacement()` always evaluate `maxHeight > 0`
         * regardless of `showMaxHeight`.
         */
        showMaxHeight: {
          type: "boolean",
          group: "Appearance",
          defaultValue: true
        },
        /**
         * Renders `#N` build-order prefixes on items with `StackItem.sequence > 0` and
         * includes `"Step N"` in their ARIA description. Because `#N` is rendered as part
         * of the item label, visual badges are hidden when `showLabels="Never"` or
         * suppressed by `showLabels="Auto"`.
         */
        showSequence: {
          type: "boolean",
          group: "Appearance",
          defaultValue: true
        }
      },
      aggregations: {
        /** 3D items placed on the load carrier. */
        items: {
          type: "ui5.misc.util.spatial.stack.StackItem",
          multiple: true,
          singularName: "item"
        },
        /**
         * Optional custom header controls above the shell. Mutually exclusive with the
         * property-driven header: when populated, `title`, `subtitle`, and `headerTextAlign`
         * are ignored. The shell carries `role="region"` and `aria-labelledby` pointing
         * to the header container, so at least one child should contribute an accessible name.
         * For toolbar-style headers, wrap the view inside a `sap.m.Panel` instead.
         */
        header: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "header"
        }
      },
      defaultAggregation: "items",
      associations: {
        /** External labelling controls merged into `aria-labelledby` on the shell region. */
        ariaLabelledBy: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "ariaLabelledBy"
        }
      },
      events: {
        /**
         * Fired when the user activates an item (click/tap or Enter/Space).
         * Call `preventDefault()` synchronously inside the handler to suppress the automatic
         * `selectedKey` update. When `selectionEnabled` is `false` or the item has no `key`
         * (`key=""`), `selectedKey` is not changed (`selectionChanged: false`).
         */
        itemPress: {
          allowPreventDefault: true,
          parameters: {
            /** The activated `StackItem` element. */
            item: {
              type: "ui5.misc.util.spatial.stack.StackItem"
            },
            /** The `key` property of the activated item. */
            key: {
              type: "string"
            },
            /** The resolved 1-based layer index of the activated item. */
            layer: {
              type: "int"
            },
            /** Whether the item will be selected after this activation. */
            selected: {
              type: "boolean"
            },
            /** The `selectedKey` value before this activation. */
            previousSelectedKey: {
              type: "string"
            },
            /** The `selectedKey` value that will be applied unless `preventDefault()` is called (`""` when `selectionEnabled` is `false` or toggling off). */
            nextSelectedKey: {
              type: "string"
            },
            /** Whether `selectedKey` will change if not prevented. */
            selectionChanged: {
              type: "boolean"
            },
            /**
             * Underlying native browser event (`MouseEvent`, `PointerEvent`, `TouchEvent`,
             * or `KeyboardEvent`), if triggered by user input. Narrow via `instanceof`.
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired when the user selects or toggles a layer band.
         * In the built-in views, only `StackElevationView` renders interactive layer bands
         * (with toggle-to-all controlled by `allowToggleAll`). Call `preventDefault()`
         * synchronously inside the handler to suppress the automatic `activeLayer` update.
         */
        layerSelect: {
          allowPreventDefault: true,
          parameters: {
            /** Target 1-based layer index, or `0` to show all layers. */
            layer: {
              type: "int"
            },
            /** Previous `activeLayer` value before this activation. */
            previousLayer: {
              type: "int"
            },
            /** Whether `activeLayer` will change if not prevented. */
            layerChanged: {
              type: "boolean"
            },
            /**
             * Underlying native browser event (`MouseEvent`, `PointerEvent`, `TouchEvent`,
             * or `KeyboardEvent`), if triggered by user input. Narrow via `instanceof`.
             */
            browserEvent: {
              type: "object"
            }
          }
        }
      }
    },
    constructor: function _constructor(id, settings) {
      Control.prototype.constructor.call(this, id, settings);
    },
    init: function _init() {
      this._focusedKey = null;
      this._snapshot = null;
      this._lastSnapshotWarnings = new Set();
      this._isNonGeometryPropUpdate = false;
    },
    setProperty: function _setProperty(sPropertyName, oValue, bSuppressInvalidate) {
      const isGeometryProp = sPropertyName === "baseLength" || sPropertyName === "baseWidth" || sPropertyName === "maxHeight";
      if (isGeometryProp) {
        this._snapshot = null;
      }
      this._isNonGeometryPropUpdate = !isGeometryProp && !bSuppressInvalidate;
      try {
        return Control.prototype.setProperty.call(this, sPropertyName, oValue, bSuppressInvalidate);
      } finally {
        this._isNonGeometryPropUpdate = false;
      }
    },
    invalidate: function _invalidate(origin) {
      const isUnrelatedChild = origin != null && origin !== this && !origin.isA("ui5.misc.util.spatial.stack.StackItem");
      if (!origin && this._isNonGeometryPropUpdate) {
        // Consume only the direct self-invalidation from super.setProperty so any
        // synchronous binding/observer mutating items still clears the snapshot.
        this._isNonGeometryPropUpdate = false;
      } else if (!isUnrelatedChild) {
        this._snapshot = null;
      }
      Control.prototype.invalidate.call(this, origin);
    },
    exit: function _exit() {
      this._snapshot = null;
      this._lastSnapshotWarnings.clear();
      this._focusedKey = null;
      Control.prototype.exit.call(this);
    },
    /**
     * Computes and returns the cached normalized 3D stack snapshot (resolved layers,
     * overhang flags, total height, max-height status) for the current `items`.
     * Deduplicates `sap/base/Log` warnings per control instance across refreshes.
     */
    getStackSnapshot: function _getStackSnapshot() {
      if (!this._snapshot) {
        const nextWarnings = new Set();
        const component = this.getMetadata().getName();
        const inputs = this.getItems().map(it => it.toGeometry());
        this._snapshot = buildStackSnapshot(inputs, this.getBaseLength(), this.getBaseWidth(), this.getMaxHeight(), msg => {
          nextWarnings.add(msg);
          if (!this._lastSnapshotWarnings.has(msg)) {
            Log.warning(msg, undefined, component);
          }
        });
        this._lastSnapshotWarnings = nextWarnings;
      }
      return this._snapshot;
    },
    /**
     * Evaluates whether a candidate 3D item fits on this carrier without overhang,
     * max-height violation, or 3D collision against current visible items.
     */
    checkPlacement: function _checkPlacement(x, y, z, length, width, height, excludeKey) {
      return checkStackPlacement(this.getStackSnapshot(), x, y, z, length, width, height, excludeKey);
    },
    /**
     * Rotates `orientation` 90° clockwise (`Front -> Right -> Back -> Left -> Front`).
     */
    rotateClockwise: function _rotateClockwise() {
      const next = rotateOrientationClockwise(this.getOrientation());
      this.setOrientation(next);
      this.announcePolite(this.getViewBadgeText(next));
      return this;
    },
    /**
     * Rotates `orientation` 90° counter-clockwise (`Front -> Left -> Back -> Right -> Front`).
     */
    rotateCounterClockwise: function _rotateCounterClockwise() {
      const next = rotateOrientationCounterClockwise(this.getOrientation());
      this.setOrientation(next);
      this.announcePolite(this.getViewBadgeText(next));
      return this;
    },
    /**
     * Resolves a `StackShapeRenderer` by name. Subclasses can override this hook
     * for instance-scoped shape customization without mutating the global registry.
     */
    resolveShapeRenderer: function _resolveShapeRenderer(shape) {
      return getStackShape(shape);
    },
    /**
     * Resolves a `StackCarrierRenderer` by name. Subclasses can override this hook
     * for instance-scoped carrier customization without mutating the global registry.
     */
    resolveCarrierRenderer: function _resolveCarrierRenderer(carrier) {
      return getStackCarrier(carrier);
    },
    /**
     * Returns the oriented carrier geometry shared by all carrier render contexts.
     *
     * @internal
     */
    getCarrierGeometry: function _getCarrierGeometry(snapshot = this.getStackSnapshot(), carrier) {
      const {
        orientedLength,
        orientedWidth
      } = getOrientedBaseSize(snapshot.baseLength, snapshot.baseWidth, this.getOrientation());
      return {
        controlId: this.getId(),
        control: this,
        orientation: this.getOrientation(),
        baseLength: snapshot.baseLength,
        baseWidth: snapshot.baseWidth,
        length: orientedLength,
        width: orientedWidth,
        deckHeight: this.getBaseDepth(carrier),
        maxHeight: snapshot.maxHeight,
        orient: (x, y) => orientPoint(x, y, snapshot.baseLength, snapshot.baseWidth, this.getOrientation())
      };
    },
    /**
     * Returns the carrier's non-negative wall height in world units (`0` when the
     * carrier has no walls). Views include it in auto-fit.
     */
    getCarrierWallHeight: function _getCarrierWallHeight(snapshot = this.getStackSnapshot(), carrier = this.resolveCarrierRenderer(this.getCarrier())) {
      const raw = carrier.getWallHeight?.(this.getCarrierGeometry(snapshot, carrier)) ?? 0;
      return Number.isFinite(raw) && raw > 0 ? raw : 0;
    },
    /**
     * Returns the localized view badge text (e.g. `"View: Front"`).
     *
     * @internal
     */
    getViewBadgeText: function _getViewBadgeText(orientation = this.getOrientation()) {
      const dirText = this.getOrientationText(orientation);
      return this.getLibraryText("STACKVIS_VIEW_BADGE", [dirText], `View: ${dirText}`);
    },
    /**
     * Looks up a localized text from the `ui5.misc.util` resource bundle with a fallback.
     *
     * @internal
     */
    getLibraryText: function _getLibraryText(key, args, fallback) {
      return Lib.getResourceBundleFor("ui5.misc.util")?.getText(key, args, true) ?? fallback;
    },
    /**
     * Returns the localized label for the given (or current) `orientation`.
     *
     * @internal
     */
    getOrientationText: function _getOrientationText(orientation = this.getOrientation()) {
      return this.getLibraryText(`STACKVIS_ORIENTATION_${orientation.toUpperCase()}`, undefined, orientation);
    },
    /**
     * Returns the effective non-negative base thickness in world units (`0` for
     * deckless carriers).
     *
     * @internal
     */
    getBaseDepth: function _getBaseDepth(carrier = this.resolveCarrierRenderer(this.getCarrier())) {
      if (carrier.hasDeck === false) return 0;
      const raw = this.getBaseHeight();
      return Number.isFinite(raw) && raw > 0 ? raw : 0;
    },
    buildLayerAriaText: function _buildLayerAriaText(layers) {
      const first = layers[0];
      const last = layers[layers.length - 1];
      return first === last ? this.getLibraryText("STACKVIS_A11Y_LAYER", [first], `Layer ${first}`) : this.getLibraryText("STACKVIS_A11Y_LAYER_SPAN", [first, last], `Layers ${first} to ${last}`);
    },
    /**
     * Builds a localized screen-reader description for one normalized item.
     */
    buildItemAriaLabel: function _buildItemAriaLabel(box) {
      const unit = this.getUnitLabel() || "mm";
      const parts = [];
      const heading = box.title || box.key;
      if (heading) parts.push(heading);
      if (box.subtitle) parts.push(box.subtitle);
      parts.push(this.buildLayerAriaText(box.layers), `${Math.round(box.length)}x${Math.round(box.width)}x${Math.round(box.height)} ${unit}`);
      if (box.sequence > 0 && this.getShowSequence()) {
        parts.push(this.getLibraryText("STACKVIS_A11Y_SEQUENCE", [box.sequence], `Step ${box.sequence}`));
      }
      const stateText = getStateText(box.state);
      if (stateText) parts.push(stateText);
      if (box.overhang && this.getShowOverhang()) {
        parts.push(this.getLibraryText("STACKVIS_A11Y_OVERHANG", undefined, "Overhang"));
      }
      if (box.exceedsMaxHeight && this.getShowMaxHeight()) {
        parts.push(this.getLibraryText("STACKVIS_A11Y_EXCEEDS_HEIGHT", undefined, "Exceeds max height"));
      }
      return parts.join(", ");
    },
    /**
     * Sets the active layer (`0` shows all layers; negative/non-finite values clamp to `0`,
     * positive fractional values are floored).
     */
    setActiveLayer: function _setActiveLayer(layer) {
      if (layer === null || layer === undefined) {
        return this.setProperty("activeLayer", layer);
      }
      if (!Number.isFinite(layer) || layer < 0) {
        Log.warning(`StackView: activeLayer (${layer}) must be >= 0; clamping to 0.`, undefined, this.getMetadata().getName());
        return this.setProperty("activeLayer", 0);
      }
      return this.setProperty("activeLayer", Math.floor(layer));
    },
    /**
     * Sets the selected item key, updating `.ui5MiscUtilStackItem--selected`, ARIA state,
     * and roving `tabindex` in place without triggering a full SVG re-render.
     */
    setSelectedKey: function _setSelectedKey(key) {
      const previous = this.getSelectedKey();
      const normalized = key ?? "";
      if (previous === normalized) return this;
      this.setProperty("selectedKey", normalized, true);
      if (normalized) {
        this._focusedKey = normalized;
      }
      if (this.getDomRef()) {
        this._syncSelectionDom(previous, normalized);
        this.syncRovingTabIndex();
      }
      return this;
    },
    _syncSelectionDom: function _syncSelectionDom(previousKey, nextKey) {
      const selectable = this.getSelectionEnabled();
      const a11y = ControlBehavior.isAccessibilityEnabled();
      for (const item of this.getItems()) {
        const k = item.getKey();
        if (k !== previousKey && k !== nextKey) continue;
        const el = item.getDomRef();
        if (!el) continue;
        const isNext = k === nextKey && nextKey !== "";
        el.classList.toggle("ui5MiscUtilStackItem--selected", isNext);
        if (!a11y) continue;
        if (selectable) {
          el.setAttribute("aria-selected", isNext ? "true" : "false");
        } else if (isNext) {
          el.setAttribute("aria-current", "true");
        } else {
          el.removeAttribute("aria-current");
        }
      }
    },
    /** Announces a polite screen-reader status update via UI5 `InvisibleMessage`. */announcePolite: function _announcePolite(message) {
      if (!message) return;
      InvisibleMessage.getInstance().announce(message, InvisibleMessageMode.Polite);
    },
    /**
     * Activates an item, firing cancelable `itemPress` and updating `selectedKey`
     * when `selectionEnabled` is `true` and the event is not prevented.
     */
    activateItem: function _activateItem(item, layer, browserEvent) {
      const key = item.getKey();
      const selectionEnabled = this.getSelectionEnabled();
      const previousSelectedKey = this.getSelectedKey();
      const isAlreadySelected = selectionEnabled && key !== "" && previousSelectedKey === key;
      let nextSelectedKey = "";
      if (selectionEnabled) {
        nextSelectedKey = key === "" ? previousSelectedKey : isAlreadySelected ? "" : key;
      }
      const selectionChanged = selectionEnabled && nextSelectedKey !== previousSelectedKey;
      const allowed = this.fireItemPress({
        item,
        key,
        layer,
        selected: selectionEnabled && !isAlreadySelected && key !== "",
        previousSelectedKey,
        nextSelectedKey,
        selectionChanged,
        browserEvent
      });
      if (!this.isDestroyed() && allowed && selectionChanged) {
        this.setSelectedKey(nextSelectedKey);
      }
    },
    /**
     * Activates a layer band, firing cancelable `layerSelect` and updating
     * `activeLayer` when not prevented.
     */
    activateLayer: function _activateLayer(nextLayer, browserEvent) {
      const clamped = Number.isFinite(nextLayer) ? Math.max(0, Math.floor(nextLayer)) : 0;
      const previousLayer = this.getActiveLayer();
      const layerChanged = clamped !== previousLayer;
      const allowed = this.fireLayerSelect({
        layer: clamped,
        previousLayer,
        layerChanged,
        browserEvent
      });
      if (!this.isDestroyed() && allowed && layerChanged) {
        this.setActiveLayer(clamped);
        const msg = clamped > 0 ? this.getLibraryText("STACKVIS_A11Y_LAYER_FOCUSED", [clamped], `Focused layer ${clamped}`) : this.getLibraryText("STACKVIS_A11Y_ALL_LAYERS", undefined, "Showing all layers");
        this.announcePolite(msg);
      }
    },
    /**
     * Returns all rendered focusable item elements owned by this control.
     */
    getFocusableItemElements: function _getFocusableItemElements() {
      const container = this.getDomRef("items") ?? this.getDomRef();
      if (!container) return [];
      return Array.from(container.querySelectorAll("[data-stackvis-key]"));
    },
    /**
     * Resolves a rendered item DOM element back to its owning `StackItem` instance,
     * verifying parent ownership so nested views never leak events.
     */
    resolveStackItem: function _resolveStackItem(el) {
      const ui5El = UI5Element.closestTo(el);
      if (ui5El?.isA("ui5.misc.util.spatial.stack.StackItem") && ui5El.getParent() === this) {
        return ui5El;
      }
      return null;
    },
    _applyRovingTabIndex: function _applyRovingTabIndex(els, activeIdx) {
      const key = els[activeIdx].getAttribute("data-stackvis-key");
      this._focusedKey = key || null;
      for (let i = 0; i < els.length; i++) {
        els[i].setAttribute("tabindex", i === activeIdx ? "0" : "-1");
      }
    },
    /** Moves roving `tabindex` and browser focus to the item at `index`. */focusItemAt: function _focusItemAt(index) {
      const els = this.getFocusableItemElements();
      if (els.length === 0) return;
      const clamped = Math.max(0, Math.min(els.length - 1, index));
      this._applyRovingTabIndex(els, clamped);
      const target = els[clamped];
      if (target instanceof HTMLElement || target instanceof SVGElement) {
        target.focus();
      }
    },
    /** Synchronizes roving `tabindex="0"` onto the focused or selected item element. */syncRovingTabIndex: function _syncRovingTabIndex() {
      const els = this.getFocusableItemElements();
      if (els.length === 0) {
        if (!this.getSelectedKey()) {
          this._focusedKey = null;
        }
        return;
      }
      const targetKey = this._focusedKey || this.getSelectedKey();
      const matchedIdx = targetKey ? els.findIndex(el => el.getAttribute("data-stackvis-key") === targetKey) : -1;
      if (matchedIdx < 0) {
        // If a newly selected key is not in the current DOM yet (pending re-render),
        // keep `_focusedKey` intact so `onAfterRendering()` focuses it once mounted.
        const preservePendingKey = targetKey !== "" && targetKey === this.getSelectedKey();
        this._applyRovingTabIndex(els, 0);
        if (preservePendingKey) {
          this._focusedKey = targetKey;
        }
        return;
      }
      this._applyRovingTabIndex(els, matchedIdx);
    },
    /** Returns the active roving-tabindex item DOM element for UI5 focus restoration. */getFocusDomRef: function _getFocusDomRef() {
      const els = this.getFocusableItemElements();
      const active = els.find(el => el.getAttribute("tabindex") === "0") ?? els[0];
      return active ?? Control.prototype.getFocusDomRef.call(this);
    },
    onfocusin: function _onfocusin(oEvent) {
      const target = oEvent.target instanceof Element ? oEvent.target : null;
      const itemEl = target?.closest("[data-stackvis-key]");
      if (!itemEl || !this.getDomRef()?.contains(itemEl)) return;
      const els = this.getFocusableItemElements();
      const idx = els.indexOf(itemEl);
      if (idx >= 0) {
        this._applyRovingTabIndex(els, idx);
      }
    },
    _resolveActiveItemUnderDimmed: function _resolveActiveItemUnderDimmed(dom, itemEl, oEvent) {
      if (this.getActiveLayer() <= 0 || !itemEl.classList.contains("ui5MiscUtilStackItem--dimmed") || typeof document.elementsFromPoint !== "function") {
        return itemEl;
      }
      const cx = oEvent.clientX;
      const cy = oEvent.clientY;
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) return itemEl;
      for (const hit of document.elementsFromPoint(cx, cy)) {
        const candidate = hit.closest("[data-stackvis-key]");
        if (candidate && dom.contains(candidate) && !candidate.classList.contains("ui5MiscUtilStackItem--dimmed")) {
          return candidate;
        }
      }
      return itemEl;
    },
    _dispatchTargetActivation: function _dispatchTargetActivation(dom, target, oEvent) {
      const browserEvent = oEvent.originalEvent;
      const rawItemEl = target.closest("[data-stackvis-key]");
      if (rawItemEl && dom.contains(rawItemEl)) {
        const itemEl = this._resolveActiveItemUnderDimmed(dom, rawItemEl, oEvent);
        const item = this.resolveStackItem(itemEl);
        if (!item) return false;
        this.activateItem(item, Number(itemEl.getAttribute("data-stackvis-layer")) || 1, browserEvent);
        return true;
      }
      const bandEl = target.closest("[data-stackvis-band-layer]");
      if (!bandEl || !dom.contains(bandEl)) return false;
      const bandLayer = Number(bandEl.getAttribute("data-stackvis-band-layer"));
      if (!Number.isFinite(bandLayer) || bandLayer < 0) return false;
      this.onLayerBandTap(bandLayer, browserEvent);
      return true;
    },
    _activateEventTarget: function _activateEventTarget(oEvent, preventDefault) {
      const marked = oEvent;
      const target = oEvent.target instanceof Element ? oEvent.target : null;
      const dom = this.getDomRef();
      if (marked.isMarked?.() || !target || !dom) {
        return;
      }
      if (this._dispatchTargetActivation(dom, target, oEvent)) {
        if (preventDefault) oEvent.preventDefault();
        marked.setMarked?.();
      }
    },
    ontap: function _ontap(oEvent) {
      if ((window.getSelection()?.toString().length ?? 0) > 0) return;
      this._activateEventTarget(oEvent, false);
    },
    /**
     * Hook for subclasses that render clickable layer bands (e.g. `StackElevationView`).
     */
    onLayerBandTap: function _onLayerBandTap(layer, browserEvent) {
      this.activateLayer(layer, browserEvent);
    },
    _moveFocus: function _moveFocus(oEvent, getNextIndex) {
      const marked = oEvent;
      const target = oEvent.target instanceof Element ? oEvent.target : null;
      const itemEl = target?.closest("[data-stackvis-key]");
      if (marked.isMarked?.() || !itemEl || !this.getDomRef()?.contains(itemEl)) return;
      const els = this.getFocusableItemElements();
      const idx = els.indexOf(itemEl);
      if (idx < 0) return;
      oEvent.preventDefault();
      marked.setMarked?.();
      this.focusItemAt(getNextIndex(idx, els.length));
    },
    onsapright: function _onsapright(oEvent) {
      const delta = Localization.getRTL() ? -1 : 1;
      this._moveFocus(oEvent, (idx, len) => (idx + delta + len) % len);
    },
    onsapleft: function _onsapleft(oEvent) {
      const delta = Localization.getRTL() ? 1 : -1;
      this._moveFocus(oEvent, (idx, len) => (idx + delta + len) % len);
    },
    onsapdown: function _onsapdown(oEvent) {
      this._moveFocus(oEvent, (idx, len) => (idx + 1) % len);
    },
    onsapup: function _onsapup(oEvent) {
      this._moveFocus(oEvent, (idx, len) => (idx - 1 + len) % len);
    },
    onsaphome: function _onsaphome(oEvent) {
      this._moveFocus(oEvent, () => 0);
    },
    onsapend: function _onsapend(oEvent) {
      this._moveFocus(oEvent, (_idx, len) => len - 1);
    },
    onsapenter: function _onsapenter(oEvent) {
      this._activateEventTarget(oEvent, true);
    },
    onsapentermodifiers: function _onsapentermodifiers(oEvent) {
      this._activateEventTarget(oEvent, true);
    },
    _handleSpace: function _handleSpace(oEvent) {
      const target = oEvent.target instanceof Element ? oEvent.target : null;
      const dom = this.getDomRef();
      if (!target || !dom || !dom.contains(target)) return;
      const ownsTarget = Boolean(target.closest("[data-stackvis-band-layer], [data-stackvis-key]"));
      if (!ownsTarget) return;
      // Prevent page scrolling on both initial keydown and auto-repeat.
      oEvent.preventDefault();
      if (oEvent.originalEvent?.repeat) return;
      this._activateEventTarget(oEvent, true);
    },
    onsapspace: function _onsapspace(oEvent) {
      this._handleSpace(oEvent);
    },
    onsapspacemodifiers: function _onsapspacemodifiers(oEvent) {
      this._handleSpace(oEvent);
    },
    onAfterRendering: function _onAfterRendering() {
      this.syncRovingTabIndex();
    }
  });
  return StackViewBase;
});
//# sourceMappingURL=StackViewBase-dbg.js.map
