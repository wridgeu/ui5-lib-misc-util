---
status: implemented
date: 2026-04-17
issues: [12, 47]
note: Tote / ToteSegment shipped. The `huident` property was later replaced by the generic title / subtitle / header-aggregation API under issue #48 (gridvis outer shell). This spec is a historical record of the original Tote design.
---

# gridvis: reshape BinVis into Tote (handling-unit container visualization)

**Scope:** `ui5.misc.util.gridvis.binvis.*` (removed), `ui5.misc.util.gridvis.tote.*` (new)
**Related issues:** closes #12; supersedes and closes #47; demo-title side task from #12 is absorbed

> **Status note (2026-04-25):** Issue #48 (gridvis outer shell) replaced this spec's domain-specific `huident` property on `Tote` with the generic `title` / `subtitle` properties and a `header` aggregation shared across `AdvancedTablar`, `Tablar`, and `Tote`. Where this document refers to `huident` as a Tote property, treat the property as removed and consult `packages/lib/README.md § gridvis/tote` for the current API. The `huident` term still appears legitimately as a JSON model field name in demo recipes, since EWM Huident is the source value the demo binds to `title`.

## Summary

Replace `BinVis` with a new control `Tote` that is purpose-shaped for handling-unit visualization: one top-level handling unit with N sub-HU compartments, each compartment showing material occupancy, with segment-level click and programmatic highlight semantics for picking and putaway flows.

Four things change together:

1. `BinVis` is renamed and redesigned as `Tote` (+ `ToteSegment`). The generic "NxM fill-order grid" framing is dropped.
2. Sub-HU placement moves from ordered aggregation + `fillOrder` to explicit logical position (`logPos`) plus optional `columnSpan` / `rowSpan`.
3. The control gains a native outer shell representing the top HU identity (`huident`, `title`, `subtitle`), a single `selectedKey` selection concept driven by clicks and by consumer code, and a clear CSS contract.
4. The `gridvis` documentation is overhauled: a domain backgrounder explaining handling units, logical positions, and picking / putaway / packing flows; a unified "Choosing a gridvis control" guide covering `AdvancedTablar`, `Tablar`, `Tote`, and `DynamicGrid`; and a full `Tote` section structured like `DynamicGrid`'s (`When to use it`, `Domain context`, `Data flow`, `Quick-start`, API tables, selection, keyboard / ARIA, state styling).

There is no deprecation shim. The rename is a hard break because the library has no external consumers.

## Motivation

The original `BinVis` was generalized from a fixed 2x2 flexbox layout into a configurable NxM grid with `columns`, `rows`, `startCorner`, and `fillOrder`. The generalization kept the original flex-derived visual intuition (fewer segments implies merged neighbours) only by accident, works only in a 2x2, and leaves three gaps that matter for real warehouse scenarios:

1. **No way to express spanned segments.** A physical container with four compartments where an occupancy pattern merges two neighbours into one wider sub-HU cannot be represented in the current API.
2. **No representation of the top handling unit.** The control is a grid of cells. Consumers have to show the parent HU identity through external `sap.m.Title` controls sitting next to the `BinVis`, and the binding between that identity and the grid is implicit.
3. **Event semantics are press-through only.** A segment click fires `segmentPress`. There is no built-in notion of "the segment that is currently selected", no way for the consumer to set that state from EWM-driven pick signals, and no ARIA selection feedback.

The reshape resolves all three at once while aligning the control to what the domain actually is: a container visualization, not a general grid.

## Prior art

Two sources are relevant:

- **Reference implementation (initial sketch).** A `BinVis` + `Segment` pair with a fixed 2x2 flex-wrap layout, a `BinOrientation` enum (binary RIGHT / LEFT), and a `logPos` property on segments whose 2-digit convention (11 / 12 / 21 / 22) encodes row and column. Selection is split across two axes: a `pressed: boolean` toggled by clicks and a `state` enum (ACTIVE / INACTIVE / DEFAULT / REFRESH) that is both data-driven and used as a layout-mode selector. Spanning is an implicit consequence of flex-wrap in a 2x2, not an explicit feature.
- **Current library.** `BinVis` renders an NxM CSS Grid. `BinVisSegment` carries generic `key`, `title`, `subtitle`, `state`, `content` aggregation. Placement is index-driven via `fillOrder` (Spiral or Row) and `startCorner`. Keyboard navigation is handled through `sap/ui/core/delegate/ItemNavigation` in table mode.

