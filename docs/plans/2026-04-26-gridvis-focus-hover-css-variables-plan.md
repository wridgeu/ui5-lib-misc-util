---
status: completed
date: 2026-04-26
related_spec: docs/specs/2026-04-26-gridvis-focus-hover-css-variables-design.md
issues: [54]
shipped_in: PR#81
---

# gridvis Focus/Hover CSS Variables Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wrap each gridvis control's existing `:focus-visible` and `:hover` rules with a documented CSS custom property so consumers can mute the visual indicator with one line of CSS, without `!important`. Default fallbacks chain through SAP theme tokens (`--sapContent_FocusWidth` / `Style` / `Color`) so theme variants (HC, dark, custom) propagate automatically. No TypeScript, metadata, or `.gen.d.ts` changes. The `GridvisAdvancedTablar` demo gains a CheckBox toggle plus info Popover that flips a `demoMuteFocusHover` class on the AdvancedTablar instances; the rule lives in the demo-app's `gridvis-states.css`.

**Architecture:** Pure-styling change. Six new variables, one per styled-state per control (`Tote` focus only, `Tablar` focus + hover, `AdvancedTablar` focus + hover, `DynamicGrid` focus only, shared between cell and placeholder). Each rule reads `outline` / `box-shadow` from `var(--ui5MiscUtilXxx, <theme-token-fallback>)`. Consumer overrides win via cascade order alone (library CSS loads before consumer manifest CSS). Demo wiring is a `CheckBox` bound to a new playground-model flag (`muteFocusHover`), a `select` handler that calls `addStyleClass` / `removeStyleClass` on both AdvancedTablar instances, and an info `Popover` modeled on the existing `noDropInfoPopover` / `coordInfoPopover` patterns.

**Tech Stack:** OpenUI5 1.127, LESS, TypeScript ~6.0 strict, oxlint + oxfmt, conventional commits via commitlint, chrome-devtools MCP for visual verification.

**Spec:** `docs/specs/2026-04-26-gridvis-focus-hover-css-variables-design.md`

**Branch:** Cut from `main` into `feat/gridvis-focus-hover-css-vars`.

---

## File Structure

### Modify

- `packages/lib/src/gridvis/tote/themes/base/Tote.less`: rewrite `:focus-visible`, extend the comment header.
- `packages/lib/src/gridvis/tablar/themes/base/Tablar.less`: rewrite `:focus-visible` and `:hover`, extend the comment header.
- `packages/lib/src/gridvis/advancedtablar/themes/base/AdvancedTablar.less`: rewrite `:focus-visible` and `:hover`, extend the comment header.
- `packages/lib/src/gridvis/dynamicgrid/themes/base/DynamicGrid.less`: rewrite both `:focus-visible` rules to share one variable, extend the comment header.
- `packages/demo-app/webapp/css/gridvis-states.css`: append the `.demoMuteFocusHover` rule.
- `packages/demo-app/webapp/view/GridvisAdvancedTablar.view.xml`: add the CheckBox + info button + Popover (new toolbar entry inside the existing playground panel; new Popover inside the existing `<dependents>` block).
- `packages/demo-app/webapp/controller/GridvisAdvancedTablar.controller.ts`: seed `muteFocusHover: false` in the playground model; add `onMuteFocusHoverChange` and `onMuteFocusHoverInfoPress` handlers.
- `packages/lib/README.md`: extend the CSS-variables list under each gridvis control section.
- `packages/demo-app/README.md`: add the override-recipe snippet under the AdvancedTablar section.

### Create

None.

### Conventions (reminders)

- **No em-dashes** anywhere in committed files. Use parentheses, commas, or rephrase. Search for U+2014 (em dash) before each commit.
- **Commit per logical chunk.** Conventional commits enforced by `commitlint`. Multiple small commits are preferred over one mega-commit.
- **`npm run check` + `npm test` must pass** before every commit that touches code or tests. CSS-only edits still need `npm run check` for ui5lint and oxfmt.
- **No new QUnit tests.** The behavior is unchanged; existing focus and selection tests still cover it. Verification is visual via the demo, automated via chrome-devtools MCP.
- **Preserve existing inline comments.** Several rules carry comments explaining the `:focus-visible` choice or the `outline-offset: -2px`. Keep those exactly as-is when rewriting the rule.

---

## Task 1: Worktree + branch setup

**Files:** (environment only)

- [ ] **Step 1: Create a git worktree for the feature**

```bash
git worktree add -b feat/gridvis-focus-hover-css-vars ../ui5-lib-misc-util-focus-hover main
cd ../ui5-lib-misc-util-focus-hover
```

- [ ] **Step 2: Verify the branch is clean and on main's tip**

