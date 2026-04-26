---
status: implemented
date: 2026-04-09
note: Original gridvis module design. The API, renderer details, and theming conventions were refined during implementation; current source of truth for the shipped API is packages/lib/README.md.
---

# gridvis Module Design Specification

**Target UI5 Version:** OpenUI5 1.120+

## 1. Overview

This document captures the design decisions made before the `gridvis` module landed. The API, renderer details, and theming conventions were refined during implementation. Where this document and the current code disagree, the code wins. The most notable divergences from the original design are called out inline below.

The `gridvis` module adds two grid visualization controls to `ui5-lib-misc-util`:

- **AdvancedTablar**: a CSS Grid control for visualizing items positioned on an arbitrary grid. Supports configurable dimensions, cell spanning, rotation (0, 90, 180, 270), drag-and-drop with position swapping, and click-to-cell mapping.
- **BinVis**: a CSS Grid control for visualizing a container divided into a configurable NxM layout. Supports configurable start corner, fill order, segment press interaction, and consumer-defined state styling. The original design scoped BinVis to a fixed 2x2 flexbox layout; the shipped control generalized to an NxM CSS Grid with `columns`, `rows`, and `fillOrder` properties.

Both controls are domain-neutral and accept arbitrary content.

## 2. File Structure

```
packages/lib/src/gridvis/
  advancedtablar/
    AdvancedTablar.ts                 # Main control (extends sap.ui.core.Control)
    AdvancedTablarItem.ts             # Cell element (extends sap.ui.core.Element)
    AdvancedTablarRenderer.ts         # Renderer (apiVersion 4)
    AdvancedTablarGridHelper.ts       # Pure functions: collision detection, rotation, position calc
    types.ts                  # Rotation enum, drag result types
    themes/
      base/
        AdvancedTablar.less           # Base theme styles
        library.source.less
      sap_horizon/
        library.source.less
  binvis/
    BinVis.ts                 # Main control (extends sap.ui.core.Control)
    BinVisSegment.ts          # Segment element (extends sap.ui.core.Element)
    BinVisRenderer.ts         # Renderer (apiVersion 4)
    types.ts                  # StartCorner type
    themes/
      base/
        BinVis.less           # Base theme styles
        library.source.less
      sap_horizon/
        library.source.less
```

### Tests

```
packages/lib/test/qunit/gridvis/
  advancedtablar/
    AdvancedTablarGridHelper.qunit.ts   # Pure function tests (collision, rotation, position)
    AdvancedTablar.qunit.ts             # Control tests
    AdvancedTablarItem.qunit.ts         # Element property tests
  binvis/
    BinVis.qunit.ts             # Control tests
    BinVisSegment.qunit.ts      # Element property tests
```

## 3. AdvancedTablar Control

### AdvancedTablar (extends `sap.ui.core.Control`)

The main grid container. Renders a CSS Grid layout with configurable dimensions. Handles
click-to-cell mapping and drag-and-drop orchestration.

#### Properties

| Property             | Type                                 | Default     | Description                                        |
| -------------------- | ------------------------------------ | ----------- | -------------------------------------------------- |
| `columns`            | `int`                                | `1`         | Number of grid columns                             |
| `rows`               | `int`                                | `1`         | Number of grid rows                                |
| `cellWidth`          | `sap.ui.layout.cssgrid.CSSGridTrack` | `"1fr"`     | Width of each cell (CSS Grid track)                |
| `cellHeight`         | `sap.ui.layout.cssgrid.CSSGridTrack` | `"5rem"`    | Height of each cell (CSS Grid track)               |
| `gap`                | `sap.ui.core.CSSSize`                | `"0.25rem"` | Gap between cells                                  |
| `rotation`           | `int`                                | `0`         | Rotation in degrees (0, 90, 180, 270)              |
| `dragDropEnabled`    | `boolean`                            | `false`     | Enable drag-and-drop                               |
| `dropSwapEnabled`    | `boolean`                            | `false`     | Enable position swapping on drop collision         |
| `dragDropAutoUpdate` | `boolean`                            | `true`      | Auto-update cell position on drop (vs. event-only) |

#### Aggregations

| Aggregation | Type                 | Cardinality | Description                      |
| ----------- | -------------------- | ----------- | -------------------------------- |
| `items`     | `AdvancedTablarItem` | `0..n`      | Grid cells (default aggregation) |

#### Events

