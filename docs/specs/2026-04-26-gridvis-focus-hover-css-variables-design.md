---
status: approved
date: 2026-04-26
issues: [54]
---

# gridvis: CSS variable contract for focus and hover suppression

**Author:** Marco Beier
**Target release:** 0.1.0

## Summary

Expose CSS custom properties on each gridvis control's `:focus-visible` and `:hover` rules so consumers can neutralize the focus outline and hover shadow with one CSS declaration, without `!important`. No TypeScript or metadata changes, no JS listeners, no behavior changes. Focus and selection logic remain unchanged; only the visual indicators become consumer-overridable.

The change is a styling-contract addition. Default values preserve current behavior exactly. The mechanism exists primarily for warehouse / handheld scenarios where a persistent `--selected` outline is the clearer "active" signal and a lingering focus ring or sticky `:hover` reads as confusing UI noise.

## Motivation

Issue #54 captures the immediate problem: on rugged-handheld / EWM scenarios, the persistent `Tote --selected` outline competes with the browser focus ring after touch and pen input, and the lingering ring reads as "the segment is still active" after the user has moved on.

The same shape of problem exists on `Tablar` and `AdvancedTablar` cells, where the `:hover` drop-shadow can stick on hybrid touch-plus-mouse devices because of well-known browser behavior. `DynamicGrid` shares the focus-ring concern but has no hover styling.

An alternative approach for `Tote` uses an `onpointerdown` plus `preventDefault` path scoped to `pointerType === "touch" | "pen"`, gated by an opt-in CSS modifier class. Rejected: it changes focus behavior, requires a JS path even on consumers who never see the problem, and ties the suppression mechanism to the library. A pure-styling override keeps the library mechanism-free, lets consumers scope the suppression however they want (app-wide, route, or per instance), and follows the library's existing CSS-variable contract pattern (e.g. `--ui5MiscUtilTote-borderRadius`, `--ui5MiscUtilToteSegment-padding`).

## Scope decisions

- **Pure CSS, no JS.** The library does not install pointer-input listeners or expose a property gating focus suppression. The contract is the CSS variable; the consumer's CSS layer sets the value.
- **Per-control, per-state variables.** Each existing `:focus-visible`, `:hover`, and (on `Tablar` / `AdvancedTablar`) resting `box-shadow` rule reads from a documented variable. Eight variables total.
- **No speculative additions.** Controls without a `:hover` rule do not gain one. `Tote` and `DynamicGrid` ship no hover styling and this spec does not add any. If a real scenario requires hover on those, that is a separate decision with its own UX argument.
- **Defaults preserve current behavior.** The `var(--ui5MiscUtilXxx-..., <current value>)` fallback keeps the visual identical for any consumer who does nothing.
- **Library CSS load order.** The library's stylesheet loads via `Lib.init` before consumer CSS declared via `sap.ui5.resources.css` in the manifest. Consumer rules with equal specificity win on cascade order alone, no `!important` required. The contract relies on this ordering and is documented as such.
- **Scope: gridvis only.** `ScannerInput` and any future non-gridvis controls are out of scope. The same mechanism can be applied later if the need surfaces.

## CSS variable contract

| Variable                                        | Used in rule                                                                                                     | Default fallback                                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `--ui5MiscUtilToteSegment-focusOutline`         | `.ui5MiscUtilToteSegment:focus-visible { outline: ...; }`                                                        | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`            |
| `--ui5MiscUtilTablarCell-focusOutline`          | `.ui5MiscUtilTablarCell:focus-visible { outline: ...; }`                                                         | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`            |
| `--ui5MiscUtilTablarCell-restingShadow`         | `.ui5MiscUtilTablarCell { box-shadow: ...; }`                                                                    | always-on shadow stack in `Tablar.less` (already chains through `--sapContent_ShadowColor`)         |
| `--ui5MiscUtilTablarCell-hoverShadow`           | `.ui5MiscUtilTablarCell:hover { box-shadow: ...; }`                                                              | hover shadow stack in `Tablar.less` (already chains through `--sapContent_ShadowColor`)             |
| `--ui5MiscUtilAdvancedTablarCell-focusOutline`  | `.ui5MiscUtilAdvancedTablarCell:focus-visible { outline: ...; }`                                                 | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`            |
| `--ui5MiscUtilAdvancedTablarCell-restingShadow` | `.ui5MiscUtilAdvancedTablarCell { box-shadow: ...; }`                                                            | always-on shadow stack in `AdvancedTablar.less` (already chains through `--sapContent_ShadowColor`) |
| `--ui5MiscUtilAdvancedTablarCell-hoverShadow`   | `.ui5MiscUtilAdvancedTablarCell:hover { box-shadow: ...; }`                                                      | hover shadow stack in `AdvancedTablar.less` (already chains through `--sapContent_ShadowColor`)     |
| `--ui5MiscUtilDynamicGrid-focusOutline`         | both `.ui5MiscUtilDynamicGridCell:focus-visible` and `.ui5MiscUtilDynamicGridPlaceholder:focus-visible` (shared) | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`            |