The reshape takes the domain model and selection clarity from the reference, keeps the CSS Grid rendering and keyboard foundations from the current library, and replaces index-driven placement with explicit logical positions.

## Scope decisions

Settled during brainstorming and frozen here:

- **One control, not two.** `Tote` covers the full range from 1 to 99 compartments (EWM `LogPos` is a 2-character field, tens digit = row, ones digit = column, both 1..9). A single API and a single mental model.
- **`columns` and `rows` hard-capped at 9.** Setters emit a console warning and clamp to 9 when a larger value is supplied. Enforces the LogPos encoding envelope; consumers cannot drift beyond what the domain supports.
- **Logical position is explicit per segment.** `logPos` is required. There is no `fillOrder` fallback. Each sub-HU declares where it sits.
- **Asymmetric layouts via per-segment spans.** Default span is 1x1. A larger sub-HU declares its `columnSpan` and `rowSpan`. The library does not infer spans from segment count.
- **The library is `hutyp`-agnostic.** Consumers map HU type to `columns`, `rows`, and per-segment spans. The library receives the resolved layout.
- **Outer shell is native.** Top HU identity properties (`huident`, `title`, `subtitle`) render inside the control. Consumers do not wrap the control in an external header.
- **No `state` at the Tote level.** State stays a segment concern, matching `BinVisSegment` today.
- **StartCorner retained with all four values.** Binary RIGHT / LEFT from the reference is a subset of the current enum. The extra corners cost nothing and leave room for display orientations that have not yet been asked for.
- **No rotation.** `AdvancedTablar`-style 0 / 90 / 180 / 270 rotation is not added. Binary left / right display flips are covered by `startCorner`.
- **Single-select.** `selectedKey` is a single string. Multi-select is deferred until a real scenario surfaces.

## Public API

### Control: `Tote`

Fully qualified name: `ui5.misc.util.gridvis.tote.Tote`.

Properties:

| Name          | Type                                     | Default     | Purpose                                                                                        |
| ------------- | ---------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------- |
| `huident`     | `string`                                 | `""`        | Identifier of the top handling unit. Rendered in the header when set.                          |
| `title`       | `string`                                 | `""`        | Optional display override. When set, takes precedence over `huident` in the header title slot. |
| `subtitle`    | `string`                                 | `""`        | Optional subtitle rendered below the title.                                                    |
| `columns`     | `int`                                    | `2`         | Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.             |
| `rows`        | `int`                                    | `2`         | Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.                |
| `startCorner` | `ui5.misc.util.gridvis.tote.StartCorner` | `"TopLeft"` | Which visual corner of the rendered grid maps to LogPos 11.                                    |
| `selectedKey` | `string`                                 | `""`        | Key of the currently selected segment. Two-way bindable.                                       |

Aggregations:

| Name       | Type          | Cardinality | Purpose                                   |
| ---------- | ------------- | ----------- | ----------------------------------------- |
| `segments` | `ToteSegment` | 0..n        | Sub-HU compartments. Default aggregation. |

Associations:

| Name             | Type                             | Purpose                     |
| ---------------- | -------------------------------- | --------------------------- |
| `ariaLabelledBy` | `sap.ui.core.Control` (multiple) | ARIA labelling passthrough. |

Events:

| Name           | `enablePreventDefault` | Payload                                                                                         | Fired on                                                 |
| -------------- | ---------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `segmentPress` | `true`                 | `{ segment: ToteSegment, key: string, previousSelectedKey: string, selectionChanged: boolean }` | Click / tap / Enter / Space on a focusable segment cell. |

Default behaviour for `segmentPress`: if the event is not default-prevented, the control assigns the pressed segment's key to `selectedKey`. Pressing the already-selected segment is a no-op on `selectedKey` and fires with `selectionChanged: false`.

### Element: `ToteSegment`

Fully qualified name: `ui5.misc.util.gridvis.tote.ToteSegment`. Extends `sap.ui.core.Element`.

Properties:

| Name         | Type     | Default | Purpose                                                                                        |
| ------------ | -------- | ------- | ---------------------------------------------------------------------------------------------- |
| `key`        | `string` | `""`    | Unique identifier, typically the sub-HU's `huident`.                                           |
| `logPos`     | `int`    | `0`     | Two-digit decimal in the range 11..99: tens digit is the row, ones digit is the column.        |
| `columnSpan` | `int`    | `1`     | Number of columns the segment covers.                                                          |
| `rowSpan`    | `int`    | `1`     | Number of rows the segment covers.                                                             |
| `title`      | `string` | `""`    | Optional display title, rendered inside the segment when `content` is empty.                   |
| `subtitle`   | `string` | `""`    | Optional display subtitle.                                                                     |
| `state`      | `string` | `""`    | CSS class suffix for segment-level visual state. Same contract as `BinVisSegment.state` today. |

Aggregations:

| Name      | Type                  | Cardinality | Purpose                                                                                           |
| --------- | --------------------- | ----------- | ------------------------------------------------------------------------------------------------- |
| `content` | `sap.ui.core.Control` | 0..n        | Custom per-segment content. When non-empty, the renderer skips the default title/subtitle output. |

### Enum: `StartCorner`

Fully qualified name: `ui5.misc.util.gridvis.tote.StartCorner`. Registered as a UI5 string-enum type.

Values: `"TopLeft"`, `"TopRight"`, `"BottomLeft"`, `"BottomRight"`.

Follows the repo's string-enum convention: a type alias in `StartCorner.ts`, a runtime object in `library.ts` assigned to `thisLib.StartCorner`, and a `DataType.registerEnum("ui5.misc.util.gridvis.tote.StartCorner", StartCorner)` call listed in `Lib.init({ types: [...] })`.

### Removed

- `ui5.misc.util.gridvis.binvis.BinVis`.
- `ui5.misc.util.gridvis.binvis.BinVisSegment`.
- `ui5.misc.util.gridvis.binvis.FillOrder` (enum and all consumers).
- The `fillOrder` property on the control.
- The old `ui5.misc.util.gridvis.binvis.StartCorner`. The enum is preserved conceptually under the new namespace.

## Rendering

### Outer shell

Always rendered. Structure:

```
<div id="{sId}" class="ui5MiscUtilTote" role="region" aria-label="{title || huident || empty}">
    <div class="ui5MiscUtilTote__header">                                // renders iff title, huident, or subtitle is non-empty
        <span class="ui5MiscUtilTote__title">{title || huident}</span>    // renders iff title or huident is non-empty
        <span class="ui5MiscUtilTote__subtitle">{subtitle}</span>         // renders iff subtitle is non-empty
    </div>
    <div class="ui5MiscUtilTote__grid" role="grid"
         aria-colcount="{columns}" aria-rowcount="{rows}"
         style="display: grid;
                grid-template-columns: repeat({columns}, 1fr);
                grid-template-rows: repeat({rows}, 1fr);">
        ... segments and empty placeholders ...
    </div>
</div>
```

Header rendering rules:

- Header block renders iff at least one of `huident`, `title`, `subtitle` is non-empty.
- When the header is absent, the grid occupies the full interior of the shell.
- No automatic placeholder text. Auto-generated control sIds are not user-facing and are not displayed.

`aria-label` on the outer shell resolves in order `title` then `huident`; both empty means no `aria-label` and the consumer can still supply one via `ariaLabelledBy`.

### Segment placement

For each segment in the `segments` aggregation:

1. Parse `logPos`: `row = Math.floor(logPos / 10)`, `col = logPos % 10`.
2. Apply `startCorner` to map logical (row, col) to visual (visualRow, visualCol). `TopLeft` is the identity; the other three mirror one or both axes.
3. Validate:
    - `logPos` out of 11..99 range with row and col each in 1..9: console warning, skip placement.
    - `(col + columnSpan - 1) > columns` or `(row + rowSpan - 1) > rows`: console warning, clamp via `effectiveColumnSpan = Math.min(columnSpan, columns - col + 1)` and `effectiveRowSpan = Math.min(rowSpan, rows - row + 1)`. Render at the clamped size.
    - Overlap detection uses a `checkCollision` helper in `tote/ToteGridHelper.ts` that mirrors `advancedtablar/AdvancedTablarGridHelper.ts#checkCollision` (rectangle-vs-rectangle overlap using the `noOverlap = aEnd <= bStart || bEnd <= aStart` short-circuit). When overlap is detected, console warning, later segment wins (renders on top per DOM order). Helper is duplicated rather than imported across modules to preserve each `gridvis/*` submodule's independent extractability per `CLAUDE.md`.
4. Emit `<div class="ui5MiscUtilToteSegment ...">` with `grid-column: {visualCol} / span {columnSpan}` and `grid-row: {visualRow} / span {rowSpan}`.

