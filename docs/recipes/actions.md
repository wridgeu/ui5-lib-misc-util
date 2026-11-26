> [Docs](../README.md) › [Recipes](README.md) › `actions`

# actions

`ActionState` computes button availability from the screen's state and runs every trigger through one entry point, `execute()`. The demo is a packing station: open a handling unit (HU), pack items, weigh crates, close the HU, print a label. Its buttons follow the packaging type, the delivery type and whether the station has a printer, and nothing in the controller sets `enabled`. The full pattern (diagrams, anti-patterns) is in [Derived Action State](../patterns/derived-action-state.md). New to the terms (state, rule, availability, step, `execute()`)? Start with its [Glossary](../patterns/derived-action-state.md#glossary).

**Demo view:** [`view/Actions.view.xml`](../../packages/demo-app/webapp/view/Actions.view.xml) · [`controller/Actions.controller.ts`](../../packages/demo-app/webapp/controller/Actions.controller.ts) · [`model/packingActions.ts`](../../packages/demo-app/webapp/model/packingActions.ts)

**Lib reference:** [actions](../modules/actions.md)

## Recipe: rules and state updates in a file without UI5 controls

Keep the state type, the step table, the rules and the state updates in one module that imports nothing from UI5 except the library. The controller wires it up, and a unit test checks it as decision tables. `inStep(action, reason)` turns the step table into a rule: enabled when the current step accepts the action, otherwise disabled with `reason`.

```typescript
export const packingMachine: StateMachine<PackingStep, PackingAction> = {
	noHu: { openHu: "packing" },
	packing: { packItem: "packing", weighHu: "packing", closeHu: "closed" },
	closed: { openHu: "packing", printLabel: "closed" },
};

function inStep(action: PackingAction, reason: string): Rule<PackingState> {
	return (s) => (can(packingMachine, s.step, action) ? enabled() : disabled(reason));
}
```

