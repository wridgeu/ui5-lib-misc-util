# spatial/cellgrid

`CellGrid` is the full-featured CSS-Grid control. It supports rotation, placement modes (`Strict` / `NearestFit`), swap modes (`None` / `Single` / `Multi`), indicator overlays, and `dropFilter` for position-based drop rules. The demo playground lets you toggle scenario presets side by side and test rotation-aware custom content. For warehouse names (tray, shelf board, rack level), see [API reference § Vocabulary](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/index.md#vocabulary).

**Demo:** [`GridvisCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGrid.view.xml) · [`GridvisCellGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCellGrid.controller.ts)

**Lib reference:** [spatial/cellgrid](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md)

## Recipe: standard bound `CellGrid`

Items bind column and row coordinates, spans, `state`, `movable`, and `displaceable`. Container properties (`columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, `rotation`, `cornerShape`, `accent`, and DnD/resize toggles) bind to a playground model so scenario presets can change them at runtime. A production app typically hard-codes most of these values.

```xml
<cellgrid:CellGrid id="demoCellGrid"
	visible="{= ${playground>/activePreset} !== 'content'}"
	ariaLabelledBy="cellGridIntroTitle"
	columns="{playground>/columns}" rows="{playground>/rows}"
	cellWidth="{playground>/cellWidth}" cellHeight="{playground>/cellHeight}"
	width="{playground>/width}" height="{playground>/height}"
	gap="{playground>/gap}"
	rotation="{= parseInt(${playground>/rotation}) }"
	cornerShape="{playground>/cornerShape}"
	accent="{playground>/accent}"
	title="{playground>/title}"
	subtitle="{playground>/subtitle}"
	headerTextAlign="{playground>/headerTextAlign}"
	dragDropEnabled="{playground>/dragDropEnabled}"
	swapMode="{playground>/swapMode}"
	autoUpdate="{playground>/autoUpdate}"
	rotateEnabled="true"
	showDebugGrid="{playground>/showDebugGrid}"
	showSwapDestination="{playground>/showSwapDestination}"
	placementMode="{playground>/placementMode}"
	resizeEnabled="{playground>/resizeEnabled}"
	press=".onCellPress"
	dragStart=".onDragStart"
	dragEnd=".onDragEnd"
	dropRequested=".onDropRequested"
	drop=".onCellDrop"
	rotateRequested=".onRotateRequested"
	resizeRequested=".onResizeRequestedLog"
	resize=".onResizeLog"
	items="{cellgrid>/items}">
	<cellgrid:customData>
		<core:CustomData key="mute-focus-hover" value="{= ${playground>/muteFocusHover} ? 'true' : 'false' }" writeToDom="true" />
	</cellgrid:customData>
	<cellgrid:CellGridItem
		key="{cellgrid>key}"
		column="{cellgrid>column}" row="{cellgrid>row}"
		columnSpan="{cellgrid>columnSpan}" rowSpan="{cellgrid>rowSpan}"
		title="{cellgrid>title}" subtitle="{cellgrid>subtitle}"
		state="{cellgrid>state}"
		movable="{cellgrid>movable}"
		displaceable="{cellgrid>displaceable}"
		resizable="{cellgrid>resizable}"
		rotation="{cellgrid>rotation}"
		visible="{cellgrid>visible}" />
</cellgrid:CellGrid>
```

See: [`GridvisCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGrid.view.xml).

## Recipe: outer shell header via properties or aggregation

The playground's **Look** panel binds `title` and `subtitle` to live inputs so you can watch the outer shell update. The header renders whenever `title`, `subtitle`, or the `header` aggregation is non-empty. It is suppressed only when all three are empty.

```xml
<cellgrid:CellGrid
    title="{playground>/title}"
    subtitle="{playground>/subtitle}"
    ... >
  ...
</cellgrid:CellGrid>
```

For richer header content (such as a status badge, icons, or custom layout), skip the properties and fill the `header` aggregation. This matches the `CompartmentGrid` EWM panel pattern: when the aggregation is non-empty, the renderer ignores `title` and `subtitle`. Place an `ObjectStatus` in the header to show HU-level status. The control has no shell-level `state` property because the aggregation path already provides proper text and accessibility.

```xml
<cellgrid:CellGrid ...>
  <cellgrid:header>
    <Title text="HU-001" level="H4" />
    <ObjectStatus state="Success" text="Ready to ship" />
  </cellgrid:header>
  ...
</cellgrid:CellGrid>
```

Accessibility contract: [API reference § Outer shell header](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#outer-shell-header).

## Recipe: rotation-aware custom content

When custom content in the `content` aggregation must react to item rotation (counter-rotate, swap layouts, or adjust typography), bind `CustomData[key="rotation-aware"]` to the grid's rotation value. Then write CSS rules against the resulting `data-rotation-aware` attribute. The library does not reflow content on rotation, so consumers handle it this way.

```xml
<cellgrid:CellGridItem key="dash-1" column="1" row="1" columnSpan="2" rowSpan="1" state="success">
	<VBox>
		<customData>
			<core:CustomData key="rotation-aware"
				value="{= ${playground>/rotationAwareContent} ? ${playground>/rotation} : 'none' }"
				writeToDom="true" />
		</customData>
		<Title text="{i18n>basicCellGrid.dashboard}" level="H5" titleStyle="H6" />
		<ProgressIndicator percentValue="72" displayValue="72%" state="Success" />
	</VBox>
</cellgrid:CellGridItem>
```

See: [`GridvisCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGrid.view.xml).

## Recipe: `dropFilter` for position-based drop rules

`dropFilter` is a function-typed property. Set it in XML (`dropFilter=".isDropAllowed"`) or at runtime via `setDropFilter(fn)`, and pass `null` to clear it. The demo uses the setter because it switches modes at runtime. Returning `false` paints the drop indicator `Blocked` during drag and prevents the drop. To show a full swap preview before rejecting, use `dropRequested.preventDefault()` instead.

The demo's "No-drop: dropFilter (non-visual)" mode installs a filter that vetoes any target inside a static set of cells:

```ts
const filter =
	noDropZoneMode === "filter"
		? (_item: CellGridItem, column: number, row: number) => !isNoDropCell(column, row)
		: null;
(this.byId("demoCellGrid") as CellGrid).setDropFilter(filter);
(this.byId("demoCellGridCustom") as CellGrid).setDropFilter(filter);
```

See: [`GridvisCellGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCellGrid.controller.ts) (`applyNoDropMode`).

## Recipe: mute focus and hover

Warehouse and handheld apps often use cell selection as the only active visual signal, without a browser focus ring or sticky `:hover` shadow. Each `spatial` grid control exposes per-state CSS variables. Set them to `none` in consumer CSS to stop those indicators from painting. Library CSS loads first, so consumer rules win by cascade order without `!important`. Focus movement and selection updates keep working as usual. Only the visual styling is suppressed.

Both CellGrid instances bind a `CustomData` with `writeToDom` to the toggle, so the rule follows the model with no controller code:

```xml
<cellgrid:customData>
	<core:CustomData key="mute-focus-hover" value="{= ${playground>/muteFocusHover} ? 'true' : 'false' }" writeToDom="true" />
</cellgrid:customData>
```

See: [`GridvisCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGrid.view.xml).

`packages/demo-app/webapp/css/gridvis-states.css`:

```css
[data-mute-focus-hover="true"] {
	--ui5MiscUtilCellGridCell-focusOutline: none;
	--ui5MiscUtilCellGridCell-restingShadow: none;
	--ui5MiscUtilCellGridCell-hoverShadow: none;
	--ui5MiscUtilCellGridCell-nestedRestingShadow: none;
	--ui5MiscUtilCellGridCell-nestedHoverShadow: none;
}
```

`CellGrid` and `BasicCellGrid` cells have a baseline drop-shadow that `:hover` replaces because CSS `box-shadow` is single-valued. Setting only `-hoverShadow: none` leaves the resting shadow visible and removes it on hover, which is the opposite of muting hover. Set `-restingShadow` and `-hoverShadow` together to keep the cell flat at all times. To keep the baseline lift while masking hover changes, set `-hoverShadow` to the same value as `-restingShadow`.

This mute is input-source-agnostic. While the attribute is set, keyboard Tab and arrow navigation also hide the focus ring. Use it only in contexts (such as handhelds or kiosks) where dropping the keyboard focus indicator is acceptable. The main hover use case is sticky hover on combi-devices, where a touch tap leaves a stale pointer on a cell.

The same per-control variable pattern applies to `CompartmentGrid`, `BasicCellGrid`, and `DynamicGrid`. Each `spatial` control guide documents the relevant variable name(s). `CompartmentGrid` and `DynamicGrid` only ship a focus variable (no hover styles).

Demo view: [`GridvisCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGrid.view.xml) (**Behavior** panel, "Mute focus / hover" CheckBox).

## Resize

Demo view: [`view/GridvisCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGrid.view.xml). Toggle the "Resize" checkbox in the **Behavior** panel to enable corner-grip dragging on every cell. Or pick **Resize** in the **Item layout** dropdown (**Quick Start** panel) to load edge cases such as pinned-neighbor blocking, item rotation, and per-item opt-out.

Cross-reference: [API reference § spatial/cellgrid > Resize](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#resize).

Set `resizeEnabled` on the control to enable resizing globally. Use `CellGridItem.resizable` (default `true`) for per-item opt-out. It is independent of `movable`, so a non-movable item can still be resized. The Resize preset combines a primary drag target, a pinned neighbor that blocks growth, a 90-degree rotated item, and a non-resizable item.

```xml
<cellgrid:CellGrid id="demoCellGrid"
    resizeEnabled="{playground>/resizeEnabled}"
    resizeRequested=".onResizeRequestedLog"
    resize=".onResizeLog"
    items="{cellgrid>/items}">
    <cellgrid:CellGridItem
        key="{cellgrid>key}"
        column="{cellgrid>column}" row="{cellgrid>row}"
        columnSpan="{cellgrid>columnSpan}" rowSpan="{cellgrid>rowSpan}"
        title="{cellgrid>title}" subtitle="{cellgrid>subtitle}"
        state="{cellgrid>state}"
        movable="{cellgrid>movable}"
        displaceable="{cellgrid>displaceable}"
        resizable="{cellgrid>resizable}"
        rotation="{cellgrid>rotation}" />
</cellgrid:CellGrid>
```

Plain TwoWay bindings map an undefined model value to the property defaults (`true` / `0`). Expression bindings are one-way, so toolbar or <kbd>R</kbd>-key writes would stick on reused item clones when the layout preset changes.

The selected-item controls below the toolbar include a `Resizable` checkbox. Toggle it at runtime to verify the gating cascade (`movable="false"` with `resizable="true"` still shows a grip).

Resize never displaces neighbors. Growing into another item (pinned or not) or off the grid paints the indicator red and fires no event.

Pointer gestures and keyboard arrows follow the visual axis. Moving visually right grows whichever logical span faces right. On a 90-degree or 270-degree rotated item, Right grows `rowSpan` because that span renders as the cell's width.

Control rotation also moves the corner a cell grows away from. The grip and arrow keys follow that corner. At `rotation="90"`, the grip sits bottom-left and Left grows the cell. Step the **Rotation** dropdown in the **Geometry** panel through 90, 180, and 270 to watch the grip move.

Keyboard cheat sheet:

| Key                                 | Action                                                            |
| ----------------------------------- | ----------------------------------------------------------------- |
| <kbd>Shift</kbd> + <kbd>Space</kbd> | Enter resize mode on focused cell (or commit if already resizing) |
| Arrow toward grip                   | Grow span (the grip's edges travel)                               |
| Arrow away from grip                | Shrink span (clamped to 1)                                        |
| <kbd>Space</kbd>                    | Commit and exit resize mode                                       |
| <kbd>Escape</kbd>                   | Cancel without committing                                         |
| <kbd>R</kbd>                        | Ignored in resize mode                                            |

Outside resize mode, <kbd>R</kbd> rotates only without <kbd>Ctrl</kbd>, <kbd>Cmd</kbd>, or <kbd>Alt</kbd>, so <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>R</kbd> still reloads the page. Keys typed inside controls in the `header` aggregation or item `content` (<kbd>Space</kbd>, arrows, <kbd>Home</kbd>, <kbd>End</kbd>, <kbd>R</kbd>, <kbd>Shift</kbd> + <kbd>Space</kbd>) stay with those controls. The grid does not intercept them.

---

## spatial/cellgrid (EWM V4)

> [!NOTE]
> Runs locally against the `fe-mockserver` OData V4 service (`npm start` -> `#/gridvis-cellgrid-v4`).

This recipe binds `CellGrid` to an OData V4 EWM handling-unit service. One parent HU acts as the grid container, and its `_HandlingUnitItem` navigation supplies the cell items. A single `CellGridItem` template handles both nested-HU lines (`HandlingUnitTypeOfContent="2"`, expanding `_NestedHandlingUnit`) and material lines (`HandlingUnitTypeOfContent="1"`) via composite bindings and formatters.

**Demo:** [`GridvisCellGridV4.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGridV4.view.xml) · [`GridvisCellGridV4.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCellGridV4.controller.ts)

### Recipe: panel context binding and item aggregation

Bind the parent HU as the Panel's context. The `CellGrid` `items` binding follows `_HandlingUnitItem` from that context. This keeps the HU key in one place and resolves both the Panel header and grid items against the same entity.

Declare `xmlns:core="sap.ui.core"` and `core:require="{ formatter: 'demo/util/app/model/formatter' }"` on the view. UI5 resolves the formatter functions directly from the module.

```xml
<Panel
	class="sapUiSmallMarginBottom"
	binding="{
		path: 'v4hu>/HandlingUnit(HandlingUnitExternalID=\'HU-T-1710-001\',Warehouse=\'1710\')',
		events: { patchCompleted: '.onPatchCompleted' }
	}">
	<headerToolbar>
		<Toolbar>
			<Title id="huGridTitle" text="{i18n>cellGridV4.topHUHUT1710}" level="H2" />
			<ToolbarSpacer />
			<Button text="{i18n>v4ResetLayout}" icon="sap-icon://reset" press=".onResetLayout" />
		</Toolbar>
	</headerToolbar>
	<!-- Fixed 9rem tracks (minmax opts out of shrinking) scroll sideways on a phone. -->
	<ScrollContainer horizontal="true" vertical="false" width="100%">
		<cellgrid:CellGrid
			id="huGrid"
			ariaLabelledBy="huGridTitle"
			columns="4"
			rows="2"
			cellWidth="minmax(9rem, 9rem)"
			cellHeight="6.5rem"
			gap="0.4rem"
			accent="{viewState>/options/accent}"
			cornerShape="{viewState>/options/cornerShape}"
			dragDropEnabled="true"
			autoUpdate="true"
			swapMode="{viewState>/options/swapMode}"
			placementMode="{viewState>/options/placementMode}"
			resizeEnabled="{viewState>/options/resize}"
			rotateEnabled="true"
			items="{
				path: 'v4hu>_HandlingUnitItem',
				parameters: {
					'$expand': '_NestedHandlingUnit,_LayoutPosition',
					'$orderby': '_LayoutPosition/Row,_LayoutPosition/Column'
				}
			}"
			drop=".onHuDrop"
			dropRequested=".onHuDropRequested"
			press=".onHuPress"
			dragStart=".onHuDragStart"
			dragEnd=".onHuDragEnd"
			rotateRequested=".onHuRotateRequested"
			resize=".onHuResize">
			<cellgrid:items>
				<cellgrid:CellGridItem
					key="{v4hu>StockItemUUID}"
					column="{ path: 'v4hu>_LayoutPosition/Column', mode: 'TwoWay' }"
					row="{ path: 'v4hu>_LayoutPosition/Row', mode: 'TwoWay' }"
					columnSpan="{ path: 'v4hu>_LayoutPosition/ColumnSpan', mode: 'TwoWay' }"
					rowSpan="{ path: 'v4hu>_LayoutPosition/RowSpan', mode: 'TwoWay' }"
					title="{
						parts: [
							'v4hu>HandlingUnitTypeOfContent',
							'v4hu>HandlingUnitNestedExternalID',
							'v4hu>Material'
						],
						formatter: 'formatter.grid.huItem.title'
					}"
					subtitle="{
						parts: [
							'v4hu>HandlingUnitTypeOfContent',
							{ path: 'v4hu>_NestedHandlingUnit/GrossWeight', targetType: 'any' },
							'v4hu>_NestedHandlingUnit/WeightUnit',
							{ path: 'v4hu>HandlingUnitQuantity', targetType: 'any' },
							'v4hu>HandlingUnitQuantityUnit'
						],
						formatter: 'formatter.grid.huItem.subtitle'
					}"
					state="{
						parts: [
							{ path: 'v4hu>HandlingUnitTypeOfContent' },
							{ path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' },
							{ path: 'v4hu>_NestedHandlingUnit/EWMHUContentChangeIsBlocked', targetType: 'any' },
							{ path: 'v4hu>_NestedHandlingUnit/HandlingUnitIsClosed', targetType: 'any' },
							{ path: 'v4hu>_NestedHandlingUnit/EWMHandlingUnitIsInStock', targetType: 'any' }
						],
						formatter: 'formatter.grid.huState'
					}"
					movable="{
						parts: [
							{ path: 'v4hu>HandlingUnitTypeOfContent', targetType: 'any' },
							{ path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' }
						],
						formatter: 'formatter.grid.huItem.movable'
					}"
					displaceable="{
						parts: [
							{ path: 'v4hu>HandlingUnitTypeOfContent', targetType: 'any' },
							{ path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' }
						],
						formatter: 'formatter.grid.huItem.movable'
					}" />
			</cellgrid:items>
		</cellgrid:CellGrid>
	</ScrollContainer>
</Panel>
```

### `targetType: 'any'` on composite binding parts over `Edm.Boolean` and `Edm.Decimal`

The OData V4 model formats `Edm.Boolean` fields through its default type formatter. In a composite binding, each part arrives at the formatter as the string `"Yes"` or `"No"` instead of a boolean. This happens because composite bindings use `String` as their internal transport type. Formatters that check truthiness fail silently because `if (movementBlocked)` is always true for `"Yes"`.

To fix this, add `targetType: 'any'` to each boolean part. The V4 model then skips type formatting and passes the raw boolean to the composite binding. Without this fix, you may also see `FormatException: EnumType sap.ui.model.odata.type.Boolean: 1 is not a valid boolean value`.

`Edm.Decimal` parts need the same override. The subtitle's `_NestedHandlingUnit/GrossWeight` and `HandlingUnitQuantity` parts set `targetType: 'any'`. Without it, the V4 Decimal type passes a locale-formatted string (such as `85,500` in `de-DE`), which `parseFloat` in `quantityWithUnit` truncates to `85`. String parts like `HandlingUnitTypeOfContent` can omit `targetType` because the default formatter leaves strings unchanged.

### `autoUpdate: true` for V4 TwoWay binding

`autoUpdate="true"` tells `CellGrid` to call `setColumn`, `setRow`, and the span setters on `CellGridItem` immediately when a drop commits. Because coordinates bind `TwoWay` through `_LayoutPosition`, each setter triggers a V4 PATCH on the sibling `HandlingUnitItemLayoutPosition` entity. The model's default `$auto` update group sends all setters from one drop in a single `$batch`. Application groups like `'huGroup'` use `SubmitMode.API` and require an explicit `submitBatch`, so the demo omits them.

The `drop` event only signals that the PATCH is queued. The backend result arrives via the `patchCompleted` event (`success` parameter) on the binding that owns the request. With `autoExpandSelect`, the relative `items` binding sends no request of its own because its `$expand` merges into the Panel's request. Attach `patchCompleted` to the Panel's context binding through its `events` object. The demo logs each queued drop as `OK` or `ERR` there.

Check `result.success` inside the `drop` handler. When a `dropRequested` handler calls `event.preventDefault()`, the control fires `drop` with `result.success = false` and skips setter calls. The handler logs a `REJECTED` row (unless `dropRequested` already logged it) instead of a misleading success entry. `announce` is the demo `BaseController` wrapper around `InvisibleMessage`.

```ts
/** What users read in messages: the tile's title, the consumer key only as fallback. */
function name(item: Pick<CellGridItem, "getTitle" | "getKey">): string {
    return item.getTitle() || item.getKey();
}

public onHuDropRequested(event: CellGrid$DropRequestedEvent): void {
    const draggedItem = event.getParameter("draggedItem");
    const occupyingItems = event.getParameter("occupyingItems") ?? [];
    const targetColumn = event.getParameter("targetColumn");
    const targetRow = event.getParameter("targetRow");

    const blockingItem = occupyingItems.find((item) => !item.getDisplaceable());
    if (blockingItem) {
        event.preventDefault();
        this._log({
            label: `Drop ${draggedItem ? name(draggedItem) : "?"} → (${targetColumn},${targetRow})`,
            detail: `Blocked by movement-blocked sub-HU ${name(blockingItem)}`,
            status: "BLOCKED",
        });
        this._vetoLogged = true;
    }
}

public onHuDrop(event: CellGrid$DropEvent): void {
    const draggedItem = event.getParameter("draggedItem");
    const targetColumn = event.getParameter("targetColumn");
    const targetRow = event.getParameter("targetRow");
    const displacedPlacements = event.getParameter("displacedPlacements") ?? [];
    const result = event.getParameter("result");

    const vetoLogged = this._vetoLogged;
    this._vetoLogged = false;
    const dragged = draggedItem ? name(draggedItem) : "?";
    if (!result?.success) {
        if (!vetoLogged) {
            this._log({
                label: `Drop ${dragged} → (${targetColumn},${targetRow})`,
                detail: "Rejected: target occupied without swap, or vetoed by the drop filter",
                status: "REJECTED",
            });
        }
        return;
    }

    const detail =
        displacedPlacements.length > 0
            ? `Swap with ${displacedPlacements.map((p) => name(p.item)).join(", ")}`
            : "Plain move";
    const label = `PATCH ${dragged} → _LayoutPosition Column=${targetColumn}, Row=${targetRow}`;
    this._queuePatch({
        label,
        detail,
        summary: this._text("v4SummaryMove", [dragged, targetColumn ?? "", targetRow ?? ""]),
    });
}

/** Panel binding `patchCompleted`: the back end answered the queued PATCHes. */
public onPatchCompleted(event: ODataContextBinding$PatchCompletedEvent): void {
    const success = event.getParameter("success") === true;
    const pending = this._pendingPatches;
    // Any other PATCH on the panel binding fires this too; only a queued drop is ours to report.
    if (!pending.length) return;
    this._pendingPatches = [];
    for (const entry of pending) {
        this._log({ ...entry, status: success ? "OK" : "ERR" });
    }
    const summary = pending.map((p) => p.summary).join("; ");
    let text = this._text("v4StripSaved", [summary]);
    if (!success) {
        // The failed values stay in the binding as pending changes; drop
        // them so the grid shows what the service still holds.
        void (event.getSource() as ODataContextBinding).resetChanges().catch(() => undefined);
        text = this._text("v4StripFailed", [this._latestError()]);
    }
    this._setStrip(text, success ? MessageType.Success : MessageType.Error);
    // The answer arrives after the drop gesture; the strip is no live region.
    this.announce(text, success ? InvisibleMessageMode.Polite : InvisibleMessageMode.Assertive);
}
```

Lifted from [`controller/GridvisCellGridV4.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCellGridV4.controller.ts) (MessageStrip wiring, `_queuePatch`, `_text` and `_latestError`, which reads the newest error from `sap/ui/core/Messaging`, trimmed).

### Recipe: EWM-status CSS for non-ValueState states

The library ships default cell styles only for the four lowercase `ValueState` names (`success`, `error`, `warning`, `information`). EWM lock codes are domain states, not `ValueState` values, so the consumer defines the modifier classes the `state` binding writes onto each cell.

```css
.ui5MiscUtilCellGridCell--MovementBlocked {
	border-color: var(--sapErrorBorderColor);
	background: var(--sapErrorBackground);
}
.ui5MiscUtilCellGridCell--ContentBlocked {
	border-color: var(--sapWarningBorderColor);
	background: var(--sapWarningBackground);
}
.ui5MiscUtilCellGridCell--Closed {
	border-color: var(--sapNeutralBorderColor);
	background: var(--sapNeutralBackground);
	opacity: 0.85;
}
.ui5MiscUtilCellGridCell--InStock {
	border-color: var(--sapSuccessBorderColor);
	background: var(--sapSuccessBackground);
}
.ui5MiscUtilCellGridCell--Material {
	border-color: var(--sapInformationBorderColor);
	background: var(--sapInformationBackground);
}
```

Lifted from [`webapp/css/gridvis-ewm-status.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/gridvis-ewm-status.css) and registered via `manifest.json` `sap.ui5.resources.css`. Theme variables (`var(--sap*)`) flow through light/dark/high-contrast switches automatically.

### Recipe: single template for heterogeneous content

`HandlingUnitTypeOfContent` distinguishes nested-HU lines (`"2"`) from material lines (`"1"`). Branching inside each formatter keeps the binding fully declarative without two `CellGridItem` templates or an `items` factory function.

The view binds the tile state to `formatter.grid.huState`.

```ts
function huState(
	typeOfContent: string | null | undefined,
	movementBlocked: boolean | null | undefined,
	contentBlocked: boolean | null | undefined,
	isClosed: boolean | null | undefined,
	inStock: boolean | null | undefined,
): string {
	if (typeOfContent === "1") return "Material";
	if (movementBlocked) return "MovementBlocked";
	if (contentBlocked) return "ContentBlocked";
	if (isClosed) return "Closed";
	if (inStock) return "InStock";
	return "";
}
```

[`formatter.grid.huItem.title`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/formatter.ts) displays the external HU identifier for nested units and the material number for material lines.

### `_LayoutPosition` is a demo-only side-store

`HandlingUnitItemLayoutPosition` is a demo-only sibling entity joined 1:1 to `HandlingUnitItem` via `_LayoutPosition`. It is not part of real `OP_HANDLINGUNIT_0001`. Real EWM exposes no layout extension, so consumers building a spatial UI choose their own storage model.

This demo shows one option. Alternatives include a CDS extension on the HU item, deriving coordinates from `LogPos` and HU-type dimensions, or fixed grids from packaging-material metadata. `column`, `row`, `columnSpan`, and `rowSpan` accept any data source.

The remaining properties (`HandlingUnitTypeOfContent`, `HandlingUnitNestedExternalID`, `Material`, `_NestedHandlingUnit/EWMHUMovementChangeIsBlocked`, and the other boolean flags) mirror real `OP_HANDLINGUNIT_0001` and require no extension.

### Wrapping and sizing

The grid sets no `width`, so it sizes to its tracks with `gap="0.4rem"`. A plain `cellWidth="9rem"` wraps in `minmax(0, 9rem)` and shrinks on phones until tile names clip. `minmax(9rem, 9rem)` opts out of shrinking, and the surrounding `ScrollContainer` scrolls the fixed tracks sideways. For fluid columns that stretch with the viewport, set `width="100%"` with a relative `cellWidth` such as `1fr` or `minmax(7rem, 1fr)`. The grid takes its accessible name from the panel title via `ariaLabelledBy` because it has no `title` of its own.

`cellHeight="6.5rem"` fits two lines of text (HU ID or material number, plus weight or quantity). Shorter cells clip the subtitle, and taller cells add whitespace.

---

## cellgrid > nesting

> [!NOTE]
> Runs locally against the `fe-mockserver` OData V2 service (`npm start` -> `#/gridvis-cellgrid-nesting`).

This recipe shows EWM-style pack and unpack with nested coordinate frames against a read-only handling-unit service. A pallet declares an inner grid for cartons, and each carton declares an inner grid for totes. Any `CellGridItem` with `innerColumns > 1` or `innerRows > 1` becomes a container. Items whose `parentKey` matches its `key` render inside it.

Drag-and-drop works across frames. Moving a tote into a sibling carton or onto the pallet fires `drop` with `action: "Nest"`. Dropping onto the tray's root grid fires `action: "Unnest"`. Atomic items cannot accept nested items, and packing a container into one of its own descendants is blocked. See [API reference § Nesting (HU-in-HU)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#nesting-hu-in-hu) for the API contract.

**Demo:** [`GridvisCellGridNesting.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCellGridNesting.view.xml) · [`GridvisCellGridNesting.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCellGridNesting.controller.ts) · [`mockdata/v2-hu/`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/mockdata/v2-hu)

Keyboard gestures work inside containers. Press <kbd>Tab</kbd> to reach the pallet and <kbd>ArrowDown</kbd> to enter its inner frame. Press <kbd>Space</kbd> to pick up a carton, then use arrow keys to move it. <kbd>Shift</kbd> + <kbd>Space</kbd> resizes it and <kbd>R</kbd> rotates it within the inner grid. Move a carton out of its pallet using pointer drag or <kbd>Backspace</kbd>/<kbd>PageUp</kbd> during keyboard drag.

### Recipe: nesting from a flat collection

One `BoxSet` read supplies the entire tree. Nesting uses a self-referential foreign key on that flat collection, which `parentKey` consumes directly with no post-processing:

The view loads `formatter.grid.trayRotation` with the same `core:require` declaration as the V4 example.

```xml
<cellgrid:CellGrid id="nestingCellGrid"
	title="{i18n>nesting.gridTitle}"
	key="{v2hu>HandlingUnitUUID}"
	columns="{v2hu>SizeX}"
	rows="{v2hu>SizeY}"
	rotation="{ path: 'v2hu>HandlingUnitOrientation', formatter: 'formatter.grid.trayRotation' }"
	cellWidth="7.5rem"
	cellHeight="11.5rem"
	gap="0.25rem"
	dragDropEnabled="true"
	swapMode="Single"
	autoUpdate="false"
	placementMode="NearestFit"
	dropRequested=".onDropRequested"
	drop=".onDrop"
	press=".onPress"
	dragStart=".onDragStart"
	dragEnd=".onDragEnd"
	items="{v2hu>/BoxSet}">
	<cellgrid:CellGridItem
		key="{v2hu>HandlingUnitUUID}"
		parentKey="{v2hu>EWMHghstLvlHandlingUnitUUID}"
		column="{v2hu>StartPositionX}"
		row="{v2hu>StartPositionY}"
		columnSpan="{v2hu>SizeX}"
		rowSpan="{v2hu>SizeY}"
		innerColumns="{v2hu>InnerSizeX}"
		innerRows="{v2hu>InnerSizeY}"
		visible="{= ${v2hu>StartPositionX} !== null }"
		title="{v2hu>HandlingUnitExternalID}"
		subtitle="{v2hu>Product}"
		tooltip="{v2hu>HandlingUnitExternalID} {v2hu>Product}" />
</cellgrid:CellGrid>
```

Nested frames split their parent's footprint, so cartons and totes get a fraction of a cell. Their labels truncate quickly or hide completely. Binding `tooltip` gives every cell its full label on hover at any depth. It also serves as the accessible name, which `listitem` does not inherit from its content.

The surrounding `VBox` binds the tray element (`{v2hu>/TraySet(guid'...')}`), providing `key`, `columns`, `rows`, and orientation. Items bind the flat `/BoxSet` rather than the tray's `to_Box` navigation. That navigation only returns direct children of the tray, which would omit nested boxes.

Root-level boxes store the tray's UUID in `EWMHghstLvlHandlingUnitUUID` instead of an empty value. That still maps to the root frame because unmatched keys default to root, and the grid's own `key` matches that tray UUID. Services that always populate the parent column need no client-side normalization.

### Recipe: keep unplaced units off the grid

`HU-4001` exists in `BoxSet` with `StartPositionX` and `StartPositionY` set to `null`. Binding `column="{v2hu>StartPositionX}"` alone silently places it at column 1, row 1 because `ManagedObject#validateProperty` converts `null` to the property default. Unplaced units would then stack on that cell and corrupt collision checks.

```xml
visible="{= ${v2hu>StartPositionX} !== null }"
```

An invisible item is not rendered, is not a collision occupant, is not a drop target, and is not reachable by keyboard navigation.

### Recipe: commit through a function import

Every entity set on this service is `sap:updatable="false"`, so `TwoWay` binding with `autoUpdate="true"` cannot write back. Any PATCH would be rejected. Positions update only through the `PackOnTray` function import.

With `autoUpdate="false"`, the control writes nothing. The handler reads the destination keys, calls the function import, and refreshes the binding:

```ts
public onDrop(event: CellGrid$DropEvent): void {
	const result = event.getParameter("result");
	const draggedItem = event.getParameter("draggedItem");
	const targetColumn = event.getParameter("targetColumn")!;
	const targetRow = event.getParameter("targetRow")!;
	const targetParentKey = event.getParameter("targetParentKey")!;
	// Every displaced unit lands in the frame the dragged one left: the
	// same frame for a swap, the vacated one for a cross-frame exchange.
	const sourceParentKey = event.getParameter("sourceParentKey")!;

	if (!result?.success || !draggedItem) return;
	// Nothing moved, so there is nothing to write.
	if (GridvisCellGridNesting.isNoOpDrop(event)) return;

	// One write per moved unit, displaced ones included. Read keys now: the
	// closing refresh recreates the item clones `displacedPlacements` points at.
	const moves: PackMove[] = [
		{
			key: draggedItem.getKey(),
			parentKey: targetParentKey,
			column: targetColumn,
			row: targetRow,
		},
		...(event.getParameter("displacedPlacements") ?? []).map(
			(placement) => ({
				key: placement.item.getKey(),
				parentKey: sourceParentKey,
				column: placement.column,
				row: placement.row,
			}),
		),
	];
	void this._packOnTray(moves);
}

private async _packOnTray(moves: PackMove[]): Promise<void> {
	try {
		await Promise.all(
			moves.map((move) =>
				this._getService().callFunction("/PackOnTray", {
					httpMethod: HTTPMethod.POST,
					urlParameters: {
						HandlingUnitUUID: move.key,
						EWMWarehouse: "1710",
						Workstation: "WS-01",
						TrayUUID: move.parentKey,
						StartPositionX: String(move.column),
						StartPositionY: String(move.row),
					},
				}),
			),
		);
		this._getService().getModel().refresh(true);
	} catch (error) {
		// A later call failing leaves the earlier ones written. The refresh
		// still runs so the grid shows what the service actually holds.
		this._getService().getModel().refresh(true);
		this._log("PackOnTray failed", (error as Error).message);
	}
}
```

The demo sends one `PackOnTray` call per moved unit. A swap cannot be expressed as two single-unit writes without a transaction, so a real service enforcing occupancy needs a bulk operation. The refresh runs once at the end so the grid never repaints in a half-moved state.

`targetParentKey` makes async commits safe. It holds the container HU's UUID for nested frames or the tray UUID for the root frame. Unlike the `targetParent` control reference, it survives the refresh that recreates every item clone. Read keys before the async call so the commit does not depend on live control instances.

Because nothing mutates client-side, the grid shows the pre-drop state until the refresh finishes. Whatever renders afterward comes from the service, so a failed call needs no rollback.

### Recipe: veto synchronously on `dropRequested`

`dropRequested` is synchronous: `preventDefault()` blocks the gesture before resolution. The demo rejects the sealed unit as both an occupant and a destination:

```ts
public onDropRequested(event: CellGrid$DropRequestedEvent): void {
	const occupyingItems = event.getParameter("occupyingItems") ?? [];
	const targetParent = event.getParameter("targetParent");

	const sealed =
		occupyingItems.some((it) => this._label(it) === SEALED_EXTERNAL_ID) ||
		this._label(targetParent) === SEALED_EXTERNAL_ID;
	if (sealed) {
		event.preventDefault();
		this._log("veto", `${SEALED_EXTERNAL_ID} is sealed; drop rejected`);
	}
}
```

Call `preventDefault()` synchronously. UI5 evaluates the flag as soon as the handler returns, so an `await` before it allows the drop. Put asynchronous permission checks in the `drop` handler's commit step instead.

### What the mock reproduces and what it invents

The mock mirrors the reviewed service, including its constraints:

- Every entity set is `sap:creatable="false" sap:updatable="false" sap:deletable="false"`, preserving the read-only behavior.
- Nesting uses a foreign key on a flat collection, with `Box/to_Tray` backed by a `ReferentialConstraint` on `EWMHghstLvlHandlingUnitUUID`.
- `PackOnTray` is the only write operation. It rejects packing a unit into itself or into one of its own descendants.

Two deliberate departures exist because the real service returns no boxes packed inside other boxes:

- **Boxes nested under boxes.** The reviewed service has none. This route models how an HU-in-HU service works under the same conventions.
- **`InnerSizeX` / `InnerSizeY`.** These fields are not in the real service. `SizeX` and `SizeY` describe a box's footprint on its parent, which is separate from its inner capacity. For example, a 2-cell box can hold a 4×4 grid of vials, so the mock models capacity separately.

Two assumptions await confirmation against live data:

- **Coordinate origin.** `StartPositionX` and `StartPositionY` carry no `sap:label` or annotation specifying 0-based or 1-based indexing. The mock is 1-based to match `LogPos`, so the view binds with no offset. For a 0-based service, bind `column="{= ${StartPositionX} + 1 }"` instead.
- **Orientation domain.** `HandlingUnitOrientation` is `Edm.String(40)`, and its `sap:label` and `sap:quickinfo` describe an HU identifier instead of an orientation. The mock uses explicit codes (`ROT000`, `ROT090`, `ROT180`, `ROT270`) in a single lookup table, so adapting to live values is a one-line change:

```ts
const TRAY_ORIENTATIONS: Record<string, number> = {
	ROT000: 0,
	ROT090: 90,
	ROT180: 180,
	ROT270: 270,
};

/**
 * Maps a tray orientation string to the degrees `CellGrid.rotation`
 * expects. An unknown or absent value reads as unrotated rather than
 * throwing, because a formatter runs with undefined inputs during binding
 * setup and a bad orientation should not cost the whole grid.
 */
function trayRotation(orientation: string | null | undefined): number {
	// Own keys only. The field is backend-supplied `Edm.String(40)`, so a
	// value like "toString" would otherwise resolve to the inherited
	// prototype member and reach a numeric property as a function.
	const key = orientation ?? "";
	return Object.hasOwn(TRAY_ORIENTATIONS, key) ? TRAY_ORIENTATIONS[key] : 0;
}
```

An unknown value defaults to unrotated instead of throwing. Formatters run with undefined inputs during binding setup, and a bad orientation should not break the grid. The `Object.hasOwn` check prevents prototype-key collisions: a plain lookup for `"toString"` or `"constructor"` returns an inherited function, which bypasses a `?? 0` fallback.

`TRAY-1` ships as `ROT090` to demonstrate rotation visibly. The root frame renders rotated 90 degrees while nested pallet frames stay upright. Control rotation transforms root grid positions, not nested grids. Because the control sets no `width`, its fixed `cellWidth` and `cellHeight` tracks size it to the rotated extent.

For the API contract, `action` values, and nested-frame rationale, see [API reference § Nesting (HU-in-HU)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#nesting-hu-in-hu).

---

## Known gotchas

- **`cellWidth="auto"` conflicts with UI5 drag-and-drop.** UI5 adds `overflow: hidden` to `<html>` during drag (`sapUiDnDNoScrolling`), which hides the scrollbar and shifts auto tracks. Prefer `1fr` (the default) or wrap the control in a fixed-width container.
- **Keep grid geometry stable during an active drag.** All six setters (`columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, `rotation`) are guarded. Changing any of them cancels an active keyboard drag or resize and discards pending FLIP captures. For mouse drags, release before changing geometry.
- **Rotation swaps footprints without transforming content.** It swaps `columnSpan` and `rowSpan`, but leaves child content upright. For rotation-aware UI, use the `core:CustomData[key="rotation-aware"]` pattern above.
- **`autoUpdate="false"` delegates persistence to your controller.** `drop`, `rotate`, and `resize` fire without mutating items until your handler updates the model.
- **`showSwapDestination` labels landing cells during swaps.** Enable it to show projected landing cells for displaced items during swaps and cross-frame `"Nest"` / `"Unnest"` exchanges. It is most useful with `swapMode="Multi"`.