```bash
git status
git log --oneline -1
```

Expected: clean working tree; HEAD matches `main`.

- [ ] **Step 3: Install dependencies inside the worktree**

```bash
npm install
```

Expected: installs both workspaces without error; `patch-package` and `husky` complete.

---

## Task 2: `Tote.less` (wrap focus rule with `--ui5MiscUtilToteSegment-focusOutline`)

**Files:**

- Modify: `packages/lib/src/gridvis/tote/themes/base/Tote.less`

- [ ] **Step 1: Update the focus rule**

Find this block (currently around lines 144-147):

```css
// Placed after --selected so focus indicator always wins on selected items.
.ui5MiscUtilToteSegment:focus-visible {
	outline: 2px solid var(--sapContent_FocusColor);
}
```

Replace with:

```css
// Placed after --selected so focus indicator always wins on selected items.
// Default fallback chains through SAP theme tokens (width / style / color);
// override `--ui5MiscUtilToteSegment-focusOutline` from any ancestor to mute
// (set to `none`) or to customize.
.ui5MiscUtilToteSegment:focus-visible {
	outline: var(
		--ui5MiscUtilToteSegment-focusOutline,
		var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)
	);
}
```

- [ ] **Step 2: Add the variable to the comment header**

In the top-of-file CSS Custom Properties list (currently around lines 6-22), add this entry immediately after the existing `--ui5MiscUtilToteSegment-minHeight` line so segment-scoped variables stay grouped:

```
//   --ui5MiscUtilToteSegment-focusOutline     Segment focus-visible outline. Default chains through
//                                             var(--sapContent_FocusWidth) var(--sapContent_FocusStyle)
//                                             var(--sapContent_FocusColor). Set to `none` to mute the
//                                             focus indicator (handheld scenarios).
```

- [ ] **Step 3: Verify the LESS still compiles**

```bash
npm run --workspace packages/lib build
```

Expected: build succeeds; no LESS parse errors. Look for `dist/resources/ui5/misc/util/themes/base/library.css` containing the new variable name and the chained-token outline.

- [ ] **Step 4: Em-dash and oxfmt check**

```bash
grep -nP '\x{2014}' packages/lib/src/gridvis/tote/themes/base/Tote.less
npm run fmt:check
```

Expected: grep prints nothing; `fmt:check` passes.

- [ ] **Step 5: Commit**

```bash
git add packages/lib/src/gridvis/tote/themes/base/Tote.less
git commit -m "feat(tote): expose --ui5MiscUtilToteSegment-focusOutline for consumer mute"
```

---

## Task 3: `DynamicGrid.less` (wrap both focus rules with shared `--ui5MiscUtilDynamicGrid-focusOutline`)

**Files:**

- Modify: `packages/lib/src/gridvis/dynamicgrid/themes/base/DynamicGrid.less`

`DynamicGrid` already chains through SAP theme tokens, so this task only adds the wrapper variable. Both rules share one variable on purpose (per spec).

- [ ] **Step 1: Update the cell focus rule**

Find this block (currently around lines 48-51):

```css
.ui5MiscUtilDynamicGridCell:focus-visible {
	outline: var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);
	outline-offset: -2px;
}
```

Replace with:

```css
.ui5MiscUtilDynamicGridCell:focus-visible {
	outline: var(
		--ui5MiscUtilDynamicGrid-focusOutline,
		var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)
	);
	outline-offset: -2px;
}
```

- [ ] **Step 2: Update the placeholder focus rule**

Find this block (currently around lines 77-80):

```css
.ui5MiscUtilDynamicGridPlaceholder:focus-visible {
	outline: var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);
	outline-offset: -2px;
}
```

Replace with:

```css
.ui5MiscUtilDynamicGridPlaceholder:focus-visible {
	outline: var(
		--ui5MiscUtilDynamicGrid-focusOutline,
		var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)
	);
	outline-offset: -2px;
}
```

- [ ] **Step 3: Add the variable to the comment header**

`DynamicGrid.less` does not currently have a `CSS Custom Properties` header block (the file opens with consumer-override notes only). Append the following block immediately after the existing top comment (after the line ending `they would otherwise hide.`), before the `.ui5MiscUtilDynamicGrid {` selector:

```
//
// CSS Custom Properties:
//   --ui5MiscUtilDynamicGrid-focusOutline    Focus-visible outline shared by cells and placeholders.
//                                            Default chains through var(--sapContent_FocusWidth)
//                                            var(--sapContent_FocusStyle) var(--sapContent_FocusColor).
//                                            Set to `none` on any ancestor to mute the focus
//                                            indicator on both cell and placeholder rules at once.
```

- [ ] **Step 4: Build + check**

