> [Docs](../README.md) › [Recipes](README.md) › `gridvis/dynamicgrid`

# gridvis/dynamicgrid

`DynamicGrid` renders a row/column-positioned grid where absent cells (`present=false`) yield their space to remaining cells in the same column (vertical pass) and then the same row (horizontal pass). The library calls this Adaptive Track Redistribution; each item's `fillDirection` / `fillScope` control propagation. Designed for backend-emitted shapes: warehouse bins, server racks, parking maps, shelving.

**Demo view:** [`view/GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) · [`controller/GridvisDynamicGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts)

**Lib reference:** [gridvis/dynamicgrid](../controls/dynamicgrid.md)

## Recipe: minimal grid bound to a JSONModel

Items are bound with `gridX`/`gridY` (1-based coordinates), `spanX`/`spanY`, and `present`. Placeholders appear for uncovered positions when `showPlaceholders="true"`; turn them off for display-only grids. An `InvisibleText` referenced through `ariaLabelledBy` gives the grid an accessible name, and `customClass` binds the playground's selection highlight. The demo also binds `gap`, `placeholderClass` and `tooltip` on the grid; they are left out below.

```xml
<core:InvisibleText id="mainGridLabel" text="Dynamic grid playground" />
<gridvis:DynamicGrid id="mainGrid" width="100%" height="100%"
    ariaLabelledBy="mainGridLabel"
    maxCols="{/columns}" maxRows="{/rows}"
    showPlaceholders="{/showPlaceholders}"
    itemPress=".onItemPress"
    placeholderPress=".onPlaceholderPress"
    items="{/items}">
    <gridvis:DynamicGridItem gridX="{gridX}" gridY="{gridY}"
        spanX="{spanX}" spanY="{spanY}" present="{present}"
        fillDirection="{fillDirection}" fillScope="{fillScope}"
        title="{title}" subtitle="{subtitle}" state="{state}"
        customClass="{= ${/selectedKeys}.indexOf(${gridX} + '-' + ${gridY}) !== -1 ? 'ui5MiscUtilDynamicGridCell--playgroundSelected' : '' }" />
</gridvis:DynamicGrid>
```

See: [`GridvisDynamicGrid.view.xml` lines 47-64](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml#L47-L64).

## Recipe: merge selected cells into one anchor

A merge requires the selection to form a **filled rectangle**: every present cell inside the selection's bounding rectangle must itself be in the selection. An L-shape (for example `a1`, `b1`, `b2` with `a2` unselected) would otherwise absorb `a2` into the anchor's footprint, so the controller stores the offending cell's label in `/mergeError`, which an inline `MessageStrip` formats with the i18n text `dynamicgrid.mergeError`, and leaves `/items` untouched. On a valid selection the top-left anchor grows to cover the rectangle and every other item inside it is marked `present=false`. Absorbed items are reset to 1x1, so a previously merged anchor does not leave overlapping absent spans. The redistribution pass takes over and reclaims the vacated rows and columns into the anchor.

```typescript
public onMerge(): void {
    const model = this._model();
    const selected = (model.getProperty("/selectedKeys") as string[]) ?? [];
    const items = this._items();
    const selectedItems = items.filter((it) => selected.includes(GridvisDynamicGrid._keyOf(it)));
    // Compute minX, minY, maxX, maxY from selectedItems

    // Reject non-rectangular selections before mutating /items.
    const selectedKeys = new Set(selected);
    const offending = items.find(
        (it) =>
            it.present &&
            !selectedKeys.has(GridvisDynamicGrid._keyOf(it)) &&
            it.gridX >= minX &&
            it.gridX <= maxX &&
            it.gridY >= minY &&
            it.gridY <= maxY,
    );
    if (offending) {
        model.setProperty("/mergeError", GridvisDynamicGrid._labelOf(offending));
        return;
    }
    model.setProperty("/mergeError", "");

    const anchor = items.find((it) => it.gridX === minX && it.gridY === minY);
    if (!anchor) return;
    const anchorKey = GridvisDynamicGrid._keyOf(anchor);

    const next = items.map((it): PlaygroundItem => {
        const key = GridvisDynamicGrid._keyOf(it);
        if (key === anchorKey) {
            return {
                ...it,
                spanX: maxX - minX + 1,
                spanY: maxY - minY + 1,
                present: true,
            };
        }
        if (it.gridX >= minX && it.gridX <= maxX && it.gridY >= minY && it.gridY <= maxY) {
            // "None" so the absorbed cell does not redistribute its row
            // space against the anchor's footprint.
            return { ...it, present: false, spanX: 1, spanY: 1, fillDirection: "None" };
        }
        return it;
    });

    model.setProperty("/selectedKeys", [anchorKey]);
    this._setItems(next);
    // ...then syncs /editor to the anchor
}
```

The `MessageStrip` is bound with `visible="{= !!${/mergeError} }"` so the rejection surfaces next to the Merge button. `onItemPress`, `onUnmerge`, and `onReset` clear `/mergeError` again as soon as the user adjusts the selection.

Toggling the **Present** switch off resets the cell's `fillDirection` to `"None"` so the grey-hatched placeholder appears at that position; set the Fill Direction dropdown back to `"Row"` or `"Column"` afterwards to have the cleared cell redistribute its space into the neighbors instead. Cells absorbed by a merge take `fillDirection: "None"` for the same reason: leftover row fill would distort the anchor's footprint.

See: [`GridvisDynamicGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts) (`onMerge`) and [`GridvisDynamicGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) for the `MessageStrip` binding.

## Recipe: custom CSS for domain states

`state` is written as a CSS class suffix on every cell. The library ships defaults only for the four standard `sap.ui.core.ValueState` values. For domain states (`occupied`, `reserved`, `picked`, etc.) provide CSS via `manifest.json > sap.ui5.resources.css`.

The demo's state stylesheet lives at [`webapp/css/gridvis-dynamicgrid-states.css`](../../packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css) and demonstrates the rule pattern (`.ui5MiscUtilDynamicGridCell--occupied { ... }`).

## Known gotchas

- **Arrays through `setProperty`, not `setData` merge.** `setData(nextData, true)` merges index-by-index and cannot shrink an array. For topology changes (merge, unmerge, placeholder insertion, preset load) call `model.setProperty("/items", next)`.
- Placeholder insertion uses the bound coordinates of the pressed placeholder (`event.getParameter("gridX" / "gridY")`) and creates a new item with default spans and `present: true`. Any existing (absent) item at the same `gridX`/`gridY` is removed first, so the cell never holds two items.
- The selection highlight is bound declaratively through `DynamicGridItem.customClass` (see the minimal-grid snippet above), so it survives grid-only re-renders.
- The Shift-based multi-select also works from the keyboard: Shift+Enter and Shift+Space fire `itemPress` with `browserEvent.shiftKey === true`.
