> [Docs](../README.md) › [Recipes](README.md) › `spatial/cellgrid`

# spatial/cellgrid

`CellGrid` is the feature-rich CSS-Grid control: rotation, placement modes (Strict / NearestFit), swap modes (None / Single / Multi), indicator overlays, `dropFilter` for position-based drop rules. The demo is a playground: scenario presets toggle the full property surface side by side, and a content-preset mode showcases rotation-aware custom content. For the warehouse names it goes by (tray, shelf board, rack level) see [API reference § Vocabulary](../controls/README.md#vocabulary).

**Demo view:** [`view/GridvisCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml) · [`controller/GridvisCellGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCellGrid.controller.ts)

**Lib reference:** [spatial/cellgrid](../controls/cellgrid.md)

## Recipe: standard bound `CellGrid`

Items bind column/row coordinates, spans, state, `movable`, and `displaceable`. Container props (`columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, `rotation`, `cornerShape`, `accent`, and the DnD/resize toggles) all bind to a playground model so the demo's scenario presets can mutate them at runtime; a production app typically hard-codes most of these.

<<< ../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml#doc:cellgrid-bound

See: [`GridvisCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml).

## Recipe: outer shell header via properties or aggregation

The playground's **Look** panel exposes `title` and `subtitle` as live inputs bound to the playground model, so you can watch the outer shell update live. The header element is suppressed only when both `title` and `subtitle` are empty (and the `header` aggregation is empty); setting either renders the header above the shell.

```xml
<cellgrid:CellGrid
    title="{playground>/title}"
    subtitle="{playground>/subtitle}"
    ... >
  ...
</cellgrid:CellGrid>
```

For richer header content (a status badge next to the title, icons, a custom layout), skip the properties and fill the `header` aggregation. This mirrors the pattern the `CompartmentGrid` EWM panel uses: when the aggregation is non-empty, the renderer ignores the property-driven path entirely. An `ObjectStatus` in the header is the idiomatic way to communicate HU-level status; there is no shell-level `state` property because the aggregation path already covers it with proper text and a11y.

```xml
<cellgrid:CellGrid ...>
  <cellgrid:header>
    <Title text="HU-001" level="H4" />
    <ObjectStatus state="Success" text="Ready to ship" />
  </cellgrid:header>
  ...
</cellgrid:CellGrid>
```

Accessibility contract: [API reference § Outer shell header](../controls/cellgrid.md#outer-shell-header).

## Recipe: rotation-aware custom content

When custom content via the `content` aggregation needs to react to the item's rotation (counter-rotate, swap layouts, adjust typography), bind `CustomData[key="rotation-aware"]` to the grid's rotation value and write a CSS rule against the resulting `data-rotation-aware` attribute. The library does not reflow content on rotation; this is the consumer-side pattern.

<<< ../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml#doc:cellgrid-rotation-content

See: [`GridvisCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml).

## Recipe: `dropFilter` for position-based drop rules

`dropFilter` is a function-typed property: set it in XML (`dropFilter=".isDropAllowed"`) or at runtime via `setDropFilter(fn)`, and pass `null` to clear it. The demo uses the setter because it switches modes at runtime. Returning `false` paints the drop indicator `Blocked` during the drag and prevents the drop. For finer control that lets the user see a full swap preview before rejection, use `dropRequested.preventDefault()` instead.

The demo's "No-drop: dropFilter (non-visual)" mode installs a filter that vetoes any target inside a static set of cells:

<<< ../../packages/demo-app/webapp/controller/GridvisCellGrid.controller.ts#doc:cellgrid-drop-filter

See: [`GridvisCellGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCellGrid.controller.ts) (`applyNoDropMode`).

## Recipe: mute focus and hover

Warehouse and handheld scenarios often want the compartment / cell selection state to be the only "active" signal, with no browser focus ring or sticky `:hover` shadow competing for attention. Each `spatial` grid control exposes per-state CSS variables; setting them to `none` from consumer CSS stops the indicator from painting. Library CSS loads first, so consumer rules win on cascade order alone, no `!important` needed. Behavior (focus moves, selection updates) is unchanged; only the visual is suppressed.

Both CellGrid instances bind a `CustomData` with `writeToDom` to the toggle, so the rule follows the model with no controller code:

<<< ../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml#doc:cellgrid-mute-customdata

See: [`GridvisCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml).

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

`CellGrid` and `BasicCellGrid` cells carry an always-on baseline drop-shadow that the `:hover` rule replaces (CSS `box-shadow` is single-valued; `:hover` overrides rather than adds). Setting **only** `-hoverShadow: none` would leave the resting shadow visible at rest but make it disappear on hover, which is the inverse of "mute hover". Set `-restingShadow` and `-hoverShadow` together to flatten the cell at all times. To preserve the baseline lift but mask hover changes instead, set `-hoverShadow` to the same shadow stack as `-restingShadow`.

The mute is input-source-agnostic. While the attribute is set, keyboard Tab and arrow-key navigation also stop showing the focus ring; only use this when the deployment context (handheld, kiosk) justifies dropping the keyboard a11y indicator. Combi-device sticky-hover (where a touch tap leaves a stale mouse cursor on the cell and the `:hover` shadow keeps painting) is the canonical hover-side use case.

The same per-control variable pattern applies to `CompartmentGrid`, `BasicCellGrid`, and `DynamicGrid`. Each `spatial` control guide documents the relevant variable name(s). `CompartmentGrid` and `DynamicGrid` only ship a focus variable (no hover styles).

Demo view: [`GridvisCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml) (**Behavior** panel, "Mute focus / hover" CheckBox).

## Resize

Demo view: [`view/GridvisCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGrid.view.xml). Toggle the "Resize" checkbox in the **Behavior** panel to enable corner-grip dragging on every cell, or pick the **Resize** entry in the **Item layout** dropdown (**Quick Start** panel) to load a layout that exercises the corner cases (pinned-neighbour blocking, item rotation, per-item opt-out).

Cross-reference: [API reference § spatial/cellgrid > Resize](../controls/cellgrid.md#resize).

The control-level toggle is a single boolean property, `resizeEnabled`. The per-item opt-out lives on `CellGridItem.resizable` (default `true`) and is independent of `movable`: an item that cannot be picked up can still be resized. The Resize layout preset combines all three: a primary drag target, a pinned neighbour that blocks growth, an item rotated 90, and an opt-out item.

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

The selected-item controls below the toolbar include a `Resizable` checkbox so any item can be flipped between resizable and not-resizable at runtime to confirm the gating cascade. Movable=false + Resizable=true still produces a grip.

Resize never displaces neighbours. An attempt to grow into another item, pinned or not, or off the grid paints the indicator red and no event fires.

Pointer gestures and keyboard arrows both name the visual axis: visually-right grows the rightmost-visible span, whichever logical span that happens to be. Item rotation 90 / 270 is supported transparently, so on a rotated item Right grows `rowSpan`, because that is the span the cell renders as its width.

Control rotation additionally moves the corner a cell grows away from. The grip follows it, and so do the arrow keys: at `rotation="90"` the grip sits bottom-left and Left is the key that grows. Step the **Rotation** dropdown in the **Geometry** panel through 90 / 180 / 270 to watch the grip jump corners.

Keyboard cheat sheet:

| Key                                 | Action                                                            |
| ----------------------------------- | ----------------------------------------------------------------- |
| <kbd>Shift</kbd> + <kbd>Space</kbd> | Enter resize mode on focused cell (or commit if already resizing) |
| Arrow toward grip                   | Grow span (the grip's edges travel)                               |
| Arrow away from grip                | Shrink span (clamped to 1)                                        |
| <kbd>Space</kbd>                    | Commit and exit resize mode                                       |
| <kbd>Escape</kbd>                   | Cancel without committing                                         |
| <kbd>R</kbd>                        | Ignored in resize mode                                            |

Outside resize mode <kbd>R</kbd> rotates only without <kbd>Ctrl</kbd> / <kbd>Cmd</kbd> / <kbd>Alt</kbd>, so <kbd>Ctrl</kbd> / <kbd>Cmd</kbd> + <kbd>R</kbd> still reloads the page. Keys typed into controls placed in the `header` aggregation or in item `content` (<kbd>Space</kbd>, arrow keys, <kbd>Home</kbd> / <kbd>End</kbd>, <kbd>R</kbd>, <kbd>Shift</kbd> + <kbd>Space</kbd>) stay with those controls; the grid does not handle them.

## Known gotchas

- `cellWidth="auto"` combined with drag-and-drop fights UI5's DnD framework: UI5 adds `overflow: hidden` to `<html>` during drag (`sapUiDnDNoScrolling`), which hides the scrollbar and causes auto tracks to redistribute visibly. Prefer `1fr` (the default) or wrap the control in a fixed-width container.
- Grid geometry (`columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, `rotation`) must be **stable during an active drag**. All six setters are guarded: changing any of them cancels an active keyboard drag or resize and discards any pending FLIP capture before applying the change. For mouse drags, release before mutating geometry.
- Rotation swaps the item's `columnSpan`/`rowSpan` footprint but does not transform content. For rotation-aware UI use the `core:CustomData[key="rotation-aware"]` pattern above.
- `autoUpdate="false"` puts you in charge of committing moves, swaps, rotation, and resize. With `autoUpdate="false"`, `drop` / `rotate` / `resize` fire without mutating the items until your handler updates the model.
- `CellGrid` ships a swap-destination indicator overlay (enable via `showSwapDestination`) that labels displaced items' projected landing cells during swaps and cross-frame `"Nest"` / `"Unnest"` exchanges. Most useful under `swapMode="Multi"`.

---

## spatial/cellgrid (EWM V4)

CellGrid bound to an OData V4 EWM handling-unit service. The demo models the pattern where one parent HU is the grid container and its `_HandlingUnitItem` navigation provides the cell items. Items are a heterogeneous mix: nested-HU lines (`HandlingUnitTypeOfContent="2"`) that expand a `_NestedHandlingUnit` sub-entity, and material lines (`HandlingUnitTypeOfContent="1"`) that carry stock data directly. A single `CellGridItem` template handles both shapes through composite bindings and formatters; no second item template is needed.

**Demo view:** [`view/GridvisCellGridV4.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGridV4.view.xml) · [`controller/GridvisCellGridV4.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCellGridV4.controller.ts)

**Lib reference:** [spatial/cellgrid](../controls/cellgrid.md)

## Recipe: panel context binding and item aggregation

The parent HU is bound as the Panel's context. The CellGrid's `items` binding follows `_HandlingUnitItem` from that context, keeping the HU key in one place and letting the Panel header and the grid items resolve against the same OData entity.

```xml
<Panel
    class="sapUiSmallMarginBottom"
    binding="{
        path: 'v4hu>/HandlingUnit(HandlingUnitExternalID=\'HU-T-1710-001\',Warehouse=\'1710\')',
        events: { patchCompleted: '.onPatchCompleted' }
    }">
    <headerToolbar>
        <Toolbar>
            <Title id="huGridTitle" text="Top HU HU-T-1710-001: sub-handling units" level="H2" />
            <ToolbarSpacer />
            <Button text="Reset Layout" icon="sap-icon://reset" press=".onResetLayout" />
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
        dragDropEnabled="true"
        autoUpdate="true"
        items="{
            path: 'v4hu>_HandlingUnitItem',
            parameters: {
                '$expand': '_NestedHandlingUnit,_LayoutPosition',
                '$orderby': '_LayoutPosition/Row,_LayoutPosition/Column'
            }
        }"
        drop=".onHuDrop"
        dropRequested=".onHuDropRequested">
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
                    formatter: '.formatter.huItem.title'
                }"
                state="{
                    parts: [
                        { path: 'v4hu>HandlingUnitTypeOfContent' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUContentChangeIsBlocked', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/HandlingUnitIsClosed', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHandlingUnitIsInStock', targetType: 'any' }
                    ],
                    formatter: '.formatter.huState'
                }"
                movable="{
                    parts: [
                        { path: 'v4hu>HandlingUnitTypeOfContent', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' }
                    ],
                    formatter: '.formatter.huItem.movable'
                }"
                displaceable="{
                    parts: [
                        { path: 'v4hu>HandlingUnitTypeOfContent', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' }
                    ],
                    formatter: '.formatter.huItem.movable'
                }" />
        </cellgrid:items>
    </cellgrid:CellGrid>
    </ScrollContainer>
</Panel>
```

Lifted from [`view/GridvisCellGridV4.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGridV4.view.xml) (the `cornerShape`, `rotateEnabled`, swap, placement and resize option bindings, the `press` / `dragStart` / `dragEnd` / `rotateRequested` / `resize` handlers and the `subtitle` binding are omitted for brevity, see file).

## `targetType: 'any'` on composite binding parts over `Edm.Boolean` and `Edm.Decimal`

The OData V4 model auto-coerces `Edm.Boolean` fields through its default type formatter. When such fields participate in a composite binding, each part arrives at the formatter as the string `"Yes"` or `"No"` rather than a boolean, because the composite binding uses `String` as its internal transport type. Formatters that branch on truthiness silently fail: `if (movementBlocked)` is always truthy for the string `"Yes"`.

Fix: add `targetType: 'any'` to each boolean part. The V4 model then skips type formatting and hands the raw value to the composite binding as a boolean. The error that surfaces without the fix is `FormatException: EnumType sap.ui.model.odata.type.Boolean: 1 is not a valid boolean value`.

`Edm.Decimal` parts need the override too. The subtitle's `_NestedHandlingUnit/GrossWeight` and `HandlingUnitQuantity` parts carry `targetType: 'any'`: without it the V4 Decimal type hands the formatter a grouped, locale-formatted string (de-DE `85,500`), which `quantityWithUnit`'s `parseFloat` truncates to `85`. String parts like `HandlingUnitTypeOfContent` can omit `targetType`; the default formatter leaves strings as-is.

## `autoUpdate: true` for V4 TwoWay binding

`autoUpdate="true"` tells `CellGrid` to call `setColumn` and `setRow` (and the span counterparts) on the `CellGridItem` immediately when a drop is committed. Because the coordinates are bound `TwoWay` through the `_LayoutPosition` navigation, each setter triggers a V4 PATCH against the sibling `HandlingUnitItemLayoutPosition` entity, sent through the model's default `$auto` update group, so the column/row setters of one drop go out in a single `$batch`. An application group such as `'huGroup'` has `SubmitMode.API` and needs an explicit `submitBatch`, which is why the demo does not declare one.

The `drop` event only means the PATCH is queued. The back end's answer arrives as a `patchCompleted` event (`success` parameter) on the binding that owns the data service request. With `autoExpandSelect`, the relative `items` binding sends no request of its own (its `$expand` merges into the Panel's request), so the event is attached to the Panel's context binding through its binding info's `events`; the demo logs each queued drop as `OK` or `ERR` from there.

The `result.success` guard in the `drop` handler is the complement: when a `dropRequested` handler calls `event.preventDefault()`, the control records the veto, fires `drop` with `result.success = false`, and skips the setter calls. The handler logs a `REJECTED` row (unless its own `dropRequested` veto already logged one) instead of a misleading success entry. `announce` is the demo `BaseController`'s wrapper around `InvisibleMessage`.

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

Lifted from [`controller/GridvisCellGridV4.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCellGridV4.controller.ts) (MessageStrip wiring, `_queuePatch`, `_text` and `_latestError`, which reads the newest error from `sap/ui/core/Messaging`, trimmed).

## Recipe: EWM-status CSS for non-ValueState states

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

Lifted from [`webapp/css/gridvis-ewm-status.css`](../../packages/demo-app/webapp/css/gridvis-ewm-status.css) and registered via `manifest.json` `sap.ui5.resources.css`. Theme variables (`var(--sap*)`) flow through light/dark/high-contrast switches automatically.

## Recipe: single template for heterogeneous content

`HandlingUnitTypeOfContent` distinguishes nested-HU lines (`"2"`) from material lines (`"1"`). Branching inside each formatter keeps the binding fully declarative without two `CellGridItem` templates or an `items` factory function.

```ts
export function huState(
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

export const huItem = {
	title(
		typeOfContent: string | null | undefined,
		nestedExternalID: string | null | undefined,
		material: string | null | undefined,
	): string {
		if (typeOfContent === "2") return nestedExternalID ?? "";
		if (typeOfContent === "1") return material ?? "";
		return "";
	},
	// subtitle(...) and movable(...) follow the same branching
};
```

Lifted from [`webapp/model/formatter.ts`](../../packages/demo-app/webapp/model/formatter.ts).

## `_LayoutPosition` is a demo-only side-store

`HandlingUnitItemLayoutPosition` is a sibling entity the demo carves alongside `HandlingUnitItem`, joined 1:1 via the `_LayoutPosition` navigation. It is not part of real `OP_HANDLINGUNIT_0001`. Real EWM does not expose a layout extension; consumers wanting a spatial UI choose their own model.

The shape demonstrated here is one of many. Other shapes that come to mind: a CDS extension on the HU item itself, deriving coordinates from `LogPos` against HU-type dimensions, or fixed grids implied by packaging-material-type metadata. Plenty more besides. The point is that the control's `column` / `row` / `columnSpan` / `rowSpan` accept any source; the demo wires one of them.

The remaining mapping (`HandlingUnitTypeOfContent`, `HandlingUnitNestedExternalID`, `Material`, `_NestedHandlingUnit/EWMHUMovementChangeIsBlocked`, and the other boolean flags) mirrors the real `OP_HANDLINGUNIT_0001` shape and requires no extension.

## Wrapping and sizing

The grid carries no `width`, so it sizes to its tracks with `gap="0.4rem"`. A plain `cellWidth="9rem"` would be wrapped in `minmax(0, 9rem)` and shrink on a phone until the tile names clip; `minmax(9rem, 9rem)` opts out of that wrap, and the surrounding `ScrollContainer` scrolls the fixed tracks sideways instead. For fluid columns that stretch with the viewport instead, set `width="100%"` with a relative `cellWidth` such as `1fr` or `minmax(7rem, 1fr)`. The grid takes its accessible name from the panel title through `ariaLabelledBy`, since it renders no `title` of its own.

`cellHeight="6.5rem"` fits two lines of text (HU ID or material number, weight or quantity). Shorter cells clip the subtitle; taller cells add whitespace.

---

## cellgrid > nesting

EWM-shaped pack and unpack with nested coordinate frames, bound against a read-only handling-unit service. A pallet declares an inner grid that holds cartons; a carton declares its own inner grid that holds totes. Each frame is the same control recursing: `CellGridItem` with `innerColumns > 1` or `innerRows > 1` becomes a container, and items whose `parentKey` names its `key` land in its inner frame. Drag-and-drop crosses frames: dragging a tote from one carton into a sibling carton, or out onto the pallet itself, fires `drop` with `action: "Nest"`; only a drop onto the tray's root grid fires `action: "Unnest"`. Atomic items are rejected as nest targets, and a drop that would pack a container into one of its own descendants is blocked. See [API reference § Nesting (HU-in-HU)](../controls/cellgrid.md#nesting-hu-in-hu) for the API contract.

**Demo view:** [`view/GridvisCellGridNesting.view.xml`](../../packages/demo-app/webapp/view/GridvisCellGridNesting.view.xml) · [`controller/GridvisCellGridNesting.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCellGridNesting.controller.ts)

**Mock service:** [`mockdata/v2-hu/`](../../packages/demo-app/webapp/mockdata/v2-hu/) (`TraySet`, `BoxSet`, `PackOnTray`)

Keyboard gestures work inside a container: press <kbd>Tab</kbd> to reach the pallet, <kbd>ArrowDown</kbd> to enter its inner frame, then <kbd>Space</kbd> to pick a carton up and arrow keys to walk it around inside the pallet. <kbd>Shift</kbd> + <kbd>Space</kbd> resizes it there and <kbd>R</kbd> turns it, both bounded by the inner grid. The frame highlight covers the whole pallet cell while the gesture runs; the carton still lands on the inner cell you aimed at. Moving a carton out of its pallet is a pointer drag (or <kbd>Backspace</kbd> / <kbd>PageUp</kbd> during keyboard drag), since arrow keys stay in the frame the item was picked up in.

## Recipe: nesting from a flat collection

The whole tree comes from one `BoxSet` read. Nesting is a self-referential foreign key on that flat collection, which is how the reviewed service models it, and `parentKey` consumes it directly. No post-create pass walks or seeds anything:

```xml
<cellgrid:CellGrid id="nestingCellGrid"
	key="{v2hu>HandlingUnitUUID}"
	columns="{v2hu>SizeX}"
	rows="{v2hu>SizeY}"
	rotation="{ path: 'v2hu>HandlingUnitOrientation', formatter: '.formatter.trayRotation' }"
	cellWidth="7.5rem"
	cellHeight="11.5rem"
	gap="0.25rem"
	dragDropEnabled="true"
	swapMode="Single"
	autoUpdate="false"
	placementMode="NearestFit"
	dropRequested=".onDropRequested"
	drop=".onDrop"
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

Nested frames split their parent's footprint, so a carton or tote gets a fraction of a cell and its labels hit the ellipsis quickly, or show no text at all. The `tooltip` binding gives every cell the full label on hover at any depth. It doubles as the cell's accessible name, which a `listitem` does not take from its content.

The surrounding `VBox` binds the tray element (`{v2hu>/TraySet(guid'...')}`), which is where `key`, `columns`, `rows` and the orientation come from. The items bind the flat `/BoxSet` rather than the tray's `to_Box` navigation on purpose: that navigation only returns boxes whose foreign key is the tray, so nested boxes would be missing and nothing would nest.

Root-level boxes carry the tray's UUID in `EWMHghstLvlHandlingUnitUUID`, not an empty value. That resolves to the root frame because an unmatched key means root, and because the grid's own `key` is that same tray UUID. Both routes land in the same place, which is why a service that always populates its parent column needs no client-side normalization.

## Recipe: keep unplaced units off the grid

`HU-4001` exists in `BoxSet` with `StartPositionX` and `StartPositionY` null. Binding `column="{v2hu>StartPositionX}"` alone would silently place it at column 1, row 1, because `ManagedObject#validateProperty` turns a bound null into the property default. Every unplaced unit would pile onto that one cell and the collision engine would then reason about a layout that does not match the data.

```xml
visible="{= ${v2hu>StartPositionX} !== null }"
```

An invisible item is not rendered, is not a collision occupant, is not a drop target, and is not reachable by keyboard navigation.

## Recipe: commit through a function import

Every entity set on this service is `sap:updatable="false"`, so the documented `TwoWay` + `autoUpdate="true"` write-back is unavailable: the PATCH it queues would be rejected. Positions move only through the `PackOnTray` function import.

With `autoUpdate="false"` the control writes nothing. The handler reads the destination as a domain key, calls the function import, and refreshes the binding:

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

One `PackOnTray` call per moved unit: a swap is not expressible as two single-unit writes in either order without a transaction, so a real service enforcing occupancy would need a bulk operation here. The refresh runs once at the end rather than per call, so a swap does not repaint the grid in a half-moved state between its two writes.

`targetParentKey` is what makes this work asynchronously. It is the container HU's UUID for a nested frame and the tray's own for the root frame, and unlike the `targetParent` control reference it survives the refresh, which destroys and recreates every item clone. Reading the keys before the call rather than inside the callback keeps the commit independent of whether those instances are still alive when the response lands.

Because nothing is written client-side, the grid between the drop and the refresh still shows the pre-drop state, and whatever it shows afterwards came back from the service. A failed call needs no rollback for the same reason.

## Recipe: veto synchronously on `dropRequested`

`dropRequested` is the synchronous channel: `preventDefault()` blocks the gesture before any resolution is reported. The demo refuses the sealed unit as both an occupant and a destination:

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

`preventDefault()` must be called synchronously. UI5 evaluates the flag the moment the handler returns, so an `await` before it commits the drop regardless. Asynchronous permission checks belong in the `drop` handler's commit instead.

## What the mock reproduces and what it invents

The mock is shaped after the reviewed service, including the parts that are inconvenient:

- Every entity set is `sap:creatable="false" sap:updatable="false" sap:deletable="false"`, so the read-only constraint is reproduced rather than papered over.
- Nesting is a foreign key on a flat collection, with `Box/to_Tray` backed by a `ReferentialConstraint` whose dependent is `EWMHghstLvlHandlingUnitUUID`.
- `PackOnTray` is the only write, and it rejects packing a unit into itself or into one of its own contents.

Two deliberate departures, both because the real service returns no boxes packed inside other boxes:

- **Boxes nested under boxes.** The reviewed service has none. The route models what an HU-in-HU service would look like given this service's own conventions.
- **`InnerSizeX` / `InnerSizeY`.** Not in the real service. A box's `SizeX` / `SizeY` is the footprint it occupies on its parent, and footprint and inner capacity are independent: a box covering two cells may hold a four by four grid of vials. An HU-in-HU service has to project capacity separately, so the mock does.

Two values are assumptions pending confirmation against live data:

- **Coordinate origin.** `StartPositionX` / `StartPositionY` carry no `sap:label` and no annotation saying whether they are 0-based or 1-based. The mock is built 1-based, consistent with the domain's own `LogPos`, and the view binds with no offset. A 0-based service would bind `column="{= ${StartPositionX} + 1 }"` instead.
- **Orientation domain.** `HandlingUnitOrientation` is `Edm.String(40)` whose `sap:label` and `sap:quickinfo` both describe an HU identifier rather than an orientation, so the field looks overloaded and its values are unknown. The mock uses an explicit set (`ROT000` / `ROT090` / `ROT180` / `ROT270`) and the formatter is a single lookup table, so pointing it at the real domain is a one-line change:

```ts
const TRAY_ORIENTATIONS: Record<string, number> = {
	ROT000: 0,
	ROT090: 90,
	ROT180: 180,
	ROT270: 270,
};

export function trayRotation(orientation: string | null | undefined): number {
	// Own keys only. The field is backend-supplied `Edm.String(40)`, so a
	// value like "toString" would otherwise resolve to the inherited
	// prototype member and reach a numeric property as a function.
	const key = orientation ?? "";
	return Object.hasOwn(TRAY_ORIENTATIONS, key) ? TRAY_ORIENTATIONS[key] : 0;
}
```

An unknown value reads as unrotated rather than throwing, because a formatter runs with undefined inputs during binding setup and a bad orientation should not cost the whole grid. The own-key check is not decoration: a plain-object lookup indexed by a backend string resolves `"toString"` and `"constructor"` to inherited members, and those are not nullish, so a `?? 0` fallback never fires for them.

`TRAY-1` ships as `ROT090` so the binding is visible rather than notional. The root frame renders a quarter turn, while the pallets' inner frames stay upright, which is the contract: control rotation transforms the root grid's positions, not the grids nested inside its cells. The control carries no `width`, so its fixed `cellWidth` / `cellHeight` tracks size it to whichever extent the orientation produces.

For the API contract, the `action` value table, and the rationale behind nested frames over set-semantic nesting, see [API reference § Nesting (HU-in-HU)](../controls/cellgrid.md#nesting-hu-in-hu).