```bash
npm run --workspace packages/lib build
npm run fmt:check
grep -nP '\x{2014}' packages/lib/src/gridvis/dynamicgrid/themes/base/DynamicGrid.less
```

Expected: build succeeds; `fmt:check` passes; grep prints nothing.

- [ ] **Step 5: Commit**

```bash
git add packages/lib/src/gridvis/dynamicgrid/themes/base/DynamicGrid.less
git commit -m "feat(dynamicgrid): expose --ui5MiscUtilDynamicGrid-focusOutline for consumer mute"
```

---

## Task 4: `Tablar.less` (wrap focus and hover rules)

**Files:**

- Modify: `packages/lib/src/gridvis/tablar/themes/base/Tablar.less`

- [ ] **Step 1: Update the hover rule**

Find this block (currently around lines 264-268):

```css
.ui5MiscUtilTablarCell:hover {
	box-shadow:
		0 0 0 1px color-mix(in srgb, var(--sapContent_ShadowColor) 12%, transparent),
		0 2px 6px color-mix(in srgb, var(--sapContent_ShadowColor) 16%, transparent);
}
```

Replace with:

```css
.ui5MiscUtilTablarCell:hover {
	box-shadow: var(
		--ui5MiscUtilTablarCell-hoverShadow,
		0 0 0 1px color-mix(in srgb, var(--sapContent_ShadowColor) 12%, transparent),
		0 2px 6px color-mix(in srgb, var(--sapContent_ShadowColor) 16%, transparent)
	);
}
```

- [ ] **Step 2: Update the focus rule**

Find this block (currently around lines 270-275):

```css
//: focus-visible so mouse clicks do not paint the focus ring;
keyboard-
// initiated focus (Tab, arrow-key navigation) still gets the indicator.
.ui5MiscUtilTablarCell:focus-visible {
	outline: 2px solid var(--sapContent_FocusColor);
	outline-offset: -2px;
}
```

Replace with:

```css
// :focus-visible so mouse clicks do not paint the focus ring; keyboard-
// initiated focus (Tab, arrow-key navigation) still gets the indicator.
// Default chains through SAP theme tokens; override
// `--ui5MiscUtilTablarCell-focusOutline` to mute (set `none`) or customize.
.ui5MiscUtilTablarCell:focus-visible {
	outline: var(
		--ui5MiscUtilTablarCell-focusOutline,
		var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)
	);
	outline-offset: -2px;
}
```

- [ ] **Step 3: Add the two variables to the comment header**

In the top-of-file `CSS Custom Properties API` list (currently around lines 1-39), add these two entries immediately after the `--ui5MiscUtilTablarCell-padding` line so cell-scoped variables stay grouped:

```
 *   --ui5MiscUtilTablarCell-focusOutline Cell focus-visible outline. Default chains through
 *                                             var(--sapContent_FocusWidth) var(--sapContent_FocusStyle)
 *                                             var(--sapContent_FocusColor). Set to `none` to mute the
 *                                             focus indicator (handheld scenarios).
 *   --ui5MiscUtilTablarCell-hoverShadow  Cell hover drop-shadow. Default is the existing two-layer
 *                                             color-mix shadow stack. Set to `none` to mute hover
 *                                             feedback (combi-device sticky-hover scenarios).
```

Mind the `*` prefix and column alignment matching the existing entries.

- [ ] **Step 4: Build + check**

```bash
npm run --workspace packages/lib build
npm run fmt:check
grep -nP '\x{2014}' packages/lib/src/gridvis/tablar/themes/base/Tablar.less
```

Expected: build succeeds; `fmt:check` passes; grep prints nothing.

- [ ] **Step 5: Commit**

```bash
git add packages/lib/src/gridvis/tablar/themes/base/Tablar.less
git commit -m "feat(tablar): expose --ui5MiscUtilTablarCell-{focusOutline,hoverShadow} for consumer mute"
```

---

## Task 5: `AdvancedTablar.less` (wrap focus and hover rules)

**Files:**

- Modify: `packages/lib/src/gridvis/advancedtablar/themes/base/AdvancedTablar.less`

Mirror Task 4 exactly with `AdvancedTablar` substituted for `Tablar`.

- [ ] **Step 1: Update the hover rule**

Find this block (currently around lines 291-295):

```css
.ui5MiscUtilAdvancedTablarCell:hover {
	box-shadow:
		0 0 0 1px color-mix(in srgb, var(--sapContent_ShadowColor) 12%, transparent),
		0 2px 6px color-mix(in srgb, var(--sapContent_ShadowColor) 16%, transparent);
}
```

Replace with:

```css
.ui5MiscUtilAdvancedTablarCell:hover {
	box-shadow: var(
		--ui5MiscUtilAdvancedTablarCell-hoverShadow,
		0 0 0 1px color-mix(in srgb, var(--sapContent_ShadowColor) 12%, transparent),
		0 2px 6px color-mix(in srgb, var(--sapContent_ShadowColor) 16%, transparent)
	);
}
```

- [ ] **Step 2: Update the focus rule**

Find this block (currently around lines 297-302):

```css
//: focus-visible so mouse clicks do not paint the focus ring;
keyboard-
// initiated focus (Tab, arrow-key navigation) still gets the indicator.
.ui5MiscUtilAdvancedTablarCell:focus-visible {
	outline: 2px solid var(--sapContent_FocusColor);
	outline-offset: -2px;
}
```

Replace with:

```css
// :focus-visible so mouse clicks do not paint the focus ring; keyboard-
// initiated focus (Tab, arrow-key navigation) still gets the indicator.
// Default chains through SAP theme tokens; override
// `--ui5MiscUtilAdvancedTablarCell-focusOutline` to mute (set `none`) or customize.
.ui5MiscUtilAdvancedTablarCell:focus-visible {
	outline: var(
		--ui5MiscUtilAdvancedTablarCell-focusOutline,
		var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)
	);
	outline-offset: -2px;
}
```

- [ ] **Step 3: Add the two variables to the comment header**

In the top-of-file `CSS Custom Properties API` list (currently around lines 1-44), add these two entries immediately after the `--ui5MiscUtilAdvancedTablarCell-padding` line:

```
 *   --ui5MiscUtilAdvancedTablarCell-focusOutline Cell focus-visible outline. Default chains through
 *                                        var(--sapContent_FocusWidth) var(--sapContent_FocusStyle)
 *                                        var(--sapContent_FocusColor). Set to `none` to mute the
 *                                        focus indicator (handheld scenarios).
 *   --ui5MiscUtilAdvancedTablarCell-hoverShadow  Cell hover drop-shadow. Default is the existing two-layer
 *                                        color-mix shadow stack. Set to `none` to mute hover
 *                                        feedback (combi-device sticky-hover scenarios).
```

Mind the `*` prefix and column alignment matching the existing entries.

- [ ] **Step 4: Build + check**

```bash
npm run --workspace packages/lib build
npm run fmt:check
grep -nP '\x{2014}' packages/lib/src/gridvis/advancedtablar/themes/base/AdvancedTablar.less
```

Expected: build succeeds; `fmt:check` passes; grep prints nothing.

- [ ] **Step 5: Commit**

```bash
git add packages/lib/src/gridvis/advancedtablar/themes/base/AdvancedTablar.less
git commit -m "feat(advancedtablar): expose --ui5MiscUtilAdvancedTablarCell-{focusOutline,hoverShadow} for consumer mute"
```

---

## Task 6: Demo CSS (append `.demoMuteFocusHover` rule)

**Files:**

- Modify: `packages/demo-app/webapp/css/gridvis-states.css`

- [ ] **Step 1: Append the rule at the end of the file**

Open `packages/demo-app/webapp/css/gridvis-states.css` and append at the end (after the `[data-rotation-aware="270"]` block):

```css
/*
 * Demo-only mute toggle: applied to AdvancedTablar instances when the
 * "Mute focus / hover" CheckBox is selected. Demonstrates the consumer-side
 * override pattern documented on the gridvis controls. The mute is
 * input-source-agnostic: keyboard focus is also hidden while the class is
 * applied. Real-app consumers usually scope this on a top-level container
 * (route, app shell) rather than per control.
 */
.demoMuteFocusHover {
	--ui5MiscUtilAdvancedTablarCell-focusOutline: none;
	--ui5MiscUtilAdvancedTablarCell-hoverShadow: none;
}
```

- [ ] **Step 2: Em-dash and format check**

```bash
grep -nP '\x{2014}' packages/demo-app/webapp/css/gridvis-states.css
npm run fmt:check
```

Expected: grep prints nothing; `fmt:check` passes.

- [ ] **Step 3: Commit**

```bash
git add packages/demo-app/webapp/css/gridvis-states.css
git commit -m "feat(demo-app): add .demoMuteFocusHover rule for AdvancedTablar mute toggle"
```

---

## Task 7: Demo controller (playground seed + handlers)

**Files:**

- Modify: `packages/demo-app/webapp/controller/GridvisAdvancedTablar.controller.ts`

- [ ] **Step 1: Seed the new flag in the playground model**

In the `onInit` JSONModel literal (currently around lines 46-76), add `muteFocusHover: false,` next to the other boolean toggles. Place it between `showGrid: false,` and `showSwapDestination: true,` for readability:

