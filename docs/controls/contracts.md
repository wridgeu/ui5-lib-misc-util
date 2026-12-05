> [Docs](../README.md) › [Controls](README.md) › Shared Contracts

# `spatial` Shared Contracts

Shared types, placement rules, state styling, data validation, binding hazards, and production OData V4 integration notes across the `spatial` family.

## Shared types

The `spatial/*` controls share these enum types.

<a id="cornershape"></a>

### `CornerShape`

Fully qualified name: `ui5.misc.util.spatial.CornerShape`.

Visual corner style applied to a control's outer shell and to each of its cells
or compartments.

| Value       | Meaning                                               |
| ----------- | ----------------------------------------------------- |
| `"Rounded"` | Default. Uses `var(--sapElement_BorderCornerRadius)`. |
| `"Sharp"`   | Zero border-radius on shell and cells/compartments.   |

Used by `CellGrid`, `BasicCellGrid`, `CompartmentGrid`, and `StackViewBase` (`StackIsoView`, `StackElevationView`, `StackLayerView`) via the `cornerShape` property.

<a id="dropaction"></a>

### `DropAction`

Fully qualified name: `ui5.misc.util.spatial.DropAction`.

The outcome a drag gesture resolves to. Surfaced as the `action` parameter of
`dropRequested` and `drop` on `CellGrid` and `BasicCellGrid`; it is not a
property, so there is nothing to set from XML.

| Value       | Meaning                                                                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"Move"`    | The target is free; the item is placed there.                                                                                                                                      |
| `"Swap"`    | The target is occupied and swapping is enabled (`swapMode` is `"Single"` / `"Multi"` on `CellGrid`, or `dropSwapEnabled="true"` on `BasicCellGrid`); the items exchange positions. |
| `"Nest"`    | The item is dropped into a container item's inner grid. `CellGrid` only.                                                                                                           |
| `"Unnest"`  | The item is dropped back out of an inner grid into the root grid. `CellGrid` only.                                                                                                 |
| `"Blocked"` | The target rejected the item: occupied without swapping, a non-displaceable occupant, or a `dropFilter` veto.                                                                      |

`"Nest"` and `"Unnest"` cross coordinate frames and are only reachable on
`CellGrid` with container items (see
[Nesting (HU-in-HU)](./cellgrid.md#nesting-hu-in-hu)). `BasicCellGrid` resolves neither.

The drop indicator paints `"Move"` through its `--valid` CSS class, so the class
suffix and the value deliberately differ.

### Using spatial enums in XML views

A registered enum value can be set two ways from XML:

```xml
<!-- a) Literal string. UI5 maps it to the registered enum. -->
<compartmentgrid:CompartmentGrid cornerShape="Sharp" />

<!-- b) Library namespace (handy when the view already imports the lib). -->
<mvc:View core:require="{ lib: 'ui5/misc/util/library' }">
    <compartmentgrid:CompartmentGrid cornerShape="{:= lib.CornerShape.Sharp}" />
</mvc:View>
```

Form (a) is shortest. Form (b) reaches the registered enum object through the
library namespace. Do not `core:require` the per-enum module (e.g.
`ui5/misc/util/spatial/CornerShape`): it is type-only and resolves to
`undefined` at runtime. The same pattern applies to all other registered
spatial enums (`Accent`, `StartCorner`, etc.).

## Placement contract (CellGrid and BasicCellGrid)

Item positions in `CellGrid` and `BasicCellGrid` are set explicitly by the
consumer through `column`, `row`, `columnSpan`, and `rowSpan`. When two
items end up covering the same grid cells (for example because an initial
binding delivers overlapping positions, or a programmatic `setColumn`
creates overlap at runtime), the rendered result is a silent stack in
paint order. This matches CSS Grid itself and every major JavaScript
grid library surveyed (`react-grid-layout`, `gridstack.js`,
`vue-grid-layout`, `angular-gridster2`). Overlap is treated as valid
runtime state, not an error; no warning is emitted.

Consumer applications that want to enforce non-overlap can ask the
control before committing a change. Both controls expose:

```
checkPlacement(column, row, columnSpan, rowSpan, excludeId?) ->
  { fits: boolean; collidingItems: Item[] }
