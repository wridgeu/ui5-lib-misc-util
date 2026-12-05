> [Docs](../README.md) › [Controls](README.md) › `spatial/compartmentgrid`

# spatial/compartmentgrid

> Narrative guide & contracts below. Full generated API reference (properties, aggregations, associations, events, enums): [`CompartmentGrid`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/compartmentgrid/CompartmentGrid) · [`CompartmentGridItem`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/compartmentgrid/CompartmentGridItem) · [`StartCorner`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/compartmentgrid/StartCorner). For consumer recipes (four-corner fragment layout with `FlexBox justifyContent="SpaceBetween" + height="100%" + renderType="Bare"`, `header` aggregation override, toggle-off selection feedback, responsive-sizing gotcha with `.sapMFlexItem`) see [Recipes: spatial/compartmentgrid](../recipes/gridvis-compartmentgrid.md).

`CompartmentGrid` visualizes a handling unit as a divided grid of compartments, each compartment representing a sub-HU. The control renders the top-level HU identity in a native header, places compartments by their logical position (`logPos`), and tracks a single selected compartment with two-way binding support. For sibling-control comparison, see [the spatial control chooser](./README.md#choosing-a-2d-grid-control).

In warehouse terms it models a tote, divided bin or put-wall cubby; see [Vocabulary](./README.md#vocabulary).

> For item-level arrangement with drag-and-drop, see [`spatial/cellgrid`](./cellgrid.md) or [`spatial/basiccellgrid`](./basiccellgrid.md). For backend-emitted grid shapes with gap redistribution, see [`spatial/dynamicgrid`](./dynamicgrid.md).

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
  xmlns:compartmentgrid="ui5.misc.util.spatial.compartmentgrid">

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

1. **String properties (default).** Set `title` (typically bound to the HU identifier) and/or `subtitle` to get a rendered header with the default layout. The renderer emits a `__header` div containing a `__title` span when `title` is set and a `__subtitle` span when `subtitle` is set. The header element is suppressed only when both `title` and `subtitle` are empty (and the `header` aggregation is empty).

2. **`headerTextAlign` property (alignment-only tweak).** When the property-based path is active, set `headerTextAlign` (a `sap.ui.core.TextAlign` value: `"Begin"`, `"Center"`, `"End"`, `"Left"`, `"Right"`, `"Initial"`) to control the text alignment. The value is applied inline as a `--ui5MiscUtilCompartmentGrid-headerAlign` CSS custom property. The default is `"Begin"` (RTL-safe start alignment). This property has no effect when the `header` aggregation is filled.

3. **`header` aggregation (full content override).** When one or more controls are added to the `header` aggregation, the renderer skips the property-based path entirely and renders those controls inside the `__header` div. Use this for richer header content: a status badge alongside the title, an icon, a custom layout, and so on. The consumer's controls manage their own alignment.

```xml
<compartmentgrid:CompartmentGrid columns="2" rows="2" items="{compartmentgrid>/items}">
    <compartmentgrid:header>
        <Title text="HU-TOP-001" level="H4" />
        <ObjectStatus state="Success" text="Ready" />
    </compartmentgrid:header>
    <compartmentgrid:CompartmentGridItem key="{compartmentgrid>key}" logPos="{compartmentgrid>logPos}" title="{compartmentgrid>title}" />
</compartmentgrid:CompartmentGrid>
```

This three-layer pattern matches the precedent used by `CompartmentGridItem` (string `title`/`subtitle` + `content` aggregation override) and by `CellGrid` / `BasicCellGrid`.

## `StartCorner` ordering

`startCorner` (`ui5.misc.util.spatial.compartmentgrid.StartCorner`: `"TopLeft"`, `"TopRight"`, `"BottomLeft"`, `"BottomRight"`) controls only the visual ordering of compartments in the rendered grid. Logical `(row, col)` coordinates decoded from `logPos` stay stable regardless of which corner is active; only the CSS `grid-column` / `grid-row` placement values are remapped. This means bindings and event payloads always operate in logical space. See the generated [`StartCorner` API reference](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/compartmentgrid/StartCorner) for all enum values.

## Selection and events

`selectedKey` is the single source of truth for the selection state.

- Two-way bindable. Setting it programmatically (for example when EWM publishes a pick-target HU identifier) updates the matching compartment in place (suppressing rerendering) with the `ui5MiscUtilCompartmentGridItem--selected` class and `aria-current="true"`.
- Selection styling uses an inset `box-shadow` (and a thicker double border under `forced-colors: active`) rather than `outline`, so selection stays visually distinct from the `:focus-visible` focus outline.
- Clicking, tapping, or activating a compartment via keyboard fires `itemPress` with payload `{ item: CompartmentGridItem, key: string, previousSelectedKey: string, nextSelectedKey: string, selected: boolean, selectionChanged: boolean }`.
- The default action of `itemPress` assigns `nextSelectedKey` to `selectedKey` (when `selectionEnabled` is `true`, the default). Consumers can call `event.preventDefault()` inside the handler to veto the assignment, which keeps `selectedKey` at its previous value.
- Set `selectionEnabled="false"` for display-only or press-only grids: activating a compartment still fires `itemPress` (with `selected: false`, `nextSelectedKey: ""`, and `selectionChanged: false`), but `selectedKey` is not mutated and items render with default cursor instead of pointer cursor. Programmatic `setSelectedKey()` still works.
- Pressing the already-selected compartment toggles the selection off: `selectedKey` returns to the empty string. The event fires with `selected: false`, `nextSelectedKey: ""`, `selectionChanged: true`, and `key === previousSelectedKey`; the cleared state is what `selectedKey` holds after the default action runs.
- Setting `selectedKey` to a value that no current compartment matches is silent: the stored value is kept and no compartment receives the selected class or `aria-current`. This supports late-binding scenarios where the target key is known before the compartment data arrives.
- Empty placeholder cells are not focusable and do not fire `itemPress`.

## Keyboard and ARIA

Key behaviour:

| Key                                 | Action                                                                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| <kbd>Tab</kbd>                      | Moves focus into the grid onto the active roving tab stop (last focused compartment, or the first in visual reading order initially). |
| <kbd>ArrowRight</kbd>               | Moves focus to the spatially adjacent compartment to the right.                                                                       |
| <kbd>ArrowLeft</kbd>                | Moves focus to the spatially adjacent compartment to the left.                                                                        |
| <kbd>ArrowDown</kbd>                | Moves focus to the spatially adjacent compartment below.                                                                              |
| <kbd>ArrowUp</kbd>                  | Moves focus to the spatially adjacent compartment above.                                                                              |
| <kbd>Home</kbd>                     | Moves focus to the first compartment in visual reading order.                                                                         |
| <kbd>End</kbd>                      | Moves focus to the last compartment in visual reading order.                                                                          |
| <kbd>Enter</kbd> / <kbd>Space</kbd> | Activates the focused compartment: fires `itemPress` and, if not default-prevented, updates `selectedKey`.                            |

Arrow navigation is span-aware: from a spanning compartment, <kbd>ArrowRight</kbd> targets the compartment whose leftmost visual column exceeds the current compartment's rightmost visual column and whose row range overlaps. When no neighbour exists in a direction, focus does not move.

ARIA roles:

| Element           | Role       | Attributes                                                                                                                                                                                                                                                            |
| ----------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outer wrapper     | none       | Pure layout box for header + shell. No role, no ARIA attributes.                                                                                                                                                                                                      |
| Shell             | `region`   | Only when a label source is present (internal header via `title`, `subtitle`, or the `header` aggregation, the `ariaLabelledBy` association, or a referencing `<Label labelFor>`). `aria-labelledby` points at the internal header id and appends external label ids. |
| Grid container    | `list`     | Matches the `sap.f.GridContainer` precedent; the APG grid pattern does not model spanning compartments in a free-form CSS Grid layout.                                                                                                                                |
| Compartment cell  | `listitem` | `aria-posinset` and `aria-setsize`; `aria-current="true"` on the currently selected compartment.                                                                                                                                                                      |
| Empty placeholder | none       | `aria-hidden="true"`; skipped by screen readers and not counted toward `posinset` / `setsize`.                                                                                                                                                                        |

Aggregation-content contract for the `header` slot: at least one child must contribute to the accessible name (visible text, `tooltip`, `alt`) so the region's `aria-labelledby` resolves to a non-empty string. A header filled with decorative-only icons produces an unnamed region landmark, which screen readers typically drop from the landmarks list.

Screen-reader announcement of `state`: the compartment's state string is emitted as a visually-hidden span appended to the cell body (`.ui5MiscUtilCompartmentGridItem__a11yText`). This works because screen readers read `listitem` content; `aria-label` on `listitem` is not reliably announced across NVDA / JAWS.

Implementation note: `CompartmentGrid` owns its roving tabindex, as every `spatial` control does: exactly one item carries `tabindex="0"` (the last focused one, else the first), the stop follows focus, the root carries `tabindex="-1"`, and `focus()` lands on the stop. Arrow-key, Home, End, Enter, and Space handlers are implemented directly on the control, consistent with `CellGrid` and `BasicCellGrid`.

<a id="compartmentgrid-state-styling"></a>

## State styling

`CompartmentGridItem.state` writes `ui5MiscUtilCompartmentGridItem--{state}` on the compartment cell (trimmed). Defaults ship for the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively; any other trimmed token matching `[A-Za-z0-9_-]+` is consumer-defined and emitted verbatim for consumer CSS (invalid tokens log a warning and omit the modifier class). See the [State styling contract](./contracts.md#state-styling-contract) for the full contract and override recipe.

## Theming overrides

The shell and compartments use SAP theme tokens by default and expose CSS custom
properties so consumers can tune spacing or radius without overriding individual
rules. Declare overrides via `manifest.json > sap.ui5.resources.css` as
described in the [CellGrid theming overrides](cellgrid.md#theming-overrides) section.

| Custom property                                     | Default                                                                                                                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ui5MiscUtilCompartmentGrid-padding`              | `0.25rem`                                                                                                                                                                                                     |
| `--ui5MiscUtilCompartmentGrid-borderWidth`          | `1px`                                                                                                                                                                                                         |
| `--ui5MiscUtilCompartmentGrid-gap`                  | `0.5rem`                                                                                                                                                                                                      |
| `--ui5MiscUtilCompartmentGrid-headerGap`            | `0.5rem`                                                                                                                                                                                                      |
| `--ui5MiscUtilCompartmentGrid-headerPadding`        | `0`                                                                                                                                                                                                           |
| `--ui5MiscUtilCompartmentGrid-headerAlign`          | Written inline from `headerTextAlign` (default `start`), so an ancestor override has no effect; set the property instead. Applies to the `title` / `subtitle` header only, never to the `header` aggregation. |
| `--ui5MiscUtilCompartmentGrid-borderRadius`         | `var(--sapElement_BorderCornerRadius)`                                                                                                                                                                        |
| `--ui5MiscUtilCompartmentGrid-titleFontSize`        | `var(--sapFontHeader6Size)`                                                                                                                                                                                   |
| `--ui5MiscUtilCompartmentGrid-subtitleFontSize`     | `var(--sapFontSmallSize)`                                                                                                                                                                                     |
| `--ui5MiscUtilCompartmentGridItem-padding`          | `0.25rem`                                                                                                                                                                                                     |
| `--ui5MiscUtilCompartmentGridItem-borderRadius`     | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)`                                                                                                                     |
| `--ui5MiscUtilCompartmentGridItem-minHeight`        | `3rem`                                                                                                                                                                                                        |
| `--ui5MiscUtilCompartmentGridItem-titleFontSize`    | `var(--sapFontHeader6Size)`                                                                                                                                                                                   |
| `--ui5MiscUtilCompartmentGridItem-subtitleFontSize` | `var(--sapFontSmallSize)`                                                                                                                                                                                     |
| `--ui5MiscUtilCompartmentGridItem-focusOutline`     | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`                                                                                                                      |

Names follow `--ui5MiscUtilCompartmentGrid-*` for shell-level rules and `--ui5MiscUtilCompartmentGridItem-*` for per-compartment rules. Set `--ui5MiscUtilCompartmentGridItem-focusOutline` to `none` from consumer CSS to disable the focus indicator; focus behavior is unchanged.

Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [Recipes: Recipe: mute focus and hover](../recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Binding against OData V4 (EWM)

`CompartmentGrid` maps to `OP_HANDLINGUNIT_0001` differently from the other `spatial` grid controls: the container represents the top-level `HandlingUnit`, and each `CompartmentGridItem` represents one nested-HU row from `_HandlingUnitItem` (rows where `HandlingUnitTypeOfContent` is "2"). Material rows ("1") belong inside the nested HU's own representation and are not rendered as compartments.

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
