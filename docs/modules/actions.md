> [Docs](../README.md) › Modules › `actions`

# actions

Computes button availability from the app's state instead of storing it. Each action has one pure rule that maps the state to an availability: `"enabled"`, `{ disabled: reasonKey }` or `"hidden"`. `ActionState` runs every rule after each state change and writes the results into one OneWay JSONModel, the view model, so nothing else writes availability. Every trigger (button press, keyboard shortcut, scanner submit) calls `execute(id)`, described under Methods. Like `FocusHandler`, it is controller-scoped.

API: [`ActionState`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/actions/ActionState) · [`StateMachine`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/actions/StateMachine) · Recipes: [actions](../recipes/actions.md) · Pattern: [Derived Action State](../patterns/derived-action-state.md)

New to the terms (state, rule, availability, step)? See the [Glossary](../patterns/derived-action-state.md#glossary).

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

| Path            | Value                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/<id>/enabled` | `true` when the availability is `"enabled"`; for ids in `explainWhenDisabled`, also when it is disabled (`explainWhenDisabled` has no effect on `"hidden"` actions)                        |
| `/<id>/visible` | `false` only when the availability is `"hidden"`                                                                                                                                           |
| `/<id>/reason`  | Translated reason while the action is disabled, else `""`                                                                                                                                  |
| `/busy`         | `true` while a handler runs                                                                                                                                                                |
| `/running`      | The id whose handler runs, `""` when idle                                                                                                                                                  |
| `/message`      | The last disabled reason, handler error or `setMessage()` text. Clears when a handler starts; a disabled reason also clears on a `setState` that changes a value (`Object.is`).            |
| `/messageType`  | For `MessageStrip type`: `Warning` for a disabled reason, `Error` for a failure, the `setMessage()` type, `Information` while `/message` is empty (`MessageStrip` does not support `None`) |

`busy`, `running`, `message` and `messageType` are reserved. Passing one of these ids, an empty action id (`""`), an action id containing `"/"`, or a rule without a handler throws in the constructor (TypeScript reports a missing handler at compile time; JavaScript apps get it in `onInit` instead of on the first press).

## Methods

| Method                               | Behavior                                                                                                                                                                                                      |
| :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `setState(patch)`                    | Shallow-merges `patch` and re-evaluates every rule, even if no top-level property changed (`Object.is`). Pass a new object reference when nested fields change so stale disabled reasons in `/message` clear. |
| `getState()` / `getAvailability(id)` | Reads current state or evaluated availability (`getAvailability` throws on an unknown id).                                                                                                                    |
| `execute(id, arg?)`                  | Single entry point for triggers. Queues behind earlier calls, re-checks the rule, passes `arg` to the handler, and never rejects. Resolves with `"executed"`, `"blocked"`, `"failed"`, or `"dropped"`.        |
| `setMessage(text, type)`             | Writes `/message` and `/messageType` (`""` clears it, e.g. `"Success"` for a confirmation). Clears automatically when the next queued handler starts.                                                         |
| `getModel()` / `refresh()`           | Returns the OneWay `JSONModel`; `refresh()` rebuilds it without a state change (for example after an async i18n bundle loads).                                                                                |
| `destroy()` / `isDestroyed()`        | Destroys the model; later `execute()` calls resolve `"dropped"` immediately without writing `/message`.                                                                                                       |

### Queueing, errors & i18n options

- **Queueing (`clearQueueOnError`, `dropWhileBusy`):** Set `clearQueueOnError: true` to drop already-queued calls behind a failing action (resolving `"dropped"` and preserving its error `/message`). Set `dropWhileBusy: true` to immediately resolve new calls as `"dropped"` without changing `/message` while another action is running or queued (makes `clearQueueOnError: true` a no-op, logged as a warning in the constructor, and also drops un-awaited `execute()` calls from inside a running handler).
- **Error text (`getErrorText`):** A failed handler writes `error.message` (or `"The action failed."`) to `/message`. Override with `getErrorText(error, id)`: return a string, `""` to write nothing (when `Messaging` already owns the error), or `undefined` to keep the default. Throwing inside `getErrorText` falls back to the default. Programming errors (unknown id, throwing rule) bypass `getErrorText` and write `ACTIONS_FAILED`. For OData errors, see [Data sources](../patterns/derived-action-state.md#data-sources-json-odata-rest).
- **Throwing rules:** Logged and treated as disabled so other actions and `/busy` keep updating.
- **Translations (`getText`, `i18n`, `hiddenReason`):** Pass `i18n` (`ResourceModel | ResourceBundle | Promise<ResourceBundle>`) to auto-refresh action reasons when async bundles resolve (without re-translating an already-shown `/message`), or `getText` for synchronous lookup (`getText` wins if both are passed; throws fall back to the key). Pressing a hidden action shows `"This action is not available here."` unless `hiddenReason` overrides the key.

## Requirements & design notes

- **Requirements:** TypeScript 5.4+ for `NoInfer` typings, `ui5.misc.util` in manifest library dependencies, and an `i18n` model with your reason keys. With `"lazy": true`, call `await Lib.load({ name: "ui5.misc.util" })` before constructing `ActionState`.
- **Reasons and tooltips:** Tooltips on disabled buttons reach mouse users only; keyboard and screen-reader users cannot focus them. List finalizing actions in `explainWhenDisabled` so a press writes the reason to `/message`.
- **Design notes:** Hide actions only for session settings (station, role, profile). One action runs at a time per instance, so every handler must settle (see [Limits](../patterns/derived-action-state.md#limits)). Availability is advisory; the server must still validate every request. Rules are pure functions, so test them as tables.
