# BinVis-to-Tote reshape implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `BinVis` with a new `Tote` + `ToteSegment` control pair purpose-shaped for handling-unit container visualization: explicit logical position + spans, native outer shell, unified `selectedKey` selection, and a substantial README overhaul.

**Architecture:** The `Tote` control renders an outer HU shell (header + CSS Grid) and places segments at explicit logical positions (`logPos`) with optional `columnSpan` / `rowSpan`. Keyboard navigation uses a `ToteFocusDelegate` subclass of `ItemNavigation` (inherits roving tabindex, no-ops the default arrow handlers) with spatial arrow-key navigation implemented on `Tote` itself, mirroring `Tablar`'s pattern. Collision detection lives in a local `ToteGridHelper` to keep the `gridvis/tote/` module independently extractable per `CLAUDE.md`.

**Tech stack:** TypeScript (ES2023, strict), UI5 (OpenUI5 1.127+ baseline), `@ui5/ts-interface-generator` for `.gen.d.ts`, QUnit + WebdriverIO for tests, oxlint + oxfmt for lint/format, LESS for themes.

**Reference spec:** `docs/specs/2026-04-17-binvis-to-tote-reshape-design.md` (same worktree).

**Branch:** `feat/issue-12-tote-reshape` (already created). Worktree: `../ui5-lib-misc-util-tote-reshape`.

**Execution cadence:** After each task, run `npm run check` (fast: fmt + lint + ui5lint + typecheck) and commit. Run `npm test` (slower: WDIO/QUnit across the full suite) at phase boundaries (roughly every 3-4 tasks) and before final acceptance. Full `npm test` is authoritative.

---

## File structure

Files created (all under the worktree root):

| Path                                                                        | Purpose                                                                |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `packages/lib/src/gridvis/tote/StartCorner.ts`                              | String-literal-union type alias for the `StartCorner` enum.            |
| `packages/lib/src/gridvis/tote/ToteGridHelper.ts`                           | Pure-function helpers: `parseLogPos`, `applyStartCorner`, `clampSpan`, `checkCollision`. |
| `packages/lib/src/gridvis/tote/ToteSegment.ts`                              | `ToteSegment` element (extends `sap.ui.core.Element`).                 |
| `packages/lib/src/gridvis/tote/ToteSegment.gen.d.ts`                        | Generated interface for `ToteSegment` (via `npm run generate-interfaces`). |
| `packages/lib/src/gridvis/tote/Tote.ts`                                     | `Tote` control + internal `ToteFocusDelegate` class.                   |
| `packages/lib/src/gridvis/tote/Tote.gen.d.ts`                               | Generated interface for `Tote`.                                        |
| `packages/lib/src/gridvis/tote/ToteRenderer.ts`                             | Renderer with `apiVersion: 4`.                                         |
| `packages/lib/src/gridvis/tote/types.ts`                                    | Shared internal types (e.g. `LogPosCoords`) if needed.                 |
| `packages/lib/src/gridvis/tote/themes/base/Tote.less`                       | Base LESS styles with ValueState defaults.                             |
| `packages/lib/src/gridvis/tote/themes/base/library.source.less`             | LESS entry mirroring `binvis/themes/base/library.source.less`.         |
| `packages/lib/src/gridvis/tote/themes/sap_horizon/library.source.less`      | Sap Horizon theme variant (can be a near-empty passthrough).           |
| `packages/lib/test/qunit/gridvis/tote/ToteGridHelper.qunit.ts`              | Unit tests for the helper's pure functions.                            |
| `packages/lib/test/qunit/gridvis/tote/ToteSegment.qunit.ts`                 | Element-level QUnit tests.                                             |
| `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts`                        | Control-level QUnit tests (rendering, selection, keyboard, ARIA).      |
| `packages/demo-app/webapp/view/GridvisTote.view.xml`                        | Demo page with generic + EWM-flavoured variants.                       |
| `packages/demo-app/webapp/controller/GridvisTote.controller.ts`             | Demo controller.                                                       |
| `packages/demo-app/webapp/fragment/ToteSegmentMaterialContent.fragment.xml` | EWM-flavoured segment content fragment.                                |

Files modified:

| Path                                          | Change                                                        |
| --------------------------------------------- | ------------------------------------------------------------- |
| `packages/lib/src/library.ts`                 | Add Tote registrations; remove BinVis registrations.          |
| `packages/lib/test/qunit/testsuite.qunit.ts`  | Swap `gridvis/binvis/*` entries for `gridvis/tote/*`.         |
| `packages/lib/test/wdio-qunit.conf.ts`        | Same.                                                         |
| `packages/lib/README.md`                      | Substantial documentation overhaul (see Tasks 14-15).         |
| `packages/demo-app/webapp/manifest.json`      | Router routes, targets, i18n key updates.                     |
| `packages/demo-app/webapp/i18n/i18n.properties` | Renamed/updated keys.                                      |
| `packages/demo-app/webapp/i18n/i18n_en.properties` | Same.                                                    |
| `packages/demo-app/webapp/i18n/i18n_de.properties` | Same.                                                    |
| `packages/demo-app/webapp/view/App.view.xml` (or master list source) | Nav entry update.                           |
| `packages/demo-app/webapp/controller/App.controller.ts` (if needed) | Nav handler update.                         |

Files deleted:

| Path                                                          | Why                              |
| ------------------------------------------------------------- | -------------------------------- |
| `packages/lib/src/gridvis/binvis/` (entire directory)         | Superseded by `tote/`.           |
| `packages/lib/test/qunit/gridvis/binvis/` (entire directory)  | Superseded by `tote/`.           |
| `packages/demo-app/webapp/view/GridvisBinVis.view.xml`        | Renamed to `GridvisTote.view.xml`. |
| `packages/demo-app/webapp/controller/GridvisBinVis.controller.ts` | Renamed.                     |

---

### Task 1: `StartCorner` type alias + `ToteGridHelper` pure-function helpers

**Files:**
- Create: `packages/lib/src/gridvis/tote/StartCorner.ts`
- Create: `packages/lib/src/gridvis/tote/ToteGridHelper.ts`
- Create: `packages/lib/test/qunit/gridvis/tote/ToteGridHelper.qunit.ts`

**Why this task first:** `ToteGridHelper` is pure functions. Easy to unit-test in isolation, and downstream tasks (renderer, control) depend on it.

- [ ] **Step 1: Create `StartCorner.ts`**

Write `packages/lib/src/gridvis/tote/StartCorner.ts`:

```ts
/**
 * The visual corner of the rendered grid that maps to LogPos 1,1.
 *
 * `TopLeft` is the identity; the other three values mirror the grid
 * horizontally, vertically, or both. `Tote` interprets LogPos in its
 * logical coordinate space and applies this property as a rendering
 * transform when placing segments onto CSS Grid tracks.
 *
 * Registered as a UI5 enum in `library.ts` via `DataType.registerEnum`.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
type StartCorner = "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight";

export default StartCorner;
```

- [ ] **Step 2: Create `ToteGridHelper.ts`**

Write `packages/lib/src/gridvis/tote/ToteGridHelper.ts`:

```ts
import type StartCorner from "./StartCorner";

/**
 * Logical grid coordinates in 1-based row/column space.
 *
 * @internal
 */
export interface LogPosCoords {
    row: number;
    col: number;
}

/**
 * Parse a 2-digit LogPos integer into row/column coordinates.
 *
 * LogPos encoding: tens digit is the row, ones digit is the column,
 * both in 1..9. Values outside 11..99 or with a 0 in either digit
 * are invalid and indicated by returning `null`.
 *
 * @internal
 */
export function parseLogPos(logPos: number): LogPosCoords | null {
    if (!Number.isInteger(logPos) || logPos < 11 || logPos > 99) return null;
    const row = Math.floor(logPos / 10);
    const col = logPos % 10;
    if (row < 1 || row > 9 || col < 1 || col > 9) return null;
    return { row, col };
}

/**
 * Apply a `StartCorner` rendering transform to logical coordinates.
 *
 * `TopLeft` is the identity. Other corners mirror one or both axes so
 * the visual placement matches the requested origin corner.
 *
 * @internal
 */
export function applyStartCorner(
    row: number,
    col: number,
    columns: number,
    rows: number,
    startCorner: StartCorner,
): LogPosCoords {
    let visualRow = row;
    let visualCol = col;
    if (startCorner === "TopRight" || startCorner === "BottomRight") {
        visualCol = columns - col + 1;
    }
    if (startCorner === "BottomLeft" || startCorner === "BottomRight") {
        visualRow = rows - row + 1;
    }
    return { row: visualRow, col: visualCol };
}

/**
 * Clamp a span pair against the grid bounds given an anchor cell.
 *
 * @internal
 */
export function clampSpan(
    col: number,
    row: number,
    columnSpan: number,
    rowSpan: number,
    columns: number,
    rows: number,
): { columnSpan: number; rowSpan: number } {
    return {
        columnSpan: Math.max(1, Math.min(columnSpan, columns - col + 1)),
        rowSpan: Math.max(1, Math.min(rowSpan, rows - row + 1)),
    };
}

/**
 * Rectangle-vs-existing-segments overlap check. Mirrors
 * `tablar/TablarGridHelper.ts#checkCollision` in shape; duplicated here
 * rather than imported across modules so each `gridvis/*` submodule
 * stays independently extractable.
 *
 * Coordinates are 1-based logical grid coordinates (pre-`startCorner`).
 *
 * @internal
 */
export function checkCollision(
    col: number,
    row: number,
    columnSpan: number,
    rowSpan: number,
    existingRects: ReadonlyArray<{
        col: number;
        row: number;
        columnSpan: number;
        rowSpan: number;
    }>,
): { fits: boolean; overlapping: number[] } {
    const overlapping: number[] = [];
    for (let i = 0; i < existingRects.length; i++) {
        const r = existingRects[i];
        const noOverlap =
            r.col >= col + columnSpan ||
            col >= r.col + r.columnSpan ||
            r.row >= row + rowSpan ||
            row >= r.row + r.rowSpan;
        if (!noOverlap) overlapping.push(i);
    }
    return { fits: overlapping.length === 0, overlapping };
}
```

- [ ] **Step 3: Write the failing tests**

Write `packages/lib/test/qunit/gridvis/tote/ToteGridHelper.qunit.ts`:

```ts
import {
    applyStartCorner,
    checkCollision,
    clampSpan,
    parseLogPos,
} from "ui5/misc/util/gridvis/tote/ToteGridHelper";

QUnit.module("ToteGridHelper - parseLogPos");

QUnit.test("valid logPos returns row/col", (assert: Assert) => {
    assert.deepEqual(parseLogPos(11), { row: 1, col: 1 });
    assert.deepEqual(parseLogPos(12), { row: 1, col: 2 });
    assert.deepEqual(parseLogPos(99), { row: 9, col: 9 });
    assert.deepEqual(parseLogPos(35), { row: 3, col: 5 });
});

QUnit.test("out-of-range or malformed returns null", (assert: Assert) => {
    assert.strictEqual(parseLogPos(0), null);
    assert.strictEqual(parseLogPos(10), null, "col 0 invalid");
    assert.strictEqual(parseLogPos(1), null, "< 11");
    assert.strictEqual(parseLogPos(100), null, "> 99");
    assert.strictEqual(parseLogPos(20), null, "col 0 via mod");
    assert.strictEqual(parseLogPos(1.5), null, "non-integer");
});

QUnit.module("ToteGridHelper - applyStartCorner");

QUnit.test("TopLeft is identity", (assert: Assert) => {
    assert.deepEqual(applyStartCorner(2, 3, 4, 4, "TopLeft"), { row: 2, col: 3 });
});

QUnit.test("TopRight mirrors col", (assert: Assert) => {
    assert.deepEqual(applyStartCorner(1, 1, 2, 2, "TopRight"), { row: 1, col: 2 });
    assert.deepEqual(applyStartCorner(2, 2, 2, 2, "TopRight"), { row: 2, col: 1 });
});

QUnit.test("BottomLeft mirrors row", (assert: Assert) => {
    assert.deepEqual(applyStartCorner(1, 1, 2, 2, "BottomLeft"), { row: 2, col: 1 });
});

QUnit.test("BottomRight mirrors both", (assert: Assert) => {
    assert.deepEqual(applyStartCorner(1, 1, 2, 2, "BottomRight"), { row: 2, col: 2 });
});

QUnit.module("ToteGridHelper - clampSpan");

QUnit.test("clamp reduces overflow; never below 1", (assert: Assert) => {
    assert.deepEqual(clampSpan(1, 1, 1, 1, 2, 2), { columnSpan: 1, rowSpan: 1 });
    assert.deepEqual(clampSpan(1, 1, 3, 3, 2, 2), { columnSpan: 2, rowSpan: 2 });
    assert.deepEqual(clampSpan(2, 2, 2, 2, 2, 2), { columnSpan: 1, rowSpan: 1 });
    assert.deepEqual(clampSpan(2, 2, 0, 0, 2, 2), { columnSpan: 1, rowSpan: 1 }, "min 1");
});

QUnit.module("ToteGridHelper - checkCollision");

QUnit.test("empty existing list always fits", (assert: Assert) => {
    const r = checkCollision(1, 1, 1, 1, []);
    assert.true(r.fits);
    assert.deepEqual(r.overlapping, []);
});

QUnit.test("disjoint rects fit", (assert: Assert) => {
    const existing = [{ col: 1, row: 1, columnSpan: 1, rowSpan: 1 }];
    const r = checkCollision(2, 1, 1, 1, existing);
    assert.true(r.fits);
});