The focus-outline defaults chain through three SAP theme tokens (`--sapContent_FocusWidth`, `--sapContent_FocusStyle`, `--sapContent_FocusColor`), so theme variants (HC, dark, custom) propagate without each control reaching for theme tokens individually. The resolved width and style come from the active theme rather than a fixed value.

`Tablar` and `AdvancedTablar` cells carry both a resting and a hover `box-shadow`. CSS `box-shadow` is single-valued: the `:hover` rule replaces the resting rule rather than adding to it. To mute the cell drop-shadow consistently, consumers must set **both** `-restingShadow` and `-hoverShadow`; muting only one leaves an asymmetric "shadow appears or disappears on hover" artifact.

The `DynamicGrid` cell and placeholder rules deliberately share one variable. The two rules visualize related states of the same grid; a consumer who wants to suppress the focus indicator on `DynamicGrid` will want it suppressed on both. Per-rule overrides remain possible by writing a more specific selector in consumer CSS.

All gridvis CSS variables follow the family naming convention `--ui5MiscUtil<element>-<property>` (hyphen separator between namespace and property). The complete `DynamicGrid` set is `--ui5MiscUtilDynamicGrid-focusOutline`, `--ui5MiscUtilDynamicGridCell-{background,color,borderColor,borderRadius}`, `--ui5MiscUtilDynamicGridPlaceholder-{background,borderColor}`.

### Consumer override pattern

Setting any of these variables to `none` neutralizes the indicator. The override scope is whatever ancestor selector the consumer chooses, because CSS custom properties inherit:

```css
/* App-wide suppression for a warehouse / handheld build. */
.warehouseShell {
	--ui5MiscUtilToteSegment-focusOutline: none;
	--ui5MiscUtilAdvancedTablarCell-focusOutline: none;
	--ui5MiscUtilAdvancedTablarCell-restingShadow: none;
	--ui5MiscUtilAdvancedTablarCell-hoverShadow: none;
}

/* Per-instance suppression via a custom CSS class added to the control. */
.myMutedAdvancedTablar {
	--ui5MiscUtilAdvancedTablarCell-focusOutline: none;
}

/* Per-instance suppression by control id (UI5 wraps each control in a DOM
   element whose id matches the managed-object id). */
#myAdvancedTablarId {
	--ui5MiscUtilAdvancedTablarCell-focusOutline: none;
}
```

The mechanism is input-source-agnostic: setting any of these variables to `none` hides the indicator regardless of whether focus arrived via keyboard, pen, mouse, or touch. Consumers who want a conditional behavior (e.g. only on touch-only devices) compose the override with standard media queries (`@media (hover: none)`, `@media (pointer: coarse)`, etc.); the library does not ship the media-query selector itself.

## What does not change

- Focus _behavior_ is identical. Tapping a segment or cell still moves DOM focus to it; `selectedKey` updates on `Tote`; roving tabindex keeps working across all four controls. Only the visual indicator becomes consumer-controllable.
- No new properties, aggregations, or events on any control. Metadata is unchanged. `.gen.d.ts` files do not need to be regenerated.
- `:focus-visible` heuristics are unchanged. Keyboard-driven focus on a desktop browser still gets the ring (because the consumer has not suppressed it).
- No CSS rules are added on controls without an existing rule of that type. `Tote` and `DynamicGrid` get a focus variable only; `Tablar` and `AdvancedTablar` get focus and hover variables.
- Mouse-driven a11y is preserved. Suppression is a consumer opt-in; the default ring and shadow continue to satisfy WCAG focus-indicator requirements out of the box.