See: [`packingActions.ts` lines 37-45](../../packages/demo-app/webapp/model/packingActions.ts#L37-L45).

## Recipe: controller-scoped lifecycle, one `onAction` for every button

Create the `ActionState` in `onInit`, set its model as `actions`, and destroy it in `onExit`. Every button and shortcut ends in `onAction` with its id (see the shortcut recipe below).

```typescript
public onInit(): void {
	this.packing = new JSONModel({ ...initialPackingState });
	this.actions = new ActionState({
		state: this.state(),
		rules: packingRules,
		explainWhenDisabled,
		handlers: {
			openHu: () => this.run("openHu"),
			// ...
		},
		getText: (key) => this.text(key),
	});
	const view = this.getView()!;
	view.setModel(this.packing, "packing");
	view.setModel(this.actions.getModel(), "actions");
	void this.getResourceBundle().then((bundle) => {
		this.bundle = bundle;
		this.actions.refresh();
	});
}

public onExit(): void {
	this.timers.forEach((id) => window.clearTimeout(id));
	this.actions.destroy();
}

public async onAction(action: PackingAction): Promise<void> {
	const result = await this.actions.execute(action);
	// Read right after the await: the next queued action starts only after this line.
	const message = this.actions.getModel().getProperty("/message") as string;
	if (!message) return;
	this.announce(
		message,
		result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
	);
}
```

See: [`Actions.controller.ts` lines 30-72](../../packages/demo-app/webapp/controller/Actions.controller.ts#L30-L72).

## Recipe: handlers change data, availability follows

A handler never touches availability. It changes the domain data and passes the new state to `setState`. Here the state is simply the `packing` model's data, so passing it on is one line.

```typescript
private async run(action: PackingAction): Promise<void> {
	await this.wait(LATENCY_MS);
	const state = this.state();
	this.packing.setData({ ...state, ...applyPackingAction(action, state) });
	this.sync();
	if (action === "printLabel")
		this.actions.setMessage(this.text("actions.labelPrinted"), "Success");
}

private sync(): void {
	this.actions.setState(this.state());
}
```

See: [`Actions.controller.ts` lines 93-105](../../packages/demo-app/webapp/controller/Actions.controller.ts#L93-L105).

## Recipe: bind enabled, visible, busy and the reason

`/messageType` gives the strip its colour: `Warning` for a disabled reason, `Error` for a failed handler, or whatever `setMessage(text, type)` passed (the demo reports the printed label as `Success`).

```xml
<MessageStrip
	text="{actions>/message}"
	visible="{= !!${actions>/message} }"
	type="{actions>/messageType}"
	showIcon="true"
	class="sapUiSmallMarginBottom" />

<Button text="{i18n>actions.printLabel}" press="cmd:PrintLabel"
	enabled="{actions>/printLabel/enabled}" visible="{actions>/printLabel/visible}"
	tooltip="{actions>/printLabel/reason}"
	busy="{= ${actions>/running} === 'printLabel' }" busyIndicatorDelay="0" />
<Button text="{i18n>actions.closeHu}" type="Emphasized" press="cmd:CloseHu"
	enabled="{actions>/closeHu/enabled}" tooltip="{actions>/closeHu/reason}"
	busy="{= ${actions>/running} === 'closeHu' }" busyIndicatorDelay="0" />
```

See: [`Actions.view.xml` lines 27-32](../../packages/demo-app/webapp/view/Actions.view.xml#L27-L32) and [111-117](../../packages/demo-app/webapp/view/Actions.view.xml#L111-L117).

## Recipe: buttons and shortcuts through one `CommandExecution`

`CommandExecution` maps a command to an event, and the manifest gives each command a shortcut. A button with `press="cmd:CloseHu"` fires the same command, so a button and its key share one wiring, and hovering an enabled button shows its key ("Ctrl+Enter", after the reason when there is one). The `CommandExecution` stays enabled while the action is disabled, so a blocked shortcut reaches `execute()` and shows the reason. Only Print label binds `visible`: a hidden action's shortcut must not exist, so Ctrl+P falls through to the browser on a station without a printer. Close HU and Print label disable their `CommandExecution` while their own action runs, the keyboard counterpart of `busy` on their buttons: `busy` blocks only presses on the button itself, so without it a second Ctrl+P would queue and print a second label. A disabled `CommandExecution` still swallows its key, so the browser's print dialog stays closed.

```json
"commands": {
	"OpenHu": { "shortcut": "Shift+F7" },
	"PackItem": { "shortcut": "F8" },
	"WeighHu": { "shortcut": "F9" },
	"CloseHu": { "shortcut": "Ctrl+Enter" },
	"PrintLabel": { "shortcut": "Ctrl+P" }
},
```

```xml
<dependents>
	<core:CommandExecution command="OpenHu" execute=".onAction('openHu')" />
	<core:CommandExecution command="PackItem" execute=".onAction('packItem')" />
	<core:CommandExecution command="WeighHu" execute=".onAction('weighHu')" />
	<core:CommandExecution command="CloseHu" execute=".onAction('closeHu')"
		enabled="{= ${actions>/running} !== 'closeHu' }" />
	<core:CommandExecution command="PrintLabel" execute=".onAction('printLabel')"
		enabled="{= ${actions>/running} !== 'printLabel' }"
		visible="{actions>/printLabel/visible}" />
</dependents>
```

See: [`manifest.json` `sap.ui5/commands`](../../packages/demo-app/webapp/manifest.json) and [`Actions.view.xml` lines 5-15](../../packages/demo-app/webapp/view/Actions.view.xml#L5-L15).

## Known gotchas

- **Close HU never goes grey.** It is listed in `explainWhenDisabled`, so it stays pressable, and a press writes the missing precondition to the MessageStrip. That is intended for finalizing actions. The Availability panel shows the reason before you press.
- **A second Pack item press while one runs is queued.** It is decided on the state the first one left. A second "Pack item" on the last open item reports "All items of this delivery are packed." instead of packing an item that does not exist.
- **Busy is only on Close HU and Print label.** It blocks taps on that button, and keys while the button has focus; a shortcut pressed elsewhere still queues. Pack item queues on purpose. A repeated Close HU (a second tap queued behind Pack item, or Ctrl+Enter twice) is decided on the closed step and reports "Open an HU first.": the rule stops the repeat, not busy ([why](../patterns/derived-action-state.md#quick-start)).
- **Unticking the printer hides Print label**; temporary conditions disable with a reason instead.
- **Every reason is an i18n key** under `actions.reason.*`.