```ts
const playgroundModel = new JSONModel({
	columns: 4,
	rows: 3,
	cellWidth: "1fr",
	cellHeight: "5rem",
	width: "",
	height: "",
	gap: "0.25rem",
	rotation: 0,
	dragDropEnabled: true,
	dropSwapEnabled: true,
	swapMode: "Single",
	dragDropAutoUpdate: true,
	showGrid: false,
	muteFocusHover: false,
	showSwapDestination: true,
	placementMode: "NearestFit",
	noDropZoneMode: "",
	cornerShape: "Rounded",
	design: "Grey",
	activePreset: "default",
	rotationAwareContent: false,
	title: "",
	subtitle: "",
	selectedItemKey: "",
	selectedItemColumn: 0,
	selectedItemRow: 0,
	selectedItemColumnSpan: 1,
	selectedItemRowSpan: 1,
	selectedItemLocked: false,
	eventLog: "",
});
```

The change is one inserted line. Use the Edit tool with `old_string: showGrid: false,\n\t\t\t\tshowSwapDestination: true,` and `new_string: showGrid: false,\n\t\t\t\tmuteFocusHover: false,\n\t\t\t\tshowSwapDestination: true,` (mind the tab indentation matching the surrounding lines).

- [ ] **Step 2: Add the change handler**

The existing controller exposes handler methods at the top level of the class (e.g. `onNoDropInfoPress`, `onDestInfoPress`). Add `onMuteFocusHoverChange` next to the other CheckBox handlers; if there is no obvious group, place it near `onAutoInfoPress` and `onDestInfoPress` for locality with other toolbar-toggle code.

Add this import at the top of the file (the `CheckBox$SelectEvent` type is needed for the handler signature):

```ts
import type { CheckBox$SelectEvent } from "sap/m/CheckBox";
```

Add the handler method to the class body:

```ts
public onMuteFocusHoverChange(event: CheckBox$SelectEvent): void {
	const enabled = event.getParameter("selected") === true;
	const main = this.byId("demoAdvancedTablar");
	const custom = this.byId("demoAdvancedTablarCustom");
	for (const target of [main, custom]) {
		if (!target) continue;
		if (enabled) {
			target.addStyleClass("demoMuteFocusHover");
		} else {
			target.removeStyleClass("demoMuteFocusHover");
		}
	}
}
```

- [ ] **Step 3: Add the info-popover handler**

Add this method next to the existing `onCoordInfoPress` / `onNoDropInfoPress`:

```ts
public onMuteFocusHoverInfoPress(): void {
	const popover = this.byId("muteFocusHoverInfoPopover") as Popover;
	const button = this.byId("muteFocusHoverInfoBtn") as Control;
	popover.openBy(button);
}
```

`Popover` and `Control` types are already imported at the top of the file (used by the other info-popover handlers). No new import needed.

- [ ] **Step 4: Typecheck**

```bash
npm run typecheck
```

Expected: passes with no errors.

- [ ] **Step 5: Em-dash and format check**

```bash
grep -nP '\x{2014}' packages/demo-app/webapp/controller/GridvisAdvancedTablar.controller.ts
npm run fmt:check
npm run lint
```

Expected: grep prints nothing; `fmt:check` and `lint` pass.

- [ ] **Step 6: Commit**

```bash
git add packages/demo-app/webapp/controller/GridvisAdvancedTablar.controller.ts
git commit -m "feat(demo-app): add muteFocusHover toggle handler and info popover handler"
```

---

## Task 8: Demo view (CheckBox, info button, and Popover)

**Files:**

- Modify: `packages/demo-app/webapp/view/GridvisAdvancedTablar.view.xml`

- [ ] **Step 1: Add the CheckBox + info button into the toggles row**

The existing view groups boolean toggles into Row 3 of the playground panel (currently around lines 142-165). Append the new HBox at the end of that row, immediately before the closing `</HBox>` of Row 3. Insert this block right after the `Debug grid` CheckBox VBox (currently lines 162-164):

```xml
<HBox alignItems="Center" class="sapUiTinyMarginEnd sapUiTinyMarginTopBottom">
	<CheckBox text="Mute focus / hover" selected="{playground>/muteFocusHover}" select=".onMuteFocusHoverChange" />
	<Button id="muteFocusHoverInfoBtn" icon="sap-icon://hint" type="Transparent" press=".onMuteFocusHoverInfoPress" class="sapUiNoMarginBegin" />
</HBox>
```

- [ ] **Step 2: Add the Popover into the `<dependents>` block**

The view's `<dependents>` block (currently around lines 345-378) holds the existing `coordInfoPopover`, `destInfoPopover`, `noDropInfoPopover`, `rotAwareInfoPopover`, and `autoInfoPopover`. Add the new Popover at the end of the block, immediately before the closing `</dependents>`:

