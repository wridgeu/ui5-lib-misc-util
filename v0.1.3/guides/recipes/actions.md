# actions

`ActionState` computes button availability from the screen state and runs every trigger through one entry point, `execute()`. `ConfirmAction` pairs with `ActionState` (or standalone) to protect irreversible warehouse actions with Slide-to-Confirm and Hold-to-Confirm gestures. The packing station demo opens a handling unit (HU), packs items, weighs crates, closes the HU, and prints a label; the `ConfirmAction` demo exercises Slide/Hold gestures, `disabledReason`, and `blockedPress`. Nothing in either controller sets `enabled` directly. See [Derived Action State](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md) for the full pattern, diagrams, and anti-patterns. If you are new to the terms (state, rule, availability, step, `execute()`), start with the [Glossary](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md#glossary).

**Demo views:** [`view/Actions.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Actions.view.xml) · [`controller/Actions.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Actions.controller.ts) · [`model/packingActions.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/packingActions.ts) · [`view/ConfirmAction.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/ConfirmAction.view.xml) · [`controller/ConfirmAction.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/ConfirmAction.controller.ts)

**Lib reference:** [actions](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/actions.md)

## Recipe: rules and state updates in a file without UI5 controls

Keep the state type, step table, rules, and state updates in one module. That module imports nothing from UI5 except this library. The controller wires it up, and unit tests verify it as decision tables. `inStep(action, reason)` turns the step table into a rule. It enables the action when the current step accepts it, and otherwise disables the action with `reason`.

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

See: [`packingActions.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/packingActions.ts).

## Recipe: controller-scoped lifecycle, one `onAction` for every button

Create the `ActionState` in `onInit`, set its model as `actions`, and destroy it in `onExit`. Every button and shortcut ends in `onAction` with its id (see the shortcut recipe below).

```ts
public onInit(): void {
	this.packing = new JSONModel({ ...initialPackingState });
	this.demo = new JSONModel({ simulateFailure: false });
	this.actions = new ActionState({
		state: this.state(),
		rules: packingRules,
		explainWhenDisabled,
		handlers: {
			openHu: () => this.run("openHu"),
			packItem: () => this.run("packItem"),
			weighHu: () => this.run("weighHu"),
			closeHu: () => this.run("closeHu"),
			printLabel: () => this.run("printLabel"),
		},
		getText: (key) => this.text(key),
	});
	const view = this.getView()!;
	view.setModel(this.packing, "packing");
	view.setModel(this.demo, "demo");
	view.setModel(this.actions.getModel(), "actions");
	view.addEventDelegate({
		onBeforeShow: () => {
			this._hidden = false;
		},
		onBeforeHide: () => {
			this._hidden = true;
			this._cancelTimers();
		},
	});
	void this.getResourceBundle().then((bundle) => {
		if (this.actions.isDestroyed()) return;
		this.bundle = bundle;
		this.actions.refresh();
	});
}

public onExit(): void {
	this.actions.destroy();
	this._cancelTimers();
	this.packing.destroy();
	this.demo.destroy();
}

/**
 * Every button and shortcut calls this; `execute` decides, queues and explains. The
 * MessageStrip is no live region, so a screen reader hears `/message` only through `announce`.
 */
public async onAction(action: PackingAction): Promise<void> {
	const result = await this.actions.execute(action);
	if (this.actions.isDestroyed() || this._hidden) return;
	// Read right after the await: the next queued action starts only after this line.
	const message = this.actions.getModel().getProperty("/message") as string;
	if (!message) return;
	this.announce(
		message,
		result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
	);
}
```

See: [`Actions.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Actions.controller.ts).

## Recipe: handlers change data, availability follows

A handler never touches availability. It changes the domain data and passes the new state to `setState`. Here the state is simply the `packing` model's data, so passing it on is one line.

```ts
private async run(action: PackingAction): Promise<void> {
	if (this.actions.isDestroyed() || this._hidden) return;
	const epoch = this._routeEpoch;
	await this.wait(LATENCY_MS);
	if (this.actions.isDestroyed() || epoch !== this._routeEpoch) return;
	if (this.demo.getProperty("/simulateFailure")) {
		this.demo.setProperty("/simulateFailure", false);
		throw new Error(this.text("actions.simulatedError"));
	}
	const state = this.state();
	this.packing.setData({ ...state, ...applyPackingAction(action, state) });
	this.sync();
	if (action === "printLabel")
		this.actions.setMessage(this.text("actions.labelPrinted"), "Success");
}

/** Here the state is simply the `packing` model's data, passed on unchanged. */
private sync(): void {
	this.actions.setState(this.state());
}
```

See: [`Actions.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Actions.controller.ts).

## Recipe: bind enabled, visible, busy and the reason

`/messageType` sets the strip color: `Warning` for a disabled reason, `Error` for a failed handler, or the type passed to `setMessage(text, type)`. For example, the demo reports a printed label as `Success`.

```xml
<MessageStrip
	text="{actions>/message}"
	visible="{= !!${actions>/message} }"
	type="{actions>/messageType}"
	showIcon="true"
	class="sapUiSmallMarginBottom" />
```

```xml
<!-- Busy where a repeat press is a mistake; Pack item queues instead. -->
<Button text="{i18n>actions.printLabel}" press="cmd:PrintLabel"
	enabled="{actions>/printLabel/enabled}" visible="{actions>/printLabel/visible}"
	tooltip="{actions>/printLabel/reason}"
	busy="{= ${actions>/running} === 'printLabel' }" busyIndicatorDelay="0" />
<!-- Emphasized only while an HU is open: elsewhere Close HU can only explain. -->
<Button text="{i18n>actions.closeHu}" press="cmd:CloseHu"
	type="{= ${packing>/step} === 'packing' ? 'Emphasized' : 'Default' }"
	enabled="{actions>/closeHu/enabled}" tooltip="{actions>/closeHu/reason}"
	busy="{= ${actions>/running} === 'closeHu' }" busyIndicatorDelay="0" />
```

See: [`Actions.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Actions.view.xml).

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

```xml
<dependents>
	<!-- Buttons (press="cmd:...") and shortcuts (manifest sap.ui5/commands) share one entry point. -->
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

See: [`manifest.json` `sap.ui5/commands`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/manifest.json) and [`Actions.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Actions.view.xml).

## Recipe: Slide-to-Confirm and Hold-to-Confirm with `ActionState`

![ConfirmAction Slide-to-Confirm and Hold-to-Confirm CircleRing controls in the demo playground](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/confirm-action-controls.png)

Bind `ConfirmAction` directly to an `ActionState` view model. `disabledReason` renders inline for touch operators without tooltips, and `blockedPress` lets `explainWhenDisabled` actions report the missing precondition on a single tap instead of forcing a full drag. For `holdVariant`, icon-only buttons and styling, see [Modes and semantics](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/actions.md#modes-and-semantics) and [CSS Custom Properties](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/actions.md#css-custom-properties).

```xml
<actions:ConfirmAction
	id="confirmCloseHu"
	text="{i18n>confirmAction.closeHu}"
	mode="Slide"
	type="Emphasized"
	enabled="{actions>/closeHu/enabled}"
	visible="{actions>/closeHu/visible}"
	disabledReason="{actions>/closeHu/reason}"
	busy="{= ${actions>/running} === 'closeHu' }"
	busyIndicatorDelay="0"
	confirm=".onConfirm('closeHu', $event)"
	blockedPress=".onBlocked('closeHu', $event)"
	class="sapUiSmallMarginBottom" />
```

```xml
<actions:ConfirmAction
	id="confirmPostGi"
	text="{= ${playground>/holdVariant} === 'Bar' ? ${i18n>confirmAction.postGi} : ${i18n>confirmAction.postGiShort} }"
	mode="Hold"
	holdVariant="{playground>/holdVariant}"
	width="{= ${playground>/holdVariant} === 'Bar' ? '' : '12rem' }"
	type="Accept"
	icon="sap-icon://shipping-status"
	holdDurationMs="{playground>/holdDurationMs}"
	enabled="{actions>/postGi/enabled}"
	visible="{actions>/postGi/visible}"
	disabledReason="{actions>/postGi/reason}"
	busy="{= ${actions>/running} === 'postGi' }"
	busyIndicatorDelay="0"
	confirm=".onConfirm('postGi', $event)"
	class="sapUiSmallMarginEnd sapUiSmallMarginBottom" />
```

```ts
public onConfirm(id: ConfirmActionId, event: ConfirmAction$ConfirmEvent): void {
	const method = event.getParameter("method") ?? "";
	this.logEvent(`confirm("${id}", method="${method}")`);
	void this._actionState?.execute(id);
}

public onBlocked(id: ConfirmActionId, event: ConfirmAction$BlockedPressEvent): void {
	const reason = event.getParameter("reason") ?? "";
	this.logEvent(`blockedPress("${id}", reason="${reason}")`);
	void this._actionState?.execute(id);
}
```

See: [`ConfirmAction.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/ConfirmAction.view.xml) and [`ConfirmAction.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/ConfirmAction.controller.ts).

## Known gotchas

- **Close HU never goes gray.** It is listed in `explainWhenDisabled`, so it stays pressable. Pressing it writes the missing precondition to the MessageStrip. This behavior is intended for finalizing actions. The Availability panel also shows the reason before you press.
- **A second Pack item press while one runs is queued.** The queued press evaluates against the state left by the first run. A second "Pack item" on the last open item reports "All items are packed. Start a new delivery." instead of packing a missing item.
- **Busy is only on Close HU and Print label.** `busy` blocks taps on that button and key presses while the button has focus. A shortcut pressed elsewhere still queues. Pack item queues on purpose. A repeated Close HU (a second tap queued behind Pack item, or Ctrl+Enter twice) evaluates on the closed step. It reports "Open an HU first." (or "All items are packed. Start a new delivery." once every item is packed). The rule stops the repeat, not `busy` ([why](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/patterns/derived-action-state.md#quick-start)).
- **Controls that change state outside `execute()` go read-only, not disabled, while an action runs.** Disabling a focused Select or CheckBox drops focus out of the view, which stops the view's `CommandExecution` shortcuts. The Scenario controls bind `editable` instead. Disabling a focused button (New delivery while busy, or Open HU once an HU is open) does not break shortcuts. UI5 1.140 moves focus to a neighboring control in the view.
- **Unticking the printer hides Print label.** Temporary conditions disable an action with a reason instead.
- **Every reason is an i18n key** under `actions.reason.*`.
- **`ConfirmAction` does not implement `sap.m.IOverflowToolbarContent`.** Inside an `OverflowToolbar`, it cannot move into the overflow popover, and `Slide` mode defaults to `width: 100%` (`min-width: min(14rem, 100%)`). Set an explicit `width` in toolbars or place `Slide` controls in a dedicated action container.
- **Any non-empty trimmed `disabledReason` blocks `ConfirmAction` gestures even when `enabled="true"`.** With `enabled="true"` (`explainWhenDisabled`), a tap or <kbd>Space</kbd>/<kbd>Enter</kbd> fires `blockedPress({ reason })` instead of arming or confirming; with `enabled="false"`, neither event fires.
- **Import `ConfirmAction` enum objects from `ui5/misc/util/library`, or compare with string literals (`"Slide"`, `"CircleRing"`).** `ConfirmMode.ts`, `ConfirmActionType.ts`, `ConfirmHoldVariant.ts`, and `ConfirmMethod.ts` are type-only modules (`import type`); importing them at runtime resolves to `undefined` in UI5.
- **Set `busyIndicatorDelay="0"` on `ConfirmAction` when binding `busy`.** Gestures block immediately when `busy="true"`, while UI5 delays the busy spinner by `1000 ms` unless `busyIndicatorDelay="0"` is set.
- **Set `tooltip` on icon-only `ConfirmAction` controls.** Without it, the button has no name of its own and its announcements are generic.
- **Set a fixed `width` on side-by-side circular `ConfirmAction` controls with dynamic `disabledReason`.** Circular `Hold` variants (`CircleFill`, `CircleRing`) center the circle inside the control box. Binding `width="12rem"` (or another fixed slot width) keeps the circle position stable when `disabledReason` appears or clears.