QUnit.test("overlap detected with single prior", (assert: Assert) => {
    const existing = [{ col: 1, row: 1, columnSpan: 2, rowSpan: 1 }];
    const r = checkCollision(2, 1, 1, 1, existing);
    assert.false(r.fits);
    assert.deepEqual(r.overlapping, [0]);
});

QUnit.test("overlap detected across multiple priors", (assert: Assert) => {
    const existing = [
        { col: 1, row: 1, columnSpan: 2, rowSpan: 1 },
        { col: 3, row: 1, columnSpan: 1, rowSpan: 2 },
    ];
    const r = checkCollision(1, 1, 3, 2, existing);
    assert.false(r.fits);
    assert.deepEqual(r.overlapping, [0, 1]);
});
```

- [ ] **Step 4: Register the new test file**

Modify `packages/lib/test/qunit/testsuite.qunit.ts`: add a new entry after the `gridvis/basictablar/*` block:

```ts
"gridvis/tote/ToteGridHelper": {
    title: "QUnit Tests for ui5.misc.util.gridvis.tote.ToteGridHelper",
},
```

Modify `packages/lib/test/wdio-qunit.conf.ts`: add `"gridvis/tote/ToteGridHelper",` to the `tests` array in the same area.

- [ ] **Step 5: Run the helper tests**

Run: `npm test`
Expected: all helper tests in the new module pass. Other test modules already passing continue to pass.

- [ ] **Step 6: Commit**

```bash
git add packages/lib/src/gridvis/tote/StartCorner.ts \
        packages/lib/src/gridvis/tote/ToteGridHelper.ts \
        packages/lib/test/qunit/gridvis/tote/ToteGridHelper.qunit.ts \
        packages/lib/test/qunit/testsuite.qunit.ts \
        packages/lib/test/wdio-qunit.conf.ts
git commit -m "feat(tote): add StartCorner enum and ToteGridHelper pure-function helpers"
```

---

### Task 2: `ToteSegment` element

**Files:**
- Create: `packages/lib/src/gridvis/tote/ToteSegment.ts`
- Create: `packages/lib/src/gridvis/tote/ToteSegment.gen.d.ts` (via generator)
- Create: `packages/lib/test/qunit/gridvis/tote/ToteSegment.qunit.ts`

- [ ] **Step 1: Write `ToteSegment.ts`**

```ts
import Element from "sap/ui/core/Element";
import type Control from "sap/ui/core/Control";

/**
 * A compartment element inside a `Tote`. Represents one sub-HU occupying
 * a logical position inside the parent handling unit.
 *
 * Placement is driven by `logPos` (2-digit row/column encoding in 11..99)
 * plus optional `columnSpan` and `rowSpan`. Default span is 1x1.
 *
 * Rendered exclusively by the parent `Tote`'s renderer; this element
 * does not render its own DOM.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
export default class ToteSegment extends Element {
    static readonly metadata = {
        library: "ui5.misc.util",
        properties: {
            /** Unique identifier of the sub-HU (typically its Huident). */
            key: { type: "string", group: "Data", defaultValue: "" },
            /** Two-digit decimal 11..99. Tens digit = row, ones digit = column. */
            logPos: { type: "int", group: "Data", defaultValue: 0 },
            /** Number of columns this segment covers. Default 1. */
            columnSpan: { type: "int", group: "Data", defaultValue: 1 },
            /** Number of rows this segment covers. Default 1. */
            rowSpan: { type: "int", group: "Data", defaultValue: 1 },
            /** Optional display title; rendered when `content` is empty. */
            title: { type: "string", group: "Data", defaultValue: "" },
            /** Optional display subtitle. */
            subtitle: { type: "string", group: "Data", defaultValue: "" },
            /** CSS-class suffix for segment-level visual state. */
            state: { type: "string", group: "Appearance", defaultValue: "" },
        },
        aggregations: {
            content: { type: "sap.ui.core.Control", multiple: true },
        },
        defaultAggregation: "content",
    };

    getKey(): string {
        return this.getProperty("key");
    }
    getLogPos(): number {
        return this.getProperty("logPos");
    }
    getColumnSpan(): number {
        return this.getProperty("columnSpan");
    }
    getRowSpan(): number {
        return this.getProperty("rowSpan");
    }
    getTitle(): string {
        return this.getProperty("title");
    }
    getSubtitle(): string {
        return this.getProperty("subtitle");
    }
    getState(): string {
        return this.getProperty("state");
    }
    getContent(): Control[] {
        return (this.getAggregation("content") as Control[]) ?? [];
    }
}
```

- [ ] **Step 2: Generate `ToteSegment.gen.d.ts`**

Run: `cd packages/lib && npm run generate-interfaces`
Expected: `packages/lib/src/gridvis/tote/ToteSegment.gen.d.ts` is written.

- [ ] **Step 3: Write the QUnit tests**

```ts
import Text from "sap/m/Text";
import ToteSegment, {
    type $ToteSegmentSettings,
} from "ui5/misc/util/gridvis/tote/ToteSegment";

function createSegment(settings?: $ToteSegmentSettings) {
    return new ToteSegment(settings);
}

QUnit.module("ToteSegment");

QUnit.test("module loads", (assert: Assert) => {
    assert.ok(ToteSegment, "Module loaded");
});

QUnit.test("default property values", (assert: Assert) => {
    const seg = new ToteSegment();
    assert.strictEqual(seg.getKey(), "");
    assert.strictEqual(seg.getLogPos(), 0);
    assert.strictEqual(seg.getColumnSpan(), 1);
    assert.strictEqual(seg.getRowSpan(), 1);
    assert.strictEqual(seg.getTitle(), "");
    assert.strictEqual(seg.getSubtitle(), "");
    assert.strictEqual(seg.getState(), "");
    seg.destroy();
});

QUnit.module("ToteSegment - property round-trip");

QUnit.test("constructor settings apply", (assert: Assert) => {
    const seg = createSegment({
        key: "HU-A",
        logPos: 12,
        columnSpan: 2,
        rowSpan: 1,
        title: "Bay A",
        subtitle: "Batch 42",
        state: "warning",
    });
    assert.strictEqual(seg.getKey(), "HU-A");
    assert.strictEqual(seg.getLogPos(), 12);
    assert.strictEqual(seg.getColumnSpan(), 2);
    assert.strictEqual(seg.getRowSpan(), 1);
    assert.strictEqual(seg.getTitle(), "Bay A");
    assert.strictEqual(seg.getSubtitle(), "Batch 42");
    assert.strictEqual(seg.getState(), "warning");
    seg.destroy();
});

QUnit.test("setters update values", (assert: Assert) => {
    const seg = new ToteSegment();
    seg.setProperty("logPos", 22);
    seg.setProperty("columnSpan", 2);
    seg.setProperty("rowSpan", 2);
    assert.strictEqual(seg.getLogPos(), 22);
    assert.strictEqual(seg.getColumnSpan(), 2);
    assert.strictEqual(seg.getRowSpan(), 2);
    seg.destroy();
});

QUnit.module("ToteSegment - content aggregation");

QUnit.test("default content is empty", (assert: Assert) => {
    const seg = new ToteSegment();
    assert.deepEqual(seg.getContent(), []);
    seg.destroy();
});

QUnit.test("addContent appends", (assert: Assert) => {
    const seg = new ToteSegment();
    const t = new Text({ text: "hi" });
    seg.addContent(t);
    assert.strictEqual(seg.getContent().length, 1);
    assert.strictEqual(seg.getContent()[0], t);
    seg.destroy();
});

QUnit.test("destroyContent clears all", (assert: Assert) => {
    const seg = new ToteSegment();
    seg.addContent(new Text({ text: "a" }));
    seg.addContent(new Text({ text: "b" }));
    seg.destroyContent();
    assert.strictEqual(seg.getContent().length, 0);
    seg.destroy();
});
```

- [ ] **Step 4: Register the test in the two test-name arrays**

Modify `packages/lib/test/qunit/testsuite.qunit.ts`: add

```ts
"gridvis/tote/ToteSegment": {
    title: "QUnit Tests for ui5.misc.util.gridvis.tote.ToteSegment",
},
```

Modify `packages/lib/test/wdio-qunit.conf.ts`: add `"gridvis/tote/ToteSegment",` to the `tests` array.

- [ ] **Step 5: Run tests and full check**

Run: `npm run check` (must pass).
Run: `npm test` (must pass; new ToteSegment tests appear).

- [ ] **Step 6: Commit**

```bash
git add packages/lib/src/gridvis/tote/ToteSegment.ts \
        packages/lib/src/gridvis/tote/ToteSegment.gen.d.ts \
        packages/lib/test/qunit/gridvis/tote/ToteSegment.qunit.ts \
        packages/lib/test/qunit/testsuite.qunit.ts \
        packages/lib/test/wdio-qunit.conf.ts
git commit -m "feat(tote): add ToteSegment element with logPos and span properties"
```

---

### Task 3: `Tote` control skeleton + `ToteFocusDelegate`

**Files:**
- Create: `packages/lib/src/gridvis/tote/Tote.ts`
- Create: `packages/lib/src/gridvis/tote/ToteRenderer.ts` (minimal stub that closes the outer element)
- Create: `packages/lib/src/gridvis/tote/Tote.gen.d.ts` (via generator)
- Create: `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts`

**Scope of this task:** only the control shell, property metadata, lifecycle, and a renderer that outputs a minimal outer `<div>`. Rich rendering, selection, and keyboard land in later tasks.

- [ ] **Step 1: Write `Tote.ts`**

```ts
import Control from "sap/ui/core/Control";
import ItemNavigation from "sap/ui/core/delegate/ItemNavigation";
import Log from "sap/base/Log";
import ToteRenderer from "./ToteRenderer";
import type ToteSegment from "./ToteSegment";

/**
 * `ItemNavigation` subclass that keeps the inherited `onfocusin` roving-
 * tabindex behaviour but no-ops the default navigation handlers, so
 * `Tote`'s own span-aware handlers stay authoritative. Mirrors
 * `TablarFocusDelegate` in `tablar/Tablar.ts`.
 *
 * @internal
 */
class ToteFocusDelegate extends ItemNavigation {
    onsapnext(): void {}
    onsapprevious(): void {}
    onsapnextmodifiers(): void {}
    onsappreviousmodifiers(): void {}
    onsaphome(): void {}
    onsapend(): void {}
    onsaphomemodifiers(): void {}
    onsapendmodifiers(): void {}
    onsappageup(): void {}
    onsappagedown(): void {}
}

/**
 * A container control visualizing one top-level handling unit and its
 * sub-HU compartments. Each `ToteSegment` declares its logical position
 * and optional span; the control places segments on a CSS Grid and
 * renders an outer HU shell with `huident`, `title`, `subtitle`.
 *
 * Prominently used in EWM pick-to-tote and put-to-tote scenarios.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
export default class Tote extends Control {
    static readonly metadata = {
        library: "ui5.misc.util",
        properties: {
            /** Identifier of the top HU (rendered in the header when set). */
            huident: { type: "string", group: "Data", defaultValue: "" },
            /** Optional display title override (takes precedence over huident). */
            title: { type: "string", group: "Data", defaultValue: "" },
            /** Optional subtitle rendered below the title. */
            subtitle: { type: "string", group: "Data", defaultValue: "" },
            /** Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning. */
            columns: { type: "int", group: "Data", defaultValue: 2 },
            /** Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning. */
            rows: { type: "int", group: "Data", defaultValue: 2 },
            /** Which visual corner maps to LogPos 1,1. */
            startCorner: {
                type: "ui5.misc.util.gridvis.tote.StartCorner",
                group: "Appearance",
                defaultValue: "TopLeft",
            },
            /** Key of the currently selected segment. Two-way bindable. */
            selectedKey: { type: "string", group: "Data", defaultValue: "" },
        },
        associations: {
            ariaLabelledBy: {
                type: "sap.ui.core.Control",
                multiple: true,
                singularName: "ariaLabelledBy",
            },
        },
        aggregations: {
            segments: {
                type: "ui5.misc.util.gridvis.tote.ToteSegment",
                multiple: true,
            },
        },
        defaultAggregation: "segments",
        events: {
            segmentPress: {
                allowPreventDefault: true,
                parameters: {
                    segment: { type: "ui5.misc.util.gridvis.tote.ToteSegment" },
                    key: { type: "string" },
                    previousSelectedKey: { type: "string" },
                    selectionChanged: { type: "boolean" },
                },
            },
        },
    };

    static readonly renderer = ToteRenderer;

    private _itemNavigation!: ToteFocusDelegate | undefined;

    init(): void {
        // @ts-expect-error: DOM refs are set in onAfterRendering.
        this._itemNavigation = new ToteFocusDelegate(null, []);
        this._itemNavigation.setCycling(false);
        this.addEventDelegate(this._itemNavigation);
    }

    exit(): void {
        if (this._itemNavigation) {
            this.removeEventDelegate(this._itemNavigation);
            this._itemNavigation.destroy();
            this._itemNavigation = undefined;
        }
    }

    getItemNavigation(): ItemNavigation | undefined {
        return this._itemNavigation;
    }

    // ------------------------------------------------------------------
    // Property setter overrides: hard-cap columns and rows at 9.
    // ------------------------------------------------------------------

    setColumns(value: number): this {
        const clamped = this._clampDimension("columns", value);
        this.setProperty("columns", clamped);
        return this;
    }

    setRows(value: number): this {
        const clamped = this._clampDimension("rows", value);
        this.setProperty("rows", clamped);
        return this;
    }

    private _clampDimension(name: "columns" | "rows", value: number): number {
        if (value > 9) {
            Log.warning(
                `Tote: '${name}' value ${value} exceeds the maximum of 9 (LogPos encoding envelope). Clamping to 9.`,
                undefined,
                "ui5.misc.util.gridvis.tote.Tote",
            );
            return 9;
        }
        if (value < 1) {
            Log.warning(
                `Tote: '${name}' value ${value} is below 1. Clamping to 1.`,
                undefined,
                "ui5.misc.util.gridvis.tote.Tote",
            );
            return 1;
        }
        return value;
    }

    // ------------------------------------------------------------------
    // Getters for renderer + tests
    // ------------------------------------------------------------------

    getHuident(): string {
        return this.getProperty("huident");
    }
    getTitle(): string {
        return this.getProperty("title");
    }
    getSubtitle(): string {
        return this.getProperty("subtitle");
    }
    getColumns(): number {
        return this.getProperty("columns");
    }
    getRows(): number {
        return this.getProperty("rows");
    }
    getStartCorner(): "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight" {
        return this.getProperty("startCorner");
    }
    getSelectedKey(): string {
        return this.getProperty("selectedKey");
    }
    getSegments(): ToteSegment[] {
        return (this.getAggregation("segments") as ToteSegment[]) ?? [];
    }
}
```

- [ ] **Step 2: Write the minimal `ToteRenderer.ts` stub**

```ts
import type RenderManager from "sap/ui/core/RenderManager";
import type Tote from "./Tote";

