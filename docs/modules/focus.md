> [Docs](../README.md) › Modules › `focus`

# focus

Focus management for timing gaps where UI5's built-in `FocusHandler` cannot yet target a control:

- **Async fragment loading:** The fragment is instantiated and attached to the view (so `byId()` resolves the control), but its DOM is not rendered yet when `focus()` runs.
- **Cached view navigation:** The target's DOM was discarded and re-instantiated, so a cached reference points at detached DOM.
- **Dialog content:** Content renders after the dialog attaches to its parent.

API: [`FocusHandler`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/focus/FocusHandler) · Recipes: [focus](../recipes/focus.md)

`FocusHandler` resolves the UI5 `Element` synchronously when `set()` is called. Only DOM rendering is deferred. If the control instance does not exist yet, `set()` logs a warning and returns immediately. Calls to `set()` queue until the end of the current event-loop tick (or `options.delay` ms). The last call wins, including across ticks when a later `set()` supersedes a pending delayed `set()`.

## Deferral mechanisms

| Mechanism           | Activation               | Use when                                                                                                                                                 |
| :------------------ | :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Render deferral** | Automatic                | DOM is not rendered yet or is invalidated (for example, `enabled="false"`, async fragment, cached view). Defers to the target's next `onAfterRendering`. |
| **Explicit delay**  | Opt-in (`{ delay: ms }`) | DOM is rendered, but the _environment_ is not ready (mobile soft keyboard, HID scanner warm-up, CSS dialog transition, initial layout settle).           |