## Demo app

The `GridvisAdvancedTablar` view gains one new control next to the existing top-row toolbar:

- A `Switch` (or `CheckBox`) labelled "Mute focus / hover", bound to `playground>/muteFocusHover` (default `false`).
- Toggling adds or removes a `demoMuteFocusHover` class on the `AdvancedTablar` instance via the controller (`addStyleClass` / `removeStyleClass`, mirroring the existing class-toggle pattern).
- A demo-only CSS rule extending `packages/demo-app/webapp/css/gridvis-states.css` (shown below).
- An info button next to the Switch (`Button id="muteFocusHoverInfoBtn" icon="sap-icon://hint" type="Transparent" press=".onMuteFocusHoverInfoPress" class="sapUiNoMarginBegin"`), matching the existing `noDropInfoBtn` and `coordInfoBtn` patterns.
- A `Popover id="muteFocusHoverInfoPopover" title="Focus and hover indicators" placement="Bottom"` with one short paragraph: explains the library's CSS-variable contract, notes that the mute is universal (applies to keyboard focus too, not just pointer), names the warehouse / handheld scenario, and reproduces the override snippet so a reader can copy it into their own app.

```css
.demoMuteFocusHover {
	--ui5MiscUtilAdvancedTablarCell-focusOutline: none;
	--ui5MiscUtilAdvancedTablarCell-restingShadow: none;
	--ui5MiscUtilAdvancedTablarCell-hoverShadow: none;
}
```

The other gridvis demo views (`GridvisTote`, `GridvisTablar`, `GridvisDynamicGrid`) stay as they are. Anyone reading the AdvancedTablar info popover learns the pattern and can apply it to the other controls; their variable names follow the same convention.

## Documentation

`packages/lib/README.md`:

- Each gridvis control's existing CSS-variables list (mirrored from the LESS comment block at the top of each file) gains an entry per new variable. One short paragraph per control clarifying that suppressing focus or hover is purely cosmetic and recommended only when the consumer scenario justifies it.
- Cross-link from each gridvis section to the demo-app section showing the recipe.

`packages/demo-app/README.md`:

- Add a recipe in the AdvancedTablar section showing the `.demoMuteFocusHover` snippet, lifted verbatim from `gridvis-states.css`. Per the README hub convention, every consumer-tip recipe with a runnable snippet lives in the demo-app README.

LESS comment headers:

- The comment block at the top of each gridvis LESS file (already documenting the existing CSS variables) gains an entry per new variable. Tone: matching the existing one-line description per variable.

## File-level changes

LESS edits (the substantive change):

- `packages/lib/src/gridvis/tote/themes/base/Tote.less`: rewrite the `:focus-visible` rule to read from `--ui5MiscUtilToteSegment-focusOutline`. Update the top-of-file comment block.
- `packages/lib/src/gridvis/tablar/themes/base/Tablar.less`: rewrite the `:focus-visible` and `:hover` rules to read from `--ui5MiscUtilTablarCell-focusOutline` and `--ui5MiscUtilTablarCell-hoverShadow`. Update the comment block.
- `packages/lib/src/gridvis/advancedtablar/themes/base/AdvancedTablar.less`: same treatment for the AdvancedTablar variables. Update the comment block.
- `packages/lib/src/gridvis/dynamicgrid/themes/base/DynamicGrid.less`: rewrite both `:focus-visible` rules to share `--ui5MiscUtilDynamicGrid-focusOutline`. Update the comment block.

Demo app:

- `packages/demo-app/webapp/view/GridvisAdvancedTablar.view.xml`: add the Switch, info button, and Popover.
- `packages/demo-app/webapp/controller/GridvisAdvancedTablar.controller.ts`: add `muteFocusHover: false` to the playground-model seed in `onInit`; add the toggle handler (reads the flag and calls `addStyleClass` / `removeStyleClass` on the `AdvancedTablar` instance) and the info-popover handler (mirrors the existing `onCoordInfoPress` / `onNoDropInfoPress` shape).
- `packages/demo-app/webapp/css/gridvis-states.css`: add the `.demoMuteFocusHover` rule.
- `packages/demo-app/webapp/i18n/i18n.properties`: keys for the Switch label, info button tooltip, popover title, and popover body text.

Documentation:

- `packages/lib/README.md`: extend each gridvis control's CSS-variables documentation with the new entries; add a paragraph per control on cosmetic suppression.
- `packages/demo-app/README.md`: add the override recipe in the AdvancedTablar section.

No changes to:

- TypeScript source files for any gridvis control or element.
- `.gen.d.ts` files (no metadata changes).
- `library.ts` (no new types or controls).
- QUnit tests (the focus and hover _behavior_ is unchanged; the existing tests still cover it).
- Build, lint, or type config.

## Verification

Automated:

- `npm run check` (oxfmt + oxlint + ui5lint + tsc) passes after the LESS and demo-app edits.
- `npm test` continues to pass unchanged.
- No new QUnit tests. The contract is a CSS surface; functional tests cover behavior, which is unchanged.

Manual (run via `npm start`):

- Toggle the Switch in `GridvisAdvancedTablar`. With muting off, mouse-clicking a cell shows no focus ring (because of `:focus-visible`); keyboard Tab and arrow keys show the ring; hovering with a mouse paints the drop-shadow. With muting on, the focus ring stays hidden for keyboard navigation on that control instance, and the hover shadow stops painting on mouse hover.
- Open the info popover, copy the override snippet, paste it into a consuming app's CSS, confirm the behavior reproduces outside the demo.

Implementer-driven verification: during implementation, drive the manual checks above through the chrome-devtools MCP integration (navigate to the demo URL, snapshot the AdvancedTablar before and after toggling, screenshot the focus and hover states, verify outline / box-shadow values via `evaluate_script` against `getComputedStyle`). This gives a deterministic record without relying on the implementer's local browsing.

Browser caveat: Chrome's touch emulation in DevTools is not authoritative for verifying touch-specific focus or hover behavior; real touch hardware or Firefox is the reliable verification path for that narrower question. The CSS-variable mechanism itself is fully testable in any browser, including via chrome-devtools MCP.

## Out of scope and deferred

- **Library-wide pointer-input-mode tracking.** A `data-input-mode` attribute on `<html>` driven by a global `pointerdown` listener was considered and rejected for this iteration. Adds JS surface, fixes a problem the library does not yet have on its own surface, and the consumer-side CSS contract is sufficient for the warehouse vs desktop split.
- **`suppressPointerFocus` boolean property on each control.** Considered and rejected. Repetitive metadata, behavioral change (focus no longer moves on tap) is a bigger semantic shift than hiding a ring, and the CSS-variable contract is enough.
- **`onpointerdown` plus `preventDefault` for `pointerType === "touch" | "pen"`.** Rejected for the same reasons as above.
- **Hover styles on `Tote` or `DynamicGrid`.** Not added. The existing design intent is that those controls are read-mostly or backend-driven and should not have a hover affordance.
- **`ScannerInput` and any future non-gridvis control.** Out of scope.
- **Real-hardware verification as a CI gate.** The verification protocol is documented; mechanizing it would require a touch-screen test bench that the project does not have.

## Acceptance

- LESS edits in place across all four gridvis controls, with default fallbacks preserving current visuals.
- AdvancedTablar demo view shows the Switch, info button, and Popover. Toggling visibly suppresses the focus outline and hover shadow on the demo's `AdvancedTablar` instance only.
- Info popover content reproduces the consumer override snippet so a reader can copy it directly.
- `packages/lib/README.md` documents the new variables in each gridvis control section.
- `packages/demo-app/README.md` includes the override recipe under the AdvancedTablar section.
- LESS files' top-of-file comment blocks document the new variables.
- `npm run check` and `npm test` pass.
- Issue #54 closes on merge.