```

Call this during a user-driven resize or reposition flow to validate
before calling the setter. Pass the item's own id as `excludeId` so the
item does not appear to collide with itself.

Example: a resize handle that asks "can I grow this item by one column?"
before committing:

```ts
const item = /* ... */;
const wanted = item.getColumnSpan() + 1;
const { fits, collidingItems } = cellgrid.checkPlacement(
    item.getColumn(),
    item.getRow(),
    wanted,
    item.getRowSpan(),
    item.getId(),
);
if (fits) {
    item.setColumnSpan(wanted);
} else {
    // Inform the user or call the backend to resolve the conflict
    showCannotGrowDialog(collidingItems);
}
```

### Suggesting a nearby free cell: `findNearestFreePosition` (CellGrid only)

`CellGrid` additionally exposes a read-only helper that suggests the nearest
free grid cell for an item of a given span:

```
findNearestFreePosition(column, row, columnSpan, rowSpan, excludeId?) ->
  { column: number; row: number } | null
```

The search is anchored at `(column, row)` and expands outward to the
nearest free cell by Manhattan distance. Returns `null` when the grid has
no cell that fits the rectangle.

This is a suggestion, not a commit. `placementMode` does not apply to
setter-driven position changes: `setColumn` / `setRow` always store their
argument verbatim. Consumers that want "place-at-X-or-nearby" semantics
call this helper, inspect the result, and commit it themselves.

```ts
const spot = cellgrid.findNearestFreePosition(
	5,
	4,
	item.getColumnSpan(),
	item.getRowSpan(),
	item.getId(),
);
if (spot) {
	item.setColumn(spot.column);
	item.setRow(spot.row);
}
```

### The `movable` and `displaceable` properties

Drag-and-drop has two sides, and each item opts out of each side
separately. Both properties exist on `CellGridItem` and
`BasicCellGridItem`, default to `true`, are bindable, and are fully
reversible at runtime.

| Property       | Side | When `false`                                                                                                                                                                                                                                                                                                               |
| -------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `movable`      | Drag | The item cannot be picked up, neither by mouse nor by keyboard, and `dragStart` does not fire for it. Setting it on the source of an active keyboard drag cancels that drag; `dragEnd` fires during the next rendering cycle. (CellGrid) <kbd>R</kbd> still rotates it, but only in place: `NearestFit` does not shift it. |
| `displaceable` | Drop | Another item's drop can never move this one. It is not chosen as a swap target, and (CellGrid only) it is not pushed aside by a multi-item swap cascade or traded in a cross-frame exchange. A drop that would need to move it resolves to `"Blocked"`.                                                                    |

The two are independent. An item with `movable="false"` can still be
swapped out of its cell by someone else's drop; an item with
`displaceable="false"` can still be picked up and moved by the user.
Set both to `false` to pin an item completely. Neither affects resize,
which `resizable` governs on its own, and neither affects `press`, which
still fires: these are drag-and-drop opt-outs, not "disabled".

Screen readers: an item with either flag off references a hidden hint through `aria-describedby`, "Locked, cannot be moved" and/or "Pinned, cannot be displaced" (message keys `CELLGRID_A11Y_IMMOVABLE`, `CELLGRID_A11Y_NONDISPLACEABLE`, `BASICCELLGRID_A11Y_IMMOVABLE`, `BASICCELLGRID_A11Y_NONDISPLACEABLE`). The visual markers stay decorative.

Both are positional. On a container they do not freeze membership: a
container with both set to `false` still admits `"Nest"` drops, and its
children can still be dragged out. See
[Nesting § Sealing a container](./cellgrid.md#nesting-hu-in-hu).

The rendered cell carries `--immovable` and `--nonDisplaceable` modifier
classes (`ui5MiscUtilCellGridCell--immovable`,
`ui5MiscUtilBasicCellGridCell--nonDisplaceable`, and so on). The library
ships default markers: a dimmed cell with a lock icon for `--immovable`, and
a pin icon for `--nonDisplaceable` (SAP-icons, mirrored in RTL, `CanvasText`
and a dashed border under forced colors). Tune them per cell grid with
`--ui5MiscUtilCellGridCell-immovableOpacity`, `-immovableCursor`,
`-immovableMarker` and `-nonDisplaceableMarker` (a content string, or `none` to
suppress); the BasicCellGrid twins use the `--ui5MiscUtilBasicCellGridCell-`
prefix. A custom state can refine them further, for example swapping the
lock for a no-entry glyph on a pinned placeholder.

For theme-aware styling, reference the `--sap*` CSS tokens (e.g.
`border-color: var(--sapCriticalBorderColor)`) to stay consistent with
the OpenUI5 design system.

Before [#106](https://github.com/wridgeu/ui5-lib-misc-util/issues/106)
both sides, plus resize, sat behind a single `locked` property.
`locked="true"` translates to `movable="false" displaceable="false"`, and
on `CellGridItem` also `resizable="false"`.

### Restricting drops: `dropFilter` vs the pinned placeholder pattern

Two complementary mechanisms keep cells from accepting drops. They are
not mutually exclusive; pick the one whose semantics match the rule.

| Aspect                        | `dropFilter` (container property)                                                                                                                                                                                                                                    | Pinned placeholder item (composition pattern)                                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| What it is                    | Predicate set on the CellGrid / BasicCellGrid via `setDropFilter`. Receives `(draggedItem, column, row, occupyingItems, displacedPlacements?, targetParent?)` and returns `false` to veto a drop target. `displacedPlacements` and `targetParent` are CellGrid-only. | A regular `CellGridItem` / `BasicCellGridItem` placed at the restricted cell with `movable = false` and `displaceable = false`. |
| Cell appearance               | Empty. Only the red drop indicator signals the rule, and only while a drag is in progress.                                                                                                                                                                           | The placeholder is a visible item. Consumers theme it via a custom `state` (e.g. `"noDropZone"`) and CSS.                       |
| Works on occupied cells       | Yes. The cell stays hidden behind whatever item already lives there; the filter just blocks new drops.                                                                                                                                                               | No. The placeholder needs the cell free at construction time; otherwise it overlaps with the existing item.                     |
| Protects against displacement | The filter only checks targets, so a multi-item swap cascade can pass through the cell.                                                                                                                                                                              | Yes. A non-displaceable item is also exempt from cascade displacement (`CellGrid` only).                                        |
| Removable                     | Pass `null` to `setDropFilter`.                                                                                                                                                                                                                                      | Remove the item from the aggregation.                                                                                           |
| Best for                      | Position rules (e.g. "rows 5 and 6 are reserved batch slots"); keeping cells truly empty.                                                                                                                                                                            | Visible reserved zones, labelled placeholders, "out of service" cells the user should see and understand.                       |

Both can also be combined: set a `dropFilter` for the strict guarantee
and place pinned placeholders at the same coordinates for the visual
marker. The library's drag/drop pipeline calls the filter independently
of item presence, so the placeholder cannot accidentally become a
target.

The CellGrid and BasicCellGrid pages in the demo app expose a "No-drop"
selector with three modes (`Off`, `dropFilter (non-visual)`,
`Pinned placeholder (visual)`) so both approaches can be compared
side-by-side at cells `(3,3)` and `(4,3)`.

#### Recipe: draggable but not displaceable

**"Users can pick this item up, but it must never be displaced by someone
else's swap"** is `displaceable="false"` on its own:

```xml
<cellgrid:CellGridItem key="{key}" column="{column}" row="{row}" displaceable="{= !${pinned} }" />
```

A drop onto the item then resolves to `"Blocked"` and paints the
indicator accordingly during the drag, while the item itself stays
draggable. When the rule depends on more than the occupant (who is
dragging, or where to), keep the item displaceable and veto in
`dropFilter` or `dropRequested` instead, both of which receive
`occupyingItems`.

## State styling contract

Each `spatial` control writes its `state` property onto the DOM as a CSS class suffix after trimming surrounding whitespace. Built-in defaults ship for the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively and normalized to lowercase (so both lowercase literals and PascalCase `sap.ui.core.ValueState` bindings hit them); `ValueState.None` (`"None"` / `"none"`) normalizes to `""` (no modifier class and no screen-reader state text). Any other trimmed string matching `[A-Za-z0-9_-]+` is a consumer-defined state with no library CSS; the control emits the class verbatim on the cell, and consumer CSS provides the rule. Values containing whitespace or characters outside `[A-Za-z0-9_-]` log a warning and omit the modifier class (while still surfacing the raw text for screen readers).

Reserved suffixes (modifiers the library emits itself; do not use as `state`): `CompartmentGridItem`: `selected`, `empty`, `sharp`. `CellGridItem`: `sharp`, `container`, `selected`, `tapPicked`, `immovable`, `nonDisplaceable`, `keyboardDragging`, `resizeAxisX`, `resizeAxisY`. `BasicCellGridItem`: `sharp`, `immovable`, `nonDisplaceable`, `keyboardDragging`. `DynamicGridItem`: `selected`. `StackItem`: `selected`, `dimmed`, `continued`, `overhang`, `exceedsHeight`, `backRow`, `cat-*`.

| Control / item                            | Property | Class suffix                              | Built-in default styling                                        |
| ----------------------------------------- | -------- | ----------------------------------------- | --------------------------------------------------------------- |
| `CellGrid` / `CellGridItem`               | `state`  | `ui5MiscUtilCellGridCell--{state}`        | Border + background per ValueState (see table below).           |
| `BasicCellGrid` / `BasicCellGridItem`     | `state`  | `ui5MiscUtilBasicCellGridCell--{state}`   | Border + background per ValueState (same tokens as `CellGrid`). |
| `DynamicGrid` / `DynamicGridItem`         | `state`  | `ui5MiscUtilDynamicGridCell--{state}`     | Border + background per ValueState (same tokens).               |
| `CompartmentGrid` / `CompartmentGridItem` | `state`  | `ui5MiscUtilCompartmentGridItem--{state}` | Border + background per ValueState (same tokens).               |
| `StackViewBase` / `StackItem`             | `state`  | `ui5MiscUtilStackItem--{state}`           | Solid ValueState fill (overrides `category` fill).              |

The four ValueState defaults reference SAP theme CSS custom properties:

| Value           | Default styling                            |
| --------------- | ------------------------------------------ |
| `"success"`     | Green border + `--sapSuccessBackground`    |
| `"error"`       | Red border + `--sapErrorBackground`        |
| `"warning"`     | Amber border + `--sapWarningBackground`    |
| `"information"` | Blue border + `--sapInformationBackground` |
| `""` (default)  | Base styling only; no modifier class.      |

**SAP theme CSS variables are the runtime contract.** From OpenUI5 1.127 onward, the SAP themes declare these custom properties natively on `:root`, so the defaults render without any bootstrap configuration. The library ships theme CSS for both the Horizon family (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`) and the Quartz family (`sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`).

