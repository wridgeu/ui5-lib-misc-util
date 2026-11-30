sap.ui.define(["sap/ui/core/Lib", "./GridEngine", "../StateText"], function (Lib, ___GridEngine, ___StateText) {
  "use strict";

  const MAX_GRID_CELLS = ___GridEngine["MAX_GRID_CELLS"];
  const getStateText = ___StateText["getStateText"];
  const normalizeBuiltInState = ___StateText["normalizeBuiltInState"];
  const ROOT_CLASS = "ui5MiscUtilDynamicGrid";
  const CELL_CLASS = "ui5MiscUtilDynamicGridCell";
  const PLACEHOLDER_CLASS = "ui5MiscUtilDynamicGridPlaceholder";

  // `rm.class()` accepts exactly one token; consumer class strings may hold several.
  function addClasses(rm, classes) {
    for (const c of classes.split(/\s+/)) if (c) rm.class(c);
  }

  /**
   * Renderer for the {@link ui5.misc.util.gridvis.dynamicgrid.DynamicGrid DynamicGrid} control.
   *
   * Each extension-point method (`renderGridOpen`, `renderPlaceholders`,
   * `renderPlaceholder`, `renderItems`, `renderItem`, `renderItemContent`) is
   * individually overridable by consumers subclassing the renderer.
   *
   * @namespace ui5.misc.util.gridvis.dynamicgrid
   * @since 0.1.0
   */
  const DynamicGridRenderer = {
    apiVersion: 4,
    render(rm, control) {
      this.renderGridOpen(rm, control);
      const rects = control.getCalculatedLayout();
      this.renderPlaceholders(rm, control, rects);
      this.renderItems(rm, control, rects);
      rm.close("div");
    },
    renderGridOpen(rm, control) {
      // `accessibilityState` writes `aria-labelledby` from the standard
      // association. Accessible naming is the consumer's job via
      // `ariaLabelledBy`, matching the convention used by CellGrid.
      // ARIA choice: `role=list` / `role=listitem`, like the sibling gridvis
      // renderers. The grid pattern requires `grid > row > gridcell`, which
      // does not model spanning cells positioned absolutely.
      // Focusable by click and focus(), never a Tab stop: the cells carry the roving tabindex.
      rm.openStart("div", control).class(ROOT_CLASS).attr("tabindex", "-1").accessibilityState(control, {
        role: "list"
      });
      // Emit the standard HTML `title` attribute from the control's
      // tooltip so consumers get hover-text without needing custom CSS.
      const tooltip = control.getTooltip_AsString();
      if (tooltip) rm.attr("title", tooltip);
      rm.style("width", control.getWidth()).style("height", control.getHeight()).openEnd();
    },
    renderPlaceholders(rm, control, _rects) {
      if (!control.getShowPlaceholders()) return;
      const maxCols = control.getMaxCols();
      const maxRows = control.getMaxRows();
      if (maxCols <= 0 || maxRows <= 0 || maxCols * maxRows > MAX_GRID_CELLS) return;
      const covered = control.getOccupiedMap();
      for (let y = 1; y <= maxRows; y++) {
        for (let x = 1; x <= maxCols; x++) {
          if (covered.has(`${x}-${y}`)) continue;
          this.renderPlaceholder(rm, control, x, y);
        }
      }
    },
    /**
     * Renders a single empty placeholder cell at the given 1-based coordinates.
     *
     * @param rm - active render manager
     * @param control - `DynamicGrid` instance
     * @param gridX - 1-based column coordinate
     * @param gridY - 1-based row coordinate
     */
    renderPlaceholder(rm, control, gridX, gridY) {
      const maxCols = control.getMaxCols();
      const maxRows = control.getMaxRows();
      const gap = control.getGap();
      const left = (gridX - 1) / maxCols * 100;
      const top = (gridY - 1) / maxRows * 100;
      const width = 1 / maxCols * 100;
      const height = 1 / maxRows * 100;
      const bundle = Lib.getResourceBundleFor("ui5.misc.util");
      const emptyLabel = bundle?.getText("DYNAMICGRID_A11Y_EMPTY_POSITION", [String(gridX), String(gridY)]) ?? "";
      rm.openStart("div", `${control.getId()}--ph-${gridX}-${gridY}`).class(PLACEHOLDER_CLASS);
      addClasses(rm, control.getPlaceholderClass());
      rm.attr("role", "listitem").attr("data-grid-placeholder-key", `${gridX}-${gridY}`).attr("tabindex", "-1").attr("aria-label", emptyLabel)
      // Apply gap as a pixel inset on each side so adjacent cells don't
      // visually butt up against each other. Logical inset-inline-start
      // mirrors columns automatically under RTL.
      .style("position", "absolute").style("inset-inline-start", `calc(${left}% + ${gap}px)`).style("top", `calc(${top}% + ${gap}px)`).style("width", `calc(${width}% - ${gap * 2}px)`).style("height", `calc(${height}% - ${gap * 2}px)`).openEnd();
      rm.openStart("span", `${control.getId()}--ph-${gridX}-${gridY}-a11yText`).class(`${CELL_CLASS}__a11yText`).openEnd();
      rm.text(emptyLabel);
      rm.close("span");
      rm.close("div");
    },
    renderItems(rm, control, rects) {
      for (const r of rects) {
        if (!r.layout) continue;
        const item = r.item.ref;
        if (!item) continue;
        this.renderItem(rm, control, r, item);
      }
    },
    renderItem(rm, control, rect, item) {
      const layout = rect.layout;
      if (!layout) return;
      const {
        left,
        top,
        width,
        height
      } = layout;
      const gap = control.getGap();
      rm.openStart("div", item);
      rm.class(CELL_CLASS);
      const state = item.getState();
      const stateSuffix = state ? normalizeBuiltInState(state) : "";
      if (stateSuffix) rm.class(`${CELL_CLASS}--${stateSuffix}`);
      addClasses(rm, item.getCustomClass());
      rm.attr("role", "listitem");
      rm.attr("data-grid-key", `${item.getGridX()}-${item.getGridY()}`);
      // Span attrs are read by the control's coord-driven keyboard
      // navigation to compute spatial neighbors of `spanX>1`/`spanY>1`
      // items.
      if (item.getSpanX() > 1) rm.attr("data-grid-span-x", String(item.getSpanX()));
      if (item.getSpanY() > 1) rm.attr("data-grid-span-y", String(item.getSpanY()));
      rm.attr("tabindex", "-1");
      if (item.getContent().length === 0) {
        const title = item.getTitle();
        const subtitle = item.getSubtitle();
        const parts = [title, subtitle, state && getStateText(state)].filter(Boolean);
        if (parts.length) rm.attr("aria-label", parts.join(", "));
      }
      rm.style("position", "absolute");
      // Apply gap as pixel inset on each side so adjacent cells don't
      // visually butt up against each other. Logical inset-inline-start
      // mirrors columns automatically under RTL.
      rm.style("inset-inline-start", `calc(${left}% + ${gap}px)`);
      rm.style("top", `calc(${top}% + ${gap}px)`);
      rm.style("width", `calc(${width}% - ${gap * 2}px)`);
      rm.style("height", `calc(${height}% - ${gap * 2}px)`);
      rm.openEnd();
      this.renderItemContent(rm, item);
      // Visually-hidden state text for custom content (which has no
      // `aria-label` above); appended last so AT reads "<content>, state".
      if (state && item.getContent().length > 0) {
        rm.openStart("span", `${item.getId()}-a11yState`).class(`${CELL_CLASS}__a11yText`).openEnd();
        rm.text(getStateText(state));
        rm.close("span");
      }
      rm.close("div");
    },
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
        rm.openStart("span", `${item.getId()}-title`);
        rm.class(`${CELL_CLASS}__title`);
        rm.openEnd();
        rm.text(title);
        rm.close("span");
      }
      if (subtitle) {
        rm.openStart("span", `${item.getId()}-subtitle`);
        rm.class(`${CELL_CLASS}__subtitle`);
        rm.openEnd();
        rm.text(subtitle);
        rm.close("span");
      }
    }
  };
  return DynamicGridRenderer;
});
//# sourceMappingURL=DynamicGridRenderer-dbg.js.map