After placing all segments, any grid cell not covered by a segment renders an empty placeholder:

```
<div class="ui5MiscUtilToteSegment ui5MiscUtilToteSegment--empty"
     role="gridcell" aria-disabled="true"
     style="grid-column: {col}; grid-row: {row};"></div>
```

Empty placeholders exist so the grid silhouette is always complete, and so consumer CSS can target uncovered cells consistently.

### Rendering invalidation

Follows UI5 defaults for managed properties and aggregations:

- Setters for `huident`, `title`, `subtitle`, `columns`, `rows`, `startCorner`, and `selectedKey` all invalidate the control.
- Changes to the `segments` aggregation (add / remove / reorder) invalidate the control.
- Property changes on an individual `ToteSegment` (logPos, columnSpan, rowSpan, title, subtitle, state, or `content` aggregation mutation) invalidate the segment, which propagates to the parent `Tote`.

Renderer uses `apiVersion: 4`, matching the rest of `gridvis`. Full rerenders are acceptable for the size of grid supported here (at most 81 cells). Enhanced Change Detection (ECD) for the segments aggregation is not configured in this iteration; the grid is small enough that the gain does not justify the complexity.

### Segment cell

```
<div class="ui5MiscUtilToteSegment ui5MiscUtilToteSegment--{state} ui5MiscUtilToteSegment--selected?"
     data-tote-key="{key}"
     role="gridcell"
     aria-colindex="{visualCol}" aria-rowindex="{visualRow}"
     aria-colspan="{columnSpan if > 1}" aria-rowspan="{rowSpan if > 1}"
     aria-selected="{true if key === selectedKey}"
     tabindex="{0 if focused, -1 otherwise}"
     style="grid-column: {visualCol} / span {columnSpan}; grid-row: {visualRow} / span {rowSpan};">
    {content aggregation, or default title/subtitle block when content is empty}
</div>
```

Default inner block when `content` is empty:

```
<span class="ui5MiscUtilToteSegment__title">{title}</span>       // only when title non-empty
<span class="ui5MiscUtilToteSegment__subtitle">{subtitle}</span>  // only when subtitle non-empty
```

## Selection and events

Single-selection model driven by `selectedKey`.

- `selectedKey` is two-way bindable. Consumers can set it programmatically (for example when EWM publishes a pick-target HU) and the control rerenders the selected segment with the `ui5MiscUtilToteSegment--selected` class and `aria-selected="true"`.
- Click, tap, Enter, and Space on a focused segment fire `segmentPress` with the payload described above.
- Default action of `segmentPress` is to set `selectedKey` to the pressed segment's key. Consumers can call `event.preventDefault()` inside the handler to veto the assignment, which keeps `selectedKey` on the previous value.
- Pressing the already-selected segment is a no-op on `selectedKey`. The event still fires with `previousSelectedKey === key` and `selectionChanged: false`.
- Setting `selectedKey` to a value that no segment matches is silent: the stored value is kept, no segment receives the selected class or `aria-selected`. This supports late-binding scenarios where the target key is set before the segment data arrives.
- Empty placeholder cells are not focusable and do not fire `segmentPress`.

## Keyboard and ARIA

Keyboard handling mirrors the pattern `AdvancedTablar` uses today:

- A `ToteFocusDelegate` class (top-level in `Tote.ts`, not exported) extends `sap/ui/core/delegate/ItemNavigation` and no-ops the `onsap*` handlers (`onsapnext`, `onsapprevious`, `onsapnextmodifiers`, `onsappreviousmodifiers`, `onsaphome`, `onsapend`, `onsaphomemodifiers`, `onsapendmodifiers`, `onsappageup`, `onsappagedown`). Inheriting `ItemNavigation` is worth the no-ops because its `onfocusin` logic handles the roving-tabindex mechanics correctly.
- `Tote` owns the spatial navigation handlers directly (`onsapnext`, `onsapprevious`, `onsapup`, `onsapdown`, `onsaphome`, `onsapend`, `onsapenter`, `onsapspace`), consistent with `AdvancedTablarFocusDelegate` + `AdvancedTablar`.

Behaviour:

- **Tab in** focuses the first segment in **visual reading order**: left-to-right, top-to-bottom in the rendered grid after `startCorner` has been applied. For `startCorner="TopRight"` this is the segment with the visually-leftmost, top-most placement, which corresponds to LogPos 1,2 in logical coordinates.
- **Arrow keys** perform spatial navigation across spans, using the same algorithmic shape as `AdvancedTablar`'s arrow handlers. From a segment, ArrowRight selects the segment whose leftmost visual column is greater than the current segment's rightmost visual column and whose visual row range overlaps the current segment's. Ties are broken by smaller top-row-index first, then by smaller logPos. ArrowLeft, ArrowUp, and ArrowDown are defined analogously. When no spatial neighbour exists, focus does not move. Exact algorithm reuses or mirrors `advancedtablar/AdvancedTablar.ts`'s arrow-key routine, adapted for logPos-anchored placement.
- **Home** focuses the first segment in visual reading order.
- **End** focuses the last segment in visual reading order.
- **Enter / Space** activates the focused segment: fires `segmentPress` and, if not default-prevented, updates `selectedKey`.
- **Programmatic focus** via an internal `_focusItem(index)` method on `Tote`, paralleling `AdvancedTablar._focusItem`.

ARIA summary:

- Outer shell: `role="region"`, `aria-label` from `title` or `huident`.
- Grid: `role="grid"`, `aria-colcount`, `aria-rowcount`.
- Segment: `role="gridcell"`, `aria-colindex`, `aria-rowindex`, plus `aria-colspan` / `aria-rowspan` when the span exceeds 1, plus `aria-selected` when the segment is the current `selectedKey`.
- Empty placeholder: `role="gridcell"`, `aria-disabled="true"`.

## CSS and theming contract

Class structure:

- `.ui5MiscUtilTote` on the outer shell.
- `.ui5MiscUtilTote__header` on the header band.
- `.ui5MiscUtilTote__title` and `.ui5MiscUtilTote__subtitle` on the header text spans.
- `.ui5MiscUtilTote__grid` on the CSS Grid container.
- `.ui5MiscUtilToteSegment` on each segment cell.
- `.ui5MiscUtilToteSegment__title` and `.ui5MiscUtilToteSegment__subtitle` on default-rendered inner text spans.
- `.ui5MiscUtilToteSegment--{state}` for segment state suffixing.
- `.ui5MiscUtilToteSegment--selected` for the currently selected segment.
- `.ui5MiscUtilToteSegment--empty` for uncovered placeholder cells.

Built-in theme defaults are shipped only for the four `sap.ui.core.ValueState` values (`Error`, `Warning`, `Success`, `Information`), using `var(--sapError*)` tokens. Any other state string is a consumer-defined state with no library CSS and expects consumer-authored styling. This matches the contract already established by `BinVisSegment.state` and `AdvancedTablarItem.state` (rendered as `.ui5MiscUtilBinVisSegment--{state}` and `.ui5MiscUtilAdvancedTablarCell--{state}` respectively).

CSS custom properties exposed for theme overrides:

- `--ui5MiscUtilTote-gap`: gap between grid cells.
- `--ui5MiscUtilTote-headerPadding`: inner padding of the header band.
- `--ui5MiscUtilToteSegment-padding`: inner padding of segment cells.

## Consumer binding patterns

The library accepts resolved-layout inputs. The `hutyp` to layout resolution happens on the consumer side. Three representative data shapes:

### Shape 1: raw OData response, resolution in an XML formatter

```xml
<tote:Tote
    huident="{hu>/Huident}"
    columns="{path: 'hu>/Hutyp', formatter: '.hutypToColumns'}"
    rows="{path: 'hu>/Hutyp', formatter: '.hutypToRows'}"
    segments="{hu>/ToHandlingUnitItem/results}">
  <tote:ToteSegment
      key="{hu>Huident}"
      logPos="{hu>LogPos}"
      columnSpan="{path: 'hu>', formatter: '.spanCol'}"
      rowSpan="{path: 'hu>', formatter: '.spanRow'}"
      title="{hu>Matnr}"
      subtitle="{hu>Batch}" />
</tote:Tote>
```

Viable when the backend only sends `Hutyp` and `LogPos`. Consumer owns the hutyp to layout mapping.

### Shape 2: pre-resolved layout from a BFF or controller preprocessor

```xml
<tote:Tote
    huident="{tote>/huident}"
    columns="{tote>/columns}"
    rows="{tote>/rows}"
    segments="{tote>/segments}">
  <tote:ToteSegment
      key="{tote>huident}"
      logPos="{tote>logPos}"
      columnSpan="{tote>columnSpan}"
      rowSpan="{tote>rowSpan}"
      title="{tote>matnr}"
      subtitle="{tote>batch}" />
</tote:Tote>
```