| Event   | Parameters                                                                                                                                       | Description                    |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| `press` | `column: int`, `row: int`, `item: AdvancedTablarItem \| undefined`                                                                               | Cell or empty position clicked |
| `drop`  | `dragged: AdvancedTablarItem`, `targetColumn: int`, `targetRow: int`, `occupyingItems: AdvancedTablarItem[]`, `result: AdvancedTablarDragResult` | Item dropped on grid           |

### AdvancedTablarItem (extends `sap.ui.core.Element`)

A lightweight element representing a single grid cell. It does not render its own DOM; the parent AdvancedTablar's renderer handles all rendering.

#### Properties

| Property     | Type     | Default | Description                                      |
| ------------ | -------- | ------- | ------------------------------------------------ |
| `key`        | `string` | `""`    | Unique identifier for this item                  |
| `column`     | `int`    | `1`     | Grid column position (1-based)                   |
| `row`        | `int`    | `1`     | Grid row position (1-based)                      |
| `columnSpan` | `int`    | `1`     | Number of columns to span                        |
| `rowSpan`    | `int`    | `1`     | Number of rows to span                           |
| `title`      | `string` | `""`    | Default cell title (used when no custom content) |
| `subtitle`   | `string` | `""`    | Default cell subtitle                            |
| `state`      | `string` | `""`    | CSS class suffix for state-based styling         |

#### Aggregations

| Aggregation | Type                  | Cardinality | Description                                     |
| ----------- | --------------------- | ----------- | ----------------------------------------------- |
| `content`   | `sap.ui.core.Control` | `0..n`      | Custom content replacing default title/subtitle |

### AdvancedTablarRenderer (apiVersion 2)

Renders:

1. Outer `<div>` with CSS Grid properties as inline styles:
    - `display: grid`
    - `grid-template-columns: repeat(N, cellWidth)`
    - `grid-template-rows: repeat(N, cellHeight)`
    - `gap: gapValue`
    - Rotation applied by swapping rows/columns in the template
2. For each `AdvancedTablarItem`: inner `<div>` with:
    - `grid-column: col / span colSpan`
    - `grid-row: row / span rowSpan`
    - CSS class `ui5MiscUtilAdvancedTablarCell` + optional `ui5MiscUtilAdvancedTablarCell--{state}`
    - If item has `content` aggregation: `renderControl()` for each content control
    - If no custom content: render default title/subtitle spans

### AdvancedTablarGridHelper (pure functions, no UI5 dependencies)

Extracted business logic for testability:

```typescript
/** Map pixel coordinates to grid cell, accounting for rotation */
export function calculatePosition(
	rotation: number,
	containerWidth: number,
	containerHeight: number,
	x: number,
	y: number,
	rows: number,
	columns: number,
): { column: number; row: number };

/** Check if a cell of given dimensions fits at position without overlapping existing items */
export function checkCollision(
	column: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	maxColumns: number,
	maxRows: number,
	existingItems: Array<{
		column: number;
		row: number;
		columnSpan: number;
		rowSpan: number;
		key: string;
	}>,
	excludeKey?: string,
): { fits: boolean; occupyingItems: Array<{ key: string }> };

/** Calculate drag offset (where within a multi-span cell the user grabbed) */
export function calculateDragOffset(
	draggedColumn: number,
	draggedRow: number,
	grabColumn: number,
	grabRow: number,
): { offsetColumn: number; offsetRow: number };

/** Apply rotation transform to column/row coordinates */
export function rotateCoordinates(
	column: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	maxColumns: number,
	maxRows: number,
	rotation: number,
): { column: number; row: number; columnSpan: number; rowSpan: number };
```

### Drag-and-Drop

Uses UI5's `sap.ui.core.dnd.DragDropInfo` framework:

1. **dragStart**: stores grab position in drag session via `setComplexData()`
2. **drop**: calculates target cell (rotation-aware via `AdvancedTablarGridHelper`), runs collision
   check, handles swap or move based on configuration, fires `drop` event
3. When `dragDropAutoUpdate` is true, the control updates the item's `column`/`row` properties
   directly. When false, it only fires the event and the consumer handles the update.

The swap logic: when a drop target is occupied and `dropSwapEnabled` is true, check if all
occupying items fit at the dragged item's original position. If they do, swap all positions.
If not, the drop is rejected.

### Rotation

Rotation is a pure coordinate transform applied at two levels:

1. **Renderer**: swaps `grid-template-columns` and `grid-template-rows` for 90/270 degree
   rotations, and remaps item `grid-column`/`grid-row` values
2. **Click/DnD**: `calculatePosition()` maps pixel coordinates back to logical grid
   coordinates accounting for rotation

