# spatial/dynamicgrid

`DynamicGrid` renders a row-and-column grid where absent cells (`present=false`) yield their space to remaining cells. It redistributes space vertically within each column first, then horizontally within each row. The library calls this Adaptive Track Redistribution. Each item's `fillDirection` and `fillScope` control how space propagates. Use it for backend-defined layouts such as warehouse bins, server racks, parking maps, and shelving.

**Demo view:** [`view/GridvisDynamicGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) · [`controller/GridvisDynamicGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts)

**Lib reference:** [spatial/dynamicgrid](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/dynamicgrid.md)

## Recipe: minimal grid bound to a JSONModel

Bind each item's `gridX` and `gridY` (1-based coordinates), `spanX` and `spanY`, and `present`. Set `showPlaceholders="true"` to render placeholders for uncovered positions, or turn it off for display-only grids. Reference an `InvisibleText` via `ariaLabelledBy` for an accessible name, and bind `customClass` for the selection highlight.

```xml
<core:InvisibleText id="mainGridLabel" text="{i18n>dynamicGrid.dynamicGridPlayground_2}" />
<Panel id="gridPanel" height="{/gridHeight}">
	<dynamicgrid:DynamicGrid id="mainGrid" width="100%" height="100%"
		ariaLabelledBy="mainGridLabel"
		gap="{/gap}"
		placeholderClass="{= ${/placeholderAccent} ? 'demoPlaceholderAccent' : '' }"
		maxCols="{/columns}" maxRows="{/rows}"
		showPlaceholders="{/showPlaceholders}"
		itemPress=".onItemPress"
		placeholderPress=".onPlaceholderPress"
		items="{/items}">
		<dynamicgrid:DynamicGridItem gridX="{gridX}" gridY="{gridY}"
			spanX="{spanX}" spanY="{spanY}" present="{present}"
			fillDirection="{fillDirection}" fillScope="{fillScope}"
			title="{title}" subtitle="{subtitle}" state="{state}"
			customClass="{= ${/selectedKeys}.indexOf(${gridX} + '-' + ${gridY}) !== -1 ? 'ui5MiscUtilDynamicGridCell--playgroundSelected' : '' }" />
	</dynamicgrid:DynamicGrid>
</Panel>
```