The cleanest DX. Every property binds directly. This is the shape the demo app exercises.

### Shape 3: custom segment content via fragment

```xml
<tote:Tote ... segments="{tote>/segments}">
  <tote:ToteSegment key="{tote>huident}" logPos="{tote>logPos}"
                    columnSpan="{tote>columnSpan}" rowSpan="{tote>rowSpan}">
    <core:Fragment fragmentName="demo.util.app.fragment.ToteSegmentMaterialContent" type="XML" />
  </tote:ToteSegment>
</tote:Tote>
```

The fragment owns the EWM-flavoured rendering (matnr, batch, SLED, stock quantity). Consumers copy the fragment and style it to match their application's typography.

## Demo app

The existing `GridvisBinVis.view.xml` is renamed to `GridvisTote.view.xml`. Router entries, i18n keys, and master-list navigation update in lockstep.

Two sections on the page:

1. **Generic variant.** Bound to a playground JSON model with segments carrying only `key`, `logPos`, spans, `title`, `subtitle`, `state`. Configuration controls (step inputs for `columns` and `rows`, selects for `startCorner`, a generate button) are carried forward from the current demo with wording updated.
2. **EWM-flavoured variant.** Second `Tote` below the first, bound to a second JSON model shaped after an EWM OData response. Uses `fragment/ToteSegmentMaterialContent.fragment.xml` inside the segment `content` aggregation to render matnr, batch, SLED, and stock quantity in a layout styled to resemble a real picking screen. Accompanied by a `selectedKey` binding that is updated by a small "simulate EWM pick target" button above the section, demonstrating programmatic highlight.

The keyboard-shortcuts fragment and event-log fragment at the bottom of the view are retained; event log entries use `segmentPress` and include the `previousSelectedKey` and `selectionChanged` fields.

## Documentation

The README change is substantial and matters for consumer adoption. `gridvis` now ships four sibling controls (`AdvancedTablar`, `Tablar`, `Tote`, `DynamicGrid`) that answer related-but-distinct questions, and the documentation must make the picking-order obvious to a first-time reader. The rename is not a search-and-replace.

### `### gridvis/tote` section (rewrite)

Replaces the current `### gridvis/binvis` section in `packages/lib/README.md`. Structured to mirror the depth and ordering of `### gridvis/dynamicgrid`:

- **When to use it.** Concrete scenarios: pick-to-tote and put-to-tote screens where the worker sees the tote, its compartments, the material occupying each compartment, and a highlight indicating the current pick or put target. Also, static occupancy visualizations for compartmentalized containers (dividers, tote trays) on supervisor dashboards.
- **Domain context.** Compact backgrounder on handling units, logical positions, and how compartment layouts flow from the physical HU type. Written for a consumer who has never touched SAP EWM. Covers:
    - Handling Unit (HU): a logical container for goods that can nest (a pallet HU contains carton HUs contains item HUs). An HU carries an identifier (`huident`) and a type (`hutyp`).
    - Tote: a compartmentalized HU, often a plastic bin with plastic dividers. Common configurations are 1 / 2 / 3 / 4 compartments; larger subdivisions are valid when the physical bin supports them.
    - Logical position (`LogPos` in EWM): a 2-digit row / column coordinate identifying where a sub-HU sits inside its parent HU. The first digit is the row, the second is the column, both in 1..9.
    - Storage bin vs. Tote: EWM distinguishes "storage bin" (the physical shelf location) from the container that visits that shelf. `Tote` visualizes the container, not the shelf. The old `BinVis` name blurred this because "bin" in the control name referred to the container; the rename removes the collision.
    - Picking, putaway, packing: the three warehouse flows where these visualizations most commonly appear. Picking reads from storage to consolidate outbound orders. Putaway places received HUs into storage. Packing consolidates picked items into shipping containers. All three can involve segmented totes.
    - EWM term to control property mapping, one paragraph: `Huident` maps to `huident` on `Tote`; `LogPos` maps to `logPos` on `ToteSegment`; `HUTYP` is consumer-resolved into `columns`, `rows`, and per-segment spans before binding.
