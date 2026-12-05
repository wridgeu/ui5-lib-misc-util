sap.ui.define(["sap/base/i18n/Localization", "sap/base/Log", "sap/ui/core/Control", "sap/ui/core/InvisibleMessage", "sap/ui/core/library", "sap/ui/core/dnd/DragInfo", "sap/ui/core/dnd/DropInfo", "sap/ui/core/Lib", "../GridDomUtils", "./BasicCellGridHelper", "./BasicCellGridRenderer"], function (Localization, Log, Control, InvisibleMessage, sap_ui_core_library, DragInfo, DropInfo, Lib, ___GridDomUtils, ___BasicCellGridHelper, __BasicCellGridRenderer) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const readGridGeometry = ___GridDomUtils["readGridGeometry"];
  const toGridX = ___GridDomUtils["toGridX"];
  const calculateDragOffset = ___BasicCellGridHelper["calculateDragOffset"];
  const calculatePosition = ___BasicCellGridHelper["calculatePosition"];
  const checkCollision = ___BasicCellGridHelper["checkCollision"];
  const findItemAtPhysicalCell = ___BasicCellGridHelper["findItemAtPhysicalCell"];
  const BasicCellGridRenderer = _interopRequireDefault(__BasicCellGridRenderer);
  /**
   * Canonical signature for the `dropFilter` property. The
   * `@ui5/ts-interface-generator` emits `Function | null` from the
   * `type: "function"` metadata and cannot refine it further, so consumers can
   * type their predicate against this alias (e.g. `const fn: BasicCellGridDropFilter = ...`).
   */
  /**
   * Bridge type that lets the renderer call the control's private
   * helpers without an unsafe cast. Structurally checked against
   * `BasicCellGrid._getRendererApi()` at compile time.
   *
   * @internal
   */
  /**
   * Simplified sibling of `CellGrid`: CSS Grid plus drag-and-drop
   * without rotation, animation, or NearestFit placement.
   *
   * ## Visual span clamping
   *
   * When an item's anchor or span would render past the explicit grid
   * tracks, the renderer clamps the visual anchor to the last track and the
   * span to the largest fitting size, and logs a warning. Item data is
   * preserved. See
   * [Data validation policy](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-validation-policy).
   *
   * ## Drag-drop binding hazards
   *
   * With `autoUpdate` left at its default `true`, BasicCellGrid commits a
   * successful drop by calling `setColumn` / `setRow` imperatively. With a
   * TwoWay OData binding that triggers a PATCH before any server
   * confirmation; set the property to `false` to suppress the write. See
   * [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards) for the
   * `dropRequested.preventDefault()` pattern that suppresses the imperative
   * write so the consumer can commit only after the server confirms.
   *
   * @namespace ui5.misc.util.spatial.basiccellgrid
   * @since 0.1.0
   */
  const BasicCellGrid = Control.extend("ui5.misc.util.spatial.basiccellgrid.BasicCellGrid", {
    renderer: BasicCellGridRenderer,
    metadata: {
      library: "ui5.misc.util",
      dnd: {
        draggable: false,
        droppable: true
      },
      properties: {
        /**
         * Pass-through domain key of the grid (this control's own identity
         * in the consumer's model). The library does not interpret it,
         * render it to the DOM, or include it in event payloads; read it via
         * `getKey()` in a drop handler committing against a service so the
         * destination grid can be named without plumbing the key out of band.
         */
        key: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Width of the BasicCellGrid container itself. Empty by default: the container
         * auto-sizes to its grid content when `cellWidth` is a fixed unit (`fit-content`)
         * or stretches to its parent when `cellWidth` is flexible (`1fr`, `%`).
         */
        width: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: ""
        },
        /**
         * Height of the BasicCellGrid container itself. Empty by default: the container
         * auto-sizes to its grid content when `cellHeight` is a fixed unit (`fit-content`)
         * or stretches to its parent when `cellHeight` is flexible (`1fr`, `%`).
         */
        height: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: ""
        },
        /**
         * Number of columns in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
         * Changing this cancels any active keyboard drag.
         */
        columns: {
          type: "int",
          group: "Dimension",
          defaultValue: 1
        },
        /**
         * Corner shape of the BasicCellGrid shell and each cell.
         * `Rounded` (default) uses the theme's element border-radius so the
         * control tracks the active theme automatically. `Sharp` forces zero
         * border-radius for a hard-edged, industrial look.
         */
        cornerShape: {
          type: "ui5.misc.util.spatial.CornerShape",
          group: "Appearance",
          defaultValue: "Rounded"
        },
        /**
         * Alignment of the header text when the property-based header path is active
         * (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
         * Maps to the `text-align` value applied inline on the header element via
         * the `--ui5MiscUtilBasicCellGrid-headerAlign` CSS custom property.
         * Has no effect when the `header` aggregation is filled; consumer controls
         * manage their own alignment in that case.
         */
        headerTextAlign: {
          type: "sap.ui.core.TextAlign",
          group: "Appearance",
          defaultValue: "Begin"
        },
        /**
         * Number of rows in the grid (clamped to `>= 1` with a `sap/base/Log` warning).
         * Changing this cancels any active keyboard drag.
         */
        rows: {
          type: "int",
          group: "Dimension",
          defaultValue: 1
        },
        /**
         * Optional secondary label rendered below the title. Ignored when
         * the `header` aggregation is non-empty.
         */
        subtitle: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Primary label rendered in the header above the shell. Typically
         * the handling-unit identifier in EWM scenarios. Ignored when the
         * `header` aggregation is non-empty.
         */
        title: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`, `"5rem"`).
         * Wrapped in `minmax(0, …)` unless the value already contains `minmax` or `fit-content`
         * so tracks shrink proportionally instead of overflowing a narrow container.
         * Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
         * parent unless `width` (or an ancestor width) is constrained.
         */
        cellWidth: {
          type: "ui5.misc.util.spatial.CSSGridTrack",
          group: "Dimension",
          defaultValue: "1fr"
        },
        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`, `"1fr"`, `"auto"`).
         * Uses the same `minmax(0, …)` clamping semantics as `cellWidth`.
         * Note: flexible units like `"1fr"` collapse to `0` inside an auto-sized
         * parent unless `height` (or an ancestor height) is constrained.
         */
        cellHeight: {
          type: "ui5.misc.util.spatial.CSSGridTrack",
          group: "Dimension",
          defaultValue: "5rem"
        },
        /** Gap between grid cells (CSS length). */
        gap: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: "0.25rem"
        },
        /** Accent variant for the container surface. */
        accent: {
          type: "ui5.misc.util.spatial.Accent",
          group: "Appearance",
          defaultValue: "Grey"
        },
        /**
         * Master switch for drag-and-drop. When `true`, enables pointer and keyboard
         * drag-and-drop (pressing `Space` on a focused movable cell switches from
         * firing `press` to keyboard drag pickup) and activates `dropSwapEnabled`,
         * `dropFilter`, `autoUpdate`, and per-item `BasicCellGridItem.movable` /
         * `displaceable`. Flipping this to `false` mid-drag aborts a running mouse
         * drag without firing `dragEnd`; keyboard drags are cancelled and do fire it.
         */
        dragDropEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Predicate that restricts which grid positions accept a drop.
         * Called during drag indicator movement and before drop execution.
         * Only effective when `dragDropEnabled` is `true`, and skipped on
         * targets that are already structurally `"Blocked"` (out of bounds,
         * collision without `dropSwapEnabled`, or non-displaceable occupant).
         * Can be bound declaratively in XML views (`dropFilter=".onDropFilter"`).
         *
         * Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
         * Returns true to allow or false to block. When blocked, the
         * indicator shows "Blocked". For mouse drops the dropRequested
         * event still fires with `action: "Blocked"`; a blocked keyboard
         * drop only announces and keeps the drag active.
         *
         * `occupyingItems` lists the items already inside the drop
         * footprint; empty for a plain move, populated when a swap is
         * on the table.
         */
        dropFilter: {
          type: "function",
          group: "Behavior",
          defaultValue: null
        },
        /**
         * Whether dropping onto an occupied cell swaps positions (requires
         * `dragDropEnabled="true"`). Swapping is limited to a single colliding
         * occupant: hitting multiple occupants or an occupant with
         * `displaceable="false"` resolves to `"Blocked"`. For multi-span items,
         * if the displaced occupant does not fit at the dragged item's exact
         * anchor, the grid searches shifted anchors within the vacated footprint.
         */
        dropSwapEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Whether a committed drop writes the new positions onto the
         * items (requires `dragDropEnabled`). Default `true`: the dragged
         * item and any displaced occupant get `setColumn` / `setRow` as
         * soon as the drop resolves.
         *
         * Set `false` when the bound entity is not updatable. The
         * `dropRequested` and `drop` events still fire with the
         * resolved destination, and the consumer commits through
         * whatever write the service does offer, then refreshes the
         * binding. Without it, a read-only service forces the consumer
         * to revert the control's own write on every drop.
         */
        autoUpdate: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /** Whether to show a debug grid overlay visualizing all cell positions */
        showDebugGrid: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        }
      },
      defaultAggregation: "items",
      aggregations: {
        /**
         * Custom header content. When non-empty, overrides the default
         * header rendering driven by `title` / `subtitle` /
         * `headerTextAlign`. Drop a `Title` element with your own
         * `textAlign` here for one-off styling, or any combination of
         * controls for richer header content (status badges, icons, etc.).
         *
         * For toolbars or buttons in the header chrome, prefer wrapping
         * the BasicCellGrid in a `sap.m.Panel` and using its `headerToolbar`
         * aggregation rather than filling this slot with a Toolbar.
         *
         * Accessibility contract: at least one child of this aggregation
         * must contribute to the accessible name (visible text, `tooltip`,
         * `alt`, `aria-label`), because the shell's `role=region`
         * landmark is labelled via `aria-labelledby` pointing at this
         * block. Filling the aggregation with label-less controls (e.g.
         * a decorative icon) results in an unnamed region, which
         * screen readers typically drop from the landmarks list.
         */
        header: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "header"
        },
        /** Items displayed in the grid (default aggregation). */
        items: {
          type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem",
          multiple: true,
          singularName: "item",
          dnd: {
            draggable: true,
            droppable: false,
            layout: "Horizontal"
          }
        }
      },
      associations: {
        /** External controls whose text labels the grid's `role=region` shell landmark. */
        ariaLabelledBy: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "ariaLabelledBy"
        }
      },
      events: {
        /**
         * Fired when a grid cell is clicked, tapped, or activated from the
         * keyboard (`Enter`, and `Space` when `dragDropEnabled` is `false`).
         * When activated on an item, `column` and `row` report the item's
         * logical anchor (`item.getColumn()` / `item.getRow()`), matching
         * `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
         * omitted (the parameter is `undefined`) and `column` / `row` are
         * the pixel-mapped logical coordinates of the clicked cell.
         */
        press: {
          parameters: {
            /** 1-based logical column. Equals `item.getColumn()` when an item was hit. */
            column: {
              type: "int"
            },
            /** 1-based logical row. Equals `item.getRow()` when an item was hit. */
            row: {
              type: "int"
            },
            /** The BasicCellGridItem at this position, or `undefined` for empty-cell hits. */
            item: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem"
            },
            /**
             * The native browser event (`MouseEvent | TouchEvent | PointerEvent | KeyboardEvent`).
             * Consumers narrowing on type should use `instanceof`.
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
         * pickup via Space). Call `preventDefault()` synchronously inside the
         * handler to block the drag from starting at all. Useful for per-item
         * or per-condition gating (e.g. read-only items, locked model state)
         * where letting the user begin a drag and then rejecting at drop time
         * would feel late.
         *
         * Not fired for items whose `movable` property is `false`. Prefer that
         * bindable property for per-item gating over filtering in this handler;
         * its drop-side counterpart `displaceable` covers swap-target blocking.
         */
        dragStart: {
          allowPreventDefault: true,
          parameters: {
            /** The item being picked up. */
            draggedItem: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem"
            },
            /** Source 1-based column at the start of the drag. */
            sourceColumn: {
              type: "int"
            },
            /** Source 1-based row at the start of the drag. */
            sourceRow: {
              type: "int"
            },
            /**
             * The native event that originated this action. `DragEvent` for
             * mouse drag-start, `KeyboardEvent` for keyboard pickup (Space).
             * Consumers narrowing on type should use `instanceof`.
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /** Fired when a drag operation ends (drop, Escape cancel, or implicit cancel). */
        dragEnd: {
          parameters: {
            /** The item that was being dragged. */
            draggedItem: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem"
            },
            /**
             * The native event that ended the drag. `DragEvent` for mouse,
             * `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
             * `undefined` for implicit-cancel paths (focusout, dimension
             * setters).
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired before a drop action is executed. Call `preventDefault()`
         * to deny the drop.
         *
         * `preventDefault()` must be called synchronously inside the
         * handler. UI5's event system evaluates the prevent-default flag
         * the moment the handler returns, so calling `preventDefault()`
         * after `await` (or from a `setTimeout`) commits the drop
         * regardless. Resolve any async permission check before firing
         * the drop, or veto via `dropFilter` (which runs earlier in the
         * drag-over loop).
         */
        dropRequested: {
          allowPreventDefault: true,
          parameters: {
            /** The item being dragged. */
            draggedItem: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem"
            },
            /** Target 1-based column. */
            targetColumn: {
              type: "int"
            },
            /** Target 1-based row. */
            targetRow: {
              type: "int"
            },
            /** Items currently occupying the target footprint. */
            occupyingItems: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem[]"
            },
            /** Resolved drop action (`"Move"`, `"Swap"`, or `"Blocked"`). */
            action: {
              type: "ui5.misc.util.spatial.DropAction"
            },
            /** Resolved 1-based destination column for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise. */
            swapColumn: {
              type: "int"
            },
            /** Resolved 1-based destination row for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise. */
            swapRow: {
              type: "int"
            },
            /**
             * The native event that originated this action. `DragEvent` for
             * mouse drop, `KeyboardEvent` for keyboard drop (Space).
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired after a drop operation has been evaluated and committed (or
         * rejected). The `result` payload reports `success: true` for committed
         * `"Move"` and `"Swap"` actions and `success: false` for `"Blocked"`
         * actions and consumer `dropRequested.preventDefault()` denials. When
         * `autoUpdate` is `false`, `result.success` is still `true` for allowed
         * drops while the consumer is responsible for writing the new positions.
         */
        drop: {
          parameters: {
            /** The item that was dragged. */
            draggedItem: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem"
            },
            /** Original 1-based column before the drop. */
            sourceColumn: {
              type: "int"
            },
            /** Original 1-based row before the drop. */
            sourceRow: {
              type: "int"
            },
            /** Target 1-based column. */
            targetColumn: {
              type: "int"
            },
            /** Target 1-based row. */
            targetRow: {
              type: "int"
            },
            /** Items that occupied the target footprint. */
            occupyingItems: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem[]"
            },
            /** Resolved drop action (`"Move"`, `"Swap"`, or `"Blocked"`). */
            action: {
              type: "ui5.misc.util.spatial.DropAction"
            },
            /** Resolved 1-based destination column for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise. */
            swapColumn: {
              type: "int"
            },
            /** Resolved 1-based destination row for the displaced swap occupant when `action` is `"Swap"`, or `undefined` otherwise. */
            swapRow: {
              type: "int"
            },
            /** Outcome of the drop (`{ success, reason }`). */
            result: {
              type: "ui5.misc.util.spatial.basiccellgrid.BasicCellGridDragResult"
            },
            /**
             * The native event that originated this action. `DragEvent` for
             * mouse drop, `KeyboardEvent` for keyboard drop (Space).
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
      this._rendererApi = null;
    },
    init: function _init() {
      Control.prototype.init.call(this);
      this._focusedItemIndex = 0;
    },
    /** The roving tab-stop cell, so `focus()` lands where Tab would. */getFocusDomRef: function _getFocusDomRef() {
      return this._getVisibleItems()[this._focusedItemIndex]?.getDomRef() ?? Control.prototype.getFocusDomRef.call(this);
    },
    /**
     * Sets the number of columns in the grid.
     *
     * Cancels any active keyboard drag before applying the change, because
     * the indicator coordinates and `_keyboardDragState` are bound to the
     * old grid dimensions and become invalid the moment the column count
     * shifts under an in-flight session.
     *
     * @param value - New column count (default 1)
     * @returns Reference to `this` for method chaining
     */
    setColumns: function _setColumns(value) {
      const clamped = this._clampDimension("columns", value);
      if (clamped !== this.getColumns() && this._keyboardDragState) {
        this._cancelKeyboardDrag();
      }
      this.setProperty("columns", clamped);
      return this;
    },
    /**
     * Sets the number of rows in the grid.
     *
     * Cancels any active keyboard drag before applying the change, for the
     * same reason {@link setColumns} does.
     *
     * @param value - New row count (default 1)
     * @returns Reference to `this` for method chaining
     */
    setRows: function _setRows(value) {
      const clamped = this._clampDimension("rows", value);
      if (clamped !== this.getRows() && this._keyboardDragState) {
        this._cancelKeyboardDrag();
      }
      this.setProperty("rows", clamped);
      return this;
    },
    _clampDimension: function _clampDimension(name, value) {
      if (value == null) return value;
      if (value < 1) {
        Log.warning(`BasicCellGrid: '${name}' value ${value} is below 1. Clamping to 1.`, undefined, "ui5.misc.util.spatial.basiccellgrid.BasicCellGrid");
        return 1;
      }
      return value;
    },
    /**
     * Items that take part in the grid. An invisible item is excluded
     * everywhere at once: rendering, collision occupancy, drop targeting
     * and keyboard navigation all read this list, so its index is also the
     * index the renderer's roving tabindex uses.
     */
    _getVisibleItems: function _getVisibleItems2() {
      return this.getItems().filter(item => item.getVisible());
    },
    /**
     * Bridge accessor used by the renderer only. Underscore-prefixed to
     * signal private-by-convention; the `BasicCellGridRendererApi` structural
     * type lets the renderer call it without an unsafe cast.
     *
     * @internal
     */
    _getRendererApi: function _getRendererApi() {
      if (!this._rendererApi) {
        this._rendererApi = {
          _getFocusedItemIndex: () => this._focusedItemIndex,
          _getVisibleItems: () => this._getVisibleItems()
        };
      }
      return this._rendererApi;
    },
    /**
     * Resolves the inner `.ui5MiscUtilBasicCellGrid__grid` element that holds the
     * CSS Grid, role=list, and the item cells. The control's own DOM ref
     * (`getDomRef()`) is the outer flex wrapper that also holds the optional
     * header block; pixel-to-cell math, computed-style track parsing, and the
     * indicator overlay all need the inner grid. Resolved via the renderer's
     * stable `-grid` id suffix so a nested `BasicCellGrid` placed inside the `header`
     * aggregation cannot be picked up by mistake. Returns `null` before first
     * render.
     *
     * @internal
     */
    _getGridDomRef: function _getGridDomRef() {
      return this.getDomRef("grid");
    },
    /**
     * Reports the bordered shell's bounding rect as the drop area for
     * `sap.ui.core.dnd.DragAndDrop` rather than the outer wrapper (which
     * includes the title/subtitle header band). The framework's full-box
     * `.sapUiDnDIndicator` overlay is suppressed via
     * `dragSession.setIndicatorConfig({ display: "none" })` in favor of
     * `BasicCellGrid`'s own cell-level drop indicator; this hook keeps the
     * framework's drop-zone geometry aligned with the shell.
     *
     * Returns the root rect if the shell node cannot be resolved. Only called
     * by DragAndDrop on a rendered control.
     *
     * @returns Drop-area rectangle in viewport coordinates.
     * @internal
     */
    getDropAreaRect: function _getDropAreaRect() {
      return (this.getDomRef("shell") ?? this.getDomRef()).getBoundingClientRect();
    },
    /**
     * Check whether a rectangle of the given span fits at the given position on
     * this grid, and if not, which existing items would collide.
     *
     * Read-only. The method never mutates the control or its items.
     *
     * Coordinates are 1-based logical grid coordinates. Typical use is
     * consumer-driven validation before committing a position or span change.
     *
     * @param column - 1-based target column
     * @param row - 1-based target row
     * @param columnSpan - Number of columns the rectangle spans
     * @param rowSpan - Number of rows the rectangle spans
     * @param excludeId - Optional id of an item to ignore during the scan
     * @returns `{ fits: true, collidingItems: [] }` when the rectangle fits;
     *          `{ fits: false, collidingItems: [...] }` when it overlaps existing
     *          items; `{ fits: false, collidingItems: [] }` when the rectangle is
     *          out of grid bounds or a span is below 1.
     */
    checkPlacement: function _checkPlacement(column, row, columnSpan, rowSpan, excludeId) {
      const {
        fits,
        occupyingItems
      } = checkCollision(column, row, columnSpan, rowSpan, this.getColumns(), this.getRows(), this._getVisibleItems(), excludeId);
      return {
        fits,
        collidingItems: occupyingItems
      };
    },
    onBeforeRendering: function _onBeforeRendering() {
      const dragItem = this._keyboardDragState?.draggedItem;
      if (dragItem && (!dragItem.getMovable() || !dragItem.getVisible() || dragItem.isDestroyed() || dragItem.getParent() !== this)) {
        this._cancelKeyboardDrag();
      }
      const enabled = this.getDragDropEnabled();
      if (enabled && !this._dndConfig) {
        // The group keeps another BasicCellGrid's DropInfo from accepting this
        // BasicCellGrid's items (a DropInfo without a group accepts any drag).
        const drag = new DragInfo({
          sourceAggregation: "items",
          groupName: this.getId()
        });
        drag.attachDragStart(this._onDragStart, this);
        drag.attachDragEnd(this._onDragEnd, this);
        const drop = new DropInfo({
          groupName: this.getId()
        });
        // Suppress the framework's full-box `.sapUiDnDIndicator` overlay:
        // BasicCellGrid renders its own cell-level drop indicator, and
        // OpenUI5's `On` indicator uses an opaque background in HCB and
        // Horizon Dark (1.154+) that otherwise occludes all cells.
        drop.attachDragEnter(event => {
          event.getParameter("dragSession")?.setIndicatorConfig?.({
            display: "none"
          });
        });
        drop.attachDragOver(this._onDragOver, this);
        drop.attachDrop(this._onDrop, this);
        this.addDragDropConfig(drag);
        this.addDragDropConfig(drop);
        this._dndConfig = {
          drag,
          drop
        };
      } else if (!enabled && this._dndConfig) {
        // Cancel any in-flight keyboard drag so consumers see dragEnd and
        // the item's --keyboardDragging class + indicator DOM are cleared
        // before the DnD configs disappear. A mouse drag cannot be ended
        // gracefully here: destroying DragInfo wipes its EventProvider
        // registry, so that drag never reaches its `dragEnd`.
        if (this._keyboardDragState) this._cancelKeyboardDrag();
        const {
          drag,
          drop
        } = this._dndConfig;
        this.removeDragDropConfig(drag);
        this.removeDragDropConfig(drop);
        drag.destroy();
        drop.destroy();
        this._dndConfig = undefined;
      }
      // Clamp the roving focus index before rendering so the renderer emits
      // tabindex="0" on the right cell directly without post-render DOM patching.
      const visibleCount = this._getVisibleItems().length;
      this._focusedItemIndex = visibleCount > 0 ? Math.min(this._focusedItemIndex, visibleCount - 1) : 0;
    },
    onAfterRendering: function _onAfterRendering() {
      // The drop-indicator element is renderer-owned (see BasicCellGridRenderer's
      // `renderIndicatorOverlay`) and resolved by id via `getDomRef`, so no
      // stale-ref cleanup is needed. Reset only the per-drag indicator state
      // and the announce-dedup token: items may have moved across the
      // re-render, so the next `_updateDropIndicator` should re-validate
      // and the next `_announceIndicator` should speak rather than dedup
      // against a now-stale token. Keyboard drag cancellation itself is
      // handled explicitly by the setColumns/setRows setters.
      this._dropIndicatorState = undefined;
      this._lastAnnouncedIndicator = undefined;
      this._restoreKeyboardDrag();
    },
    onfocusin: function _onfocusin(event) {
      const items = this._getVisibleItems();
      const idx = items.findIndex(it => it.getDomRef()?.contains(event.target));
      if (idx < 0) return;
      this._focusedItemIndex = idx;
      // Roving tabindex: the cell holding focus is the grid's only tab stop.
      items.forEach((it, i) => it.getDomRef()?.setAttribute("tabindex", i === idx ? "0" : "-1"));
    },
    onfocusout: function _onfocusout(event) {
      if (!this._keyboardDragState) return;
      const related = event.relatedTarget;
      if (!related || !this.getDomRef()?.contains(related)) this._cancelKeyboardDrag();
    },
    /**
     * Handle tap (UI5's mouse + touch unified pseudo-event). Dispatch shape
     * mirrors `sap.f.GridContainer` and `sap.m.ListBase`: the rendered DOM is
     * the source of truth (`__grid` is the cell surface; the optional header
     * block above it is not), the hit item is the one whose DOM contains the
     * target (so a tap on a control nested in the item's content counts), and
     * pixel math runs only when the click missed every item.
     *
     * Listening on `tap` (not `click`) is required to see the tap mark (see
     * `MarkedEvent`): child controls set it inside their own `ontap`, and
     * it is only visible on the same `jQuery.Event` instance. The DOM `click` event is a
     * separate object and never sees the tap-time marking.
     *
     * Cooperative guards mirror the UI5 1.127 baseline:
     * - `isMarked` lets nested interactive controls inside a cell suppress the
     *   parent press, matching `sap.m/ListItemBase.js:1021,1103,…` and
     *   `sap.ui.table/extensions/Pointer.js:597` (1.132). A tap that fires
     *   `press` is marked in turn, so an enclosing interactive control (e.g. an
     *   outer BasicCellGrid holding this one in a cell) does not fire a second press.
     * - the text-selection guard prevents drag-to-select inside a cell from
     *   firing a cell activation on mouseup, matching
     *   `sap.m/ListItemBase.js:961-976` and
     *   `sap.ui.table/extensions/Pointer.js:631`.
     */
    ontap: function _ontap(event) {
      if (event.isMarked?.()) return;
      const gridDom = this._getGridDomRef();
      if (!gridDom) return;
      const target = event.target;
      if (!target || !gridDom.contains(target)) return;
      if ((window.getSelection()?.toString().length ?? 0) > 0) return;
      const nativeEvent = event.originalEvent ?? event;
      const hitItem = this._getVisibleItems().find(it => it.getDomRef()?.contains(target));
      if (hitItem) {
        event.setMarked?.();
        this.firePress({
          column: hitItem.getColumn(),
          row: hitItem.getRow(),
          item: hitItem,
          browserEvent: nativeEvent
        });
        return;
      }

      // Empty-cell hit: map pixel coords to logical (col, row). Coords
      // come off the wrapper rather than the unwrapped originalEvent:
      // on the touch path, UI5's tap normalisation copies clientX/Y
      // from changedTouches[0] onto the wrapper, while the raw
      // TouchEvent itself carries no top-level client coords.
      const {
        clientX,
        clientY
      } = event;
      if (clientX === undefined || clientY === undefined) return;
      const rect = gridDom.getBoundingClientRect();
      const geom = readGridGeometry(gridDom);
      const x = toGridX(clientX, rect, geom);
      const y = clientY - rect.top - geom.insetTop;
      const pos = calculatePosition(geom.columnTracks, geom.rowTracks, geom.columnGap, geom.rowGap, x, y);
      event.setMarked?.();
      this.firePress({
        column: pos.column,
        row: pos.row,
        browserEvent: nativeEvent
      });
    },
    _onDragStart: function _onDragStart(event) {
      const draggedItem = event.getParameter("target");
      if (!draggedItem) return;
      if (!draggedItem.getMovable()) {
        event.preventDefault();
        return;
      }
      const browserEvent = event.getParameter("browserEvent");
      const allowed = this.fireDragStart({
        draggedItem,
        sourceColumn: draggedItem.getColumn(),
        sourceRow: draggedItem.getRow(),
        browserEvent
      });
      if (!allowed) {
        event.preventDefault();
        return;
      }
      const dragSession = event.getParameter("dragSession");
      if (dragSession) {
        // Cache the parsed geometry so _onDragOver skips the forced-sync-layout
        // of getComputedStyle on every mouse event. The cache lives for the
        // drag session and is not refreshed if properties change mid-drag.
        const geom = readGridGeometry(this._getGridDomRef());
        dragSession.setComplexData("basicCellGridGeometry", geom);
        dragSession.setComplexData("basicCellGridDragged", draggedItem);

        // Cache the grab position so _onDragOver can compute the drag offset.
        const gridDom = this._getGridDomRef();
        if (gridDom && browserEvent?.clientX != null && browserEvent.clientY != null) {
          const rect = gridDom.getBoundingClientRect();
          const grabPos = calculatePosition(geom.columnTracks, geom.rowTracks, geom.columnGap, geom.rowGap, toGridX(browserEvent.clientX, rect, geom), browserEvent.clientY - rect.top - geom.insetTop);
          dragSession.setComplexData("basicCellGridStartPos", grabPos);
        }
      }
    },
    _isOwnedLiveItem: function _isOwnedLiveItem(item) {
      return Boolean(item && !item.isDestroyed() && item.getParent() === this);
    },
    _onDragEnd: function _onDragEnd(event) {
      this._clearDropIndicator();
      const dragSession = event.getParameter("dragSession");
      const item = dragSession?.getComplexData("basicCellGridDragged");
      const browserEvent = event.getParameter("browserEvent");
      if (this._isOwnedLiveItem(item)) {
        this.fireDragEnd({
          draggedItem: item,
          browserEvent
        });
      }
    },
    _resolveDropTarget: function _resolveDropTarget(dragSession, browserEvent, draggedItem, freshGeometry = false) {
      if (browserEvent.clientX == null || browserEvent.clientY == null) return null;
      const gridDom = this._getGridDomRef();
      if (!gridDom) return null;
      const cachedGeom = freshGeometry ? undefined : dragSession.getComplexData("basicCellGridGeometry");

      // Reuse a single getBoundingClientRect read for both the
      // out-of-grid check and the pixel-to-cell math, so the hot path has
      // exactly one forced-sync-layout boundary per dragover and zero
      // computed-style reads (geometry was cached at dragstart).
      const rect = gridDom.getBoundingClientRect();
      const geom = cachedGeom ?? readGridGeometry(gridDom);
      const x = toGridX(browserEvent.clientX, rect, geom);
      const y = browserEvent.clientY - rect.top - geom.insetTop;

      // If the cursor is outside the pixel extent of the explicit grid
      // tracks (e.g. over the container's decorative padding/background),
      // bail out so findTrackIndex does not clamp to an edge.
      const colCount = geom.columnTracks.length;
      const rowCount = geom.rowTracks.length;
      let totalColsPx = geom.columnGap * Math.max(0, colCount - 1);
      for (let i = 0; i < colCount; i++) totalColsPx += geom.columnTracks[i];
      let totalRowsPx = geom.rowGap * Math.max(0, rowCount - 1);
      for (let i = 0; i < rowCount; i++) totalRowsPx += geom.rowTracks[i];
      if (x < 0 || y < 0 || x > totalColsPx || y > totalRowsPx) {
        return null;
      }
      const dropPos = calculatePosition(geom.columnTracks, geom.rowTracks, geom.columnGap, geom.rowGap, x, y);
      const startPos = dragSession.getComplexData("basicCellGridStartPos");
      const offset = startPos != null ? calculateDragOffset(draggedItem.getColumn(), draggedItem.getRow(), startPos.column, startPos.row) : {
        offsetColumn: 0,
        offsetRow: 0
      };

      // An off-anchor grab near the top/start edge would otherwise aim the
      // anchor at column or row 0; clamp to the first track.
      return {
        targetCol: Math.max(1, dropPos.column + offset.offsetColumn),
        targetRow: Math.max(1, dropPos.row + offset.offsetRow)
      };
    },
    _onDragOver: function _onDragOver(event) {
      const dragSession = event.getParameter("dragSession");
      const browserEvent = event.getParameter("browserEvent");
      if (!dragSession || !browserEvent) return;
      const draggedItem = dragSession.getComplexData("basicCellGridDragged");
      if (!this._isOwnedLiveItem(draggedItem)) {
        this._clearDropIndicator();
        return;
      }
      const target = this._resolveDropTarget(dragSession, browserEvent, draggedItem);
      if (!target) {
        this._clearDropIndicator();
        return;
      }
      const {
        action,
        occupyingItems,
        swapPos
      } = this._resolveFilteredDropAction(draggedItem, target.targetCol, target.targetRow);
      this._updateDropIndicator(action, target.targetCol, target.targetRow, occupyingItems, draggedItem, swapPos);
    },
    /**
     * Resolves the drop action for a target cell and applies `dropFilter`.
     * The mouse drag-over, keyboard indicator, and keyboard drop paths all go
     * through here, so the painted indicator and the committed drop agree.
     */
    _resolveFilteredDropAction: function _resolveFilteredDropAction(draggedItem, targetCol, targetRow) {
      const {
        action,
        occupyingItems,
        swapPos
      } = this._resolveDropAction(draggedItem, targetCol, targetRow);
      const filter = this.getDropFilter();
      const filtered = action !== "Blocked" && typeof filter === "function" && !filter(draggedItem, targetCol, targetRow, occupyingItems);
      return {
        action: filtered ? "Blocked" : action,
        occupyingItems,
        swapPos
      };
    },
    /**
     * Resolves the drop action for a given target cell, independent of dropFilter.
     * Returns "Move", "Swap", or "Blocked", plus the items inside the footprint.
     */
    _resolveDropAction: function _resolveDropAction(draggedItem, targetCol, targetRow) {
      const colSpan = draggedItem.getColumnSpan();
      const rowSpan = draggedItem.getRowSpan();
      const items = this._getVisibleItems();
      const cols = this.getColumns();
      const rows = this.getRows();

      // Hard bounds check first: if the dragged item's footprint would
      // spill off the grid at the target position, no action is valid
      // (neither move nor swap; both options would render items off-grid).
      if (targetCol < 1 || targetRow < 1 || targetCol + colSpan - 1 > cols || targetRow + rowSpan - 1 > rows) {
        return {
          action: "Blocked",
          occupyingItems: []
        };
      }
      const collision = checkCollision(targetCol, targetRow, colSpan, rowSpan, cols, rows, items, draggedItem.getId());
      const {
        occupyingItems
      } = collision;
      if (collision.fits) {
        return {
          action: "Move",
          occupyingItems
        };
      }
      if (!this.getDropSwapEnabled() || occupyingItems.length !== 1) {
        return {
          action: "Blocked",
          occupyingItems
        };
      }
      const occItem = occupyingItems[0];
      if (!occItem.getDisplaceable()) {
        return {
          action: "Blocked",
          occupyingItems
        };
      }
      const otherItems = items.filter(it => it.getId() !== draggedItem.getId() && it.getId() !== occItem.getId());
      const occCS = occItem.getColumnSpan();
      const occRS = occItem.getRowSpan();
      const srcCol = draggedItem.getColumn();
      const srcRow = draggedItem.getRow();

      // Find an anchor for the occupant such that its footprint
      // contains the dragged's source cell. For a 1×1 occupant this
      // is exactly the source; for multi-span occupants it's any
      // anchor in the range (src - span + 1 … src). Prefer the
      // literal anchor-swap (anchor = source) first, then shift.
      const minAc = Math.max(1, srcCol - occCS + 1);
      const maxAc = Math.min(srcCol, cols - occCS + 1);
      const minAr = Math.max(1, srcRow - occRS + 1);
      const maxAr = Math.min(srcRow, rows - occRS + 1);
      const overlapsDraggedAt = (ac, ar) => {
        const overlapsCol = !(targetCol >= ac + occCS || ac >= targetCol + colSpan);
        const overlapsRow = !(targetRow >= ar + occRS || ar >= targetRow + rowSpan);
        return overlapsCol && overlapsRow;
      };

      // Search anchors, preferring ones closest to the literal swap.
      const candidates = [];
      for (let ar = minAr; ar <= maxAr; ar++) {
        for (let ac = minAc; ac <= maxAc; ac++) {
          const dist = Math.abs(srcCol - ac) + Math.abs(srcRow - ar);
          candidates.push({
            col: ac,
            row: ar,
            dist
          });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist);
      for (const cand of candidates) {
        if (overlapsDraggedAt(cand.col, cand.row)) continue;
        const fit = checkCollision(cand.col, cand.row, occCS, occRS, cols, rows, otherItems);
        if (fit.fits) {
          return {
            action: "Swap",
            occupyingItems,
            swapPos: {
              column: cand.col,
              row: cand.row
            }
          };
        }
      }
      return {
        action: "Blocked",
        occupyingItems
      };
    },
    _resolveDropCoords: function _resolveDropCoords(dragSession, browserEvent, draggedItem, cachedState) {
      // Re-resolve drop coordinates from the drop event so an intervening
      // re-render (which clears _dropIndicatorState) does not swallow the
      // drop. Fall back to cached indicator coordinates only when a synthetic
      // drop event carries no pointer coordinates.
      if (browserEvent?.clientX != null && browserEvent.clientY != null) {
        return this._resolveDropTarget(dragSession, browserEvent, draggedItem, true);
      }
      return cachedState ? {
        targetCol: cachedState.targetColumn,
        targetRow: cachedState.targetRow
      } : null;
    },
    _resolveSwapParams: function _resolveSwapParams(action, swapPos, sourceColumn, sourceRow) {
      if (action !== "Swap") return {};
      return {
        swapColumn: swapPos?.column ?? sourceColumn,
        swapRow: swapPos?.row ?? sourceRow
      };
    },
    _onDrop: function _onDrop(event) {
      const cachedState = this._dropIndicatorState;
      const dragSession = event.getParameter("dragSession");
      const browserEvent = event.getParameter("browserEvent");
      const draggedItem = dragSession?.getComplexData("basicCellGridDragged");
      if (!dragSession || !this._isOwnedLiveItem(draggedItem)) {
        this._clearDropIndicator();
        return;
      }
      const target = this._resolveDropCoords(dragSession, browserEvent, draggedItem, cachedState);
      if (!target) {
        this._clearDropIndicator();
        return;
      }

      // Always re-evaluate action, occupying items, and dropFilter at drop
      // time so state changes after the last dragover are never missed.
      const {
        action,
        occupyingItems,
        swapPos
      } = this._resolveFilteredDropAction(draggedItem, target.targetCol, target.targetRow);
      const sourceColumn = draggedItem.getColumn();
      const sourceRow = draggedItem.getRow();
      const {
        swapColumn,
        swapRow
      } = this._resolveSwapParams(action, swapPos, sourceColumn, sourceRow);
      const allowed = this.fireDropRequested({
        draggedItem,
        targetColumn: target.targetCol,
        targetRow: target.targetRow,
        occupyingItems,
        action,
        swapColumn,
        swapRow,
        browserEvent
      });
      const result = this._commitDropOutcome(allowed, action, draggedItem, target.targetCol, target.targetRow, occupyingItems, swapPos);
      this.fireDrop({
        draggedItem,
        sourceColumn,
        sourceRow,
        targetColumn: target.targetCol,
        targetRow: target.targetRow,
        occupyingItems,
        action,
        swapColumn,
        swapRow,
        result,
        browserEvent
      });
      if (result.success) {
        this._announce("BASICCELLGRID_A11Y_DROPPED", draggedItem.getTitle() || draggedItem.getKey(), target.targetCol, target.targetRow);
      }
      this._clearDropIndicator();
    },
    _commitDropOutcome: function _commitDropOutcome(allowed, action, draggedItem, targetCol, targetRow, occupyingItems, swapPos) {
      if (!allowed) return {
        success: false,
        reason: "Denied by consumer"
      };
      if (action === "Blocked") return {
        success: false,
        reason: "Blocked"
      };
      this._applyMoveOrSwap(draggedItem, targetCol, targetRow, occupyingItems, action, swapPos);
      return {
        success: true,
        reason: action === "Move" ? "Moved" : "Swapped"
      };
    },
    _applyMoveOrSwap: function _applyMoveOrSwap(draggedItem, targetColumn, targetRow, occupying, action, swapPos) {
      if (!this.getAutoUpdate()) return;
      if (action === "Swap" && occupying[0]) {
        const occTargetCol = swapPos?.column ?? draggedItem.getColumn();
        const occTargetRow = swapPos?.row ?? draggedItem.getRow();
        occupying[0].setColumn(occTargetCol);
        occupying[0].setRow(occTargetRow);
      }
      draggedItem.setColumn(targetColumn);
      draggedItem.setRow(targetRow);
    },
    _updateDropIndicator: function _updateDropIndicator(action, targetColumn, targetRow, occupyingItems, draggedItem, swapPos) {
      // First call of a fresh drag (state was cleared by `_clearDropIndicator`
      // or `onAfterRendering`): sync the overlay's grid template and padding
      // to the grid's resolved computed values once. The overlay (`position:
      // absolute; inset: 0`) covers the grid's full box including padding,
      // and its flex tracks would otherwise resolve to different pixel widths
      // than the grid's tracks, causing horizontal drift across columns.
      const isStartOfDrag = !this._dropIndicatorState;
      this._dropIndicatorState = {
        action,
        targetColumn,
        targetRow,
        occupyingItems,
        swapPos
      };
      const indicator = this.getDomRef("dropIndicator");
      if (!indicator) return;
      if (isStartOfDrag) this._syncIndicatorOverlayTracks();
      indicator.classList.remove("ui5MiscUtilBasicCellGridDropIndicator--hidden");
      const rawColSpan = draggedItem.getColumnSpan();
      const rawRowSpan = draggedItem.getRowSpan();
      const startCol = Math.max(1, targetColumn);
      const startRow = Math.max(1, targetRow);
      const spanCol = Math.max(1, targetColumn < 1 ? rawColSpan + targetColumn - 1 : rawColSpan);
      const spanRow = Math.max(1, targetRow < 1 ? rawRowSpan + targetRow - 1 : rawRowSpan);
      indicator.style.gridColumn = `${startCol} / span ${spanCol}`;
      indicator.style.gridRow = `${startRow} / span ${spanRow}`;
      indicator.classList.toggle("ui5MiscUtilBasicCellGridDropIndicator--valid", action === "Move");
      indicator.classList.toggle("ui5MiscUtilBasicCellGridDropIndicator--swap", action === "Swap");
      indicator.classList.toggle("ui5MiscUtilBasicCellGridDropIndicator--blocked", action === "Blocked");
      const textKeys = {
        Move: "BASICCELLGRID_DROP_MOVE",
        Swap: "BASICCELLGRID_DROP_SWAP",
        Blocked: "BASICCELLGRID_DROP_BLOCKED"
      };
      indicator.textContent = Lib.getResourceBundleFor("ui5.misc.util")?.getText(textKeys[action]) ?? action;
      this._announceIndicator(action, targetColumn, targetRow, occupyingItems);
    },
    _syncIndicatorOverlayTracks: function _syncIndicatorOverlayTracks() {
      const gridDom = this._getGridDomRef();
      const overlay = this.getDomRef("indicatorOverlay");
      if (!gridDom || !overlay) return;
      const gridStyle = window.getComputedStyle(gridDom);
      overlay.style.gridTemplateColumns = gridStyle.gridTemplateColumns;
      overlay.style.gridTemplateRows = gridStyle.gridTemplateRows;
      overlay.style.gap = gridStyle.gap || `${gridStyle.rowGap} ${gridStyle.columnGap}`;
      overlay.style.padding = `${gridStyle.paddingTop} ${gridStyle.paddingRight} ${gridStyle.paddingBottom} ${gridStyle.paddingLeft}`;
    },
    /**
     * Announces an indicator state transition to the screen reader. Dedup
     * via `_lastAnnouncedIndicator` keeps the mouse-dragover path from
     * spamming the live region on every pixel. Only real transitions
     * (action change, cell change, or swap partner change) speak up.
     */
    _announceIndicator: function _announceIndicator(action, column, row, occupyingItems) {
      const token = BasicCellGrid._indicatorToken(action, column, row, occupyingItems);
      if (this._lastAnnouncedIndicator === token) return;
      this._lastAnnouncedIndicator = token;
      if (action === "Swap" && occupyingItems.length > 0) {
        this._announce("BASICCELLGRID_A11Y_INDICATOR_SWAP", column, row, occupyingItems[0].getTitle() || occupyingItems[0].getKey());
      } else if (action === "Move") {
        this._announce("BASICCELLGRID_A11Y_INDICATOR_MOVE", column, row);
      } else {
        this._announce("BASICCELLGRID_A11Y_INDICATOR_BLOCKED", column, row);
      }
    },
    /**
     * Re-applies the keyboard-drag visuals after a re-render, which hides the
     * renderer-owned indicator and may replace the dragged cell's element. The
     * announce-dedup token is pre-seeded so the repaint stays silent.
     */
    _restoreKeyboardDrag: function _restoreKeyboardDrag() {
      const state = this._keyboardDragState;
      if (!state) return;
      const {
        draggedItem,
        indicatorColumn,
        indicatorRow
      } = state;
      state.sourceItemElement = draggedItem.getDomRef();
      state.sourceItemElement?.classList.add("ui5MiscUtilBasicCellGridCell--keyboardDragging");
      const {
        action,
        occupyingItems,
        swapPos
      } = this._resolveFilteredDropAction(draggedItem, indicatorColumn, indicatorRow);
      this._lastAnnouncedIndicator = BasicCellGrid._indicatorToken(action, indicatorColumn, indicatorRow, occupyingItems);
      this._updateDropIndicator(action, indicatorColumn, indicatorRow, occupyingItems, draggedItem, swapPos);
    },
    _clearDropIndicator: function _clearDropIndicator() {
      // The indicator element is renderer-owned and resolved by id; hide it
      // and reset its per-drag inline styles/state classes instead of
      // removing it from the DOM.
      const indicator = this.getDomRef("dropIndicator");
      if (indicator) {
        indicator.classList.add("ui5MiscUtilBasicCellGridDropIndicator--hidden");
        indicator.classList.remove("ui5MiscUtilBasicCellGridDropIndicator--valid", "ui5MiscUtilBasicCellGridDropIndicator--swap", "ui5MiscUtilBasicCellGridDropIndicator--blocked");
        indicator.style.gridColumn = "";
        indicator.style.gridRow = "";
        indicator.textContent = "";
      }
      this._dropIndicatorState = undefined;
      this._lastAnnouncedIndicator = undefined;
    },
    /** @internal Exposed for unit tests. */_readGridGeometry: function _readGridGeometry() {
      return readGridGeometry(this._getGridDomRef());
    },
    /** Moves focus to the item at `index`; onfocusin moves the tab stop. */_focusItem: function _focusItem(index) {
      const items = this._getVisibleItems();
      if (index < 0 || index >= items.length) return;
      const nextDom = items[index].getDomRef();
      if (nextDom) {
        nextDom.focus();
      }
      this._focusedItemIndex = index;
    },
    /**
     * Navigate to the next item in a physical direction.
     *
     * For right/left: steps from the right/left edge of the focused item's
     * footprint by ±1 cell. For up/down: steps from the bottom/top edge.
     * Finds the item that occupies the target cell; if found, focuses it.
     * If the target cell is out of bounds or empty, does nothing (no wrap).
     *
     * @param deltaCol - -1 or +1 (horizontal) or 0 (vertical)
     * @param deltaRow - -1 or +1 (vertical) or 0 (horizontal)
     */
    _navigateDirection: function _navigateDirection(deltaCol, deltaRow) {
      const isVertical = deltaRow !== 0;
      const items = this._getVisibleItems();
      const focused = items[this._focusedItemIndex];
      if (!focused) return;
      const cols = this.getColumns();
      const rows = this.getRows();
      const focusedId = focused.getId();
      const col = focused.getColumn();
      const row = focused.getRow();
      const colSpan = focused.getColumnSpan();
      const rowSpan = focused.getRowSpan();
      const plan = BasicCellGrid._navigationPlan({
        column: col,
        row,
        columnSpan: colSpan,
        rowSpan
      }, {
        cols,
        rows
      }, deltaCol, deltaRow);
      const maxIterations = Math.max(rows, cols);
      let primary = plan.primary;
      for (let i = 0; i < maxIterations; i++) {
        if (plan.step > 0 && primary > plan.limit) return;
        if (plan.step < 0 && primary < plan.limit) return;
        for (let scan = plan.scanStart; scan <= plan.scanEnd; scan++) {
          const targetCol = isVertical ? scan : primary;
          const targetRow = isVertical ? primary : scan;
          const found = findItemAtPhysicalCell(targetCol, targetRow, items);
          if (found && found.getId() !== focusedId) {
            this._focusItem(items.indexOf(found));
            return;
          }
        }
        primary += plan.step;
      }
    },
    /**
     * Whether a key event targets one of this BasicCellGrid's own cells. Keys pressed
     * in a control nested in a cell's content or in the header bubble up to
     * the BasicCellGrid too; those belong to that control.
     */
    _isCellEvent: function _isCellEvent(event) {
      return this._getVisibleItems().some(it => it.getDomRef() === event.target);
    },
    onsapright: function _onsapright(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      // Physical ArrowRight should move focus visually right regardless of
      // page direction. In RTL, column 1 is on the right, so "visually
      // right" means a lower column index.
      const deltaCol = Localization.getRTL() ? -1 : 1;
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(deltaCol, 0);
        return;
      }
      this._navigateDirection(deltaCol, 0);
    },
    onsapleft: function _onsapleft(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      const deltaCol = Localization.getRTL() ? 1 : -1;
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(deltaCol, 0);
        return;
      }
      this._navigateDirection(deltaCol, 0);
    },
    onsapdown: function _onsapdown(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(0, 1);
        return;
      }
      this._navigateDirection(0, 1);
    },
    onsapup: function _onsapup(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(0, -1);
        return;
      }
      this._navigateDirection(0, -1);
    },
    onsaphome: function _onsaphome(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardDragState) return;
      this._focusItem(0);
    },
    onsapend: function _onsapend(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardDragState) return;
      this._focusItem(this._getVisibleItems().length - 1);
    },
    onsapspace: function _onsapspace(event) {
      if (event.isMarked?.() || !this._isCellEvent(event)) return;
      event.preventDefault();
      // A held Space auto-repeats keydown; act on the first press only, or
      // the repeats alternate drop and pick-up (or fire press repeatedly).
      if (event.originalEvent?.repeat) return;
      if (!this.getDragDropEnabled()) {
        this.onsapenter(event);
        return;
      }
      const keyboardEvent = event.originalEvent;
      if (this._keyboardDragState) {
        event.setMarked?.();
        this._executeKeyboardDrop(keyboardEvent);
        return;
      }
      const items = this._getVisibleItems();
      const focused = items[this._focusedItemIndex];
      if (!focused) return;
      if (!focused.getMovable()) return;
      event.setMarked?.();
      const allowed = this.fireDragStart({
        draggedItem: focused,
        sourceColumn: focused.getColumn(),
        sourceRow: focused.getRow(),
        browserEvent: keyboardEvent
      });
      if (!allowed) return;
      const sourceEl = focused.getDomRef();
      sourceEl?.classList.add("ui5MiscUtilBasicCellGridCell--keyboardDragging");
      this._keyboardDragState = {
        draggedItem: focused,
        indicatorColumn: focused.getColumn(),
        indicatorRow: focused.getRow(),
        sourceItemElement: sourceEl
      };
      // Seed the indicator dedup token to the pickup cell so the initial
      // indicator update stays silent. PICKED_UP already tells the SR
      // user where the item is, and INDICATOR_MOVE at the same cell would
      // be redundant chatter. Announce PICKED_UP before painting so a
      // dropFilter-blocked home cell announces pickup first, then Blocked.
      this._lastAnnouncedIndicator = `Move:${focused.getColumn()}:${focused.getRow()}:`;
      this._announce("BASICCELLGRID_A11Y_PICKED_UP", focused.getTitle() || focused.getKey(), focused.getColumn(), focused.getRow());
      // Paint the pickup cell through the same resolve + dropFilter path as
      // every later indicator move.
      this._moveKeyboardIndicator(0, 0);
    },
    onsapescape: function _onsapescape(event) {
      const state = this._keyboardDragState;
      if (!state) return;
      event.preventDefault();
      // Keep an enclosing sap.m.Dialog from closing on the same Escape.
      event.stopPropagation();
      this._cancelKeyboardDrag(event.originalEvent);
      this._focusItem(this._getVisibleItems().indexOf(state.draggedItem));
      this._announce("BASICCELLGRID_A11Y_DROP_CANCELLED");
    },
    onsapenter: function _onsapenter(event) {
      if (event.isMarked?.()) return;
      if (this._keyboardDragState) return;
      const target = event.target;
      if (!target) return;
      const item = this._getVisibleItems().find(it => it.getDomRef() === target);
      if (!item) return;
      event.setMarked?.();
      this.firePress({
        column: item.getColumn(),
        row: item.getRow(),
        item,
        browserEvent: event.originalEvent ?? event
      });
    },
    _moveKeyboardIndicator: function _moveKeyboardIndicator(dx, dy) {
      const state = this._keyboardDragState;
      if (!state) return;
      const newCol = state.indicatorColumn + dx;
      const newRow = state.indicatorRow + dy;
      const cols = this.getColumns();
      const rows = this.getRows();
      const draggedItem = state.draggedItem;
      const colSpan = draggedItem.getColumnSpan();
      const rowSpan = draggedItem.getRowSpan();

      // The indicator stays put at the grid edge.
      if (newCol < 1 || newCol + colSpan - 1 > cols) return;
      if (newRow < 1 || newRow + rowSpan - 1 > rows) return;
      const {
        action,
        occupyingItems,
        swapPos
      } = this._resolveFilteredDropAction(draggedItem, newCol, newRow);
      state.indicatorColumn = newCol;
      state.indicatorRow = newRow;
      this._updateDropIndicator(action, newCol, newRow, occupyingItems, draggedItem, swapPos);
    },
    _executeKeyboardDrop: function _executeKeyboardDrop(keyboardEvent) {
      const state = this._keyboardDragState;
      if (!state) return;
      const {
        draggedItem,
        indicatorColumn,
        indicatorRow
      } = state;
      const sourceColumn = draggedItem.getColumn();
      const sourceRow = draggedItem.getRow();

      // Re-resolve rather than trust the painted indicator: a re-render
      // clears _dropIndicatorState (and its swapPos), and items may have
      // changed since the last indicator move.
      const {
        action,
        occupyingItems,
        swapPos
      } = this._resolveFilteredDropAction(draggedItem, indicatorColumn, indicatorRow);
      if (action === "Blocked") {
        this._announce("BASICCELLGRID_A11Y_INDICATOR_BLOCKED", indicatorColumn, indicatorRow);
        return;
      }
      const swapColumn = action === "Swap" ? swapPos?.column ?? sourceColumn : undefined;
      const swapRow = action === "Swap" ? swapPos?.row ?? sourceRow : undefined;
      const allowed = this.fireDropRequested({
        draggedItem,
        targetColumn: indicatorColumn,
        targetRow: indicatorRow,
        occupyingItems,
        action,
        swapColumn,
        swapRow,
        browserEvent: keyboardEvent
      });
      let result;
      if (!allowed) {
        result = {
          success: false,
          reason: "Denied by consumer"
        };
      } else {
        this._applyMoveOrSwap(draggedItem, indicatorColumn, indicatorRow, occupyingItems, action, swapPos);
        result = {
          success: true,
          reason: action === "Move" ? "Moved" : "Swapped"
        };
      }

      // Clean up drag state before firing drop/dragEnd so handlers see clean state
      state.sourceItemElement?.classList.remove("ui5MiscUtilBasicCellGridCell--keyboardDragging");
      this._keyboardDragState = undefined;
      this._clearDropIndicator();
      this.fireDrop({
        draggedItem,
        sourceColumn,
        sourceRow,
        targetColumn: indicatorColumn,
        targetRow: indicatorRow,
        occupyingItems,
        action,
        swapColumn,
        swapRow,
        result,
        browserEvent: keyboardEvent
      });
      this.fireDragEnd({
        draggedItem,
        browserEvent: keyboardEvent
      });

      // Restore focus on the (possibly moved) dragged item
      this._focusItem(this._getVisibleItems().indexOf(draggedItem));
      if (result.success) {
        this._announce("BASICCELLGRID_A11Y_DROPPED", draggedItem.getTitle() || draggedItem.getKey(), indicatorColumn, indicatorRow);
      }
    },
    _cancelKeyboardDrag: function _cancelKeyboardDrag(keyboardEvent) {
      const state = this._keyboardDragState;
      if (!state) return;
      const draggedItem = state.draggedItem;
      state.sourceItemElement?.classList.remove("ui5MiscUtilBasicCellGridCell--keyboardDragging");
      this._keyboardDragState = undefined;
      this._clearDropIndicator();
      this.fireDragEnd({
        draggedItem,
        browserEvent: keyboardEvent
      });
    },
    exit: function _exit() {
      // Cancel any in-flight keyboard drag so consumers receive the public
      // `dragEnd` event before teardown, and the source item's visual state
      // is scrubbed (protects against the item outliving the control via
      // explicit removeItem before destroy with a stale class).
      this._cancelKeyboardDrag();
      this._clearDropIndicator();

      // _dndConfig holds aggregation children destroyed by UI5 via the
      // owner's destroy(); mirrors CellGrid's exit pattern.
      this._dndConfig = undefined;
      this._rendererApi = null;
      Control.prototype.exit.call(this);
    },
    _announce: function _announce(key, ...args) {
      const text = Lib.getResourceBundleFor("ui5.misc.util")?.getText(key, args.map(String)) ?? key;
      InvisibleMessage.getInstance().announce(text, InvisibleMessageMode.Polite);
    }
  });
  BasicCellGrid._indicatorToken = function _indicatorToken(action, column, row, occupyingItems) {
    const partnerKey = action === "Swap" && occupyingItems.length > 0 ? occupyingItems[0].getKey() : "";
    return `${action}:${column}:${row}:${partnerKey}`;
  };
  /**
   * The primary walk (away from the focused item, along the pressed axis)
   * and the cross-axis band to scan at each step.
   */
  BasicCellGrid._navigationPlan = function _navigationPlan(anchor, dims, deltaCol, deltaRow) {
    if (deltaRow !== 0) {
      return {
        primary: deltaRow > 0 ? anchor.row + anchor.rowSpan : anchor.row - 1,
        limit: deltaRow > 0 ? dims.rows : 1,
        step: deltaRow,
        scanStart: anchor.column,
        scanEnd: anchor.column + anchor.columnSpan - 1
      };
    }
    return {
      primary: deltaCol > 0 ? anchor.column + anchor.columnSpan : anchor.column - 1,
      limit: deltaCol > 0 ? dims.cols : 1,
      step: deltaCol,
      scanStart: anchor.row,
      scanEnd: anchor.row + anchor.rowSpan - 1
    };
  };
  return BasicCellGrid;
});
//# sourceMappingURL=BasicCellGrid-dbg.js.map
