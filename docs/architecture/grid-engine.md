> [Docs](../README.md) › Architecture › `GridEngine` (ATR)

# `GridEngine`: Adaptive Track Redistribution (ATR)

`GridEngine` ([`packages/lib/src/spatial/dynamicgrid/GridEngine.ts`](../../packages/lib/src/spatial/dynamicgrid/GridEngine.ts)) is the deterministic layout engine behind [`DynamicGrid`](../controls/dynamicgrid.md).

Unlike CSS Grid (which sizes row and column tracks globally across the entire grid), `GridEngine` redistributes vertical space **per column** and horizontal space **per row**. Removing a cell in one column grows only the remaining cells in that column without distorting neighbouring columns.

---

## Why not native CSS?

Fixed-track grids use CSS Grid directly ([`CellGrid`](../controls/cellgrid.md), [`BasicCellGrid`](../controls/basiccellgrid.md), [`CompartmentGrid`](../controls/compartmentgrid.md)). ATR requires per-track redistribution on both axes from a flat coordinate list, which native CSS layout modes do not support:

| CSS feature                                 | Limitation                                                                                                                                                                                                                                                                                                                                                    |
| :------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **CSS Grid / Subgrid**                      | Tracks are global across the container. Mixing `4 × 25%` in Row 1 with `3 × 33.33%` in Row 2 requires subdividing to the LCM of all active row/column counts (still needs JS, and `lcm(1..12) = 27,720` exceeds browser track limits). Subgrid inherits the parent's global tracks.                                                                           |
| **Nested Flexbox**                          | DOM nesting locks the layout to one primary axis (row-only or column-only). It cannot mix `fillDirection: "Row"` and `"Column"` in one grid, span across the perpendicular axis (`spanY > 1` in rows-first or `spanX > 1` in columns-first), isolate `"None"` barriers without splitting into separate flex containers, or group flat `(gridX, gridY)` items. |
| **`flex-grow` + `:has()`**                  | Cannot compute `fillScope: "Neighbors"` splits: edge gap (100% to one neighbour) vs. interior gap (50/50), a cell flanked by two gaps, `spanX`-weighted neighbours, or the `spanY > 1` fallback to `"All"`.                                                                                                                                                   |
| **CSS Grid Level 3 (Masonry / Grid Lanes)** | Waterfall-packs along one axis only; does not stretch remaining cells to fill a fixed `100% × 100%` box on both axes, and has no barriers or `Neighbors` scope (also behind flags / not cross-browser baseline).                                                                                                                                              |
| **CSS Anchor Positioning**                  | Positions or stretches an item between named anchors; does not proportionally redistribute space across barrier-bounded segments or run a two-phase pass with rigid spans.                                                                                                                                                                                    |
| **CSS Layout API (Houdini)**                | Still JS, and unimplemented in Gecko and WebKit.                                                                                                                                                                                                                                                                                                              |

Pre-computing rects in JS also avoids DOM readbacks for two renderer/control needs:

- **Placeholders:** `redistributed: false` tells [`DynamicGridRenderer`](../../packages/lib/src/spatial/dynamicgrid/DynamicGridRenderer.ts) which absent cells were blocked by barriers or rigid spans when `showPlaceholders="true"`.
- **Keyboard navigation:** `data-grid-layout-x/y` and `data-grid-span-x/y` expose post-ATR geometry for arrow-key movement without `getBoundingClientRect()`.

---

## Design Guarantees

- **Deterministic & DOM-free:** no DOM reads, no randomness, no wall-clock access, and explicit numeric sorting inside every phase. Runs identically in browsers and plain Node.js.
- **Bounded memory (`MAX_GRID_CELLS = 10_000`):** grids with non-integer/non-positive dimensions or `maxCols * maxRows > 10_000` bail safely with unplaced rects (`layout: null`) and a `Log.warning` to prevent unbounded allocation on untrusted backend data.
- **Flat bitmask indexing:** per-cell state lives in a single `Uint8Array` of length `maxCols * maxRows` indexed via `(row - 1) * maxCols + (col - 1)` (zero dynamic-key object lookups).
- **1:1 input-order output:** `calculateLayout(items, maxCols, maxRows)` returns an `EngineRect[]` in the exact order of `items`, where each `rect.item` is reference-equal to the input item.
- **In-place span normalization:** Phase 0 writes floored and clamped `spanX` / `spanY` values back onto every input `EngineItem` with a valid `(gridX, gridY)` position (including items subsequently rejected for overlap). `DynamicGridItem.toEngineItem()` passes fresh copies; direct callers should pass cloneable objects if mutating inputs is undesirable.