**Consumer-defined states.** Any non-default trimmed string matching `[A-Za-z0-9_-]+` produces a class but no library rule (invalid tokens log a warning and emit no modifier class). Provide CSS in `manifest.json > sap.ui5.resources.css`; UI5 injects manifest stylesheets after the library's own CSS, so a plain-class consumer rule wins by source order without `!important`:

```css
/* webapp/css/app.css: custom domain states */
.ui5MiscUtilCellGridCell--occupied {
	border-color: var(--sapInformationBorderColor);
	background: var(--sapInformationBackground);
}
.ui5MiscUtilCompartmentGridItem--picked {
	border-color: var(--sapErrorBorderColor);
	background: var(--sapErrorBackground);
}
```

The same recipe overrides a library default: declare a rule for `ui5MiscUtilCellGridCell--warning` (or any of the four) and the library default is replaced.

## Data validation policy

The `spatial` controls accept inputs that can violate their own structural rules: spans that overflow the grid, `logPos` outside the 11..99 envelope, compartments that overlap, items beyond `maxCols` / `maxRows`. The library degrades these rather than raising. The signal is a runtime warning under the namespaced logger; no event, no aggregated callback, no `dropRequested`-style cancel hook fires for validation drift.

Sites that surface drift through `Log.warning`:

| Control                                       | Component logger                                            | Trigger                                                                                                                                                                                                                                                                                       | Degradation                                                                                                                                                                                |
| --------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CellGrid`                                    | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | `columns` / `rows < 1`.                                                                                                                                                                                                                                                                       | Clamped to `1`.                                                                                                                                                                            |
| `CellGrid`                                    | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | Item span overflow, or an item anchor (`column` / `row`) past the explicit tracks of its frame, at render time.                                                                                                                                                                               | Anchor clamped to the last track and span clamped to the largest fitting size; item data preserved.                                                                                        |
| `CellGrid` (`CellGridRenderer`)               | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | Container item (`innerColumns > 1` or `innerRows > 1`) also populates the `content` aggregation.                                                                                                                                                                                              | `content` aggregation ignored; inner grid rendered instead.                                                                                                                                |
| `CellGrid` (nesting)                          | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | Duplicate item `key`, self-referencing `parentKey`, `parentKey` cycle, or `parentKey` naming an atomic sibling item.                                                                                                                                                                          | Duplicate key keeps first item; self-reference, cycle, or atomic `parentKey` places item in root frame.                                                                                    |
| `CellGridItem`                                | `ui5.misc.util.spatial.cellgrid.CellGridItem`               | `innerColumns` / `innerRows < 1`.                                                                                                                                                                                                                                                             | Clamped to `1`.                                                                                                                                                                            |
| `BasicCellGrid`                               | `ui5.misc.util.spatial.basiccellgrid.BasicCellGrid`         | `columns` / `rows < 1`.                                                                                                                                                                                                                                                                       | Clamped to `1`.                                                                                                                                                                            |
| `BasicCellGrid`                               | `ui5.misc.util.spatial.basiccellgrid.BasicCellGrid`         | Item span overflow, or an item anchor (`column` / `row`) past the explicit tracks, at render time.                                                                                                                                                                                            | Anchor clamped to the last track and span clamped to the largest fitting size; item data preserved.                                                                                        |
| `CompartmentGrid`                             | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | `columns` / `rows` `< 1` or `> 9`.                                                                                                                                                                                                                                                            | Clamped to `[1, 9]`.                                                                                                                                                                       |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item `logPos` outside 11..99 or with column 0 (multiples of 10).                                                                                                                                                                                                                              | Compartment dropped from rendering.                                                                                                                                                        |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item `logPos` resolves to a row/column past `columns` / `rows`.                                                                                                                                                                                                                               | Compartment dropped from rendering.                                                                                                                                                        |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item overlaps any prior item.                                                                                                                                                                                                                                                                 | Both render; later in DOM order wins.                                                                                                                                                      |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item span overflows the grid from its `logPos`.                                                                                                                                                                                                                                               | Span clamped to the largest fitting size.                                                                                                                                                  |
| `DynamicGrid`                                 | `ui5.misc.util.spatial.dynamicgrid.DynamicGrid`             | `gap < 0`.                                                                                                                                                                                                                                                                                    | Clamped to `0`.                                                                                                                                                                            |
| `DynamicGrid` (`GridEngine`)                  | `ui5.misc.util.spatial.dynamicgrid.GridEngine`              | Invalid grid dimensions (`maxCols` / `maxRows <= 0`, non-integer, or exceeding `MAX_GRID_CELLS = 10_000`), item position outside `[1, maxCols]` / `[1, maxRows]`, overlapping claim, `spanX` / `spanY < 1` or `NaN` or fractional/overflowing span, or invalid `fillDirection` / `fillScope`. | Invalid/oversized grids skip layout; invalid/overlapping items are rejected; spans clamp to `>= 1` and floor/clamp to remaining tracks; unknown fill hints fall back to `"Row"` / `"All"`. |
| `StackViewBase` (`StackHelper`)               | Concrete view module name (`ui5.misc.util.spatial.stack.*`) | Invalid carrier dimensions, non-positive item dimensions, duplicate keys, non-finite coordinates, negative `z`/`activeLayer`, invalid `maxHeight`/`layer`/`sequence`, 3D collisions, overhang, or `exceedsMaxHeight`.                                                                         | Invalid carrier dimensions fall back to `1200x800`; non-positive items are skipped; negative `z`/`activeLayer` clamp to `0`; snapshot warnings are deduplicated per instance.              |
| `StackShapeRegistry`                          | `ui5.misc.util.spatial.stack.StackShapeRegistry`            | Unknown `shape` name.                                                                                                                                                                                                                                                                         | Falls back to `"Box"`.                                                                                                                                                                     |
| `StackCarrierRegistry`                        | `ui5.misc.util.spatial.stack.StackCarrierRegistry`          | Unknown `carrier` name (or empty name in `registerStackCarrier`).                                                                                                                                                                                                                             | Unknown names fall back to `"Pallet"`; empty/whitespace carrier names resolve to `"Pallet"` without warning; empty registration names are ignored.                                         |
| All `spatial` controls                        | `ui5.misc.util.spatial.StateText`                           | Invalid CSS `state` token (characters outside `[A-Za-z0-9_-]`).                                                                                                                                                                                                                               | Ignored (normalized to `""`); no modifier class emitted.                                                                                                                                   |

Consumer responsibility is to validate at the data layer before assigning to the control's aggregations. The patterns the library already documents apply directly:

- Bind through formatters or `sap.ui.model.SimpleType` subclasses that reject out-of-range values at parse time. The bound write never reaches the control.
- For multi-field structural shapes (e.g. backend-emitted bin layouts, GS1 parses with multiple application identifiers), validate at the boundary using a Standard Schema-conformant validator. See [Validation and typing at boundaries](../getting-started/boundaries-and-scope.md) for the recommended approach.
- For server-owned schemas, generate types from `$metadata` (see [OData typing](../getting-started/boundaries-and-scope.md#odata-typing)) and let the V2/V4 model raise structural errors before they reach the control.

To investigate drift in a running app, raise the SAP UI5 log level (`sap-ui-loglevel=DEBUG` URL parameter, or `Log.setLevel(Log.Level.WARNING)` from the console) and filter the console output by the component logger names above. Each warning names the offending item (by key or grid coordinates) and the input that triggered it; clamping warnings also state the grid dimensions.

The library does not promise an event-driven validation API. Drift is a backend or data-binding bug; the canonical fix is to eliminate it upstream rather than route it through a control event.

## Data binding hazards

`CellGrid` and `BasicCellGrid` (when `autoUpdate="true"`, the default on both) commit a successful drop by calling `setColumn` / `setRow` (and on `CellGrid`, `setParentKey` / drag-time `setRotation`, `setColumnSpan` / `setRowSpan` for resize, and `setRotation` / `setColumn` / `setRow` for standalone keyboard rotation) imperatively on the affected items. With a `TwoWay` binding to an OData V2 or V4 model, those setters propagate to the model and queue a PATCH on the next `submitChanges` (or auto-submit) cycle. The PATCH fires before any server confirmation, so the model briefly diverges from the server: a refresh that lands while the request is in flight rolls the user's drop back; an outright server reject leaves the optimistic move stranded.

The recommended pattern for server-confirmed flows on `CellGrid`:

1. Set `autoUpdate="false"`. Drop, resize, and standalone rotation commits stop calling the item setters; the control fires the `drop` / `resize` / `rotate` events without writing.
2. In the `drop` handler, gate on `result.success` and call the OData mutator. Use `ODataV2ModelPromisifier` for V2; for V4, await the model's group-submit Promise.
3. On success, write the new position back to the model. On failure, log/show the error and leave the model unchanged so the next render restores the original position.

```ts
import type CellGrid from "ui5/misc/util/spatial/cellgrid/CellGrid";
import type CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import type { CellGrid$DropEvent } from "ui5/misc/util/spatial/cellgrid/CellGrid";

