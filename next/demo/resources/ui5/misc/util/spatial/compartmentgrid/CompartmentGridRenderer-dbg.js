sap.ui.define(["sap/ui/core/LabelEnablement", "sap/base/Log", "../StateText", "../TextAlign", "./CompartmentGridHelper"], function (LabelEnablement, Log, ___StateText, ___TextAlign, ___CompartmentGridHelper) {
  "use strict";

  const getStateText = ___StateText["getStateText"];
  const normalizeBuiltInState = ___StateText["normalizeBuiltInState"];
  const toCssTextAlign = ___TextAlign["toCssTextAlign"];
  const applySpanAnchorShift = ___CompartmentGridHelper["applySpanAnchorShift"];
  const applyStartCorner = ___CompartmentGridHelper["applyStartCorner"];
  const checkCollision = ___CompartmentGridHelper["checkCollision"];
  const clampSpan = ___CompartmentGridHelper["clampSpan"];
  const parseLogPos = ___CompartmentGridHelper["parseLogPos"];
  /**
   * Per-render placement record for one item. Exported only so declaration
   * emit can name it in `CompartmentGrid.renderer`'s type.
   *
   * @internal Renderer-internal; signature may change without a semver major bump.
   */
  const LOG_COMPONENT = "ui5.misc.util.spatial.compartmentgrid.CompartmentGrid";
  function warnIfSpanClamped(item, rawColumnSpan, rawRowSpan, clamped) {
    if (clamped.columnSpan === rawColumnSpan && clamped.rowSpan === rawRowSpan) return;
    const reason = rawColumnSpan < 1 || rawRowSpan < 1 ? "is below 1" : "overflows grid bounds";
    Log.warning(`CompartmentGrid: item '${item.getKey()}' span (${rawColumnSpan}x${rawRowSpan}) ${reason} from logPos=${item.getLogPos()}. Clamping to ${clamped.columnSpan}x${clamped.rowSpan}.`, undefined, LOG_COMPONENT);
  }

  /**
   * Renderer for the `CompartmentGrid` control.
   *
   * Emits a layout wrapper, an optional header block above the shell, the
   * bordered shell (carries `role=region` when a labelling source is
   * present), the list container (`role=list`), and the grid body
   * (item cells as `role=listitem` plus `aria-hidden` empty placeholders).
   *
   * Extension points (all invoked via `this.*`, individually overridable when
   * a control subclass declares a partial `static renderer = { apiVersion: 4, ... }`;
   * UI5 derives it from `CompartmentGridRenderer` via `Renderer.extend`):
   * `renderOuter`, `renderHeader`, `renderShell`, `renderGrid`,
   * `renderItemCell`, `renderItemContent`, `renderA11yState`, `renderEmptyCell`.
   *
   * DOM structure (every element carries a control-relative id):
   *   #{id}                                .ui5MiscUtilCompartmentGrid             layout wrapper, no border/background
   *     #{id}-header (optional)            .ui5MiscUtilCompartmentGrid__header     title + subtitle above shell
   *     #{id}-shell                        .ui5MiscUtilCompartmentGrid__shell      bordered container (role=region when labelled)
   *       #{id}-grid                       .ui5MiscUtilCompartmentGrid__grid       CSS grid, role=list
   *         #{itemId}                      .ui5MiscUtilCompartmentGridItem         item cells (role=listitem)
   *         #{id}-emptyCell-{c}-{r}        .ui5MiscUtilCompartmentGridItem--empty  empty placeholder cells
   *
   * ARIA choice: `role=list` / `role=listitem` matches `sap.f.GridContainer`
   * and the APG list pattern. Grid pattern requires `grid > row > gridcell`
   * which does not model spanning items in a free-form CSS Grid layout.
   * Empty placeholder cells are marked `aria-hidden` so they do not clutter
   * the AT reading order; only populated items count toward
   * `posinset` / `setsize`.
   *
   * @namespace ui5.misc.util.spatial.compartmentgrid
   * @since 0.1.0
   */
  const CompartmentGridRenderer = {
    apiVersion: 4,
    render(rm, control) {
      this.renderOuter(rm, control);
    },
    /**
     * Outer wrapper: layout flex container that holds [header, shell].
     * Applies the --sharp modifier class when cornerShape is Sharp, and
     * forwards the `width` / `height` properties as inline styles so
     * consumers can size the CompartmentGrid without wrapping it in a sized box.
     */
    renderOuter(rm, control) {
      // Focusable by click and focus(), never a Tab stop: the cells carry the roving tabindex.
      rm.openStart("div", control).class("ui5MiscUtilCompartmentGrid").attr("tabindex", "-1");
      const tooltip = control.getTooltip_AsString();
      if (tooltip) rm.attr("title", tooltip);
      if (control.getCornerShape() === "Sharp") rm.class("ui5MiscUtilCompartmentGrid--sharp");
      if (!control.getSelectionEnabled()) rm.class("ui5MiscUtilCompartmentGrid--nonSelectable");
      const width = control.getWidth();
      if (width) rm.style("width", width);
      const height = control.getHeight();
      if (height) rm.style("height", height);
      rm.openEnd();
      this.renderHeader(rm, control);
      this.renderShell(rm, control);
      rm.close("div");
    },
    /**
     * Header: routes between three paths:
     * 1. `header` aggregation is non-empty -- renders consumer controls.
     * 2. `title` or `subtitle` is set -- renders property-based title/subtitle.
     * 3. Both empty -- no header element emitted at all.
     */
    renderHeader(rm, control) {
      const customHeader = control.getHeader();
      if (customHeader.length > 0) {
        this._renderHeaderAggregation(rm, control, customHeader);
        return;
      }
      const title = control.getTitle();
      const subtitle = control.getSubtitle();
      if (title === "" && subtitle === "") {
        return;
      }
      this._renderHeaderProperties(rm, control, title, subtitle);
    },
    /**
     * Shell: bordered container body. Becomes `role=region` when at least
     * one accessible-name source is present: the internal header id (from
     * `title`, `subtitle`, or the `header` aggregation), the `ariaLabelledBy`
     * association, or a `Label` whose `labelFor` targets the control. Without
     * a label source the shell renders as a plain div, because an unnamed
     * region landmark is an ARIA 1.2 / APG violation. The association and Label
     * ids are merged in automatically via `rm.accessibilityState(control, …)`
     * when the role is set; the internal header id is appended via
     * `{ value, append: true }` so both sources survive into the final
     * `aria-labelledby` attribute. Delegates list layout to renderGrid.
     */
    renderShell(rm, control) {
      const headerId = this._headerIdIfPresent(control);
      const hasExternalLabel = control.getAriaLabelledBy().length > 0 || LabelEnablement.getReferencingLabels(control).length > 0;
      rm.openStart("div", `${control.getId()}-shell`).class("ui5MiscUtilCompartmentGrid__shell");
      if (control.getCornerShape() === "Sharp") rm.class("ui5MiscUtilCompartmentGrid__shell--sharp");
      const shellA11y = {};
      if (headerId || hasExternalLabel) {
        shellA11y.role = "region";
        if (headerId) shellA11y.labelledby = {
          value: headerId,
          append: true
        };
      }
      rm.accessibilityState(control, shellA11y).openEnd();
      this.renderGrid(rm, control);
      rm.close("div");
    },
    /**
     * Grid: CSS-Grid container (`role=list`) holding all item cells
     * (`role=listitem`) plus empty placeholders (aria-hidden). Handles
     * logPos parsing, span clamping, collision detection, startCorner
     * mirroring, and occupancy tracking.
     */
    renderGrid(rm, control) {
      const columns = control.getColumns();
      const rows = control.getRows();
      const startCorner = control.getStartCorner();
      const selectedKey = control.getSelectedKey();
      const isSharp = control.getCornerShape() === "Sharp";
      const controlId = control.getId();
      rm.openStart("div", `${controlId}-grid`).class("ui5MiscUtilCompartmentGrid__grid").accessibilityState({
        role: "list"
      }).style("display", "grid").style("grid-template-columns", `repeat(${columns}, 1fr)`).style("grid-template-rows", `repeat(${rows}, 1fr)`).openEnd();
      const placed = [];
      for (const item of control.getItems()) {
        const coords = parseLogPos(item.getLogPos());
        if (!coords) {
          Log.warning(`CompartmentGrid: item '${item.getKey()}' has invalid logPos=${item.getLogPos()}; expected 11..99 with row/col in 1..9. Skipping placement.`, undefined, LOG_COMPONENT);
          continue;
        }
        const {
          row,
          col
        } = coords;
        if (row > rows || col > columns) {
          Log.warning(`CompartmentGrid: item '${item.getKey()}' logPos=${item.getLogPos()} falls outside the grid (${columns}x${rows}). Skipping placement.`, undefined, LOG_COMPONENT);
          continue;
        }
        const rawColumnSpan = item.getColumnSpan();
        const rawRowSpan = item.getRowSpan();
        const clamped = clampSpan(col, row, rawColumnSpan, rawRowSpan, columns, rows);
        warnIfSpanClamped(item, rawColumnSpan, rawRowSpan, clamped);
        const collision = checkCollision(col, row, clamped.columnSpan, clamped.rowSpan, placed);
        if (!collision.fits) {
          Log.warning(`CompartmentGrid: item '${item.getKey()}' at logPos=${item.getLogPos()} overlaps ${collision.overlapping.length} prior item(s). Later item wins (renders on top per DOM order).`, undefined, LOG_COMPONENT);
        }
        const visual = applyStartCorner(row, col, columns, rows, startCorner);
        const {
          visualCol,
          visualRow
        } = applySpanAnchorShift(visual.col, visual.row, clamped.columnSpan, clamped.rowSpan, startCorner);
        placed.push({
          col,
          row,
          columnSpan: clamped.columnSpan,
          rowSpan: clamped.rowSpan,
          item,
          visualCol,
          visualRow
        });
      }

      // Occupancy map for empty-placeholder detection (1-based; index 0 unused).
      const occupancy = Array.from({
        length: rows + 1
      }, () => Array.from({
        length: columns + 1
      }, () => false));
      for (const p of placed) {
        for (let r = p.row; r < p.row + p.rowSpan; r++) {
          for (let c = p.col; c < p.col + p.columnSpan; c++) {
            occupancy[r][c] = true;
          }
        }
      }

      // Render placed items first, then empty placeholders so DOM order
      // matches placement order and placeholders fill only uncovered cells.
      const totalItems = placed.length;
      placed.forEach((p, index) => {
        this.renderItemCell(rm, p, selectedKey !== "" && selectedKey === p.item.getKey(), isSharp, index + 1, totalItems);
      });
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= columns; c++) {
          if (occupancy[r][c]) continue;
          const visual = applyStartCorner(r, c, columns, rows, startCorner);
          this.renderEmptyCell(rm, controlId, c, r, visual.col, visual.row, isSharp);
        }
      }
      rm.close("div"); // .ui5MiscUtilCompartmentGrid__grid
    },
    /**
     * One placed item cell: applies visual grid position, span, state
     * classes, selection state, ARIA listitem attributes, and content
     * (aggregation override or default title/subtitle spans).
     *
     * The selected item carries the global `aria-current="true"`: WAI-ARIA 1.2
     * does not support `aria-selected` on `listitem`, so assistive technology
     * may ignore it. `option` / `listbox` or `gridcell` / `grid` would give true
     * selection semantics but impose structure incompatible with spanning
     * items and consumer-supplied interactive content.
     */
    renderItemCell(rm, p, isSelected, isSharp, posinset, setsize) {
      const item = p.item;
      const state = item.getState();
      const accState = {
        role: "listitem",
        posinset,
        setsize
      };
      if (isSelected) accState.current = true;
      rm.openStart("div", item).attr("data-compartmentgrid-key", item.getKey()).attr("tabindex", "-1").accessibilityState(item, accState).class("ui5MiscUtilCompartmentGridItem");
      const tooltip = item.getTooltip_AsString();
      if (tooltip) rm.attr("title", tooltip);
      const stateSuffix = state ? normalizeBuiltInState(state) : "";
      if (stateSuffix) rm.class(`ui5MiscUtilCompartmentGridItem--${stateSuffix}`);
      if (isSelected) rm.class("ui5MiscUtilCompartmentGridItem--selected");
      if (isSharp) rm.class("ui5MiscUtilCompartmentGridItem--sharp");
      rm.style("grid-column", `${p.visualCol} / span ${p.columnSpan}`).style("grid-row", `${p.visualRow} / span ${p.rowSpan}`).openEnd();
      this.renderItemContent(rm, item);
      this.renderA11yState(rm, item);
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
        rm.openStart("span", `${item.getId()}-title`).class("ui5MiscUtilCompartmentGridItem__title").openEnd();
        rm.text(title);
        rm.close("span");
      }
      if (subtitle) {
        rm.openStart("span", `${item.getId()}-subtitle`).class("ui5MiscUtilCompartmentGridItem__subtitle").openEnd();
        rm.text(subtitle);
        rm.close("span");
      }
    },
    /**
     * Visually-hidden state text, appended last so AT reads
     * "title, subtitle, state" (or "<custom content>, state").
     */
    renderA11yState(rm, item) {
      const state = item.getState().trim();
      const stateText = state ? getStateText(state) : "";
      if (!stateText) return;
      rm.openStart("span", `${item.getId()}-a11yState`).class("ui5MiscUtilCompartmentGridItem__a11yText").openEnd();
      rm.text(stateText);
      rm.close("span");
    },
    /**
     * One empty placeholder cell at a given visual position. Marked
     * `aria-hidden` so screen readers skip over it and the `list`'s
     * `posinset` / `setsize` only count real items. Id pairs the
     * logical cell coordinates (`{c}-{r}`, 1-based) with the control id so
     * the same placeholder can be queried regardless of `startCorner`.
     */
    renderEmptyCell(rm, controlId, logicalCol, logicalRow, visualCol, visualRow, isSharp = false) {
      rm.openStart("div", `${controlId}-emptyCell-${logicalCol}-${logicalRow}`).class("ui5MiscUtilCompartmentGridItem").class("ui5MiscUtilCompartmentGridItem--empty");
      if (isSharp) rm.class("ui5MiscUtilCompartmentGridItem--sharp");
      rm.attr("aria-hidden", "true").style("grid-column", String(visualCol)).style("grid-row", String(visualRow)).openEnd();
      rm.close("div");
    },
    // --- private helpers ---

    /**
     * Renders the header div using property-based content (title/subtitle).
     * Applies the headerTextAlign value as an inline CSS custom property so the
     * text-align rule in the LESS sheet picks it up.
     *
     * @internal
     */
    _renderHeaderProperties(rm, control, title, subtitle) {
      const headerId = `${control.getId()}-header`;
      const cssAlign = toCssTextAlign(control.getHeaderTextAlign());
      rm.openStart("div", headerId).class("ui5MiscUtilCompartmentGrid__header").style("--ui5MiscUtilCompartmentGrid-headerAlign", cssAlign).openEnd();
      if (title !== "") {
        rm.openStart("span", `${headerId}-title`).class("ui5MiscUtilCompartmentGrid__title").openEnd();
        rm.text(title);
        rm.close("span");
      }
      if (subtitle !== "") {
        rm.openStart("span", `${headerId}-subtitle`).class("ui5MiscUtilCompartmentGrid__subtitle").openEnd();
        rm.text(subtitle);
        rm.close("span");
      }
      rm.close("div");
    },
    /**
     * Renders the header div using consumer-supplied aggregation controls.
     * No alignment style is applied; consumer controls manage their own alignment.
     *
     * @internal
     */
    _renderHeaderAggregation(rm, control, customHeader) {
      rm.openStart("div", `${control.getId()}-header`).class("ui5MiscUtilCompartmentGrid__header").openEnd();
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
     *
     * @internal
     */
    _headerIdIfPresent(control) {
      if (control.getHeader().length === 0 && control.getTitle() === "" && control.getSubtitle() === "") {
        return null;
      }
      return `${control.getId()}-header`;
    }
  };
  return CompartmentGridRenderer;
});
//# sourceMappingURL=CompartmentGridRenderer-dbg.js.map