---

## Data Structures

### Input (`EngineItem`)

Only `gridX` and `gridY` (1-based) are required. Phase 0 applies defaults for omitted fields:

| Field            | Default      | Meaning                                                                                                                                                      |
| :--------------- | :----------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gridX`, `gridY` | _(required)_ | 1-based column and row origin. Out-of-range or non-integer values drop the item with a warning.                                                              |
| `spanX`, `spanY` | `1`          | Footprint in grid units (`>= 1`). Floored and clamped to the remaining grid tracks; values `< 1` (including `0`) or `NaN` clamp to `1` with a `Log.warning`. |
| `present`        | `true`       | `true` = visible cell; `false` = absent cell (gap).                                                                                                          |
| `fillDirection`  | `"Row"`      | Redistribution axis for absent cells: `"Row"`, `"Column"`, or `"None"`.                                                                                      |
| `fillScope`      | `"All"`      | Row-fill reach: `"All"` or `"Neighbors"`. Ignored by column fill.                                                                                            |
| `ref`            | `undefined`  | Opaque passthrough used by `DynamicGridRenderer` to round-trip back to `DynamicGridItem`.                                                                    |
| `label`          | `undefined`  | Diagnostic label used only in log output.                                                                                                                    |

### Output (`EngineRect`)

- `item`: reference-equal to the input `EngineItem`.
- `layout`: `{ left, top, width, height }` in percentages `[0, 100]`, or `null` for invalid items, absent items, and present items that could not be placed.
- `redistributed`: meaningful only for absent items; `true` iff every grid cell in the absent item's footprint was absorbed by neighbouring present cells (no unabsorbed flag set).

### Per-Cell Bitmask (`ctx.flags`)

| Bit | Constant               | Meaning                                                             |
| :-- | :--------------------- | :------------------------------------------------------------------ |
| `0` | `FLAG_OCCUPIED`        | Present cell footprint or `"None"` placeholder                      |
| `1` | `FLAG_COL_FILL`        | Explicit absent cell with `fillDirection: "Column"`                 |
| `2` | `FLAG_NONE_FILL`       | Explicit absent cell with `fillDirection: "None"`                   |
| `3` | `FLAG_ABSENT_CLAIMED`  | Any accepted absent cell (prevents overlapping absent declarations) |
| `4` | `FLAG_COL_COVERED`     | Row track covered by a Phase 1 vertically repositioned cell         |
| `5` | `FLAG_UNABSORBED_COL`  | Column-fill gap no cell grew into (blocked by barriers)             |
| `6` | `FLAG_UNABSORBED_ROW`  | Row-fill gap no positioned cell overlapped                          |
| `7` | `FLAG_NEIGHBORS_SCOPE` | Explicit unoccupied `"Row"` gap with `fillScope: "Neighbors"`       |

Floating-point boundary comparisons snap near-integer track edges using `TRACK_SNAP_EPSILON = 1e-9` before `floor`/`ceil` so chained float divisions never drift onto an adjacent track.

---

## 3-Phase Pipeline

```text
EngineItem[]
     │
     ▼
 calculateLayout pre-check: invalid grid dims (<= 0, non-int,
 > 10,000 cells) → all rects unplaced, pipeline skipped
     │
     ▼
┌────────────────────────────────────────────────────────────┐
│ Phase 0: Index & Validate (_indexItems)                    │
│  - Reject out-of-range / overlapping present or absent     │
│  - Floor & clamp spanX / spanY; allowlist enum values      │
│  - Populate flat `flags` bitmask + per-col / per-row lists │
└────────────────────────────┬───────────────────────────────┘
                             │
                             ▼
┌────────────────────────────────────────────────────────────┐
│ Phase 1: Vertical Column ATR (_resolveColumnFill)          │
│  - For columns with `"Column"` gaps:                       │
│    split runs around spacers & rigid `spanX > 1` anchors,  │
│    distribute height proportionally to `spanY`             │
│  - Write moved cells directly into `positions`             │
└────────────────────────────┬───────────────────────────────┘
                             │
                             ▼
