sap.ui.define(["sap/base/i18n/Localization", "sap/base/Log", "sap/ui/core/Control", "sap/ui/core/Element", "sap/ui/core/InvisibleMessage", "sap/ui/core/Lib", "sap/ui/core/library", "sap/ui/core/dnd/DragInfo", "sap/ui/core/dnd/DropInfo", "./CellGridRenderer", "./CellGridItem", "./CellGridHelper", "../GridDomUtils", "./NestIndex", "./FlipAnimator", "./CellGridDropIndicator", "./CellGridResizeController"], function (Localization, Log, Control, UI5Element, InvisibleMessage, Lib, sap_ui_core_library, DragInfo, DropInfo, __CellGridRenderer, __CellGridItem, ___CellGridHelper, ___GridDomUtils, ___NestIndex, ___FlipAnimator, ___CellGridDropIndicator, ___CellGridResizeController) {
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
  const readGridGeometry = ___GridDomUtils["readGridGeometry"];
  const syncSelectedKeyDom = ___GridDomUtils["syncSelectedKeyDom"];
  const toGridX = ___GridDomUtils["toGridX"];
  const buildNestIndex = ___NestIndex["buildNestIndex"];
  const rejectsNest = ___NestIndex["rejectsNest"];
  const FlipAnimator = ___FlipAnimator["FlipAnimator"];
  const SWAP_ANIMATION_ID = ___FlipAnimator["SWAP_ANIMATION_ID"];
  const CellGridDropIndicator = ___CellGridDropIndicator["CellGridDropIndicator"];
  const CellGridResizeController = ___CellGridResizeController["CellGridResizeController"];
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
   * drag-and-drop and two-tap touch move (`tapMoveEnabled`) with position
   * swapping, recursive nesting (pointer and keyboard), pointer/keyboard resize,
   * in-place `selectedKey` highlighting, and click-to-cell mapping.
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
   * `autoUpdate` defaults to `true`: a successful drop calls
   * `setColumn` / `setRow` (and the span counterparts on resize) imperatively.
   * With a TwoWay OData binding that triggers a PATCH before any server
   * confirmation. See
   * [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards) for the
   * server-confirmed pattern.
   *
   * @namespace ui5.misc.util.spatial.cellgrid
   * @since 0.1.0
   *
   * @example
   * // XML view usage
   * // <grid:CellGrid columns="5" rows="3" cellHeight="4rem" rotation="0">
   * //   <grid:CellGridItem key="HU1" column="1" row="1" columnSpan="2" rowSpan="1"
   * //     title="HU-001" state="occupied" />
   * // </grid:CellGrid>
   */
  const CellGrid = Control.extend("ui5.misc.util.spatial.cellgrid.CellGrid", {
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
          type: "ui5.misc.util.spatial.CornerShape",
          group: "Appearance",
          defaultValue: "Rounded"
        },
        /**
         * Alignment of the header text when the property-based header path is active
         * (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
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
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
         * `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
         * value in `minmax(0, …)` so when the container is smaller than the
         * intrinsic grid size, tracks shrink proportionally instead of
         * overflowing. This keeps the visual inside the CellGrid's own bounds.
         * If you need strict fixed widths that overflow a narrow container,
         * override the grid-template on the grid element with higher-specificity
         * CSS (`.myClass .ui5MiscUtilCellGrid__grid { grid-template-columns: ... }`) or
         * pass an already-`minmax()`-wrapped value; the renderer skips its
         * wrap when `minmax` or `fit-content` is already present.
         */
        cellWidth: {
          type: "ui5.misc.util.spatial.CSSGridTrack",
          group: "Dimension",
          defaultValue: "1fr"
        },
        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
         * `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
         * `cellWidth`.
         */
        cellHeight: {
          type: "ui5.misc.util.spatial.CSSGridTrack",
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
          type: "ui5.misc.util.spatial.Accent",
          group: "Appearance",
          defaultValue: "Grey"
        },
        /**
         * Rotation in degrees (`Rotation.None=0`, `Rotation.Quarter=90`,
         * `Rotation.Half=180`, `Rotation.ThreeQuarter=270`). At 90/270 degrees,
         * fixed `cellWidth`/`cellHeight` tracks swap to preserve slot aspect ratio
         * (flexible tracks stay on their CSS Grid axes); nested container
         * `innerColumns`/`innerRows` frames do not rotate.
         */
        rotation: {
          type: "ui5.misc.util.spatial.cellgrid.Rotation",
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
        /**
         * How many items may be displaced by a single swap-drop.
         * - `None` (default): swapping is disabled; drops onto occupied cells
         *   are blocked.
         * - `Single`: allows swap only when exactly one item is hit.
         * - `Multi`: permits any collision count.
         *
         * Only effective when `dragDropEnabled` is `true`. Cross-frame
         * exchanges (`"Nest"` / `"Unnest"`) always allow at most 1 occupant
         * regardless of `swapMode` (when `swapMode !== "None"`). See
         * `docs/controls/cellgrid.md` for the `Strict` vs `NearestFit`
         * semantics.
         */
        swapMode: {
          type: "ui5.misc.util.spatial.cellgrid.SwapMode",
          group: "Behavior",
          defaultValue: "None"
        },
        /**
         * How the grid resolves spatial conflicts during swap and rotation:
         * - `Strict`: operations only succeed if the item fits at its exact target position.
         * - `NearestFit` (default): if the target is blocked, searches for the nearest
         *   valid position by Manhattan distance. Swap moves the displaced item there;
         *   rotation repositions the rotating item itself (other items stay put),
         *   capped to a small radius to prevent surprising jumps. An item with
         *   `movable=false` is never repositioned; its rotation is blocked instead.
         *
         * When `swapMode` is `"None"`, `placementMode` applies only to
         * rotation. Cross-frame exchanges (`"Nest"` / `"Unnest"`) always use
         * exact fit and do not fall back to nearest-fit search.
         */
        placementMode: {
          type: "ui5.misc.util.spatial.cellgrid.PlacementMode",
          group: "Behavior",
          defaultValue: "NearestFit"
        },
        /**
         * Whether to show a preview indicator at the position where the
         * displaced item will land during a swap. Only effective when
         * `swapMode` is not `"None"`.
         *
         * The indicator text is resolved from the displaced `CellGridItem`'s
         * properties using the fallback chain:
         * `indicatorLabel` > `key` > `title` > empty string.
         *
         * @see ui5.misc.util.spatial.cellgrid.CellGridItem#getIndicatorLabel
         */
        showSwapDestination: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Key of the currently highlighted/selected item (matches
         * `CellGridItem.key`). Controlled-only: clicking or pressing a cell
         * fires `press` and does not update `selectedKey` automatically.
         * Updates the DOM in place without re-rendering the grid.
         */
        selectedKey: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Enables touch-friendly two-tap move mode when `dragDropEnabled` is
         * also `true`. First tap on a movable item picks it up (fires
         * `dragStart` and suppresses `press` on that movable item); second
         * tap on a destination cell places/swaps/nests it (fires
         * `dropRequested`, `drop`, `dragEnd`); tapping the picked item again
         * or pressing Escape cancels. Tapping a container cell as the
         * destination targets `(1, 1)` inside that container's inner grid.
         */
        tapMoveEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Whether to show a debug grid overlay visualizing all cell positions.
         * Applies to the root frame only (nested container inner grids do not
         * render a debug overlay).
         */
        showDebugGrid: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Whether the control writes item state automatically after a successful
         * gesture commit. When `true` (default), drop commits update `column` /
         * `row` (and `parentKey` / `rotation` when changed), keyboard rotation
         * commits update `rotation` (and `column` / `row` when `NearestFit`
         * shifts the item), and resize commits update `columnSpan` / `rowSpan`
         * on the item. When `false`, the control fires `drop` / `rotate`
         * / `resize` and leaves the write to the consumer (e.g. for
         * server-confirmed flows).
         *
         * Two-way bindings receive the position write synchronously on drop.
         * Server-confirmed flows should set this to `false` and commit from the
         * `drop` / `rotate` / `resize` event (or use
         * `dropRequested.preventDefault()` to veto). See
         * [Data binding hazards](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-binding-hazards).
         */
        autoUpdate: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Predicate that restricts which grid positions accept a drop.
         * Called during drag indicator movement and before drop execution.
         * Effective during drag-and-drop (`dragDropEnabled="true"`) and
         * during `NearestFit` keyboard rotation shifts
         * (`rotateEnabled="true"`); does not apply to resize gestures. Can
         * be bound declaratively in XML views (`dropFilter=".onDropFilter"`).
         *
         * Signature (`CellGridDropFilter`):
         * `(draggedItem, column, row, occupyingItems, displacedPlacements, targetParent) => boolean`.
         * Returns true to allow or false to block. When blocked, the
         * indicator shows "Blocked". For mouse drops the dropRequested
         * event still fires with `action: "Blocked"`; a blocked keyboard
         * drop only announces and keeps the drag active.
         *
         * `occupyingItems` lists the items already inside the drop
         * footprint; empty for a plain move, populated when a swap or
         * cross-frame exchange is on the table. `displacedPlacements` mirrors
         * the `dropRequested` event payload: planned destinations for each
         * displaced item when the resolved action is a `"Swap"` or a
         * cross-frame `"Nest"` / `"Unnest"` exchange, empty otherwise.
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
         * and the per-item `resizable` flag has no effect. Symmetric with
         * `dragDropEnabled`. Resize never swaps or displaces neighboring items;
         * colliding footprints are blocked.
         *
         * Effective resize requires this flag and the per-item `resizable` flag.
         */
        resizeEnabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Master switch for user-driven keyboard rotation (`R` key on a focused
         * cell or during a keyboard drag). When `false` (default), pressing `R`
         * does nothing, `aria-keyshortcuts="r"` is omitted, and per-item
         * `rotatable` has no effect. Symmetric with `dragDropEnabled` and
         * `resizeEnabled`.
         *
         * Effective rotation requires this flag and the per-item `rotatable` flag.
         */
        rotateEnabled: {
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
          type: "ui5.misc.util.spatial.cellgrid.CellGridItem",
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
         * Fired when a grid cell is clicked, tapped, or activated from the
         * keyboard (Enter, and Space when `dragDropEnabled` is `false`).
         * When the click lands on an item (including spanning or rotated
         * items), `column` and `row` report the item's logical anchor
         * (`item.getColumn()` / `item.getRow()`), matching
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
            /** The CellGridItem at this position, or `undefined` for empty-cell hits. */
            item: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /** The native browser event */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired when a drag operation begins (mouse drag-start, keyboard
         * pickup via Space, or tap-move first tap when `tapMoveEnabled` is
         * `true`). Call `preventDefault()` to block the drag from starting at
         * all. Useful for per-item or per-condition gating (e.g. read-only
         * items, locked model state) where letting the user begin a drag and
         * then rejecting at drop time would feel late.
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
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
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
             * (Space), or `MouseEvent`/`TouchEvent` for tap-move pickup.
             * Consumers narrowing on type should use `instanceof`.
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
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /**
             * The native event that ended the drag (same event types as
             * `dragStart`, or `undefined` on implicit-cancel paths).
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
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /**
             * The frame the dragged item came from, or `undefined` if
             * it was at root level before the drop. UI5 metadata cannot
             * express the absent case, so it is reported as `undefined`
             * rather than `null`.
             */
            sourceParent: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /**
             * Domain key of the frame the item came from, under the
             * same contract as `targetParentKey`.
             */
            sourceParentKey: {
              type: "string"
            },
            /**
             * The destination frame's container item, or `undefined`
             * for the root grid's frame. UI5 metadata cannot express
             * the absent case, so it is reported as `undefined` rather
             * than `null`. `targetColumn` / `targetRow` are interpreted
             * in this frame's coordinate space.
             */
            targetParent: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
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
            /**
             * Target rotation in degrees (`0`, `90`, `180`, or `270`). Equals
             * `draggedItem.getRotation()` for mouse and tap drops, or the
             * tentative rotation chosen via `R` during a keyboard drag.
             */
            targetRotation: {
              type: "ui5.misc.util.spatial.cellgrid.Rotation"
            },
            /** Items occupying the target area within the destination frame. */
            occupyingItems: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem[]"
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
              type: "ui5.misc.util.spatial.DropAction"
            },
            /**
             * Planned destinations for each displaced item when `action`
             * is `"Swap"`, or a `"Nest"` / `"Unnest"` onto a taken cell
             * that resolved as an exchange. Order matches
             * `occupyingItems`. Empty otherwise.
             */
            displacedPlacements: {
              type: "ui5.misc.util.spatial.cellgrid.DisplacementPlacement[]"
            },
            /**
             * The native event that originated this action (same event
             * types as `dragStart`).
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
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /**
             * The frame the dragged item came from, or `undefined` if
             * it was at root level before the drop. UI5 metadata cannot
             * express the absent case, so it is reported as `undefined`
             * rather than `null`.
             */
            sourceParent: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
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
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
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
            /**
             * Target rotation in degrees (`0`, `90`, `180`, or `270`). Equals
             * `draggedItem.getRotation()` for mouse and tap drops, or the
             * tentative rotation chosen via `R` during a keyboard drag.
             */
            targetRotation: {
              type: "ui5.misc.util.spatial.cellgrid.Rotation"
            },
            /** Items that occupied the target area within the destination frame. */
            occupyingItems: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem[]"
            },
            /**
             * Destinations applied to each displaced item when the drop
             * produced a swap or a cross-frame exchange. Order matches
             * `occupyingItems`. Empty otherwise.
             */
            displacedPlacements: {
              type: "ui5.misc.util.spatial.cellgrid.DisplacementPlacement[]"
            },
            /**
             * The outcome of the resolution. Mirrors the value passed
             * in `dropRequested`.
             */
            action: {
              type: "ui5.misc.util.spatial.DropAction"
            },
            /** The outcome of the drop */
            result: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridDragResult"
            },
            /**
             * The native event that originated this action (same event
             * types as `dragStart`).
             */
            browserEvent: {
              type: "object"
            }
          }
        },
        /**
         * Fired when a keyboard item rotation is requested (pressing `R` on a
         * focused item when `rotateEnabled` is `true` and `item.getRotatable()`
         * is `true`; rotation is keyboard-only and not available during an
         * HTML5 mouse drag). Call `preventDefault()` synchronously inside the
         * handler to deny the rotation.
         *
         * When not prevented and `autoUpdate` is `true`, the control
         * applies `newRotation` (and `newColumn` / `newRow` if `NearestFit`
         * shifted the item) directly, then fires `rotate`. When `autoUpdate`
         * is `false`, the consumer applies the update from `rotate` (or from
         * this handler).
         */
        rotateRequested: {
          allowPreventDefault: true,
          parameters: {
            /** The item being rotated */
            item: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /** Rotation before the change */
            oldRotation: {
              type: "ui5.misc.util.spatial.cellgrid.Rotation"
            },
            /** Requested new rotation */
            newRotation: {
              type: "ui5.misc.util.spatial.cellgrid.Rotation"
            },
            /** 1-based column before rotation */
            oldColumn: {
              type: "int"
            },
            /** 1-based row before rotation */
            oldRow: {
              type: "int"
            },
            /**
             * Target 1-based column after rotation. Equals `oldColumn`
             * unless `placementMode` is `NearestFit` and the rotated
             * footprint required a repositioning.
             */
            newColumn: {
              type: "int"
            },
            /**
             * Target 1-based row after rotation. Equals `oldRow`
             * unless `placementMode` is `NearestFit` and the rotated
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
         * Fired after a keyboard item rotation has been processed (either
         * auto-applied by the control when `autoUpdate` is `true`, or left
         * to the consumer when `autoUpdate` is `false`). Does not fire when
         * `rotateRequested` was prevented or the rotation was blocked.
         */
        rotate: {
          parameters: {
            /** The rotated item */
            item: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /** Rotation before the change */
            oldRotation: {
              type: "ui5.misc.util.spatial.cellgrid.Rotation"
            },
            /** New rotation (already applied on the item when `autoUpdate` is `true`) */
            newRotation: {
              type: "ui5.misc.util.spatial.cellgrid.Rotation"
            },
            /** 1-based column before rotation */
            oldColumn: {
              type: "int"
            },
            /** 1-based row before rotation */
            oldRow: {
              type: "int"
            },
            /** New 1-based column (already applied on the item when `autoUpdate` is `true`) */
            newColumn: {
              type: "int"
            },
            /** New 1-based row (already applied on the item when `autoUpdate` is `true`) */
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
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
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
         * control, or left to the consumer when `autoUpdate` is
         * `false`). Does not fire when `resizeRequested` was prevented or the
         * gesture was blocked.
         */
        resize: {
          parameters: {
            /** The resized item */
            item: {
              type: "ui5.misc.util.spatial.cellgrid.CellGridItem"
            },
            /** Column span before the resize */
            oldColumnSpan: {
              type: "int"
            },
            /** Row span before the resize */
            oldRowSpan: {
              type: "int"
            },
            /** New column span (already applied on the item when `autoUpdate` is `true`) */
            newColumnSpan: {
              type: "int"
            },
            /** New row span (already applied on the item when `autoUpdate` is `true`) */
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
      this._dndConfigured = false;
      this._focusedItem = null;
      this._domListenerController = undefined;
      this._keyboardDragState = undefined;
      this._keyboardResizeState = undefined;
      this._pointerResizeState = undefined;
      this._tapMoveItem = undefined;
      this._renderEpoch = 0;
      this._flipAnimator = new FlipAnimator(() => this.getItems());
      this._dropIndicator = new CellGridDropIndicator({
        getGridDomRef: () => this._getGridDomRef(),
        getOverlayDomRef: () => this.getDomRef("indicatorOverlay"),
        getIndicatorDomRef: () => this.getDomRef("dropIndicator"),
        getColumns: () => this.getColumns(),
        getRows: () => this.getRows(),
        getRotation: () => this.getRotation(),
        getShowSwapDestination: () => this.getShowSwapDestination(),
        getFrame: parent => this._getFrame(parent),
        getResourceBundle: () => this._getResourceBundle()
      });
      this._resizeController = new CellGridResizeController({
        getPointerState: () => this._pointerResizeState,
        setPointerState: state => {
          this._pointerResizeState = state;
        },
        getKeyboardState: () => this._keyboardResizeState,
        setKeyboardState: state => {
          this._keyboardResizeState = state;
        },
        isGestureItemAlive: item => CellGrid._isGestureItemAlive(item),
        getResizeEnabled: () => this.getResizeEnabled(),
        getAutoUpdate: () => this.getAutoUpdate(),
        getGridDomRef: () => this._getGridDomRef(),
        getDomListenerSignal: () => this._domListenerController?.signal,
        getItemById: id => this._getItemById(id),
        getNestParentItem: item => this._getNestParentItem(item),
        getFrameOf: item => this._getFrameOf(item),
        readGridTracks: domRef => this._readGridTracks(domRef),
        axesSwapped: item => this._axesSwapped(item),
        visualSpansFor: (item, colSpan, rowSpan) => this._visualSpansFor(item, colSpan, rowSpan),
        showDropIndicatorIn: (p, c, r, cs, rs, a, d, lk) => this._showDropIndicatorIn(p, c, r, cs, rs, a, d, lk),
        removeDropIndicator: () => this._removeDropIndicator(),
        fireResizeRequested: params => this.fireResizeRequested(params),
        fireResize: params => {
          this.fireResize(params);
        },
        announce: (key, ...args) => this._announce(key, ...args),
        cancelKeyboardDrag: () => this._cancelKeyboardDrag(),
        cancelTapMove: () => this._cancelTapMove()
      });
      // Register UI5 event delegates so the framework dispatches
      // onBeforeRendering / onAfterRendering to each collaborator automatically.
      this.addEventDelegate(this._dropIndicator, this._dropIndicator);
      this.addEventDelegate(this._flipAnimator, this._flipAnimator);
      this.addEventDelegate(this._resizeController, this._resizeController);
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
     * Reports the bordered shell's bounding rect as the drop area for
     * `sap.ui.core.dnd.DragAndDrop` rather than the outer wrapper (which
     * includes the title/subtitle header band). The framework's full-box
     * `.sapUiDnDIndicator` overlay is suppressed via
     * `dragSession.setIndicatorConfig({ display: "none" })` in favor of
     * `CellGrid`'s own cell-level footprint and swap indicators; this hook
     * keeps the framework's drop-zone geometry aligned with the shell.
     *
     * Falls back to the root rect if the shell node cannot be resolved. Only
     * called by `sap.ui.core.dnd.DragAndDrop` during a drag, when the DOM is
     * rendered.
     *
     * @returns Drop-area rectangle in viewport coordinates.
     * @internal
     */
    getDropAreaRect: function _getDropAreaRect() {
      return (this.getDomRef("shell") ?? this.getDomRef()).getBoundingClientRect();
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
      return cellEl ? this._getItemById(cellEl.id) ?? undefined : undefined;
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
      return buildNestIndex(this.getItems(), this.getKey());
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
        Log.warning(`CellGrid: '${name}' value ${value} is below 1. Clamping to 1.`, undefined, "ui5.misc.util.spatial.cellgrid.CellGrid");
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
     * Updates `selectedKey` in place without invalidating the control.
     * Toggles `.ui5MiscUtilCellGridCell--selected` and `aria-current="true"`
     * on matching item cells directly so scan / pick-by-light highlights
     * avoid a full grid re-render.
     */
    setSelectedKey: function _setSelectedKey(selectedKey) {
      const nextValue = selectedKey ?? "";
      const previousValue = this.getSelectedKey();
      if (previousValue === nextValue) return this;
      this.setProperty("selectedKey", nextValue, true);
      if (!this.getDomRef()) return this;
      syncSelectedKeyDom(this.getItems(), previousValue, nextValue, "ui5MiscUtilCellGridCell--selected");
      return this;
    },
    /**
     * Enables or disables two-tap move mode. Disabling cancels any in-flight
     * tap-move pickup.
     */
    setTapMoveEnabled: function _setTapMoveEnabled(value) {
      if (!value && this._tapMoveItem) {
        this._cancelTapMove();
      }
      this.setProperty("tapMoveEnabled", value, true);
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
     * calling `setColumnSpan`). Operates on the root frame only (not nested
     * container inner grids).
     *
     * @param column - 1-based target column
     * @param row - 1-based target row
     * @param columnSpan - Number of columns the rectangle spans. For an item
     *                     with per-item rotation (`90` / `270`), pass
     *                     `item.getEffectiveSpans().columnSpan` so the check
     *                     matches the item's rendered footprint.
     * @param rowSpan - Number of rows the rectangle spans. Same rotation caveat
     *                  as `columnSpan`.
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
     * `CellGridDropIndicator` / `_showDropIndicatorIn` and `checkPlacement`
     * both expect post-item-rotation spans; both pointer and keyboard resize
     * paths route through this helper so the rotation translation lives in one
     * place.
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
     * Validates a proposed resize for `item`. Delegates to
     * `CellGridResizeController#validateResize` (using `checkCollision` on the
     * item's frame, supporting nested inner frames) with the item itself
     * excluded from the scan, rejecting spans below the 1x1 floor.
     *
     * Caller passes _logical_ spans (the values that will be written to
     * `setColumnSpan` / `setRowSpan`); the helper handles the rotation
     * translation internally.
     *
     * @internal Exposed for unit tests.
     */
    _validateResize: function _validateResize(item, newColSpan, newRowSpan) {
      return this._resizeController.validateResize(item, newColSpan, newRowSpan);
    },
    /** @internal Exposed for unit tests. */_onResizePointerDown: function _onResizePointerDown(event, grip) {
      this._resizeController.onPointerDown(event, grip);
    },
    /** @internal Exposed for unit tests. */_onResizePointerMove: function _onResizePointerMove(event, item) {
      this._resizeController.onPointerMove(event, item);
    },
    /** @internal Exposed for unit tests. */_onResizePointerUp: function _onResizePointerUp(event, item) {
      this._resizeController.onPointerUp(event, item);
    },
    _cancelPointerResize: function _cancelPointerResize() {
      this._resizeController.cancelPointerResize();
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
     * item should go instead. Operates on the root frame only (not nested
     * container inner grids). `placementMode` does NOT apply here: setter-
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
    _pruneStaleGesturesBeforeRender: function _pruneStaleGesturesBeforeRender() {
      const dragState = this._keyboardDragState;
      if (dragState && (!CellGrid._isGestureItemAlive(dragState.draggedItem) || !dragState.draggedItem.getMovable() || !this.getDragDropEnabled() || dragState.targetParent != null && (!CellGrid._isGestureItemAlive(dragState.targetParent) || !dragState.targetParent.isContainer()))) {
        this._cancelKeyboardDrag();
      }
      if (this._tapMoveItem && (!CellGrid._isGestureItemAlive(this._tapMoveItem) || !this._tapMoveItem.getMovable() || !this.getDragDropEnabled() || !this.getTapMoveEnabled())) {
        this._cancelTapMove();
      }
    },
    onBeforeRendering: function _onBeforeRendering() {
      // A keyboard/tap gesture whose enabling flags were switched off mid-gesture
      // cannot commit any more; end it instead of leaving it to a later Space/tap.
      this._pruneStaleGesturesBeforeRender();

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
          // Suppress the framework's full-box `.sapUiDnDIndicator` overlay:
          // CellGrid renders its own cell-level footprint & swap indicators,
          // and OpenUI5's `On` indicator uses an opaque background in HCB
          // and Horizon Dark (1.154+) that otherwise occludes all cells.
          dropInfo.attachDragEnter(event => {
            event.getParameter("dragSession")?.setIndicatorConfig?.({
              display: "none"
            });
          });
          dropInfo.attachDragOver(event => this._onDragOver(event));
          dropInfo.attachDrop(event => this._onDrop(event));
          this.addDragDropConfig(dropInfo);
        }
        this._dndConfigured = shouldEnable;
      }
    },
    onAfterRendering: function _onAfterRendering() {
      this._renderEpoch++;
      // Drop the focus reference when its item is not in the rendered DOM:
      // destroyed, removed from the aggregation, no longer visible, or a
      // still-visible nested child whose container stopped rendering.
      if (this._focusedItem && !this._focusedItem.getDomRef()) {
        this._focusedItem = null;
      }
      this._applyTabStop();

      // apiVersion 4 patches DOM in place; abort prior listeners to avoid
      // accumulation. The resize delegate's own `onAfterRendering` runs
      // immediately after this hook and attaches its delegated `pointerdown`
      // listener against the fresh AbortSignal.
      this._domListenerController?.abort();
      this._domListenerController = new AbortController();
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
     * Repaints the indicator for an active keyboard drag or tap-move
     * (`_tapMoveItem`); keyboard resize is handled separately. The renderer
     * emits cells and the indicator with no gesture feedback, so a render
     * mid-gesture (a bound property update, say) would otherwise hide it while
     * the gesture is still running.
     */
    _repaintKeyboardGesture: function _repaintKeyboardGesture() {
      const dragState = this._keyboardDragState;
      if (dragState) {
        dragState.draggedItem.getDomRef()?.classList.add("ui5MiscUtilCellGridCell--keyboardDragging");
        const spans = this._getSpansForRotation(dragState.draggedItem, dragState.tentativeRotation);
        const dragFrameParent = dragState.targetParent ?? null;
        const resolved = this._resolveDropAction(dragState.draggedItem, dragState.indicatorCol, dragState.indicatorRow, spans, dragFrameParent);
        dragState.indicatorAction = resolved.action;
        this._showDropIndicatorIn(dragFrameParent, dragState.indicatorCol, dragState.indicatorRow, spans.columnSpan, spans.rowSpan, dragState.indicatorAction, resolved.displacedPlacements);
      }
      if (this._tapMoveItem) {
        this._tapMoveItem.getDomRef()?.classList.add("ui5MiscUtilCellGridCell--tapPicked");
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
     * Press payload (matches `spatial/basiccellgrid/BasicCellGrid`):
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
    _getValidTapTarget: function _getValidTapTarget(event) {
      if (event.isMarked?.()) return null;
      const gridRef = this._getGridDomRef();
      const target = event.target ?? null;
      if (!gridRef || !target || !gridRef.contains(target)) return null;
      if (target.closest("[data-cellgrid-resize-grip]")) return null;
      if ((window.getSelection()?.toString().length ?? 0) > 0) return null;
      return {
        gridRef,
        target
      };
    },
    ontap: function _ontap(event) {
      const valid = this._getValidTapTarget(event);
      if (!valid) return;
      const {
        gridRef,
        target
      } = valid;
      const nativeEvent = event.originalEvent ?? event;
      const hitItem = this._itemFromEventTarget(target);

      // Two-tap touch move mode: first tap picks up a movable item; second tap
      // places/swaps/nests at the tapped cell (or cancels if tapping the same item).
      if (this._handleTapMove(gridRef, hitItem, event, nativeEvent)) {
        return;
      }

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
     * Handles a tap when `tapMoveEnabled` and `dragDropEnabled` are active.
     * Returns `true` when the tap was consumed by pickup, placement, or cancel.
     */
    _handleTapMove: function _handleTapMove(gridRef, hitItem, event, nativeEvent) {
      if (!this.getTapMoveEnabled() || !this.getDragDropEnabled()) return false;
      const picked = this._tapMoveItem;
      if (!picked) {
        if (!hitItem || !hitItem.getMovable()) return false;
        return this._beginTapMove(hitItem, event, nativeEvent);
      }
      event.setMarked?.();
      if (hitItem === picked) {
        this._cancelTapMove(nativeEvent);
        this._announce("CELLGRID_A11Y_DROP_CANCELLED");
        return true;
      }
      const target = this._resolveTapMoveTarget(gridRef, picked, hitItem, event);
      if (!target) {
        this._cancelTapMove(nativeEvent);
        return true;
      }
      this._commitTapMove(picked, target.parent, target.column, target.row, nativeEvent);
      return true;
    },
    _beginTapMove: function _beginTapMove(item, event, nativeEvent) {
      const allowed = this.fireDragStart({
        draggedItem: item,
        sourceColumn: item.getColumn(),
        sourceRow: item.getRow(),
        browserEvent: nativeEvent
      });
      if (!allowed) return false;
      event.setMarked?.();
      this._tapMoveItem = item;
      item.getDomRef()?.classList.add("ui5MiscUtilCellGridCell--tapPicked");
      this._announce("CELLGRID_A11Y_PICKED_UP", item.getTitle() || item.getKey(), item.getColumn(), item.getRow());
      return true;
    },
    _resolveTapMoveTarget: function _resolveTapMoveTarget(gridRef, picked, hitItem, event) {
      if (hitItem) {
        // Tapping a container cell nests into its inner frame (1,1) unless
        // nesting into it is rejected (cycle / keyless).
        if (hitItem.isContainer() && !CellGrid._rejectsNest(picked, hitItem)) {
          return {
            parent: hitItem,
            column: 1,
            row: 1
          };
        }
        return {
          parent: this._getNestParentItem(hitItem),
          column: hitItem.getColumn(),
          row: hitItem.getRow()
        };
      }
      const {
        clientX,
        clientY
      } = event;
      if (clientX === undefined || clientY === undefined) return null;
      const frameCell = this._pointToFrameCell(clientX, clientY, undefined, picked);
      if (frameCell?.inTracks) {
        return {
          parent: frameCell.parent,
          column: frameCell.column,
          row: frameCell.row
        };
      }
      const pos = this._pixelToLogical(gridRef, clientX, clientY);
      return pos.inTracks ? {
        parent: null,
        column: pos.column,
        row: pos.row
      } : null;
    },
    _commitTapMove: function _commitTapMove(draggedItem, targetParent, targetCol, targetRow, browserEvent) {
      const sourceParent = this._getNestParentItem(draggedItem);
      const sourceCol = draggedItem.getColumn();
      const sourceRow = draggedItem.getRow();
      const draggedSpans = draggedItem.getEffectiveSpans();
      const resolved = this._resolveDropAction(draggedItem, targetCol, targetRow, draggedSpans, targetParent);
      const allowed = this.fireDropRequested({
        draggedItem,
        sourceParent: sourceParent ?? undefined,
        sourceParentKey: this._frameKey(sourceParent),
        targetParent: targetParent ?? undefined,
        targetParentKey: this._frameKey(targetParent),
        targetColumn: targetCol,
        targetRow: targetRow,
        targetRotation: draggedItem.getRotation(),
        occupyingItems: resolved.occupyingItems,
        action: resolved.action,
        displacedPlacements: resolved.displacedPlacements,
        browserEvent
      });
      this._clearTapMoveState(draggedItem);
      const {
        result,
        committedPlacements
      } = !allowed ? {
        result: {
          success: false,
          reason: "Denied by consumer"
        },
        committedPlacements: []
      } : this._commitDrop(draggedItem, resolved, targetCol, targetRow);
      this.fireDrop({
        draggedItem,
        sourceParent: sourceParent ?? undefined,
        sourceParentKey: this._frameKey(sourceParent),
        sourceColumn: sourceCol,
        sourceRow: sourceRow,
        targetParent: targetParent ?? undefined,
        targetParentKey: this._frameKey(targetParent),
        targetColumn: targetCol,
        targetRow: targetRow,
        targetRotation: draggedItem.getRotation(),
        occupyingItems: resolved.occupyingItems,
        displacedPlacements: committedPlacements,
        action: resolved.action,
        result,
        browserEvent
      });
      this.fireDragEnd({
        draggedItem,
        browserEvent
      });
      if (result.success) {
        this._announce("CELLGRID_A11Y_DROPPED", draggedItem.getTitle() || draggedItem.getKey(), targetCol, targetRow);
      } else {
        this._announce("CELLGRID_A11Y_INDICATOR_BLOCKED", targetCol, targetRow);
      }
    },
    _clearTapMoveState: function _clearTapMoveState(item) {
      item.getDomRef()?.classList.remove("ui5MiscUtilCellGridCell--tapPicked");
      this._tapMoveItem = undefined;
    },
    _cancelTapMove: function _cancelTapMove(browserEvent) {
      const item = this._tapMoveItem;
      if (!item) return;
      this._clearTapMoveState(item);
      this.fireDragEnd({
        draggedItem: item,
        browserEvent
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
      return readGridGeometry(domRef);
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
      const x = toGridX(clientX, rect, t);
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
      this._cancelTapMove(browserEvent);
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
      dragSession.setComplexData("cellGridTracksEpoch", this._renderEpoch);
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
        dragSession.setComplexData?.("cellGridLastHover", undefined);
        this._removeDropIndicator();
        return;
      }
      const {
        targetParent,
        targetCol,
        targetRow
      } = cell;

      // Short-circuit repeated dragover ticks over the same (frame, col, row)
      // within the same render epoch so 1px pointer jitter does not re-run
      // collision/backtracking, consumer dropFilter, and indicator DOM writes
      // on every frame. If a mid-drag re-render occurred (e.g. WebSocket or
      // OData push), `_renderEpoch` advances and forces a fresh repaint.
      const lastHover = dragSession.getComplexData("cellGridLastHover");
      if (lastHover && lastHover.renderEpoch === this._renderEpoch && lastHover.targetParent === targetParent && lastHover.targetCol === targetCol && lastHover.targetRow === targetRow) {
        return;
      }
      dragSession.setComplexData?.("cellGridLastHover", {
        targetParent,
        targetCol,
        targetRow,
        renderEpoch: this._renderEpoch
      });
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
      this._dropIndicator.showIn(frameParent, column, row, columnSpan, rowSpan, action, displacedPlacements, labelKey);
    },
    _removeDropIndicator: function _removeDropIndicator() {
      this._dropIndicator.remove();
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
        sourceParent: sourceParent ?? undefined,
        sourceParentKey: this._frameKey(sourceParent),
        targetParent: resolved.targetParent ?? undefined,
        targetParentKey: this._frameKey(resolved.targetParent),
        targetColumn: targetCol,
        targetRow: targetRow,
        targetRotation: draggedControl.getRotation(),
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
          targetRotation: draggedControl.getRotation(),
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
        targetRotation: draggedControl.getRotation(),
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
    _pointToFrameCell: function _pointToFrameCell(clientX, clientY, cachedTracks, draggedItem, innerTracksCache) {
      const hit = this._findFrameAt(clientX, clientY, draggedItem);
      return this._pointInFrame(hit?.parent ?? null, clientX, clientY, cachedTracks, hit?.gridEl ?? null, innerTracksCache);
    },
    /** The element a frame renders into: the root grid, or a container's inner grid. */_frameGridEl: function _frameGridEl(parent) {
      if (!parent) return this._getGridDomRef();
      return parent.getDomRef("inner") ?? null;
    },
    /**
     * Maps a client point into `parent`'s coordinate frame, falling back to
     * the root grid when the frame has no element. `gridEl` short-circuits
     * the lookup for a caller that already resolved it.
     */
    _pointInFrame: function _pointInFrame(parent, clientX, clientY, cachedTracks, gridEl, innerTracksCache) {
      const el = gridEl ?? this._frameGridEl(parent) ?? this._getGridDomRef();
      if (!el) return null;
      let frameTracks = cachedTracks;
      if (parent) {
        frameTracks = innerTracksCache?.get(parent);
        if (!frameTracks) {
          frameTracks = this._readGridTracks(el);
          innerTracksCache?.set(parent, frameTracks);
        }
      }
      const pos = parent ? this._pixelToLogical(el, clientX, clientY, frameTracks, {
        columns: parent.getInnerColumns(),
        rows: parent.getInnerRows()
      }) : this._pixelToLogical(el, clientX, clientY, frameTracks);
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
      const tracksEpoch = dragSession.getComplexData("cellGridTracksEpoch");
      const tracksStale = tracksEpoch !== undefined && tracksEpoch !== this._renderEpoch;
      let cachedTracks = tracksStale ? undefined : dragSession.getComplexData("cellGridGridTracks");
      if (tracksStale) {
        const gridRef = this._getGridDomRef();
        if (gridRef) {
          cachedTracks = this._readGridTracks(gridRef);
          dragSession.setComplexData?.("cellGridGridTracks", cachedTracks);
          dragSession.setComplexData?.("cellGridTracksEpoch", this._renderEpoch);
        }
        dragSession.setComplexData?.("cellGridInnerTracks", undefined);
      }
      let innerTracksCache = dragSession.getComplexData("cellGridInnerTracks");
      if (!innerTracksCache) {
        innerTracksCache = new Map();
        dragSession.setComplexData?.("cellGridInnerTracks", innerTracksCache);
      }
      const dropPos = this._pointToFrameCell(browserEvent.clientX, browserEvent.clientY, cachedTracks, draggedControl, innerTracksCache);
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
     * Applies a resolved drop, honouring `autoUpdate`: with it off
     * the control writes nothing and the consumer commits from the `drop`
     * event. Returns the outcome to report and the placements actually
     * committed (non-empty for swaps and cross-frame `"Nest"` / `"Unnest"`
     * exchanges, empty otherwise).
     */
    _commitDrop: function _commitDrop(draggedControl, resolved, targetCol, targetRow) {
      const autoUpdate = this.getAutoUpdate();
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
     * follow, and `FlipAnimator#onAfterRendering` then consumes and clears the
     * capture.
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
    _shouldAnimateSwap: function _shouldAnimateSwap() {
      return this._flipAnimator.shouldAnimate();
    },
    _captureFlipPositions: function _captureFlipPositions(items) {
      this._flipAnimator.capture(items);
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
        event.setMarked?.();
        this._executeKeyboardResizeCommit(keyboardEvent);
        return;
      }
      if (!this.getDragDropEnabled()) {
        this.onsapenter(event);
        return;
      }

      // Space toggles: pick up if idle, drop if dragging
      if (this._keyboardDragState) {
        event.setMarked?.();
        this._executeKeyboardDrop(keyboardEvent);
        return;
      }
      const item = this._getTabStopItem();
      if (!item || !item.getMovable()) return;
      event.setMarked?.();
      this._beginKeyboardDrag(item, keyboardEvent);
    },
    /**
     * Picks `item` up for a keyboard drag: opens the drag session at the
     * item's own cell, paints the indicator there, and announces the pickup.
     * No-op when the consumer vetoes `dragStart`.
     */
    _beginKeyboardDrag: function _beginKeyboardDrag(item, keyboardEvent) {
      this._cancelTapMove(keyboardEvent);
      const allowed = this.fireDragStart({
        draggedItem: item,
        sourceColumn: item.getColumn(),
        sourceRow: item.getRow(),
        browserEvent: keyboardEvent
      });
      if (!allowed) return;
      const targetParent = this._getNestParentItem(item);
      this._keyboardDragState = {
        draggedItem: item,
        targetParent,
        indicatorCol: item.getColumn(),
        indicatorRow: item.getRow(),
        indicatorAction: "Move",
        tentativeRotation: item.getRotation()
      };
      const spans = item.getEffectiveSpans();
      this._showDropIndicatorIn(targetParent, item.getColumn(), item.getRow(), spans.columnSpan, spans.rowSpan, "Move", []);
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
        event.setMarked?.();
        this._executeKeyboardResizeCommit(original);
        return;
      }
      const item = this._getTabStopItem();
      if (!item) return;
      if (!item.getResizable()) return;
      event.setMarked?.();
      this._enterKeyboardResize(item);
    },
    /** Opens keyboard resize mode on the focused item and announces it. */_enterKeyboardResize: function _enterKeyboardResize(item) {
      this._resizeController.enterKeyboardResize(item);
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
     * In `Strict` mode, a literal anchor swap to the dragged item's source
     * position is tried first; for multi-span occupants, shifted anchors whose
     * footprint still contains the source cell are also allowed. In
     * `NearestFit` mode the nearest collision-free position by Manhattan
     * distance from the source is returned.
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
      } else if (this.getSwapMode() !== "None" && collision.occupyingItems.length >= 1) {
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
        itemKey: occupant.getKey(),
        column: draggedItem.getColumn(),
        row: draggedItem.getRow(),
        parent: sourceFrame.parent,
        parentKey: this._frameKey(sourceFrame.parent)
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
          itemKey: occItem.getKey(),
          column: swapPos.column,
          row: swapPos.row,
          parent: frame.parent,
          parentKey: this._frameKey(frame.parent)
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
      const parentKey = this._frameKey(frame.parent);
      return placements?.map(p => ({
        ...p,
        itemKey: p.item.getKey(),
        parent: frame.parent,
        parentKey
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
      const frame = this._getFrame(state.targetParent);
      const draggedSpans = this._getSpansForRotation(draggedItem, state.tentativeRotation);
      const currentPhys = rotateCoordinates(state.indicatorCol, state.indicatorRow, draggedSpans.columnSpan, draggedSpans.rowSpan, frame.columns, frame.rows, frame.rotation);
      const newPhysCol = currentPhys.column + physDeltaCol;
      const newPhysRow = currentPhys.row + physDeltaRow;
      const dims = CellGrid._framePhysicalDimensions(frame);
      if (newPhysCol < 1 || newPhysCol + currentPhys.columnSpan - 1 > dims.cols) return;
      if (newPhysRow < 1 || newPhysRow + currentPhys.rowSpan - 1 > dims.rows) return;
      const logical = mapPhysicalToLogical(newPhysCol, newPhysRow, frame.columns, frame.rows, frame.rotation, draggedSpans.columnSpan, draggedSpans.rowSpan);
      this._updateKeyboardDragTarget(state, state.targetParent, logical.column, logical.row);
    },
    /**
     * Steps the active keyboard drag into a container occupying the indicator's
     * current footprint (WCAG 2.1.1 keyboard-accessible nesting).
     */
    _enterKeyboardNestTarget: function _enterKeyboardNestTarget() {
      const state = this._keyboardDragState;
      if (!state) return false;
      const draggedSpans = this._getSpansForRotation(state.draggedItem, state.tentativeRotation);
      const frame = this._getFrame(state.targetParent);
      const {
        occupyingItems
      } = checkCollision(state.indicatorCol, state.indicatorRow, draggedSpans.columnSpan, draggedSpans.rowSpan, frame.columns, frame.rows, frame.items, state.draggedItem.getId());
      const container = occupyingItems.find(item => item.isContainer() && !CellGrid._rejectsNest(state.draggedItem, item));
      if (!container) return false;
      this._updateKeyboardDragTarget(state, container, 1, 1);
      return true;
    },
    /**
     * Steps the active keyboard drag out of its current nested container frame
     * into the enclosing parent frame (WCAG 2.1.1 keyboard-accessible unnesting).
     */
    _exitKeyboardNestFrame: function _exitKeyboardNestFrame() {
      const state = this._keyboardDragState;
      if (!state || !state.targetParent) return false;
      const leavingContainer = state.targetParent;
      const outerParent = this._getNestParentItem(leavingContainer);
      const outerFrame = this._getFrame(outerParent);
      const draggedSpans = this._getSpansForRotation(state.draggedItem, state.tentativeRotation);
      const col = Math.max(1, Math.min(leavingContainer.getColumn(), outerFrame.columns - draggedSpans.columnSpan + 1));
      const row = Math.max(1, Math.min(leavingContainer.getRow(), outerFrame.rows - draggedSpans.rowSpan + 1));
      this._updateKeyboardDragTarget(state, outerParent, col, row);
      return true;
    },
    _updateKeyboardDragTarget: function _updateKeyboardDragTarget(state, targetParent, col, row) {
      state.targetParent = targetParent;
      state.indicatorCol = col;
      state.indicatorRow = row;
      const draggedSpans = this._getSpansForRotation(state.draggedItem, state.tentativeRotation);
      const resolved = this._resolveDropAction(state.draggedItem, col, row, draggedSpans, targetParent);
      state.indicatorAction = resolved.action;
      this._showDropIndicatorIn(targetParent, col, row, draggedSpans.columnSpan, draggedSpans.rowSpan, state.indicatorAction, resolved.displacedPlacements);
      this._announceKeyboardIndicator(state.indicatorAction, targetParent, col, row, resolved.occupyingItems);
    },
    _announceKeyboardIndicator: function _announceKeyboardIndicator(action, targetParent, col, row, occupyingItems) {
      if (action === "Swap" && occupyingItems[0]) {
        this._announce("CELLGRID_A11Y_INDICATOR_SWAP", col, row, occupyingItems[0].getTitle() || occupyingItems[0].getKey());
        return;
      }
      if (action === "Nest" && targetParent) {
        this._announce("CELLGRID_A11Y_INDICATOR_NEST", targetParent.getTitle() || targetParent.getKey(), col, row);
        return;
      }
      if (action === "Unnest") {
        this._announce("CELLGRID_A11Y_INDICATOR_UNNEST", col, row);
        return;
      }
      const announceKey = action === "Move" ? "CELLGRID_A11Y_INDICATOR_MOVE" : "CELLGRID_A11Y_INDICATOR_BLOCKED";
      this._announce(announceKey, col, row);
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
      if (this._keyboardResizeState) return;
      if (this._keyboardDragState) {
        if (this._enterKeyboardNestTarget()) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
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
      const sourceParent = this._getNestParentItem(draggedItem);
      const targetParent = state.targetParent;
      const sourceParentKey = this._frameKey(sourceParent);
      const targetParentKey = this._frameKey(targetParent);
      const resolved = this._resolveDropAction(draggedItem, targetCol, targetRow, draggedSpans, targetParent);
      if (resolved.action === "Blocked") {
        this.fireDrop({
          draggedItem,
          sourceParent: sourceParent ?? undefined,
          sourceParentKey,
          sourceColumn: sourceCol,
          sourceRow: sourceRow,
          targetParent: targetParent ?? undefined,
          targetParentKey,
          targetColumn: targetCol,
          targetRow: targetRow,
          targetRotation: tentativeRotation,
          occupyingItems: resolved.occupyingItems,
          displacedPlacements: [],
          action: "Blocked",
          result: {
            success: false,
            reason: "Target position is occupied"
          },
          browserEvent: keyboardEvent
        });
        this._cancelKeyboardDrag(keyboardEvent);
        return;
      }
      const allowed = this.fireDropRequested({
        draggedItem,
        sourceParent: sourceParent ?? undefined,
        sourceParentKey,
        targetParent: targetParent ?? undefined,
        targetParentKey,
        targetColumn: targetCol,
        targetRow: targetRow,
        targetRotation: tentativeRotation,
        occupyingItems: resolved.occupyingItems,
        action: resolved.action,
        displacedPlacements: resolved.displacedPlacements,
        browserEvent: keyboardEvent
      });
      let result;
      let committedPlacements = [];
      if (!allowed) {
        result = {
          success: false,
          reason: "Denied by consumer"
        };
      } else {
        if (this.getAutoUpdate()) {
          // Not invalidate-suppressed: a rotation dropped at its own anchor
          // changes no column/row, so this write is the only invalidation.
          draggedItem.setProperty("rotation", tentativeRotation);
        }
        const committed = this._commitDrop(draggedItem, resolved, targetCol, targetRow);
        result = committed.result;
        committedPlacements = committed.committedPlacements;
      }
      this.fireDrop({
        draggedItem,
        sourceParent: sourceParent ?? undefined,
        sourceParentKey,
        sourceColumn: sourceCol,
        sourceRow: sourceRow,
        targetParent: targetParent ?? undefined,
        targetParentKey,
        targetColumn: targetCol,
        targetRow: targetRow,
        targetRotation: tentativeRotation,
        occupyingItems: resolved.occupyingItems,
        displacedPlacements: committedPlacements,
        action: resolved.action,
        result,
        browserEvent: keyboardEvent
      });
      this._cancelKeyboardDrag(keyboardEvent);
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
      this._cancelTapMove();
      this._flipAnimator.clear();
      this._dropIndicator.invalidateOverlayTracks();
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
      this._resizeController.cancelKeyboardResize();
    },
    _executeKeyboardResizeCommit: function _executeKeyboardResizeCommit(keyboardEvent) {
      this._resizeController.commitKeyboardResize(keyboardEvent);
    },
    _adjustKeyboardResize: function _adjustKeyboardResize(screenDeltaCol, screenDeltaRow) {
      this._resizeController.adjustKeyboardResize(screenDeltaCol, screenDeltaRow);
    },
    /**
     * Rotate the dragged item during keyboard DnD.
     * Updates tentative rotation and recalculates the indicator.
     */
    _rotateKeyboardDragItem: function _rotateKeyboardDragItem() {
      const state = this._keyboardDragState;
      if (!state || !this.getRotateEnabled() || !state.draggedItem.getRotatable()) return;
      const newRotation = (state.tentativeRotation + 90) % 360;
      const newSpans = this._getSpansForRotation(state.draggedItem, newRotation);
      const frame = this._getFrame(state.targetParent);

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
      if (this._tapMoveItem) {
        event.preventDefault();
        event.stopPropagation();
        this._cancelTapMove(event.originalEvent);
        this._announce("CELLGRID_A11Y_DROP_CANCELLED");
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
    _handleKeyboardDragNestKey: function _handleKeyboardDragNestKey(event) {
      if (!this._keyboardDragState) return false;
      const enterNest = event.key === "PageDown" && this._enterKeyboardNestTarget();
      const exitNest = (event.key === "Backspace" || event.key === "PageUp") && this._exitKeyboardNestFrame();
      if (!enterNest && !exitNest) return false;
      event.preventDefault();
      event.stopPropagation();
      return true;
    },
    onkeydown: function _onkeydown(event) {
      // Ctrl/Cmd/Alt shortcuts belong to the browser, and keys typed into a
      // nested control belong to that control.
      if (event.ctrlKey || event.metaKey || event.altKey || !this._isCellEvent(event)) return;
      if (this._handleKeyboardDragNestKey(event)) return;
      if (event.key !== "r" && event.key !== "R" || !this.getRotateEnabled()) return;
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
      if (!item || !this.getRotateEnabled() || !item.getRotatable()) return;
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
        if (!shifted || Math.abs(shifted.column - currentCol) + Math.abs(shifted.row - currentRow) > rotationNearestFitCap(newSpans.columnSpan, newSpans.rowSpan) || this._applyDropFilter(shifted.column, shifted.row, item, "Move", [], [], frame.parent) === "Blocked") {
          this._announce("CELLGRID_A11Y_ROTATE_BLOCKED");
          return;
        }
        newCol = shifted.column;
        newRow = shifted.row;
      }
      const browserEvent = event.originalEvent;
      const allowed = this.fireRotateRequested({
        item,
        oldRotation,
        newRotation,
        oldColumn: currentCol,
        oldRow: currentRow,
        newColumn: newCol,
        newRow: newRow,
        browserEvent
      });
      if (!allowed) return;
      if (this.getAutoUpdate()) {
        item.setProperty("rotation", newRotation);
        if (newCol !== currentCol) item.setProperty("column", newCol);
        if (newRow !== currentRow) item.setProperty("row", newRow);
        this._announce("CELLGRID_A11Y_ROTATED", item.getTitle() || item.getKey(), newRotation);
      }
      this.fireRotate({
        item,
        oldRotation,
        newRotation,
        oldColumn: currentCol,
        oldRow: currentRow,
        newColumn: newCol,
        newRow: newRow,
        browserEvent
      });
    },
    exit: function _exit() {
      this._domListenerController?.abort();
      this._domListenerController = undefined;
      this._cancelKeyboardDrag();
      this._cancelTapMove();
      this.removeEventDelegate(this._resizeController);
      this._resizeController.destroy();
      this.removeEventDelegate(this._flipAnimator);
      this._flipAnimator.destroy();
      this.removeEventDelegate(this._dropIndicator);
      this._dropIndicator.destroy();
      this._nestIndex = null;
      this._focusedItem = null;
      this._dndConfigured = false;
      this._rendererApi = null;
      Control.prototype.exit.call(this);
    }
  });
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
    return rejectsNest(draggedItem, targetParent);
  };
  CellGrid.SWAP_ANIMATION_ID = SWAP_ANIMATION_ID;
  return CellGrid;
});
//# sourceMappingURL=CellGrid-dbg.js.map