- **Data flow.** The three binding shapes from this spec (raw OData + formatter, pre-resolved layout, custom content fragment), reproduced verbatim so the README is self-contained.
- **Quick-start.** Minimal XML example covering the default-variant path (simple JSON model, 2x2, title / subtitle / state segments).
- **Control API: `Tote`.** Property, aggregation, association, event tables (matching the tables in this spec).
- **Segment API: `ToteSegment`.** Property and aggregation tables.
- **Enum: `StartCorner`.** Values and semantics.
- **Selection and events.** `selectedKey` two-way contract, press event payload, preventDefault behaviour, late-binding silence rule.
- **Keyboard and ARIA.** Key list, ARIA roles, note on the `ItemNavigation` subclass pattern for future readers who look at the implementation.
- **State styling.** Four `ValueState` defaults plus consumer-defined states, same contract as AdvancedTablar and Tablar. Cross-link to AdvancedTablar state-styling section for pre-1.127 override patterns.

### `## Choosing a gridvis control` section (rewrite)

Replaces the existing `## Choosing between AdvancedTablar and Tablar` section. Broader scope covering all four gridvis controls. Contents:

- **Conceptual orientation.** Each control answers a different question.
    - `AdvancedTablar` / `Tablar` answer "what is arranged inside this container?" at the item level. Items are individually addressable and (in `AdvancedTablar`) draggable. Items can be materials, sub-HUs, or any consumer-modelled entity. Item spans and positions are set by the consumer; the user can rearrange via drag-and-drop.
    - `Tote` answers "how is this container segmented and what occupies each compartment?" The compartment structure is inherent to the physical HU and is not rearranged by the user. Segments are addressed by logical position. Interaction is click-to-highlight and programmatic highlight, not drag.
    - `DynamicGrid` answers "the backend emits the grid shape, render it with gap redistribution." Spatially equivalent to an AdvancedTablar at render time, but the interaction model is presence flags plus per-row / per-column redistribution, not item placement plus drag.
- **Decision table.** Columns for each control; rows for purpose, primary interaction, data-model anchor, typical use case, drag-and-drop, rotation, spans, identity at the container level.
- **Cross-links.** Each section's opening paragraph points back to this chooser and sideways to its siblings ("if your scenario is A, see X; if it is B, see Y").

### Cross-references between control sections

- `gridvis/advancedtablar` and `gridvis/tablar` both gain a one-line pointer at the top: "For compartmentalized-container visualization with no item rearrangement, see `gridvis/tote`."
- `gridvis/tote` gains two one-line pointers: one to `gridvis/advancedtablar` / `gridvis/tablar` for item-level arrangement scenarios, one to `gridvis/dynamicgrid` for backend-emitted grid shapes.
- `gridvis/dynamicgrid` gains a one-line pointer: "For containers with inherent segmentation (totes, dividers), see `gridvis/tote`."

### Tone

Plain technical prose. No em-dashes (project convention). No "In this document we...". No AI-boilerplate. Match the existing `gridvis/dynamicgrid` section's voice: declarative sentences, concrete scenarios, compact tables.

## File-level changes

Source tree:

- Create `packages/lib/src/gridvis/tote/Tote.ts`, `ToteSegment.ts`, `ToteRenderer.ts`, `ToteGridHelper.ts`, `StartCorner.ts`, `types.ts`. `Tote.ts` also declares the internal `ToteFocusDelegate` class (subclass of `ItemNavigation` with no-op `onsap*` methods). `ToteGridHelper.ts` exports a local `checkCollision` mirroring `advancedtablar/AdvancedTablarGridHelper.ts#checkCollision` so each `gridvis/*` submodule stays independently extractable.
- Create `packages/lib/src/gridvis/tote/themes/base/Tote.less` and the theme-variant files mirroring today's `binvis/themes/` layout.
- Create `packages/lib/src/gridvis/tote/Tote.gen.d.ts` and `ToteSegment.gen.d.ts` via `npm run generate-interfaces`.
- Delete `packages/lib/src/gridvis/binvis/` entirely.

`packages/lib/src/library.ts`:

- Remove `thisLib.BinVis`, `thisLib.BinVisSegment`, `thisLib.FillOrder`, and the old `thisLib.StartCorner` registration.
- Add `thisLib.Tote`, `thisLib.ToteSegment`, `thisLib.StartCorner` under the new namespace.
- Update `DataType.registerEnum` calls and the `Lib.init({ types: [...] })` list.

Tests:

