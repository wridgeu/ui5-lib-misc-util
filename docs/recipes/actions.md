> [Docs](../README.md) › [Recipes](README.md) › `actions`

# actions

`ActionState` computes button availability from the screen state and runs every trigger through one entry point, `execute()`. `ConfirmAction` pairs with `ActionState` (or standalone) to protect irreversible warehouse actions with Slide-to-Confirm and Hold-to-Confirm gestures. The packing station demo opens a handling unit (HU), packs items, weighs crates, closes the HU, and prints a label; the `ConfirmAction` demo exercises Slide/Hold gestures, `disabledReason`, and `blockedPress`. Nothing in either controller sets `enabled` directly. See [Derived Action State](../patterns/derived-action-state.md) for the full pattern, diagrams, and anti-patterns. If you are new to the terms (state, rule, availability, step, `execute()`), start with the [Glossary](../patterns/derived-action-state.md#glossary).

**Demo views:** [`view/Actions.view.xml`](../../packages/demo-app/webapp/view/Actions.view.xml) · [`controller/Actions.controller.ts`](../../packages/demo-app/webapp/controller/Actions.controller.ts) · [`model/packingActions.ts`](../../packages/demo-app/webapp/model/packingActions.ts) · [`view/ConfirmAction.view.xml`](../../packages/demo-app/webapp/view/ConfirmAction.view.xml) · [`controller/ConfirmAction.controller.ts`](../../packages/demo-app/webapp/controller/ConfirmAction.controller.ts)

**Lib reference:** [actions](../modules/actions.md)

## Recipe: rules and state updates in a file without UI5 controls

Keep the state type, step table, rules, and state updates in one module. That module imports nothing from UI5 except this library. The controller wires it up, and unit tests verify it as decision tables. `inStep(action, reason)` turns the step table into a rule. It enables the action when the current step accepts it, and otherwise disables the action with `reason`.

<<< ../../packages/demo-app/webapp/model/packingActions.ts#doc:actions-machine

See: [`packingActions.ts`](../../packages/demo-app/webapp/model/packingActions.ts).

## Recipe: controller-scoped lifecycle, one `onAction` for every button

Create the `ActionState` in `onInit`, set its model as `actions`, and destroy it in `onExit`. Every button and shortcut ends in `onAction` with its id (see the shortcut recipe below).

<<< ../../packages/demo-app/webapp/controller/Actions.controller.ts#doc:actions-lifecycle

See: [`Actions.controller.ts`](../../packages/demo-app/webapp/controller/Actions.controller.ts).

## Recipe: handlers change data, availability follows

A handler never touches availability. It changes the domain data and passes the new state to `setState`. Here the state is simply the `packing` model's data, so passing it on is one line.

<<< ../../packages/demo-app/webapp/controller/Actions.controller.ts#doc:actions-run

See: [`Actions.controller.ts`](../../packages/demo-app/webapp/controller/Actions.controller.ts).

## Recipe: bind enabled, visible, busy and the reason

`/messageType` sets the strip color: `Warning` for a disabled reason, `Error` for a failed handler, or the type passed to `setMessage(text, type)`. For example, the demo reports a printed label as `Success`.

<<< ../../packages/demo-app/webapp/view/Actions.view.xml#doc:actions-message-strip

<<< ../../packages/demo-app/webapp/view/Actions.view.xml#doc:actions-footer-buttons

See: [`Actions.view.xml`](../../packages/demo-app/webapp/view/Actions.view.xml).

## Recipe: buttons and shortcuts through one `CommandExecution`

`CommandExecution` maps a command to an event, and the manifest assigns a shortcut to each command. A button with `press="cmd:CloseHu"` fires the same command, so the button and its shortcut share one wiring. Hovering over an enabled button shows its shortcut ("Ctrl+Enter", after any reason text). The `CommandExecution` stays enabled while the action is disabled, so a blocked shortcut still reaches `execute()` and shows the reason. Only Print label binds `visible`: a hidden action must not register a shortcut, so Ctrl+P falls through to the browser when no printer is available. Close HU and Print label disable their `CommandExecution` while their own action runs. This is the keyboard counterpart of `busy` on their buttons: `busy` blocks only clicks on the button itself, so without disabling the command, a second Ctrl+P would queue and print another label. A disabled `CommandExecution` still swallows its key, so the browser print dialog stays closed.

```json
"commands": {
	"OpenHu": { "shortcut": "Shift+F7" },
	"PackItem": { "shortcut": "F8" },
	"WeighHu": { "shortcut": "F9" },
	"CloseHu": { "shortcut": "Ctrl+Enter" },
	"PrintLabel": { "shortcut": "Ctrl+P" }
},
```

<<< ../../packages/demo-app/webapp/view/Actions.view.xml#doc:actions-commands

See: [`manifest.json` `sap.ui5/commands`](../../packages/demo-app/webapp/manifest.json) and [`Actions.view.xml`](../../packages/demo-app/webapp/view/Actions.view.xml).

## Recipe: Slide-to-Confirm and Hold-to-Confirm with `ActionState`

![ConfirmAction Slide-to-Confirm and Hold-to-Confirm CircleRing controls in the demo playground](assets/confirm-action-controls.png)

Bind `ConfirmAction` directly to an `ActionState` view model. `disabledReason` renders inline for touch operators without tooltips, and `blockedPress` lets `explainWhenDisabled` actions report the missing precondition on a single tap instead of forcing a full drag. In `mode="Hold"`, set `holdVariant` to `"Bar"` (default linear fill), `"CircleFill"` (outward-growing radial fill), or `"CircleRing"` (perimeter SVG progress ring); omit `icon` for text-only buttons or omit `text` (with `tooltip` or `ariaLabelledBy`) for compact icon-only buttons, and customize sizing or colors via the [CSS Custom Properties](../modules/actions.md#css-custom-properties) (`--ui5MiscUtilConfirmAction-circleSize`, colors, height, and border radius).

<<< ../../packages/demo-app/webapp/view/ConfirmAction.view.xml#doc:confirm-slide-actionstate

<<< ../../packages/demo-app/webapp/view/ConfirmAction.view.xml#doc:confirm-hold-actionstate

<<< ../../packages/demo-app/webapp/controller/ConfirmAction.controller.ts#doc:confirm-handlers

See: [`ConfirmAction.view.xml`](../../packages/demo-app/webapp/view/ConfirmAction.view.xml) and [`ConfirmAction.controller.ts`](../../packages/demo-app/webapp/controller/ConfirmAction.controller.ts).

## Known gotchas

- **Close HU never goes gray.** It is listed in `explainWhenDisabled`, so it stays pressable. Pressing it writes the missing precondition to the MessageStrip. This behavior is intended for finalizing actions. The Availability panel also shows the reason before you press.
- **A second Pack item press while one runs is queued.** The queued press evaluates against the state left by the first run. A second "Pack item" on the last open item reports "All items are packed. Start a new delivery." instead of packing a missing item.
- **Busy is only on Close HU and Print label.** `busy` blocks taps on that button and key presses while the button has focus. A shortcut pressed elsewhere still queues. Pack item queues on purpose. A repeated Close HU (a second tap queued behind Pack item, or Ctrl+Enter twice) evaluates on the closed step. It reports "Open an HU first." (or "All items are packed. Start a new delivery." once every item is packed). The rule stops the repeat, not `busy` ([why](../patterns/derived-action-state.md#quick-start)).
- **Controls that change state outside `execute()` go read-only, not disabled, while an action runs.** Disabling a focused Select or CheckBox drops focus out of the view, which stops the view's `CommandExecution` shortcuts. The Scenario controls bind `editable` instead. Disabling a focused button (New delivery while busy, or Open HU once an HU is open) does not break shortcuts. UI5 1.140 moves focus to a neighboring control in the view.
- **Unticking the printer hides Print label.** Temporary conditions disable an action with a reason instead.
- **Every reason is an i18n key** under `actions.reason.*`.
- **`ConfirmAction` does not implement `sap.m.IOverflowToolbarContent`.** Inside an `OverflowToolbar`, it cannot move into the overflow popover, and `Slide` mode defaults to `width: 100%` (`min-width: min(14rem, 100%)`). Set an explicit `width` in toolbars or place `Slide` controls in a dedicated action container.
- **Any non-empty trimmed `disabledReason` blocks `ConfirmAction` gestures even when `enabled="true"`.** With `enabled="true"` (`explainWhenDisabled`), a tap or <kbd>Space</kbd>/<kbd>Enter</kbd> fires `blockedPress({ reason })` instead of arming or confirming; with `enabled="false"`, neither event fires.
- **Import runtime enum objects from `ui5/misc/util/library`.** `ConfirmMode.ts`, `ConfirmActionType.ts`, `ConfirmHoldVariant.ts`, and `ConfirmMethod.ts` are type-only modules (`import type`); importing them at runtime resolves to `undefined` in UI5. Compare with string literals (`"Slide"`, `"Hold"`, `"CircleRing"`, `"slide"`) or import `{ ConfirmMode, ConfirmActionType, ConfirmHoldVariant, ConfirmMethod } from "ui5/misc/util/library"`.
- **Set `busyIndicatorDelay="0"` on `ConfirmAction` when binding `busy`.** Gestures block immediately when `busy="true"`, while UI5 delays the busy spinner by `1000 ms` unless `busyIndicatorDelay="0"` is set.
- **Provide `tooltip` (or `ariaLabelledBy` / `<Label labelFor>`) on icon-only `ConfirmAction` controls.** When `text` is empty in `Hold` mode, `tooltip` supplies `aria-label`, `title`, and screen-reader armed/confirmed announcements.
- **Circular and icon-only `ConfirmAction` buttons do not fill a form cell.** They sit at the start of the cell. `Slide` and text `Bar` buttons fill it unless you set `width`.
- **Set a fixed `width` on side-by-side circular `ConfirmAction` controls with dynamic `disabledReason`.** Circular `Hold` variants (`CircleFill`, `CircleRing`) center the circle inside the control box. Binding `width="12rem"` (or another fixed slot width) keeps the circle position stable when `disabledReason` appears or clears.