```xml
<Popover id="muteFocusHoverInfoPopover" title="Focus and hover indicators" placement="Bottom">
	<VBox class="sapUiSmallMargin" width="24rem">
		<Text text="Each gridvis control wraps its :focus-visible and :hover rules with documented CSS variables. Setting any variable to `none` from consumer CSS hides the indicator on that control without `!important`, because library CSS loads before consumer manifest CSS." />
		<Text class="sapUiTinyMarginTop" text="The mute is input-source-agnostic. While the toggle is on, keyboard Tab and arrow-key navigation also stop showing the focus ring on these AdvancedTablar instances. Use this only when the consumer scenario justifies it (handheld picking, kiosk)." />
		<Text class="sapUiTinyMarginTop" text="Demo CSS used here, lifted verbatim from packages/demo-app/webapp/css/gridvis-states.css:" />
		<Text class="sapUiTinyMarginTop" text=".demoMuteFocusHover { --ui5MiscUtilAdvancedTablarCell-focusOutline: none; --ui5MiscUtilAdvancedTablarCell-hoverShadow: none; }" />
	</VBox>
</Popover>
```

- [ ] **Step 3: Em-dash and format check**

```bash
grep -nP '\x{2014}' packages/demo-app/webapp/view/GridvisAdvancedTablar.view.xml
npm run fmt:check
npm run lint:ui5
```

Expected: grep prints nothing; `fmt:check` passes; `lint:ui5` passes (or warns only on pre-existing items unrelated to this change).

- [ ] **Step 4: Commit**

```bash
git add packages/demo-app/webapp/view/GridvisAdvancedTablar.view.xml
git commit -m "feat(demo-app): wire mute focus/hover CheckBox + info popover in AdvancedTablar view"
```

---

## Task 9: Library README (document the new variables)

**Files:**

- Modify: `packages/lib/README.md`

The lib README has a per-control section for each gridvis control. Each section already lists CSS custom properties (mirroring the LESS comment headers). Add the new variables to each section.

- [ ] **Step 1: Locate the four sections to update**

Run:

```bash
grep -n "^### gridvis/" packages/lib/README.md
```

Expected output: four section headers (`### gridvis/advancedtablar`, `### gridvis/tablar`, `### gridvis/tote`, `### gridvis/dynamicgrid`).

Within each section, find the existing CSS-variables list (search the section for `--ui5MiscUtil`).

- [ ] **Step 2: Add `--ui5MiscUtilToteSegment-focusOutline` to the gridvis/tote section**

Find the entry block listing tote variables. Append a row matching the existing format. Example pattern (use whatever style the section actually uses, whether a table, dl, or bullet list; do not invent a new format):

```
- `--ui5MiscUtilToteSegment-focusOutline`: focus-visible outline on each segment. Default chains through `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`. Set to `none` from consumer CSS to mute the indicator (handheld scenarios). Behavior is unchanged: focus still moves to the segment, only the visual ring is suppressed.
```

- [ ] **Step 3: Add `--ui5MiscUtilTablarCell-focusOutline` and `--ui5MiscUtilTablarCell-hoverShadow` to the gridvis/tablar section**

Use the same format as Step 2:

```
- `--ui5MiscUtilTablarCell-focusOutline`: focus-visible outline on each cell. Default chains through `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`. Set to `none` to mute (handheld scenarios). Focus behavior is unchanged; only the visual ring is suppressed.
- `--ui5MiscUtilTablarCell-hoverShadow`: hover drop-shadow on each cell. Default is the existing two-layer `color-mix` shadow stack. Set to `none` to mute hover feedback (useful on combi devices where browser sticky-hover bugs leave the shadow painted after a tap).
```

- [ ] **Step 4: Add the AdvancedTablar variables**

Same shape as Step 3, with `AdvancedTablar` substituted:

```
- `--ui5MiscUtilAdvancedTablarCell-focusOutline`: focus-visible outline on each cell. Default chains through `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`. Set to `none` to mute (handheld scenarios).
- `--ui5MiscUtilAdvancedTablarCell-hoverShadow`: hover drop-shadow on each cell. Default is the existing two-layer `color-mix` shadow stack. Set to `none` to mute hover feedback (combi-device sticky-hover scenarios).
```

- [ ] **Step 5: Add the DynamicGrid variable**

```
- `--ui5MiscUtilDynamicGrid-focusOutline`: focus-visible outline shared by `.ui5MiscUtilDynamicGridCell` and `.ui5MiscUtilDynamicGridPlaceholder`. Default chains through `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`. Set to `none` to mute the indicator on both at once. For per-rule overrides, write a more specific consumer selector.
```