> [!NOTE]
> Both mechanisms stack: the explicit delay elapses first, and if the target is still not focusable, the one-shot render delegate takes over. Rendered targets behind a non-invalidating blocker (`busy`, `inert`, `.sapUiBLy`) are skipped instead of deferred (see [below](#how-ui5-busy-and-modal-blocking-interacts-with-focushandler)). For a real-world Fiori scan-input example of `{ delay }`, see Holger Schäfer's UI5Con 2025 talk "UI5 & Fiori Enhancement" ([timestamped segment](https://youtu.be/0D0_M4RDiZY?t=11373)).

### One-shot delegates and cloned controls

UI5 dispatches `onAfterRendering` through event delegates. `attachEventOnce()` listens to events fired through `EventProvider`, so it cannot replace a rendering delegate. `FocusHandler` uses the public `addEventDelegate()` and `removeEventDelegate()` APIs to retry focus once per render.

Applications can import `addEventDelegateOnce` independently. Use a regular function to receive the original element as `this`. Store the returned cancel function and call it in the controller's `onExit` if the request is still pending.

```ts
import addEventDelegateOnce from "ui5/misc/util/event/addEventDelegateOnce";
import type Input from "sap/m/Input";

function selectOnNextEnter(input: Input): () => void {
	return addEventDelegateOnce(input, "onsapenter", function (event) {
		event.preventDefault();
		this.selectText(0, this.getValue().length);
	});
}
```

Each registration runs at most once and detaches before calling your handler. Repeated cancellation is safe. Browser events can bubble from a child. For a UI5 control event such as `change`, use `input.attachEventOnce("change", handler)`. The lowercase delegate `onchange` observes a browser event.

TypeScript suggests supported method names. Rendering hooks require a control. Unsupported names, legacy menu and semantic proxies, destroyed targets and invalid callbacks throw `TypeError`. The helper runs during the hook itself. Only `FocusHandler` schedules a later focus retry.

UI5 copies delegates when cloning a template. Rendering a clone leaves the original focus request pending. Call `cancel()` when the request becomes obsolete and `destroy()` in the controller's `onExit()` for immediate cleanup.

A pending render delegate lets an unchanged `apiVersion: 4` child receive focus when a parent re-renders to reveal it. The retry runs in a microtask after parent rendering hooks finish. Updating a collapsed panel's header therefore leaves the request pending until the panel expands. A CSS change alone does not trigger a render.

Only `sap.ui.core.Control` instances receive their own rendering hooks. For other elements, including semantic proxies in `sap.m` and `sap.f`, `FocusHandler` logs a warning and skips deferral. Request focus once the target is focusable. This also applies to legacy `sap.m.MenuItem` implementations derived from `sap.ui.core.Item`. Newer `MenuItem` implementations that extend `Control` support deferral.

## Usage

```ts
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

// Controller-scoped (not component-scoped)
export default class Main extends Controller {
	private focusHandler!: FocusHandler;

	public onInit(): void {
		this.focusHandler = new FocusHandler(this.getView() as View);
	}

	public onNavigateBack(): void {
		// Queue focus: the last set() call wins within the same event loop tick
		this.focusHandler.set("searchField");
	}

	public onScanPageEntered(): void {
		// Kiosk scan input: wait for the barcode scanner HID to warm up and
		// for any CSS entrance transition to settle before focusing.
		// Without the delay the first scanned character is dropped.
		this.focusHandler.set("scanInput", { delay: 300 });
	}

	public onDialogOpened(): void {
		// Immediate focus, bypasses queue; returns false if it no-opped
		if (!this.focusHandler.force("nameInput")) {
			this.focusHandler.set("fallbackInput");
		}
	}

	public onExit(): void {
		this.focusHandler.destroy();
	}
}
```

## Runtime behavior

- **Synchronous element resolution:** `set("id")` and `force("id")` resolve the UI5 `Element` synchronously via `view.byId(id)` (falling back to `Element.getElementById(id)`). Only DOM rendering is deferred via `onAfterRendering`. The control instance itself must already exist when `set()` is called, or `set()` logs a warning and returns immediately.
- **Select-all via `applyFocusInfo`:** Focus is applied through `element.applyFocusInfo({ selectionStart: 0, selectionEnd })`. This gives `sap.m.InputBase` descendants (`Input`, `TextArea`, `MaskInput`, `ScannerInput`) select-all-on-focus while respecting control-specific overrides (such as `DatePicker` skipping focus on touch devices).
- **Automatic `scrollIntoView` for clipped targets:** If an unblocked target is scrolled out of view inside a scroll container, `FocusHandler` calls `scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" })` before re-checking `isFocusable()`. If the target is still not focusable (for example, disabled), `FocusHandler` restores the scroll positions.
- **Cross-tick preemption & `delay` clamping:** A later `set()` (even with no delay or a shorter delay) cancels and supersedes a pending delayed `set()` timer across ticks. `force()`, `cancel()`, and `clear()` also cancel any pending timer and render delegate. Negative `delay` values clamp to `0`. Non-finite values (`NaN`, `Infinity`) log a warning and fall back to `0`.
- **Non-blurring `cancel()` vs. view-scoped `clear()`:** `cancel()` drops any pending `set()` timer, render delegate, queued stack, and pending trace log without touching `document.activeElement`. `clear()` calls `cancel()` and blurs `document.activeElement` only when it is inside `view.getDomRef()` via shadow-DOM-piercing `composedContains` (blurring the deepest shadow `activeElement` for Web Components). Focus outside the view DOM (including the FLP shell bar, a newly navigated target view, and dialogs or popovers in `#sap-ui-static`) stays untouched.
- **Post-`destroy()` behavior & `isDestroyed()`:** After `destroy()`, `isDestroyed()` returns `true`, `set()`/`force()`/`cancel()`/`clear()` become no-ops (`force()` returns `false`), and `trace()` returns `[]`.
- **Debugging with `trace(logOnFlush?)`:** Returns the array of currently queued element IDs. When `logOnFlush` is `true` (the default), it also logs the stack via `sap/base/Log` on the next flush.
- **Coexistence with UI5:** UI5's internal `FocusHandler` still handles standard re-render focus preservation. This helper only bridges timing gaps.

## How UI5 busy and modal blocking interacts with `FocusHandler`

`Control.setBusy(true)` sets `busy` with `bSuppressInvalidate = true` (no re-render) and mounts a `.sapUiBlockLayer` overlay after `busyIndicatorDelay` (default 1000 ms). The underlying DOM mechanism changed across OpenUI5 versions:

| Behavior                              | OpenUI5 1.127 (baseline)                                                                                       | OpenUI5 1.154+                                                                                                                                      |
| :------------------------------------ | :------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Blocking mechanism**                | Tabbable sentinel spans + capture-phase event suppression                                                      | `inert` on children; `.sapUiBlockLayer` (`tabindex="0"`) is sole tab stop                                                                           |
| **`getFocusDomRef()` while busy**     | Points to inner control DOM                                                                                    | Overridden on busy control to return `.sapUiBlockLayer`                                                                                             |
| **`isFocusable()` / `:sapFocusable`** | `isFocusable()` hit-tests mounted `.sapUiBLy` / `.sapUiBlockLayer`; neither checks `inert`                     | Same hit test; `>=` also rejects busy control whose `getFocusDomRef()` is the block layer. Still no `inert` check (browser refuses focus natively). |
| **Focus on `setBusy(false)`**         | `control.focus()` if block layer held focus; non-focusable containers (`Panel`, `View`) drop focus to `<body>` | Restored if focus stayed on the busy indicator                                                                                                      |

```mermaid
flowchart TB
  subgraph Static["#sap-ui-static (top stacking context)"]
    Dialog["sap.m.Dialog (focusable)"]
    ModalBL["Modal block layer (.sapUiBLy, fixed inset:0)"]
    Dialog -. "sits above" .-> ModalBL
  end

  subgraph ViewDOM["View DOM"]
    subgraph Panel["Busy container (busy=true)"]
      BusyBL[".sapUiBlockLayer (after busyIndicatorDelay)"]
      Input["Inner control (e.g. ScannerInput)"]
      BusyBL -. "blocks focus & input" .-> Input
    end
  end

  ModalBL -. "covers entire View DOM (incl. off-viewport)" .-> ViewDOM
```

Because neither `setBusy(false)` nor closing a modal popup (`.sapUiBLy`) triggers `onAfterRendering` on the covered control, `FocusHandler` distinguishes **not-yet-rendered / invalidating** targets from **rendered-but-blocked** targets:

```mermaid
flowchart TD
  Start["focusHandler.set(target, opts)"] --> Flush["setTimeout flush (delay ms, default 0)"]
  Flush --> Blocked{"Blocked in DOM?<br/>target or DOM-wrapping ancestor busy/blocked,<br/>[inert], or .sapUiBLy / .sapUiBlockLayer"}
  Blocked -- "Yes" --> Skip["Log warning & skip<br/>(no dormant render delegate)"]
  Blocked -- "No" --> Focusable{"target.isFocusable()?"}
  Focusable -- "Yes" --> Apply["target.applyFocusInfo({ selectionStart: 0, selectionEnd })"]
  Focusable -- "No (unrendered or enabled=false)" --> Defer["Attach one-shot onAfterRendering delegate"]
  Defer --> Render["Next render of target"]
  Render --> Blocked
```

Key blocker behaviors:

- **Synchronous `force()`:** Runs the same blocker check immediately without `setTimeout` or render deferral. Returns `true` when focus was applied. Logs a warning and returns `false` if blocked or not focusable.
- **Rendered-DOM walk (not `getParent()`):** Walks through Shadow DOM hosts and slots and treats a `busy` or `blocked` control as blocking only when its blocked section wraps the target. Dependent `Dialog` and `Popover` controls in `#sap-ui-static`, `Page` headers and footers under `contentOnlyBusy`, and list header toolbars stay focusable, while a busy `ComponentContainer` blocks its component's controls.
- **Scroll & stacked modals:** An unblocked target scrolled out of view is scrolled in and focused. A target in a dialog covered by a second modal is skipped.
- **Why blocked targets are skipped (not deferred):** Parking an `onAfterRendering` delegate on a non-invalidating blocker leaves it dormant until an unrelated re-render (such as a binding updating `valueState` or `placeholder`), which would hijack focus later.

> [!TIP]
> **Refocusing reliably across all OpenUI5 versions:** call `focusHandler.set(...)` when the blocker clears:
>
> - **Dialog:** inside `afterClose` (not inside the button `press` handler)
> - **MessageBox:** inside `onClose`
> - **Busy container:** in the same tick as `setBusy(false)` (`set()` flushes at end-of-tick, after the block layer and `inert` are removed)