/**
 * Renderer for the `Tote` control. Tasks 4 and 5 flesh out the body.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
const ToteRenderer = {
    apiVersion: 4,

    render(rm: RenderManager, control: Tote): void {
        rm.openStart("div", control);
        rm.class("ui5MiscUtilTote");
        rm.openEnd();
        // Body added in later tasks.
        rm.close("div");
    },
};

export default ToteRenderer;
```

- [ ] **Step 3: Generate `Tote.gen.d.ts`**

Run: `cd packages/lib && npm run generate-interfaces`
Expected: `Tote.gen.d.ts` is written.

- [ ] **Step 4: Write `Tote.qunit.ts` covering skeleton + dimension clamp**

```ts
import Tote, { type $ToteSettings } from "ui5/misc/util/gridvis/tote/Tote";
import ToteSegment from "ui5/misc/util/gridvis/tote/ToteSegment";

function createTote(settings?: $ToteSettings) {
    return new Tote(settings);
}

QUnit.module("Tote");

QUnit.test("module loads", (assert: Assert) => {
    assert.ok(Tote);
});

QUnit.test("default property values", (assert: Assert) => {
    const t = new Tote();
    assert.strictEqual(t.getHuident(), "");
    assert.strictEqual(t.getTitle(), "");
    assert.strictEqual(t.getSubtitle(), "");
    assert.strictEqual(t.getColumns(), 2);
    assert.strictEqual(t.getRows(), 2);
    assert.strictEqual(t.getStartCorner(), "TopLeft");
    assert.strictEqual(t.getSelectedKey(), "");
    t.destroy();
});

QUnit.test("segments aggregation default is empty", (assert: Assert) => {
    const t = new Tote();
    assert.deepEqual(t.getSegments(), []);
    t.destroy();
});

QUnit.test("segments aggregation accepts ToteSegment", (assert: Assert) => {
    const t = new Tote();
    t.addAggregation("segments", new ToteSegment({ key: "A", logPos: 11 }));
    assert.strictEqual(t.getSegments().length, 1);
    t.destroy();
});

QUnit.module("Tote - dimension clamp");

QUnit.test("columns > 9 clamps to 9 with warning", (assert: Assert) => {
    const t = new Tote();
    t.setColumns(12);
    assert.strictEqual(t.getColumns(), 9, "clamped to 9");
    t.destroy();
});

QUnit.test("rows > 9 clamps to 9 with warning", (assert: Assert) => {
    const t = new Tote();
    t.setRows(15);
    assert.strictEqual(t.getRows(), 9, "clamped to 9");
    t.destroy();
});

QUnit.test("columns < 1 clamps to 1", (assert: Assert) => {
    const t = new Tote();
    t.setColumns(0);
    assert.strictEqual(t.getColumns(), 1);
    t.destroy();
});

QUnit.test("columns = 9 is accepted verbatim", (assert: Assert) => {
    const t = new Tote();
    t.setColumns(9);
    assert.strictEqual(t.getColumns(), 9);
    t.destroy();
});

QUnit.module("Tote - lifecycle");

QUnit.test("ItemNavigation delegate is attached after init", (assert: Assert) => {
    const t = new Tote();
    assert.ok(t.getItemNavigation(), "delegate present");
    t.destroy();
});

QUnit.test("delegate cleaned up on exit", (assert: Assert) => {
    const t = new Tote();
    t.destroy();
    assert.strictEqual(t.getItemNavigation(), undefined);
});
```

- [ ] **Step 5: Register the control and Tote tests**

Modify `packages/lib/test/qunit/testsuite.qunit.ts`: add

```ts
"gridvis/tote/Tote": {
    title: "QUnit Tests for ui5.misc.util.gridvis.tote.Tote",
},
```

Modify `packages/lib/test/wdio-qunit.conf.ts`: add `"gridvis/tote/Tote",` to the `tests` array.

Modify `packages/lib/src/library.ts`: in the `types` array add `"ui5.misc.util.gridvis.tote.StartCorner"`; in `controls` add `"ui5.misc.util.gridvis.tote.Tote"`; in `elements` add `"ui5.misc.util.gridvis.tote.ToteSegment"`. Below the existing `FillOrder` block, register the new StartCorner:

```ts
const ToteStartCorner = {
    TopLeft: "TopLeft",
    TopRight: "TopRight",
    BottomLeft: "BottomLeft",
    BottomRight: "BottomRight",
};
// NOTE: thisLib.StartCorner is already assigned above for binvis; reassign
// here so XML `core:require={ lib: 'ui5/misc/util/library' }` resolves
// `lib.StartCorner` to the tote enum during the transition window. Final
// cleanup in Task 13 removes the binvis-scoped block entirely.
thisLib.StartCorner = ToteStartCorner;
DataType.registerEnum("ui5.misc.util.gridvis.tote.StartCorner", ToteStartCorner);
```

Leave the existing binvis `StartCorner` / `FillOrder` blocks in place for now; they're deleted in Task 13.

- [ ] **Step 6: Run check + tests**

Run: `npm run check`
Run: `npm test`

- [ ] **Step 7: Commit**

```bash
git add packages/lib/src/gridvis/tote/ packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts \
        packages/lib/test/qunit/testsuite.qunit.ts \
        packages/lib/test/wdio-qunit.conf.ts \
        packages/lib/src/library.ts
git commit -m "feat(tote): add Tote control skeleton with dimension clamp and ItemNavigation delegate"
```

---

### Task 4: Renderer: outer shell, header, grid container

**Files:**
- Modify: `packages/lib/src/gridvis/tote/ToteRenderer.ts`
- Modify: `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts` (add rendering tests)

- [ ] **Step 1: Write the outer shell + header rendering**

Replace the body of `ToteRenderer.render` in `ToteRenderer.ts`:

```ts
import type RenderManager from "sap/ui/core/RenderManager";
import type Tote from "./Tote";

const ToteRenderer = {
    apiVersion: 4,

    render(rm: RenderManager, control: Tote): void {
        const title = control.getTitle();
        const huident = control.getHuident();
        const subtitle = control.getSubtitle();
        const displayTitle = title || huident;
        const headerVisible = Boolean(displayTitle || subtitle);
        const accessibleName = title || huident || undefined;

        rm.openStart("div", control);
        rm.class("ui5MiscUtilTote");
        rm.accessibilityState(control, {
            role: "region",
            label: accessibleName,
        });
        rm.openEnd();

        if (headerVisible) {
            rm.openStart("div");
            rm.class("ui5MiscUtilTote__header");
            rm.openEnd();
            if (displayTitle) {
                rm.openStart("span");
                rm.class("ui5MiscUtilTote__title");
                rm.openEnd();
                rm.text(displayTitle);
                rm.close("span");
            }
            if (subtitle) {
                rm.openStart("span");
                rm.class("ui5MiscUtilTote__subtitle");
                rm.openEnd();
                rm.text(subtitle);
                rm.close("span");
            }
            rm.close("div");
        }

        // Grid container (body added in Task 5).
        const columns = control.getColumns();
        const rows = control.getRows();
        rm.openStart("div");
        rm.class("ui5MiscUtilTote__grid");
        rm.accessibilityState({
            role: "grid",
            colcount: columns,
            rowcount: rows,
        });
        rm.style("display", "grid");
        rm.style("grid-template-columns", `repeat(${columns}, 1fr)`);
        rm.style("grid-template-rows", `repeat(${rows}, 1fr)`);
        rm.openEnd();

        // Task 5 populates the grid interior with segment cells + placeholders.

        rm.close("div");
        rm.close("div");
    },
};

export default ToteRenderer;
```

- [ ] **Step 2: Add rendering tests to `Tote.qunit.ts`**

Append (a new QUnit.module):

```ts
import Core from "sap/ui/core/Core";

function placeAndRender(t: Tote): HTMLElement {
    t.placeAt("qunit-fixture");
    Core.applyChanges();
    return t.getDomRef() as HTMLElement;
}

QUnit.module("Tote - outer shell rendering");

QUnit.test("renders shell with role=region", (assert: Assert) => {
    const t = new Tote();
    const dom = placeAndRender(t);
    assert.strictEqual(dom.getAttribute("role"), "region");
    assert.ok(dom.classList.contains("ui5MiscUtilTote"));
    t.destroy();
});

QUnit.test("header omitted when huident / title / subtitle all empty", (assert: Assert) => {
    const t = new Tote();
    const dom = placeAndRender(t);
    assert.strictEqual(dom.querySelector(".ui5MiscUtilTote__header"), null);
    t.destroy();
});

QUnit.test("header renders when only huident is set", (assert: Assert) => {
    const t = new Tote({ huident: "HU-001" });
    const dom = placeAndRender(t);
    const header = dom.querySelector(".ui5MiscUtilTote__header");
    assert.ok(header);
    assert.strictEqual(header?.querySelector(".ui5MiscUtilTote__title")?.textContent, "HU-001");
    t.destroy();
});

QUnit.test("title overrides huident in header", (assert: Assert) => {
    const t = new Tote({ huident: "HU-001", title: "My Tote" });
    const dom = placeAndRender(t);
    assert.strictEqual(
        dom.querySelector(".ui5MiscUtilTote__title")?.textContent,
        "My Tote",
    );
    t.destroy();
});

QUnit.test("subtitle renders only when set", (assert: Assert) => {
    const t = new Tote({ huident: "X", subtitle: "Mixed batch" });
    const dom = placeAndRender(t);
    assert.strictEqual(
        dom.querySelector(".ui5MiscUtilTote__subtitle")?.textContent,
        "Mixed batch",
    );
    t.destroy();
});

QUnit.test("aria-label resolves to title when set", (assert: Assert) => {
    const t = new Tote({ huident: "X", title: "Tote Y" });
    const dom = placeAndRender(t);
    assert.strictEqual(dom.getAttribute("aria-label"), "Tote Y");
    t.destroy();
});

QUnit.test("aria-label falls back to huident", (assert: Assert) => {
    const t = new Tote({ huident: "HU-Z" });
    const dom = placeAndRender(t);
    assert.strictEqual(dom.getAttribute("aria-label"), "HU-Z");
    t.destroy();
});

QUnit.test("aria-label absent when neither title nor huident is set", (assert: Assert) => {
    const t = new Tote();
    const dom = placeAndRender(t);
    assert.notOk(dom.hasAttribute("aria-label"));
    t.destroy();
});

QUnit.test("grid has role=grid with correct colcount and rowcount", (assert: Assert) => {
    const t = new Tote({ columns: 3, rows: 4 });
    const dom = placeAndRender(t);
    const grid = dom.querySelector(".ui5MiscUtilTote__grid") as HTMLElement;
    assert.strictEqual(grid.getAttribute("role"), "grid");
    assert.strictEqual(grid.getAttribute("aria-colcount"), "3");
    assert.strictEqual(grid.getAttribute("aria-rowcount"), "4");
    assert.ok(grid.style.gridTemplateColumns.includes("repeat(3"));
    assert.ok(grid.style.gridTemplateRows.includes("repeat(4"));
    t.destroy();
});
```

- [ ] **Step 3: Run check + tests**

Run: `npm run check`
Run: `npm test`

- [ ] **Step 4: Commit**

```bash
git add packages/lib/src/gridvis/tote/ToteRenderer.ts \
        packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts
git commit -m "feat(tote): render outer shell and header with aria semantics"
```

---

### Task 5: Renderer: segment placement, empty placeholders, validation

**Files:**
- Modify: `packages/lib/src/gridvis/tote/ToteRenderer.ts`
- Modify: `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts`

- [ ] **Step 1: Expand the renderer**

Replace the contents of `ToteRenderer.ts` with:

```ts
import type RenderManager from "sap/ui/core/RenderManager";
import Log from "sap/base/Log";
import {
    applyStartCorner,
    checkCollision,
    clampSpan,
    parseLogPos,
} from "./ToteGridHelper";
import type Tote from "./Tote";
import type ToteSegment from "./ToteSegment";

interface PlacedRect {
    col: number;
    row: number;
    columnSpan: number;
    rowSpan: number;
    segment: ToteSegment;
    visualCol: number;
    visualRow: number;
}

const LOG_COMPONENT = "ui5.misc.util.gridvis.tote.Tote";

const ToteRenderer = {
    apiVersion: 4,

    render(rm: RenderManager, control: Tote): void {
        renderOuter(rm, control, () => renderGridBody(rm, control));
    },
};

function renderOuter(
    rm: RenderManager,
    control: Tote,
    renderGrid: () => void,
): void {
    const title = control.getTitle();
    const huident = control.getHuident();
    const subtitle = control.getSubtitle();
    const displayTitle = title || huident;
    const headerVisible = Boolean(displayTitle || subtitle);
    const accessibleName = title || huident || undefined;

    rm.openStart("div", control);
    rm.class("ui5MiscUtilTote");
    rm.accessibilityState(control, {
        role: "region",
        label: accessibleName,
    });
    rm.openEnd();

    if (headerVisible) {
        rm.openStart("div");
        rm.class("ui5MiscUtilTote__header");
        rm.openEnd();
        if (displayTitle) {
            rm.openStart("span");
            rm.class("ui5MiscUtilTote__title");
            rm.openEnd();
            rm.text(displayTitle);
            rm.close("span");
        }
        if (subtitle) {
            rm.openStart("span");
            rm.class("ui5MiscUtilTote__subtitle");
            rm.openEnd();
            rm.text(subtitle);
            rm.close("span");
        }
        rm.close("div");
    }

    const columns = control.getColumns();
    const rows = control.getRows();
    rm.openStart("div");
    rm.class("ui5MiscUtilTote__grid");
    rm.accessibilityState({
        role: "grid",
        colcount: columns,
        rowcount: rows,
    });
    rm.style("display", "grid");
    rm.style("grid-template-columns", `repeat(${columns}, 1fr)`);
    rm.style("grid-template-rows", `repeat(${rows}, 1fr)`);
    rm.openEnd();

    renderGrid();

    rm.close("div");
    rm.close("div");
}

function renderGridBody(rm: RenderManager, control: Tote): void {
    const columns = control.getColumns();
    const rows = control.getRows();
    const startCorner = control.getStartCorner();
    const selectedKey = control.getSelectedKey();
    const placed: PlacedRect[] = [];
    const priorRects: Array<{
        col: number;
        row: number;
        columnSpan: number;
        rowSpan: number;
    }> = [];

    for (const segment of control.getSegments()) {
        const coords = parseLogPos(segment.getLogPos());
        if (!coords) {
            Log.warning(
                `Tote: segment '${segment.getKey()}' has invalid logPos=${segment.getLogPos()}; expected 11..99 with row/col in 1..9. Skipping placement.`,
                undefined,
                LOG_COMPONENT,
            );
            continue;
        }
        const { row, col } = coords;
        if (row > rows || col > columns) {
            Log.warning(
                `Tote: segment '${segment.getKey()}' logPos=${segment.getLogPos()} falls outside the grid (${columns}x${rows}). Skipping placement.`,
                undefined,
                LOG_COMPONENT,
            );
            continue;
        }
        const rawColumnSpan = segment.getColumnSpan();
        const rawRowSpan = segment.getRowSpan();
        const clamped = clampSpan(col, row, rawColumnSpan, rawRowSpan, columns, rows);
        if (
            clamped.columnSpan !== rawColumnSpan ||
            clamped.rowSpan !== rawRowSpan
        ) {
            Log.warning(
                `Tote: segment '${segment.getKey()}' span (${rawColumnSpan}x${rawRowSpan}) overflows grid bounds from logPos=${segment.getLogPos()}. Clamping to ${clamped.columnSpan}x${clamped.rowSpan}.`,
                undefined,
                LOG_COMPONENT,
            );
        }

        const collision = checkCollision(
            col,
            row,
            clamped.columnSpan,
            clamped.rowSpan,
            priorRects,
        );
        if (!collision.fits) {
            Log.warning(
                `Tote: segment '${segment.getKey()}' at logPos=${segment.getLogPos()} overlaps ${collision.overlapping.length} prior segment(s). Later segment wins (renders on top per DOM order).`,
                undefined,
                LOG_COMPONENT,
            );
        }

        const visual = applyStartCorner(row, col, columns, rows, startCorner);
        // For spans, the visual anchor shifts when the start corner mirrors
        // the axis, since the anchor moves from one corner of the segment's
        // own rectangle to the opposite corner.
        let visualCol = visual.col;
        let visualRow = visual.row;
        if (startCorner === "TopRight" || startCorner === "BottomRight") {
            visualCol = visualCol - clamped.columnSpan + 1;
        }
        if (startCorner === "BottomLeft" || startCorner === "BottomRight") {
            visualRow = visualRow - clamped.rowSpan + 1;
        }

        priorRects.push({
            col,
            row,
            columnSpan: clamped.columnSpan,
            rowSpan: clamped.rowSpan,
        });
        placed.push({
            col,
            row,
            columnSpan: clamped.columnSpan,
            rowSpan: clamped.rowSpan,
            segment,
            visualCol,
            visualRow,
        });
    }

    // Occupancy map for empty-placeholder detection (1-based, size cols*rows).
    const occupancy: boolean[][] = Array.from({ length: rows + 1 }, () =>
        Array.from({ length: columns + 1 }, () => false),
    );
    for (const p of placed) {
        for (let r = p.row; r < p.row + p.rowSpan; r++) {
            for (let c = p.col; c < p.col + p.columnSpan; c++) {
                occupancy[r][c] = true;
            }
        }
    }

    // Render placed segments first, then empty placeholders so DOM order
    // matches placement order and placeholders fill only uncovered cells.
    for (const p of placed) {
        renderSegmentCell(rm, p, selectedKey === p.segment.getKey());
    }

    for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= columns; c++) {
            if (occupancy[r][c]) continue;
            const visual = applyStartCorner(r, c, columns, rows, startCorner);
            renderEmptyCell(rm, visual.col, visual.row);
        }
    }
}

function renderSegmentCell(rm: RenderManager, p: PlacedRect, isSelected: boolean): void {
    const segment = p.segment;
    const state = segment.getState();
    const title = segment.getTitle();
    const subtitle = segment.getSubtitle();
    const content = segment.getContent();

    rm.openStart("div", segment);
    rm.attr("data-tote-key", segment.getKey());
    rm.attr("tabindex", "-1");
    const accState: Record<string, unknown> = {
        role: "gridcell",
        colindex: p.visualCol,
        rowindex: p.visualRow,
    };
    if (p.columnSpan > 1) accState.colspan = p.columnSpan;
    if (p.rowSpan > 1) accState.rowspan = p.rowSpan;
    if (isSelected) accState.selected = true;
    const labelParts = [title, state].filter(Boolean);
    if (labelParts.length > 0) accState.label = labelParts.join(", ");
    rm.accessibilityState(segment, accState);
    rm.class("ui5MiscUtilToteSegment");
    if (state) rm.class(`ui5MiscUtilToteSegment--${state}`);
    if (isSelected) rm.class("ui5MiscUtilToteSegment--selected");
    rm.style("grid-column", `${p.visualCol} / span ${p.columnSpan}`);
    rm.style("grid-row", `${p.visualRow} / span ${p.rowSpan}`);
    rm.openEnd();

    if (content.length > 0) {
        for (const child of content) {
            rm.renderControl(child);
        }
    } else {
        if (title) {
            rm.openStart("span");
            rm.class("ui5MiscUtilToteSegment__title");
            rm.openEnd();
            rm.text(title);
            rm.close("span");
        }
        if (subtitle) {
            rm.openStart("span");
            rm.class("ui5MiscUtilToteSegment__subtitle");
            rm.openEnd();
            rm.text(subtitle);
            rm.close("span");
        }
    }

    rm.close("div");
}

function renderEmptyCell(rm: RenderManager, visualCol: number, visualRow: number): void {
    rm.openStart("div");
    rm.class("ui5MiscUtilToteSegment");
    rm.class("ui5MiscUtilToteSegment--empty");
    rm.accessibilityState({
        role: "gridcell",
        colindex: visualCol,
        rowindex: visualRow,
        disabled: true,
    });
    rm.style("grid-column", String(visualCol));
    rm.style("grid-row", String(visualRow));
    rm.openEnd();
    rm.close("div");
}

export default ToteRenderer;
```

- [ ] **Step 2: Add rendering tests for segment placement**

Append to `Tote.qunit.ts`:

```ts
QUnit.module("Tote - segment placement");

QUnit.test("single segment renders with correct grid-column/grid-row", (assert: Assert) => {
    const t = new Tote({
        columns: 2,
        rows: 2,
        segments: [new ToteSegment({ key: "A", logPos: 12, title: "A" })],
    });
    const dom = placeAndRender(t);
    const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.ok(cell);
    assert.strictEqual(cell.style.gridColumn, "2 / span 1");
    assert.strictEqual(cell.style.gridRow, "1 / span 1");
    t.destroy();
});

QUnit.test("span > 1 renders correct grid-column-span", (assert: Assert) => {
    const t = new Tote({
        columns: 2,
        rows: 2,
        segments: [
            new ToteSegment({ key: "A", logPos: 11, columnSpan: 2 }),
            new ToteSegment({ key: "B", logPos: 21 }),
            new ToteSegment({ key: "C", logPos: 22 }),
        ],
    });
    const dom = placeAndRender(t);
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.strictEqual(a.style.gridColumn, "1 / span 2");
    t.destroy();
});

QUnit.test("empty cells render as placeholders", (assert: Assert) => {
    const t = new Tote({
        columns: 2,
        rows: 2,
        segments: [new ToteSegment({ key: "A", logPos: 11 })],
    });
    const dom = placeAndRender(t);
    const empties = dom.querySelectorAll(".ui5MiscUtilToteSegment--empty");
    assert.strictEqual(empties.length, 3, "3 empty cells for a 2x2 with 1 segment");
    t.destroy();
});

QUnit.test("full cover leaves no empty cells", (assert: Assert) => {
    const t = new Tote({
        columns: 2,
        rows: 2,
        segments: [new ToteSegment({ key: "A", logPos: 11, columnSpan: 2, rowSpan: 2 })],
    });
    const dom = placeAndRender(t);
    const empties = dom.querySelectorAll(".ui5MiscUtilToteSegment--empty");
    assert.strictEqual(empties.length, 0);
    t.destroy();
});

QUnit.test("default title/subtitle render when content is empty", (assert: Assert) => {
    const t = new Tote({
        segments: [new ToteSegment({ key: "A", logPos: 11, title: "Hi", subtitle: "Sub" })],
    });
    const dom = placeAndRender(t);
    const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.strictEqual(cell.querySelector(".ui5MiscUtilToteSegment__title")?.textContent, "Hi");
    assert.strictEqual(cell.querySelector(".ui5MiscUtilToteSegment__subtitle")?.textContent, "Sub");
    t.destroy();
});

QUnit.test("state class is applied", (assert: Assert) => {
    const t = new Tote({
        segments: [new ToteSegment({ key: "A", logPos: 11, state: "warning" })],
    });
    const dom = placeAndRender(t);
    const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.ok(cell.classList.contains("ui5MiscUtilToteSegment--warning"));
    t.destroy();
});

QUnit.test("invalid logPos skips placement", (assert: Assert) => {
    const t = new Tote({
        segments: [
            new ToteSegment({ key: "bad", logPos: 0 }),
            new ToteSegment({ key: "ok", logPos: 11 }),
        ],
    });
    const dom = placeAndRender(t);
    assert.notOk(dom.querySelector('[data-tote-key="bad"]'), "bad segment not rendered");
    assert.ok(dom.querySelector('[data-tote-key="ok"]'), "good segment rendered");
    t.destroy();
});

QUnit.test("overflowing span is clamped", (assert: Assert) => {
    const t = new Tote({
        columns: 2,
        rows: 2,
        segments: [new ToteSegment({ key: "A", logPos: 12, columnSpan: 3 })],
    });
    const dom = placeAndRender(t);
    const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.strictEqual(cell.style.gridColumn, "2 / span 1", "clamped from 3 to 1");
    t.destroy();
});

QUnit.test("startCorner TopRight mirrors placement", (assert: Assert) => {
    const t = new Tote({
        columns: 2,
        rows: 2,
        startCorner: "TopRight",
        segments: [new ToteSegment({ key: "A", logPos: 11 })],
    });
    const dom = placeAndRender(t);
    const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.strictEqual(cell.style.gridColumn, "2 / span 1", "logPos 11 maps to visual col 2");
    assert.strictEqual(cell.style.gridRow, "1 / span 1");
    t.destroy();
});

QUnit.test("aria attributes on segment cell", (assert: Assert) => {
    const t = new Tote({
        columns: 3, rows: 2,
        segments: [new ToteSegment({ key: "A", logPos: 12, columnSpan: 2 })],
    });
    const dom = placeAndRender(t);
    const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.strictEqual(cell.getAttribute("role"), "gridcell");
    assert.strictEqual(cell.getAttribute("aria-colindex"), "2");
    assert.strictEqual(cell.getAttribute("aria-rowindex"), "1");
    assert.strictEqual(cell.getAttribute("aria-colspan"), "2");
    assert.notOk(cell.hasAttribute("aria-rowspan"), "rowspan omitted when 1");
    t.destroy();
});
```

- [ ] **Step 3: Run check + tests**

Run: `npm run check`
Run: `npm test`

- [ ] **Step 4: Commit**

```bash
git add packages/lib/src/gridvis/tote/ToteRenderer.ts \
        packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts
git commit -m "feat(tote): place segments by logPos with spans, start-corner, and empty placeholders"
```

---

### Task 6: Selection + `segmentPress` event

**Files:**
- Modify: `packages/lib/src/gridvis/tote/Tote.ts`
- Modify: `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts`

- [ ] **Step 1: Add click / tap + event firing + selection logic to `Tote.ts`**

Append to the `Tote` class (after `getSegments`):

```ts
    // ------------------------------------------------------------------
    // Selection and events
    // ------------------------------------------------------------------

    /**
     * Shared handler for click/tap/Enter/Space. Finds the segment under the
     * event target, fires `segmentPress` with the preventDefault-aware
     * payload, and updates `selectedKey` if the default is not prevented.
     */
    private _activateSegmentFromEvent(event: jQuery.Event): void {
        const target = event.target as HTMLElement | null;
        if (!target) return;
        const segmentEl = target.closest?.("[data-tote-key]") as HTMLElement | null;
        if (!segmentEl) return;
        const key = segmentEl.getAttribute("data-tote-key") ?? "";
        if (!key) return;
        const segment = this.getSegments().find((s) => s.getKey() === key);
        if (!segment) return;
        this._activateSegment(segment);
    }

    private _activateSegment(segment: ToteSegment): void {
        const key = segment.getKey();
        const previousSelectedKey = this.getSelectedKey();
        const selectionChanged = key !== previousSelectedKey;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const defaultPrevented = !(this as any).fireSegmentPress({
            segment,
            key,
            previousSelectedKey,
            selectionChanged,
        });

        if (!defaultPrevented && selectionChanged) {
            this.setProperty("selectedKey", key);
        }
    }

    ontap(event: jQuery.Event): void {
        this._activateSegmentFromEvent(event);
    }

    onsapenter(event: jQuery.Event): void {
        this._activateSegmentFromEvent(event);
    }

    onsapspace(event: jQuery.Event): void {
        event.preventDefault();
        this._activateSegmentFromEvent(event);
    }
