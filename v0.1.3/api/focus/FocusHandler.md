# `ui5/misc/util/focus/FocusHandler`

Source: [`packages/lib/src/focus/FocusHandler.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/focus/FocusHandler.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/focus/FocusHandler)

```ts
import FocusHandler, {
	type FocusSetOptions
} from "ui5/misc/util/focus/FocusHandler";
```

#### `FocusHandler` (class, default export, @since 0.1.0)

Focus management for timing gaps where UI5's built-in FocusHandler cannot yet target the control: async fragment loading (after the fragment is instantiated and added to the view, before its DOM is rendered), cached view re-navigation (the previously focused control is no longer in the DOM), and dialog content rendered after attachment. The helper queues focus until the end of the current tick; the last call wins (including across ticks when a newer `set()` supersedes a pending delayed `set()`). Targets whose DOM is not rendered yet are automatically deferred to the next `onAfterRendering` via a one-shot delegate, mirroring the upstream `sap/ui/core/FocusHandler` patching pattern. Rendered targets blocked by a busy, blocked, `inert`, or modal layer are skipped instead of deferred (clearing those blockers does not re-render the target); see `set()`.

Extends: `sap.ui.base.Object`

Constructor: `new FocusHandler(view: View): FocusHandler`

Creates a new FocusHandler scoped to the given view.

- `view`: - The view used for scoped control lookups

Methods:

- `set(element: string | UI5Element, options?: FocusSetOptions | undefined): void` — Queue focus for end of current event loop tick (or after `options.delay` milliseconds). Multiple calls collapse to the last one, including across ticks: a later `set()` cancels any pending delayed `set()` timer and any pending render delegate.
  - `element`: - A UI5 Element or its ID (view-scoped lookup first, then global)
  - `options`: - Optional deferral controls
  - `options.delay`: - Milliseconds to wait before attempting focus. Defaults to `0` (end-of-tick). Negative values clamp to `0`; non-finite values warn and fall back to `0`. Typical non-zero values: `200`-`500` for CSS transitions / mobile keyboards, `1000` for slow-boot barcode scanners or kiosk keyboards.
- `force(element: string | UI5Element): boolean` — Immediate focus, bypasses queue. Unblocked targets clipped inside a scroll container are scrolled into view before checking `isFocusable()`. Focus is applied via `applyFocusInfo({ selectionStart: 0, selectionEnd })` so `sap.m.InputBase` descendants select all text.
  - `element`: - A UI5 Element or its ID
  - Returns: `true` if focus was applied, `false` if `force()` no-opped
- `cancel(): void` — Cancels any pending `set()` timer, render-deferred focus delegate, queued stack, and pending trace log without blurring `document.activeElement`. Use this instead of `clear()` when you want to drop scheduled focus while leaving the user's current focus intact. No-op after `destroy()`.
- `clear(): void` — Blurs the currently focused element if it is contained within this handler's view (piercing open shadow roots via `composedContains` and blurring the deepest shadow `activeElement`) AND cancels any pending `set()` flush or render-deferred focus via `cancel`. Focus held outside the view DOM—including the FLP shell bar, a newly navigated target view, and dialogs/popovers rendered in `#sap-ui-static`—is left untouched. No-op after `destroy()`.
- `trace(logOnFlush?: boolean): string[]` — Debug: returns array of queued element IDs waiting in the pre-flush stack (does not include a target that has already flushed into a pending render delegate). If `logOnFlush` is `true`, logs the stack on next flush.
  - `logOnFlush`: - When true, logs the focus stack on the next flush
  - Returns: Array of queued element IDs
- `isDestroyed(): boolean` — Returns `true` after `destroy` has been called.
- `destroy(): void` — Cancels any pending focus flush and render delegate, marks this instance destroyed, and releases internal references. Subsequent `set()`, `force()`, `cancel()`, and `clear()` calls become no-ops (`force()` returns `false`), and `trace()` returns `[]`.

#### `FocusSetOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `FocusHandler.set`.

Members: `delay?: number | undefined`