- [ ] **Step 6: Cross-link from each section to the demo recipe**

In each gridvis section, locate or add a "Demo" callout pointing at the AdvancedTablar demo recipe. The exact wording should match the existing demo callouts in the README (e.g. "Demo: see `packages/demo-app/README.md` § AdvancedTablar / Mute focus and hover."). If a callout already exists for the section, just append a parenthetical pointing at the new recipe; otherwise add a new line in the demo-pointer style already used elsewhere. Do not invent a new pattern.

- [ ] **Step 7: Em-dash, link, and lint check**

```bash
grep -nP '\x{2014}' packages/lib/README.md
npm run fmt:check
npm run check
```

Expected: grep prints nothing; `fmt:check` and the markdown link checker (part of `npm run check`) pass.

- [ ] **Step 8: Commit**

```bash
git add packages/lib/README.md
git commit -m "docs(lib): document new focus/hover CSS variables for gridvis controls"
```

---

## Task 10: Demo-app README (add the override recipe)

**Files:**

- Modify: `packages/demo-app/README.md`

- [ ] **Step 1: Locate the AdvancedTablar section**

```bash
grep -n "^## advancedtablar\|^## AdvancedTablar" packages/demo-app/README.md
```

Expected: one match identifying the AdvancedTablar section header.

- [ ] **Step 2: Add the recipe at the end of the section**

Add this recipe before the next `##` header (or at the end of the file if AdvancedTablar is the last section). Match the snippet style used by other recipes in the file (typically: short heading + 1-2 sentence rationale + fenced code block lifted verbatim from the demo source):

````markdown
### Mute focus and hover

Warehouse and handheld scenarios often want the segment / cell selection state to be the only "active" signal, with no browser focus ring or sticky `:hover` shadow. Each gridvis control exposes per-state CSS variables; set them to `none` from consumer CSS and the indicator stops painting. Library CSS loads first, so consumer rules win on cascade order without `!important`. Behavior (focus moves, selection updates) is unchanged; only the visual is suppressed.

`packages/demo-app/webapp/css/gridvis-states.css` (rule applied via `addStyleClass("demoMuteFocusHover")` on the AdvancedTablar instances when the toggle is selected):

```css
.demoMuteFocusHover {
	--ui5MiscUtilAdvancedTablarCell-focusOutline: none;
	--ui5MiscUtilAdvancedTablarCell-hoverShadow: none;
}
```
````

The mute is input-source-agnostic. While the class is applied, keyboard Tab and arrow-key navigation also stop showing the focus ring; only use this when the deployment context (handheld, kiosk) justifies dropping the keyboard a11y indicator.

Demo view: `packages/demo-app/webapp/view/GridvisAdvancedTablar.view.xml` (toolbar Row 3, "Mute focus / hover" CheckBox).

````

- [ ] **Step 3: Em-dash, link, and lint check**

```bash
grep -nP '\x{2014}' packages/demo-app/README.md
npm run fmt:check
npm run check
````

Expected: grep prints nothing; `fmt:check` and the markdown link checker pass.

- [ ] **Step 4: Commit**

```bash
git add packages/demo-app/README.md
git commit -m "docs(demo-app): add mute focus/hover recipe under AdvancedTablar"
```

---

## Task 11: Full verification (`npm run check` + `npm test`)

**Files:** (none: verification only)

- [ ] **Step 1: Run the full check suite**

```bash
npm run check
```

Expected: `fmt:check` + `lint` + `lint:ui5` + `typecheck` + markdown link checker all pass. Should be a clean run since each task ran a subset already.

- [ ] **Step 2: Run the full QUnit suite**

```bash
npm test
```

Expected: passes. Suite is unchanged (no new tests, no behavioral changes), so any failure here means the change broke something it should not have. If a test fails, do NOT mark this task complete; diagnose and fix at the actual rule that broke (most likely a typo in one of the LESS edits affecting an existing computed-style assertion).

- [ ] **Step 3: No commit needed (verification only)**

Move to Task 12.

---

## Task 12: Visual verification via chrome-devtools MCP

**Files:** (none: verification only)

The CSS-variable mechanism is fully testable in any modern browser. This task uses the chrome-devtools MCP integration to capture deterministic before/after evidence so the change is traceable in the PR.

- [ ] **Step 1: Start the demo dev server**

In a separate terminal:

```bash
npm start
```

Expected: dev server starts, prints the demo URL (typically `http://localhost:8080/index.html`).

- [ ] **Step 2: Navigate to the AdvancedTablar demo**

Use chrome-devtools MCP `new_page` (or `navigate_page`) targeting:

`http://localhost:8080/index.html#/gridvis-advancedtablar`