- Delete `packages/lib/test/qunit/gridvis/binvis/BinVis.qunit.ts` and `BinVisSegment.qunit.ts`.
- Create `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts` and `ToteSegment.qunit.ts` covering: property defaults, rendering of outer shell, header suppression rules, logPos parsing, span overflow clamping, overlap warnings, startCorner transforms, segmentPress payload fields, default-prevented press, selectedKey two-way behaviour, keyboard navigation across spans, ARIA attributes.
- Update `packages/lib/test/qunit/testsuite.qunit.ts` and `packages/lib/test/wdio-qunit.conf.ts` test-name arrays.

Demo app:

- Rename `packages/demo-app/webapp/view/GridvisBinVis.view.xml` to `GridvisTote.view.xml`.
- Rename the matching controller file. Update handler methods and model names.
- Add `packages/demo-app/webapp/fragment/ToteSegmentMaterialContent.fragment.xml` for the EWM-flavoured variant.
- Update `packages/demo-app/webapp/manifest.json` router routes, targets, and i18n bundle keys.
- Update master-navigation entry (label and icon).

Docs:

- Apply the full README overhaul described in the `Documentation` section above: rewrite the `gridvis/binvis` section as the new `gridvis/tote` section, replace `Choosing between AdvancedTablar and Tablar` with `Choosing a gridvis control`, add the cross-links between control sections.
- Update the Table of Contents in `packages/lib/README.md` to reflect the renamed and new subsections.
- Update the API compatibility table if any newly-used UI5 API surfaces a post-1.120 dependency (no change is expected since the same APIs are used).

CSS class rename sweep:

- `ui5MiscUtilBinVis` / `ui5MiscUtilBinVis*` prefix is removed.
- `ui5MiscUtilTote*` prefix is introduced across library LESS files, demo-app CSS, and any theme overrides.

No alias re-exports, no deprecation wrappers. A single commit scope lands the rename end to end; `npm run check` and `npm test` gate the change.

## Out of scope and deferred

- **Issue #47** (outer HU shell as a separate feature on BinVis) closed as superseded when this spec commits. The outer shell is baked into `Tote`.
- **Rotation** (0 / 90 / 180 / 270) on `Tote`. Not added. A follow-up issue can be created if a scenario surfaces that `startCorner` cannot express.
- **Multi-select** for `selectedKey`. Not supported in this iteration.
- **Library-shipped HU-type presets** (BIN1 / BIN2 / BIN3 / BIN4 layout helpers). Kept in the demo app. The library stays domain-neutral.
- **Material-data properties on `ToteSegment`** (`matnr`, `batch`, `sled`, ...). Intentionally not added. The generic `content` aggregation plus the demo-app fragment is the supported pattern.
- **AdvancedTablar parent-identity (#48)**. Independent track. The CSS class structure here (`ui5MiscUtilTote`, `ui5MiscUtilTote__header`, `ui5MiscUtilTote__title`) is designed so a future AdvancedTablar parent-identity implementation can mirror it with `ui5MiscUtilAdvancedTablar__header` etc., giving the library a consistent outer-HU framing pattern across controls.
- **`ItemNavigation` table mode.** Not used. Spanned segments do not fit its per-cell DOM-ref model. `Tote` instead uses the `AdvancedTablar` pattern: subclass `ItemNavigation` as `ToteFocusDelegate`, no-op its `onsap*` handlers, keep the inherited `onfocusin` roving-tabindex behaviour, and implement arrow / Home / End / Enter / Space on the control itself.

## Acceptance

- `packages/lib/src/gridvis/binvis/` removed; `packages/lib/src/gridvis/tote/` in place with the full API above.
- `.gen.d.ts` interfaces regenerated and checked in.
- All four ValueState defaults render with the shipped theme CSS.
- QUnit suite covers property defaults, rendering (shell, header suppression, placement, span overflow, overlap warnings, startCorner mirror transforms), selection (segmentPress payload, default-prevent, two-way `selectedKey`), keyboard navigation across spans, and ARIA attributes.
- Demo app loads both Tote variants without console errors; the EWM-flavoured "simulate pick target" button updates `selectedKey` and the highlight appears.
- `npm run check` and `npm test` pass.
- README overhauled per the `Documentation` section: new `gridvis/tote` section with all listed subsections, `Choosing a gridvis control` section covering all four controls, cross-links wired, Table of Contents updated, no em-dashes.
- Issue #47 closed as superseded, issue #12 closed on merge.
