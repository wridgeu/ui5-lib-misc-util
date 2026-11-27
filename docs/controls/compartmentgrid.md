> [Docs](../README.md) › [Controls](README.md) › `gridvis/compartmentgrid`

# gridvis/compartmentgrid

> API reference below. For consumer recipes (four-corner fragment layout with `FlexBox justifyContent="SpaceBetween" + height="100%" + renderType="Bare"`, `header` aggregation override, toggle-off selection feedback, responsive-sizing gotcha with `.sapMFlexItem`) see [Recipes: gridvis/compartmentgrid](../recipes/gridvis-compartmentgrid.md).

`CompartmentGrid` visualizes a handling unit as a divided grid of compartments, each compartment representing a sub-HU. The control renders the top-level HU identity in a native header, places compartments by their logical position (`logPos`), and tracks a single selected compartment with two-way binding support. For sibling-control comparison, see [the gridvis control chooser](./README.md#choosing-a-gridvis-control).

In warehouse terms it models a tote, divided bin or put-wall cubby; see [Vocabulary](./README.md#vocabulary).

> For item-level arrangement with drag-and-drop, see [`gridvis/cellgrid`](./cellgrid.md) or [`gridvis/basiccellgrid`](./basiccellgrid.md). For backend-emitted grid shapes with gap redistribution, see [`gridvis/dynamicgrid`](./dynamicgrid.md).

## When to use it

- **Pick-to-tote and put-to-tote.** The picker sees the tote, its compartments, the material occupying each compartment, and a highlight on the current pick or put target driven by an EWM pick signal.
- **Supervisor dashboards.** Static occupancy overviews for compartmentalized containers (dividers, tote trays) showing fill state across multiple HUs at a glance.
- **Packing screens.** Consolidation flows where picked items are placed into shipping containers and each compartment tracks a quantity or material.

Use `CellGrid` or `BasicCellGrid` instead when items are individually addressable and the user rearranges them via drag-and-drop. Use `DynamicGrid` when the backend emits the full grid shape and redistribution on absent cells is needed.

<a id="compartmentgrid-domain-context"></a>

## Domain context

A **handling unit** (HU) is a logical container for goods that can nest: a pallet HU contains carton HUs, which contain item HUs. Each HU carries an identifier (`huident`) and a physical type (`hutyp`). A **tote** is a compartmentalized HU, often a plastic bin with plastic dividers. Common configurations are 1, 2, 3, or 4 compartments; larger subdivisions are valid when the physical bin supports them.

**Logical position** (`LogPos` in SAP EWM) is a 2-digit coordinate identifying where a sub-HU sits inside its parent HU. The tens digit is the row and the ones digit is the column, both in the range 1 to 9. For example, `LogPos = 23` means row 2, column 3. `CompartmentGrid` accepts `logPos` per compartment and derives the grid position from it.

**Warehouse flows.** Picking reads from storage to consolidate outbound orders. Putaway places received HUs into storage. Packing consolidates picked items into shipping containers. All three can involve divided totes. The control is flow-agnostic; consumers model the operational state via `state` on each compartment and `selectedKey` on the tote.

**EWM term to property mapping:**

| EWM term                            | Control property                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `Huident` (top HU)                  | Typically bound to `title` on `CompartmentGrid` (e.g. `title="{hu>/Huident}"`)                        |
| `Huident` (sub-HU)                  | `key` on `CompartmentGridItem`                                                                        |
| `LogPos`                            | `logPos` on `CompartmentGridItem`                                                                     |
| `HUTYP`                             | Consumer-resolved into `columns`, `rows`, and per-compartment `columnSpan` / `rowSpan` before binding |
| `Matnr`                             | Typically bound to `title` or inside custom `content`                                                 |
| `Batch`                             | Typically bound to `subtitle` or inside custom `content`                                              |
| `SLED` (Shelf Life Expiration Date) | Inside custom `content` aggregation                                                                   |

## Data flow

The library accepts resolved layout inputs. The `hutyp` to layout resolution happens on the consumer side. Three representative binding shapes:

**Shape 1: raw OData response, resolution in an XML formatter**

```xml
<compartmentgrid:CompartmentGrid
    title="{hu>/Huident}"
    columns="{path: 'hu>/Hutyp', formatter: '.hutypToColumns'}"
    rows="{path: 'hu>/Hutyp', formatter: '.hutypToRows'}"
    items="{hu>/ToHandlingUnitItem/results}">
  <compartmentgrid:CompartmentGridItem
      key="{hu>Huident}"
      logPos="{hu>LogPos}"
      columnSpan="{path: 'hu>', formatter: '.spanCol'}"
      rowSpan="{path: 'hu>', formatter: '.spanRow'}"
      title="{hu>Matnr}"
      subtitle="{hu>Batch}" />
</compartmentgrid:CompartmentGrid>
```

Viable when the backend only sends `Hutyp` and `LogPos`. Consumer owns the `hutyp` to layout mapping.

**Shape 2: pre-resolved layout from a BFF or controller preprocessor**

```xml
<compartmentgrid:CompartmentGrid
    title="{compartmentgrid>/huident}"
    columns="{compartmentgrid>/columns}"
    rows="{compartmentgrid>/rows}"
    items="{compartmentgrid>/items}">
  <compartmentgrid:CompartmentGridItem
      key="{compartmentgrid>huident}"
      logPos="{compartmentgrid>logPos}"
      columnSpan="{compartmentgrid>columnSpan}"
      rowSpan="{compartmentgrid>rowSpan}"
      title="{compartmentgrid>matnr}"
      subtitle="{compartmentgrid>batch}" />
</compartmentgrid:CompartmentGrid>
```

Every property binds directly. This is the shape the demo app exercises.

**Shape 3: custom compartment content via fragment**

```xml
<compartmentgrid:CompartmentGrid title="{compartmentgrid>/huident}" columns="{compartmentgrid>/columns}" rows="{compartmentgrid>/rows}"
           items="{compartmentgrid>/items}">
  <compartmentgrid:CompartmentGridItem key="{compartmentgrid>huident}" logPos="{compartmentgrid>logPos}"
                    columnSpan="{compartmentgrid>columnSpan}" rowSpan="{compartmentgrid>rowSpan}">
    <core:Fragment fragmentName="my.app.fragment.CompartmentGridItemMaterialContent" type="XML" />
  </compartmentgrid:CompartmentGridItem>
</compartmentgrid:CompartmentGrid>
```

The fragment owns the EWM-flavoured rendering (matnr, batch, SLED, stock quantity). Consumers copy the fragment and style it to match their application's typography.

## Quick-start

Minimal 2x2 tote with 4 compartments, bound to a plain JSON model:

```xml
<mvc:View
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:compartmentgrid="ui5.misc.util.gridvis.compartmentgrid">

  <compartmentgrid:CompartmentGrid
    title="{compartmentgrid>/huident}"
    columns="2" rows="2"
    startCorner="TopLeft"
    selectedKey="{compartmentgrid>/selectedKey}"
    itemPress=".onItemPress"
    items="{compartmentgrid>/items}">
    <compartmentgrid:CompartmentGridItem
      key="{compartmentgrid>key}"
      logPos="{compartmentgrid>logPos}"
      title="{compartmentgrid>title}"
      subtitle="{compartmentgrid>subtitle}"
      state="{compartmentgrid>state}" />
  </compartmentgrid:CompartmentGrid>

</mvc:View>
```

Matching JSON model in the controller:

```ts
this.setModel(
	new JSONModel({
		huident: "TT-0042",
		selectedKey: "",
		items: [
			{ key: "S11", logPos: 11, title: "MAT-001", subtitle: "Batch A", state: "success" },
			{ key: "S12", logPos: 12, title: "MAT-002", subtitle: "Batch B", state: "" },
			{ key: "S21", logPos: 21, title: "MAT-003", subtitle: "Batch C", state: "warning" },
			{ key: "S22", logPos: 22, title: "", subtitle: "", state: "" },
		],
	}),
	"compartmentgrid",
);
```

## Header customization

The CompartmentGrid header has three customization layers:

1. **String properties (default).** Set `title` (typically bound to the HU identifier) to get a rendered header with the default layout. `subtitle` adds a second line below. The renderer emits a `__header` div with a `__title` span and, when set, a `__subtitle` span. An empty `title` suppresses the header element entirely.

2. **`headerTextAlign` property (alignment-only tweak).** When the property-based path is active, set `headerTextAlign` (a `sap.ui.core.TextAlign` value: `"Begin"`, `"Center"`, `"End"`, `"Left"`, `"Right"`, `"Initial"`) to control the text alignment. The value is applied inline as a `--ui5MiscUtilCompartmentGrid-headerAlign` CSS custom property. The default is `"Begin"` (RTL-safe start alignment). This property has no effect when the `header` aggregation is filled.

3. **`header` aggregation (full content override).** When one or more controls are added to the `header` aggregation, the renderer skips the property-based path entirely and renders those controls inside the `__header` div. Use this for richer header content: a status badge alongside the title, an icon, a custom layout, and so on. The consumer's controls manage their own alignment.

```xml
<compartmentgrid:CompartmentGrid title="HU-TOP-001" columns="2" rows="2" items="{compartmentgrid>/items}">
    <compartmentgrid:header>
        <Title text="HU-TOP-001" level="H4" />
        <ObjectStatus state="Success" text="Ready" />
    </compartmentgrid:header>
    <compartmentgrid:CompartmentGridItem key="{compartmentgrid>key}" logPos="{compartmentgrid>logPos}" title="{compartmentgrid>title}" />
</compartmentgrid:CompartmentGrid>
```

This three-layer pattern matches the precedent used by `CompartmentGridItem` (string `title`/`subtitle` + `content` aggregation override) and by `CellGrid` / `BasicCellGrid`.

## Control API: `CompartmentGrid`

| Property          | Type                                                | Default     | Description                                                                                                                                                        |
| ----------------- | --------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `width`           | `sap.ui.core.CSSSize`                               | `""`        | Width of the outer wrapper. Any CSS size; empty means the container sizes to its flex context.                                                                     |
| `height`          | `sap.ui.core.CSSSize`                               | `""`        | Height of the outer wrapper. Any CSS size; empty means the container sizes to its flex context.                                                                    |
| `cornerShape`     | [`CornerShape`](./contracts.md#cornershape)         | `"Rounded"` | Corner style. `Rounded` uses `var(--sapElement_BorderCornerRadius)`; `Sharp` zeros it. Compartment corners follow the shell.                                       |
| `columns`         | `int`                                               | `2`         | Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.                                                                                 |
| `headerTextAlign` | `sap.ui.core.TextAlign`                             | `"Begin"`   | Alignment of the header text (property-based path only). Has no effect when `header` aggregation is filled.                                                        |
| `rows`            | `int`                                               | `2`         | Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.                                                                                    |
| `selectedKey`     | `string`                                            | `""`        | Key of the currently selected compartment. Two-way bindable.                                                                                                       |
| `startCorner`     | `ui5.misc.util.gridvis.compartmentgrid.StartCorner` | `"TopLeft"` | Which visual corner of the rendered grid maps to LogPos 11.                                                                                                        |
| `subtitle`        | `string`                                            | `""`        | Optional secondary label rendered below the title.                                                                                                                 |
| `title`           | `string`                                            | `""`        | Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios. Empty value suppresses the header element entirely. |

| Aggregation | Cardinality | Type                                                                                                     |
| ----------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| `header`    | `0..n`      | `sap.ui.core.Control` - Custom header content. When non-empty, overrides the property-based header path. |
| `items`     | `0..n`      | `ui5.misc.util.gridvis.compartmentgrid.CompartmentGridItem` (default aggregation)                        |

| Association      | Type                             | Description                 |
| ---------------- | -------------------------------- | --------------------------- |
| `ariaLabelledBy` | `sap.ui.core.Control` (multiple) | ARIA labelling passthrough. |

| Event       | Cancelable | Payload                                                  | Fires when                                                   |
| ----------- | ---------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| `itemPress` | yes        | `item`, `key`, `previousSelectedKey`, `selectionChanged` | Click, tap, Enter, or Space on a focusable compartment cell. |

## Item API: `CompartmentGridItem`

| Property     | Type     | Default | Description                                                                                                               |
| ------------ | -------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| `key`        | `string` | `""`    | Unique identifier, typically the sub-HU's `huident`.                                                                      |
| `logPos`     | `int`    | `0`     | Two-digit decimal in the range 11..99: tens digit is the row, ones digit is the column.                                   |
| `columnSpan` | `int`    | `1`     | Number of columns the compartment covers.                                                                                 |
| `rowSpan`    | `int`    | `1`     | Number of rows the compartment covers.                                                                                    |
| `title`      | `string` | `""`    | Optional display title, rendered inside the compartment when `content` is empty.                                          |
| `subtitle`   | `string` | `""`    | Optional display subtitle, rendered below the title when `content` is empty.                                              |
| `state`      | `string` | `""`    | CSS class suffix for compartment-level visual state. See [State styling contract](./contracts.md#state-styling-contract). |

| Aggregation | Cardinality | Type                  | Description                                                                                           |
| ----------- | ----------- | --------------------- | ----------------------------------------------------------------------------------------------------- |
| `content`   | `0..n`      | `sap.ui.core.Control` | Custom per-compartment content. When non-empty, the renderer skips the default title/subtitle output. |

## Enum: `StartCorner`

Fully qualified name: `ui5.misc.util.gridvis.compartmentgrid.StartCorner`.

| Value           | Meaning                                                                         |
| --------------- | ------------------------------------------------------------------------------- |
| `"TopLeft"`     | LogPos 11 (row 1, col 1) is placed at the top-left corner of the grid. Default. |
| `"TopRight"`    | LogPos 11 is placed at the top-right corner; columns are mirrored horizontally. |
| `"BottomLeft"`  | LogPos 11 is placed at the bottom-left corner; rows are mirrored vertically.    |
| `"BottomRight"` | LogPos 11 is placed at the bottom-right corner; both axes are mirrored.         |

`startCorner` controls only the visual ordering of compartments in the rendered grid. Logical `(row, col)` coordinates decoded from `logPos` stay stable regardless of which corner is active; only the CSS `grid-column` / `grid-row` placement values are remapped. This means bindings and event payloads always operate in logical space.

## Selection and events

`selectedKey` is the single source of truth for the selection state.

- Two-way bindable. Setting it programmatically (for example when EWM publishes a pick-target HU identifier) updates the matching compartment in place (suppressing rerendering) with the `ui5MiscUtilCompartmentGridItem--selected` class and `aria-current="true"`.
- Clicking, tapping, or activating a compartment via keyboard fires `itemPress` with payload `{ item: CompartmentGridItem, key: string, previousSelectedKey: string, selectionChanged: boolean }`.
- The default action of `itemPress` assigns the pressed compartment's `key` to `selectedKey`. Consumers can call `event.preventDefault()` inside the handler to veto the assignment, which keeps `selectedKey` at its previous value.
- Pressing the already-selected compartment toggles the selection off: `selectedKey` returns to the empty string. The event fires with `selectionChanged: true` and `key === previousSelectedKey`; the cleared state is what `selectedKey` holds after the default action runs.
- Setting `selectedKey` to a value that no current compartment matches is silent: the stored value is kept and no compartment receives the selected class or `aria-current`. This supports late-binding scenarios where the target key is known before the compartment data arrives.
- Empty placeholder cells are not focusable and do not fire `itemPress`.

## Keyboard and ARIA

Key behaviour:

| Key           | Action                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| Tab           | Enters focus onto the first compartment in visual reading order.                                           |
| ArrowRight    | Moves focus to the spatially adjacent compartment to the right.                                            |
| ArrowLeft     | Moves focus to the spatially adjacent compartment to the left.                                             |
| ArrowDown     | Moves focus to the spatially adjacent compartment below.                                                   |
| ArrowUp       | Moves focus to the spatially adjacent compartment above.                                                   |
| Home          | Moves focus to the first compartment in visual reading order.                                              |
| End           | Moves focus to the last compartment in visual reading order.                                               |
| Enter / Space | Activates the focused compartment: fires `itemPress` and, if not default-prevented, updates `selectedKey`. |

Arrow navigation is span-aware: from a spanning compartment, ArrowRight targets the compartment whose leftmost visual column exceeds the current compartment's rightmost visual column and whose row range overlaps. When no neighbour exists in a direction, focus does not move.

ARIA roles:

| Element           | Role       | Attributes                                                                                                                                                                                                                                               |
| ----------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outer wrapper     | none       | Pure layout box for header + shell. No role, no ARIA attributes.                                                                                                                                                                                         |
| Shell             | `region`   | Only when a label source is present (internal header via `title` or the `header` aggregation, the `ariaLabelledBy` association, or a referencing `<Label labelFor>`). `aria-labelledby` points at the internal header id and appends external label ids. |
| Grid container    | `list`     | Matches the `sap.f.GridContainer` precedent; the APG grid pattern does not model spanning compartments in a free-form CSS Grid layout.                                                                                                                   |
| Compartment cell  | `listitem` | `aria-posinset` and `aria-setsize`; `aria-current="true"` on the currently selected compartment.                                                                                                                                                         |
| Empty placeholder | none       | `aria-hidden="true"`; skipped by screen readers and not counted toward `posinset` / `setsize`.                                                                                                                                                           |

Aggregation-content contract for the `header` slot: at least one child must contribute to the accessible name (visible text, `tooltip`, `alt`) so the region's `aria-labelledby` resolves to a non-empty string. A header filled with decorative-only icons produces an unnamed region landmark, which screen readers typically drop from the landmarks list.

Screen-reader announcement of `state`: the compartment's state string is emitted as a visually-hidden span appended to the cell body (`.ui5MiscUtilCompartmentGridItem__a11yText`). This works because screen readers read `listitem` content; `aria-label` on `listitem` is not reliably announced across NVDA / JAWS.

Implementation note: `CompartmentGrid` owns its roving tabindex, as every gridvis control does: exactly one item carries `tabindex="0"` (the last focused one, else the first), the stop follows focus, the root carries `tabindex="-1"`, and `focus()` lands on the stop. Arrow-key, Home, End, Enter, and Space handlers are implemented directly on the control, consistent with `CellGrid` and `BasicCellGrid`.

<a id="compartmentgrid-state-styling"></a>

## State styling

`CompartmentGridItem.state` writes `ui5MiscUtilCompartmentGridItem--{state}` on the compartment cell. Defaults ship for the four lowercase ValueState names; any other string is consumer-defined and requires consumer CSS. See the [State styling contract](./contracts.md#state-styling-contract) for the full contract, override recipe, and the pre-1.127 fallback options.

## Theming overrides

The shell and compartments use SAP theme tokens by default and expose CSS custom
properties so consumers can tune spacing or radius without overriding individual
rules. Declare overrides via `manifest.json > sap.ui5.resources.css` as
described in the [CellGrid theming overrides](cellgrid.md#theming-overrides) section.

| Custom property                                     | Default                                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `--ui5MiscUtilCompartmentGrid-padding`              | `0.25rem`                                                                                 |
| `--ui5MiscUtilCompartmentGrid-borderWidth`          | `1px`                                                                                     |
| `--ui5MiscUtilCompartmentGrid-gap`                  | `0.5rem`                                                                                  |
| `--ui5MiscUtilCompartmentGrid-headerGap`            | `0.5rem`                                                                                  |
| `--ui5MiscUtilCompartmentGrid-headerPadding`        | `0`                                                                                       |
| `--ui5MiscUtilCompartmentGrid-headerAlign`          | `start` (RTL-safe; also accepts `center`, `end`, `left`, `right`)                         |
| `--ui5MiscUtilCompartmentGrid-borderRadius`         | `var(--sapElement_BorderCornerRadius)`                                                    |
| `--ui5MiscUtilCompartmentGrid-titleFontSize`        | `var(--sapFontHeader6Size)`                                                               |
| `--ui5MiscUtilCompartmentGrid-subtitleFontSize`     | `var(--sapFontSmallSize)`                                                                 |
| `--ui5MiscUtilCompartmentGridItem-padding`          | `0.25rem`                                                                                 |
| `--ui5MiscUtilCompartmentGridItem-borderRadius`     | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)` |
| `--ui5MiscUtilCompartmentGridItem-minHeight`        | `3rem`                                                                                    |
| `--ui5MiscUtilCompartmentGridItem-titleFontSize`    | `var(--sapFontHeader6Size)`                                                               |
| `--ui5MiscUtilCompartmentGridItem-subtitleFontSize` | `var(--sapFontSmallSize)`                                                                 |
| `--ui5MiscUtilCompartmentGridItem-focusOutline`     | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`  |

Names follow `--ui5MiscUtilCompartmentGrid-*` for shell-level rules and `--ui5MiscUtilCompartmentGridItem-*` for per-compartment rules. Set `--ui5MiscUtilCompartmentGridItem-focusOutline` to `none` from consumer CSS to disable the focus indicator; focus behavior is unchanged.

Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [Recipes: Recipe: mute focus and hover](../recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Binding against OData V4 (EWM)

`CompartmentGrid` maps to `OP_HANDLINGUNIT_0001` differently from the other gridvis controls: the container represents the top-level `HandlingUnit`, and each `CompartmentGridItem` represents one nested-HU row from `_HandlingUnitItem` (rows where `HandlingUnitTypeOfContent` is "2"). Material rows ("1") belong inside the nested HU's own representation and are not rendered as compartments.

`CompartmentGrid` is read-only. All bindings are one-way except `selectedKey`, which is two-way and tracks client-side selection state only; no OData write occurs on any user gesture.

| `CompartmentGrid` / `CompartmentGridItem` property | EWM source                                                                                                                                   |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `CompartmentGrid.title`                            | `HandlingUnit/HandlingUnitExternalID` (top-level HU identifier).                                                                             |
| `CompartmentGrid.columns`, `CompartmentGrid.rows`  | Resolved from `HandlingUnit/PackagingMaterialType` (consumer-side). `OP_HANDLINGUNIT_0001` exposes the type, not explicit row/column counts. |
| `CompartmentGrid.selectedKey`                      | Client-side state (e.g. a `JSONModel` field). Not derived from any EWM field.                                                                |
| `CompartmentGridItem.key`                          | `HandlingUnitItem/HandlingUnitNestedExternalID`. Matches `CompartmentGrid.selectedKey` for selection tracking.                               |
| `CompartmentGridItem.logPos`                       | Consumer-resolved 2-digit position (tens=row, ones=column). Not in `OP_HANDLINGUNIT_0001`; supply via CDS extension or BFF.                  |
| `CompartmentGridItem.columnSpan`, `rowSpan`        | Consumer-resolved from packaging type or a synthetic span field. Same caveat as `logPos`.                                                    |
| `CompartmentGridItem.title`                        | `HandlingUnitItem/HandlingUnitNestedExternalID` or a description fetched via `_NestedHandlingUnit`.                                          |
| `CompartmentGridItem.subtitle`                     | `_NestedHandlingUnit/GrossWeight` + `WeightUnit` via formatter.                                                                              |
| `CompartmentGridItem.state`                        | Same lock-flag priority as `CellGridItem.state` (see [§ CellGrid / Binding against OData V4](cellgrid.md#binding-against-odata-v4-ewm)).     |