No CSS `transform: rotate()` is used. The grid itself is restructured.

## 4. BinVis Control

### BinVis (extends `sap.ui.core.Control`)

A container visualizing segments in a configurable NxM CSS Grid layout. The original design scoped BinVis to a fixed 2x2 flexbox; the shipped control generalizes this via `columns`, `rows`, and `fillOrder` properties with defaults of 2, 2, and `"Spiral"` respectively.

#### Properties

| Property      | Type                                       | Default     | Description                                                                                         |
| ------------- | ------------------------------------------ | ----------- | --------------------------------------------------------------------------------------------------- |
| `columns`     | `int`                                      | `2`         | Number of grid columns                                                                              |
| `rows`        | `int`                                      | `2`         | Number of grid rows                                                                                 |
| `startCorner` | `ui5.misc.util.gridvis.binvis.StartCorner` | `"TopLeft"` | Which corner the first segment occupies: `"TopLeft"`, `"TopRight"`, `"BottomLeft"`, `"BottomRight"` |
| `fillOrder`   | `ui5.misc.util.gridvis.binvis.FillOrder`   | `"Spiral"`  | Segment placement order: `"Spiral"` or `"Row"`                                                      |

#### Aggregations

| Aggregation | Type            | Cardinality | Description                    |
| ----------- | --------------- | ----------- | ------------------------------ |
| `segments`  | `BinVisSegment` | `0..n`      | Segments (default aggregation) |

#### Events

| Event          | Parameters                              | Description            |
| -------------- | --------------------------------------- | ---------------------- |
| `segmentPress` | `segment: BinVisSegment`, `key: string` | Segment clicked/tapped |

### BinVisSegment (extends `sap.ui.core.Element`)

A lightweight element representing one quadrant of the container.

#### Properties

| Property   | Type     | Default | Description                        |
| ---------- | -------- | ------- | ---------------------------------- |
| `key`      | `string` | `""`    | Unique identifier                  |
| `title`    | `string` | `""`    | Default segment title              |
| `subtitle` | `string` | `""`    | Default segment subtitle           |
| `state`    | `string` | `""`    | CSS class suffix for state styling |

#### Aggregations

| Aggregation | Type                  | Cardinality | Description                                     |
| ----------- | --------------------- | ----------- | ----------------------------------------------- |
| `content`   | `sap.ui.core.Control` | `0..n`      | Custom content replacing default title/subtitle |

### BinVisRenderer (apiVersion 4)

Renders:

1. Outer `<div>` with CSS Grid layout:
    - `display: grid`
    - `grid-template-columns: repeat(columns, 1fr)`
    - `grid-template-rows: repeat(rows, 1fr)`
    - CSS class `ui5MiscUtilBinVis`
    - ARIA `role="grid"`
2. For each segment (ordered according to `startCorner` and `fillOrder`):
    - Inner `<div>` placed into a grid cell
    - CSS class `ui5MiscUtilBinVisSegment` + optional `ui5MiscUtilBinVisSegment--{state}`
    - ARIA `role="gridcell"` with `colindex`/`rowindex`
    - If segment has `content` aggregation: `renderControl()` for each
    - If no custom content: render default title/subtitle spans
    - Click handler on segment fires `segmentPress` on parent

### Start Corner and Segment Ordering

The `startCorner` property determines which physical quadrant segment 1 occupies. Segments
always flow clockwise from the start corner:

```
startCorner: "TopLeft"       startCorner: "TopRight"
┌─────┬─────┐               ┌─────┬─────┐
│  1  │  2  │               │  4  │  1  │
├─────┼─────┤               ├─────┼─────┤
│  4  │  3  │               │  3  │  2  │
└─────┴─────┘               └─────┴─────┘

startCorner: "BottomRight"   startCorner: "BottomLeft"
┌─────┬─────┐               ┌─────┬─────┐
│  3  │  4  │               │  2  │  3  │
├─────┼─────┤               ├─────┼─────┤
│  2  │  1  │               │  1  │  4  │
└─────┴─────┘               └─────┴─────┘
```

The renderer maps segment indices to physical quadrant positions (top-left, top-right,
bottom-right, bottom-left) based on the start corner. The mapping is a simple clockwise
rotation of the position array.

## 5. Theming

Both controls use LESS-based theming with SAP theme parameters:

