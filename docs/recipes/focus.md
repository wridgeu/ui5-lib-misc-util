> [Docs](../README.md) › [Recipes](README.md) › `focus`

# focus

`FocusHandler` is controller-scoped, like `ActionState` (every other module is component-scoped). It solves the "focus target doesn't exist yet" timing gap with two mechanisms: render deferral via an `onAfterRendering` one-shot, and an explicit `{ delay: ms }` for environment-level timing (virtual keyboards, HID warm-up, CSS transitions).

**Demo view:** [`view/Focus.view.xml`](../../packages/demo-app/webapp/view/Focus.view.xml) · [`controller/Focus.controller.ts`](../../packages/demo-app/webapp/controller/Focus.controller.ts)

**Lib reference:** [focus](../modules/focus.md)

## Recipe: controller-scoped lifecycle

Instantiate in `onInit`, destroy in `onExit`. This module does not live on the Component because focus state belongs to the owning view's lifecycle, not the app's.

```typescript
public onInit(): void {
    this.focusHandler = new FocusHandler(this.getView() as View);
    // ...
}

public onExit(): void {
    this.timers.forEach((id) => window.clearTimeout(id));
    this.focusHandler.destroy();
}
```

See: [`Focus.controller.ts` lines 34-35, 212-215](../../packages/demo-app/webapp/controller/Focus.controller.ts#L34-L35).

## Recipe: queued focus with last-wins semantics

`set(target, options?)` queues focus to the end of the current tick. Two `set()` calls in the same tick collapse to the last one. `{ delay: ms }` shifts the flush by N milliseconds for environment-timing scenarios.

```typescript
this.focusHandler.set(target, { delay: delayMs });
```

See: [`Focus.controller.ts` lines 107-117](../../packages/demo-app/webapp/controller/Focus.controller.ts#L107-L117).

## Recipe: force immediate focus, preempting pending queue

`force(target)` bypasses the queue and applies focus synchronously. A pending `set()` timer is cleared before `force()` runs.

```typescript
this.focusHandler.set("input1", { delay: 1000 });
this.focusHandler.force("input2"); // wins; input1 timer is cleared
```

See: [`Focus.controller.ts` lines 133-139](../../packages/demo-app/webapp/controller/Focus.controller.ts#L133-L139).

## Recipe: observe focus via `onfocusin` delegate

The demo captures every focus change via an `addEventDelegate` with `onfocusin` and reports the current focus via `Element.getActiveElement()` (UI5 1.119+), which avoids touching the `jQuery.Event`-typed `srcControl` augmentation the UI5 types do not model.

```typescript
this.getView()!.addEventDelegate({
    onfocusin: () => { this.onFocusChange(); },
});

private onFocusChange(): void {
    const model = this.playground();
    const active = Element.getActiveElement();
    if (active) {
        const label = Focus.describeFocus(
            active.getId(),
            active instanceof Button ? active.getText() : undefined,
            this.text("focus.otherControl"),
        );
        model.setProperty("/currentlyFocused", label);
        // ...
    }
}
```

See: [`Focus.controller.ts` lines 52-56, 89-105](../../packages/demo-app/webapp/controller/Focus.controller.ts#L52-L56).

## Known gotchas

- `FocusHandler` is **controller-scoped** (constructed with `this.getView()`), not component-scoped. Each view that wants queued focus instantiates its own. This is intentional: focus state is view-local.
- `set(target, { delay: 0 })` is equivalent to `set(target)`; both schedule `setTimeout(fn, 0)` and flush at end of tick. The delay option exists to shift the flush, not to enable/disable the queue.
- Use `Element.getActiveElement()` (available since UI5 1.119) to read the current focused element. The `srcControl` augmentation on pseudo-events is runtime-only and not in the types.