public async onCellDrop(event: CellGrid$DropEvent): Promise<void> {
    const result = event.getParameter("result");
    if (!result?.success) return;

    const item = event.getParameter("draggedItem") as CellGridItem;
    const targetColumn = event.getParameter("targetColumn") as number;
    const targetRow = event.getParameter("targetRow") as number;
    const ctx = item.getBindingContext();
    if (!ctx) return;

    try {
        await this.getOwnerComponent().getODataService().update(ctx.getPath(), {
            Column: targetColumn,
            Row: targetRow,
        });
        ctx.getModel().setProperty(`${ctx.getPath()}/Column`, targetColumn);
        ctx.getModel().setProperty(`${ctx.getPath()}/Row`, targetRow);
    } catch (err) {
        this.getOwnerComponent().getMessageHandler().handleHttpError(err, "Move rejected");
    }
}
```

With `autoUpdate` at its default `true`, a successful `dropRequested` writes the new position via `setColumn` / `setRow` (and the displaced item's positions on swap). To hold the model until the server confirms, either set `autoUpdate="false"`, or call `event.preventDefault()` synchronously inside `dropRequested`, run the mutator, and commit from your own code on success:

```ts
public onBasicCellGridDropRequested(event: BasicCellGrid$DropRequestedEvent): void {
    event.preventDefault(); // suppress the imperative write
    const item = event.getParameter("draggedItem") as BasicCellGridItem;
    const targetColumn = event.getParameter("targetColumn") as number;
    const targetRow = event.getParameter("targetRow") as number;
    void this._commitBasicCellGridMove(item, targetColumn, targetRow);
}
```

`preventDefault()` must be synchronous: the cancel flag is read the moment the handler returns. Resolve any async permission check before firing the drop, or veto via `dropFilter` (which runs earlier in the drag-over loop). For `CellGrid`, `autoUpdate="false"` is the simpler shape because `drop` carries the full set of post-resolution coordinates including any `displacedPlacements`; for `BasicCellGrid`, both `dropRequested` and `drop` carry `occupyingItems` and `swapColumn` / `swapRow` for the displaced item's resolved coordinates (which matters for multi-span swaps).

See [`CellGrid`](./cellgrid.md) and [`BasicCellGrid`](./basiccellgrid.md) for the rest of the drop / drag-end event surface.

## Binding to a production OData service

What a production EWM handling-unit service exposed when the `spatial` 2D grid controls were checked against it. None of it is specific to that service; all of it is easier to get wrong than it looks.

### Field mapping across the four controls

The family carries three position vocabularies. A consumer binding one service to more than one control needs the mapping:

| Service concept               | CellGrid                     | BasicCellGrid            | CompartmentGrid          | DynamicGrid           |
| ----------------------------- | ---------------------------- | ------------------------ | ------------------------ | --------------------- |
| Container identity            | `key`                        | `key`                    | n/a                      | n/a                   |
| Container grid width / height | `columns` / `rows`           | `columns` / `rows`       | `columns` / `rows`       | `maxCols` / `maxRows` |
| Container orientation         | `rotation` (via a formatter) | not supported            | `startCorner`            | not supported         |
| Item identity                 | `key`                        | `key`                    | `key`                    | `key` (optional)      |
| Item position                 | `column` / `row`             | `column` / `row`         | `logPos`                 | `gridX` / `gridY`     |
| Item footprint                | `columnSpan` / `rowSpan`     | `columnSpan` / `rowSpan` | `columnSpan` / `rowSpan` | `spanX` / `spanY`     |
| Item parent (nesting)         | `parentKey`                  | not supported            | not supported            | not supported         |
| Item inner capacity           | `innerColumns` / `innerRows` | not supported            | not supported            | not supported         |
| Item exists but is not placed | `visible`                    | `visible`                | n/a                      | `present`             |

`DynamicGridItem` accepts an optional `key` property for `DynamicGrid.selectedKey` highlighting; when omitted, `getKey()` falls back to `"{gridX}-{gridY}"`, and the binding context ties a rendered item back to its model row.

### What `key` does

Every `spatial` grid item carries a `key`, and it does more than name the item. The jobs differ per control, which matters when a key is empty, duplicated or not human-readable:

| Job                           | CellGridItem                                                                        | BasicCellGridItem          | CompartmentGridItem                                           |
| ----------------------------- | ----------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------- |
| Identity the control resolves | Yes: `parentKey` and `selectedKey` match it; containers need a unique non-empty key | No                         | Yes: `selectedKey` matches it (press/focus resolve by DOM)    |
| Reported in events            | As `targetParentKey` / `sourceParentKey` for a container's inner frame              | No                         | `itemPress` `key` / `previousSelectedKey` / `nextSelectedKey` |
| Screen-reader label           | Fallback: `title \|\| key`                                                          | Fallback: `title \|\| key` | No                                                            |
| Swap destination indicator    | Fallback: `indicatorLabel \|\| key \|\| title`                                      | No indicator label         | n/a                                                           |
| DOM attribute                 | `data-cellgrid-key`                                                                 | `data-basiccellgrid-key`   | `data-compartmentgrid-key`                                    |
| Duplicates                    | Logged; the first item wins as a parent                                             | Harmless to the control    | All matching items highlight together; press resolves by DOM  |

`CellGrid` and `BasicCellGrid` also carry a `key` of their own, the domain key of the grid. `CellGrid` reports it as the frame key of root-level drops; `BasicCellGrid` only holds it for the consumer. On `DynamicGridItem`, `key` is optional and defaults to `"{gridX}-{gridY}"` for `DynamicGrid.selectedKey` matching.

A service identifier such as a UUID satisfies the identity jobs but reads badly aloud. Where it is the key, set `title` (and on `CellGridItem`, `indicatorLabel`) so the label jobs fall through to something readable.

### Coordinates are 1-based

`column` and `row` are CSS grid line numbers, passed into `grid-column: <column> / span <n>` as authored. CSS grid lines start at `1`; `0` is not valid grammar and a negative line counts from the far edge.

UI5 is 0-based for collection indices and 1-based for layout: `sap.ui.layout.cssgrid.GridItemLayoutData#gridColumn` is a documented CSS passthrough. The EWM domain is 1-based as well, with `LogPos` rows and columns running 1 through 9.