```

Note: the `(this as any).fireSegmentPress` cast is deliberate. The generated `.gen.d.ts` types it, but `@ts-expect-error` risks drift if the generator output changes. The one-line cast is safer than a manual type shim (memory: `feedback_no_manual_type_shims.md`).

Actually: the `.gen.d.ts` should type `fireSegmentPress` as returning `boolean` (via `allowPreventDefault: true`). Re-generate interfaces before relying on this cast:

Run: `cd packages/lib && npm run generate-interfaces`

If the generator's output types `fireSegmentPress` correctly, remove the `any` cast:

```ts
const defaultPrevented = !this.fireSegmentPress({
    segment,
    key,
    previousSelectedKey,
    selectionChanged,
});
```

Inspect the regenerated `Tote.gen.d.ts` before choosing which form to keep.

- [ ] **Step 2: Add selection tests**

Append to `Tote.qunit.ts`:

```ts
QUnit.module("Tote - selection and events");

QUnit.test("segmentPress fires on click", (assert: Assert) => {
    const done = assert.async();
    const t = new Tote({
        segments: [new ToteSegment({ key: "A", logPos: 11 })],
    });
    t.attachSegmentPress((event) => {
        assert.strictEqual(event.getParameter("key"), "A");
        assert.strictEqual(event.getParameter("previousSelectedKey"), "");
        assert.true(event.getParameter("selectionChanged"));
        done();
    });
    const dom = placeAndRender(t);
    const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    cell.click();
    t.destroy();
});

