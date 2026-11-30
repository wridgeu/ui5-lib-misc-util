sap.ui.define(["sap/ui/core/LabelEnablement", "sap/base/Log", "../StateText", "../A11yHints", "../TextAlign"], function (LabelEnablement, Log, ___StateText, ___A11yHints, ___TextAlign) {
  "use strict";

  const getStateText = ___StateText["getStateText"];
  const normalizeBuiltInState = ___StateText["normalizeBuiltInState"];
  const getA11yHints = ___A11yHints["getA11yHints"];
  const toCssTextAlign = ___TextAlign["toCssTextAlign"];
  const LOG_COMPONENT = "ui5.misc.util.gridvis.basiccellgrid.BasicCellGrid";

  /**
   * A grid track is flexible (needs parent-supplied width to flex into) when it
   * contains an `fr` unit or a `%` value, directly or inside a `minmax()`.
   * Fixed-unit tracks (`rem`, `px`, `em`, `ch`, `vw`, etc., and `auto`) give
   * the grid an intrinsic size and pair well with `width: fit-content`.
   */
  function isFlexibleTrack(value) {
    return /fr\b|%/.test(value);
  }

  /**
   * Wrap a track-size value in `minmax(0, …)` unless the consumer already used
   * `minmax()` themselves. The effect:
   *  - When the container is large enough, tracks size to the declared value
   *    (e.g. `8rem` → tracks are exactly `8rem`).
   *  - When the container is too small to fit the sum of tracks + gaps,
   *    tracks shrink proportionally instead of overflowing.
   * `fit-content()` is not a valid `minmax()` argument, and wrapping it would
   * make the browser drop the whole grid-template declaration.
   */
  function safeTrack(value) {
    return /minmax|fit-content/.test(value) ? value : `minmax(0, ${value})`;
  }

  /**
   * Warns when a rendered item sits at or below the first grid line.
   * `grid-column: 0` is not valid CSS grammar and a negative line counts
   * from the far edge, so either silently renders somewhere the data did
   * not ask for.
   *
   * A bound `null` position never reaches here: `validateProperty` already
   * turned it into the property default. Keeping an unplaced item off the
   * grid is what `visible` is for, and an invisible item does not reach
   * this renderer at all.
   */
  function warnOnOutOfRangePosition(item) {
    if (item.getColumn() > 0 && item.getRow() > 0) return;
    Log.warning(`BasicCellGrid: item '${item.getKey()}' has an out-of-range position (column=${item.getColumn()}, row=${item.getRow()}). Positions are 1-based CSS grid lines; use the 'visible' property for an item that is not placed.`, undefined, LOG_COMPONENT);
  }

  /**
   * Clamps the visual anchor and span to the grid bounds so a misconfigured
   * item never paints past the explicit tracks (which would let CSS Grid
   * auto-create implicit tracks and let the cell visually overflow). Item data
   * is left unchanged; only the rendered position and span are reduced.
   */
  function clampItemRect(item, columns, rows) {
    // Clamped at both ends: line 0 is invalid CSS (the cell gets auto-placed)
    // and a negative line counts back from the end of the grid.
    const renderColumn = Math.max(1, Math.min(item.getColumn(), columns));
    const renderRow = Math.max(1, Math.min(item.getRow(), rows));
    let clampedColumnSpan = item.getColumnSpan();
    let clampedRowSpan = item.getRowSpan();
    if (renderColumn + clampedColumnSpan - 1 > columns) {
      clampedColumnSpan = Math.max(1, columns - renderColumn + 1);
    }
    if (renderRow + clampedRowSpan - 1 > rows) {
      clampedRowSpan = Math.max(1, rows - renderRow + 1);
    }
    if (renderColumn !== item.getColumn() || renderRow !== item.getRow() || clampedColumnSpan !== item.getColumnSpan() || clampedRowSpan !== item.getRowSpan()) {
      Log.warning(`BasicCellGrid: rendered position clamped for item '${item.getKey()}'. ` + `The item is anchored at (column ${item.getColumn()}, row ${item.getRow()}) with spans ${item.getColumnSpan()}x${item.getRowSpan()}, which does not fit inside the ${columns}x${rows} grid. ` + `To keep the layout within the explicit tracks, the cell is rendered at (column ${renderColumn}, row ${renderRow}) with the largest fitting span ${clampedColumnSpan}x${clampedRowSpan}. ` + `The item's column/row/columnSpan/rowSpan values are preserved unchanged, so this is not a data write. ` + `To resolve: shrink the item's columnSpan/rowSpan, grow the host's columns/rows, or move the item to a position where its full span fits.`, undefined, LOG_COMPONENT);
    }
    return {
      renderColumn,
      renderRow,
      clampedColumnSpan,
      clampedRowSpan
    };
  }

  /**
   * Renderer for the BasicCellGrid control.
   *
   * Emits a layout wrapper, an optional header block above the shell, the
   * bordered shell (carries the accent variant, and `role=region` when a
   * labelling source is present), and the list container (`role=list`)
   * holding cells and the indicator overlay.
   *
   * Extension points (all invoked via `this.*`, individually overridable when
   * subclassing via `Object.create(BasicCellGridRenderer)`):
   * `renderOuter`, `renderHeader`, `renderShell`, `renderGrid`,
   * `renderDebugGrid`, `renderItemCell`, `renderItemContent`,
   * `renderA11yTexts`, `renderIndicatorOverlay`.
   *
   * DOM structure (every element carries a control-relative id):
   *   #{id}                                .ui5MiscUtilBasicCellGrid              layout wrapper, flex column
   *     #{id}-header (optional)            .ui5MiscUtilBasicCellGrid__header      title + subtitle above shell
   *     #{id}-shell                        .ui5MiscUtilBasicCellGrid__shell       bordered, accent variant (role=region when labelled)
   *       #{id}-grid                       .ui5MiscUtilBasicCellGrid__grid        CSS grid, role=list
   *         #{id}-debugGrid (optional)     .ui5MiscUtilBasicCellGridDebugGrid     debug grid overlay
   *         #{itemId}                      .ui5MiscUtilBasicCellGridCell          item cells (role=listitem)
   *         #{id}-indicatorOverlay         .ui5MiscUtilBasicCellGridIndicatorGrid drop-indicator overlay
   *           #{id}-dropIndicator          .ui5MiscUtilBasicCellGridDropIndicator initially `--hidden`
   *
   * ARIA choice: `role=list` / `role=listitem` matches `sap.f.GridContainer`
   * and the APG list pattern. Grid pattern requires `grid > row > gridcell`
   * which does not model spanning items in a free-form CSS Grid layout;
   * list semantics are honest about "collection of independently interactive
   * tiles" and do not constrain interactive descendants.
   *
   * @namespace ui5.misc.util.gridvis.basiccellgrid
   * @since 0.1.0
   */
  const BasicCellGridRenderer = {
    apiVersion: 4,
    render(rm, control) {
      this.renderOuter(rm, control);
    },
    /**
     * Outer wrapper: flex column that holds [header, shell]. The control's
     * `width` / `height` properties (and smart-sizing `--fitWidth` / `--fitHeight`
     * modifier classes) apply here so external layout still sees a single
     * sized box. The shell inside carries the border, background, and
     * padding; the grid inside the shell carries the actual CSS Grid.
     */
    renderOuter(rm, control) {
      const cellWidth = control.getCellWidth();
      const cellHeight = control.getCellHeight();
      const width = control.getWidth();
      const height = control.getHeight();
      const isSharp = control.getCornerShape() === "Sharp";

      // Smart sizing default: when cell tracks are fixed-unit the grid has
      // an intrinsic size so mark the root for `fit-content`. When tracks
      // are flexible they need a parent-supplied width to flex against, so
      // keep block stretching. `width` / `height` properties and the
      // `--ui5MiscUtilBasicCellGrid-width` / `-height` CSS custom properties
      // always win over these defaults.
      // Focusable by click and focus(), never a Tab stop: the cells carry the roving tabindex.
      rm.openStart("div", control).class("ui5MiscUtilBasicCellGrid").attr("tabindex", "-1");
      const tooltip = control.getTooltip_AsString();
      if (tooltip) rm.attr("title", tooltip);
      if (isSharp) rm.class("ui5MiscUtilBasicCellGrid--sharp");
      if (!isFlexibleTrack(cellWidth)) rm.class("ui5MiscUtilBasicCellGrid--fitWidth");
      if (!isFlexibleTrack(cellHeight)) rm.class("ui5MiscUtilBasicCellGrid--fitHeight");
      if (width) rm.style("width", width);
      if (height) rm.style("height", height);
      rm.openEnd();
      this.renderHeader(rm, control);
      this.renderShell(rm, control);
      rm.close("div");
    },
    /**
     * Header: routes between three paths:
     * 1. `header` aggregation is non-empty -- renders consumer controls.
     * 2. `title` is set -- renders property-based title/subtitle.
     * 3. Both empty -- no header element emitted at all.
     */
    renderHeader(rm, control) {
      const customHeader = control.getHeader();
      if (customHeader.length > 0) {
        this._renderHeaderAggregation(rm, control, customHeader);
        return;
      }
      const title = control.getTitle();
      if (title === "") {
        return;
      }
      this._renderHeaderProperties(rm, control, title);
    },
    /**
     * Shell: bordered container body. Carries the accent variant class and
     * becomes `role=region` when at least one accessible-name source is
     * present: the internal header id (from `title` or the `header`
     * aggregation), the `ariaLabelledBy` association, or a Label whose
     * `labelFor` targets the control. Without a label source the shell
     * renders as a plain div, because an unnamed region landmark is an
     * ARIA 1.2 / APG violation. The association and Label ids are merged in
     * automatically via `rm.accessibilityState(control, …)`. Delegates list
     * layout to `renderGrid`.
     */
    renderShell(rm, control) {
      const accent = control.getAccent();
      const isSharp = control.getCornerShape() === "Sharp";
      const headerId = this._headerIdIfPresent(control);
      const hasExternalLabel = control.getAriaLabelledBy().length > 0 || LabelEnablement.getReferencingLabels(control).length > 0;
      rm.openStart("div", `${control.getId()}-shell`).class("ui5MiscUtilBasicCellGrid__shell").class(`ui5MiscUtilBasicCellGrid__shell--accent-${accent.toLowerCase()}`);
      if (isSharp) rm.class("ui5MiscUtilBasicCellGrid__shell--sharp");
      const shellA11y = {};
      if (headerId || hasExternalLabel) {
        shellA11y.role = "region";
        if (headerId) shellA11y.labelledby = {
          value: headerId,
          append: true
        };
      }
      rm.accessibilityState(control, shellA11y);
      rm.openEnd();
      this.renderGrid(rm, control);
      rm.close("div");
    },
    /**
     * Grid: the CSS-Grid container with the item cells, optional debug
     * overlay, and the indicator overlay. Carries `role=list`; cells carry
     * `role=listitem` with `posinset` / `setsize` for screen-reader
     * navigation.
     */
    renderGrid(rm, control) {
      const items = control._getRendererApi()._getVisibleItems();
      const columns = Math.max(1, control.getColumns());
      const rows = Math.max(1, control.getRows());
      const cellWidth = control.getCellWidth();
      const cellHeight = control.getCellHeight();
      const gap = control.getGap();
      const isSharp = control.getCornerShape() === "Sharp";
      const controlId = control.getId();
      rm.openStart("div", `${controlId}-grid`).class("ui5MiscUtilBasicCellGrid__grid").accessibilityState({
        role: "list"
      }).style("display", "grid").style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`).style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`).style("gap", gap).openEnd();
      if (control.getShowDebugGrid()) {
        this.renderDebugGrid(rm, control);
      }
      const {
        _getFocusedItemIndex
      } = control._getRendererApi();
      const focusedIdx = _getFocusedItemIndex();
      items.forEach((item, idx) => {
        this.renderItemCell(rm, control, item, idx, items.length, focusedIdx, isSharp);
      });
      this.renderIndicatorOverlay(rm, control);
      rm.close("div"); // .ui5MiscUtilBasicCellGrid__grid
    },
    /**
     * Debug grid overlay, in a separate stacking layer. Uses the same `safeTrack`
     * wrap as the main grid so the overlay mirrors the real track layout.
     */
    renderDebugGrid(rm, control) {
      const columns = Math.max(1, control.getColumns());
      const rows = Math.max(1, control.getRows());
      const cellWidth = control.getCellWidth();
      const cellHeight = control.getCellHeight();
      const gap = control.getGap();
      const controlId = control.getId();
      rm.openStart("div", `${controlId}-debugGrid`).class("ui5MiscUtilBasicCellGridDebugGrid").attr("aria-hidden", "true").style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`).style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`).style("gap", gap).openEnd();
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= columns; c++) {
          rm.openStart("div", `${controlId}-debugCell-${c}-${r}`).class("ui5MiscUtilBasicCellGridDebugGrid__cell").style("grid-column", String(c)).style("grid-row", String(r)).openEnd();
          rm.close("div");
        }
      }
      rm.close("div");
    },
    /**
     * One item cell (`role=listitem` with `posinset` / `setsize`).
     */
    renderItemCell(rm, control, item, idx, totalItems, focusedIdx, isSharp) {
      const columns = Math.max(1, control.getColumns());
      const rows = Math.max(1, control.getRows());
      warnOnOutOfRangePosition(item);
      const {
        renderColumn,
        renderRow,
        clampedColumnSpan,
        clampedRowSpan
      } = clampItemRect(item, columns, rows);

      // aria-label is not reliably read on listitem (NVDA #10324), and a listitem
      // takes no name from content: title, subtitle and state are read as content.
      const hints = getA11yHints(item, "BASICCELLGRID");
      rm.openStart("div", item).attr("data-basiccellgrid-key", item.getKey()).attr("data-basiccellgrid-col", String(item.getColumn())).attr("data-basiccellgrid-row", String(item.getRow())).attr("tabindex", idx === focusedIdx ? "0" : "-1").accessibilityState(item, {
        role: "listitem",
        posinset: idx + 1,
        setsize: totalItems,
        ...(hints.length && {
          describedby: {
            value: hints.map(h => h.id).join(" "),
            append: true
          }
        })
      }).class("ui5MiscUtilBasicCellGridCell");
      const tooltip = item.getTooltip_AsString();
      if (tooltip) rm.attr("title", tooltip);
      const state = item.getState();
      const stateSuffix = state ? normalizeBuiltInState(state) : "";
      if (stateSuffix) {
        rm.class(`ui5MiscUtilBasicCellGridCell--${stateSuffix}`);
      }
      if (isSharp) rm.class("ui5MiscUtilBasicCellGridCell--sharp");
      if (!item.getMovable()) rm.class("ui5MiscUtilBasicCellGridCell--immovable");
      if (!item.getDisplaceable()) rm.class("ui5MiscUtilBasicCellGridCell--nonDisplaceable");
      rm.style("grid-column", `${renderColumn} / span ${clampedColumnSpan}`).style("grid-row", `${renderRow} / span ${clampedRowSpan}`).openEnd();
      this.renderItemContent(rm, item);
      this.renderA11yTexts(rm, item, hints);
      rm.close("div");
    },
    /** Custom content when the item has any, otherwise the default title/subtitle. */
    renderItemContent(rm, item) {
      const content = item.getContent();
      if (content.length > 0) {
        for (const child of content) {
          rm.renderControl(child);
        }
        return;
      }
      const title = item.getTitle();
      const subtitle = item.getSubtitle();
      if (title) {
        rm.openStart("span", `${item.getId()}-title`).class("ui5MiscUtilBasicCellGridCell__title").openEnd();
        rm.text(title);
        rm.close("span");
      }
      if (subtitle) {
        rm.openStart("span", `${item.getId()}-subtitle`).class("ui5MiscUtilBasicCellGridCell__subtitle").openEnd();
        rm.text(subtitle);
        rm.close("span");
      }
    },
    /**
     * Visually-hidden state text and opt-out hint spans, appended last so AT reads
     * "title, subtitle, state" (or "<custom content>, state").
     */
    renderA11yTexts(rm, item, hints) {
      const state = item.getState();
      if (state) {
        rm.openStart("span", `${item.getId()}-a11yState`).class("ui5MiscUtilBasicCellGridCell__a11yText").openEnd();
        rm.text(getStateText(state));
        rm.close("span");
      }
      for (const hint of hints) {
        rm.openStart("span", hint.id).class("ui5MiscUtilBasicCellGridCell__a11yText").attr("aria-hidden", "true").openEnd();
        rm.text(hint.text);
        rm.close("span");
      }
    },
    /**
     * Renders the drop-indicator overlay as the grid's last child, with the
     * indicator element emitted up front in `--hidden` state. `BasicCellGrid` toggles
     * visibility, position, and text via `_updateDropIndicator` /
     * `_clearDropIndicator` without ever creating or removing DOM, so the
     * element is always renderer-owned and survives apiVersion 4 in-place
     * patching by construction. Inline `grid-template-columns`, `grid-template-rows`,
     * and `gap` styles mirror the inner grid so the overlay's cells line up
     * with the real cells before the first drag; `_updateDropIndicator`
     * re-syncs them from the grid's computed values (resolving `fr` / `%`
     * tracks to pixel widths) when a drag begins.
     *
     * @param rm - the active render manager
     * @param control - the `BasicCellGrid` instance being rendered
     */
    renderIndicatorOverlay(rm, control) {
      const columns = Math.max(1, control.getColumns());
      const rows = Math.max(1, control.getRows());
      const cellWidth = control.getCellWidth();
      const cellHeight = control.getCellHeight();
      const gap = control.getGap();
      const controlId = control.getId();
      // aria-hidden so AT does not traverse the overlay when walking the list.
      // Drop-state transitions are announced via `InvisibleMessage` (polite
      // live region); a duplicate on-screen indicator text would double up
      // on the reading cursor otherwise.
      rm.openStart("div", `${controlId}-indicatorOverlay`).class("ui5MiscUtilBasicCellGridIndicatorGrid").attr("aria-hidden", "true").style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`).style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`).style("gap", gap).openEnd();
      rm.openStart("div", `${controlId}-dropIndicator`).class("ui5MiscUtilBasicCellGridDropIndicator").class("ui5MiscUtilBasicCellGridDropIndicator--hidden").openEnd();
      rm.close("div");
      rm.close("div");
    },
    // --- private helpers ---

    /**
     * Renders the header div using property-based content (title/subtitle).
     * Applies the headerTextAlign value as an inline CSS custom property so the
     * text-align rule in the LESS sheet picks it up.
     */
    _renderHeaderProperties(rm, control, title) {
      const headerId = `${control.getId()}-header`;
      const cssAlign = toCssTextAlign(control.getHeaderTextAlign());
      rm.openStart("div", headerId).class("ui5MiscUtilBasicCellGrid__header").style("--ui5MiscUtilBasicCellGrid-headerAlign", cssAlign).openEnd();
      rm.openStart("span", `${headerId}-title`).class("ui5MiscUtilBasicCellGrid__title").openEnd();
      rm.text(title);
      rm.close("span");
      const subtitle = control.getSubtitle();
      if (subtitle !== "") {
        rm.openStart("span", `${headerId}-subtitle`).class("ui5MiscUtilBasicCellGrid__subtitle").openEnd();
        rm.text(subtitle);
        rm.close("span");
      }
      rm.close("div");
    },
    /**
     * Renders the header div using consumer-supplied aggregation controls.
     * No alignment style is applied; consumer controls manage their own alignment.
     */
    _renderHeaderAggregation(rm, control, customHeader) {
      rm.openStart("div", `${control.getId()}-header`).class("ui5MiscUtilBasicCellGrid__header").openEnd();
      for (const child of customHeader) {
        rm.renderControl(child);
      }
      rm.close("div");
    },
    /**
     * Returns the header id (`<controlId>-header`) when a header will be
     * rendered (either path), or `null` when no header is emitted. Used by
     * `renderShell` to set `aria-labelledby` only when a referenceable
     * element will exist.
     */
    _headerIdIfPresent(control) {
      if (control.getHeader().length === 0 && control.getTitle() === "") return null;
      return `${control.getId()}-header`;
    }
  };
  return BasicCellGridRenderer;
});
//# sourceMappingURL=BasicCellGridRenderer-dbg.js.map
