> [Docs](../README.md) › Modules › `actions`

# actions

> API reference below. The pattern behind it (diagrams, where scenario variance goes, anti-patterns, a quick start) is in [Derived Action State](../patterns/derived-action-state.md). For consumer recipes see [Recipes: actions](../recipes/actions.md).

Computes button availability from the app's state instead of storing it. Each action has one pure rule that maps the state to an availability: `"enabled"`, `{ disabled: reasonKey }` or `"hidden"`. `ActionState` runs every rule after each state change and writes the results into one OneWay JSONModel, the view model, so nothing else writes availability. Every trigger (button press, keyboard shortcut, scanner submit) calls `execute(id)`, described under Methods. Like `FocusHandler`, it is controller-scoped.

New to the terms (state, rule, availability, step)? See the [Glossary](../patterns/derived-action-state.md#glossary).

| Export                                                                                                 | Module                               | Purpose                                                                                                                        |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `ActionState` (default)                                                                                | `ui5/misc/util/actions/ActionState`  | State, rules, view model, `execute()`                                                                                          |
| `Rule<S>`, `Availability`, `ActionStatus`, `ActionStateSettings`, `ActionMessageType`, `ExecuteResult` | same                                 | Types                                                                                                                          |
| `enabled()`, `disabled(reason)`, `hidden()`, `all(...rules)`                                           | same                                 | Build availability values; `all` keeps the most restrictive (`hidden` > `disabled` > `enabled`), and the first reason on a tie |
| `StateMachine<Step, Event>`, `can(machine, step, event)`, `next(machine, step, event)`                 | `ui5/misc/util/actions/StateMachine` | Optional step table (step → accepted actions), one input to the rules                                                          |

```typescript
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
			// null until an async bundle has loaded; refresh() below fills the texts in then
			getText: (key) => i18n.getProperty(key) ?? key,
		});
		this.getView()!.setModel(this.actions.getModel(), "actions");
		void Promise.resolve(i18n.getResourceBundle()).then(() => this.actions.refresh());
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

**View model** (bind OneWay; `actions>/pack/enabled`). Each action id holds an `ActionStatus`:

| Path            | Value                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/<id>/enabled` | `true` when the availability is `"enabled"`; for ids in `explainWhenDisabled`, also when it is disabled                                                                                    |
| `/<id>/visible` | `false` only when the availability is `"hidden"`                                                                                                                                           |
| `/<id>/reason`  | Translated reason while the action is disabled, else `""`                                                                                                                                  |
| `/busy`         | `true` while a handler runs                                                                                                                                                                |
| `/running`      | The id whose handler runs, `""` when idle                                                                                                                                                  |
| `/message`      | The last disabled reason, handler error or `setMessage()` text. Clears when a handler starts; a disabled reason also clears on a `setState` that changes a value (`Object.is`).            |
| `/messageType`  | For `MessageStrip type`: `Warning` for a disabled reason, `Error` for a failure, the `setMessage()` type, `Information` while `/message` is empty (`MessageStrip` does not support `None`) |

`busy`, `running`, `message` and `messageType` are reserved: an action with one of these ids throws in the constructor, and so does a rule without a handler (TypeScript reports that at compile time, JavaScript apps get it in `onInit` instead of on the first press).

**Methods**

- `setState(patch)` merges the patch (shallow) and runs the rules again. `getState()` and `getAvailability(id)` read.
- `execute(id, arg?)` is the single entry point: it queues behind earlier calls, checks the rule again, and passes `arg` to that call's handler. It never rejects; it resolves with `"executed"`, `"blocked"` or `"failed"`. A disabled action, a failing handler (logged as a warning) and a programming error (unknown id, throwing rule; logged) all end up in `/message`.
- A failed handler's `/message` text is the error's `message`, or the library's "The action failed." when it has none (`reject()` without a reason). The optional `getErrorText(error, id)` setting overrides it: return a text, `""` to write nothing (the error is already in `Messaging`), or `undefined` to keep the default. A `getErrorText` that throws is logged and the default is used. For OData errors see [Data sources](../patterns/derived-action-state.md#data-sources-json-odata-rest).
- A rule that throws is logged and its action shows as disabled, so the other actions and `/busy` keep updating.
- `setMessage(text, type)` writes a message to `/message` and its type to `/messageType` (`""` clears it), e.g. `"Success"` for a confirmation.
- `refresh()` rebuilds the view model without a state change (after an async i18n bundle loads).
- `destroy()` destroys the model; a later `execute` resolves `"blocked"` at once, so a caller acting on `"blocked"` checks first that its controller still exists.
- `getModel()` returns the view model; `getText` is the synchronous i18n lookup for reason keys. A `getText` that throws is logged and the key is shown. A press on a hidden action shows the library's "This action is not available here."; the `hiddenReason` setting names an app key instead.

**Requirements.** TypeScript 5.4 or later for the typings (`NoInfer`). The example expects `ui5.misc.util` in the manifest's library dependencies and an `i18n` model with the keys it uses. With `"ui5.misc.util": { "lazy": true }`, `await Lib.load({ name: "ui5.misc.util" })` before creating an `ActionState`, or the first default text loads the library's message bundle synchronously.

**Reasons and tooltips.** A tooltip on a disabled button reaches mouse users only; keyboard and screen-reader users cannot focus it. Where the user needs the reason, list the action in `explainWhenDisabled` so a press writes it to `/message`.

**Design notes.** Hide only for session settings (station, role, profile). Use `explainWhenDisabled` for finalizing actions. One action runs at a time per instance, so every handler must settle, see [Limits](../patterns/derived-action-state.md#limits). Availability is advisory; the server must check every request again. Rules are pure functions, so test them as tables.
