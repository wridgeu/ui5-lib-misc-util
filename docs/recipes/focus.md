> [Docs](../README.md) › [Recipes](README.md) › `focus`

# focus

`FocusHandler` is controller-scoped, like `ActionState` (every other module is component-scoped). It bridges the timing gap when a focus target's DOM is not rendered yet. It uses two mechanisms: render deferral via an `onAfterRendering` one-shot, and an explicit `{ delay: ms }` for environment timing (virtual keyboards, HID warm-up, CSS transitions).

**Demo view:** [`view/Focus.view.xml`](../../packages/demo-app/webapp/view/Focus.view.xml) · [`controller/Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts)

**Lib reference:** [focus](../modules/focus.md)

## Recipe: controller-scoped lifecycle

Instantiate in `onInit`, destroy in `onExit`. This module does not live on the Component because focus state belongs to the owning view's lifecycle, not the app's.

```ts
public onInit(): void {
	this.focusHandler = new FocusHandler(this.getView() as View);
	// ...
}
```

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-exit

See: [`Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts).

## Recipe: queued focus with last-wins semantics

`set(target, options?)` queues focus to the end of the current tick. Two `set()` calls in the same tick collapse to the last one. `{ delay: ms }` shifts the flush by N milliseconds for environment-timing scenarios.

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-set

See: [`Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts).

## Recipe: force immediate focus, preempting pending queue

`force(target)` bypasses the queue and applies focus synchronously. It returns `true` when focus succeeds, or `false` when it no-ops (destroyed, unresolvable, blocked, or not focusable). Any pending `set()` timer cancels before `force()` runs. Callers can fall back cleanly with `if (!this.focusHandler.force("primary")) this.focusHandler.set("fallback");`.

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-force

See: [`Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts).

## Recipe: observe focus via `onfocusin` delegate

The demo captures every focus change with an `addEventDelegate` handler for `onfocusin`. It reports the current focus via `Element.getActiveElement()` (UI5 1.119+). This avoids touching the `jQuery.Event`-typed `srcControl` augmentation that UI5 types do not model.

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-observe-delegate

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-observe-handler

See: [`Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts).

## Known gotchas

- **`FocusHandler` is controller-scoped.** Construct it with `this.getView() as View`, not on the Component. Each view that needs queued focus instantiates its own because focus state is view-local.
- **`set("id")` resolves the UI5 `Element` synchronously.** Only DOM rendering defers via `onAfterRendering`. The control instance must already exist in the view (or global registry) when you call `set()`. For async fragments, call `set()` after `Fragment.load(...)` resolves and the fragment attaches to the view.
- **`set(target, { delay: 0 })` equals `set(target)`.** Both schedule `setTimeout(fn, 0)` and flush at the end of the tick. The delay option shifts the flush time rather than toggling the queue. A later `set()` cancels any pending delayed `set()` across ticks.
- **`cancel()` vs. `clear()`.** Use `cancel()` to drop a pending `set()` timer or render delegate without blurring `document.activeElement`. `clear()` calls `cancel()` and blurs focus inside the view (including shadow-DOM Web Component descendants). It leaves popups in `#sap-ui-static` outside `view.getDomRef()` intact.
- **Use `Element.getActiveElement()` (UI5 1.119+) to read the focused element.** The `srcControl` augmentation on pseudo-events is runtime-only and missing from UI5 types.