QUnit.test("default action updates selectedKey", (assert: Assert) => {
    const t = new Tote({
        segments: [new ToteSegment({ key: "A", logPos: 11 })],
    });
    const dom = placeAndRender(t);
    (dom.querySelector('[data-tote-key="A"]') as HTMLElement).click();
    assert.strictEqual(t.getSelectedKey(), "A");
    t.destroy();
});

QUnit.test("preventDefault on segmentPress keeps selectedKey unchanged", (assert: Assert) => {
    const t = new Tote({
        selectedKey: "X",
        segments: [new ToteSegment({ key: "A", logPos: 11 })],
    });
    t.attachSegmentPress((event) => {
        event.preventDefault();
    });
    const dom = placeAndRender(t);
    (dom.querySelector('[data-tote-key="A"]') as HTMLElement).click();
    assert.strictEqual(t.getSelectedKey(), "X");
    t.destroy();
});

QUnit.test("clicking already-selected segment is a no-op on selectedKey and fires selectionChanged=false", (assert: Assert) => {
    const done = assert.async();
    const t = new Tote({
        selectedKey: "A",
        segments: [new ToteSegment({ key: "A", logPos: 11 })],
    });
    t.attachSegmentPress((event) => {
        assert.false(event.getParameter("selectionChanged"));
        assert.strictEqual(event.getParameter("previousSelectedKey"), "A");
        assert.strictEqual(t.getSelectedKey(), "A");
        done();
    });
    const dom = placeAndRender(t);
    (dom.querySelector('[data-tote-key="A"]') as HTMLElement).click();
    t.destroy();
});

QUnit.test("selected segment has --selected class and aria-selected=true", (assert: Assert) => {
    const t = new Tote({
        selectedKey: "A",
        segments: [
            new ToteSegment({ key: "A", logPos: 11 }),
            new ToteSegment({ key: "B", logPos: 12 }),
        ],
    });
    const dom = placeAndRender(t);
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    const b = dom.querySelector('[data-tote-key="B"]') as HTMLElement;
    assert.ok(a.classList.contains("ui5MiscUtilToteSegment--selected"));
    assert.strictEqual(a.getAttribute("aria-selected"), "true");
    assert.notOk(b.classList.contains("ui5MiscUtilToteSegment--selected"));
    t.destroy();
});

QUnit.test("selectedKey pointing to unknown segment is silent", (assert: Assert) => {
    const t = new Tote({
        selectedKey: "does-not-exist",
        segments: [new ToteSegment({ key: "A", logPos: 11 })],
    });
    const dom = placeAndRender(t);
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.notOk(a.classList.contains("ui5MiscUtilToteSegment--selected"));
    assert.strictEqual(t.getSelectedKey(), "does-not-exist", "stored value retained");
    t.destroy();
});
```

- [ ] **Step 3: Run check + tests**

Run: `npm run check`
Run: `npm test`

- [ ] **Step 4: Commit**

```bash
git add packages/lib/src/gridvis/tote/Tote.ts \
        packages/lib/src/gridvis/tote/Tote.gen.d.ts \
        packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts
git commit -m "feat(tote): segmentPress event with selectedKey two-way selection"
```

---

### Task 7: Keyboard: Tab, Home, End in visual reading order

**Files:**
- Modify: `packages/lib/src/gridvis/tote/Tote.ts`
- Modify: `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts`

- [ ] **Step 1: Compute and track "visual reading order" of segments**

Add to the `Tote` class:

```ts
    private _focusedItemIndex = 0;

    /**
     * Returns segments ordered by visual reading position (left-to-right,
     * top-to-bottom after `startCorner` is applied). Used for Tab / Home /
     * End focus targeting.
     */
    private _segmentsInReadingOrder(): ToteSegment[] {
        const columns = this.getColumns();
        const rows = this.getRows();
        const startCorner = this.getStartCorner();

        const withVisual = this.getSegments()
            .map((segment) => {
                const coords = parseLogPos(segment.getLogPos());
                if (!coords) return null;
                const visual = applyStartCorner(
                    coords.row,
                    coords.col,
                    columns,
                    rows,
                    startCorner,
                );
                return { segment, visualRow: visual.row, visualCol: visual.col };
            })
            .filter((v): v is { segment: ToteSegment; visualRow: number; visualCol: number } => v !== null);

        withVisual.sort((a, b) => {
            if (a.visualRow !== b.visualRow) return a.visualRow - b.visualRow;
            return a.visualCol - b.visualCol;
        });

        return withVisual.map((v) => v.segment);
    }

    private _focusItem(index: number): void {
        const ordered = this._segmentsInReadingOrder();
        if (index < 0 || index >= ordered.length) return;
        this._focusedItemIndex = index;
        const dom = ordered[index].getDomRef() as HTMLElement | null;
        if (dom) dom.focus();
    }

    onsaphome(event: jQuery.Event): void {
        event.preventDefault();
        this._focusItem(0);
    }

    onsapend(event: jQuery.Event): void {
        event.preventDefault();
        const ordered = this._segmentsInReadingOrder();
        this._focusItem(ordered.length - 1);
    }
```

Add imports at the top of `Tote.ts`:

```ts
import { applyStartCorner, parseLogPos } from "./ToteGridHelper";
```

- [ ] **Step 2: Wire `ItemNavigation` DOM refs in `onAfterRendering`**

Append `onAfterRendering` to `Tote.ts`:

```ts
    onAfterRendering(): void {
        if (!this._itemNavigation) return;
        const domRef = this.getDomRef() as HTMLElement | null;
        if (!domRef) return;
        const ordered = this._segmentsInReadingOrder();
        const itemDomRefs = ordered
            .map((s) => s.getDomRef() as HTMLElement | null)
            .filter((x): x is HTMLElement => x !== null);
        itemDomRefs.forEach((el) => el.setAttribute("tabindex", "-1"));
        if (itemDomRefs.length > 0) {
            itemDomRefs[Math.min(this._focusedItemIndex, itemDomRefs.length - 1)].setAttribute(
                "tabindex",
                "0",
            );
        }
        this._itemNavigation.setRootDomRef(domRef);
        this._itemNavigation.setItemDomRefs(itemDomRefs);
        this._itemNavigation.setColumns(this.getColumns(), false);
    }
```

- [ ] **Step 3: Add Tab/Home/End tests**

Append to `Tote.qunit.ts`:

```ts
QUnit.module("Tote - keyboard Tab / Home / End");

function keydown(el: HTMLElement, code: string): void {
    el.dispatchEvent(
        new KeyboardEvent("keydown", { key: code, code, bubbles: true, cancelable: true }),
    );
}

QUnit.test("first segment has tabindex=0, others tabindex=-1", (assert: Assert) => {
    const t = new Tote({
        segments: [
            new ToteSegment({ key: "A", logPos: 11 }),
            new ToteSegment({ key: "B", logPos: 12 }),
        ],
    });
    const dom = placeAndRender(t);
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    const b = dom.querySelector('[data-tote-key="B"]') as HTMLElement;
    assert.strictEqual(a.getAttribute("tabindex"), "0");
    assert.strictEqual(b.getAttribute("tabindex"), "-1");
    t.destroy();
});

QUnit.test("visual reading order respects startCorner TopRight", (assert: Assert) => {
    const t = new Tote({
        startCorner: "TopRight",
        segments: [
            new ToteSegment({ key: "A", logPos: 11 }), // visually top-right
            new ToteSegment({ key: "B", logPos: 12 }), // visually top-left
        ],
    });
    const dom = placeAndRender(t);
    const b = dom.querySelector('[data-tote-key="B"]') as HTMLElement;
    assert.strictEqual(b.getAttribute("tabindex"), "0", "visual top-left gets focus");
    t.destroy();
});

QUnit.test("Home focuses first in reading order", (assert: Assert) => {
    const t = new Tote({
        segments: [
            new ToteSegment({ key: "A", logPos: 11 }),
            new ToteSegment({ key: "B", logPos: 12 }),
        ],
    });
    const dom = placeAndRender(t);
    const b = dom.querySelector('[data-tote-key="B"]') as HTMLElement;
    b.focus();
    keydown(b, "Home");
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    assert.strictEqual(document.activeElement, a);
    t.destroy();
});

QUnit.test("End focuses last in reading order", (assert: Assert) => {
    const t = new Tote({
        segments: [
            new ToteSegment({ key: "A", logPos: 11 }),
            new ToteSegment({ key: "B", logPos: 12 }),
        ],
    });
    const dom = placeAndRender(t);
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    a.focus();
    keydown(a, "End");
    const b = dom.querySelector('[data-tote-key="B"]') as HTMLElement;
    assert.strictEqual(document.activeElement, b);
    t.destroy();
});
```

- [ ] **Step 4: Run check + tests**

Run: `npm run check`
Run: `npm test`

- [ ] **Step 5: Commit**

```bash
git add packages/lib/src/gridvis/tote/Tote.ts \
        packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts
git commit -m "feat(tote): Tab/Home/End keyboard focus in visual reading order"
```

---

### Task 8: Keyboard: arrow-key spatial navigation

**Files:**
- Modify: `packages/lib/src/gridvis/tote/Tote.ts`
- Modify: `packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts`

- [ ] **Step 1: Implement arrow handlers**

Append to the `Tote` class:

```ts
    private _findFocusedSegment(): ToteSegment | null {
        const active = document.activeElement as HTMLElement | null;
        if (!active) return null;
        const segmentEl = active.closest?.("[data-tote-key]") as HTMLElement | null;
        if (!segmentEl) return null;
        const key = segmentEl.getAttribute("data-tote-key") ?? "";
        return this.getSegments().find((s) => s.getKey() === key) ?? null;
    }

    private _visualRect(segment: ToteSegment): {
        col: number;
        row: number;
        columnSpan: number;
        rowSpan: number;
    } | null {
        const coords = parseLogPos(segment.getLogPos());
        if (!coords) return null;
        const columns = this.getColumns();
        const rows = this.getRows();
        const startCorner = this.getStartCorner();
        const { columnSpan, rowSpan } = clampSpan(
            coords.col,
            coords.row,
            segment.getColumnSpan(),
            segment.getRowSpan(),
            columns,
            rows,
        );
        const visual = applyStartCorner(coords.row, coords.col, columns, rows, startCorner);
        let visualCol = visual.col;
        let visualRow = visual.row;
        if (startCorner === "TopRight" || startCorner === "BottomRight") {
            visualCol = visualCol - columnSpan + 1;
        }
        if (startCorner === "BottomLeft" || startCorner === "BottomRight") {
            visualRow = visualRow - rowSpan + 1;
        }
        return { col: visualCol, row: visualRow, columnSpan, rowSpan };
    }

    private _navigateSpatial(direction: "up" | "down" | "left" | "right"): void {
        const current = this._findFocusedSegment();
        if (!current) return;
        const currentRect = this._visualRect(current);
        if (!currentRect) return;

        const candidates = this.getSegments()
            .filter((s) => s !== current)
            .map((s) => ({ segment: s, rect: this._visualRect(s) }))
            .filter(
                (c): c is { segment: ToteSegment; rect: NonNullable<ReturnType<Tote["_visualRect"]>> } =>
                    c.rect !== null,
            );

        const rowOverlap = (a: { row: number; rowSpan: number }, b: { row: number; rowSpan: number }) =>
            a.row < b.row + b.rowSpan && b.row < a.row + a.rowSpan;
        const colOverlap = (a: { col: number; columnSpan: number }, b: { col: number; columnSpan: number }) =>
            a.col < b.col + b.columnSpan && b.col < a.col + a.columnSpan;

        let filtered: typeof candidates;
        if (direction === "right") {
            filtered = candidates.filter(
                (c) =>
                    c.rect.col >= currentRect.col + currentRect.columnSpan &&
                    rowOverlap(c.rect, currentRect),
            );
            filtered.sort(
                (a, b) =>
                    a.rect.col - b.rect.col ||
                    a.rect.row - b.rect.row ||
                    a.segment.getLogPos() - b.segment.getLogPos(),
            );
        } else if (direction === "left") {
            filtered = candidates.filter(
                (c) =>
                    c.rect.col + c.rect.columnSpan <= currentRect.col &&
                    rowOverlap(c.rect, currentRect),
            );
            filtered.sort(
                (a, b) =>
                    b.rect.col + b.rect.columnSpan - (a.rect.col + a.rect.columnSpan) ||
                    a.rect.row - b.rect.row ||
                    a.segment.getLogPos() - b.segment.getLogPos(),
            );
        } else if (direction === "down") {
            filtered = candidates.filter(
                (c) =>
                    c.rect.row >= currentRect.row + currentRect.rowSpan &&
                    colOverlap(c.rect, currentRect),
            );
            filtered.sort(
                (a, b) =>
                    a.rect.row - b.rect.row ||
                    a.rect.col - b.rect.col ||
                    a.segment.getLogPos() - b.segment.getLogPos(),
            );
        } else {
            // up
            filtered = candidates.filter(
                (c) =>
                    c.rect.row + c.rect.rowSpan <= currentRect.row &&
                    colOverlap(c.rect, currentRect),
            );
            filtered.sort(
                (a, b) =>
                    b.rect.row + b.rect.rowSpan - (a.rect.row + a.rect.rowSpan) ||
                    a.rect.col - b.rect.col ||
                    a.segment.getLogPos() - b.segment.getLogPos(),
            );
        }

        const target = filtered[0];
        if (!target) return;
        const ordered = this._segmentsInReadingOrder();
        const targetIndex = ordered.indexOf(target.segment);
        if (targetIndex >= 0) this._focusItem(targetIndex);
    }

    onsapnext(event: jQuery.Event): void {
        event.preventDefault();
        const key = (event as unknown as { keyCode?: number }).keyCode;
        // ItemNavigation dispatches onsapnext for both ArrowRight and ArrowDown;
        // inspect key/keyCode to route correctly.
        const code = (event.originalEvent as KeyboardEvent | undefined)?.key;
        if (code === "ArrowDown") this._navigateSpatial("down");
        else this._navigateSpatial("right");
    }

    onsapprevious(event: jQuery.Event): void {
        event.preventDefault();
        const code = (event.originalEvent as KeyboardEvent | undefined)?.key;
        if (code === "ArrowUp") this._navigateSpatial("up");
        else this._navigateSpatial("left");
    }
```

Add `clampSpan` to the existing `ToteGridHelper` import in `Tote.ts`:

```ts
import { applyStartCorner, clampSpan, parseLogPos } from "./ToteGridHelper";
```

- [ ] **Step 2: Tests**

Append to `Tote.qunit.ts`:

```ts
QUnit.module("Tote - keyboard arrows");

QUnit.test("ArrowRight moves focus to next segment in same row", (assert: Assert) => {
    const t = new Tote({
        segments: [
            new ToteSegment({ key: "A", logPos: 11 }),
            new ToteSegment({ key: "B", logPos: 12 }),
        ],
    });
    const dom = placeAndRender(t);
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    a.focus();
    keydown(a, "ArrowRight");
    const b = dom.querySelector('[data-tote-key="B"]') as HTMLElement;
    assert.strictEqual(document.activeElement, b);
    t.destroy();
});

QUnit.test("ArrowDown from spanning top row lands on column-aligned bottom segment", (assert: Assert) => {
    const t = new Tote({
        columns: 2, rows: 2,
        segments: [
            new ToteSegment({ key: "top", logPos: 11, columnSpan: 2 }),
            new ToteSegment({ key: "bl", logPos: 21 }),
            new ToteSegment({ key: "br", logPos: 22 }),
        ],
    });
    const dom = placeAndRender(t);
    const top = dom.querySelector('[data-tote-key="top"]') as HTMLElement;
    top.focus();
    keydown(top, "ArrowDown");
    // Tie-broken by smaller col first.
    const bl = dom.querySelector('[data-tote-key="bl"]') as HTMLElement;
    assert.strictEqual(document.activeElement, bl);
    t.destroy();
});

QUnit.test("ArrowRight at end of row does not move focus", (assert: Assert) => {
    const t = new Tote({
        segments: [new ToteSegment({ key: "A", logPos: 12 })],
    });
    const dom = placeAndRender(t);
    const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
    a.focus();
    keydown(a, "ArrowRight");
    assert.strictEqual(document.activeElement, a);
    t.destroy();
});
```

- [ ] **Step 3: Run check + tests**

Run: `npm run check`
Run: `npm test`

- [ ] **Step 4: Commit**

```bash
git add packages/lib/src/gridvis/tote/Tote.ts \
        packages/lib/test/qunit/gridvis/tote/Tote.qunit.ts
git commit -m "feat(tote): arrow-key spatial navigation respecting spans and startCorner"
```

---

### Task 9: CSS / theming

**Files:**
- Create: `packages/lib/src/gridvis/tote/themes/base/Tote.less`
- Create: `packages/lib/src/gridvis/tote/themes/base/library.source.less`
- Create: `packages/lib/src/gridvis/tote/themes/sap_horizon/library.source.less`

- [ ] **Step 1: Copy the structural conventions from `binvis/themes/`**

Read `packages/lib/src/gridvis/binvis/themes/base/library.source.less` and
`packages/lib/src/gridvis/binvis/themes/sap_horizon/library.source.less`. Mirror
their top-of-file comments and import structure under `tote/themes/`.

- [ ] **Step 2: Write `tote/themes/base/library.source.less`**

Likely just re-exports `Tote.less`:

```less
@import "Tote.less";
```

Exact content should mirror the binvis equivalent (copy it, rename the import).

- [ ] **Step 3: Write `tote/themes/sap_horizon/library.source.less`**

Mirror the binvis sap_horizon equivalent verbatim with `Tote` in place of `BinVis`.

- [ ] **Step 4: Write `tote/themes/base/Tote.less`**

```less
// Consumers override these defaults via manifest.json > sap.ui5.resources.css;
// see Tablar.less for the rationale and for the theme-token / 1.127 baseline
// notes. Theme tokens are referenced as CSS custom properties (var(--sapX))
// rather than LESS variables (@sapX).

.ui5MiscUtilTote {
    border: 2px solid var(--sapTile_BorderColor);
    background: var(--sapTile_Background);
    box-sizing: border-box;
    padding: var(--ui5MiscUtilTote-padding, 0.5rem);
    display: flex;
    flex-direction: column;
    gap: var(--ui5MiscUtilTote-gap, 0.25rem);
}

.ui5MiscUtilTote__header {
    padding: var(--ui5MiscUtilTote-headerPadding, 0.25rem);
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
}

.ui5MiscUtilTote__title {
    font-weight: bold;
    font-size: 1rem;
    color: var(--sapTitleColor);
}

.ui5MiscUtilTote__subtitle {
    font-size: 0.875rem;
    color: var(--sapContent_LabelColor);
}

.ui5MiscUtilTote__grid {
    gap: var(--ui5MiscUtilTote-gap, 0.25rem);
    flex: 1 1 auto;
}

.ui5MiscUtilToteSegment {
    border: 1px solid var(--sapTile_BorderColor);
    padding: var(--ui5MiscUtilToteSegment-padding, 0.25rem);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    cursor: pointer;
    outline-offset: -2px;
}

.ui5MiscUtilToteSegment:focus-visible {
    outline: 2px solid var(--sapContent_FocusColor);
}

.ui5MiscUtilToteSegment--empty {
    cursor: default;
    opacity: 0.5;
}

.ui5MiscUtilToteSegment--selected {
    outline: 2px solid var(--sapSelectedColor);
    outline-offset: -2px;
}

.ui5MiscUtilToteSegment--success {
    border-color: var(--sapSuccessBorderColor);
    background: var(--sapSuccessBackground);
}

.ui5MiscUtilToteSegment--error {
    border-color: var(--sapErrorBorderColor);
    background: var(--sapErrorBackground);
}

.ui5MiscUtilToteSegment--warning {
    border-color: var(--sapWarningBorderColor);
    background: var(--sapWarningBackground);
}

.ui5MiscUtilToteSegment--information {
    border-color: var(--sapInformationBorderColor);
    background: var(--sapInformationBackground);
}

.ui5MiscUtilToteSegment__title {
    font-weight: 500;
    font-size: 0.875rem;
}

.ui5MiscUtilToteSegment__subtitle {
    font-size: 0.75rem;
    color: var(--sapContent_LabelColor);
}
```

- [ ] **Step 5: Build and run tests**

Run: `npm run build` (from repo root)
Expected: LESS compiles, library-preload includes the new CSS.

Run: `npm test`
Expected: all tests still pass.

- [ ] **Step 6: Commit**

```bash
git add packages/lib/src/gridvis/tote/themes/
git commit -m "feat(tote): base LESS with ValueState defaults and selection indicator"
```

---

### Task 10: Demo app: rename + generic variant

**Files:**
- Create: `packages/demo-app/webapp/view/GridvisTote.view.xml`
- Create: `packages/demo-app/webapp/controller/GridvisTote.controller.ts`
- Modify: `packages/demo-app/webapp/manifest.json`
- Modify: `packages/demo-app/webapp/i18n/i18n.properties`, `i18n_en.properties`, `i18n_de.properties`
- Modify (if master-list view is XML-driven): the master navigation view and/or App controller

- [ ] **Step 1: Read the current demo for reference**

Read `packages/demo-app/webapp/view/GridvisBinVis.view.xml` and `packages/demo-app/webapp/controller/GridvisBinVis.controller.ts` to capture:
- Router target name and route path for the current BinVis demo.
- i18n keys referenced.
- Master-navigation entry (check `packages/demo-app/webapp/view/App.view.xml` or wherever the master list lives).

- [ ] **Step 2: Write `GridvisTote.view.xml` with the generic variant**

```xml
<mvc:View controllerName="demo.util.app.controller.GridvisTote"
    xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"
    xmlns:core="sap.ui.core"
    xmlns:tote="ui5.misc.util.gridvis.tote"
    core:require="{ lib: 'ui5/misc/util/library' }">
    <Page id="tote-page" title="{i18n>tote.pageTitle}" showNavButton="true" navButtonPress=".onNavBack">
        <content>
            <VBox class="sapUiSmallMargin">
                <Title text="{i18n>tote.genericTitle}" level="H3" class="sapUiSmallMarginBottom" />

                <Panel headerText="{i18n>tote.configurationHeader}" class="sapUiSmallMarginBottom">
                    <VBox class="sapUiSmallMargin">
                        <HBox alignItems="Center" class="sapUiSmallMarginBottom">
                            <VBox class="sapUiSmallMarginEnd">
                                <Label text="Columns" labelFor="toteColsInput" />
                                <StepInput id="toteColsInput" value="{playground>/columns}" min="1" max="9" step="1" />
                            </VBox>
                            <VBox class="sapUiSmallMarginEnd">
                                <Label text="Rows" labelFor="toteRowsInput" />
                                <StepInput id="toteRowsInput" value="{playground>/rows}" min="1" max="9" step="1" />
                            </VBox>
                            <VBox class="sapUiSmallMarginEnd">
                                <Label text="Start Corner" labelFor="toteStartCornerSelect" />
                                <Select id="toteStartCornerSelect" selectedKey="{playground>/startCorner}">
                                    <items>
                                        <core:Item key="{:= lib.StartCorner.TopLeft}" text="Top Left" />
                                        <core:Item key="{:= lib.StartCorner.TopRight}" text="Top Right" />
                                        <core:Item key="{:= lib.StartCorner.BottomLeft}" text="Bottom Left" />
                                        <core:Item key="{:= lib.StartCorner.BottomRight}" text="Bottom Right" />
                                    </items>
                                </Select>
                            </VBox>
                        </HBox>
                        <Button text="{i18n>tote.generateButton}" press=".onGenerateGrid" type="Emphasized" />
                    </VBox>
                </Panel>

                <tote:Tote id="demo-tote-generic"
                    huident="{playground>/huident}"
                    title="{playground>/title}"
                    columns="{playground>/columns}"
                    rows="{playground>/rows}"
                    startCorner="{playground>/startCorner}"
                    selectedKey="{playground>/selectedKey}"
                    segmentPress=".onSegmentPress"
                    segments="{tote>/segments}">
                    <tote:ToteSegment
                        key="{tote>key}"
                        logPos="{tote>logPos}"
                        columnSpan="{tote>columnSpan}"
                        rowSpan="{tote>rowSpan}"
                        title="{tote>title}"
                        subtitle="{tote>subtitle}"
                        state="{tote>state}" />
                </tote:Tote>

                <!-- EWM variant added in Task 11 -->

                <core:Fragment fragmentName="demo.util.app.fragment.KeyboardShortcuts" type="XML" />
                <core:Fragment fragmentName="demo.util.app.fragment.EventLog" type="XML" />
            </VBox>
        </content>
    </Page>