A 0-based service is absorbed by the consumer with no API surface:

```xml
column="{= ${StartPositionX} + 1 }"
```

That expression is one-way, which would conflict with a `TwoWay` write-back. It is only a problem for a service that is both 0-based and updatable.

### Read-only entity sets

The documented server-backed pattern is a `TwoWay` binding on `column` / `row` plus `autoUpdate="true"`. It assumes an updatable layout entity. A service marking its entity sets `sap:updatable="false"` (or carrying `Capabilities.UpdateRestrictions/Updatable=false`) rejects the PATCH that pattern queues, so positions there move through a function import instead.

That is the same `autoUpdate="false"` shape as any server-confirmed flow, described in [Data binding hazards](./contracts.md#data-binding-hazards), with the mutator being a function import rather than a PATCH. The one difference worth stating: there is nothing to roll back on failure, because nothing was written locally, and nothing to show on success until the refresh lands. A consumer wanting optimistic feedback paints it themselves.

`BasicCellGrid` supports this through the same `autoUpdate` property; without it a read-only service would force the consumer to revert the control's own write on every drop.

### A refresh during a gesture

A list-binding refresh destroys and recreates every item clone. `CellGrid` ends any keyboard drag or resize in flight and drops its captured rectangles when the bound `items` aggregation updates, so a refresh landing mid-gesture cannot leave the control holding a destroyed element. It is also why the drop payload carries frame keys alongside the control references.

### `dropFilter` is settable declaratively

`dropFilter` is declared `type: "function"`, which reads as JavaScript-only. It is not. `DataType`'s `function` type implements `parseValue` with `context` and `locals` options, and `XMLTemplateProcessor.parseScalarType` passes the containing view's controller and its `core:require` modules in. Both of these work:

```xml
dropFilter=".onDropFilter"
dropFilter="mod.myFilter"
```

<a id="validation-and-typing-at-boundaries"></a>
