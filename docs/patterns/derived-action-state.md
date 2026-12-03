> [Docs](../README.md) › Patterns › Derived Action State

# Derived Action State

A UI5 pattern for screens whose buttons are enabled, disabled, shown or hidden depending on the scenario, the process step and the UI state: packing, picking and putaway stations, approval screens, wizards. Instead of setting button flags by hand, you keep one **state** object, write one **rule** per action, and let the library compute (**derive**) whether each button is enabled. Every press, shortcut or scan then goes through **one entry point**, `execute()`.

The library ships this as the [`actions`](../modules/actions.md) module (`ActionState`, `StateMachine`). The code is small enough to copy instead: see [Use it without the library](#use-it-without-the-library).

## Contents

- [The problem](#the-problem)
- [How the parts connect](#how-the-parts-connect)
- [Glossary](#glossary)
- [How it fits a UI5 app](#how-it-fits-a-ui5-app)
- [Hidden, disabled, or pressable with a reason](#hidden-disabled-or-pressable-with-a-reason)
- [Process steps](#process-steps)
- [Where scenario variance goes](#where-scenario-variance-goes)
- [Data sources: JSON, OData, REST](#data-sources-json-odata-rest)
- [Quick start](#quick-start)
- [Testing](#testing)
- [Anti-patterns](#anti-patterns)
- [Limits](#limits)
- [Related patterns](#related-patterns)
- [Use it without the library](#use-it-without-the-library)

## The problem

The common approach is a "button model": an extra JSONModel with `/buttons/<name>/enabled` that every button binds to. Controller code sets those flags after each request, often as one hand-written snapshot per situation (no handling unit (HU) open, HU open, HU closed). It works for a while, then:

- **Flags drift.** Each snapshot has to list every flag. A flag that a snapshot forgets keeps its old value, so the result depends on call order (`setData(snapshot, true)` merges and keeps keys the snapshot does not mention).
- **The rules are spread out.** Some live in snapshot methods, some in controllers after each request, some in XML expressions that mix models. The keyboard and scanner event handlers check the same flags again.
- **Nothing says why.** A disabled button, or a function key that does nothing, gives the user no hint what to do next.
- **It cannot be tested** without rendering the view and replaying the call sequence.

Moving the rules into a backend configuration table does not fix this by itself. The frontend still needs one boolean per button, and someone still writes it. What has to change is **who writes the booleans**: nobody should. They should be computed from the state.

## How the parts connect

**Only the library writes the view model.** Controllers change data; availability follows. Each term is explained, with an example from the demo, in the [Glossary](#glossary).

```mermaid
flowchart LR
  subgraph sources["Sources (owned by the app)"]
    D["Domain data<br/>OData, REST, JSON"]
    U["UI state<br/>selection, input, step"]
    S["Session<br/>station, role, profile"]
  end
  D --> St[("State<br/>setState")]
  U --> St
  S --> St
  St --> R{{"Rules<br/>pure, one per action"}}
  R --> M["View model 'actions'<br/>OneWay, read-only"]
  M --> V["XML bindings<br/>enabled, visible, tooltip"]
  V -- "press, key, scan" --> E["execute(id)"]
  E -- "check again" --> R
  E -- "enabled" --> H["Handler"]
  H -- "changes" --> D
```

The loop only goes one way. A handler never sets availability. It changes the data, passes the new state to `setState`, and the rules produce the new view model.

```mermaid
sequenceDiagram
  actor User
  participant View
  participant AS as ActionState
  participant Handler
  participant Data as Domain data
  User->>View: press "Pack item" twice quickly
  View->>AS: execute("packItem")
  View->>AS: execute("packItem")
  Note over AS: second call waits in the queue
  AS->>AS: rule allows the first call
  AS->>Handler: run (/busy = true)
  Handler->>Data: post, then update the data
  Handler->>AS: setState(...)
  AS-->>View: updated view model
  AS->>AS: second call: rule checked on the NEW state
  alt still enabled
    AS->>Handler: run
  else disabled now
    AS-->>View: /message = reason
  end
```

## Glossary

The terms in the order you meet them, and where you may already know them from. Examples come from the demo packing station, where a worker packs the items of a delivery into a handling unit (HU, a box or crate).

### Core terms

**Action.** Something the user can trigger: a button, a keyboard shortcut, a scan. Each action has a short id (`openHu`, `packItem`, `closeHu`). One action can have a button, a shortcut and a scanner command, and they all share one availability.

**State.** One plain object of your own type (`PackingState`) that describes the current situation: `step: "packing"`, `itemsPacked: 2`, `packagingType: "CRATE"`, `stationHasPrinter: false`. It answers "what is true right now?", never "what may the user do?". You pass it as `state` at the start and update it with `setState(patch)`, which merges the patch shallowly, like React's `setState`. Read it back with `getState()`.

**Rule.** A function that takes the state and returns the availability of one action. It is pure: same state in, same result out, no UI5 calls, no requests, no side effects. That makes rules easy to test as tables. Example: "Close HU needs at least one packed item" is `(s) => (s.itemsPacked > 0 ? enabled() : disabled("actions.reason.huEmpty"))`. `all(ruleA, ruleB, ...)` combines several conditions into one rule.

**Availability.** What a rule returns, one of three values:

- `"enabled"` (or `enabled()`): the action can run.
- `{ disabled: reasonKey }` (or `disabled(reasonKey)`): the action exists but cannot run right now, and `reasonKey` says why.
- `"hidden"`: the action does not exist in this scenario, for example Print label on a station without a printer.

`getAvailability(id)` returns it for one action.

**Reason.** The i18n key in a disabled result (`actions.reason.weighCrateFirst`), translated through `i18n` or your `getText` callback. A disabled action always has one, so the user can be told what to do next.

**Handler.** The function that does the work when an action runs: send the request, change the data, then call `setState`. One handler per action id, passed as `handlers`. A handler never sets availability.

### What the library provides

**View model.** The read-only JSONModel (`getModel()`) the view binds to, conventionally named `actions`. It is computed from the state and the rules, never written by hand, and it is rebuilt after every state change. For each action id it holds an `ActionStatus`: `/<id>/enabled`, `/<id>/visible` and `/<id>/reason`.

**`execute(id)`.** The single entry point every trigger goes through. It waits for a running action to finish (a queue), checks the rule again on the state of that moment, and then either runs the handler or writes the reason to `/message`. It never rejects and resolves with an `ExecuteResult`: `"executed"`, `"blocked"`, `"failed"`, or `"dropped"` (dropped after `destroy()`, by `dropWhileBusy`, or by `clearQueueOnError`).

**`explainWhenDisabled`.** A list of action ids that stay pressable while disabled; a press shows the reason instead of doing nothing. Use it for finalizing actions such as Close HU, Confirm or Post, where a grey button would leave the user guessing.

**`/busy` and `/running`.** `/busy` is `true` while any handler runs, like a UI5 control's `busy` flag. `/running` holds the id of that action (`"closeHu"`), or `""` when idle.

**`/message` and `/messageType`.** `/message` holds the last disabled reason, handler error or `setMessage(text, type)` text; the [actions API view-model table](../modules/actions.md) says when it clears. `/messageType` is its type (`Information`, `Success`, `Warning`, `Error`), ready to bind to a UI5 `MessageStrip`.

### Process terms

**Step.** Where the screen is in a process, stored as one value in the state: `step: "noHu"` (no HU open), `"packing"` (an HU is open), `"closed"` (the HU is closed). One `step` value replaces several booleans such as `huOpen` and `huClosed`, which could contradict each other.

**Step table.** An optional `StateMachine<Step, Action>` object listing, for each step, the actions it accepts and the step each leads to; see [Process steps](#process-steps).

### Scenario terms

**Scenario.** The context the screen runs in: packaging type, delivery type, station hardware, user role. A scenario changes which rules disable what, not the code of the screen.

**Session setting.** A value in the state that does not change while the user works: the station has no printer, the user's role, the warehouse profile.

**Profile.** A session setting that switches on extra rules; see [Where scenario variance goes](#where-scenario-variance-goes).

## How it fits a UI5 app

The pattern needs nothing beyond a JSONModel, so it fits any UI5 app, JavaScript or TypeScript, freestyle or inside a Component. One `ActionState` belongs to one screen controller:

```mermaid
flowchart TB
  subgraph screen["screen: packing station (demo)"]
    direction TB
    X["Actions.view.xml<br/>binds the actions and packing models"]
    C["Actions.controller.ts<br/>onInit: new ActionState, setModel<br/>onExit: destroy<br/>handlers: change data, then setState"]
    P["packingActions.ts<br/>state type, step table, rules, state updates<br/>no UI5 controls or models"]
    T["packingActions.qunit.ts<br/>decision tables"]
  end
  L["ui5/misc/util/actions<br/>ActionState, StateMachine"]
  X --> C
  C --> P
  T --> P
  P --> L
  C --> L
```

The UI5 conventions it relies on:

- **Controller-scoped lifecycle.** Create it in `onInit` and `destroy()` it in `onExit`. Keep no state at module level: UI5 caches modules for the page lifetime, so module state survives app switches in a launchpad.
- **Bind, don't manipulate.** Controls bind `enabled`, `visible` and `tooltip` to the view model. There is no `setEnabled` anywhere. The view model defaults to OneWay, so a binding does not write availability back unless it asks for TwoWay explicitly. Treat `getModel()` as read-only in code too.
- **One `setData` per change.** Every state change rebuilds the whole view model in one `setData`. JSONModel compares each bound value before updating (`deepEqual` in `JSONPropertyBinding.checkUpdate`), so only controls whose value really changed update.
- **i18n keys as reasons.** Rules return keys. Pass `i18n` (`ResourceModel`, `ResourceBundle`, or `Promise<ResourceBundle>`) for automatic async bundle loading and refresh, or supply a synchronous `getText` callback and call `refresh()` once your async bundle has loaded.
- **Event handler parameters.** `press=".onAction('closeHu')"` lets one controller method serve every button.

## Hidden, disabled, or pressable with a reason

A rule returns `"enabled"`, `disabled(reason)` or `"hidden"`. The view model maps them to control properties. For actions listed in `explainWhenDisabled`, disabled means something different:

| Availability       | Normal action                   | Action listed in `explainWhenDisabled`                                      |
| ------------------ | ------------------------------- | --------------------------------------------------------------------------- |
| `"enabled"`        | enabled, visible                | enabled, visible                                                            |
| `disabled(reason)` | disabled, visible, `reason` set | **enabled**, visible, `reason` set; a press writes the reason to `/message` |
| `"hidden"`         | not visible                     | not visible                                                                 |

The SAP Fiori guidance on [UI element states](https://www.sap.com/design-system/fiori-design-web/v1-145/foundations/best-practices/ui-elements/ui-element-states) says: keep finalizing actions such as Save or OK enabled, and if users might not know how to enable a disabled control, keep it enabled and show a message when it is used. It allows hiding an element that does not apply in the current mode. For screens used all day this pattern applies that guidance as follows, and is stricter only about hiding:

- **Hide** only for session settings: station, role, profile, missing hardware. A hidden element gives up its space and the controls after it move up; buttons that move while someone works break muscle memory.
- **Disable with a reason** for preconditions the user can see and fix: nothing selected, no HU open.
- **Keep pressable and show the reason** (`explainWhenDisabled`) for finalizing actions such as Close, Confirm or Post. The press says what is missing. A grey button with a tooltip is no help on a touch screen or a scanner device, where there is no hover.

When several rules disable an action at once, `all()` keeps the most restrictive result and, between two disabled results, the first reason. List the preconditions in the order the user has to fix them.

## Process steps

Many rules ask **where the user is in a process**. Two booleans such as `huOpen` and `huClosed` allow four combinations, and some of them are impossible; one `step` value cannot contradict itself.

The optional `StateMachine` helper (about 20 lines) is a flat table: for each step, the actions it accepts and the step each one leads to. A rule checks the step with `can(table, state.step, action)` and keeps its data conditions (weight missing, nothing left to pack) next to it. A handler moves on with `next(table, step, action)`.

```ts
export const packingMachine: StateMachine<PackingStep, PackingAction> = {
	noHu: { openHu: "packing" },
	packing: { packItem: "packing", weighHu: "packing", closeHu: "closed" },
	closed: { openHu: "packing", printLabel: "closed" },
};

function inStep(action: PackingAction, reason: string): Rule<PackingState> {
	return (s) => (can(packingMachine, s.step, action) ? enabled() : disabled(reason));
}
```

Skip the table when there is no sequence; plain rules are enough. When the steps themselves differ per variant or need nesting, use a statechart library such as [XState](https://stately.ai/docs/xstate) and pass its snapshot into the state.

## Where scenario variance goes

Not every difference between scenarios is an availability question. Sorting each one by kind keeps the rules small:

| Kind of variance                                  | Example                                                     | Where it goes                                                                                                                                                       |
| ------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Availability differs** for the same interaction | Express deliveries must be packed completely before closing | A rule condition on a value in the state (`deliveryType`)                                                                                                           |
| **Fixed per session**                             | This station has no label printer                           | A rule that reads a session setting and returns `"hidden"`, or not rendering the control at all (a fragment chosen at load time, XML templating with `template:if`) |
| **An extra interaction**                          | Crates have to be weighed                                   | A feature: its own fragment, action, state value and rule, added to the screen                                                                                      |
| **A different process**                           | Inbound versus outbound packing                             | A different view or route, not flags                                                                                                                                |

**Profiles** (per warehouse, per customer) are session settings; the extra rules that read them are combined with the base rules through `all()`. Keep them **tighten-only**: a profile may disable what the base rules enable, never enable what they disable. Then adding a profile cannot break a safety rule, and the base rules stay readable. Keep it at one level: base rules plus one profile, never chains of overrides.

## Data sources: JSON, OData, REST

The state comes from whatever owns the data. Only the call that feeds `setState` and the error text differ per source; the rules and `execute()` stay the same.

### Passing data into the state

Usually you pass the data as it arrives. The state type is your own (`PackingState` in the demo), so it can hold an OData entity, a REST response or a JSONModel snapshot, and the rules read its fields:

```ts
type State = { hu: HandlingUnit | null; selectedItems: number };

// handler, or the binding's change and dataReceived events: pass what the server sent
this.actions.setState({ hu: await this.odata.read(`/HandlingUnits('${id}')`, { parse: parseHu }) });

const rules = {
	closeHu: (s: State) =>
		s.hu?.Status === "OPEN" ? enabled() : disabled("actions.reason.huNotOpen"),
};
```

Translate the data before `setState` only when one of these applies:

| Reason                              | Example                                                                                                                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The types need converting**       | OData delivers `Edm.Decimal` and `Edm.Int64` as strings. A rule that compares `s.hu.GrossWeight > s.hu.MaxWeight` compares text (`"10.0" > "9.0"` is `false`). Convert once (`Number(...)`), or in the `parse` step, and every rule gets numbers. |
| **Several sources feed one screen** | The HU entity, the selected table rows and the station settings come from three places. Merge them into one patch.                                                                                                                                |
| **Backend codes should not leak**   | `Status: "C"` becomes `step: "closed"`. Rules read the meaning, and a changed code is fixed in one line instead of in every rule.                                                                                                                 |
| **The source is not a value**       | A V4 context needs `await context.requestObject()`; V2 `hasPendingChanges()` is a method with no event. Something has to read it and pass the result.                                                                                             |

Translating describes the situation; rules decide. If a translated value names an action or answers yes or no for one (`canClose`, `closeEnabled`), a decision has moved out of the rules: move it back into a rule, where it gets a reason and a test.

**One thing to watch with raw payloads.** `setState` compares each top-level key with `Object.is`. A poll that sends a fresh object every few seconds therefore counts as a change each time, and clears a disabled reason the user is reading. The rules run again either way. If you poll, pass the fields the rules use (`huStatus`, `itemsOpen`), or keep the old object when nothing changed.

The reverse also happens: a TwoWay binding writes into a nested JSONModel object in place, and `getProperty` returns that same object, so `setState({ form: model.getProperty("/form") })` passes the same reference every time. The rules read the new value and the button enables, but `setState` does not count it as a change, so a disabled reason shown earlier stays in `/message`. Pass a copy (`setState({ form: { ...model.getProperty("/form") } })`) or the fields the rules read.

### Per source

| Source                                                   | Feeding setState                                                                                                                                 | Handler failure                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **JSONModel** (client state, the demo)                   | Call `setState` after the handler changes the data, and from the `change`/`select` event of TwoWay controls.                                     | Only programming errors.                                                                                                                                                                                                                                                                        |
| **OData V2** (`ODataV2ModelPromisifier` or `ODataModel`) | `setState` from the resolved `read`/`update`/`callFunction` result, and from the element binding's `change` and `dataReceived` events.           | The promisifier rejects (the raw model calls `error`) with `{ message: "HTTP request failed", statusCode, responseText }`. The server text is in `responseText`, and the V2 message parser also adds it to `Messaging`.                                                                         |
| **OData V4** (`ODataV4ModelHelper` or a context)         | `setState` from `await context.requestObject()` in the binding's `change` and `dataReceived` handlers, and from the result of your own `invoke`. | Rejects with an `Error` whose `message` is the server text. The model reports it to `Messaging` as well. The raw `submitBatch` resolves even when a request in the batch failed: await the context or operation promise, or the helper's `submitBatch`, which rejects with an `AggregateError`. |
| **REST** (`fetch`)                                       | Parse the response, then `setState`.                                                                                                             | `fetch` resolves on 4xx and 5xx: check `response.ok` and throw. Pass `signal: AbortSignal.timeout(ms)` so the handler settles.                                                                                                                                                                  |

`getErrorText` decides what a failed handler writes to `/message`. Return `""` when the screen already shows OData server messages (a `MessagePopover` on `Messaging`, or `MessageHandler`), so the message does not appear twice:

```ts
this.actions = new ActionState({
	// state, rules, explainWhenDisabled, text as in the quick start
	handlers: {
		closeHu: async () => {
			// MERGE answers 204 without a body, so the new state comes from what was sent
			await this.odata.update(`/HandlingUnits('${this.huId}')`, { Status: "CLOSED" });
			this.actions.setState({ step: "closed" });
		},
	},
	// V2 and V4 server messages are already in Messaging; only show what has no message there.
	// undefined keeps the default text
	getErrorText: (error) => (reportedToMessaging(error) ? "" : undefined),
});

/** V4 errors carry an HTTP `status`; V2 errors carry `statusCode`, 0 for an aborted request that never reached Messaging. */
function reportedToMessaging(error: unknown): boolean {
	if (error instanceof AggregateError) return error.errors.every(reportedToMessaging);
	const e = error as { status?: unknown; statusCode?: unknown; canceled?: unknown } | null;
	if (typeof e?.status === "number") return !e.canceled;
	return e?.statusCode !== undefined && Number(e.statusCode) !== 0;
}
```

`reportedToMessaging` is lifted from [`controller/ODataPromisifier.controller.ts`](../../packages/demo-app/webapp/controller/ODataPromisifier.controller.ts). A `SchemaValidationError` or an operation-lookup error in the batch has no server message; see [API reference § Which errors are already in Messaging](../modules/odata.md#which-errors-are-already-in-messaging). To show the V2 server text in `/message` instead, parse `responseText` (`JSON.parse(responseText).error.message.value` for a JSON error body) and fall back to `message`.

## Quick start

Steps 1, 2, 4 and 5 come from the demo packing station, and step 3 is its controller with a back-end call in place of the simulated one (step 4 with plain `press` handlers; the demo routes them through `CommandExecution`, see the shortcuts below): [`model/packingActions.ts`](../../packages/demo-app/webapp/model/packingActions.ts), [`controller/Actions.controller.ts`](../../packages/demo-app/webapp/controller/Actions.controller.ts), [`view/Actions.view.xml`](../../packages/demo-app/webapp/view/Actions.view.xml).

**1. Define the state and the actions.** One plain type, no UI5 imports.

```ts
export type PackingStep = "noHu" | "packing" | "closed";
export type PackingAction = "openHu" | "packItem" | "weighHu" | "closeHu" | "printLabel";

export type PackingState = {
	step: PackingStep;
	packagingType: "BOX" | "CRATE";
	deliveryType: "STANDARD" | "EXPRESS";
	itemsOpen: number;
	itemsPacked: number;
	weighed: boolean;
	/** Fixed for the session (station hardware), so it may hide an action. */
	stationHasPrinter: boolean;
};
```

**2. Write one rule per action.** The `Record<PackingAction, ...>` type makes the compiler report a missing action.

```ts
import { all, disabled, enabled, hidden, type Rule } from "ui5/misc/util/actions/ActionState";
import { can, type StateMachine } from "ui5/misc/util/actions/StateMachine";

// paste packingMachine and inStep from Process steps here
const itemsLeft: Rule<PackingState> = (s) =>
	s.itemsOpen > 0 ? enabled() : disabled("actions.reason.deliveryPacked");

export const packingRules: Record<PackingAction, Rule<PackingState>> = {
	openHu: all(inStep("openHu", "actions.reason.huAlreadyOpen"), itemsLeft),
	packItem: all(itemsLeft, inStep("packItem", "actions.reason.openHuFirst")),
	weighHu: all(inStep("weighHu", "actions.reason.openHuFirst"), (s) =>
		s.packagingType === "CRATE" ? enabled() : disabled("actions.reason.noWeighingForBox"),
	),
	closeHu: all(
		inStep("closeHu", "actions.reason.openHuFirst"),
		(s) => (s.itemsPacked > 0 ? enabled() : disabled("actions.reason.huEmpty")),
		(s) =>
			s.deliveryType === "EXPRESS" && s.itemsOpen > 0
				? disabled("actions.reason.expressPackAll")
				: enabled(),
		(s) =>
			s.packagingType === "CRATE" && !s.weighed
				? disabled("actions.reason.weighCrateFirst")
				: enabled(),
	),
	printLabel: all(
		(s) => (s.stationHasPrinter ? enabled() : hidden()),
		inStep("printLabel", "actions.reason.closeHuFirst"),
	),
};
```

**3. Create it in the controller.** Handlers change data and pass the new state to `setState`; they never touch availability. The `fetch` stands for your back-end call; it returns the changed fields.

```ts
import Controller from "sap/ui/core/mvc/Controller";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import ActionState from "ui5/misc/util/actions/ActionState";
import { packingRules, type PackingAction, type PackingState } from "../model/packingActions";

export default class Packing extends Controller {
	private actions!: ActionState<PackingState, PackingAction>;

	public onInit(): void {
		const i18n = this.getOwnerComponent()!.getModel("i18n") as ResourceModel;
		this.actions = new ActionState<PackingState, PackingAction>({
			state: {
				step: "noHu",
				packagingType: "BOX",
				deliveryType: "STANDARD",
				itemsOpen: 4,
				itemsPacked: 0,
				weighed: false,
				stationHasPrinter: true,
			},
			rules: packingRules,
			explainWhenDisabled: ["closeHu"], // stays pressable and says what is missing
			handlers: {
				openHu: () => this.run("openHu"),
				packItem: () => this.run("packItem"),
				weighHu: () => this.run("weighHu"),
				closeHu: () => this.run("closeHu"),
				printLabel: () => this.run("printLabel"),
			},
			getText: (key) => i18n.getProperty(key) ?? key, // null until the bundle has loaded
		});
		this.getView()!.setModel(this.actions.getModel(), "actions");
		void Promise.resolve(i18n.getResourceBundle()).then(() => this.actions.refresh());
	}

	public onExit(): void {
		this.actions.destroy();
	}

	public onAction(action: PackingAction): void {
		void this.actions.execute(action);
	}

	private async run(action: PackingAction): Promise<void> {
		const response = await fetch(`/api/packing/${action}`, { method: "POST" });
		if (!response.ok) throw new Error(response.statusText); // shown in /message
		this.actions.setState((await response.json()) as Partial<PackingState>);
	}
}
```

**4. Bind the view.** One controller method (`onAction`) for every button, and one place for messages.

```xml
<MessageStrip text="{actions>/message}" visible="{= !!${actions>/message} }" type="{actions>/messageType}" showIcon="true" />

<Button text="{i18n>actions.packItem}" press=".onAction('packItem')"
	enabled="{actions>/packItem/enabled}" tooltip="{actions>/packItem/reason}" />
<Button text="{i18n>actions.printLabel}" press=".onAction('printLabel')"
	enabled="{actions>/printLabel/enabled}" visible="{actions>/printLabel/visible}"
	tooltip="{actions>/printLabel/reason}"
	busy="{= ${actions>/running} === 'printLabel' }" busyIndicatorDelay="0" />
<Button text="{i18n>actions.closeHu}" type="Emphasized" press=".onAction('closeHu')"
	enabled="{actions>/closeHu/enabled}" tooltip="{actions>/closeHu/reason}"
	busy="{= ${actions>/running} === 'closeHu' }" busyIndicatorDelay="0" />
```

A `MessageStrip` is not a live region: announce a non-empty `/message` after `await execute(id)` with `InvisibleMessage`, assertive when `execute` resolved `"failed"`, as the demo's `onAction` does ([recipe](../recipes/actions.md)).

With `busyIndicatorDelay="0"`, `busy` blocks taps on a button only while that action's own handler runs. A press made while another action runs finds the button not busy, so it queues along with any repeat of it, and each is decided by the rule on the state the previous press left. Bind `busy` only on actions where a second press is a mistake, and leave repeatable actions (Pack item) without it so they queue. An action that must never run twice also needs a handler that changes the state so its own rule disables it (Close HU moves the step to `closed`). That stops a queued repeat; `busy` does not.

**5. Add the button labels and reason texts** to `i18n.properties` (the demo's, abridged):

```properties
actions.packItem=Pack item
actions.closeHu=Close HU
actions.printLabel=Print label
actions.reason.openHuFirst=Open an HU first.
actions.reason.huEmpty=Pack at least one item first.
actions.reason.weighCrateFirst=Weigh the crate before closing it.
```

A press on a hidden action and a failure without a text show the library's own translated defaults; set `hiddenReason` (a key) or `getErrorText` to use your own.

**6. Test the rules as tables** (see [Testing](#testing)).

Keyboard shortcuts and scanner submits use the same entry point, so mouse, keyboard and scanner share one condition, and a disabled key explains itself instead of failing silently. For shortcuts, UI5's `CommandExecution` maps a key declared in the manifest to an event:

```json
"sap.ui5": { "commands": { "CloseHu": { "shortcut": "Ctrl+Enter" } } }
```

```xml
<Page>
	<dependents>
		<core:CommandExecution command="CloseHu" execute=".onAction('closeHu')"
			visible="{actions>/closeHu/visible}" />
	</dependents>
</Page>
```

Leave the `CommandExecution` enabled even while the action is disabled, so the key reaches `execute()` and shows the reason. Where the button binds `busy`, disable the `CommandExecution` while that action runs (`enabled="{= ${actions>/running} !== 'closeHu' }"`): `busy` blocks only presses on the button, so a repeated key would otherwise queue a second run. Bind its `visible` to `/<id>/visible`, so a hidden action's key goes back to the browser. A button with `press="cmd:CloseHu"` fires the same command and, while enabled, shows the key in its tooltip, so the button needs no `press` handler of its own. A scan passes its value as the argument:

```xml
<scanner:ScannerInput clearOnSubmit="true" submit=".onScan" />
```

```ts
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";

public onScan(event: ScannerInput$SubmitEvent): void {
	void this.actions.execute("post", event.getParameter("value"));
}
```

`clearOnSubmit` empties the field right after `submit`, so the next scan starts in an empty field instead of appending to the last one. A blocked scan shows its reason in `/message`, a failed one its error. Handlers receive the argument as `unknown`, so convert it: `post: (value) => this.post(String(value))`.

## Testing

Rules and state updates are pure functions, so you test them without rendering, a server or fake timers. One row per case:

```ts
const rows: [Partial<PackingState>, unknown, string][] = [
	[{}, "enabled", "box with an item closes"],
	[{ itemsPacked: 0 }, { disabled: "actions.reason.huEmpty" }, "empty HU"],
	[{ packagingType: "CRATE" }, { disabled: "actions.reason.weighCrateFirst" }, "crate not weighed"],
	[{ packagingType: "CRATE", weighed: true }, "enabled", "crate weighed"],
	// ...
];
for (const [patch, expected, label] of rows) {
	assert.deepEqual(packingRules.closeHu({ ...packing, ...patch }), expected, label);
}
```

From [`unit/packingActions.qunit.ts`](../../packages/demo-app/webapp/test-resources/demo/util/app/unit/packingActions.qunit.ts). Tests worth having:

- **One table per action** that has more than one condition, including the order of the reasons.
- **State updates:** what each action changes, and that `next()` throws for a step the table does not allow.
- **Invariants** over all combinations when the state has only a few booleans, for example "close is never enabled on an empty HU" or "only session settings produce `hidden`".
- **One controller test** that a handler changes the data and the view model follows, which proves the wiring.

## Anti-patterns

- **Writing flags.** Any `setProperty("/buttons/...")` or `setEnabled(...)` next to the rules brings back drift.
- **State named after buttons.** `confirmEnabled` in the state is the button model under another name.
- **Business rules in XML expressions**, such as `{= ${a>/x} && ${b>/y} }` across models. Move them into a rule, where they can be tested.
- **Silent no-ops.** A key or button that does nothing without saying why. Route it through `execute`, which always explains.
- **Dropping repeatable triggers while busy.** Queue them and decide on the newer state; that is what `execute()` does by default. Reserve `dropWhileBusy: true` for non-repeatable or single-flight flows (such as packstation scans while a lookup is in flight) where concurrent triggers should be ignored rather than queued.
- **Generating toolbars from configuration** for a handful of buttons. A toolbar of a few buttons is clearer as XML. Keep the controls in XML, and keep only availability derived.
- **State in module-level variables.** Keep the state on the controller-scoped instance; UI5 keeps modules loaded for the page lifetime.
- **Using frontend availability as authorization.** It is a convenience for the user. The server must check every request again.

## Limits

- **Per-row availability** in tables (each row its own state) is a binding or formatter on the row context, not one view model per screen.
- **Arguments.** `execute(id, arg)` hands `arg` to the handler of that call, so two queued scans each keep their own value. The argument is `unknown`: parse or check it in the handler. Rules never see it; a rule decides on the state only.
- **The server is the authority.** Client state can be stale (another user, a background job). Treat a rejected request as a normal path: let the handler throw, map the text once with `getErrorText`, and refresh the data.
- **One action runs at a time** per `ActionState`. Separate concurrent areas get separate instances. A trigger that has to reach the running handler (cancel a request, stop a scale read) must not go through `execute()`: it would wait in the queue behind that handler and run only after it settled. Call it directly instead.
- **Cancel.** Create an `AbortController` in the handler and keep it on the controller (`this.abort = new AbortController()`), pass `AbortSignal.any([this.abort.signal, AbortSignal.timeout(ms)])` as the fetch `signal`, and call `this.abort.abort()` from the Cancel button's `press`; bind its `enabled` to `{= ${actions>/running} === '<id>' }`. The handler then rejects with an `AbortError` and `execute` resolves `"failed"`. Return `""` from `getErrorText` when `error.name === "AbortError"`, or the cancel shows as an error in `/message`.
- **Every handler must settle.** A handler that never settles blocks every action of the instance. Inside a handler, never await another `execute()` (it queues behind the running one, or resolves `"dropped"` immediately when `dropWhileBusy: true`), a deferred batch group that only a later Save submits, or a dialog whose buttons call `execute`. Call the other logic directly, submit in the same handler, or—when `dropWhileBusy` is `false`—fire it without awaiting (with `dropWhileBusy: true`, an un-awaited `execute()` from inside a running handler is dropped immediately as `"dropped"`, so call the helper logic directly instead). Put a timeout on calls that can hang, such as a socket acknowledgement or a fetch without an abort signal.
- **Only `execute()` is serialized.** State that changes outside it while a handler runs (a scenario control, a push message, a timer) can invalidate what the handler checked. Disable such inputs while `/busy` is true, as the demo does, route them through `execute()`, or model the in-flight work as a step of its own (`confirming`).

## Related patterns

Each of these ties availability to one object or derives it from context:

- **Command pattern** with "can execute": [WPF `ICommand.CanExecute`](https://learn.microsoft.com/en-us/dotnet/api/system.windows.input.icommand.canexecute), Java Swing [`Action`](https://docs.oracle.com/javase/tutorial/uiswing/misc/action.html), whose one enabled state is shared by the menu item and the toolbar button (though Swing code still sets it by hand).
- **Context keys and `when` clauses** in VS Code: commands declare a boolean expression over context keys, and the editor derives availability ([when clause contexts](https://code.visualstudio.com/api/references/when-clause-contexts)).
- **Derived state / selectors:** [Redux](https://redux.js.org/usage/deriving-data-selectors): "Redux apps should keep the Redux state minimal, and derive additional values from that state whenever possible."
- **Ability rules:** [CASL](https://casl.js.org/v6/en/guide/intro) `can(action, subject)` with conditions, for availability that depends on a specific object.
- **Decision tables:** [DMN](https://www.omg.org/dmn/), for when non-developers maintain the rules. A table row maps to one `Rule` function, so a table can replace hand-written rules later.

For MobX, Redux Toolkit, signals, XState, TanStack Query and what UI5 itself already provides (JSONModel, expression binding, OData V2/V4 availability, `Messaging`, busy handling), see the [comparison sheet](state-libraries-comparison.md): what each solves, when to reach for it, and how it feeds `setState`.

## Use it without the library

The code is two files with no dependency on the rest of the library: [`ActionState.ts`](../../packages/lib/src/actions/ActionState.ts) (`sap/base/Log`, `sap/ui/base/Object`, `sap/ui/core/Lib`, `sap/ui/model/json/JSONModel`, `sap/ui/model/BindingMode`) and [`StateMachine.ts`](../../packages/lib/src/actions/StateMachine.ts) (no imports). Copy them into your app, change the `@namespace` JSDoc in `ActionState.ts` to your app's namespace, and make `libText` read your app's bundle (it reads the library's `ACTIONS_NOT_AVAILABLE` and `ACTIONS_FAILED` texts, and shows the key without the library). The copy needs UI5 1.118 or later (`sap/ui/core/Lib`), TypeScript 5.4 or later (`NoInfer`) and an ES2022 runtime (`Object.hasOwn`).