</mvc:View>
```

- [ ] **Step 3: Write `GridvisTote.controller.ts` with generic handlers**

```ts
import Controller from "sap/ui/core/mvc/Controller";
import JSONModel from "sap/ui/model/json/JSONModel";
import type Event from "sap/ui/base/Event";
// Import BaseController or similar if the project's existing controllers extend one.
// See GridvisBinVis.controller.ts for the pattern; replicate that import.

/**
 * Controller for the Tote demo page. Ships two variants on one view:
 * a generic playground (this file's primary scope) and an EWM-flavoured
 * variant added in Task 11.
 */
export default class GridvisToteController extends Controller {
    override onInit(): void {
        const playground = new JSONModel({
            huident: "HU-001",
            title: "",
            columns: 2,
            rows: 2,
            startCorner: "TopLeft",
            selectedKey: "",
        });
        this.getView()?.setModel(playground, "playground");

        const toteModel = new JSONModel({
            segments: [
                { key: "A", logPos: 11, columnSpan: 1, rowSpan: 1, title: "A", state: "success" },
                { key: "B", logPos: 12, columnSpan: 1, rowSpan: 1, title: "B", state: "" },
                { key: "C", logPos: 21, columnSpan: 1, rowSpan: 1, title: "C", state: "warning" },
                { key: "D", logPos: 22, columnSpan: 1, rowSpan: 1, title: "D", state: "" },
            ],
        });
        this.getView()?.setModel(toteModel, "tote");
    }

    onNavBack(): void {
        // Replicate whatever pattern the existing BinVis controller uses
        // (typically history.back() or a router nav-back helper).
        window.history.back();
    }

    onGenerateGrid(): void {
        const playground = this.getView()?.getModel("playground") as JSONModel;
        const { columns, rows } = playground.getData() as { columns: number; rows: number };
        const segments: Array<Record<string, unknown>> = [];
        for (let r = 1; r <= rows; r++) {
            for (let c = 1; c <= columns; c++) {
                segments.push({
                    key: `${r}-${c}`,
                    logPos: r * 10 + c,
                    columnSpan: 1,
                    rowSpan: 1,
                    title: `${r}-${c}`,
                    state: "",
                });
            }
        }
        const toteModel = this.getView()?.getModel("tote") as JSONModel;
        toteModel.setProperty("/segments", segments);
    }

    onSegmentPress(event: Event): void {
        const segment = event.getParameter("segment") as unknown;
        const key = event.getParameter("key") as string;
        const selectionChanged = event.getParameter("selectionChanged") as boolean;
        // Route to the existing event-log fragment if the controller already
        // integrates with it in GridvisBinVis.controller.ts; copy that
        // logging helper verbatim.
        // eslint-disable-next-line no-console
        console.log("Tote segmentPress", { key, selectionChanged, segment });
    }
}
```

Copy the exact BaseController extension + event-log integration patterns from `GridvisBinVis.controller.ts` before replacing the body. The structure above is a placeholder for what needs verification at implementation time.

- [ ] **Step 4: Update `manifest.json` routes/targets/i18n**

In `packages/demo-app/webapp/manifest.json`, find the `sap.ui5.routing.routes` and `sap.ui5.routing.targets` entries that reference BinVis. Rename:

- Route pattern `gridvisBinVis` → `gridvisTote`.
- Target name `gridvisBinVis` → `gridvisTote`.
- Target `viewName` → `demo.util.app.view.GridvisTote`.
- Any i18n `title`/`pageTitle` keys → `tote.*`.

Leave the BinVis route/target in place for now; Task 13 removes it.

- [ ] **Step 5: Add i18n keys in all three `.properties` files**

Keys to add (pick wording that fits the existing style; examples are lowercase-kebab for consistency with existing keys):

```properties
tote.pageTitle=Tote Demo
tote.genericTitle=Tote (generic variant)
tote.ewmTitle=Tote (EWM-flavoured variant)
tote.configurationHeader=Configuration
tote.generateButton=Generate Grid
tote.pickTargetButton=Simulate EWM pick target
```

Add German translations in `i18n_de.properties` (translate the English strings).

- [ ] **Step 6: Update master-list navigation entry**

Inspect `packages/demo-app/webapp/view/App.view.xml` or the equivalent. Rename the BinVis entry's text and nav target to `gridvisTote` / "Tote Demo". Leave the old BinVis entry; Task 13 removes it.

- [ ] **Step 7: Run demo**

Run: `npm start` (from repo root, serves the demo app).
Navigate to the Tote route. Verify:
- The generic variant renders a 2x2 grid with 4 labelled segments (A, B, C, D).
- Changing columns / rows and clicking "Generate Grid" regenerates the grid.
- Selecting segments highlights them; console logs show the press payload.
- No console errors.

- [ ] **Step 8: Commit**

```bash
git add packages/demo-app/webapp/view/GridvisTote.view.xml \
        packages/demo-app/webapp/controller/GridvisTote.controller.ts \
        packages/demo-app/webapp/manifest.json \
        packages/demo-app/webapp/i18n/ \
        packages/demo-app/webapp/view/App.view.xml
git commit -m "feat(demo): add Tote demo page with generic variant"
```

---

### Task 11: Demo app: EWM-flavoured variant + content fragment

**Files:**
- Modify: `packages/demo-app/webapp/view/GridvisTote.view.xml` (add second section)
- Modify: `packages/demo-app/webapp/controller/GridvisTote.controller.ts` (add EWM model + simulate-pick handler)
- Create: `packages/demo-app/webapp/fragment/ToteSegmentMaterialContent.fragment.xml`

- [ ] **Step 1: Write the material-content fragment**

```xml
<core:FragmentDefinition
    xmlns:core="sap.ui.core"
    xmlns="sap.m">
    <VBox class="sapUiTinyMargin">
        <Title text="{ewm>matnr}" level="H6" />
        <Text text="{ewm>description}" maxLines="1" />
        <HBox justifyContent="SpaceBetween" class="sapUiTinyMarginTop">
            <Text text="{ewm>batch}" />
            <Text text="{ewm>quantity} {ewm>uom}" />
        </HBox>
        <Text text="SLED: {ewm>sled}" class="sapUiTinyMarginTop" />
    </VBox>
</core:FragmentDefinition>
```

- [ ] **Step 2: Add the EWM section to the view**

Just above the two closing fragments (`<core:Fragment fragmentName="demo.util.app.fragment.KeyboardShortcuts" ...`), insert:

```xml
<Title text="{i18n>tote.ewmTitle}" level="H3" class="sapUiSmallMarginTop sapUiSmallMarginBottom" />

<HBox class="sapUiSmallMarginBottom">
    <Button text="{i18n>tote.pickTargetButton}" press=".onSimulatePickTarget" type="Accept" />
</HBox>

<tote:Tote id="demo-tote-ewm"
    huident="{ewm>/huident}"
    columns="{ewm>/columns}"
    rows="{ewm>/rows}"
    selectedKey="{ewm>/selectedKey}"
    segmentPress=".onSegmentPress"
    segments="{ewm>/segments}">
    <tote:ToteSegment
        key="{ewm>huident}"
        logPos="{ewm>logPos}"
        columnSpan="{ewm>columnSpan}"
        rowSpan="{ewm>rowSpan}"
        state="{ewm>state}">
        <tote:content>
            <core:Fragment fragmentName="demo.util.app.fragment.ToteSegmentMaterialContent" type="XML" />
        </tote:content>
    </tote:ToteSegment>
</tote:Tote>
```

- [ ] **Step 3: Add the EWM model and simulate-pick handler to the controller**

Append inside `GridvisToteController`:

```ts
    private _ewmSegments = [
        {
            huident: "HU-A1",
            logPos: 11,
            columnSpan: 2,
            rowSpan: 1,
            state: "",
            matnr: "MAT-100",
            description: "Component body",
            batch: "B-0042",
            quantity: 20,
            uom: "EA",
            sled: "2026-08-01",
        },
        {
            huident: "HU-B1",
            logPos: 21,
            columnSpan: 1,
            rowSpan: 1,
            state: "warning",
            matnr: "MAT-101",
            description: "Seal ring",
            batch: "B-0043",
            quantity: 100,
            uom: "EA",
            sled: "2026-06-15",
        },
        {
            huident: "HU-B2",
            logPos: 22,
            columnSpan: 1,
            rowSpan: 1,
            state: "",
            matnr: "MAT-102",
            description: "Bolt set",
            batch: "B-0043",
            quantity: 50,
            uom: "EA",
            sled: "2026-09-10",
        },
    ];

    private _setupEwmModel(): void {
        const ewm = new JSONModel({
            huident: "HU-TOP-001",
            columns: 2,
            rows: 2,
            selectedKey: "",
            segments: this._ewmSegments,
        });
        this.getView()?.setModel(ewm, "ewm");
    }

    onSimulatePickTarget(): void {
        const ewm = this.getView()?.getModel("ewm") as JSONModel;
        const keys = this._ewmSegments.map((s) => s.huident);
        const current = ewm.getProperty("/selectedKey") as string;
        const next = keys[(keys.indexOf(current) + 1) % keys.length];
        ewm.setProperty("/selectedKey", next);
    }
```

Also call `this._setupEwmModel()` at the end of `onInit()`.

- [ ] **Step 4: Run and verify**

Run: `npm start`
Open the Tote route. Verify:
- The EWM section renders 3 segments: HU-A1 (top row, spanned), HU-B1 (bottom-left), HU-B2 (bottom-right).
- Each segment shows matnr, description, batch, qty, and SLED via the fragment.
- Clicking "Simulate EWM pick target" cycles the highlight across the 3 segments.
- No console errors.

- [ ] **Step 5: Run full check and test**

Run: `npm run check` (ensures the new XML + controller compile cleanly).
Run: `npm test` (library tests still pass).

- [ ] **Step 6: Commit**

```bash
git add packages/demo-app/webapp/view/GridvisTote.view.xml \
        packages/demo-app/webapp/controller/GridvisTote.controller.ts \
        packages/demo-app/webapp/fragment/ToteSegmentMaterialContent.fragment.xml
