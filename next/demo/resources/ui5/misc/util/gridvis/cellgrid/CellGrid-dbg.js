sap.ui.define(["sap/base/i18n/Localization", "sap/base/Log", "sap/ui/core/Control", "sap/ui/core/ControlBehavior", "sap/ui/core/Element", "sap/ui/core/InvisibleMessage", "sap/ui/core/Lib", "sap/ui/core/library", "sap/ui/core/dnd/DragInfo", "sap/ui/core/dnd/DropInfo", "./CellGridRenderer", "./CellGridItem", "./CellGridHelper"], function (Localization, Log, Control, ControlBehavior, UI5Element, InvisibleMessage, Lib, sap_ui_core_library, DragInfo, DropInfo, __CellGridRenderer, __CellGridItem, ___CellGridHelper) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const CellGridRenderer = _interopRequireDefault(__CellGridRenderer);
  const CellGridItem = _interopRequireDefault(__CellGridItem);
  const calculatePosition = ___CellGridHelper["calculatePosition"];
  const checkCollision = ___CellGridHelper["checkCollision"];
  const calculateDragOffset = ___CellGridHelper["calculateDragOffset"];
  const findNearestFreePosition = ___CellGridHelper["findNearestFreePosition"];
  const findMultiItemDisplacement = ___CellGridHelper["findMultiItemDisplacement"];
  const rotateCoordinates = ___CellGridHelper["rotateCoordinates"];
  const findItemAtPhysicalCell = ___CellGridHelper["findItemAtPhysicalCell"];
  const mapPhysicalToLogical = ___CellGridHelper["mapPhysicalToLogical"];
  const resizeGrowthSigns = ___CellGridHelper["resizeGrowthSigns"];
  /**
   * UI5's `isMarked` / `setMarked` on `jQuery.Event`. `sap/ui/events/jquery/EventExtension.js`
   * marks them as a private extension and `@openui5/types` omits them, but sap.m controls mark
   * the taps they handle and sap.m containers skip marked ones. No public equivalent exists,
   * so the grid reads and sets the same mark to interoperate with them.
   */
  /**
   * Canonical signature for the `dropFilter` property. The
   * `@ui5/ts-interface-generator` emits `Function | null` from the
   * `type: "function"` metadata and cannot refine it further, so consumers can
   * type their predicate against this alias (e.g. `const fn: CellGridDropFilter = ...`).
   */
  /**
   * Bridge type that lets the renderer call the control's private
   * helpers without an unsafe cast. Structurally checked against
   * `CellGrid._getRendererApi()` at compile time.
   *
   * @internal
   */
  /**
   * Identifier used to tag the swap-displacement animation so back-to-back
   * swaps can find and cancel the prior in-flight animation on a given item
   * via `dom.getAnimations()`. Exported for tests; not part of the public API.
   *
   * @internal
   */
  const SWAP_ANIMATION_ID = "ui5-misc-util-cellgrid-swap";

  /** Duration of the displaced-item swap animation in milliseconds. */
  const SWAP_ANIMATION_DURATION_MS = 200;

  /** CSS easing for the displaced-item swap animation. */
  const SWAP_ANIMATION_EASING = "ease-out";

  /**
   * Whether the runtime supports the Web Animations API used by the swap
   * displacement animation. The binding constraint is `getAnimations` (shipped
   * slightly later than `animate` in some engines, e.g. Safari 14). Evergreen
   * browsers (Chrome 79+, Firefox 75+, Safari 14+) satisfy this, well below
   * the OpenUI5 1.127 baseline. On older runtimes the FLIP is silently skipped
   * and items snap to their new positions, matching `animationMode === "none"`.
   */
  const HAS_WEB_ANIMATIONS_API = typeof Element !== "undefined" && "animate" in Element.prototype && "getAnimations" in Element.prototype;

  /**
   * Cached MediaQueryList for the `prefers-reduced-motion` OS-level preference.
   * `MediaQueryList.matches` auto-updates on preference change, so one allocation
   * per load suffices; re-creating per swap is wasteful.
   */
  const REDUCED_MOTION_MEDIA = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  /** Log component for this control's diagnostics. */
  const LOG_COMPONENT = "ui5.misc.util.gridvis.cellgrid.CellGrid";

  /**
   * Max Manhattan distance a rotation operation may shift the rotating item
   * under `placementMode = "NearestFit"`. Rotation changes orientation and
   * position at once, so an unbounded jump is surprising; this cap keeps the
   * movement tight. Swap has no cap because the user explicitly chose the target.
   *
   * Scales with the rotated item's footprint, not the grid. A 1x1 item kicked
   * across a 20x20 grid feels teleport-like regardless of grid size; a 1x10
   * item genuinely needs more leeway to find a valid slot after rotation. The
   * formula `max(2, ceil(max(rotatedColSpan, rotatedRowSpan) / 2))` mirrors the
   * implicit rule in Tetris SRS wall kicks: the allowed shift is roughly half
   * the piece's own bounding box, never less than 2.
   */
  function rotationNearestFitCap(columnSpan, rowSpan) {
    return Math.max(2, Math.ceil(Math.max(columnSpan, rowSpan) / 2));
  }

  /**
   * Coordinate frame for layout / collision / DnD. The root frame is the
   * `CellGrid`'s own grid (governed by its `columns` / `rows` and
   * `rotation`); inner frames are container items' inner grids (governed
   * by `innerColumns` / `innerRows`, no rotation). Engine-level operations
   * (collision, swap, dropFilter) take a Frame to scope their work to a
   * single coordinate space.
   */
  /**
   * A CSS Grid-based control for visualizing items positioned on a grid.
   * Supports arbitrary dimensions, cell spanning, rotation (0/90/180/270),
   * drag-and-drop with position swapping, and click-to-cell mapping.
   *
   * Prominently used in EWM scenarios for visualizing handling units on storage
   * trays and shelves.
   *
   * ## Drag stability contract
   *
   * Grid configuration must be stable during an active drag. Changing
   * `columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, or `rotation`
   * between `dragStart` and `dragEnd` is undefined behavior: cached track
   * sizes in the drag session no longer match the new layout. The setters
   * for these properties cancel an active keyboard drag and discard any
   * pending FLIP capture before applying the change.
   *
   * ## Visual span clamping
   *
   * When `columnSpan` or `rowSpan` would render past the explicit grid
   * tracks, the renderer clamps the visual span to the largest fitting size
   * and logs a warning via `sap.base.Log`. Item data is preserved; only the
   * rendered span is reduced. See
   * [Data validation policy](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-validation-policy) for the
   * library-wide stance and how to investigate drift.
   *
   * ## Drag-drop binding hazards
   *
   * `dragDropAutoUpdate` defaults to `true`: a successful drop calls
   * `setColumn` / `setRow` (and the span counterparts on resize) imperatively.
   * With a TwoWay OData binding that triggers a PATCH before any server
   * confirmation. See
   * [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards) for the
   * server-confirmed pattern.
   *
   * @namespace ui5.misc.util.gridvis.cellgrid
   * @since 0.1.0
   *
   * @example
   * // XML view usage
   * // <grid:CellGrid columns="5" rows="3" cellHeight="4rem" rotation="0">
   * //   <grid:CellGridItem key="HU1" column="1" row="1" columnSpan="2" rowSpan="1"
   * //     title="HU-001" state="occupied" />
   * // </grid:CellGrid>
   */
  const CellGrid = Control.extend("ui5.misc.util.gridvis.cellgrid.CellGrid", {
    renderer: CellGridRenderer,
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * Domain key of the root frame, which is this grid's own
         * identity in the consumer's model. Reported as
         * `targetParentKey` / `sourceParentKey` for root-frame drops,
         * so a commit can name its destination without the key being
         * plumbed out of band. An item whose `parentKey` names
         * this value resolves to the root frame.
         */
        key: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Width of the CellGrid container itself. Empty by default: the container
         * auto-sizes to its grid content when `cellWidth` is a fixed unit
         * (`fit-content`) or stretches to its parent when `cellWidth` is
         * flexible (`1fr`, `%`). Set this to give the container an explicit
         * size (any CSS size); tracks then distribute within it according to
         * `cellWidth`.
         */
        width: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: ""
        },
        /**
         * Height of the CellGrid container itself. Empty by default: the container
         * auto-sizes to its grid content when `cellHeight` is a fixed unit
         * (`fit-content`) or stretches to its parent when `cellHeight` is
         * flexible (`1fr`, `%`). Set this to give the container an explicit
         * size (any CSS size); tracks then distribute within it according to
         * `cellHeight`.
         */
        height: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: ""
        },
        /** Number of columns in the grid */
        columns: {
          type: "int",
          group: "Dimension",
          defaultValue: 1
        },
        /**
         * Corner shape of the CellGrid shell and each cell.
         * `Rounded` (default) uses the theme's element border-radius so the
         * control tracks the active theme automatically. `Sharp` forces zero
         * border-radius for a hard-edged, industrial look.
         */
        cornerShape: {
          type: "ui5.misc.util.gridvis.CornerShape",
          group: "Appearance",
          defaultValue: "Rounded"
        },
        /**
         * Alignment of the header text when the property-based header path is active
         * (i.e. when `title` is set and the `header` aggregation is empty).
         * Maps to the `text-align` value applied inline on the header element via
         * the `--ui5MiscUtilCellGrid-headerAlign` CSS custom property.
         * Has no effect when the `header` aggregation is filled; consumer controls
         * manage their own alignment in that case.
         */
        headerTextAlign: {
          type: "sap.ui.core.TextAlign",
          group: "Appearance",
          defaultValue: "Begin"
        },
        /** Number of rows in the grid */
        rows: {
          type: "int",
          group: "Dimension",
          defaultValue: 1
        },
        /** Optional secondary label rendered below the title. */
        subtitle: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /** Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios. */
        title: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
         * `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
         * value in `minmax(0, …)` so when the container is smaller than the
         * intrinsic grid size, tracks shrink proportionally instead of
         * overflowing. This keeps the visual inside the CellGrid's own bounds.
         * If you need strict fixed widths that overflow a narrow container,
         * override the grid-template on the CellGrid root with higher-specificity
         * CSS (`.myClass.ui5MiscUtilCellGrid { grid-template-columns: ... }`) or
         * pass an already-`minmax()`-wrapped value; the renderer skips its
         * wrap when `minmax` or `fit-content` is already present.
         */
        cellWidth: {
          type: "sap.ui.layout.cssgrid.CSSGridTrack",
          group: "Dimension",
          defaultValue: "1fr"
        },
        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
         * `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
         * `cellWidth`.
         */
        cellHeight: {
          type: "sap.ui.layout.cssgrid.CSSGridTrack",
          group: "Dimension",
          defaultValue: "5rem"
        },
        /** Gap between grid cells (CSS size) */
        gap: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: "0.25rem"
        },
        /** Accent variant for the container surface. */
        accent: {
          type: "ui5.misc.util.gridvis.Accent",
          group: "Appearance",
          defaultValue: "Grey"
        },
        /** Rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270) */
        rotation: {
          type: "ui5.misc.util.gridvis.cellgrid.Rotation",
          group: "Appearance",
          defaultValue: 0
        },
        /**
         * Whether drag-and-drop is enabled. Flipping this to `false`
         * mid-drag aborts a running mouse drag without firing `dragEnd`;
         * keyboard drags are cancelled and do fire it.
         */
        dragDropEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /** Whether dropping on occupied cells triggers a position swap */
        dropSwapEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /** How many items may be displaced by a single swap-drop. `Single` (default) allows swap only when exactly one item is hit; `Multi` permits any collision count. Only effective with `dropSwapEnabled: true`. See `docs/controls/cellgrid.md` for the `Strict` vs `NearestFit` semantics. */
        swapMode: {
          type: "ui5.misc.util.gridvis.cellgrid.SwapMode",
          group: "Behavior",
          defaultValue: "Single"
        },
        /**
         * How the grid resolves spatial conflicts during swap and rotation:
         * - `Strict`: operations only succeed if the item fits at its exact target position.
         * - `NearestFit` (default): if the target is blocked, searches for the nearest
         *   valid position by Manhattan distance. Swap moves the displaced item there;
         *   rotation repositions the rotating item itself (other items stay put),
         *   capped to a small radius to prevent surprising jumps. An item with
         *   `movable=false` is never repositioned; its rotation is blocked instead.
         */
        placementMode: {
          type: "ui5.misc.util.gridvis.cellgrid.PlacementMode",
          group: "Behavior",
          defaultValue: "NearestFit"
        },
        /**
         * Whether to show a preview indicator at the position where the
         * displaced item will land during a swap. Only effective when
         * {@link #getDropSwapEnabled dropSwapEnabled} is also `true`.
         *
         * The indicator text is resolved from the displaced
         * {@link ui5.misc.util.gridvis.cellgrid.CellGridItem CellGridItem}'s
         * properties using the fallback chain:
         * `indicatorLabel` > `key` > `title` > empty string.
         *
         * @see ui5.misc.util.gridvis.cellgrid.CellGridItem#getIndicatorLabel
         */
        showSwapDestination: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /** Whether to show a debug grid overlay visualizing all cell positions */
        showDebugGrid: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Whether the control writes item state automatically after a successful
         * gesture commit. When `true` (default), drop commits update `column` /
         * `row` and resize commits update `columnSpan` / `rowSpan` on the item.
         * When `false`, the control fires `drop` / `resize` and leaves the
         * write to the consumer (e.g. for server-confirmed flows).
         *
         * Two-way bindings receive the position write synchronously on drop.
         * Server-confirmed flows should set this to `false` and commit from the
         * `drop` event (or use `dropRequested.preventDefault()` to veto). See
         * [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards).
         */
        dragDropAutoUpdate: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Predicate that restricts which grid positions accept a drop.
         * Called during drag indicator movement and before drop execution.
         *
         * Signature (`CellGridDropFilter`):
         * `(draggedItem, column, row, occupyingItems, displacedPlacements, targetParent) => boolean`.
         * Returns true to allow or false to block. When blocked, the
         * indicator shows "Blocked". For mouse drops the dropRequested
         * event still fires with `action: "Blocked"`; a blocked keyboard
         * drop only announces and keeps the drag active.
         *
         * `occupyingItems` lists the items already inside the drop
         * footprint; empty for a plain move, populated when a swap is on
         * the table. `displacedPlacements` mirrors the `dropRequested`
         * event payload: planned destinations for each displaced item
         * when the resolved action is a swap, empty otherwise.
         *
         * `column` and `row` are relative to the *destination frame*,
         * which with nesting enabled is not always the root grid: a
         * drop into a container's inner grid reports that container's
         * inner coordinates. `targetParent` identifies that destination
         * frame: `null` for the root grid, or the container
         * `CellGridItem` for an inner grid.
         */
        dropFilter: {
          type: "function",
          group: "Behavior",
          defaultValue: null
        },
        /**
         * Master switch for user-driven resize. When `false`, the corner grip is
         * not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
         * and the per-item {@link ui5.misc.util.gridvis.cellgrid.CellGridItem#getResizable resizable}
         * flag has no effect. Symmetric with {@link #getDragDropEnabled dragDropEnabled}.
         *
         * Effective resize requires this flag and the per-item `resizable` flag.
         */
        resizeEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        }
      },
      dnd: {
        draggable: false,
        droppable: true
      },
      associations: {
        /** External controls whose text labels the grid's `role=region` shell landmark. */
        ariaLabelledBy: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "ariaLabelledBy"
        }
      },
      aggregations: {
        /**
         * Custom header content. When non-empty, overrides the default
         * header rendering driven by `title` / `subtitle` /
         * `headerTextAlign`. Drop a `Title` element with your own
         * `textAlign` here for one-off styling, or any combination of
         * controls for richer header content (status badges, icons, etc.).
         *
         * For toolbars or buttons in the header chrome, prefer wrapping
         * the CellGrid in a `sap.m.Panel` and using its
         * `headerToolbar` aggregation rather than filling this slot with
         * a Toolbar.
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
          type: "ui5.misc.util.gridvis.cellgrid.CellGridItem",
          multiple: true,
          singularName: "item",
          dnd: {
            draggable: true,
            droppable: false,
            layout: "Horizontal"
          }
        }
      },
      defaultAggregation: "items",
      events: {
        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
         * on an item (including spanning or rotated items), `column` and
         * `row` report the item's logical anchor (`item.getColumn()` /
         * `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
         * empty-cell hits, `item` is omitted (the parameter is `undefined`)
         * and `column` / `row` are the pixel-mapped logical coordinates of
         * the clicked cell.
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
            /** The CellGridItem at this position, or `undefined` for empty-cell hits. */
            item: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /** The native browser event */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
         * pickup via Space). Call `preventDefault()` to block the drag from
         * starting at all. Useful for per-item or per-condition gating
         * (e.g. read-only items, locked model state) where letting the user
         * begin a drag and then rejecting at drop time would feel late.
         *
         * Not fired for items whose `movable` property is `false`. Prefer that
         * bindable property for per-item gating over filtering in this handler;
         * its drop-side counterpart `displaceable` covers swap-target and
         * multi-item displacement cases that event-level filtering cannot express.
         */
        dragStart: {
          allowPreventDefault: true,
          parameters: {
            /** The item being picked up */
            draggedItem: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /** Source 1-based column at the start of the drag */
            sourceColumn: {
              type: "int"
            },
            /** Source 1-based row at the start of the drag */
            sourceRow: {
              type: "int"
            },
            /**
             * The native event that originated this action. `DragEvent`
             * for mouse drag-start, `KeyboardEvent` for keyboard pickup
             * (Space). Consumers narrowing on type should use
             * `instanceof`.
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired when a drag operation ends, whether it completed in a drop
         * or was cancelled. Symmetric counterpart to `dragStart`. Useful
         * for cleaning up visual state (highlights, dimmed zones) the
         * consumer set up on `dragStart`.
         */
        dragEnd: {
          parameters: {
            /** The item that was being dragged */
            draggedItem: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /**
             * The native event that ended the drag. `DragEvent` for mouse,
             * `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
             * `undefined` for implicit-cancel paths.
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
            /** The item being dragged */
            draggedItem: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /**
             * The destination frame's container item, or `undefined`
             * for the root grid's frame. UI5 metadata cannot express
             * the absent case, so it is reported as `undefined` rather
             * than `null`. `targetColumn` / `targetRow` are interpreted
             * in this frame's coordinate space.
             */
            targetParent: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /**
             * Domain key of the destination frame: the container
             * item's `key` for an inner frame, the grid's own
             * `key` for the root frame. Unlike `targetParent` this
             * survives a model refresh that recreated the item
             * instances, so it is what an asynchronous commit
             * should carry.
             */
            targetParentKey: {
              type: "string"
            },
            /** Target 1-based column in the destination frame. */
            targetColumn: {
              type: "int"
            },
            /** Target 1-based row in the destination frame. */
            targetRow: {
              type: "int"
            },
            /** Items occupying the target area within the destination frame. */
            occupyingItems: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem[]"
            },
            /**
             * The action the drop resolved to.
             *
             * - `"Move"`: within-frame move, no occupancy collision.
             * - `"Swap"`: within-frame swap with an occupant.
             * - `"Nest"`: cross-frame drop into a different container's inner grid.
             * - `"Unnest"`: cross-frame drop back into the root frame.
             * - `"Blocked"`: no commit (atomic target, cycle, dropFilter veto, or unresolved swap).
             */
            action: {
              type: "ui5.misc.util.gridvis.DropAction"
            },
            /**
             * Planned destinations for each displaced item when `action`
             * is `"Swap"`, or a `"Nest"` / `"Unnest"` onto a taken cell
             * that resolved as an exchange. Order matches
             * `occupyingItems`. Empty otherwise.
             */
            displacedPlacements: {
              type: "ui5.misc.util.gridvis.cellgrid.DisplacementPlacement[]"
            },
            /**
             * The native event that originated this action. `DragEvent`
             * for mouse drop, `KeyboardEvent` for keyboard drop (Space).
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired after a drop action has been processed (or denied). The
         * `result` payload reports `success: true` for committed move,
         * swap, nest, and unnest actions; `success: false` for blocked
         * actions and consumer denials. The drop's intended action mirrors
         * the preceding `dropRequested` payload: `"Move"`, `"Swap"`,
         * `"Nest"`, `"Unnest"`, or `"Blocked"`.
         */
        drop: {
          parameters: {
            /** The item that was dragged */
            draggedItem: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /**
             * The frame the dragged item came from, or `undefined` if
             * it was at root level before the drop. UI5 metadata cannot
             * express the absent case, so it is reported as `undefined`
             * rather than `null`.
             */
            sourceParent: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /**
             * Domain key of the frame the item came from, under the
             * same contract as `targetParentKey`.
             */
            sourceParentKey: {
              type: "string"
            },
            /** Original 1-based column in `sourceParent`'s frame (or root). */
            sourceColumn: {
              type: "int"
            },
            /** Original 1-based row in `sourceParent`'s frame (or root). */
            sourceRow: {
              type: "int"
            },
            /**
             * The destination frame's container item, or `undefined`
             * for the root grid's frame.
             */
            targetParent: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /**
             * Domain key of the destination frame: the container
             * item's `key` for an inner frame, the grid's own
             * `key` for the root frame. Unlike `targetParent` this
             * survives a model refresh that recreated the item
             * instances, so it is what an asynchronous commit
             * should carry.
             */
            targetParentKey: {
              type: "string"
            },
            /** Target 1-based column in the destination frame. */
            targetColumn: {
              type: "int"
            },
            /** Target 1-based row in the destination frame. */
            targetRow: {
              type: "int"
            },
            /** Items that occupied the target area within the destination frame. */
            occupyingItems: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem[]"
            },
            /**
             * Destinations applied to each displaced item when the drop
             * produced a swap or a cross-frame exchange. Order matches
             * `occupyingItems`. Empty otherwise.
             */
            displacedPlacements: {
              type: "ui5.misc.util.gridvis.cellgrid.DisplacementPlacement[]"
            },
            /**
             * The outcome of the resolution. Mirrors the value passed
             * in `dropRequested`.
             */
            action: {
              type: "ui5.misc.util.gridvis.DropAction"
            },
            /** The outcome of the drop */
            result: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridDragResult"
            },
            /**
             * The native event that originated this action. `DragEvent`
             * for mouse drop, `KeyboardEvent` for keyboard drop (Space).
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        rotateRequested: {
          allowPreventDefault: true,
          parameters: {
            /** The item being rotated */
            item: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /** Rotation before the change */
            oldRotation: {
              type: "ui5.misc.util.gridvis.cellgrid.Rotation"
            },
            /** Requested new rotation */
            newRotation: {
              type: "ui5.misc.util.gridvis.cellgrid.Rotation"
            },
            /**
             * Target 1-based column after rotation. Equals the item's current
             * column unless `placementMode` is `NearestFit` and the rotated
             * footprint required a repositioning.
             */
            newColumn: {
              type: "int"
            },
            /**
             * Target 1-based row after rotation. Equals the item's current
             * row unless `placementMode` is `NearestFit` and the rotated
             * footprint required a repositioning.
             */
            newRow: {
              type: "int"
            },
            /**
             * The native event that originated this rotation: the `KeyboardEvent`
             * of the R key.
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired before a resize is committed. Call `preventDefault()` to deny.
         *
         * Only fires for valid commits: blocked footprints (collisions with
         * existing items or the grid edge) abort at the indicator
         * stage and never reach this event.
         *
         * `preventDefault()` must be called synchronously inside the handler.
         * UI5 evaluates the prevent-default flag the moment the handler returns;
         * calling `preventDefault()` after `await` (or from a `setTimeout`)
         * commits the resize regardless. Resolve any async permission check
         * before the gesture commits, or gate via `resizable`.
         */
        resizeRequested: {
          allowPreventDefault: true,
          parameters: {
            /** The item being resized */
            item: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /** Old column span before commit */
            oldColumnSpan: {
              type: "int"
            },
            /** Old row span before commit */
            oldRowSpan: {
              type: "int"
            },
            /** Proposed new column span */
            newColumnSpan: {
              type: "int"
            },
            /** Proposed new row span */
            newRowSpan: {
              type: "int"
            },
            /**
             * The native event that originated this commit. Pointer event
             * for mouse commits, `KeyboardEvent` for keyboard commits.
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired after a resize has been processed (either auto-applied by the
         * control, or left to the consumer when {@link #getDragDropAutoUpdate}
         * is `false`). Does not fire when `resizeRequested` was prevented or
         * the gesture was blocked.
         */
        resize: {
          parameters: {
            /** The resized item */
            item: {
              type: "ui5.misc.util.gridvis.cellgrid.CellGridItem"
            },
            /** Column span before the resize */
            oldColumnSpan: {
              type: "int"
            },
            /** Row span before the resize */
            oldRowSpan: {
              type: "int"
            },
            /** New column span (already applied on the item when {@link #getDragDropAutoUpdate} is `true`) */
            newColumnSpan: {
              type: "int"
            },
            /** New row span (already applied on the item when {@link #getDragDropAutoUpdate} is `true`) */
            newRowSpan: {
              type: "int"
            },
            /**
             * The native event that originated this commit. Pointer event
             * for mouse commits, `KeyboardEvent` for keyboard commits.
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
      /**
       * Resolved nesting relations for this grid's items. Dropped on
       * invalidation and rebuilt on the next read.
       */
      this._nestIndex = null;
    },
    init: function _init() {
      Control.prototype.init.call(this);
      this._swapDestinationIndicators = undefined;
      this._dndConfigured = false;
      this._focusedItem = null;
      this._domListenerController = undefined;
      this._keyboardDragState = undefined;
      this._keyboardResizeState = undefined;
      this._pointerResizeState = undefined;
      this._pendingFlip = undefined;
    },
    /** The roving tab-stop cell, so `focus()` lands where Tab would. */getFocusDomRef: function _getFocusDomRef() {
      return this._getTabStopItem()?.getDomRef() ?? Control.prototype.getFocusDomRef.call(this);
    },
    /**
     * Bridge accessor used by the renderer only. Underscore-prefixed to
     * signal private-by-convention; the `CellGridRendererApi` structural type
     * lets the renderer call it without an unsafe cast.
     *
     * @internal
     */
    _getRendererApi: function _getRendererApi() {
      if (!this._rendererApi) {
        this._rendererApi = {
          _getFocusedItem: () => this._focusedItem,
          _getVisibleItems: () => this._getVisibleItems()
        };
      }
      return this._rendererApi;
    },
    /**
     * Resolves the inner `.ui5MiscUtilCellGrid__grid` element that holds
     * the CSS Grid, role=list, and the item cells. The control's own DOM ref
     * (`getDomRef()`) is the outer flex wrapper that also holds the optional
     * header block; pixel-to-cell math, computed-style track parsing, and the
     * indicator overlay all need the inner grid. Resolved via the renderer's
     * stable `-grid` id suffix so a nested `CellGrid` placed inside the
     * `header` aggregation cannot be picked up by mistake. Returns `null`
     * before first render.
     *
     * @internal
     */
    _getGridDomRef: function _getGridDomRef() {
      return this.getDomRef("grid");
    },
    /**
     * Constrains the framework `On`-position drop-zone indicator
     * (`.sapUiDnDIndicator`, painted by `sap.ui.core.dnd.DragAndDrop`) to the
     * bordered shell rather than the full root DOM ref. Without this hook the
     * indicator falls back to `getBoundingClientRect()` on the outer wrapper,
     * which includes the title/subtitle header band and would paint the
     * indicator over it. The shell is the actual drop surface; aligning the
     * framework indicator with it removes the visual artifact during drag.
     *
     * Falls back to the root rect if the shell node cannot be resolved. Only
     * called by `sap.ui.core.dnd.DragAndDrop` during a drag, when the DOM is
     * rendered.
     *
     * @returns Drop-area rectangle in viewport coordinates.
     * @internal
     */
    getDropAreaRect: function _getDropAreaRect() {
      const root = this.getDomRef();
      const shell = root?.querySelector(":scope > .ui5MiscUtilCellGrid__shell");
      return (shell ?? root).getBoundingClientRect();
    },
    /**
     * Moves focus to the root-frame item at `index`, for callers that
     * already hold a root-frame index (the drag and resize paths).
     * Frame-aware code calls `_focusItemRef` directly.
     */
    _focusItem: function _focusItem(index) {
      const items = this._getVisibleItems();
      if (index < 0 || index >= items.length) return;
      this._focusItemRef(items[index]);
    },
    /**
     * Frame-aware focus assignment. Moves DOM focus onto the item's cell
     * and records it as the focused item; the focusin listener moves the
     * tab stop.
     */
    _focusItemRef: function _focusItemRef(item) {
      const dom = item.getDomRef();
      if (dom) {
        dom.focus();
      }
      this._focusedItem = item;
    },
    /**
     * The item whose cell the event landed in, or `undefined` outside any
     * cell. Resolves through `closest`, which walks up from the target and
     * so lands on the innermost cell: a container's DOM contains its nested
     * children's, and matching with `contains` over the flat aggregation
     * would instead return whichever of the two was declared first.
     */
    _itemFromEventTarget: function _itemFromEventTarget(target) {
      const cellEl = target?.closest(".ui5MiscUtilCellGridCell");
      return cellEl ? this.getItems().find(it => it.getDomRef() === cellEl) : undefined;
    },
    _getNestParentItem: function _getNestParentItem(item) {
      return this._getNestIndex().parentOf.get(item) ?? null;
    },
    /**
     * Domain key of a frame: the container item's `key` for an inner
     * frame, this grid's own `key` for the root frame. What a commit
     * needs to name its destination, and unlike the item reference it
     * survives a model refresh that recreated the item instances.
     */
    _frameKey: function _frameKey(parent) {
      return parent ? parent.getKey() : this.getKey();
    },
    /**
     * A refresh re-runs the binding underneath an in-flight gesture, so a
     * keyboard drag or resize left running would go on to commit against
     * positions the model has since moved, and a FLIP capture would animate
     * from rectangles that no longer describe anything. End those first,
     * then let `ManagedObject` rebuild the aggregation.
     *
     * The focus reference is deliberately left alone. `updateAggregation`
     * reuses the existing item clones and only re-sets their binding
     * contexts, so the focused cell is normally still rendered afterwards;
     * dropping the reference here would hand the tab stop to the first root
     * item and make the next arrow key navigate from there.
     * `onAfterRendering` drops it if this particular item did go away,
     * which is the case that actually needs handling.
     *
     * Only bound aggregations reach this hook, which is exactly the case a
     * refresh can land in the middle of a gesture.
     */
    updateItems: function _updateItems(changeReason, eventInfo) {
      this._cancelDragSession();
      this.updateAggregation("items", changeReason, eventInfo);
    },
    /**
     * Invalidating is how this control learns that something feeding nesting
     * resolution changed: a `key` or `parentKey` write invalidates the
     * item and propagates here, and so does an `items` mutation. Dropping
     * the index here is therefore enough to keep it from being read stale,
     * with no per-property hooks to keep in sync.
     */
    invalidate: function _invalidate(origin) {
      this._nestIndex = null;
      Control.prototype.invalidate.call(this, origin);
    },
    /**
     * The resolved nesting index, rebuilt if an invalidation dropped it.
     * Read by items delegating `getChildItems` / `getAncestorItems`.
     *
     * @internal
     */
    _getNestIndex: function _getNestIndex() {
      this._nestIndex ??= this._buildNestIndex();
      return this._nestIndex;
    },
    /**
     * Resolves every item's `parentKey` against the grid's own key
     * index, then buckets the visible items into root-frame items and
     * per-container child lists. One pass per invalidation, so resolution
     * is a map lookup at every call site instead of a scan.
     */
    _buildNestIndex: function _buildNestIndex() {
      const items = this.getItems();
      const byKey = this._indexItemsByKey(items);
      const parentOf = new Map();
      for (const item of items) parentOf.set(item, this._resolveNestParent(item, byKey));
      const childrenOf = new Map();
      const roots = [];
      for (const item of items) {
        if (!item.getVisible()) continue;
        const parent = parentOf.get(item) ?? null;
        if (!parent) {
          roots.push(item);
          continue;
        }
        const siblings = childrenOf.get(parent);
        if (siblings) siblings.push(item);else childrenOf.set(parent, [item]);
      }
      return {
        parentOf,
        childrenOf,
        roots
      };
    },
    /**
     * Maps `key` to item for the items that declare one. A duplicate key
     * makes a data bug look like a layout bug, so it is logged and the
     * first item wins.
     */
    _indexItemsByKey: function _indexItemsByKey(items) {
      const byKey = new Map();
      for (const item of items) {
        const key = item.getKey();
        if (!key) continue;
        if (byKey.has(key)) {
          Log.warning(`CellGrid: duplicate item key '${key}'. The first item declaring it wins for parentKey resolution; the later one cannot be named as a parent.`, undefined, LOG_COMPONENT);
          continue;
        }
        byKey.set(key, item);
      }
      return byKey;
    },
    /**
     * The container an item resolves to, or `null` for the root frame.
     *
     * Empty, this grid's own key, and a key naming no sibling all mean
     * root. The last is the common case against a real service, where a
     * root-level row still carries its frame's id, so it is not a warning.
     * A key resolving to the item itself or below it is, because it is
     * always a data error, and it is logged rather than thrown: a bound
     * property receives values in whatever order the model applies them,
     * so a cycle that exists only between two binding updates must not
     * tear down the view.
     */
    _resolveNestParent: function _resolveNestParent(item, byKey) {
      const parentKey = item.getParentKey();
      if (!parentKey || parentKey === this.getKey()) return null;
      const parent = byKey.get(parentKey) ?? null;
      if (!parent) return null;
      if (parent === item) {
        Log.warning(`CellGrid: item '${item.getKey()}' names itself as parentKey. Placed in the root frame.`, undefined, LOG_COMPONENT);
        return null;
      }
      if (this._isNestDescendant(parent, item, byKey)) {
        Log.warning(`CellGrid: parentKey cycle between '${item.getKey()}' and '${parent.getKey()}'. '${item.getKey()}' is placed in the root frame.`, undefined, LOG_COMPONENT);
        return null;
      }
      if (!parent.isContainer()) {
        // An atomic item draws no inner grid, so adopting the child here
        // would drop it out of the root slice and render it nowhere.
        Log.warning(`CellGrid: item '${item.getKey()}' names atomic item '${parent.getKey()}' as parentKey. Placed in the root frame.`, undefined, LOG_COMPONENT);
        return null;
      }
      return parent;
    },
    /**
     * Whether `candidate` already sits below `item`, which would make
     * `item` its own ancestor. Walks the raw keys rather than the resolved
     * index, because the index is what this call decides. `seen` stops a
     * cycle further up the chain, whose own members are broken when they
     * are resolved in turn.
     */
    _isNestDescendant: function _isNestDescendant(candidate, item, byKey) {
      const seen = new Set();
      let current = candidate;
      while (current && !seen.has(current)) {
        if (current === item) return true;
        seen.add(current);
        current = byKey.get(current.getParentKey()) ?? null;
      }
      return false;
    },
    /**
     * Item of this grid with the given UI5 id, or `null`. Resolves through
     * the framework's element registry rather than scanning the aggregation,
     * then rejects anything that is not an item of *this* grid so a
     * foreign id can never enter a layout decision.
     */
    _getItemById: function _getItemById(id) {
      const element = UI5Element.getElementById(id);
      return element instanceof CellGridItem && element.getParent() === this ? element : null;
    },
    /**
     * Visible items eligible for the root-level grid. Items adopted as
     * nested children are filtered out; they render inside their
     * container's inner frame. Engine call sites that decide collision,
     * swap, and indicator placement against the root grid use this helper.
     */
    _getVisibleItems: function _getVisibleItems2() {
      return this._getNestIndex().roots;
    },
    /** Frame descriptor for the frame that contains `item`. */_getFrameOf: function _getFrameOf(item) {
      return this._getFrame(this._getNestParentItem(item));
    },
    _getResourceBundle: function _getResourceBundle() {
      return Lib.getResourceBundleFor("ui5.misc.util");
    },
    /**
     * Get effective spans for a given rotation value (used for tentative rotation during DnD).
     */
    _getSpansForRotation: function _getSpansForRotation(item, rotation) {
      if (rotation === 90 || rotation === 270) {
        return {
          columnSpan: item.getRowSpan(),
          rowSpan: item.getColumnSpan()
        };
      }
      return {
        columnSpan: item.getColumnSpan(),
        rowSpan: item.getRowSpan()
      };
    },
    _announce: function _announce(key, ...args) {
      const rb = this._getResourceBundle();
      if (!rb) return;
      const text = rb.getText(key, args.map(String)) ?? "";
      InvisibleMessage.getInstance().announce(text, InvisibleMessageMode.Polite);
    },
    /**
     * Sets the number of columns in the grid.
     *
     * Cancels any active keyboard drag or keyboard resize and discards any
     * pending FLIP capture before applying the change, because the indicator,
     * position data, and captured rectangles all become invalid when grid
     * dimensions change.
     *
     * @param value - New column count (default 1)
     * @returns Reference to `this` for method chaining
     */
    setColumns: function _setColumns(value) {
      const clamped = this._clampDimension("columns", value);
      if (clamped !== this.getColumns()) {
        this._cancelDragSession();
      }
      this.setProperty("columns", clamped);
      return this;
    },
    /**
     * Sets the number of rows in the grid.
     *
     * Cancels any active keyboard drag or keyboard resize and discards any
     * pending FLIP capture before applying the change, because the indicator,
     * position data, and captured rectangles all become invalid when grid
     * dimensions change.
     *
     * @param value - New row count (default 1)
     * @returns Reference to `this` for method chaining
     */
    setRows: function _setRows(value) {
      const clamped = this._clampDimension("rows", value);
      if (clamped !== this.getRows()) {
        this._cancelDragSession();
      }
      this.setProperty("rows", clamped);
      return this;
    },
    _clampDimension: function _clampDimension(name, value) {
      if (value == null) return value;
      if (value < 1) {
        Log.warning(`CellGrid: '${name}' value ${value} is below 1. Clamping to 1.`, undefined, "ui5.misc.util.gridvis.cellgrid.CellGrid");
        return 1;
      }
      return value;
    },
    /**
     * Sets the grid rotation.
     *
     * Cancels any active keyboard drag or keyboard resize and discards any
     * pending FLIP capture before applying the change, because the indicator,
     * position data, and captured rectangles all become invalid when the
     * coordinate system rotates.
     *
     * @param value - New rotation (default 0)
     * @returns Reference to `this` for method chaining
     */
    setRotation: function _setRotation(value) {
      if (value !== this.getRotation()) {
        this._cancelDragSession();
      }
      this.setProperty("rotation", value);
      return this;
    },
    /**
     * Sets the grid cell width.
     *
     * Cancels any active keyboard drag or keyboard resize and discards any
     * pending FLIP capture before applying the change, because the cached
     * track sizes in the drag session would no longer match the new layout.
     *
     * @param value - New cell width (any CSS grid track size)
     * @returns Reference to `this` for method chaining
     */
    setCellWidth: function _setCellWidth(value) {
      if (value !== this.getCellWidth()) {
        this._cancelDragSession();
      }
      this.setProperty("cellWidth", value);
      return this;
    },
    /**
     * Sets the grid cell height.
     *
     * Cancels any active keyboard drag or keyboard resize and discards any
     * pending FLIP capture before applying the change, because the cached
     * track sizes in the drag session would no longer match the new layout.
     *
     * @param value - New cell height (any CSS grid track size)
     * @returns Reference to `this` for method chaining
     */
    setCellHeight: function _setCellHeight(value) {
      if (value !== this.getCellHeight()) {
        this._cancelDragSession();
      }
      this.setProperty("cellHeight", value);
      return this;
    },
    /**
     * Sets the grid gap.
     *
     * Cancels any active keyboard drag or keyboard resize and discards any
     * pending FLIP capture before applying the change, because the cached
     * track sizes in the drag session would no longer match the new layout.
     *
     * @param value - New gap (any CSS size)
     * @returns Reference to `this` for method chaining
     */
    setGap: function _setGap(value) {
      if (value !== this.getGap()) {
        this._cancelDragSession();
      }
      this.setProperty("gap", value);
      return this;
    },
    /**
     * Check whether a rectangle of the given span fits at the given position on
     * this grid, and if not, which existing items would collide.
     *
     * Read-only. The method never mutates the control or its items.
     *
     * Coordinates are 1-based logical grid coordinates (the same space
     * `CellGridItem.getColumn()` / `getRow()` report). Rotation is a rendering
     * transform and does not change which logical cells items occupy, so this
     * method returns identical results regardless of the current `rotation`.
     *
     * Typical use is consumer-driven validation before committing a position or
     * span change (e.g. a resize toolbar that asks "would this grow fit?" before
     * calling `setColumnSpan`).
     *
     * @param column - 1-based target column
     * @param row - 1-based target row
     * @param columnSpan - Number of columns the rectangle spans
     * @param rowSpan - Number of rows the rectangle spans
     * @param excludeId - Optional id of an item to ignore during the scan (pass
     *                    the id of the item being moved or resized so it does
     *                    not collide with itself)
     * @returns `{ fits: true, collidingItems: [] }` when the rectangle fits;
     *          `{ fits: false, collidingItems: [...] }` when it overlaps existing
     *          items; `{ fits: false, collidingItems: [] }` when the rectangle
     *          is out of grid bounds.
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
    /**
     * Whether the visual axes are flipped relative to the logical ones:
     * the renderer composes item rotation (`getEffectiveSpans`) with
     * control rotation (`rotateCoordinates`) and each contributes one
     * axis swap, so they cancel when both or neither apply. Every path
     * that turns a gesture the user made in visual space into a logical
     * span reads it from here.
     */
    _axesSwapped: function _axesSwapped(item) {
      const itemR = item.getRotation();
      const frameR = this._getFrameOf(item).rotation;
      return (itemR === 90 || itemR === 270) !== (frameR === 90 || frameR === 270);
    },
    /**
     * Translates an arbitrary pair of _logical_ spans into _visual_ spans
     * for the given item, applying only the item's own rotation (90/270
     * swap axes; 0/180 leave them alone). Generalisation of
     * {@link CellGridItem#getEffectiveSpans} to spans the item does
     * not yet hold (e.g. a proposed resize before commit).
     *
     * `_updateDropIndicator` and `checkPlacement` both expect post-item-
     * rotation spans; both pointer and keyboard resize paths route through
     * this helper so the rotation translation lives in one place.
     *
     * @internal
     */
    _visualSpansFor: function _visualSpansFor(item, colSpan, rowSpan) {
      const r = item.getRotation();
      if (r === 90 || r === 270) {
        return {
          columnSpan: rowSpan,
          rowSpan: colSpan
        };
      }
      return {
        columnSpan: colSpan,
        rowSpan
      };
    },
    /**
     * Validates a proposed resize for `item`. Uses {@link checkPlacement}
     * with the item itself excluded from the scan. Rejects spans below the
     * 1x1 floor; otherwise delegates entirely to the existing engine.
     *
     * Caller passes _logical_ spans (the values that will be written to
     * `setColumnSpan` / `setRowSpan`); the helper handles the rotation
     * translation internally.
     *
     * @internal
     */
    _validateResize: function _validateResize(item, newColSpan, newRowSpan) {
      if (newColSpan < 1 || newRowSpan < 1) {
        return {
          fits: false,
          collidingItems: []
        };
      }
      const visual = this._visualSpansFor(item, newColSpan, newRowSpan);
      // Scoped to the item's own frame, not the root grid: a nested cell
      // grows into its container's inner tracks and stops there.
      const frame = this._getFrameOf(item);
      const {
        fits,
        occupyingItems
      } = checkCollision(item.getColumn(), item.getRow(), visual.columnSpan, visual.rowSpan, frame.columns, frame.rows, frame.items, item.getId());
      return {
        fits,
        collidingItems: occupyingItems
      };
    },
    /**
     * Fires `resizeRequested`. If allowed, optionally writes the new spans
     * (gated on {@link #getDragDropAutoUpdate}), fires `resize`, and
     * announces the commit.
     *
     * Caller is responsible for validating the proposed spans against the
     * grid; this method assumes the footprint already fits.
     *
     * @internal
     */
    _commitResize: function _commitResize(item, newColSpan, newRowSpan, browserEvent) {
      const oldColumnSpan = item.getColumnSpan();
      const oldRowSpan = item.getRowSpan();
      if (oldColumnSpan === newColSpan && oldRowSpan === newRowSpan) {
        return;
      }
      const allowed = this.fireResizeRequested({
        item,
        oldColumnSpan,
        oldRowSpan,
        newColumnSpan: newColSpan,
        newRowSpan: newRowSpan,
        browserEvent
      });
      if (!allowed) return;
      if (this.getDragDropAutoUpdate()) {
        item.setColumnSpan(newColSpan);
        item.setRowSpan(newRowSpan);
      }
      this.fireResize({
        item,
        oldColumnSpan,
        oldRowSpan,
        newColumnSpan: newColSpan,
        newRowSpan: newRowSpan,
        browserEvent
      });
      this._announce("CELLGRID_A11Y_RESIZE_COMMITTED", item.getTitle() || item.getKey(), newColSpan, newRowSpan);
    },
    /**
     * Computes the per-column / per-row pixel pitch (track size + inter-track
     * gap) for a pointer resize drag. Returns `null` when the cell rect or
     * visual spans are non-positive or non-finite so the drag never divides by
     * zero or produces `NaN` spans.
     */
    _computeResizeCellPitch: function _computeResizeCellPitch(item, cellRect, visualColSpan, visualRowSpan) {
      const frameGridEl = this._getNestParentItem(item)?.getDomRef("inner") ?? this._getGridDomRef();
      const tracks = frameGridEl ? this._readGridTracks(frameGridEl) : null;
      const width = CellGrid._axisPitch(cellRect.width, visualColSpan, tracks?.columnGap ?? 0);
      const height = CellGrid._axisPitch(cellRect.height, visualRowSpan, tracks?.rowGap ?? 0);
      return width !== null && height !== null ? {
        width,
        height
      } : null;
    },
    /**
     * Pointer-down on a resize grip. Captures drag state and registers
     * per-drag pointermove / pointerup / pointercancel listeners. Stops the
     * cell-press path via `preventDefault` + `stopPropagation` so the grip
     * doesn't double as a tap target.
     */
    _onResizePointerDown: function _onResizePointerDown(event, grip) {
      // Only the primary button starts a gesture; right-click and middle-
      // click would otherwise capture an unwanted resize and steal the
      // browser's context menu / autoscroll.
      if (event.button !== 0) return;
      if (!this.getResizeEnabled()) return;
      const cell = grip.closest(".ui5MiscUtilCellGridCell");
      if (!cell) return;
      const item = this._getItemById(cell.id);
      if (!item || !item.getResizable()) return;
      event.preventDefault();
      event.stopPropagation();
      if (this._pointerResizeState) this._cancelPointerResize();
      const cellRect = cell.getBoundingClientRect();
      // Visual spans, so `cellSize` is the per-cell pitch (track + gap) the user sees under any rotation.
      const axesSwapped = this._axesSwapped(item);
      const visualColSpan = axesSwapped ? item.getRowSpan() : item.getColumnSpan();
      const visualRowSpan = axesSwapped ? item.getColumnSpan() : item.getRowSpan();
      const cellSize = this._computeResizeCellPitch(item, cellRect, visualColSpan, visualRowSpan);
      if (!cellSize) return;
      const abort = new AbortController();
      const signal = AbortSignal.any([abort.signal, this._domListenerController.signal]);
      const move = e => this._onResizePointerMove(e, item);
      const up = e => this._onResizePointerUp(e, item);
      const cancel = e => {
        if (this._pointerResizeState?.pointerId === e.pointerId) this._cancelPointerResize();
      };
      grip.addEventListener("pointermove", move, {
        signal
      });
      grip.addEventListener("pointerup", up, {
        signal
      });
      grip.addEventListener("pointercancel", cancel, {
        signal
      });
      this._pointerResizeState = {
        item,
        startCol: item.getColumn(),
        startRow: item.getRow(),
        startColSpan: item.getColumnSpan(),
        startRowSpan: item.getRowSpan(),
        anchorRect: cellRect,
        cellSize,
        axesSwapped,
        proposal: undefined,
        grip,
        pointerId: event.pointerId,
        abort
      };
      try {
        grip.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic or detached pointer events may not be capturable.
      }
    },
    /**
     * Pointer-move during a resize drag. Translates pointer delta into span
     * deltas, applies the optional Shift axis-lock, validates against the
     * grid, and previews the proposed footprint via the drop indicator.
     */
    _onResizePointerMove: function _onResizePointerMove(event, item) {
      const state = this._pointerResizeState;
      if (!state || state.item !== item || state.pointerId !== event.pointerId) return;
      const {
        axesSwapped
      } = state;
      // Measure from the edges that actually travel. Control rotation moves
      // the fixed corner off the top-left and RTL mirrors the horizontal
      // axis; `resizeGrowthSigns` composes both, and the grip is rendered on
      // the corner it names, so the pointer delta reads positive exactly
      // when the user drags the way the cell grows.
      const growth = resizeGrowthSigns(this._getFrameOf(item).rotation, Localization.getRTL());
      const dx = growth.x > 0 ? event.clientX - state.anchorRect.right : state.anchorRect.left - event.clientX;
      const dy = growth.y > 0 ? event.clientY - state.anchorRect.bottom : state.anchorRect.top - event.clientY;
      const visualColDelta = Math.round(dx / state.cellSize.width);
      const visualRowDelta = Math.round(dy / state.cellSize.height);

      // Translate visual deltas (what the user dragged) into logical span
      // deltas via the cached `axesSwapped` (item-rotation XOR
      // control-rotation, set at pointer-down).
      const colDelta = axesSwapped ? visualRowDelta : visualColDelta;
      const rowDelta = axesSwapped ? visualColDelta : visualRowDelta;
      let newColSpan = Math.max(1, state.startColSpan + colDelta);
      let newRowSpan = Math.max(1, state.startRowSpan + rowDelta);
      if (event.shiftKey) {
        const locked = CellGrid._lockResizeAxis({
          colSpan: newColSpan,
          rowSpan: newRowSpan
        }, {
          colSpan: state.startColSpan,
          rowSpan: state.startRowSpan
        }, axesSwapped, visualColDelta, visualRowDelta);
        newColSpan = locked.colSpan;
        newRowSpan = locked.rowSpan;
      }
      const result = this._validateResize(item, newColSpan, newRowSpan);
      // `_updateDropIndicator` expects post-item-rotation spans (it
      // applies control rotation itself). Route the preview through
      // `_visualSpansFor` so the indicator footprint matches what the
      // renderer paints after commit, regardless of either rotation.
      const previewLogicalCol = result.fits ? newColSpan : state.startColSpan;
      const previewLogicalRow = result.fits ? newRowSpan : state.startRowSpan;
      const previewVisual = this._visualSpansFor(item, previewLogicalCol, previewLogicalRow);
      this._showDropIndicatorIn(this._getNestParentItem(item), state.startCol, state.startRow, previewVisual.columnSpan, previewVisual.rowSpan, result.fits ? "Move" : "Blocked", [], "CELLGRID_DROP_RESIZE");
      CellGrid._updateResizeAxisClasses(item.getDomRef(), event.shiftKey, axesSwapped, newColSpan === state.startColSpan, newRowSpan === state.startRowSpan);
      state.proposal = result.fits ? {
        columnSpan: newColSpan,
        rowSpan: newRowSpan
      } : undefined;
    },
    /**
     * Pointer-up ends a resize drag. Clears state before
     * any commit logic runs (so a thrown error in the commit path still
     * leaves the control in a clean state), hides the drop indicator,
     * removes axis-lock classes, and routes the proposed footprint through
     * `_commitResize` when one was captured and differs from the start spans.
     */
    _onResizePointerUp: function _onResizePointerUp(event, item) {
      const state = this._pointerResizeState;
      if (!state || state.item !== item || state.pointerId !== event.pointerId) return;
      const proposal = state.proposal;
      state.abort.abort();
      this._clearPointerResizeIndicator(item);
      this._pointerResizeState = undefined;
      if (!proposal) return;
      if (proposal.columnSpan === state.startColSpan && proposal.rowSpan === state.startRowSpan) {
        return;
      }
      this._commitResize(item, proposal.columnSpan, proposal.rowSpan, event);
    },
    /**
     * Cancels a pointer resize drag mid-flight. Clears the indicator and
     * the axis-lock classes, releases pointer capture (so subsequent
     * pointer events route normally to the document instead of staying on
     * the captured grip until the user releases the physical button), and
     * drops the captured state. No commit, no announcement (the user
     * already saw the indicator disappear). Used by `onsapescape` so ESC
     * during a mouse drag aborts the gesture, matching the keyboard mode
     * contract.
     */
    _cancelPointerResize: function _cancelPointerResize() {
      const state = this._pointerResizeState;
      if (!state) return;
      state.abort.abort();
      this._clearPointerResizeIndicator(state.item);
      if (state.grip.hasPointerCapture(state.pointerId)) {
        state.grip.releasePointerCapture(state.pointerId);
      }
      this._pointerResizeState = undefined;
    },
    _clearPointerResizeIndicator: function _clearPointerResizeIndicator(item) {
      this._removeDropIndicator();
      const cellNode = item.getDomRef();
      cellNode?.classList.remove("ui5MiscUtilCellGridCell--resizeAxisX", "ui5MiscUtilCellGridCell--resizeAxisY");
    },
    /**
     * Suggest the nearest grid cell where a rectangle of the given span would
     * fit without colliding with any existing item or exceeding grid bounds.
     *
     * Read-only. The method never mutates the control or its items; it
     * returns a suggested position for the consumer to apply (or ignore).
     *
     * The search is anchored at `(column, row)` and expands outward to the
     * nearest free cell by Manhattan distance. If the anchor itself is free
     * the anchor comes back unchanged.
     *
     * Typical use is programmatic placement where the intended cell is
     * occupied and the consumer wants the library's opinion on where an
     * item should go instead. `placementMode` does NOT apply here: setter-
     * driven position changes (`setColumn` / `setRow`) always store their
     * argument verbatim, and this helper only suggests, never commits.
     *
     * @example
     * ```ts
     * const spot = grid.findNearestFreePosition(5, 4, item.getColumnSpan(), item.getRowSpan(), item.getId());
     * if (spot) {
     *   item.setColumn(spot.column);
     *   item.setRow(spot.row);
     * }
     * ```
     *
     * @param column - 1-based column anchoring the search
     * @param row - 1-based row anchoring the search
     * @param columnSpan - Number of columns the rectangle spans. For an item
     *                     with per-item rotation (`90` / `270`), pass
     *                     `item.getEffectiveSpans().columnSpan` so the search
     *                     matches the item's rendered footprint.
     * @param rowSpan - Number of rows the rectangle spans. Same rotation
     *                  caveat as `columnSpan`.
     * @param excludeId - Optional id of an item to ignore during the scan
     *                    (pass the id of an item already on the grid so its
     *                    own footprint does not block the search)
     * @returns The nearest free `{ column, row }` position, or `null` when
     *          no cell fits the rectangle. The most common triggers are a
     *          fully occupied grid and a span that exceeds the grid
     *          dimensions; callers must handle `null` as a blocked outcome.
     */
    findNearestFreePosition: function _findNearestFreePosition(column, row, columnSpan, rowSpan, excludeId) {
      return findNearestFreePosition({
        columnSpan,
        rowSpan,
        sourceCol: column,
        sourceRow: row,
        maxColumns: this.getColumns(),
        maxRows: this.getRows(),
        existingItems: this._getVisibleItems(),
        excludeIds: excludeId !== undefined ? [excludeId] : []
      });
    },
    onBeforeRendering: function _onBeforeRendering() {
      // A keyboard gesture whose enabling flags were switched off mid-gesture
      // cannot commit any more; end it instead of leaving it to a later Space.
      const dragState = this._keyboardDragState;
      if (dragState && (!CellGrid._isGestureItemAlive(dragState.draggedItem) || !dragState.draggedItem.getMovable() || !this.getDragDropEnabled())) {
        this._cancelKeyboardDrag();
      }
      const resizeState = this._keyboardResizeState;
      if (resizeState && (!CellGrid._isGestureItemAlive(resizeState.item) || !resizeState.item.getResizable() || !this.getResizeEnabled())) {
        this._cancelKeyboardResize();
      }
      if (this._pointerResizeState) {
        this._cancelPointerResize();
      }

      // Only recreate DnD config when the enabled state changes.
      // `destroyDragDropConfig` wipes the DragInfo's EventProvider registry,
      // so an in-flight mouse drag never reaches its `dragEnd`; keyboard
      // drags are cancelled below while their config still exists.
      const shouldEnable = this.getDragDropEnabled();
      if (shouldEnable !== this._dndConfigured) {
        if (!shouldEnable && this._keyboardDragState) {
          this._cancelKeyboardDrag();
        }
        this.destroyDragDropConfig();
        if (shouldEnable) {
          // The group keeps another CellGrid's DropInfo from accepting
          // this control's items (a DropInfo without a group accepts any drag).
          const dragInfo = new DragInfo({
            sourceAggregation: "items",
            groupName: this.getId()
          });
          dragInfo.attachDragStart(event => this._onDragStart(event));
          dragInfo.attachDragEnd(event => this._onDragEnd(event));
          this.addDragDropConfig(dragInfo);
          const dropInfo = new DropInfo({
            groupName: this.getId()
          });
          dropInfo.attachDragOver(event => this._onDragOver(event));
          dropInfo.attachDrop(event => this._onDrop(event));
          this.addDragDropConfig(dropInfo);
        }
        this._dndConfigured = shouldEnable;
      }
    },
    onAfterRendering: function _onAfterRendering() {
      // Run any pending FLIP animation first so the displaced item starts
      // transitioning before we touch indicator-side state.
      this._runPendingFlip();

      // Overlay and primary drop-indicator are renderer-owned and resolved by
      // id via `getDomRef`, so no stale-ref cleanup is needed. Any dynamic
      // swap-destination overlays we appended during the previous drag are
      // ours to manage; the renderer's stream omits them, so apiVersion 4
      // already removes them from the DOM, but stale Map entries would
      // still keep references alive. Clear the Map so the next drag rebuilds
      // against the freshly rendered grid. Keyboard drag cancellation itself
      // is handled explicitly by every grid-geometry setter via
      // `_cancelDragSession()`.
      this._swapDestinationIndicators?.clear();

      // Drop the focus reference when its item is not in the rendered DOM:
      // destroyed, removed from the aggregation, no longer visible, or a
      // still-visible nested child whose container stopped rendering. A
      // reference to an unrendered item would leave the grid with no tab
      // stop at all, because the renderer hands the tabindex to this item
      // and falls back to the first root item only when the reference is
      // null. The DOM is already patched here, so its own verdict is the
      // one that matters.
      if (this._focusedItem && !this._focusedItem.getDomRef()) {
        this._focusedItem = null;
      }
      this._applyTabStop();

      // apiVersion 4 patches DOM in place; abort prior listeners to avoid accumulation.
      // The abort also drops an in-flight pointer resize's listeners, so end
      // that gesture with them rather than leave its state behind.
      this._cancelPointerResize();
      this._domListenerController?.abort();
      this._domListenerController = new AbortController();
      const {
        signal
      } = this._domListenerController;

      // Resize grips: each rendered grip span is the pointer-down target.
      // Per-drag pointermove / pointerup / pointercancel listeners are
      // registered on the grip itself in `_onResizePointerDown`, all sharing
      // the same `_domListenerController` signal so the next render's
      // `controller.abort()` cleans up any in-flight drag listeners.
      const gridRef = this._getGridDomRef();
      if (gridRef) {
        gridRef.querySelectorAll("[data-cellgrid-resize-grip]").forEach(grip => {
          grip.addEventListener("pointerdown", event => this._onResizePointerDown(event, grip), {
            signal
          });
        });
      }
      this._repaintKeyboardGesture();
    },
    onfocusin: function _onfocusin(event) {
      const target = event.target;
      if (!target) return;
      const focusedItem = this._itemFromEventTarget(target);
      if (!focusedItem) return;
      this._focusedItem = focusedItem;
      this._applyTabStop();
    },
    onfocusout: function _onfocusout(event) {
      const domRef = this.getDomRef();
      const related = event.relatedTarget;
      const focusLeftControl = !domRef || !related || !domRef.contains(related);
      if (!focusLeftControl) return;
      if (this._keyboardDragState) {
        this._cancelKeyboardDrag();
      }
      if (this._keyboardResizeState) {
        this._cancelKeyboardResize();
      }
    },
    /**
     * The item owning the roving tab stop: the focused item, else the first
     * root item, the same rule the renderer applies.
     */
    _getTabStopItem: function _getTabStopItem() {
      return this._focusedItem ?? this._getVisibleItems()[0] ?? null;
    },
    /**
     * Gives the tab stop to {@link #_getTabStopItem}'s cell and takes it from
     * every other cell of this grid, nested frames included, so the grid
     * always has exactly one.
     */
    _applyTabStop: function _applyTabStop() {
      const stop = this._getTabStopItem()?.getDomRef() ?? null;
      for (const item of this.getItems()) {
        const dom = item.getDomRef();
        dom?.setAttribute("tabindex", dom === stop ? "0" : "-1");
      }
    },
    /**
     * Repaints the indicator for an active keyboard drag or resize. The
     * renderer emits cells and the indicator with no gesture feedback, so a
     * render mid-gesture (a bound property update, say) would otherwise hide
     * it while the gesture is still running.
     */
    _repaintKeyboardGesture: function _repaintKeyboardGesture() {
      const dragState = this._keyboardDragState;
      if (dragState) {
        dragState.draggedItem.getDomRef()?.classList.add("ui5MiscUtilCellGridCell--keyboardDragging");
        const spans = this._getSpansForRotation(dragState.draggedItem, dragState.tentativeRotation);
        const dragFrameParent = this._getNestParentItem(dragState.draggedItem);
        const resolved = this._resolveDropAction(dragState.draggedItem, dragState.indicatorCol, dragState.indicatorRow, spans, dragFrameParent);
        dragState.indicatorAction = resolved.action;
        this._showDropIndicatorIn(dragFrameParent, dragState.indicatorCol, dragState.indicatorRow, spans.columnSpan, spans.rowSpan, dragState.indicatorAction, resolved.displacedPlacements);
      }
      const resizeState = this._keyboardResizeState;
      if (resizeState) {
        const visual = this._visualSpansFor(resizeState.item, resizeState.proposedColSpan, resizeState.proposedRowSpan);
        this._showDropIndicatorIn(this._getNestParentItem(resizeState.item), resizeState.item.getColumn(), resizeState.item.getRow(), visual.columnSpan, visual.rowSpan, "Move", [], "CELLGRID_DROP_RESIZE");
      }
    },
    /**
     * Handle tap/click. Dispatch shape mirrors `sap.f.GridContainer` and
     * `sap.m.ListBase`: the rendered DOM is the source of truth (`__grid` is
     * the cell surface; the optional header block above it is not), the hit
     * item is the one whose DOM contains the target (so a tap on a control
     * nested in the item's content counts), and pixel math runs only when the
     * click missed every item.
     *
     * Press payload (matches `gridvis/basiccellgrid/BasicCellGrid`):
     * - When an item is hit, `column` / `row` report the item's logical anchor
     *   (`item.getColumn()` / `item.getRow()`). Sub-cell precision inside a
     *   spanning or rotated footprint is intentionally hidden so consumers
     *   think in terms of which item was activated, matching `sap.m.List#itemPress`.
     * - For empty-cell hits, `column` / `row` are pixel-mapped through
     *   `_pixelToLogical` (which applies the rotation transform).
     *
     * Two cooperative guards mirror the UI5 1.127 baseline:
     * - `isMarked` lets nested interactive controls inside a cell suppress the
     *   parent press by calling `setMarked()` first, the same mark
     *   `sap.m/ListItemBase.js:1021,1103,1122,…` and
     *   `sap.ui.table/extensions/Pointer.js:597` (1.132) check. A tap that
     *   fires `press` is marked in turn, so an enclosing interactive control
     *   does not fire a second press.
     * - the text-selection guard prevents drag-to-select inside a cell from
     *   firing a cell activation on mouseup, matching the
     *   `window.getSelection().toString()` check in
     *   `sap.m/ListItemBase.js:961-976` (`detectTextSelection`) and
     *   `sap.ui.table/extensions/Pointer.js:631`.
     */
    ontap: function _ontap(event) {
      if (event.isMarked?.()) return;
      const gridRef = this._getGridDomRef();
      if (!gridRef) return;
      const target = event.target ?? null;
      if (!target || !gridRef.contains(target)) return;
      if (target.closest("[data-cellgrid-resize-grip]")) return;
      if ((window.getSelection()?.toString().length ?? 0) > 0) return;
      const nativeEvent = event.originalEvent ?? event;
      const hitItem = this._itemFromEventTarget(target);

      // Item hit: report the item's logical anchor. No pixel math needed.
      if (hitItem) {
        this._firePressAt(hitItem.getColumn(), hitItem.getRow(), hitItem, event, nativeEvent);
        return;
      }

      // Empty-cell hit: pixel-map through the rotation-aware helper. Coords
      // come off the wrapper rather than the unwrapped originalEvent: on
      // the touch path, UI5's tap normalisation copies clientX/Y from
      // changedTouches[0] onto the wrapper, while the raw TouchEvent
      // itself carries no top-level client coords.
      const {
        clientX,
        clientY
      } = event;
      if (clientX === undefined || clientY === undefined) return;
      const pos = this._pixelToLogical(gridRef, clientX, clientY);
      this._firePressAt(pos.column, pos.row, undefined, event, nativeEvent);
    },
    /** Marks the tap as handled and reports the pressed cell. */_firePressAt: function _firePressAt(column, row, item, event, nativeEvent) {
      event.setMarked?.();
      this.firePress({
        column,
        row,
        item,
        browserEvent: nativeEvent
      });
    },
    /**
     * Read the parsed grid track sizes and gaps from the rendered CellGrid DOM.
     * Used by mouse-drag handlers so pixel→cell mapping reflects how the
     * browser actually laid out the grid (rather than naively dividing the
     * container width by the column count, which is wrong for any non-`1fr`
     * cell sizing or whenever a gap is configured).
     *
     * Callers on the mouse-drag hot path cache the result in the drag session
     * and reuse it across every `dragover` frame; track sizes cannot change
     * mid-drag because dimension setters cancel the drag first.
     */
    _readGridTracks: function _readGridTracks(domRef) {
      const cs = getComputedStyle(domRef);
      const parseTracks = s => s.split(/\s+/).filter(Boolean).map(t => Number.parseFloat(t)).filter(n => Number.isFinite(n));
      const parseGap = s => {
        const n = Number.parseFloat(s);
        return Number.isFinite(n) ? n : 0;
      };
      return {
        columnTracks: parseTracks(cs.gridTemplateColumns),
        rowTracks: parseTracks(cs.gridTemplateRows),
        columnGap: parseGap(cs.columnGap),
        rowGap: parseGap(cs.rowGap),
        // `getBoundingClientRect` is the border box; `gridTemplate*` sizes
        // are content box. Inner frames carry padding, so without this the
        // whole mapping shifts and the far edge falls outside the tracks.
        insetLeft: parseGap(cs.borderLeftWidth) + parseGap(cs.paddingLeft),
        insetRight: parseGap(cs.borderRightWidth) + parseGap(cs.paddingRight),
        insetTop: parseGap(cs.borderTopWidth) + parseGap(cs.paddingTop)
      };
    },
    /**
     * Map a pointer's client-space coordinates to a 1-based logical grid cell.
     *
     * Callers on the mouse-drag hot path (`_onDragOver`, `_onDrop`) should
     * supply pre-read `tracks` from the drag session to avoid calling
     * `getComputedStyle` on every mouse event. Track sizes cannot change
     * mid-drag because every grid-geometry setter
     * (`setColumns`/`setRows`/`setRotation`/`setCellWidth`/`setCellHeight`/`setGap`)
     * cancels the drag before applying the change. Falls back to reading on
     * the spot when `tracks` is omitted (`ontap`).
     *
     * The horizontal offset is measured from the inline-start edge: CSS Grid
     * lays column 1 out at the right edge under RTL. `inTracks` is `false`
     * when the pointer lies outside the pixel extent of the tracks (e.g. over
     * the header, or over the empty background around fixed-size tracks); the
     * cell is then clamped to the nearest edge track.
     *
     * `frame` scopes the mapping to a container item's inner grid, which
     * never rotates; omitted, the control's own `columns` / `rows` /
     * `rotation` apply.
     */
    _pixelToLogical: function _pixelToLogical(domRef, clientX, clientY, tracks, frame) {
      const columns = frame ? frame.columns : this.getColumns();
      const rows = frame ? frame.rows : this.getRows();
      const rotation = frame ? 0 : this.getRotation();
      const rect = domRef.getBoundingClientRect();
      const t = tracks ?? this._readGridTracks(domRef);
      const rtl = Localization.getRTL();
      const x = (rtl ? rect.right - clientX : clientX - rect.left) - (rtl ? t.insetRight : t.insetLeft);
      const y = clientY - rect.top - t.insetTop;
      const colCount = t.columnTracks.length;
      const rowCount = t.rowTracks.length;
      let totalColsPx = t.columnGap * Math.max(0, colCount - 1);
      for (let i = 0; i < colCount; i++) totalColsPx += t.columnTracks[i];
      let totalRowsPx = t.rowGap * Math.max(0, rowCount - 1);
      for (let i = 0; i < rowCount; i++) totalRowsPx += t.rowTracks[i];
      const pos = calculatePosition(rotation, t.columnTracks, t.rowTracks, t.columnGap, t.rowGap, x, y, rows, columns);
      return {
        ...pos,
        inTracks: x >= 0 && y >= 0 && x <= totalColsPx && y <= totalRowsPx
      };
    },
    _onDragStart: function _onDragStart(event) {
      const dragSession = event.getParameter("dragSession");
      const browserEvent = event.getParameter("browserEvent");
      if (!dragSession || !browserEvent) return;
      const gridRef = this._getGridDomRef();
      if (!gridRef) return;
      const draggedControl = event.getParameter("target");
      if (!draggedControl) return;
      if (this._pointerResizeState || browserEvent.target?.closest?.("[data-cellgrid-resize-grip]")) {
        event.preventDefault();
        return;
      }
      if (!draggedControl.getMovable()) {
        event.preventDefault();
        return;
      }
      const allowed = this.fireDragStart({
        draggedItem: draggedControl,
        sourceColumn: draggedControl.getColumn(),
        sourceRow: draggedControl.getRow(),
        browserEvent
      });
      if (!allowed) {
        event.preventDefault();
        return;
      }
      const tracks = this._readGridTracks(gridRef);
      // The grab cell has to be read in the dragged item's OWN frame, not
      // the frame under the cursor. A container's inner grid fills its
      // cell, so hit-testing would hand back inner coordinates for an item
      // whose column/row are root coordinates, and the offset below would
      // subtract one frame from the other.
      const grab = this._pointInFrame(this._getNestParentItem(draggedControl), browserEvent.clientX, browserEvent.clientY, tracks);
      if (!grab) return;
      dragSession.setComplexData("cellGridStartPos", {
        column: grab.column,
        row: grab.row
      });
      dragSession.setComplexData("cellGridDraggedControl", draggedControl);
      // Cache the parsed tracks so _onDragOver / _onDrop can skip the
      // forced-sync-layout caused by getComputedStyle on every mouse event.
      // Track sizes are stable for the lifetime of the drag (property setters
      // that would change them cancel the drag first).
      dragSession.setComplexData("cellGridGridTracks", tracks);
    },
    _onDragEnd: function _onDragEnd(event) {
      this._removeDropIndicator();
      const dragSession = event.getParameter("dragSession");
      const item = dragSession?.getComplexData("cellGridDraggedControl");
      if (item) {
        this.fireDragEnd({
          draggedItem: item,
          browserEvent: event.getParameter("browserEvent")
        });
      }
    },
    _onDragOver: function _onDragOver(event) {
      const dragSession = event.getParameter("dragSession");
      const browserEvent = event.getParameter("browserEvent");
      if (!dragSession || !browserEvent) return;
      const draggedControl = dragSession.getComplexData("cellGridDraggedControl");
      if (!draggedControl) return;

      // Same resolution the commit uses, so the indicator can never point at
      // a cell `_onDrop` would resolve differently. A null result means the
      // cursor is outside the hit frame's tracks - over the decorative
      // background around the cells, say - where `findTrackIndex` would
      // otherwise clamp to the last track and pin the indicator there,
      // making the drag feel stuck.
      const cell = this._resolveDropCell(dragSession, browserEvent, draggedControl);
      if (!cell) {
        this._removeDropIndicator();
        return;
      }
      const {
        targetParent,
        targetCol,
        targetRow
      } = cell;
      const draggedSpans = draggedControl.getEffectiveSpans();
      const resolved = this._resolveDropAction(draggedControl, targetCol, targetRow, draggedSpans, targetParent);
      this._showDropIndicatorIn(targetParent, targetCol, targetRow, draggedSpans.columnSpan, draggedSpans.rowSpan, resolved.action, resolved.displacedPlacements);
    },
    /**
     * Places the drop indicator for a gesture happening in `frameParent`'s
     * frame. Every path that paints it during a drag or resize, pointer or
     * keyboard, goes through here, so the two placement strategies cannot
     * drift apart:
     *
     *   - Root frame (`null`): grid-column / grid-row in the indicator's
     *     root-mirroring grid.
     *   - Inner frame: overlay the container cell's actual DOM rect. The
     *     container's own `getColumn()` / `getRow()` are stated in *its*
     *     parent frame, so they only line up with the root grid one level
     *     deep; any deeper and they would land on an arbitrary root track.
     *     The rect comes from the live layout, so it works at any depth.
     *     The whole container cell highlights rather than the inner cell
     *     aimed at; the commit still writes the specific inner column/row.
     */
    _showDropIndicatorIn: function _showDropIndicatorIn(frameParent, column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey) {
      if (frameParent) {
        this._updateDropIndicatorAtRect(frameParent, action, displacedPlacements, labelKey);
        return;
      }
      this._updateDropIndicator(column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey);
    },
    /**
     * Updates the visual drop indicator overlay during drag.
     *
     * Paints one class per action: `"Move"` green through `--valid`, `"Swap"`
     * orange, `"Nest"` / `"Unnest"` for cross-frame drops, `"Blocked"` red.
     */
    _updateDropIndicator: function _updateDropIndicator(column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey) {
      const indicator = this._resolveDropIndicatorEl();
      if (!indicator) return;

      // The primary indicator always represents the dragged item at its drop
      // target; consistent across valid / swap / blocked. The displaced
      // item's new home is communicated separately by `showSwapDestination`.
      const rotated = rotateCoordinates(column, row, columnSpan, rowSpan, this.getColumns(), this.getRows(), this.getRotation());

      // Placement is left raw: the indicator follows the cursor even when
      // the target position would overflow the grid (a "Blocked" state).
      // Implicit-track ballooning (where CSS Grid would auto-create a
      // track absorbing the container's remaining horizontal space when
      // the child is placed outside the explicit tracks) is prevented
      // at the CSS level via `grid-auto-columns: 0` / `grid-auto-rows: 0`
      // on `.ui5MiscUtilCellGridIndicatorGrid`. That keeps out-of-bounds
      // indicators visible on the part of the span that fits and
      // invisible on the overflow, without freezing the indicator at
      // the last valid placement (which felt like the drag was stuck).
      indicator.classList.remove("ui5MiscUtilCellGridDropIndicator--hidden");
      // Reset any rect-positioning fields from a prior cross-frame
      // hover so the grid placement below takes effect cleanly.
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
      this._paintDropIndicator(indicator, action, displacedPlacements, null, labelKey);
    },
    /**
     * Paints an indicator's action: one class per action (`"Move"` through
     * `--valid`), the localized label, and the swap-destination overlays.
     * Shared by the grid-placement and rect-placement variants, which
     * differ only in how they position the element, not in how it reads.
     *
     * `frameParent` is the frame the placements are expressed in: `null`
     * for the root grid, the container item for an inner one.
     */
    _paintDropIndicator: function _paintDropIndicator(indicator, action, displacedPlacements, frameParent, labelKey) {
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--valid", action === "Move");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--swap", action === "Swap");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--nest", action === "Nest");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--unnest", action === "Unnest");
      indicator.classList.toggle("ui5MiscUtilCellGridDropIndicator--blocked", action === "Blocked");
      const rb = this._getResourceBundle();
      const textKeys = {
        Move: "CELLGRID_DROP_MOVE",
        Swap: "CELLGRID_DROP_SWAP",
        Nest: "CELLGRID_DROP_NEST",
        Unnest: "CELLGRID_DROP_UNNEST",
        Blocked: "CELLGRID_DROP_BLOCKED"
      };
      // Only a valid preview takes the override; "Blocked" keeps its own label.
      const key = action === "Move" && labelKey ? labelKey : textKeys[action];
      indicator.textContent = rb?.getText(key) ?? action;
      this._syncSwapDestinationOverlays(action, displacedPlacements, frameParent);
    },
    /**
     * Variant of `_updateDropIndicator` for a hover that resolved into a
     * container's inner frame: positions the indicator over
     * `targetParent`'s actual DOM rect instead of using the root grid's
     * track placement. Works at any nesting depth because the rect comes
     * from the live layout, not from logical coords interpreted in the
     * wrong frame.
     */
    _updateDropIndicatorAtRect: function _updateDropIndicatorAtRect(targetParent, action, displacedPlacements, labelKey) {
      const targetEl = targetParent.getDomRef();
      if (!targetEl) return;
      const overlay = this.getDomRef("indicatorOverlay");
      const indicator = this.getDomRef("dropIndicator");
      if (!overlay || !indicator) return;
      const overlayRect = overlay.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      indicator.classList.remove("ui5MiscUtilCellGridDropIndicator--hidden");
      // Clear any prior grid placement so the absolute positioning
      // below is the only thing the browser has to honour.
      indicator.style.gridColumn = "";
      indicator.style.gridRow = "";
      indicator.style.position = "absolute";
      indicator.style.left = `${targetRect.left - overlayRect.left}px`;
      indicator.style.top = `${targetRect.top - overlayRect.top}px`;
      indicator.style.width = `${targetRect.width}px`;
      indicator.style.height = `${targetRect.height}px`;
      this._paintDropIndicator(indicator, action, displacedPlacements, targetParent, labelKey);
    },
    /**
     * Reconcile the set of swap-destination overlay nodes with the currently
     * displaced placements. Overlays for items already present are repositioned
     * and re-labeled; new ones are created; stale ones are removed. No-op when
     * the indicator is not in the swap state or `showSwapDestination` is off.
     *
     * A placement is expressed in its own frame, so the badge is hosted by
     * the grid that frame belongs to: the root-mirroring indicator overlay,
     * or the container's own inner grid. Hosting every badge on the root
     * grid would paint an inner-frame destination on whichever unrelated
     * root track carries the same coordinates.
     */
    _syncSwapDestinationOverlays: function _syncSwapDestinationOverlays(action, displacedPlacements, frameParent) {
      const host = frameParent?.getDomRef("inner") ?? this.getDomRef("indicatorOverlay");
      if (!host) return;
      this._swapDestinationIndicators ??= new Map();
      const overlays = this._swapDestinationIndicators;
      const showDestinations = action === "Swap" && this.getShowSwapDestination();
      const wanted = showDestinations ? displacedPlacements : [];
      const wantedIds = new Set(wanted.map(p => p.item.getId()));
      for (const [id, node] of overlays) {
        if (!wantedIds.has(id)) {
          node.remove();
          overlays.delete(id);
        }
      }
      const frame = this._getFrame(frameParent);
      for (const p of wanted) {
        const id = p.item.getId();
        let node = overlays.get(id);
        if (!node) {
          node = document.createElement("div");
          node.classList.add("ui5MiscUtilCellGridSwapDestination");
          node.setAttribute("aria-hidden", "true");
          overlays.set(id, node);
        }
        // Also re-homes a node kept from a hover over a different frame.
        if (node.parentElement !== host) host.appendChild(node);
        const destSpans = p.item.getEffectiveSpans();
        const destRotated = rotateCoordinates(p.column, p.row, destSpans.columnSpan, destSpans.rowSpan, frame.columns, frame.rows, frame.rotation);
        node.style.gridColumn = `${destRotated.column} / span ${destRotated.columnSpan}`;
        node.style.gridRow = `${destRotated.row} / span ${destRotated.rowSpan}`;
        node.style.display = "flex";
        node.textContent = p.item.getIndicatorLabel() || p.item.getKey() || p.item.getTitle();
      }
    },
    /**
     * Resolves the renderer-owned drop-indicator element via its
     * `<controlId>-dropIndicator` id and syncs the overlay's grid template +
     * padding to the grid's resolved computed values. The overlay
     * (`position: absolute; inset: 0`) covers the grid's full box including
     * padding, and its flex tracks would otherwise resolve to different pixel
     * widths than the grid's tracks, causing horizontal drift across columns.
     *
     * No caching: with stable ids the lookup is a single
     * `document.getElementById` per call. The sync runs every call so
     * drag-scoped CSS classes that change scrollbar width or overflow take
     * effect on the next dragover frame.
     */
    _resolveDropIndicatorEl: function _resolveDropIndicatorEl() {
      const gridRef = this._getGridDomRef();
      const overlay = this.getDomRef("indicatorOverlay");
      const indicator = this.getDomRef("dropIndicator");
      if (!gridRef || !overlay || !indicator) return null;
      const computed = getComputedStyle(gridRef);
      overlay.style.gridTemplateColumns = computed.gridTemplateColumns;
      overlay.style.gridTemplateRows = computed.gridTemplateRows;
      overlay.style.gap = computed.gap || `${computed.rowGap} ${computed.columnGap}`;
      overlay.style.padding = `${computed.paddingTop} ${computed.paddingRight} ${computed.paddingBottom} ${computed.paddingLeft}`;
      return indicator;
    },
    _removeDropIndicator: function _removeDropIndicator() {
      // Swap-destination overlays are dynamically created (one per displaced
      // placement) so they are still imperatively removed.
      if (this._swapDestinationIndicators) {
        for (const node of this._swapDestinationIndicators.values()) node.remove();
        this._swapDestinationIndicators.clear();
      }
      // The primary indicator is renderer-owned and resolved by id: hide it
      // and reset its per-drag inline styles/state classes instead of
      // removing it from the DOM.
      const indicator = this.getDomRef("dropIndicator");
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
    },
    _onDrop: function _onDrop(event) {
      this._removeDropIndicator();
      const dragSession = event.getParameter("dragSession");
      const browserEvent = event.getParameter("browserEvent");
      const draggedControl = event.getParameter("draggedControl");
      if (!dragSession || !browserEvent || !draggedControl) return;
      const cell = this._resolveDropCell(dragSession, browserEvent, draggedControl);
      if (!cell) return;
      const {
        targetParent,
        targetCol,
        targetRow
      } = cell;
      const sourceParent = this._getNestParentItem(draggedControl);
      const sourceCol = draggedControl.getColumn();
      const sourceRow = draggedControl.getRow();
      const resolved = this._resolveDropAction(draggedControl, targetCol, targetRow, draggedControl.getEffectiveSpans(), targetParent);
      const allowed = this.fireDropRequested({
        draggedItem: draggedControl,
        targetParent: resolved.targetParent ?? undefined,
        targetParentKey: this._frameKey(resolved.targetParent),
        targetColumn: targetCol,
        targetRow: targetRow,
        occupyingItems: resolved.occupyingItems,
        action: resolved.action,
        displacedPlacements: resolved.displacedPlacements,
        browserEvent
      });
      if (!allowed) {
        this.fireDrop({
          draggedItem: draggedControl,
          sourceParent: sourceParent ?? undefined,
          sourceParentKey: this._frameKey(sourceParent),
          sourceColumn: sourceCol,
          sourceRow: sourceRow,
          targetParent: resolved.targetParent ?? undefined,
          targetParentKey: this._frameKey(resolved.targetParent),
          targetColumn: targetCol,
          targetRow: targetRow,
          occupyingItems: resolved.occupyingItems,
          displacedPlacements: [],
          action: resolved.action,
          result: {
            success: false,
            reason: "Denied by consumer"
          },
          browserEvent
        });
        return;
      }
      const {
        result,
        committedPlacements
      } = this._commitDrop(draggedControl, resolved, targetCol, targetRow);
      this.fireDrop({
        draggedItem: draggedControl,
        sourceParent: sourceParent ?? undefined,
        sourceParentKey: this._frameKey(sourceParent),
        sourceColumn: sourceCol,
        sourceRow: sourceRow,
        targetParent: resolved.targetParent ?? undefined,
        targetParentKey: this._frameKey(resolved.targetParent),
        targetColumn: targetCol,
        targetRow: targetRow,
        occupyingItems: resolved.occupyingItems,
        displacedPlacements: committedPlacements,
        action: resolved.action,
        result,
        browserEvent
      });
    },
    /**
     * Maps a viewport point to a cell in whichever frame lies under it,
     * together with that frame's container (`null` for the root frame).
     * Falls back to the root grid when the point misses every frame, which
     * keeps the "drop near the grid" affordance working.
     *
     * Both ends of a drag go through here so the grab cell and the drop cell
     * are always expressed in the same coordinate space. A nested item's
     * `column` / `row` are inner-frame values, so mapping the grab point
     * against the root grid would make the drag offset a subtraction across
     * two different spaces.
     */
    _pointToFrameCell: function _pointToFrameCell(clientX, clientY, cachedTracks, draggedItem) {
      const hit = this._findFrameAt(clientX, clientY, draggedItem);
      return this._pointInFrame(hit?.parent ?? null, clientX, clientY, cachedTracks, hit?.gridEl ?? null);
    },
    /** The element a frame renders into: the root grid, or a container's inner grid. */_frameGridEl: function _frameGridEl(parent) {
      if (!parent) return this._getGridDomRef();
      return parent.getDomRef()?.querySelector(':scope > [data-cellgrid-grid="inner"]') ?? null;
    },
    /**
     * Maps a client point into `parent`'s coordinate frame, falling back to
     * the root grid when the frame has no element. `gridEl` short-circuits
     * the lookup for a caller that already resolved it.
     */
    _pointInFrame: function _pointInFrame(parent, clientX, clientY, cachedTracks, gridEl) {
      const el = gridEl ?? this._frameGridEl(parent) ?? this._getGridDomRef();
      if (!el) return null;
      // The cached tracks describe the root grid only; an inner frame
      // relayouts as its children resize, so re-read it on the spot.
      const pos = parent ? this._pixelToLogical(el, clientX, clientY, undefined, {
        columns: parent.getInnerColumns(),
        rows: parent.getInnerRows()
      }) : this._pixelToLogical(el, clientX, clientY, cachedTracks);
      return {
        parent,
        column: pos.column,
        row: pos.row,
        inTracks: pos.inTracks
      };
    },
    /**
     * Resolves the drop point to a destination cell and frame, or `null`
     * when the release is not a drop on a cell (no start position, no grid,
     * or outside the frame's tracks, matching `_onDragOver`, which paints no
     * indicator there).
     *
     * Offset compensation keeps a multi-cell item anchored where the user
     * grabbed it, and only applies within one frame: across frames the
     * source rect lives in a different coordinate space, so the offset is
     * dropped and the item lands where the cursor is.
     */
    _resolveDropCell: function _resolveDropCell(dragSession, browserEvent, draggedControl) {
      const startPos = dragSession.getComplexData("cellGridStartPos");
      if (!startPos) return null;
      const dropPos = this._pointToFrameCell(browserEvent.clientX, browserEvent.clientY, dragSession.getComplexData("cellGridGridTracks"), draggedControl);
      if (!dropPos?.inTracks) return null;
      const targetParent = dropPos.parent;
      const isCrossFrame = this._getNestParentItem(draggedControl) !== targetParent;
      const offset = isCrossFrame ? {
        offsetColumn: 0,
        offsetRow: 0
      } : calculateDragOffset(draggedControl.getColumn(), draggedControl.getRow(), startPos.column, startPos.row);
      return {
        targetParent,
        targetCol: dropPos.column + offset.offsetColumn,
        targetRow: dropPos.row + offset.offsetRow
      };
    },
    /**
     * Applies a resolved drop, honouring `dragDropAutoUpdate`: with it off
     * the control writes nothing and the consumer commits from the `drop`
     * event. Returns the outcome to report and the placements actually
     * committed (empty for everything but a swap).
     */
    _commitDrop: function _commitDrop(draggedControl, resolved, targetCol, targetRow) {
      const autoUpdate = this.getDragDropAutoUpdate();
      if (resolved.action === "Move") {
        if (autoUpdate) this._updateItemPositions(draggedControl, targetCol, targetRow, []);
        return {
          result: {
            success: true,
            reason: "Moved to target position"
          },
          committedPlacements: []
        };
      }
      if (resolved.action === "Swap") {
        if (autoUpdate) {
          this._updateItemPositions(draggedControl, targetCol, targetRow, resolved.displacedPlacements);
        }
        return {
          result: {
            success: true,
            reason: "Swapped with existing items"
          },
          committedPlacements: resolved.displacedPlacements
        };
      }
      if (resolved.action === "Nest" || resolved.action === "Unnest") {
        if (autoUpdate) {
          // The writes batch into one render through UI5 invalidation
          // merging, as on the move/swap commit path.
          draggedControl.setParentKey(this._frameKey(resolved.targetParent));
          this._updateItemPositions(draggedControl, targetCol, targetRow, resolved.displacedPlacements);
        }
        return {
          result: {
            success: true,
            reason: resolved.action === "Nest" ? "Nested into target frame" : "Unnested to root frame"
          },
          committedPlacements: resolved.displacedPlacements
        };
      }
      return {
        result: {
          success: false,
          reason: "Target position is occupied"
        },
        committedPlacements: []
      };
    },
    /**
     * Commit position changes for a swap or move. Relies on UI5's default
     * synchronous invalidation batching: multiple `setProperty` calls on
     * items inside the same call stack produce a single re-render of the
     * parent `CellGrid`. This is load-bearing for the FLIP: `_captureFlipPositions`
     * stashes source rectangles, expects exactly one `onAfterRendering` to
     * follow, and `_runPendingFlip` then consumes and clears the capture.
     *
     * We do NOT pass `suppressInvalidate = true` to the intermediate calls:
     * the FLIP regression suite verifies that animations fire end-to-end,
     * and experimentally `suppressInvalidate` on the `CellGridItem` elements
     * prevented the displaced item's DOM from being updated in the single
     * render that the final call triggers. Leaving batching to UI5 is what
     * the tests exercise and what ships.
     */
    _updateItemPositions: function _updateItemPositions(draggedItem, targetCol, targetRow, displacedPlacements) {
      // Capture displaced rectangles before the property writes invalidate
      // the control. The matching toRect is measured in onAfterRendering
      // once UI5 has patched the DOM with the new grid-column / grid-row.
      if (displacedPlacements.length > 0 && this._shouldAnimateSwap()) {
        this._captureFlipPositions(displacedPlacements.map(p => p.item));
      }
      for (const p of displacedPlacements) {
        // A within-frame swap re-writes the frame it already had, which
        // UI5 drops as an unchanged property. A cross-frame exchange is
        // where this actually moves the item.
        p.item.setParentKey(this._frameKey(p.parent));
        p.item.setProperty("column", p.column);
        p.item.setProperty("row", p.row);
      }
      draggedItem.setProperty("column", targetCol);
      draggedItem.setProperty("row", targetRow);
    },
    /**
     * Returns false when animation should be suppressed. Checks, in order:
     * the Web Animations API is available; UI5's animation mode is not `none`
     * or `minimal`; and the user has not set `prefers-reduced-motion: reduce`.
     */
    _shouldAnimateSwap: function _shouldAnimateSwap() {
      if (!HAS_WEB_ANIMATIONS_API) return false;
      const mode = ControlBehavior.getAnimationMode();
      if (mode === "none" || mode === "minimal") return false;
      if (REDUCED_MOTION_MEDIA?.matches) return false;
      return true;
    },
    /**
     * Stash the current bounding rect of each item so the next render can
     * compute a FLIP delta. No-op for items that have no DOM yet (e.g.
     * never rendered).
     */
    _captureFlipPositions: function _captureFlipPositions(items) {
      const map = new Map();
      for (const item of items) {
        const dom = item.getDomRef();
        if (dom) map.set(item, dom.getBoundingClientRect());
      }
      if (map.size > 0) this._pendingFlip = map;
    },
    /**
     * For each captured displaced item, animate from its previous visual
     * position to its current resting position. Uses the Web Animations API
     * which handles cancellation, mid-animation re-capture, lifecycle, and
     * cleanup natively: no class state, no inline-style juggling, no
     * transitionend listener bookkeeping.
     */
    _runPendingFlip: function _runPendingFlip() {
      const pending = this._pendingFlip;
      if (!pending) return;
      this._pendingFlip = undefined;
      for (const [item, fromRect] of pending) {
        const dom = item.getDomRef();
        if (!dom) continue;

        // Cancel any in-flight swap animation on this element so a new
        // FLIP starts cleanly. cancel() reverts the underlying styles
        // immediately, so getBoundingClientRect() below returns the
        // resting (post-render) rect rather than an interpolated value.
        for (const anim of dom.getAnimations()) {
          if (anim.id === SWAP_ANIMATION_ID) anim.cancel();
        }
        const toRect = dom.getBoundingClientRect();
        const dx = fromRect.left - toRect.left;
        const dy = fromRect.top - toRect.top;
        if (dx === 0 && dy === 0) continue;
        dom.animate([{
          transform: `translate(${dx}px, ${dy}px)`
        }, {
          transform: "translate(0, 0)"
        }], {
          duration: SWAP_ANIMATION_DURATION_MS,
          easing: SWAP_ANIMATION_EASING,
          id: SWAP_ANIMATION_ID
        });
      }
    },
    /**
     * Navigate to the next item in a physical direction.
     *
     * Splits the move into a primary axis (the pressed direction) and a
     * perpendicular scan axis (the focused item's footprint on the other
     * axis). For each step along the primary axis, scans every physical
     * cell inside the focused item's perpendicular span and returns the
     * first item found. This makes every item adjacent to any cell of a
     * wide or tall focused item reachable, not only items below or beside
     * its top-left cell.
     *
     * Example: focused item at `col=1, row=1, columnSpan=2`. Arrow Down
     * scans `(1, 2)` then `(2, 2)` before advancing to row 3, so an item
     * at `(2, 2)` wins over an item at `(1, 3)`.
     *
     * Only orthogonal unit steps are supported; zero-delta and diagonal
     * calls are rejected.
     *
     * @param deltaCol - -1, 0, or +1
     * @param deltaRow - -1, 0, or +1
     */
    _navigateDirection: function _navigateDirection(deltaCol, deltaRow) {
      const isVertical = deltaRow !== 0;
      const isHorizontal = deltaCol !== 0;
      if (isVertical === isHorizontal) return;

      // Fall back to the first root item so initial keyboard input from a
      // freshly-mounted grid (no prior focus) doesn't no-op.
      const focused = this._focusedItem ?? this._getVisibleItems()[0];
      if (!focused) return;

      // Down on a non-empty container enters its inner frame; only Up/Left/Right exit one.
      if (deltaRow > 0 && focused.isContainer()) {
        const children = focused.getChildItems();
        if (children.length > 0) {
          const first = children.toSorted((a, b) => a.getRow() - b.getRow() || a.getColumn() - b.getColumn())[0];
          this._focusItemRef(first);
          return;
        }
      }

      // Within the focused item's own frame: scan in the requested
      // direction across its perpendicular footprint, returning the
      // first item that lies fully outside the focused item itself.
      const frame = this._getFrameOf(focused);
      const within = this._scanInFrame(focused, frame, deltaCol, deltaRow);
      if (within) {
        this._focusItemRef(within);
        return;
      }

      // At the edge of an inner frame, Up/Left/Right cross out into
      // the parent frame. Down does not cross; the gesture is for
      // drilling in, not climbing out.
      const parent = frame.parent;
      if (!parent || deltaRow > 0) return;
      if (deltaRow < 0) {
        // Up at the top edge of an inner frame: focus the parent cell.
        this._focusItemRef(parent);
        return;
      }
      // Left/Right at the side edge of an inner frame: try the
      // parent cell's neighbour in the same direction within the
      // parent's own frame. If the parent is itself nested and at
      // the edge of its frame, this re-scan returns null and the
      // caller falls through to no-op.
      const parentFrame = this._getFrameOf(parent);
      const acrossParent = this._scanInFrame(parent, parentFrame, deltaCol, deltaRow);
      if (acrossParent) {
        this._focusItemRef(acrossParent);
      }
    },
    /**
     * Single-frame neighbour scan. Returns the first item in `frame`
     * whose footprint intersects the next track in `(deltaCol,
     * deltaRow)` from `from`'s perpendicular footprint, or `null` if
     * the scan walks out of the frame without finding one. The root
     * frame applies rotation; inner frames work in logical coords.
     */
    _scanInFrame: function _scanInFrame(from, frame, deltaCol, deltaRow) {
      const isVertical = deltaRow !== 0;
      const fromId = from.getId();
      const {
        phys,
        dims
      } = this._frameFootprint(from, frame);
      const plan = CellGrid._navigationPlan(phys, dims, deltaCol, deltaRow);

      // Iteration cap as an infinite-loop backstop on top of the range check.
      const maxIterations = Math.max(dims.rows, dims.cols);
      let primary = plan.primary;
      for (let i = 0; i < maxIterations; i++) {
        if (plan.step > 0 && primary > plan.limit) return null;
        if (plan.step < 0 && primary < plan.limit) return null;
        for (let scan = plan.scanStart; scan <= plan.scanEnd; scan++) {
          const col = isVertical ? scan : primary;
          const row = isVertical ? primary : scan;
          const found = findItemAtPhysicalCell(col, row, frame.items, frame.columns, frame.rows, frame.rotation);
          if (found && found.getId() !== fromId) return found;
        }
        primary += plan.step;
      }
      return null;
    },
    /**
     * An item's footprint and its frame's extent, both in the frame's own
     * coordinate system, matching what the renderer drew. Spans are the
     * item's effective ones, so a rotated item is hit-tested at the size it
     * occupies on screen. An inner frame's rotation is always 0, which
     * `rotateCoordinates` maps as the identity.
     */
    _frameFootprint: function _frameFootprint(item, frame) {
      const spans = item.getEffectiveSpans();
      const phys = rotateCoordinates(item.getColumn(), item.getRow(), spans.columnSpan, spans.rowSpan, frame.columns, frame.rows, frame.rotation);
      return {
        phys,
        dims: CellGrid._framePhysicalDimensions(frame)
      };
    },
    /**
     * Whether a key event targets one of this control's own cells. Keys
     * pressed in a control nested in the `header` aggregation or in an item's
     * `content` bubble up to the CellGrid too; those belong to that
     * control.
     */
    _isCellEvent: function _isCellEvent(event) {
      return this.getItems().some(it => it.getDomRef() === event.target);
    },
    onsapspace: function _onsapspace(event) {
      if (event.isMarked?.() || !this._isCellEvent(event)) return;
      event.preventDefault();
      const keyboardEvent = event.originalEvent;
      // A held Space auto-repeats keydown; act on the first press only.
      if (keyboardEvent?.repeat) return;

      // Plain Space inside resize mode commits the proposed spans. Shift+Space
      // is routed to `onsapspacemodifiers` and handles the toggle / commit
      // itself; this branch covers the no-modifier commit path.
      if (this._keyboardResizeState) {
        this._executeKeyboardResizeCommit(keyboardEvent);
        return;
      }
      if (!this.getDragDropEnabled()) {
        this.onsapenter(event);
        return;
      }

      // Space toggles: pick up if idle, drop if dragging
      if (this._keyboardDragState) {
        this._executeKeyboardDrop(keyboardEvent);
        return;
      }
      const item = this._getTabStopItem();
      if (!item || !item.getMovable()) return;
      this._beginKeyboardDrag(item, keyboardEvent);
    },
    /**
     * Picks `item` up for a keyboard drag: opens the drag session at the
     * item's own cell, paints the indicator there, and announces the pickup.
     * No-op when the consumer vetoes `dragStart`.
     */
    _beginKeyboardDrag: function _beginKeyboardDrag(item, keyboardEvent) {
      const allowed = this.fireDragStart({
        draggedItem: item,
        sourceColumn: item.getColumn(),
        sourceRow: item.getRow(),
        browserEvent: keyboardEvent
      });
      if (!allowed) return;
      this._keyboardDragState = {
        draggedItem: item,
        indicatorCol: item.getColumn(),
        indicatorRow: item.getRow(),
        indicatorAction: "Move",
        tentativeRotation: item.getRotation()
      };
      const spans = item.getEffectiveSpans();
      this._showDropIndicatorIn(this._getNestParentItem(item), item.getColumn(), item.getRow(), spans.columnSpan, spans.rowSpan, "Move", []);
      item.getDomRef()?.classList.add("ui5MiscUtilCellGridCell--keyboardDragging");
      this._announce("CELLGRID_A11Y_PICKED_UP", item.getTitle() || item.getKey(), item.getColumn(), item.getRow());
    },
    /**
     * Space with modifier keys. UI5 routes Shift+Space (and other modifier
     * combinations) to this handler rather than `onsapspace`. Used as the
     * resize-mode toggle: enters resize mode on the focused cell, or commits
     * the proposed spans if already in resize mode. Other modifier combinations
     * are ignored.
     */
    onsapspacemodifiers: function _onsapspacemodifiers(event) {
      if (event.isMarked?.() || !this._isCellEvent(event)) return;
      const original = event.originalEvent;
      if (!CellGrid._isPlainShiftSpace(original)) return;
      if (!this.getResizeEnabled()) return;
      event.preventDefault();
      if (original?.repeat) return;
      if (this._keyboardResizeState) {
        this._executeKeyboardResizeCommit(original);
        return;
      }
      const item = this._getTabStopItem();
      if (!item) return;
      if (!item.getResizable()) return;
      this._enterKeyboardResize(item);
    },
    /** Opens keyboard resize mode on the focused item and announces it. */_enterKeyboardResize: function _enterKeyboardResize(item) {
      // Mutual exclusion with any other in-flight gesture. Keyboard events
      // are not subject to pointer capture, so a user holding a pointer
      // drag and pressing Shift+Space could otherwise stack a keyboard
      // resize on top of the pointer one (sharing the renderer-owned
      // indicator and leaving the pointer state zombified until pointerup).
      if (this._pointerResizeState) {
        this._cancelPointerResize();
      }
      if (this._keyboardDragState) {
        this._cancelKeyboardDrag();
      }
      this._keyboardResizeState = {
        item,
        proposedColSpan: item.getColumnSpan(),
        proposedRowSpan: item.getRowSpan()
      };
      const visual = this._visualSpansFor(item, item.getColumnSpan(), item.getRowSpan());
      this._showDropIndicatorIn(this._getNestParentItem(item), item.getColumn(), item.getRow(), visual.columnSpan, visual.rowSpan, "Move", [], "CELLGRID_DROP_RESIZE");
      this._announce("CELLGRID_A11Y_RESIZE_ENTERED", item.getTitle() || item.getKey(), item.getColumnSpan(), item.getRowSpan());
    },
    onsapright: function _onsapright(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      // Resize takes the arrow unfolded: it composes RTL with the control
      // rotation itself, and folding here would apply RTL twice. Focus and
      // drag move in grid space, where the horizontal axis flips under RTL.
      if (this._keyboardResizeState) {
        this._adjustKeyboardResize(1, 0);
        return;
      }
      const deltaCol = Localization.getRTL() ? -1 : 1;
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(deltaCol, 0);
      } else {
        this._navigateDirection(deltaCol, 0);
      }
    },
    onsapleft: function _onsapleft(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardResizeState) {
        this._adjustKeyboardResize(-1, 0);
        return;
      }
      const deltaCol = Localization.getRTL() ? 1 : -1;
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(deltaCol, 0);
      } else {
        this._navigateDirection(deltaCol, 0);
      }
    },
    onsapdown: function _onsapdown(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardResizeState) {
        this._adjustKeyboardResize(0, 1);
        return;
      }
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(0, 1);
      } else {
        this._navigateDirection(0, 1);
      }
    },
    onsapup: function _onsapup(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardResizeState) {
        this._adjustKeyboardResize(0, -1);
        return;
      }
      if (this._keyboardDragState) {
        this._moveKeyboardIndicator(0, -1);
      } else {
        this._navigateDirection(0, -1);
      }
    },
    /**
     * Finds a valid position for the occupied item after a swap.
     *
     * In `Strict` mode the only valid target is the dragged item's source
     * position. In `NearestFit` mode the nearest collision-free position by
     * Manhattan distance from the source is returned.
     *
     * All bounds come from `frame`, so a swap inside a container's inner
     * grid keeps the displaced occupant within that grid rather than the
     * root one.
     */
    _findSwapPosition: function _findSwapPosition(draggedId, draggedColSpan, draggedRowSpan, targetCol, targetRow, occItem, sourceCol, sourceRow, frame) {
      const items = frame.items;
      const cols = frame.columns;
      const rows = frame.rows;

      // Bail out if the dragged item itself does not fit at the target.
      if (targetCol < 1 || targetRow < 1 || targetCol + draggedColSpan - 1 > cols || targetRow + draggedRowSpan - 1 > rows) {
        return null;
      }
      if (!occItem.getDisplaceable()) {
        return null;
      }
      const occSpans = occItem.getEffectiveSpans();
      const draggedAtTarget = {
        column: targetCol,
        row: targetRow,
        columnSpan: draggedColSpan,
        rowSpan: draggedRowSpan
      };

      // Strict: the displaced item relocates to an anchor whose footprint
      // CONTAINS the dragged's source cell. Literal anchor-swap (anchor =
      // source) is preferred; when that would overflow the grid or
      // collide, fall back to shifted anchors. This avoids asymmetric
      // swap behavior for differently-spanned items, e.g. a 1x1
      // dragged onto the top cell of a 1x2 occupant can still swap,
      // with the occupant shifting its footprint to contain the source.
      if (this.getPlacementMode() === "Strict") {
        const otherItems = items.filter(it => it.getId() !== draggedId && it.getId() !== occItem.getId());
        const occCS = occSpans.columnSpan;
        const occRS = occSpans.rowSpan;
        const minAc = Math.max(1, sourceCol - occCS + 1);
        const maxAc = Math.min(sourceCol, cols - occCS + 1);
        const minAr = Math.max(1, sourceRow - occRS + 1);
        const maxAr = Math.min(sourceRow, rows - occRS + 1);
        const overlapsDraggedAt = (ac, ar) => {
          const overlapsCol = !(draggedAtTarget.column >= ac + occCS || ac >= draggedAtTarget.column + draggedAtTarget.columnSpan);
          const overlapsRow = !(draggedAtTarget.row >= ar + occRS || ar >= draggedAtTarget.row + draggedAtTarget.rowSpan);
          return overlapsCol && overlapsRow;
        };
        const candidates = [];
        for (let ar = minAr; ar <= maxAr; ar++) {
          for (let ac = minAc; ac <= maxAc; ac++) {
            const dist = Math.abs(sourceCol - ac) + Math.abs(sourceRow - ar);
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
              column: cand.col,
              row: cand.row
            };
          }
        }
        return null;
      }

      // NearestFit: axis-biased search for the displaced item's landing spot.
      // The hint makes a drag down push the displaced up within the same
      // column rather than jumping diagonally.
      return findNearestFreePosition({
        columnSpan: occSpans.columnSpan,
        rowSpan: occSpans.rowSpan,
        sourceCol,
        sourceRow,
        maxColumns: cols,
        maxRows: rows,
        existingItems: items,
        excludeIds: [draggedId, occItem.getId()],
        extraBlockers: [draggedAtTarget],
        axisHint: {
          deltaCol: targetCol - sourceCol,
          deltaRow: targetRow - sourceRow
        }
      });
    },
    /**
     * Applies the consumer's dropFilter to an already-resolved action,
     * downgrading it to `"Blocked"` when the filter returns false.
     */
    _applyDropFilter: function _applyDropFilter(col, row, draggedItem, action, occupyingItems, displacedPlacements, targetParent) {
      if (action === "Blocked") return "Blocked";
      // The metadata declares `dropFilter` as `type: "function"`, so the
      // generated `getDropFilter()` returns `Function | null` and cannot
      // express the concrete signature. Narrow it here against the
      // consumer-facing contract documented in JSDoc and README.
      const filter = this.getDropFilter();
      if (typeof filter === "function" && !filter(draggedItem, col, row, occupyingItems, displacedPlacements, targetParent)) {
        return "Blocked";
      }
      return action;
    },
    /**
     * Returns the layout frame for the given parent. `null` returns the
     * root grid's frame; a `CellGridItem` returns its inner frame.
     * Inner frames have rotation `0` and use the parent's `innerColumns` /
     * `innerRows` as dimensions.
     */
    _getFrame: function _getFrame(parent) {
      if (parent === null) {
        return {
          parent: null,
          items: this._getVisibleItems(),
          columns: this.getColumns(),
          rows: this.getRows(),
          rotation: this.getRotation()
        };
      }
      return {
        parent,
        items: parent.getChildItems(),
        columns: parent.getInnerColumns(),
        rows: parent.getInnerRows(),
        rotation: 0
      };
    },
    /**
     * Single source of truth for turning a candidate drop into a resolved
     * action across the nested-frame model.
     *
     * - `targetParent === null` means a drop into the root grid's frame.
     *   `targetCol` / `targetRow` are root-frame coordinates.
     * - `targetParent` non-null means a drop into that container's inner
     *   frame; coordinates are inner-frame.
     *
     * Cross-frame drops (where `targetParent` differs from the dragged
     * item's resolved container) become `"Nest"` (into a different
     * container) or `"Unnest"` (back to root). Within-frame drops resolve
     * to `"Move"` / `"Swap"` / `"Blocked"` per the existing rules.
     *
     * Cycle prevention: dropping a container into one of its own
     * descendants is `"Blocked"`. Atomic targets cannot receive children:
     * a non-null `targetParent` whose `isContainer()` returns `false` is
     * also `"Blocked"`.
     */
    _resolveDropAction: function _resolveDropAction(draggedItem, targetCol, targetRow, draggedSpans, targetParent = null) {
      if (CellGrid._rejectsNest(draggedItem, targetParent)) {
        return {
          action: "Blocked",
          occupyingItems: [],
          displacedPlacements: [],
          targetParent
        };
      }
      const frame = this._getFrame(targetParent);
      const isCrossFrame = this._getNestParentItem(draggedItem) !== targetParent;

      // Cross-frame drops: the dragged item is moving from one frame to
      // another. The collision check excludes the dragged item from the
      // target frame's occupants, but the dragged item is not in the
      // target frame's items list at all in the cross-frame case, so we
      // pass an empty exclude id.
      const excludeId = isCrossFrame ? undefined : draggedItem.getId();
      const collision = checkCollision(targetCol, targetRow, draggedSpans.columnSpan, draggedSpans.rowSpan, frame.columns, frame.rows, frame.items, excludeId);
      let action = "Blocked";
      let displacedPlacements = [];
      // A cross-frame drop is named for where the dragged item lands,
      // whether or not the cell was free: an exchange still nests.
      const crossFrameAction = targetParent === null ? "Unnest" : "Nest";
      if (collision.fits) {
        action = isCrossFrame ? crossFrameAction : "Move";
      } else if (this.getDropSwapEnabled() && collision.occupyingItems.length >= 1) {
        const placements = isCrossFrame ? this._findCrossFrameExchange(draggedItem, collision.occupyingItems) : this._findDisplacement(draggedItem, targetCol, targetRow, draggedSpans, collision.occupyingItems, frame);
        if (placements !== null) {
          action = isCrossFrame ? crossFrameAction : "Swap";
          displacedPlacements = placements;
        }
      }
      action = this._applyDropFilter(targetCol, targetRow, draggedItem, action, collision.occupyingItems, displacedPlacements, targetParent);
      if (action === "Blocked") displacedPlacements = [];
      return {
        action,
        occupyingItems: collision.occupyingItems,
        displacedPlacements,
        targetParent
      };
    },
    /**
     * The counter-move that turns a cross-frame drop onto a taken cell into
     * an exchange instead of a refusal: the occupant takes the slot the
     * dragged item is vacating, frame included, so the two items trade
     * places across the frame boundary.
     *
     * Deliberately narrower than the within-frame search. Exactly one
     * occupant can be exchanged, because the dragged item vacates exactly
     * one slot and a multi-occupant target has no second place to put the
     * rest; and the occupant has to fit that slot as-is, with no relocation
     * search, because the slot is in a frame the gesture never pointed at.
     * Anything else stays `"Blocked"`.
     */
    _findCrossFrameExchange: function _findCrossFrameExchange(draggedItem, occupyingItems) {
      if (occupyingItems.length !== 1) return null;
      const occupant = occupyingItems[0];
      if (!occupant.getDisplaceable()) return null;
      const sourceFrame = this._getFrameOf(draggedItem);
      // The occupant can be the container the dragged item is leaving, or
      // one of its ancestors: trading it into that frame would nest it
      // inside itself.
      const vacated = sourceFrame.parent;
      if (vacated && (vacated === occupant || vacated.getAncestorItems().includes(occupant))) {
        return null;
      }
      const occSpans = occupant.getEffectiveSpans();
      const {
        fits
      } = checkCollision(draggedItem.getColumn(), draggedItem.getRow(), occSpans.columnSpan, occSpans.rowSpan, sourceFrame.columns, sourceFrame.rows, sourceFrame.items, draggedItem.getId());
      if (!fits) return null;
      return [{
        item: occupant,
        column: draggedItem.getColumn(),
        row: draggedItem.getRow(),
        parent: sourceFrame.parent
      }];
    },
    /**
     * Where the occupants of a contested target would go if the drop were
     * committed as a swap, or `null` when no arrangement works and the drop
     * stays blocked. `Single` mode swaps one occupant into the dragged
     * item's vacated slot; every other mode defers to the multi-item
     * displacement search.
     */
    _findDisplacement: function _findDisplacement(draggedItem, targetCol, targetRow, draggedSpans, occupyingItems, frame) {
      const sourceCol = draggedItem.getColumn();
      const sourceRow = draggedItem.getRow();
      if (this.getSwapMode() === "Single") {
        if (occupyingItems.length !== 1) return null;
        const occItem = occupyingItems[0];
        const swapPos = this._findSwapPosition(draggedItem.getId(), draggedSpans.columnSpan, draggedSpans.rowSpan, targetCol, targetRow, occItem, sourceCol, sourceRow, frame);
        if (swapPos === null) return null;
        return [{
          item: occItem,
          column: swapPos.column,
          row: swapPos.row,
          parent: frame.parent
        }];
      }
      const sourceSpans = draggedItem.getEffectiveSpans();
      const placements = findMultiItemDisplacement({
        draggedNewRect: {
          column: targetCol,
          row: targetRow,
          columnSpan: draggedSpans.columnSpan,
          rowSpan: draggedSpans.rowSpan
        },
        draggedSourceRect: {
          column: sourceCol,
          row: sourceRow,
          columnSpan: sourceSpans.columnSpan,
          rowSpan: sourceSpans.rowSpan
        },
        occupyingItems,
        maxColumns: frame.columns,
        maxRows: frame.rows,
        allItems: frame.items,
        draggedItemId: draggedItem.getId(),
        placementMode: this.getPlacementMode()
      });
      // The search works in frame-relative geometry; naming the frame is
      // this side's job. A within-frame swap never leaves `frame`.
      return placements?.map(p => ({
        ...p,
        parent: frame.parent
      })) ?? null;
    },
    /**
     * Pixel-space hit test that resolves a (clientX, clientY) point to a
     * destination frame inside the grid. Walks the DOM at the point
     * looking for the deepest `[data-cellgrid-grid]` element. The
     * inner-frame branch reads the parent container's id from
     * `data-cellgrid-parent-id`. Returns `null` if the point is
     * outside the grid entirely.
     *
     * The dragged item's own inner grids are skipped: they stay in the DOM
     * under the cursor for the whole drag, and a container nudged by less
     * than its own size would otherwise resolve into itself.
     */
    _findFrameAt: function _findFrameAt(clientX, clientY, draggedItem) {
      const root = this.getDomRef();
      if (!root) return null;
      const elements = document.elementsFromPoint(clientX, clientY);
      // Deepest match wins: the child grid is rendered inside the
      // parent grid. `elementsFromPoint` returns elements in topmost-
      // first order, so the inner grid (deeper in DOM) comes before the
      // root grid. Take the first hit that is a grid descendant of this
      // grid.
      for (const el of elements) {
        if (!root.contains(el)) continue;
        const gridEl = el.closest("[data-cellgrid-grid]");
        if (!gridEl || !root.contains(gridEl)) continue;
        const gridKind = gridEl.getAttribute("data-cellgrid-grid");
        if (gridKind === "root") {
          // A CellGrid nested in an item's content renders its own root frame.
          if (gridEl !== this._getGridDomRef()) continue;
          return {
            parent: null,
            gridEl
          };
        }
        if (gridKind === "inner") {
          const parentId = gridEl.getAttribute("data-cellgrid-parent-id");
          if (!parentId) continue;
          const parent = this._getItemById(parentId);
          if (!parent) continue;
          if (parent === draggedItem || parent.getAncestorItems().includes(draggedItem)) continue;
          return {
            parent,
            gridEl
          };
        }
      }
      return null;
    },
    _moveKeyboardIndicator: function _moveKeyboardIndicator(physDeltaCol, physDeltaRow) {
      const state = this._keyboardDragState;
      if (!state) return;
      const draggedItem = state.draggedItem;
      // The walk stays inside the frame the item was picked up in, so a
      // nested drag is bounded by its container's inner grid instead of
      // the root one. Crossing frames is the pointer path's job.
      const frame = this._getFrameOf(draggedItem);
      const draggedSpans = this._getSpansForRotation(draggedItem, state.tentativeRotation);
      const currentPhys = rotateCoordinates(state.indicatorCol, state.indicatorRow, draggedSpans.columnSpan, draggedSpans.rowSpan, frame.columns, frame.rows, frame.rotation);
      const newPhysCol = currentPhys.column + physDeltaCol;
      const newPhysRow = currentPhys.row + physDeltaRow;
      const dims = CellGrid._framePhysicalDimensions(frame);
      if (newPhysCol < 1 || newPhysCol + currentPhys.columnSpan - 1 > dims.cols) return;
      if (newPhysRow < 1 || newPhysRow + currentPhys.rowSpan - 1 > dims.rows) return;
      const logical = mapPhysicalToLogical(newPhysCol, newPhysRow, frame.columns, frame.rows, frame.rotation, draggedSpans.columnSpan, draggedSpans.rowSpan);
      state.indicatorCol = logical.column;
      state.indicatorRow = logical.row;
      const resolved = this._resolveDropAction(draggedItem, logical.column, logical.row, draggedSpans, frame.parent);
      state.indicatorAction = resolved.action;
      this._showDropIndicatorIn(frame.parent, logical.column, logical.row, draggedSpans.columnSpan, draggedSpans.rowSpan, state.indicatorAction, resolved.displacedPlacements);
      if (state.indicatorAction === "Swap") {
        const swapItem = resolved.occupyingItems[0];
        this._announce("CELLGRID_A11Y_INDICATOR_SWAP", logical.column, logical.row, swapItem.getTitle() || swapItem.getKey());
      } else {
        const announceKey = state.indicatorAction === "Move" ? "CELLGRID_A11Y_INDICATOR_MOVE" : "CELLGRID_A11Y_INDICATOR_BLOCKED";
        this._announce(announceKey, logical.column, logical.row);
      }
    },
    /**
     * Home / End operate on the root frame regardless of which frame the
     * focus is in. From a nested cell, Home moves focus to the first
     * root-level item, not the first cell of the current inner frame.
     * Arrow keys are frame-aware (see `_navigateDirection`); the contrast
     * is deliberate so screen-reader users always have a stable jump-back
     * to the top of the grid.
     */
    onsaphome: function _onsaphome(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardDragState || this._keyboardResizeState) return;
      this._focusItem(0);
    },
    onsapend: function _onsapend(event) {
      if (!this._isCellEvent(event)) return;
      event.preventDefault();
      if (this._keyboardDragState || this._keyboardResizeState) return;
      this._focusItem(this._getVisibleItems().length - 1);
    },
    onsapenter: function _onsapenter(event) {
      if (event.isMarked?.()) return;
      if (!this._isCellEvent(event)) return;
      if (this._keyboardDragState || this._keyboardResizeState) return;
      const item = this._itemFromEventTarget(event.target);
      if (!item) return;
      event.setMarked?.();
      this.firePress({
        column: item.getColumn(),
        row: item.getRow(),
        item,
        browserEvent: event.originalEvent ?? event
      });
    },
    _executeKeyboardDrop: function _executeKeyboardDrop(keyboardEvent) {
      const state = this._keyboardDragState;
      if (!state) return;
      if (state.indicatorAction === "Blocked") {
        this._announce("CELLGRID_A11Y_INDICATOR_BLOCKED", state.indicatorCol, state.indicatorRow);
        return;
      }
      const draggedItem = state.draggedItem;
      const targetCol = state.indicatorCol;
      const targetRow = state.indicatorRow;
      const sourceCol = draggedItem.getColumn();
      const sourceRow = draggedItem.getRow();
      const tentativeRotation = state.tentativeRotation;
      const draggedSpans = this._getSpansForRotation(draggedItem, tentativeRotation);
      // Source and destination are the same frame: a keyboard drag walks
      // inside the frame it was picked up in.
      const frameParent = this._getNestParentItem(draggedItem);
      const frameKey = this._frameKey(frameParent);
      const resolved = this._resolveDropAction(draggedItem, targetCol, targetRow, draggedSpans, frameParent);
      if (resolved.action === "Blocked") {
        this._cancelKeyboardDrag(keyboardEvent);
        this.fireDrop({
          draggedItem,
          sourceParent: frameParent ?? undefined,
          sourceParentKey: frameKey,
          sourceColumn: sourceCol,
          sourceRow: sourceRow,
          targetParent: frameParent ?? undefined,
          targetParentKey: frameKey,
          targetColumn: targetCol,
          targetRow: targetRow,
          occupyingItems: resolved.occupyingItems,
          displacedPlacements: [],
          action: "Blocked",
          result: {
            success: false,
            reason: "Target position is occupied"
          },
          browserEvent: keyboardEvent
        });
        return;
      }
      const allowed = this.fireDropRequested({
        draggedItem,
        targetParent: frameParent ?? undefined,
        targetParentKey: frameKey,
        targetColumn: targetCol,
        targetRow: targetRow,
        occupyingItems: resolved.occupyingItems,
        action: resolved.action,
        displacedPlacements: resolved.displacedPlacements,
        browserEvent: keyboardEvent
      });
      this._cancelKeyboardDrag(keyboardEvent);
      let result;
      let committedPlacements = [];
      if (!allowed) {
        result = {
          success: false,
          reason: "Denied by consumer"
        };
      } else if (resolved.action === "Move") {
        if (this.getDragDropAutoUpdate()) {
          // Not invalidate-suppressed: a rotation dropped at its own anchor
          // changes no column/row, so this write is the only invalidation.
          draggedItem.setProperty("rotation", tentativeRotation);
          this._updateItemPositions(draggedItem, targetCol, targetRow, []);
        }
        result = {
          success: true,
          reason: "Moved to target position"
        };
      } else {
        committedPlacements = resolved.displacedPlacements;
        if (this.getDragDropAutoUpdate()) {
          draggedItem.setProperty("rotation", tentativeRotation);
          this._updateItemPositions(draggedItem, targetCol, targetRow, resolved.displacedPlacements);
        }
        result = {
          success: true,
          reason: "Swapped with existing items"
        };
      }
      this.fireDrop({
        draggedItem,
        sourceParent: frameParent ?? undefined,
        sourceParentKey: frameKey,
        sourceColumn: sourceCol,
        sourceRow: sourceRow,
        targetParent: frameParent ?? undefined,
        targetParentKey: frameKey,
        targetColumn: targetCol,
        targetRow: targetRow,
        occupyingItems: resolved.occupyingItems,
        displacedPlacements: committedPlacements,
        action: resolved.action,
        result,
        browserEvent: keyboardEvent
      });
      if (result.success) {
        this._focusItemRef(draggedItem);
        this._announce("CELLGRID_A11Y_DROPPED", draggedItem.getTitle() || draggedItem.getKey(), targetCol, targetRow);
      }
    },
    /**
     * Cancels both the keyboard-drag and keyboard-resize sessions and
     * discards any pending FLIP capture. Called from each grid-geometry
     * setter (`setColumns`/`setRows`/`setRotation`/`setCellWidth`/
     * `setCellHeight`/`setGap`) before applying the change because the
     * cached track sizes, drag state, and captured rectangles all become
     * invalid when grid dimensions change.
     */
    _cancelDragSession: function _cancelDragSession() {
      this._cancelKeyboardDrag();
      this._cancelKeyboardResize();
      this._cancelPointerResize();
      this._pendingFlip = undefined;
    },
    _cancelKeyboardDrag: function _cancelKeyboardDrag(keyboardEvent) {
      if (!this._keyboardDragState) return;
      const item = this._keyboardDragState.draggedItem;
      item.getDomRef()?.classList.remove("ui5MiscUtilCellGridCell--keyboardDragging");
      this._keyboardDragState = undefined;
      this._removeDropIndicator();

      // Fire dragEnd after state is cleared so consumer-side cleanup runs
      // against a clean drag state. Covers both Esc-cancel and the implicit
      // teardown inside _executeKeyboardDrop.
      this.fireDragEnd({
        draggedItem: item,
        browserEvent: keyboardEvent
      });
    },
    /**
     * Drops the current keyboard resize session and clears the indicator.
     * Silent: callers that represent a user gesture (e.g. `onsapescape`)
     * are responsible for announcing the cancellation via `_announce`.
     * The grid-geometry setters reach this via {@link _cancelDragSession}
     * and stay silent so screen-reader users don't hear "Resize cancelled"
     * as a side effect of a property change. Mirrors
     * {@link _cancelKeyboardDrag}.
     */
    _cancelKeyboardResize: function _cancelKeyboardResize() {
      if (!this._keyboardResizeState) return;
      this._keyboardResizeState = undefined;
      this._removeDropIndicator();
    },
    _executeKeyboardResizeCommit: function _executeKeyboardResizeCommit(keyboardEvent) {
      const state = this._keyboardResizeState;
      if (!state) return;
      const {
        item,
        proposedColSpan,
        proposedRowSpan
      } = state;
      this._keyboardResizeState = undefined;
      this._removeDropIndicator();
      this._commitResize(item, proposedColSpan, proposedRowSpan, keyboardEvent);
    },
    /**
     * Arrow-key step during a keyboard resize. The deltas arrive in screen
     * space, unfolded: `(1, 0)` is ArrowRight on any page in any rotation.
     * Spans are logical, so two translations happen here, the same pair the
     * pointer path applies. `resizeGrowthSigns` says which way the moving
     * edge travels on screen, so the arrow the user pressed grows or shrinks
     * accordingly; `_axesSwapped` says which logical span that screen axis
     * drives. Without the first a rotated grid grows away from the arrow;
     * without the second it grows the axis the arrow does not name.
     */
    _adjustKeyboardResize: function _adjustKeyboardResize(screenDeltaCol, screenDeltaRow) {
      const state = this._keyboardResizeState;
      if (!state) return;
      const growth = resizeGrowthSigns(this._getFrameOf(state.item).rotation, Localization.getRTL());
      const growDeltaX = screenDeltaCol * growth.x;
      const growDeltaY = screenDeltaRow * growth.y;
      const axesSwapped = this._axesSwapped(state.item);
      const dCol = axesSwapped ? growDeltaY : growDeltaX;
      const dRow = axesSwapped ? growDeltaX : growDeltaY;
      const newCol = Math.max(1, state.proposedColSpan + dCol);
      const newRow = Math.max(1, state.proposedRowSpan + dRow);
      const result = this._validateResize(state.item, newCol, newRow);
      if (!result.fits) {
        // Mirror pointer-drag behaviour: paint the indicator in "Blocked"
        // state at the current valid footprint so keyboard users get the
        // same visual feedback the mouse path provides while the cursor
        // sits on a blocked target. State is not advanced; Space commits
        // the last valid proposed spans, Escape cancels.
        const blockedVisual = this._visualSpansFor(state.item, state.proposedColSpan, state.proposedRowSpan);
        this._showDropIndicatorIn(this._getNestParentItem(state.item), state.item.getColumn(), state.item.getRow(), blockedVisual.columnSpan, blockedVisual.rowSpan, "Blocked", []);
        this._announce("CELLGRID_A11Y_RESIZE_BLOCKED");
        return;
      }
      state.proposedColSpan = newCol;
      state.proposedRowSpan = newRow;
      const visual = this._visualSpansFor(state.item, newCol, newRow);
      this._showDropIndicatorIn(this._getNestParentItem(state.item), state.item.getColumn(), state.item.getRow(), visual.columnSpan, visual.rowSpan, "Move", [], "CELLGRID_DROP_RESIZE");
      this._announce("CELLGRID_A11Y_RESIZE_CHANGED", newCol, newRow);
    },
    /**
     * Rotate the dragged item during keyboard DnD.
     * Updates tentative rotation and recalculates the indicator.
     */
    _rotateKeyboardDragItem: function _rotateKeyboardDragItem() {
      const state = this._keyboardDragState;
      if (!state) return;
      const newRotation = (state.tentativeRotation + 90) % 360;
      const newSpans = this._getSpansForRotation(state.draggedItem, newRotation);
      const frame = this._getFrameOf(state.draggedItem);

      // OOB check on the rotated logical footprint. Refuses rotation
      // entirely (no tentativeRotation advance, no indicator update) so the
      // user stays in the previous orientation. Checked in logical space:
      // under control rotation a logical overflow maps to a physical start
      // <= 0, which a check on the far physical edges would miss.
      if (state.indicatorCol + newSpans.columnSpan - 1 > frame.columns || state.indicatorRow + newSpans.rowSpan - 1 > frame.rows) {
        this._announce("CELLGRID_A11Y_ROTATE_BLOCKED");
        return;
      }
      state.tentativeRotation = newRotation;

      // Single uniform gate: `_resolveDropAction` folds in the swap-mode
      // branch (Single vs Multi) and `dropFilter`.
      let resolved = this._resolveDropAction(state.draggedItem, state.indicatorCol, state.indicatorRow, newSpans, frame.parent);

      // Rotation-specific NearestFit shift as a post-blocked fallback:
      // when neither a valid move nor a viable swap can commit at the
      // tentative position, nudge the indicator to a nearby empty cell
      // within `rotationNearestFitCap`. NearestFit-only by design;
      // Strict forbids silent repositioning.
      if (resolved.action === "Blocked" && this.getPlacementMode() === "NearestFit") {
        const shifted = findNearestFreePosition({
          columnSpan: newSpans.columnSpan,
          rowSpan: newSpans.rowSpan,
          sourceCol: state.indicatorCol,
          sourceRow: state.indicatorRow,
          maxColumns: frame.columns,
          maxRows: frame.rows,
          existingItems: frame.items,
          excludeIds: [state.draggedItem.getId()],
          // Cumulative offset from the item origin; a diagonal one falls back to Manhattan order.
          axisHint: {
            deltaCol: state.indicatorCol - state.draggedItem.getColumn(),
            deltaRow: state.indicatorRow - state.draggedItem.getRow()
          }
        });
        if (shifted && Math.abs(shifted.column - state.indicatorCol) + Math.abs(shifted.row - state.indicatorRow) <= rotationNearestFitCap(newSpans.columnSpan, newSpans.rowSpan)) {
          state.indicatorCol = shifted.column;
          state.indicatorRow = shifted.row;
          // Re-resolve at the shifted cell so `dropFilter` sees it.
          resolved = this._resolveDropAction(state.draggedItem, shifted.column, shifted.row, newSpans, frame.parent);
        }
      }
      state.indicatorAction = resolved.action;
      this._showDropIndicatorIn(frame.parent, state.indicatorCol, state.indicatorRow, newSpans.columnSpan, newSpans.rowSpan, state.indicatorAction, resolved.displacedPlacements);
      this._announce("CELLGRID_A11Y_ROTATED", state.draggedItem.getTitle() || state.draggedItem.getKey(), newRotation);
    },
    onsapescape: function _onsapescape(event) {
      if (this._pointerResizeState) {
        event.preventDefault();
        // Stop here, or an enclosing sap.m.Dialog closes on the same Escape.
        event.stopPropagation();
        this._cancelPointerResize();
        return;
      }
      if (this._keyboardResizeState) {
        event.preventDefault();
        event.stopPropagation();
        this._cancelKeyboardResize();
        this._announce("CELLGRID_A11Y_RESIZE_CANCELLED");
        return;
      }
      if (!this._keyboardDragState) return;
      event.preventDefault();
      event.stopPropagation();
      const item = this._keyboardDragState.draggedItem;
      this._cancelKeyboardDrag(event.originalEvent);
      this._focusItemRef(item);
      this._announce("CELLGRID_A11Y_DROP_CANCELLED");
    },
    onkeydown: function _onkeydown(event) {
      // Ctrl/Cmd/Alt+R are browser shortcuts (reload), and keys typed into a
      // nested control belong to that control.
      if (event.ctrlKey || event.metaKey || event.altKey || !this._isCellEvent(event)) return;
      if (event.key !== "r" && event.key !== "R") return;
      event.preventDefault();
      // Resize mode swallows R so the rotation shortcut cannot fire mid-gesture.
      if (this._keyboardResizeState) return;
      event.stopPropagation();
      if (this._keyboardDragState) {
        this._rotateKeyboardDragItem();
      } else {
        // No mouse-drag gate needed: browsers deliver no keydown during a native HTML5 drag.
        this._rotateItemInPlace(event);
      }
    },
    _rotateItemInPlace: function _rotateItemInPlace(event) {
      const item = this._getTabStopItem();
      if (!item) return;
      // The rotated footprint is checked against the frame the item lives
      // in, so a nested cell turns inside its container's inner grid.
      const frame = this._getFrameOf(item);
      const oldRotation = item.getRotation();
      const newRotation = (oldRotation + 90) % 360;
      const newSpans = this._getSpansForRotation(item, newRotation);
      const currentCol = item.getColumn();
      const currentRow = item.getRow();
      const collision = checkCollision(currentCol, currentRow, newSpans.columnSpan, newSpans.rowSpan, frame.columns, frame.rows, frame.items, item.getId());
      let newCol = currentCol;
      let newRow = currentRow;
      if (!collision.fits) {
        if (this.getPlacementMode() !== "NearestFit" || !item.getMovable()) {
          this._announce("CELLGRID_A11Y_ROTATE_BLOCKED");
          return;
        }
        const shifted = findNearestFreePosition({
          columnSpan: newSpans.columnSpan,
          rowSpan: newSpans.rowSpan,
          sourceCol: currentCol,
          sourceRow: currentRow,
          maxColumns: frame.columns,
          maxRows: frame.rows,
          existingItems: frame.items,
          excludeIds: [item.getId()]
        });
        if (!shifted || Math.abs(shifted.column - currentCol) + Math.abs(shifted.row - currentRow) > rotationNearestFitCap(newSpans.columnSpan, newSpans.rowSpan)) {
          this._announce("CELLGRID_A11Y_ROTATE_BLOCKED");
          return;
        }
        newCol = shifted.column;
        newRow = shifted.row;
      }
      const allowed = this.fireRotateRequested({
        item,
        oldRotation,
        newRotation,
        newColumn: newCol,
        newRow: newRow,
        browserEvent: event.originalEvent
      });
      if (!allowed) return;
      if (this.getDragDropAutoUpdate()) {
        item.setProperty("rotation", newRotation);
        if (newCol !== currentCol) item.setProperty("column", newCol);
        if (newRow !== currentRow) item.setProperty("row", newRow);
      }
      this._announce("CELLGRID_A11Y_ROTATED", item.getTitle() || item.getKey(), newRotation);
    },
    exit: function _exit() {
      this._domListenerController?.abort();
      this._domListenerController = undefined;
      this._pendingFlip = undefined;
      // Cancel any in-flight swap animations on items so they don't fire
      // on detached DOM during teardown.
      if (HAS_WEB_ANIMATIONS_API) {
        for (const item of this.getItems()) {
          const dom = item.getDomRef();
          if (!dom) continue;
          for (const anim of dom.getAnimations()) {
            if (anim.id === SWAP_ANIMATION_ID) anim.cancel();
          }
        }
      }
      this._cancelKeyboardDrag();
      this._cancelKeyboardResize();
      this._cancelPointerResize();
      this._removeDropIndicator();
      Control.prototype.exit.call(this);
    }
  });
  CellGrid._axisPitch = function _axisPitch(sizePx, span, gapPx) {
    if (!Number.isFinite(span) || span < 1 || !Number.isFinite(sizePx) || sizePx <= 0) {
      return null;
    }
    const track = (sizePx - (span - 1) * gapPx) / span;
    return track > 0 ? track + gapPx : sizePx / span;
  };
  /**
   * Axis-lock follows the user's visual movement. The dominant visual axis
   * grows; the other span stays. With axes swapped the visually-locked
   * dimension maps to the opposite logical span.
   */
  CellGrid._lockResizeAxis = function _lockResizeAxis(spans, start, axesSwapped, visualColDelta, visualRowDelta) {
    if (Math.abs(visualColDelta) >= Math.abs(visualRowDelta)) {
      return axesSwapped ? {
        colSpan: start.colSpan,
        rowSpan: spans.rowSpan
      } : {
        colSpan: spans.colSpan,
        rowSpan: start.rowSpan
      };
    }
    return axesSwapped ? {
      colSpan: spans.colSpan,
      rowSpan: start.rowSpan
    } : {
      colSpan: start.colSpan,
      rowSpan: spans.rowSpan
    };
  };
  CellGrid._updateResizeAxisClasses = function _updateResizeAxisClasses(cellNode, shiftKey, axesSwapped, colUnchanged, rowUnchanged) {
    if (!cellNode) return;
    const visualXLocked = axesSwapped ? colUnchanged : rowUnchanged;
    const visualYLocked = axesSwapped ? rowUnchanged : colUnchanged;
    cellNode.classList.toggle("ui5MiscUtilCellGridCell--resizeAxisX", shiftKey && visualXLocked);
    cellNode.classList.toggle("ui5MiscUtilCellGridCell--resizeAxisY", shiftKey && visualYLocked);
  };
  CellGrid._isGestureItemAlive = function _isGestureItemAlive(item) {
    return !item.isDestroyed() && item.getVisible() && item.getParent() !== null && item.getAncestorItems().every(a => a.getVisible());
  };
  /**
   * A frame's extent as rendered: its own columns and rows, transposed
   * when the frame rotates a quarter turn. Inner frames never rotate, so
   * for them this is the identity.
   */
  CellGrid._framePhysicalDimensions = function _framePhysicalDimensions(frame) {
    const isRotated = frame.rotation === 90 || frame.rotation === 270;
    return {
      cols: isRotated ? frame.rows : frame.columns,
      rows: isRotated ? frame.columns : frame.rows
    };
  };
  /**
   * The primary walk (away from the focused item, along the pressed axis)
   * and the cross-axis band to scan at each step, in physical coordinates.
   */
  CellGrid._navigationPlan = function _navigationPlan(phys, dims, deltaCol, deltaRow) {
    if (deltaRow !== 0) {
      return {
        primary: deltaRow > 0 ? phys.row + phys.rowSpan : phys.row - 1,
        limit: deltaRow > 0 ? dims.rows : 1,
        step: deltaRow,
        scanStart: phys.column,
        scanEnd: phys.column + phys.columnSpan - 1
      };
    }
    return {
      primary: deltaCol > 0 ? phys.column + phys.columnSpan : phys.column - 1,
      limit: deltaCol > 0 ? dims.cols : 1,
      step: deltaCol,
      scanStart: phys.row,
      scanEnd: phys.row + phys.rowSpan - 1
    };
  };
  /** Shift+Space with no other modifier; anything else is someone else's shortcut. */
  CellGrid._isPlainShiftSpace = function _isPlainShiftSpace(original) {
    return !!original?.shiftKey && !original.ctrlKey && !original.altKey && !original.metaKey;
  };
  /**
   * Whether a cross-frame drop is structurally impossible, independent of
   * occupancy: an atomic target cannot hold children, and a container
   * cannot be dropped into itself or one of its own descendants. The
   * cycle check shares `getAncestorItems` with the index build, so a
   * drop and a bound value cannot disagree about what a cycle is.
   */
  CellGrid._rejectsNest = function _rejectsNest(draggedItem, targetParent) {
    if (targetParent === null) return false;
    if (!targetParent.isContainer()) return true;
    // The commit writes the container's key; an empty one resolves back to
    // the root frame, so the drop would report `Nest` and not nest.
    if (!targetParent.getKey()) return true;
    return targetParent === draggedItem || targetParent.getAncestorItems().includes(draggedItem);
  };
  CellGrid.SWAP_ANIMATION_ID = SWAP_ANIMATION_ID;
  return CellGrid;
});
//# sourceMappingURL=CellGrid-dbg.js.map
