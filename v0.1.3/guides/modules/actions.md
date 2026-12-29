# actions

Use `ActionState` to decide when an action is available and `ConfirmAction` to ask for confirmation before running it.

- **`ActionState`** (plus optional `StateMachine`): computes button availability from app state instead of storing it. Each action has one pure rule that maps state to `"enabled"`, `{ disabled: reasonKey }`, or `"hidden"`. `ActionState` writes the results into one OneWay `JSONModel`, and every trigger (button press, shortcut, scanner submit) calls `execute(id)`.
- **[`ConfirmAction`](#confirmaction-ui5miscutilactionsconfirmaction)**: standalone Slide-to-Confirm and Hold-to-Confirm UI5 control (`Bar`, `CircleFill`, `CircleRing`) for irreversible warehouse actions without modal confirmation dialogs.

Like `FocusHandler`, `ActionState` is controller-scoped.

API: [`ActionState`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/actions/ActionState.md) · [`ConfirmAction`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/actions/ConfirmAction.md) · [`StateMachine`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/actions/StateMachine.md) · Recipes: [actions](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/actions.md) · Pattern: [Derived Action State](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md)

New to the terms (state, rule, availability, step)? See the [Glossary](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md#glossary).

## Quick start

```ts
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import { InvisibleMessageMode } from "sap/ui/core/library";
import Controller from "sap/ui/core/mvc/Controller";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import ActionState, { all, disabled, enabled, type Rule } from "ui5/misc/util/actions/ActionState";

type State = { huOpen: boolean; itemsPacked: number };
type Action = "pack" | "close";

const needHu: Rule<State> = (s) => (s.huOpen ? enabled() : disabled("actions.reason.openHuFirst"));

/** @namespace my.app.controller */
export default class Packing extends Controller {
	private actions!: ActionState<State, Action>;

	public onInit(): void {
		const i18n = this.getOwnerComponent()!.getModel("i18n") as ResourceModel;
		this.actions = new ActionState<State, Action>({
			state: { huOpen: true, itemsPacked: 0 },
			rules: {
				pack: needHu,
				close: all(needHu, (s) =>
					s.itemsPacked > 0 ? enabled() : disabled("actions.reason.huEmpty"),
				),
			},
			handlers: { pack: () => this.pack(), close: () => this.close() },
			explainWhenDisabled: ["close"], // finalizing action: stays pressable, a press shows the reason
			i18n, // loads and refreshes automatically when the ResourceModel's async bundle resolves
		});
		this.getView()!.setModel(this.actions.getModel(), "actions");
	}

	public onExit(): void {
		this.actions.destroy();
	}

	public async onAction(action: Action): Promise<void> {
		const result = await this.actions.execute(action);
		// A MessageStrip is no live region, so announce it. Read right after the await:
		// the next queued action starts only after this line.
		const message = this.actions.getModel().getProperty("/message") as string;
		if (!message) return;
		InvisibleMessage.getInstance().announce(
			message,
			result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
		);
	}

	private async pack(): Promise<void> {
		const response = await fetch("/api/hu/pack", {
			method: "POST",
			signal: AbortSignal.timeout(10_000),
		});
		if (!response.ok) throw new Error(await response.text()); // shown in /message
		const { itemsPacked } = (await response.json()) as { itemsPacked: number };
		this.actions.setState({ itemsPacked });
	}

	private async close(): Promise<void> {
		// ... request, then this.actions.setState({ huOpen: false })
	}
}
```

```xml
<MessageStrip text="{actions>/message}" type="{actions>/messageType}"
	visible="{= !!${actions>/message} }" showIcon="true" />
<Button text="{i18n>pack}" press=".onAction('pack')"
	enabled="{actions>/pack/enabled}" tooltip="{actions>/pack/reason}" />
<Button text="{i18n>close}" type="Emphasized" press=".onAction('close')"
	enabled="{actions>/close/enabled}" tooltip="{actions>/close/reason}" />
```

## View model

Bind OneWay (for example `actions>/pack/enabled`). Each action id holds an `ActionStatus`:

| Path            | Value                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/<id>/enabled` | `true` when `"enabled"` (also when disabled for IDs in `explainWhenDisabled`; no effect on `"hidden"`).                                                                        |
| `/<id>/visible` | `false` only when `"hidden"`.                                                                                                                                                  |
| `/<id>/reason`  | Translated reason while disabled, or `""`.                                                                                                                                     |
| `/busy`         | `true` while a handler runs.                                                                                                                                                   |
| `/running`      | Running action ID, or `""` when idle.                                                                                                                                          |
| `/message`      | Last disabled reason, handler error, or `setMessage()` text. Clears when a handler starts; disabled reasons also clear when `setState()` changes a value (`Object.is`).        |
| `/messageType`  | `MessageStrip type`: `Warning` (disabled reason), `Error` (failure), `setMessage()` type, or `Information` while `/message` is empty (`MessageStrip` does not support `None`). |

`busy`, `running`, `message`, and `messageType` are reserved IDs. The constructor throws if you pass a reserved ID, an empty ID (`""`), an ID containing `"/"`, or a rule without a handler. TypeScript reports a missing handler at compile time. JavaScript apps get the error in `onInit` instead of on the first press.

## Methods

| Method                               | Behavior                                                                                                                                                                                                        |
| :----------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setState(patch)`                    | Shallow-merges `patch` and re-evaluates every rule, even when no top-level property changed (`Object.is`). Pass a new object reference when nested fields change so stale disabled reasons in `/message` clear. |
| `getState()` / `getAvailability(id)` | Reads current state or evaluated availability (`getAvailability` throws on an unknown ID).                                                                                                                      |
| `execute(id, arg?)`                  | Single entry point for triggers. Queues behind earlier calls, re-checks the rule, passes `arg` to the handler, and never rejects. Resolves with `"executed"`, `"blocked"`, `"failed"`, or `"dropped"`.          |
| `setMessage(text, type)`             | Writes `/message` and `/messageType` (`""` clears it, for example `"Success"` for a confirmation). Clears automatically when the next queued handler starts.                                                    |
| `getModel()` / `refresh()`           | Returns the OneWay `JSONModel`. `refresh()` rebuilds the model without a state change (for example, after an async i18n bundle loads).                                                                          |
| `destroy()` / `isDestroyed()`        | Destroys the model. Later `execute()` calls resolve `"dropped"` immediately without writing `/message`.                                                                                                         |

### Queueing, errors & i18n options

- **Queueing (`clearQueueOnError`, `dropWhileBusy`):** Set `clearQueueOnError: true` to drop already-queued calls behind a failing action. Dropped calls resolve `"dropped"` and keep the error `/message`. Set `dropWhileBusy: true` to resolve new calls as `"dropped"` immediately without changing `/message` while another action runs or waits in the queue. With `dropWhileBusy: true`, `clearQueueOnError: true` becomes a no-op and logs a warning in the constructor. `dropWhileBusy: true` also drops un-awaited `execute()` calls made inside a running handler.
- **Error text (`getErrorText`):** A failed handler writes `error.message` (or `"The action failed."`) to `/message`. Override this with `getErrorText(error, id)`. Return a string, `""` to write nothing (when `Messaging` already owns the error), or `undefined` to keep the default. If `getErrorText` throws, `ActionState` falls back to the default. Programming errors (unknown ID or throwing rule) bypass `getErrorText` and write `ACTIONS_FAILED`. For OData errors, see [Data sources](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md#data-sources-json-odata-rest).
- **Throwing rules:** `ActionState` logs throwing rules and treats them as disabled so other actions and `/busy` keep updating.
- **Translations (`getText`, `i18n`, `hiddenReason`):** Pass `i18n` (`ResourceModel | ResourceBundle | Promise<ResourceBundle>`) to refresh action reasons automatically when async bundles resolve. Auto-refresh does not re-translate an already-shown `/message`. Pass `getText` for synchronous lookup; throws from `getText` always fall back to the key. If you pass both, `getText` wins. Pressing a hidden action shows `"This action is not available here."` unless `hiddenReason` overrides the key.

## ConfirmAction (`ui5.misc.util.actions.ConfirmAction`)

`ConfirmAction` is a standalone UI5 control for irreversible warehouse actions (for example, _Close HU_ or _Post Goods Issue_) without a modal confirmation dialog. It does not import `ActionState`, but binds declaratively to `ActionState`'s view model (`enabled`, `visible`, `disabledReason`, `busy`).

![ConfirmAction Slide-to-Confirm and Hold-to-Confirm CircleRing controls in the demo playground](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/confirm-action-controls.png)

### Modes and semantics

- **`mode="Slide"` (default):** Operator drags a thumb across the track past an internal `85%` threshold. `touch-action: pan-y` plus an `8 px` directional deadzone lets vertical scrolling win over accidental swipes while pointer capture keeps gloved horizontal drags locked. Crossing `85%` snaps the fill to `100%` and elevates the thumb as a commit cue; releasing early snaps back cleanly.
- **`mode="Hold"`:** Operator presses and holds for `holdDurationMs` (default `800`, clamped to `[200, 10000]`) with a `12 px` tremor tolerance. Supports three visual variants via **`holdVariant` (`ConfirmHoldVariant`)**: `"Bar"` (default linear fill), `"CircleFill"` (circular button with outward-growing radial fill), and `"CircleRing"` (circular button with a perimeter SVG progress ring). Configure circular diameter for both `CircleFill` and `CircleRing` via `--ui5MiscUtilConfirmAction-circleSize` (default `6rem` Cozy / `5rem` Compact).
- **`type` (`ConfirmActionType`):** `"Default"`, `"Emphasized"`, `"Accept"`, `"Reject"`, or `"Attention"`.
- **Event-only lifecycle:** `ConfirmAction` resets its gesture progress and fires `confirm({ method })` (`"slide" | "hold" | "keyboard" | "tap"`). When the `confirm` handler sets `busy="true"` synchronously, the control holds its committed filled state (thumb seated at the end in `Slide` mode, full fill/ring in `Hold` mode) under UI5's native `BusyIndicator` until `setBusy(false)`. For synchronous handlers, it plays a brief `280 ms` confirmation pulse (skipped under reduced motion) before returning to idle. Bind `busy` and surface outcomes through `ActionState` / `MessageStrip` so the control never shows a premature checkmark before the backend confirms.

### Accessibility (WCAG 2.2 SC 2.5.7) and `ActionState` binding

- **Two-step Arm -> Confirm fallback:** Pressing <kbd>Space</kbd> or <kbd>Enter</kbd> once (or tapping once without dragging in `Slide` mode) arms the control for `5000 ms` (`armedText` or localized `"Press again to confirm: <text>"`, shortened to `"Confirm: <text>"` inside circular Hold buttons while announcing the full prompt to screen readers). A second activation fires `confirm`; <kbd>Escape</kbd> or `blur` cancels. The control ignores held-key auto-repeat.
- **`disabledReason` & `blockedPress`:** Displays the translated reason inline below the track and wires it into `aria-describedby` (touch devices have no hover tooltips). When `enabled="true"`, `busy="false"`, and trimmed `disabledReason` is non-empty (`explainWhenDisabled`), the control blocks slide/hold gestures and fires `blockedPress({ reason })` on a single tap or <kbd>Space</kbd>/<kbd>Enter</kbd>.
- **Text-only & icon-only (`Hold` mode):** Leave `icon` empty for a text-only button. Leave `text` empty and set `icon` for a compact icon-only button: `Bar` defaults to a square `height × height`, and circular variants shrink with `width` or `--ui5MiscUtilConfirmAction-circleSize`. Always set `tooltip` on icon-only buttons: it supplies `aria-label`, `title` and the armed/confirmed announcements.
- **External labels:** `ariaLabelledBy`, `<Label labelFor>` and form labels come before the `text` or `tooltip` name and do not replace it.
- **Forms:** Implements `sap.ui.core.IFormContent`. A form stretches `Slide` and text `Bar` buttons without an explicit `width` to the cell. Circular and icon-only `Hold` buttons opt out and keep their natural size.
- **Theming & RTL:** Supports the Horizon and Quartz (`sap_fiori_3*`) themes including high contrast, `@media (forced-colors: active)`, `@media (prefers-reduced-motion: reduce)`, and RTL. Labels keep their contrast over both unfilled and filled portions.

For XMLView and controller wiring, see [Slide-to-Confirm and Hold-to-Confirm with `ActionState`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/actions.md#recipe-slide-to-confirm-and-hold-to-confirm-with-actionstate).

### CSS Custom Properties

Override on `:root`, a container, or an individual `.ui5MiscUtilConfirmAction` instance. Color overrides win over the semantic `type` defaults while `@media (forced-colors: active)` continues to enforce system colors.

| Property                                      | Default                                                                              | Controls                                                                       |
| :-------------------------------------------- | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| `--ui5MiscUtilConfirmAction-height`           | `3rem` Cozy, `2.5rem` Compact                                                        | Track/button height (`Slide` and `Hold` `Bar`)                                 |
| `--ui5MiscUtilConfirmAction-thumbWidth`       | Inner track height (`height - 2 * (padding + border)`)                               | Draggable thumb width in `Slide` mode (square & concentric by default)         |
| `--ui5MiscUtilConfirmAction-circleSize`       | `6rem` Cozy, `5rem` Compact                                                          | Circle diameter for `CircleFill` and `CircleRing`                              |
| `--ui5MiscUtilConfirmAction-borderRadius`     | `var(--sapButton_BorderCornerRadius, var(--sapElement_BorderCornerRadius, 0.5rem))`  | Track corner radius (thumb derives concentric `max(0px, R - pad - border)`)    |
| `--ui5MiscUtilConfirmAction-trackBackground`  | Semantic `--sapButton_*_Background`                                                  | Unfilled track/button background (and blocked thumb background)                |
| `--ui5MiscUtilConfirmAction-trackBorderColor` | Semantic `--sapButton_*_BorderColor` (`CircleRing` idle ring defaults to track text) | Unfilled track border, `CircleRing` idle ring stroke, and HCB/HCW thumb border |
| `--ui5MiscUtilConfirmAction-trackTextColor`   | Semantic `--sapButton_*_TextColor`                                                   | Unfilled label and icon color (and blocked thumb icon/border color)            |
| `--ui5MiscUtilConfirmAction-fillBackground`   | Semantic fill accent (`--sapButton_Emphasized_Background` / inverted role)           | Progress fill, `Slide` thumb, armed border, and `CircleRing` active arc        |
| `--ui5MiscUtilConfirmAction-fillTextColor`    | Semantic inverted fill text color                                                    | Filled-region label and `Slide` thumb icon color                               |

```css
.myEmergencyConfirm.ui5MiscUtilConfirmAction {
	--ui5MiscUtilConfirmAction-circleSize: 7rem;
	--ui5MiscUtilConfirmAction-fillBackground: #6f2da8;
	--ui5MiscUtilConfirmAction-fillTextColor: #ffffff;
}
```

## Requirements & design notes

- **Requirements:** Use TypeScript 5.4+ for `NoInfer` typings, add `ui5.misc.util` to manifest library dependencies, and provide an `i18n` model with your reason keys. With `"lazy": true`, call `await Lib.load({ name: "ui5.misc.util" })` before constructing `ActionState`.
- **Reasons and tooltips:** Tooltips on disabled buttons reach mouse users only. Keyboard and screen-reader users cannot focus disabled buttons. List finalizing actions in `explainWhenDisabled` so a press writes the reason to `/message`.
- **Design notes:** Hide actions only for session settings (station, role, or profile). Only one action runs at a time per instance, so every handler must settle (see [Limits](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md#limits)). Availability is advisory. The server must still validate every request. Rules are pure functions, so test them as tables.
