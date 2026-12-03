> [Docs](../README.md) › [Recipes](README.md) › `focus`

# focus

`FocusHandler` is controller-scoped, like `ActionState` (every other module is component-scoped). It solves the "focus target's DOM isn't rendered yet" timing gap with two mechanisms: render deferral via an `onAfterRendering` one-shot, and an explicit `{ delay: ms }` for environment-level timing (virtual keyboards, HID warm-up, CSS transitions).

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

`force(target)` bypasses the queue, applies focus synchronously, and returns `true` if focus was applied or `false` if it no-opped (destroyed, unresolvable, blocked, or not focusable). A pending `set()` timer is cancelled before `force()` runs, and callers can fall back cleanly with `if (!this.focusHandler.force("primary")) this.focusHandler.set("fallback");`.

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-force

See: [`Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts).

## Recipe: observe focus via `onfocusin` delegate

The demo captures every focus change via an `addEventDelegate` with `onfocusin` and reports the current focus via `Element.getActiveElement()` (UI5 1.119+), which avoids touching the `jQuery.Event`-typed `srcControl` augmentation the UI5 types do not model.

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-observe-delegate

<<< ../../packages/demo-app/webapp/controller/Focus.controller.ts#doc:focus-observe-handler

See: [`Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts).

## Known gotchas

- `FocusHandler` is **controller-scoped** (constructed with `this.getView() as View`), not component-scoped. Each view that wants queued focus instantiates its own. This is intentional: focus state is view-local.
- **`set("id")` resolves the UI5 `Element` synchronously.** Only DOM rendering is deferred via `onAfterRendering`; the control instance must already exist in the view (or global registry) when `set()` is called. For async fragments, call `set()` after `Fragment.load(...)` resolves and the fragment is attached to the view.
- `set(target, { delay: 0 })` is equivalent to `set(target)`; both schedule `setTimeout(fn, 0)` and flush at end of tick. The delay option exists to shift the flush, not to enable/disable the queue. A later `set()` cancels any pending delayed `set()` across ticks.
- **`cancel()` vs. `clear()`.** Use `cancel()` to drop a pending `set()` timer or render delegate without blurring `document.activeElement`. `clear()` calls `cancel()` and also blurs focus inside the view (including shadow-DOM Web Component descendants), while leaving popups in `#sap-ui-static` outside `view.getDomRef()` intact.
- Use `Element.getActiveElement()` (available since UI5 1.119) to read the current focused element. The `srcControl` augmentation on pseudo-events is runtime-only and not in the types.