See: [`GridvisDynamicGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml).

## Recipe: merge selected cells into one anchor

A merge requires the selection to form a **filled rectangle**. Every present item overlapping the selection's bounding rectangle must be selected, and the top-left anchor must be a selected present item. An L-shape (such as `a1`, `b1`, `b2` without `a2`) would absorb `a2` into the anchor. In that case, the controller writes the offending cell's label to `/mergeError` and leaves `/items` unchanged. An inline `MessageStrip` formats `/mergeError` with the i18n key `dynamicgrid.mergeError`. On a valid selection, the top-left anchor expands to cover the rectangle and all other items inside it become `present=false`. Absorbed items reset to 1×1 so previously merged anchors do not leave overlapping absent spans. The redistribution pass then reclaims the vacated rows and columns.

```ts
public onMerge(): void {
	const model = this._model();
	const selected = model.getProperty("/selectedKeys") ?? [];
	if (selected.length < 2) return;
	const items = this._items();
	const selectedItems = items.filter((it) => selected.includes(keyOf(it)));
	if (selectedItems.length < 2) return;

	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const it of selectedItems) {
		if (it.gridX < minX) minX = it.gridX;
		if (it.gridY < minY) minY = it.gridY;
		if (it.gridX + it.spanX - 1 > maxX) maxX = it.gridX + it.spanX - 1;
		if (it.gridY + it.spanY - 1 > maxY) maxY = it.gridY + it.spanY - 1;
	}

	// Reject non-rectangular selections: every present item overlapping the
	// bounding rect must be in the selection, otherwise the merge would
	// overlap or absorb unselected present items.
	const selectedKeys = new Set(selected);
	const offending = items.find(
		(it) =>
			it.present &&
			!selectedKeys.has(keyOf(it)) &&
			intersectsRect(it, minX, minY, maxX, maxY),
	);
	if (offending) {
		model.setProperty("/mergeError", labelOf(offending));
		return;
	}

	const anchor = selectedItems.find(
		(it) => it.present && it.gridX === minX && it.gridY === minY,
	);
	if (!anchor) {
		const topLeft = items.find((it) => it.gridX === minX && it.gridY === minY);
		model.setProperty("/mergeError", topLeft ? labelOf(topLeft) : `(${minX}, ${minY})`);
		return;
	}
	model.setProperty("/mergeError", "");
	const anchorKey = keyOf(anchor);

	// Hidden cells covered by a previous merge fall outside the new rectangle.
	model.setProperty("/stash", splitMerges(model.getProperty("/stash"), selectedItems));
	const next = items.map((it): PlaygroundItem => {
		const key = keyOf(it);
		if (key === anchorKey) {
			return withSpan(it, maxX - minX + 1, maxY - minY + 1);
		}
		if (it.gridX >= minX && it.gridX <= maxX && it.gridY >= minY && it.gridY <= maxY) {
			// Nested merges flatten to single cells. Keep the original gap or fill rule.
			const beforeMerge = it.beforeMerge ?? {
				present: it.present,
				fillDirection: it.fillDirection,
			};
			return {
				...withSpan(it, 1, 1),
				beforeMerge,
				present: false,
				fillDirection: "None",
			};
		}
		return it;
	});

	model.setProperty("/selectedKeys", [anchorKey]);
	this._setItems(next);
	model.setProperty("/editor", {
		...model.getData().editor,
		present: true,
		fillDirection: anchor.fillDirection,
		fillScope: anchor.fillScope,
	});
	// Merge just disabled itself; move focus to the merged cell instead of the next input.
	(this.byId("mainGrid") as DynamicGrid | undefined)
		?.getItems()
		.find((it) => it.getKey() === anchorKey)
		?.focus();
}
```

The `MessageStrip` binds `visible="{= !!${/mergeError} }"` so rejections appear next to the Merge button. After a merge succeeds, the Merge button disables itself. The handler then moves focus to the merged cell instead of letting focus drop to the next input. `onItemPress`, `onUnmerge`, and `onReset` clear `/mergeError` as soon as the user changes the selection.

Toggling **Present** off resets the cell's `fillDirection` to `"None"` so a gray-hatched placeholder appears at that position. Set **Fill Direction** back to `"Row"` or `"Column"` to let neighbors reclaim that space instead. Cells absorbed by a merge also reset to `fillDirection: "None"` so they stay clean placeholders if the anchor unmerges later (`GridEngine` ignores absent rules on cells already occupied by a present anchor).

See: [`GridvisDynamicGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisDynamicGrid.controller.ts) (`onMerge`) and [`GridvisDynamicGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml) for the `MessageStrip` binding.

## Recipe: custom CSS for domain states

`state` is written as a CSS class suffix on every cell. The library ships defaults only for the four standard `sap.ui.core.ValueState` values. For domain states (`occupied`, `reserved`, `picked`, etc.) provide CSS via `manifest.json > sap.ui5.resources.css`.

The demo's state stylesheet lives at [`webapp/css/gridvis-dynamicgrid-states.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css) and demonstrates the rule pattern (`.ui5MiscUtilDynamicGridCell--active { ... }`).

## Known gotchas

- **Update arrays with `setProperty`, not `setData(..., true)`.** `setData(nextData, true)` merges by index and cannot shrink an array. Call `model.setProperty("/items", next)` for topology changes such as merge, unmerge, placeholder insertion, and preset load.
- **Placeholder insertion replaces any absent item at those coordinates.** The handler reads `gridX` and `gridY` from the event and creates a new item with default spans and `present: true`. It removes any existing absent item at that position first so a cell never holds two items. It then selects the new cell so the editor displays it.
- **Seed empty positions with absent `fillDirection: "None"` items.** An uncovered position with no item defaults to Row fill, causing the first added cell to stretch across the row. Clear grid and column/row growth therefore fill uncovered positions with absent `None` items that render as single placeholders until replaced.
- **Bind the selection highlight via `DynamicGridItem.customClass`.** Declarative binding (shown in the minimal-grid snippet above) survives grid-only re-renders.
- **Use a dialog or side panel for production editors.** On narrow viewports, the playground's wrapping `FlexBox` moves the cell editor below the grid, which requires scrolling.
- **Shift-based multi-select also works with the keyboard.** <kbd>Shift</kbd> + <kbd>Enter</kbd> and <kbd>Shift</kbd> + <kbd>Space</kbd> fire `itemPress` with `browserEvent.shiftKey === true`.