The route name is `gridvisAdvancedTablar` and the pattern is `gridvis-advancedtablar`, declared in `packages/demo-app/webapp/manifest.json` under `sap.ui5.routing.routes`.

- [ ] **Step 3: Capture the baseline (mute off)**

Take a screenshot with the new CheckBox visible but unselected. Tab into the AdvancedTablar so a cell has focus, then take a second screenshot to capture the focus ring. Hover over a different cell with the mouse and take a third screenshot to capture the drop-shadow.

- [ ] **Step 4: Toggle the CheckBox on**

Use `click` on the CheckBox to set it.

- [ ] **Step 5: Capture the muted state**

Repeat the focus and hover actions from Step 3 with the CheckBox selected. Take screenshots in the same order. The focus ring should not paint; the hover shadow should not paint.

- [ ] **Step 6: Verify computed-style values**

The AdvancedTablar renderer emits `data-advancedtablar-key` on each cell (verified against `packages/lib/src/gridvis/advancedtablar/AdvancedTablarRenderer.ts`). Run via `evaluate_script`:

```js
(() => {
	const cell = document.querySelector("[data-advancedtablar-key]");
	if (!cell) return { error: "no cell found" };
	cell.focus();
	const cs = getComputedStyle(cell);
	return {
		outlineWidth: cs.outlineWidth,
		outlineStyle: cs.outlineStyle,
		outlineColor: cs.outlineColor,
		boxShadow: cs.boxShadow,
		focusOutlineVar: cs.getPropertyValue("--ui5MiscUtilAdvancedTablarCell-focusOutline").trim(),
		hoverShadowVar: cs.getPropertyValue("--ui5MiscUtilAdvancedTablarCell-hoverShadow").trim(),
	};
})();
```

Expected with mute OFF: `outlineWidth` is `~2px`, `outlineStyle` is `solid`, `outlineColor` is the theme focus color; `focusOutlineVar` is empty; `hoverShadowVar` is empty.

Expected with mute ON: `outlineWidth` is `0px` (or equivalent), `outlineStyle` is `none`; `focusOutlineVar` is `none`; `hoverShadowVar` is `none`. Hovering the same cell with the mouse should leave `boxShadow` empty (`none`) instead of the multi-layer drop shadow.

- [ ] **Step 7: Stop the dev server**

In the original terminal, Ctrl-C the `npm start` process.

- [ ] **Step 8: No commit (verification only)**

The screenshots and `evaluate_script` output are evidence for the PR description, not artifacts to commit.

---

## Task 13: Push and open PR

**Files:** (none: branch operations)

- [ ] **Step 1: Push the branch**

```bash
git push -u origin feat/gridvis-focus-hover-css-vars
```

- [ ] **Step 2: Open a PR**

Use `gh pr create` with the structure used for previous gridvis PRs in this repo:

```bash
gh pr create --title "feat(gridvis): expose focus and hover CSS variables for consumer mute (#54)" --body "$(cat <<'EOF'
## Summary

- Wraps each gridvis control's existing `:focus-visible` and `:hover` rules with documented CSS custom properties so consumers can mute the indicator with one CSS line.
- Default fallbacks chain through SAP theme tokens (`--sapContent_FocusWidth/Style/Color`) so theme variants propagate automatically.
- Demo view gains a "Mute focus / hover" CheckBox and info Popover on the AdvancedTablar playground.
- Closes #54.

## Test plan

- [ ] `npm run check` passes.
- [ ] `npm test` passes.
- [ ] Demo loads; toggle off / on flips focus and hover indicators on both AdvancedTablar instances.
- [ ] `getComputedStyle` of a cell returns no outline and no box-shadow when the toggle is on (verified via chrome-devtools MCP, Task 12).
- [ ] Library README and demo-app README updated with the new variables and recipe.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

- [ ] **Step 3: Mark Task 12's screenshots and `evaluate_script` output for the PR review**

Paste the captured screenshots into the PR description (replacing the test-plan placeholders with actual evidence) so the reviewer can see the before/after without running the demo locally.

- [ ] **Step 4: No further commits, PR is open**

The branch is shipped. Issue #54 closes on merge.

---

## Out of scope (do not do)

- **Worktree cleanup.** The worktree stays until the PR is merged; cleanup is a manual `git worktree remove` after merge.
- **Verifying touch / pen behavior on real hardware.** The plan does not mechanize hardware-driven verification; the spec's "browser caveat" stands.
- **Changing `Tote` or `DynamicGrid` to grow `:hover` rules.** Out of scope.
- **Touching `ScannerInput` or any non-gridvis control.** Out of scope.
- **Adding QUnit tests for the CSS contract.** Behavior is unchanged; the existing tests cover focus and selection. The new variables are a styling surface, not a behavior surface.
