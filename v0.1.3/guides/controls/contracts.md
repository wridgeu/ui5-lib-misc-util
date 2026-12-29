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

The outcome that a drag gesture resolves to. `CellGrid` and `BasicCellGrid` expose it as the `action` parameter of `dropRequested` and `drop`; it is not a property, so there is nothing to set from XML.

| Value       | Meaning                                                                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"Move"`    | The target is free; the item is placed there.                                                                                                                                      |
| `"Swap"`    | The target is occupied and swapping is enabled (`swapMode` is `"Single"` / `"Multi"` on `CellGrid`, or `dropSwapEnabled="true"` on `BasicCellGrid`); the items exchange positions. |
| `"Nest"`    | The item is dropped into a container item's inner grid. `CellGrid` only.                                                                                                           |
| `"Unnest"`  | The item is dropped back out of an inner grid into the root grid. `CellGrid` only.                                                                                                 |
| `"Blocked"` | The target rejected the item: occupied without swapping, a non-displaceable occupant, or a `dropFilter` veto.                                                                      |

`"Nest"` and `"Unnest"` cross coordinate frames and are only reachable on
`CellGrid` with container items (see
[Nesting (HU-in-HU)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#nesting-hu-in-hu)). `BasicCellGrid` resolves neither.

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

Consumers set item positions in `CellGrid` and `BasicCellGrid` explicitly through `column`, `row`, `columnSpan`, and `rowSpan`. If two items cover the same grid cells (for example, from overlapping initial bindings or a runtime `setColumn` call), they stack silently in paint order. This matches CSS Grid and major JavaScript grid libraries (`react-grid-layout`, `gridstack.js`, `vue-grid-layout`, `angular-gridster2`). Overlap is valid runtime state, not an error, and logs no warning.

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

This method returns a suggestion and does not commit changes. `placementMode` does not apply to setter-driven updates: `setColumn` and `setRow` always store their arguments verbatim. To get "place-at-X-or-nearby" behavior, call this helper, inspect the result, and commit it yourself.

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

The two properties are independent. Another drop can still swap out an item with `movable="false"`. Users can still drag an item with `displaceable="false"`. Set both to `false` to pin an item completely. Neither property affects resize (governed by `resizable`) or `press` (which still fires). They are drag-and-drop opt-outs, not a disabled state.

Screen readers: when either flag is `false`, the item references a hidden hint via `aria-describedby`. The hint reads "Locked, cannot be moved" and/or "Pinned, cannot be displaced" (message keys `CELLGRID_A11Y_IMMOVABLE`, `CELLGRID_A11Y_NONDISPLACEABLE`, `BASICCELLGRID_A11Y_IMMOVABLE`, `BASICCELLGRID_A11Y_NONDISPLACEABLE`). The visual markers stay decorative.

Both properties are positional. On a container, they do not freeze membership. A container with both set to `false` still accepts `"Nest"` drops, and users can still drag its children out. See [Nesting § Sealing a container](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#nesting-hu-in-hu).

The rendered cell carries `--immovable` and `--nonDisplaceable` modifier classes (`ui5MiscUtilCellGridCell--immovable`, `ui5MiscUtilBasicCellGridCell--nonDisplaceable`, and so on). Default markers render a dimmed cell with a lock icon for `--immovable` and a pin icon for `--nonDisplaceable` (SAP-icons, mirrored in RTL, `CanvasText` and a dashed border under forced colors). Customize them per `CellGrid` with `--ui5MiscUtilCellGridCell-immovableOpacity`, `-immovableCursor`, `-immovableMarker`, and `-nonDisplaceableMarker` (a content string, or `none` to hide). `BasicCellGrid` uses the `--ui5MiscUtilBasicCellGridCell-` prefix. A custom state can refine them further, such as swapping the lock for a no-entry glyph on a pinned placeholder.

For theme-aware styling, reference the `--sap*` CSS tokens (e.g.
`border-color: var(--sapCriticalBorderColor)`) to stay consistent with
the OpenUI5 design system.

Before [#106](https://github.com/wridgeu/ui5-lib-misc-util/issues/106)
both sides, plus resize, sat behind a single `locked` property.
`locked="true"` translates to `movable="false" displaceable="false"`, and
on `CellGridItem` also `resizable="false"`.

### Restricting drops: `dropFilter` vs the pinned placeholder pattern

Two complementary mechanisms prevent cells from accepting drops. They are not mutually exclusive. Choose the one whose semantics match your rule.

| Aspect                        | `dropFilter` (container property)                                                                                                                                                                                                                                    | Pinned placeholder item (composition pattern)                                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| What it is                    | Predicate set on the CellGrid / BasicCellGrid via `setDropFilter`. Receives `(draggedItem, column, row, occupyingItems, displacedPlacements?, targetParent?)` and returns `false` to veto a drop target. `displacedPlacements` and `targetParent` are CellGrid-only. | A regular `CellGridItem` / `BasicCellGridItem` placed at the restricted cell with `movable = false` and `displaceable = false`. |
| Cell appearance               | Empty. Only the red drop indicator signals the rule, and only while a drag is in progress.                                                                                                                                                                           | The placeholder is a visible item. Consumers theme it via a custom `state` (e.g. `"noDropZone"`) and CSS.                       |
| Works on occupied cells       | Yes. The cell stays hidden behind whatever item already lives there; the filter just blocks new drops.                                                                                                                                                               | No. The placeholder needs the cell free at construction time; otherwise it overlaps with the existing item.                     |
| Protects against displacement | The filter only checks targets, so a multi-item swap cascade can pass through the cell.                                                                                                                                                                              | Yes. A non-displaceable item is also exempt from cascade displacement (`CellGrid` only).                                        |
| Removable                     | Pass `null` to `setDropFilter`.                                                                                                                                                                                                                                      | Remove the item from the aggregation.                                                                                           |
| Best for                      | Position rules (e.g. "rows 5 and 6 are reserved batch slots"); keeping cells truly empty.                                                                                                                                                                            | Visible reserved zones, labeled placeholders, "out of service" cells the user should see and understand.                        |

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

A drop onto the item resolves to `"Blocked"` and paints the blocked indicator during drag, while the item itself stays draggable. When the rule depends on more than the occupant (such as who is dragging or the target cell), keep the item displaceable and veto in `dropFilter` or `dropRequested`. Both receive `occupyingItems`.

## State styling contract

Each `spatial` control writes its `state` property onto the DOM as a CSS class suffix after trimming whitespace. Built-in defaults cover the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively and normalized to lowercase. Both lowercase literals and PascalCase `sap.ui.core.ValueState` bindings match them. `ValueState.None` (`"None"` or `"none"`) normalizes to `""` with no modifier class and no screen-reader state text. Any other trimmed token matching `[A-Za-z0-9_-]+` is a consumer-defined state emitted verbatim for consumer CSS with no library rule. Values with whitespace or characters outside `[A-Za-z0-9_-]` log a warning and omit the modifier class, while still surfacing raw text for screen readers.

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

**Consumer-defined states.** Any non-default trimmed token matching `[A-Za-z0-9_-]+` emits a class with no library rule. Invalid tokens log a warning and emit no modifier class. Provide CSS in `manifest.json > sap.ui5.resources.css`. UI5 injects manifest stylesheets after library CSS, so a plain-class consumer rule wins by source order without `!important`:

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

The `spatial` controls accept inputs that can violate their structural rules: overflowing spans, `logPos` outside `11..99`, overlapping compartments, or items past `maxCols` / `maxRows`. The library degrades these inputs rather than throwing. It logs a runtime warning under the namespaced logger. No event, callback, or `dropRequested`-style cancel hook fires for validation drift.

Sites that surface drift through `Log.warning`:

| Control                                       | Component logger                                            | Trigger                                                                                                                                                                                                                                                                                       | Degradation                                                                                                                                                                                                                   |
| --------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CellGrid`                                    | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | `columns` / `rows < 1`.                                                                                                                                                                                                                                                                       | Clamped to `1`.                                                                                                                                                                                                               |
| `CellGrid`                                    | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | Item span overflow, or an item anchor (`column` / `row`) past the explicit tracks of its frame, at render time.                                                                                                                                                                               | Anchor clamped to the last track and span clamped to the largest fitting size; item data preserved.                                                                                                                           |
| `CellGrid` (`CellGridRenderer`)               | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | Container item (`innerColumns > 1` or `innerRows > 1`) also populates the `content` aggregation.                                                                                                                                                                                              | `content` aggregation ignored; inner grid rendered instead.                                                                                                                                                                   |
| `CellGrid` (nesting)                          | `ui5.misc.util.spatial.cellgrid.CellGrid`                   | Duplicate item `key`, self-referencing `parentKey`, `parentKey` cycle, or `parentKey` naming an atomic sibling item.                                                                                                                                                                          | Duplicate key keeps first item; self-reference, cycle, or atomic `parentKey` places item in root frame.                                                                                                                       |
| `CellGridItem`                                | `ui5.misc.util.spatial.cellgrid.CellGridItem`               | `innerColumns` / `innerRows < 1`.                                                                                                                                                                                                                                                             | Clamped to `1`.                                                                                                                                                                                                               |
| `BasicCellGrid`                               | `ui5.misc.util.spatial.basiccellgrid.BasicCellGrid`         | `columns` / `rows < 1`.                                                                                                                                                                                                                                                                       | Clamped to `1`.                                                                                                                                                                                                               |
| `BasicCellGrid`                               | `ui5.misc.util.spatial.basiccellgrid.BasicCellGrid`         | Item span overflow, or an item anchor (`column` / `row`) past the explicit tracks, at render time.                                                                                                                                                                                            | Anchor clamped to the last track and span clamped to the largest fitting size; item data preserved.                                                                                                                           |
| `CompartmentGrid`                             | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | `columns` / `rows` `< 1` or `> 9`.                                                                                                                                                                                                                                                            | Clamped to `[1, 9]`.                                                                                                                                                                                                          |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item `logPos` outside 11..99 or with column 0 (multiples of 10).                                                                                                                                                                                                                              | Compartment dropped from rendering.                                                                                                                                                                                           |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item `logPos` resolves to a row/column past `columns` / `rows`.                                                                                                                                                                                                                               | Compartment dropped from rendering.                                                                                                                                                                                           |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item overlaps any prior item.                                                                                                                                                                                                                                                                 | Both render; later in DOM order wins.                                                                                                                                                                                         |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.spatial.compartmentgrid.CompartmentGrid`     | Item span overflows the grid from its `logPos`.                                                                                                                                                                                                                                               | Span clamped to the largest fitting size.                                                                                                                                                                                     |
| `DynamicGrid`                                 | `ui5.misc.util.spatial.dynamicgrid.DynamicGrid`             | `gap < 0`.                                                                                                                                                                                                                                                                                    | Clamped to `0`.                                                                                                                                                                                                               |
| `DynamicGrid` (`GridEngine`)                  | `ui5.misc.util.spatial.dynamicgrid.GridEngine`              | Invalid grid dimensions (`maxCols` / `maxRows <= 0`, non-integer, or exceeding `MAX_GRID_CELLS = 10_000`), item position outside `[1, maxCols]` / `[1, maxRows]`, overlapping claim, `spanX` / `spanY < 1` or `NaN` or fractional/overflowing span, or invalid `fillDirection` / `fillScope`. | Invalid/oversized grids skip layout; invalid/overlapping items are rejected; spans clamp to `>= 1` and floor/clamp to remaining tracks; unknown fill hints fall back to `"Row"` / `"All"`.                                    |
| `StackViewBase` (`StackHelper`)               | Concrete view module name (`ui5.misc.util.spatial.stack.*`) | Invalid carrier dimensions, non-positive item dimensions, duplicate keys, non-finite coordinates, negative `z`/`activeLayer`/`weight`, invalid `maxHeight`/`maxVolume`/`tareWeight`/`maxWeight`/`layer`/`sequence`/`category`, 3D collisions, overhang, or `exceedsMaxHeight`.                | Invalid carrier dimensions fall back to `1200x800`; non-positive items are skipped; negative `z`/`activeLayer`/`weight` clamp to `0`; invalid `category` tokens are ignored; snapshot warnings are deduplicated per instance. |
| `StackShapeRegistry`                          | `ui5.misc.util.spatial.stack.StackShapeRegistry`            | Unknown `shape` name (or empty name in `registerStackShape`).                                                                                                                                                                                                                                 | Unknown names fall back to `"Box"`; empty registration names are ignored.                                                                                                                                                     |
| `StackCarrierRegistry`                        | `ui5.misc.util.spatial.stack.StackCarrierRegistry`          | Unknown `carrier` name (or empty name in `registerStackCarrier`).                                                                                                                                                                                                                             | Unknown names fall back to `"Pallet"`; empty/whitespace carrier names resolve to `"Pallet"` without warning; empty registration names are ignored.                                                                            |
| All `spatial` controls                        | `ui5.misc.util.spatial.StateText`                           | Invalid CSS `state` token (characters outside `[A-Za-z0-9_-]`).                                                                                                                                                                                                                               | Ignored (normalized to `""`); no modifier class emitted.                                                                                                                                                                      |

Consumer responsibility is to validate at the data layer before assigning to the control's aggregations. The patterns the library already documents apply directly:

- Bind through formatters or `sap.ui.model.SimpleType` subclasses that reject out-of-range values at parse time. The bound write never reaches the control.
- For multi-field structural shapes (e.g. backend-emitted bin layouts, GS1 parses with multiple application identifiers), validate at the boundary using a Standard Schema-conformant validator. See [Validation and typing at boundaries](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/boundaries-and-scope.md) for the recommended approach.
- For server-owned schemas, generate types from `$metadata` (see [OData typing](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/boundaries-and-scope.md#odata-typing)) and let the V2/V4 model raise structural errors before they reach the control.

To investigate drift in a running app, raise the SAP UI5 log level (`sap-ui-loglevel=DEBUG` URL parameter, or `Log.setLevel(Log.Level.WARNING)` in the console). Filter console output by the component logger names above. Each warning names the offending item (by key or grid coordinates) and the triggering input. Clamping warnings also state the grid dimensions.

The library does not provide an event-driven validation API. Drift is a backend or data-binding bug. Fix it upstream rather than routing it through a control event.

## Data binding hazards

When `autoUpdate="true"` (the default), `CellGrid` and `BasicCellGrid` commit a successful drop by calling `setColumn` and `setRow` on the affected items. `CellGrid` also calls `setParentKey` and drag-time `setRotation`, `setColumnSpan`/`setRowSpan` for resize, and `setRotation`/`setColumn`/`setRow` for standalone keyboard rotation. With a `TwoWay` binding to an OData V2 or V4 model, those setters propagate to the model and queue a PATCH on the next `submitChanges` (or auto-submit) cycle. Because the PATCH fires before server confirmation, the model briefly diverges from the server. A refresh during an in-flight request rolls the drop back, and a server rejection leaves the optimistic move stranded.

The recommended pattern for server-confirmed flows on `CellGrid`:

1. Set `autoUpdate="false"`. Drop, resize, and standalone rotation commits stop calling item setters. The control fires `drop`, `resize`, and `rotate` without writing.
2. In the `drop` handler, check `result.success` and call the OData mutator. Use `ODataV2ModelPromisifier` for V2, or await the model's group-submit Promise for V4.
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

With `autoUpdate` at its default `true`, an allowed `dropRequested` writes the new position via `setColumn` and `setRow` (plus displaced items on swap). To hold the model until server confirmation, set `autoUpdate="false"`. Alternatively, call `event.preventDefault()` synchronously in `dropRequested`, run the mutator, and commit on success:

```ts
public onBasicCellGridDropRequested(event: BasicCellGrid$DropRequestedEvent): void {
    event.preventDefault(); // suppress the imperative write
    const item = event.getParameter("draggedItem") as BasicCellGridItem;
    const targetColumn = event.getParameter("targetColumn") as number;
    const targetRow = event.getParameter("targetRow") as number;
    void this._commitBasicCellGridMove(item, targetColumn, targetRow);
}
```

Call `preventDefault()` synchronously because the control reads the cancel flag as soon as the handler returns. Resolve any async permission check before the drop, or veto earlier in `dropFilter` during drag-over. For `CellGrid`, `autoUpdate="false"` is simpler because `drop` carries all resolved coordinates, including `displacedPlacements`. For `BasicCellGrid`, both `dropRequested` and `drop` carry `occupyingItems`, `swapColumn`, and `swapRow` for the displaced item, which matters for multi-span swaps.

See [`CellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md) and [`BasicCellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/basiccellgrid.md) for the rest of the drop / drag-end event surface.

## Binding to a production OData service

A production EWM handling-unit service exposed these integration points when tested with the `spatial` 2D grid controls. None of them are specific to that service, and all are easy to get wrong.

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

`DynamicGridItem` accepts an optional `key` property for `DynamicGrid.selectedKey` highlighting. When omitted, `getKey()` falls back to `"{gridX}-{gridY}"`, and the binding context links each rendered item to its model row.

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

`CellGrid` and `BasicCellGrid` also carry a `key` property for the grid's domain key. `CellGrid` reports it as the frame key on root-level drops. `BasicCellGrid` only stores it for the consumer. On `DynamicGridItem`, `key` is optional and defaults to `"{gridX}-{gridY}"` for `DynamicGrid.selectedKey` matching.

A service identifier such as a UUID satisfies the identity jobs but reads badly aloud. Where it is the key, set `title` (and on `CellGridItem`, `indicatorLabel`) so the label jobs fall through to something readable.

### Coordinates are 1-based

`column` and `row` are CSS grid line numbers passed directly to `grid-column: <column> / span <n>`. CSS grid lines start at `1`. `0` is invalid CSS grammar, and negative lines count from the far edge.

UI5 is 0-based for collection indices and 1-based for layout: `sap.ui.layout.cssgrid.GridItemLayoutData#gridColumn` is a documented CSS passthrough. The EWM domain is 1-based as well, with `LogPos` rows and columns running 1 through 9.

A 0-based service is absorbed by the consumer with no API surface:

```xml
column="{= ${StartPositionX} + 1 }"
```

That expression is one-way, which would conflict with a `TwoWay` write-back. It is only a problem for a service that is both 0-based and updatable.

### Read-only entity sets

The documented server-backed pattern uses `TwoWay` bindings on `column` and `row` with `autoUpdate="true"`, which assumes an updatable layout entity. Services that mark entity sets `sap:updatable="false"` (or `Capabilities.UpdateRestrictions/Updatable=false`) reject that PATCH. Move positions through a function import instead.

Use the same `autoUpdate="false"` pattern described in [Data binding hazards](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#data-binding-hazards), calling a function import instead of a PATCH. Because nothing is written locally, there is nothing to roll back on failure and nothing changes on success until the refresh lands. Consumers that want optimistic feedback must render it themselves.

`BasicCellGrid` supports this through the same `autoUpdate` property. Without it, a read-only service would force you to revert the control's write on every drop.

### A refresh during a gesture

A list-binding refresh destroys and recreates every item clone. `CellGrid` ends any keyboard drag or resize in flight and drops its captured rectangles when the bound `items` aggregation updates, so a refresh landing mid-gesture cannot leave the control holding a destroyed element. It is also why the drop payload carries frame keys alongside the control references.

### `dropFilter` is settable declaratively

`dropFilter` has `type: "function"`, which looks JavaScript-only, but it works in XML too. `DataType`'s `function` type implements `parseValue` with `context` and `locals` options, and `XMLTemplateProcessor.parseScalarType` passes in the view controller and `core:require` modules. Both forms work:

```xml
dropFilter=".onDropFilter"
dropFilter="mod.myFilter"
```

<a id="validation-and-typing-at-boundaries"></a>
