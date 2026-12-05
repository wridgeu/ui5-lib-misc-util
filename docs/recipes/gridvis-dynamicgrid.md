> [Docs](../README.md) › [Recipes](README.md) › `spatial/dynamicgrid`

# spatial/dynamicgrid

`DynamicGrid` renders a row/column-positioned grid where absent cells (`present=false`) yield their space to remaining cells in the same column (vertical pass) and then the same row (horizontal pass). The library calls this Adaptive Track Redistribution; each item's `fillDirection` / `fillScope` control propagation. Designed for backend-emitted shapes: warehouse bins, server racks, parking maps, shelving.

**Demo view:** [`view/GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) · [`controller/GridvisDynamicGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts)

**Lib reference:** [spatial/dynamicgrid](../controls/dynamicgrid.md)

## Recipe: minimal grid bound to a JSONModel

Items are bound with `gridX`/`gridY` (1-based coordinates), `spanX`/`spanY`, and `present`. Placeholders appear for uncovered positions when `showPlaceholders="true"`; turn them off for display-only grids. An `InvisibleText` referenced through `ariaLabelledBy` gives the grid an accessible name, and `customClass` binds the playground's selection highlight.

<<< ../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml#doc:dynamicgrid-bound

See: [`GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml).

## Recipe: merge selected cells into one anchor

A merge requires the selection to form a **filled rectangle**: every present item overlapping the selection's bounding rectangle must itself be in the selection, and the top-left anchor must be a selected, present item. An L-shape (for example `a1`, `b1`, `b2` with `a2` unselected) would otherwise absorb `a2` into the anchor's footprint, so the controller stores the offending cell's label in `/mergeError`, which an inline `MessageStrip` formats with the i18n text `dynamicgrid.mergeError`, and leaves `/items` untouched. On a valid selection the top-left anchor grows to cover the rectangle and every other item inside it is marked `present=false`. Absorbed items are reset to 1x1, so a previously merged anchor does not leave overlapping absent spans. The redistribution pass takes over and reclaims the vacated rows and columns into the anchor.

<<< ../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts#doc:dynamicgrid-merge

The `MessageStrip` is bound with `visible="{= !!${/mergeError} }"` so the rejection surfaces next to the Merge button. After a successful merge the Merge button disables itself, so the handler moves focus to the merged cell instead of letting it fall through to the next input. `onItemPress`, `onUnmerge`, and `onReset` clear `/mergeError` again as soon as the user adjusts the selection.

Toggling the **Present** switch off resets the cell's `fillDirection` to `"None"` so the grey-hatched placeholder appears at that position; set the Fill Direction dropdown back to `"Row"` or `"Column"` afterwards to have the cleared cell redistribute its space into the neighbors instead. Cells absorbed by a merge also reset to `fillDirection: "None"` so they remain clean placeholders if the anchor is later unmerged or removed (`GridEngine` itself ignores redundant absent rules on cells already occupied by a present anchor).

See: [`GridvisDynamicGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts) (`onMerge`) and [`GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) for the `MessageStrip` binding.

## Recipe: custom CSS for domain states

`state` is written as a CSS class suffix on every cell. The library ships defaults only for the four standard `sap.ui.core.ValueState` values. For domain states (`occupied`, `reserved`, `picked`, etc.) provide CSS via `manifest.json > sap.ui5.resources.css`.

The demo's state stylesheet lives at [`webapp/css/gridvis-dynamicgrid-states.css`](../../packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css) and demonstrates the rule pattern (`.ui5MiscUtilDynamicGridCell--occupied { ... }`).

## Known gotchas

- **Arrays through `setProperty`, not `setData` merge.** `setData(nextData, true)` merges index-by-index and cannot shrink an array. For topology changes (merge, unmerge, placeholder insertion, preset load) call `model.setProperty("/items", next)`.
- Placeholder insertion uses the bound coordinates of the pressed placeholder (`event.getParameter("gridX" / "gridY")`) and creates a new item with default spans and `present: true`. Any existing (absent) item at the same `gridX`/`gridY` is removed first, so the cell never holds two items. The new cell becomes the selection, so the editor shows it rather than the absent item it replaced.
- **Seed empty positions with absent `fillDirection: "None"` items.** A position with no item at all defaults to Row fill, so the first cell added to an empty row would stretch across the whole row. Clear grid and growing Columns/Rows therefore fill every uncovered position with an absent `None` item, which renders as a single placeholder until it is replaced.
- The selection highlight is bound declaratively through `DynamicGridItem.customClass` (see the minimal-grid snippet above), so it survives grid-only re-renders.
- On a narrow viewport the cell editor wraps below the grid (the two panels share a wrapping `FlexBox`), so editing a cell means scrolling away from it. Fine for a playground; a production editor would rather use a dialog or a side panel.
- The Shift-based multi-select also works from the keyboard: <kbd>Shift</kbd> + <kbd>Enter</kbd> and <kbd>Shift</kbd> + <kbd>Space</kbd> fire `itemPress` with `browserEvent.shiftKey === true`.
