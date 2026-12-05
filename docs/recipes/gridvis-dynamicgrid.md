> [Docs](../README.md) › [Recipes](README.md) › `spatial/dynamicgrid`

# spatial/dynamicgrid

`DynamicGrid` renders a row-and-column grid where absent cells (`present=false`) yield their space to remaining cells. It redistributes space vertically within each column first, then horizontally within each row. The library calls this Adaptive Track Redistribution. Each item's `fillDirection` and `fillScope` control how space propagates. Use it for backend-defined layouts such as warehouse bins, server racks, parking maps, and shelving.

**Demo view:** [`view/GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) · [`controller/GridvisDynamicGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts)

**Lib reference:** [spatial/dynamicgrid](../controls/dynamicgrid.md)

## Recipe: minimal grid bound to a JSONModel

Bind each item's `gridX` and `gridY` (1-based coordinates), `spanX` and `spanY`, and `present`. Set `showPlaceholders="true"` to render placeholders for uncovered positions, or turn it off for display-only grids. Reference an `InvisibleText` via `ariaLabelledBy` for an accessible name, and bind `customClass` for the selection highlight.

<<< ../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml#doc:dynamicgrid-bound

See: [`GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml).

## Recipe: merge selected cells into one anchor

A merge requires the selection to form a **filled rectangle**. Every present item overlapping the selection's bounding rectangle must be selected, and the top-left anchor must be a selected present item. An L-shape (such as `a1`, `b1`, `b2` without `a2`) would absorb `a2` into the anchor. In that case, the controller writes the offending cell's label to `/mergeError` and leaves `/items` unchanged. An inline `MessageStrip` formats `/mergeError` with the i18n key `dynamicgrid.mergeError`. On a valid selection, the top-left anchor expands to cover the rectangle and all other items inside it become `present=false`. Absorbed items reset to 1×1 so previously merged anchors do not leave overlapping absent spans. The redistribution pass then reclaims the vacated rows and columns.

<<< ../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts#doc:dynamicgrid-merge

The `MessageStrip` binds `visible="{= !!${/mergeError} }"` so rejections appear next to the Merge button. After a merge succeeds, the Merge button disables itself. The handler then moves focus to the merged cell instead of letting focus drop to the next input. `onItemPress`, `onUnmerge`, and `onReset` clear `/mergeError` as soon as the user changes the selection.

Toggling **Present** off resets the cell's `fillDirection` to `"None"` so a grey-hatched placeholder appears at that position. Set **Fill Direction** back to `"Row"` or `"Column"` to let neighbors reclaim that space instead. Cells absorbed by a merge also reset to `fillDirection: "None"` so they stay clean placeholders if the anchor unmerges later (`GridEngine` ignores absent rules on cells already occupied by a present anchor).

See: [`GridvisDynamicGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts) (`onMerge`) and [`GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) for the `MessageStrip` binding.

## Recipe: custom CSS for domain states

`state` is written as a CSS class suffix on every cell. The library ships defaults only for the four standard `sap.ui.core.ValueState` values. For domain states (`occupied`, `reserved`, `picked`, etc.) provide CSS via `manifest.json > sap.ui5.resources.css`.

The demo's state stylesheet lives at [`webapp/css/gridvis-dynamicgrid-states.css`](../../packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css) and demonstrates the rule pattern (`.ui5MiscUtilDynamicGridCell--occupied { ... }`).

## Known gotchas

- **Update arrays with `setProperty`, not `setData(..., true)`.** `setData(nextData, true)` merges by index and cannot shrink an array. Call `model.setProperty("/items", next)` for topology changes such as merge, unmerge, placeholder insertion, and preset load.
- **Placeholder insertion replaces any absent item at those coordinates.** The handler reads `gridX` and `gridY` from the event and creates a new item with default spans and `present: true`. It removes any existing absent item at that position first so a cell never holds two items. It then selects the new cell so the editor displays it.
- **Seed empty positions with absent `fillDirection: "None"` items.** An uncovered position with no item defaults to Row fill, causing the first added cell to stretch across the row. Clear grid and column/row growth therefore fill uncovered positions with absent `None` items that render as single placeholders until replaced.
- **Bind the selection highlight via `DynamicGridItem.customClass`.** Declarative binding (shown in the minimal-grid snippet above) survives grid-only re-renders.
- **Use a dialog or side panel for production editors.** On narrow viewports, the playground's wrapping `FlexBox` moves the cell editor below the grid, which requires scrolling.
- **Shift-based multi-select also works with the keyboard.** <kbd>Shift</kbd> + <kbd>Enter</kbd> and <kbd>Shift</kbd> + <kbd>Space</kbd> fire `itemPress` with `browserEvent.shiftKey === true`.