```less
// AdvancedTablar base theme
.ui5MiscUtilAdvancedTablar {
	// Grid container styles
}

.ui5MiscUtilAdvancedTablarCell {
	background: @sapTile_Background;
	border: 1px solid @sapTile_BorderColor;
	border-radius: @sapElement_BorderCornerRadius;
	padding: 0.5rem;
}

// BinVis base theme
.ui5MiscUtilBinVis {
	border: 2px solid @sapTile_BorderColor;
	background: @sapTile_Background;
}

.ui5MiscUtilBinVisSegment {
	border: 1px solid @sapTile_BorderColor;
	padding: 0.25rem;
}
```

**State styling is consumer-defined.** The controls render state values as CSS class suffixes
(e.g., `ui5MiscUtilAdvancedTablarCell--active`, `ui5MiscUtilBinVisSegment--occupied`). The library
ships no default state colors. The demo app and README provide examples of how consumers
define state styles:

```css
/* Consumer's app CSS */
.ui5MiscUtilAdvancedTablarCell--active {
	border-color: var(--sapPositiveColor);
	background: var(--sapPositiveBackground);
}
.ui5MiscUtilBinVisSegment--warning {
	border-color: var(--sapCriticalColor);
}
```

## 6. CSS Class Convention

All CSS classes use the library convention prefix `ui5MiscUtil` followed by the control name:

| Control                  | Base class                      | State modifier pattern                   |
| ------------------------ | ------------------------------- | ---------------------------------------- |
| AdvancedTablar container | `ui5MiscUtilAdvancedTablar`     | (none)                                   |
| AdvancedTablar cell      | `ui5MiscUtilAdvancedTablarCell` | `ui5MiscUtilAdvancedTablarCell--{state}` |
| BinVis container         | `ui5MiscUtilBinVis`             | (none)                                   |
| BinVis segment           | `ui5MiscUtilBinVisSegment`      | `ui5MiscUtilBinVisSegment--{state}`      |

## 7. library.ts Update

Register the new controls and elements in `library.ts`:

```typescript
const library = Lib.init({
	apiVersion: 2,
	name: "ui5.misc.util",
	version: "${version}",
	dependencies: ["sap.ui.core", "sap.m"],
	types: [],
	interfaces: [],
	controls: [
		"ui5.misc.util.gridvis.advancedtablar.AdvancedTablar",
		"ui5.misc.util.gridvis.binvis.BinVis",
	],
	elements: [
		"ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
		"ui5.misc.util.gridvis.binvis.BinVisSegment",
	],
	noLibraryCSS: false,
});
```

## 8. Consumer Usage

### AdvancedTablar

```xml
<grid:AdvancedTablar
  columns="4" rows="3"
  cellWidth="1fr" cellHeight="5rem"
  rotation="0"
  dragDropEnabled="true"
  dropSwapEnabled="true"
  press=".onAdvancedTablarPress"
  drop=".onAdvancedTablarDrop"
  items="{/items}">
  <grid:AdvancedTablarItem
    key="{key}"
    column="{column}" row="{row}"
    columnSpan="{columnSpan}" rowSpan="{rowSpan}"
    title="{title}" subtitle="{subtitle}"
    state="{state}" />
</grid:AdvancedTablar>
```

### BinVis

```xml
<bin:BinVis
  startCorner="TopLeft"
  segmentPress=".onSegmentPress"
  segments="{/segments}">
  <bin:BinVisSegment
    key="{key}"
    title="{title}"
    subtitle="{subtitle}"
    state="{state}" />
</bin:BinVis>
```

### BinVis with custom content

```xml
<bin:BinVis startCorner="TopRight">
  <bin:BinVisSegment key="seg1" state="active">
    <bin:content>
      <m:VBox>
        <m:Text text="Product: MAT-001" />
        <m:Text text="Qty: 150 EA" />
      </m:VBox>
    </bin:content>
  </bin:BinVisSegment>
  <bin:BinVisSegment key="seg2" state="empty" />
</bin:BinVis>
```

## 9. Known Limitations

- **AdvancedTablar rotation is visual only.** It remaps coordinates but does not apply CSS transforms.
  The grid is physically restructured, which means content inside cells is never rotated.
- **No AdvancedTablarTile equivalent.** The original `AdvancedTablarTile` (XMLComposite wrapping a GenericTile with
  an embedded AdvancedTablar) is not included. XMLComposite is deprecated in modern UI5.
  Consumers can compose AdvancedTablar inside any container control themselves.

## 10. Documentation

All module documentation lives in `packages/lib/README.md` under new sections for
`gridvis/advancedtablar` and `gridvis/binvis`. No per-module README files inside `src/` (they would
be bundled into `dist/` unnecessarily).
