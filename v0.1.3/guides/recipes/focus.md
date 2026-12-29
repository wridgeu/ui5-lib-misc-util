# focus

`FocusHandler` is controller-scoped, like `ActionState` (every other module is component-scoped). It bridges the timing gap when a focus target's DOM is not rendered yet. It uses two mechanisms: render deferral via an `onAfterRendering` one-shot, and an explicit `{ delay: ms }` for environment timing (virtual keyboards, HID warm-up, CSS transitions).

**Demo view:** [`view/Focus.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Focus.view.xml) · [`controller/Focus.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Focus.controller.ts)

**Lib reference:** [focus](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/focus.md)

## Recipe: controller-scoped lifecycle

Instantiate in `onInit`, destroy in `onExit`. This module does not live on the Component because focus state belongs to the owning view's lifecycle, not the app's.

```ts
public onInit(): void {
	this.focusHandler = new FocusHandler(this.getView() as View);
	// ...
}
```

```ts
private cancelTimers(): void {
	for (const id of this.timers) window.clearTimeout(id);
	this.timers.clear();
}

public onExit(): void {
	this.cancelTimers();
	this.focusHandler.destroy();
}
```

See: [`Focus.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Focus.controller.ts).

## Recipe: queued focus with last-wins semantics

`set(target, options?)` queues focus to the end of the current tick. Two `set()` calls in the same tick collapse to the last one. `{ delay: ms }` shifts the flush by N milliseconds for environment-timing scenarios.

```ts
public onSetFocus(): void {
	const model = this.playground();
	const target = model.getProperty("/targetInput") as string;
	const delayMs = Number(model.getProperty("/delayMs") ?? 0);
	// `delay: 0` equals `set(target)`: both flush at the end of the current tick.
	this.focusHandler.set(target, { delay: delayMs });
	this.showPending(target, delayMs);
	this.logEvent(
		this.text(delayMs > 0 ? "focus.logSetDelay" : "focus.logSet", target, delayMs),
	);
}
```

See: [`Focus.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Focus.controller.ts).

## Recipe: force immediate focus, preempting pending queue

`force(target)` bypasses the queue and applies focus synchronously. It returns `true` when focus succeeds, or `false` when it no-ops (destroyed, unresolvable, blocked, or not focusable). Any pending `set()` timer cancels before `force()` runs. Callers can fall back cleanly with `if (!this.focusHandler.force("primary")) this.focusHandler.set("fallback");`.

```ts
public onForceFocus(): void {
	this.focusHandler.set("input1", { delay: 1000 });
	this.focusHandler.force("input2");
	this.playground().setProperty("/pendingText", "");
	this.logEvent(this.text("focus.logForcePreempt"));
}
```

See: [`Focus.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Focus.controller.ts).

## Recipe: observe focus via `onfocusin` delegate

The demo captures every focus change with an `addEventDelegate` handler for `onfocusin`. It reports the current focus via `Element.getActiveElement()` (UI5 1.119+). This avoids touching the `jQuery.Event`-typed `srcControl` augmentation that UI5 types do not model.

```ts
const focusDelegate = {
	onfocusin: () => {
		this.onFocusChange();
	},
};
this.getView()!.addEventDelegate(focusDelegate);
// A Dialog renders in the static UI area, outside the view DOM, so it needs its own delegate.
this.byId("focusDialog")?.addEventDelegate(focusDelegate);
```

```ts
private onFocusChange(): void {
	const model = this.findPlaygroundModel();
	if (!model) return;
	const active = Element.getActiveElement();
	if (active) {
		const label = Focus.describeFocus(
			active.getId(),
			active instanceof Button ? active.getText() : undefined,
			this.text("focus.otherControl"),
		);
		const isInput = active.isA(["sap.m.InputBase", "sap.ui.core.webc.WebComponent"]);
		model.setProperty("/currentlyFocused", label);
		if (isInput) model.setProperty("/pendingText", "");
		if (Focus.shouldLogFocus(isInput, model.getProperty("/hideButtonFocus") as boolean)) {
			this.logEvent(`Focus changed to: ${label}`);
		}
	}
}
```

See: [`Focus.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Focus.controller.ts).

## Known gotchas

- **`FocusHandler` is controller-scoped.** Construct it with `this.getView() as View`, not on the Component. Each view that needs queued focus instantiates its own because focus state is view-local.
- **`set("id")` resolves the UI5 `Element` synchronously.** Only DOM rendering defers via `onAfterRendering`. The control instance must already exist in the view (or global registry) when you call `set()`. For async fragments, call `set()` after `Fragment.load(...)` resolves and the fragment attaches to the view.
- **`set(target, { delay: 0 })` equals `set(target)`.** Both schedule `setTimeout(fn, 0)` and flush at the end of the tick. The delay option shifts the flush time rather than toggling the queue. A later `set()` cancels any pending delayed `set()` across ticks.
- **`cancel()` vs. `clear()`.** Use `cancel()` to drop a pending `set()` timer or render delegate without blurring `document.activeElement`. `clear()` calls `cancel()` and blurs focus inside the view (including shadow-DOM Web Component descendants). It leaves popups in `#sap-ui-static` outside `view.getDomRef()` intact.
- **Use `Element.getActiveElement()` (UI5 1.119+) to read the focused element.** The `srcControl` augmentation on pseudo-events is runtime-only and missing from UI5 types.