┌────────────────────────────────────────────────────────────┐
│ Coverage Bridge (_buildColumnCoverage)                     │
│  - Mark `FLAG_COL_COVERED` for tracks covered by moved     │
│    Phase 1 cells                                           │
│  - Mark blocked column gaps `FLAG_UNABSORBED_COL`          │
│  - Bucket unmoved `spanY > 1` items into `spanAboveByRow`  │
└────────────────────────────┬───────────────────────────────┘
                             │
                             ▼
┌────────────────────────────────────────────────────────────┐
│ Phase 2: Horizontal Row ATR (_resolveRowFill)              │
│  - Per row, collect unmoved flex bins + `spanAbove`        │
│  - Single scan computes spacers, missing cols, & scope     │
│  - Either place naturally, Neighbors-spread, or All-spread │
│  - Sweep sorted intervals to mark `FLAG_UNABSORBED_ROW`    │
└────────────────────────────┬───────────────────────────────┘
                             │
                             ▼
EngineRect[]  (1:1 in input order; `redistributed` checks
               that no cell in an absent footprint is
               flagged unabsorbed)
```

---

## Visual Layout Guide (Examples A-H)

### A. Row fill: horizontal redistribution

When a cell is absent with `fillDirection: "Row"`, its horizontal space is distributed to the remaining cells in the same row. Each row redistributes independently:

```text
Input (4x2):                      Output:
+----+----+----+----+             +----+----+----+----+
| A1 | B1 | C1 | D1 |             | A1 | B1 | C1 | D1 |  <- 25% each
+----+----+----+----+     ->      +------+------+------+
| A2 | B2 | .. | D2 |             |  A2  |  B2  |  D2  |  <- 33% each
+----+----+----+----+             +------+------+------+

C2: { present: false, fillDirection: "Row" }
```

### B. Column fill: vertical redistribution

When a cell is absent with `fillDirection: "Column"`, its vertical space is distributed to the remaining single-column cells in the same column:

```text
Input (3x4):              Output:
+----+----+----+          +----+----+--------+
| A1 | B1 | C1 |          | A1 | B1 |   C1   |
+----+----+----+          +----+----+        |  <- C1: 33% height
| A2 | B2 | C2 |          | A2 | B2 |--------+
+----+----+----+   ->     +----+----+   C2   |
| A3 | B3 | .. |          | A3 | B3 |        |  <- C2: 33% height
+----+----+----+          +----+----+--------+
| A4 | B4 | C4 |          | A4 | B4 |   C4   |  <- C4: 33% height
+----+----+----+          +----+----+--------+

C3: { present: false, fillDirection: "Column" }
```

### C. Uneven columns (different row counts)

When some columns have fewer items than others, emit explicit absent items with `fillDirection: "Column"` for the missing positions. Without them, omitted positions default to row fill and `C1`/`C2` remain at natural 25% height:

```text
Scenario: cols A-B have 4 rows, col C has only 2.

+----+----+--------+
| A1 | B1 |   C1   |  <- C1: 50% height
+----+----+        |
| A2 | B2 |--------+
+----+----+   C2   |  <- C2: 50% height
| A3 | B3 |        |
+----+----+--------+
| A4 | B4 |  (none)|
+----+----+--------+

Required items for column C:
  { gridX: 3, gridY: 1, present: true,  label: "C1" }
  { gridX: 3, gridY: 2, present: true,  label: "C2" }
  { gridX: 3, gridY: 3, present: false, fillDirection: "Column" }
  { gridX: 3, gridY: 4, present: false, fillDirection: "Column" }
```

### D. `None` fill: placeholder (no redistribution)

`fillDirection: "None"` preserves the absent cell's space as a visible gap (rendered as an interactive placeholder when `showPlaceholders="true"`):

```text
+----+----+----+              +----+----+----+
| A1 | B1 | C1 |              | A1 | B1 | C1 |
+----+----+----+     ->       +----+----+----+
| A2 | .. | C2 |              | A2 | // | C2 |  <- B2: placeholder
+----+----+----+              +----+----+----+
```

### E. Barriers: isolating redistribution

A `"None"` cell acts as a barrier dividing the row or column into independent segments. Redistribution cannot cross barriers:

```text
+----+----+----+----+----+        +------+----+----+------+
| A1 | .. | // | .. | E1 |  ->    |  A1  | // |    |  E1  |
+----+----+----+----+----+        +------+----+----+------+