git commit -m "feat(demo): add EWM-flavoured Tote variant with material content fragment"
```

---

### Task 12: Remove BinVis (library + tests + demo)

**Files:**
- Delete: `packages/lib/src/gridvis/binvis/` (entire directory)
- Delete: `packages/lib/test/qunit/gridvis/binvis/` (entire directory)
- Delete: `packages/demo-app/webapp/view/GridvisBinVis.view.xml`
- Delete: `packages/demo-app/webapp/controller/GridvisBinVis.controller.ts`
- Modify: `packages/lib/src/library.ts` (drop BinVis / BinVisSegment / binvis enum registrations)
- Modify: `packages/lib/test/qunit/testsuite.qunit.ts` (remove binvis entries)
- Modify: `packages/lib/test/wdio-qunit.conf.ts` (remove binvis entries)
- Modify: `packages/demo-app/webapp/manifest.json` (remove binvis route/target, drop obsolete i18n keys)
- Modify: `packages/demo-app/webapp/i18n/i18n*.properties` (remove binvis.* keys)
- Modify: `packages/demo-app/webapp/view/App.view.xml` (remove BinVis nav entry)

- [ ] **Step 1: Delete the source directory**

```bash
rm -r packages/lib/src/gridvis/binvis
```

- [ ] **Step 2: Delete the tests**

```bash
rm -r packages/lib/test/qunit/gridvis/binvis
```

- [ ] **Step 3: Remove entries from the two test-name arrays**

In `packages/lib/test/qunit/testsuite.qunit.ts`: delete the two `gridvis/binvis/*` entries.
In `packages/lib/test/wdio-qunit.conf.ts`: delete `"gridvis/binvis/BinVis"` and `"gridvis/binvis/BinVisSegment"` from the `tests` array.

- [ ] **Step 4: Clean up `library.ts`**

Edit `packages/lib/src/library.ts`:

- From the `types` array, remove `"ui5.misc.util.gridvis.binvis.StartCorner"` and `"ui5.misc.util.gridvis.binvis.FillOrder"`.
- From the `controls` array, remove `"ui5.misc.util.gridvis.binvis.BinVis"`.
- From the `elements` array, remove `"ui5.misc.util.gridvis.binvis.BinVisSegment"`.
- Delete the old `const StartCorner = { ... }` block and the `DataType.registerEnum("ui5.misc.util.gridvis.binvis.StartCorner", ...)` call (the tote-scoped block added in Task 3 Step 5 remains).
- Delete the `const FillOrder = { ... }` block and its `thisLib.FillOrder = FillOrder;` + `DataType.registerEnum(...)` calls.
- Rename the tote-scoped `ToteStartCorner` local variable to `StartCorner` for readability (cosmetic; matches pre-rename naming).

- [ ] **Step 5: Remove demo BinVis files**

```bash
rm packages/demo-app/webapp/view/GridvisBinVis.view.xml
rm packages/demo-app/webapp/controller/GridvisBinVis.controller.ts
```

- [ ] **Step 6: Drop the BinVis nav entry, route, and i18n keys**

- In `packages/demo-app/webapp/view/App.view.xml` (or wherever the master nav lives): remove the BinVis navigation entry.
- In `packages/demo-app/webapp/manifest.json`: remove the `gridvisBinVis` route and its target.
- In each `i18n*.properties`: remove any `binvis.*` keys.

- [ ] **Step 7: Run check + tests + demo**

Run: `npm run check`
Run: `npm test` (all remaining tests pass, binvis test files are gone, no stale references).
Run: `npm start` and confirm the demo app loads with only the Tote entry (no BinVis entry, no broken routes).

- [ ] **Step 8: Commit**

```bash
git add -u  # stages deletions and modifications
git commit -m "refactor(gridvis): remove BinVis in favour of Tote"
```

---

### Task 13: README: rewrite `gridvis/binvis` section as `gridvis/tote`

**Files:**
- Modify: `packages/lib/README.md`

- [ ] **Step 1: Read the current gridvis/binvis section (lines 981-1031) and `gridvis/dynamicgrid` section (lines 431-565) for structural guidance**

- [ ] **Step 2: Replace the gridvis/binvis section with the full gridvis/tote section**

Delete lines 981-1031 (the existing `### gridvis/binvis` section). Insert in its place the new `### gridvis/tote` section. The section's subsections, in order:

- `### gridvis/tote` (one-paragraph intro + pointer to `Choosing a gridvis control`).
- `#### When to use it`: bullets on pick-to-tote, put-to-tote, supervisor dashboards.
- `#### Domain context`: handling unit, tote-as-HU, LogPos, storage-bin-vs-tote naming clash, picking / putaway / packing, EWM-term-to-property mapping. Content verbatim from the spec's `Documentation → Domain context` subsection.
- `#### Data flow`: three binding shapes copied from the spec's `Consumer binding patterns` section.
- `#### Quick-start`: minimal XML example (2x2 with 4 segments).
- `#### Control API: Tote`: property / aggregation / association / event tables (copy from the spec).
- `#### Segment API: ToteSegment`: property / aggregation tables.
- `#### Enum: StartCorner`: values and semantics.
- `#### Selection and events`: `selectedKey` two-way contract, press event payload, preventDefault, late-binding silence rule.
- `#### Keyboard and ARIA`: key list, ARIA roles, note on `ItemNavigation` subclass pattern for implementation readers.
- `#### State styling`: four ValueState defaults + consumer-defined states; cross-link to Tablar state styling for pre-1.127 baseline notes.

Every code example uses real XML / TS code (no pseudo-code). Zero em-dashes. Plain technical prose.

- [ ] **Step 3: Update the Table of Contents**

Find the `## Table of Contents` section near the top of the README (around line 20). Replace the `gridvis/binvis` ToC link with a `gridvis/tote` link pointing to the new section.

- [ ] **Step 4: Em-dash sweep**

Run: `grep -nE $'\u2014' packages/lib/README.md | head -20`
Expected: no matches in the new section. Fix if any slipped in.

- [ ] **Step 5: Run check**

Run: `npm run check` (fmt:check picks up markdown line-length issues if any tool enforces them; oxlint won't but the pre-commit hook might).

- [ ] **Step 6: Commit**

```bash
git add packages/lib/README.md
git commit -m "docs(tote): rewrite BinVis section as Tote section with domain context"
```

---

### Task 14: README: "Choosing a gridvis control" + cross-references

**Files:**
- Modify: `packages/lib/README.md`

- [ ] **Step 1: Replace `## Choosing between Tablar and BasicTablar` with `## Choosing a gridvis control`**

Delete the existing `## Choosing between Tablar and BasicTablar` section (around line 858). Replace with a broader section titled `## Choosing a gridvis control`. Structure:

- **Intro paragraph.** The `gridvis/*` family ships four sibling controls. Each answers a related-but-distinct question.
- **Conceptual orientation.** Three paragraphs (one for `Tablar`/`BasicTablar`, one for `Tote`, one for `DynamicGrid`) matching the spec's `Documentation → Choosing a gridvis control → Conceptual orientation` wording. Plain prose, no em-dashes.
- **Decision table.**

```markdown
| Concern                   | Tablar                        | BasicTablar                  | Tote                                    | DynamicGrid                          |
| ------------------------- | ----------------------------- | ---------------------------- | --------------------------------------- | ------------------------------------ |
| Question it answers       | Arrange items in a grid       | Same as Tablar, baseline     | Visualize a container and its compartments | Render backend-emitted grid shape    |
| Primary interaction       | Drag-and-drop + click         | Drag-and-drop + click        | Click + programmatic highlight           | Click + placeholder click            |
| Data-model anchor         | `column` / `row` / spans      | `column` / `row` / spans     | `logPos` + spans                        | `gridX` / `gridY` / spans + presence |
| Rotation                  | 0 / 90 / 180 / 270            | None                         | None (binary flip via `startCorner`)    | None                                 |
| Rearranged by user        | Yes                           | Yes                          | No                                      | No                                   |
| Container-level identity  | No                            | No                           | Yes (`huident`, `title`, `subtitle`)     | Via `ariaLabel`                      |
| Typical use case          | Shelf / freezer layout view   | Baseline shelf / freezer     | Pick-to-tote, put-to-tote               | Backend-topological grids            |
```

- **Cross-links.** Final paragraph: "For an introduction to handling units, logical positions, and the warehouse flows in which these controls appear, see `gridvis/tote § Domain context`."

Restore the `#### Properties` + `#### Aggregations` etc. tables that followed the old chooser section if they were part of the old section block, so the BasicTablar API tables remain intact. (Check the current section boundaries carefully before deleting.)

- [ ] **Step 2: Add cross-reference lines at the top of each gridvis section**

In `### gridvis/tablar` (around line 566): add directly after the one-paragraph intro:

> For compartmentalized-container visualization with no item rearrangement, see [`gridvis/tote`](#gridvistote).

In `### gridvis/basictablar` (around line 854): same pointer.

In `### gridvis/tote`: add

> For item-level arrangement with drag-and-drop, see [`gridvis/tablar`](#gridvistablar) or [`gridvis/basictablar`](#gridvisbasictablar). For backend-emitted grid shapes with gap redistribution, see [`gridvis/dynamicgrid`](#gridvisdynamicgrid).

In `### gridvis/dynamicgrid` (around line 431): add

> For containers with inherent segmentation (totes, dividers), see [`gridvis/tote`](#gridvistote).

- [ ] **Step 3: Update the Table of Contents to reflect the renamed chooser section**

Replace the ToC link for `Choosing between Tablar and BasicTablar` with `Choosing a gridvis control`.

- [ ] **Step 4: Em-dash sweep and final check**

Run: `grep -nE $'\u2014' packages/lib/README.md`
Expected: no matches in the changed sections.

Run: `npm run check`

- [ ] **Step 5: Commit**

```bash
git add packages/lib/README.md
git commit -m "docs(gridvis): unified control chooser and cross-section references"
```

---

### Task 15: Finalize: full verification + close superseded issue

**Files:**
- None modified. This task is verification and issue hygiene.

- [ ] **Step 1: Regenerate all `.gen.d.ts` files**

Run: `cd packages/lib && npm run generate-interfaces`
Expected: no unexpected diffs. If any, commit them: `git add packages/lib/src/**/*.gen.d.ts && git commit -m "chore(tote): regenerate .gen.d.ts"`.

- [ ] **Step 2: Run full check suite**

Run: `npm run check`
Expected: fmt check, oxlint, ui5lint, and typecheck all pass with no warnings.

- [ ] **Step 3: Run full test suite**

Run: `npm test`
Expected: all QUnit + WDIO tests pass, including:
- `gridvis/tote/ToteGridHelper` (pure-function helpers)
- `gridvis/tote/ToteSegment` (element)
- `gridvis/tote/Tote` (control + rendering + selection + keyboard + ARIA)
- All pre-existing tests continue to pass.

- [ ] **Step 4: Run the demo app manually**

Run: `npm start`
Navigate to the Tote page. Verify:
- Generic variant: 2x2 grid, 4 labelled segments. Click changes selection. Keyboard Tab/Home/End/arrows all work. No console errors.
- EWM variant: spanned top row, 2 bottom cells. Material content renders via the fragment. "Simulate EWM pick target" cycles the highlight across HU-A1 → HU-B1 → HU-B2 → HU-A1. No console errors.
- Master nav no longer lists BinVis.

- [ ] **Step 5: Close issue #47 as superseded**

```bash
gh issue close 47 --comment "Superseded by #12 (Tote reshape). The outer HU shell is now a native part of the Tote control; see docs/specs/2026-04-17-binvis-to-tote-reshape-design.md."
```

- [ ] **Step 6: Push the branch and open the PR**

```bash
git push -u origin feat/issue-12-tote-reshape
gh pr create --title "feat(gridvis): reshape BinVis into Tote (closes #12, supersedes #47)" --body "$(cat <<'EOF'
## Summary

Replaces `BinVis` with a new `Tote` + `ToteSegment` control pair purpose-shaped for handling-unit container visualization.

- Explicit `logPos` + `columnSpan` / `rowSpan` placement (no more `fillOrder` ordering).
- Native outer HU shell rendering `huident` / `title` / `subtitle`.
- Unified `selectedKey` selection driven by click, keyboard, or consumer code; `segmentPress` with preventDefault.
- `ToteFocusDelegate` subclass of `ItemNavigation` mirroring `TablarFocusDelegate`; span-aware spatial arrow navigation on the control.
- CSS-Grid rendering, ValueState defaults, ARIA roles.
- Demo app: generic variant + EWM-flavoured variant with material-content fragment and simulate-pick-target button.
- README overhaul: new `gridvis/tote` section, unified `Choosing a gridvis control` chooser, cross-section references.
- `BinVis` and its artefacts removed end-to-end (no deprecation shim).

Spec: `docs/specs/2026-04-17-binvis-to-tote-reshape-design.md`.

## Test plan

- [ ] `npm run check` green
- [ ] `npm test` green, all new ToteGridHelper / ToteSegment / Tote suites included
- [ ] Demo app loads; both Tote variants render without console errors
- [ ] Keyboard navigation verified manually (Tab / Home / End / arrows / Enter / Space)
- [ ] "Simulate EWM pick target" updates the highlight
EOF
)"
```

---

## Self-review

Performed a fresh-eyes pass against the spec after completing the plan:

**Spec coverage:**

- Summary (four bullets) → Task 1-15.
- Motivation / Prior art → no tasks needed (context).
- Scope decisions → all covered:
  - Single control → Tasks 1-8.
  - columns/rows cap → Task 3 Step 1 + Step 4 tests.
  - LogPos explicit, no fillOrder → Tasks 2 + 5 (renderer uses parseLogPos, no fillOrder code path).
  - Asymmetric spans → Task 2 (properties) + Task 5 (renderer + tests).
  - hutyp-agnostic → Tasks 10-11 (demo showcases consumer-side resolution).
  - Outer shell → Task 4.
  - No `state` at Tote level → Task 3 (property table excludes state).
  - StartCorner 4 values → Task 1.
  - No rotation → no task (implicit by absence).
  - Single-select → Task 6.
- Public API → Tasks 2 (ToteSegment), 3 (Tote), 1 (StartCorner), 6 (events).
- Rendering → Tasks 4 (shell) + 5 (placement, empty cells, validation). Invalidation note covered by UI5 metadata defaults; no extra task.
- Selection and events → Task 6.
- Keyboard and ARIA → Tasks 7 (Tab/Home/End + ARIA on shell/segment) + 8 (arrows).
- CSS and theming → Task 9.
- Consumer binding patterns → Tasks 10-11 (demo) + Task 13 (README reproduces).
- Demo app → Tasks 10-11.
- Documentation → Tasks 13 (tote section) + 14 (chooser + cross-refs + ToC).
- File-level changes → distributed: Tasks 1-9 create library code, Task 9 creates themes, Task 12 deletes BinVis artefacts, Tasks 10-11 touch demo, Task 13-14 touch README.
- Out of scope → no tasks by definition.
- Acceptance → Task 15.

**Placeholder scan:** No missing-step markers ('T'+'BD', 'T'+'ODO', 'implement later') in steps. All code blocks are concrete. Commands are exact. One location uses descriptive prose instead of literal text replacement (Task 10 Step 3: "the existing BinVis controller's BaseController extension"), but that's because the exact base class may vary and the plan says "copy that pattern"; the executor inspects one file and copies.

**Type consistency:** Property names used consistently (`huident`, `logPos`, `columnSpan`, `rowSpan`, `startCorner`, `selectedKey`, `segments`). CSS class names consistent (`ui5MiscUtilTote`, `ui5MiscUtilTote__header`, `ui5MiscUtilToteSegment`, `--selected`, `--empty`). Helper function signatures in Task 1 match their consumption sites in Tasks 5, 7, 8. Test-array entries consistent across both `testsuite.qunit.ts` and `wdio-qunit.conf.ts`.

No fixes required.

---