B1's space goes only to A1 (left segment).
D1's space goes only to E1 (right segment).
```

### F. `Neighbors` scope: adjacent-only redistribution

`fillScope: "Neighbors"` sends a row gap's space only to its immediate left/right neighbours rather than every cell in the row. **Scope is row-wide:** a single `"Neighbors"` row gap switches every gap in that row (including explicit `"All"` gaps) to neighbours distribution, unless a `spanY > 1` cell sits in or crosses the row (in which case the row falls back to `"All"`):

```text
+----+----+----+----+----+        +----+------+------+----+
| A1 | B1 | .. | D1 | E1 |  ->    | A1 |  B1  |  D1  | E1 |
+----+----+----+----+----+        +----+------+------+----+

C1: { present: false, fillDirection: "Row", fillScope: "Neighbors" }
```

### G. Spanning cells

```text
+----+---------+----+             +----+---------+----+
| A1 |   B1    | D1 |             | A1 |   B1    | D1 |
+----+---------+----+    ->       +----+---------+----+
| A2 | B2 | .. | D2 |             |  A2  |  B2   | D2 |
+----+----+----+----+             +------+-------+----+

B1: { gridX: 2, spanX: 2 }
C2: { present: false, fillDirection: "Row" }
```

### H. Spanning rigidity

A spanning cell is **rigid** in the redistribution axis perpendicular to its span:

- **Phase 1 (vertical)** keeps `spanX > 1` cells at their natural `top` / `height`.
- **Phase 2 (horizontal)** keeps `spanY > 1` cells at their natural `left` / `width`.

A spanning cell's rect is reused by the perpendicular pass; stretching it would leak geometry into the other pass and overlap neighbouring tracks. Phase 1 (vertical) always runs before Phase 2 (horizontal) and locks vertically moved cells out of Phase 2; keeping spanning cells rigid in the perpendicular pass prevents cross-track overlaps.

A row or column containing only a spanning cell and gap items renders the spanning cell at its natural rect and flags the gaps unabsorbed (shown as placeholders if `showPlaceholders="true"`). Column-direction (Phase 1) gaps ignore `fillScope` entirely.

---

## Verification & Testing

Because `GridEngine.ts` has no DOM dependency, its test suites run directly under Node.js (without launching a browser) as well as inside the browser QUnit suite:

| Suite / Command            | File                                                                                                                 | What it verifies                                                                                                               |
| :------------------------- | :------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| Snapshot goldens           | [`engine-snapshots.ts`](../../packages/lib/test/qunit/spatial/dynamicgrid/fixtures/engine-snapshots.ts)              | Curated regression grid inputs and exact expected rects (`npm run test:regen-snapshots -w packages/lib`)                       |
| Behavioral rules           | [`GridEngine.behavior.qunit.ts`](../../packages/lib/test/qunit/spatial/dynamicgrid/GridEngine.behavior.qunit.ts)     | Individual ATR rules, barriers, `Neighbors` vs `All`, spanning rigidity                                                        |
| Validation & bounds        | [`GridEngine.validation.qunit.ts`](../../packages/lib/test/qunit/spatial/dynamicgrid/GridEngine.validation.qunit.ts) | `MAX_GRID_CELLS`, overlaps, non-integer/out-of-range inputs, invalid enum fallbacks                                            |
| Property / fuzz invariants | [`GridEngine.fuzz.qunit.ts`](../../packages/lib/test/qunit/spatial/dynamicgrid/GridEngine.fuzz.qunit.ts)             | Non-overlap, bounds `[0, 100]`, determinism, and coverage invariants on randomized grids (`npm run test:fuzz -w packages/lib`) |
| Mutation testing           | [`stryker.config.json`](../../packages/lib/stryker.config.json)                                                      | Stryker mutation score on `GridEngine.ts` (`npm run test:mutation -w packages/lib`, manual check)                              |

Run the fast Node-side engine suite from `packages/lib`:

```bash
npm run test:engine -w packages/lib
```
