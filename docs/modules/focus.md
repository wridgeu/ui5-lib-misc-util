> [Docs](../README.md) › Modules › `focus`

# focus

> Narrative guide below. Full generated API reference: [`FocusHandler`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/focus/FocusHandler). For consumer recipes (controller-scoped lifecycle, queued `set()` with last-wins semantics, `force()` preemption, observing focus via `onfocusin`) see [Recipes: focus](../recipes/focus.md).

Focus management for timing gaps where UI5's built-in `FocusHandler` cannot yet target a control:

- **Async fragment loading:** the fragment has been instantiated and attached to the view (so `byId()` resolves the control), but its DOM is not rendered yet when `focus()` is called.
- **Cached view navigation:** the target's DOM was discarded and re-instantiated, so a cached reference points at detached DOM.
- **Dialog content:** content renders after the dialog attaches to its parent.

`FocusHandler` resolves the UI5 `Element` synchronously when `set()` is called (only DOM rendering is deferred; if the control instance does not exist yet, `set()` logs a warning and returns immediately). Calls to `set()` are queued until the end of the current event-loop tick (or `options.delay` ms); the last call wins, including across ticks when a later `set()` supersedes a pending delayed `set()`.

## Deferral mechanisms

| Mechanism           | Activation               | Use when                                                                                                                                         |
| :------------------ | :----------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Render deferral** | Automatic                | DOM is not rendered yet or is invalidated (e.g. `enabled="false"`, async fragment, cached view). Defers to the target's next `onAfterRendering`. |
| **Explicit delay**  | Opt-in (`{ delay: ms }`) | DOM is rendered, but the _environment_ is not ready (mobile soft keyboard, HID scanner warm-up, CSS dialog transition, initial layout settle).   |

> [!NOTE]
> Both mechanisms stack: the explicit delay elapses first, and if the target is still not focusable, the one-shot render delegate takes over. Rendered targets behind a non-invalidating blocker (`busy`, `inert`, `.sapUiBLy`) are skipped instead of deferred (see [below](#how-ui5-busy-and-modal-blocking-interacts-with-focushandler)). For a real-world Fiori scan-input example of `{ delay }`, see Holger Schäfer's UI5Con 2025 talk "UI5 & Fiori Enhancement" ([timestamped segment](https://youtu.be/0D0_M4RDiZY?t=11373)).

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

- **Synchronous element resolution:** `set("id")` and `force("id")` resolve the UI5 `Element` synchronously via `view.byId(id)` (falling back to `Element.getElementById(id)`). Only DOM rendering is deferred via `onAfterRendering`—the control instance itself must already exist when `set()` is called, or `set()` logs a warning and returns immediately.
- **Select-all via `applyFocusInfo`:** Focus is applied through `element.applyFocusInfo({ selectionStart: 0, selectionEnd })`, giving `sap.m.InputBase` descendants (`Input`, `TextArea`, `MaskInput`, `ScannerInput`) select-all-on-focus while respecting control-specific overrides (for example `DatePicker` skipping focus on touch devices).
- **Automatic `scrollIntoView` for clipped targets:** If an unblocked target is scrolled out of view inside a scroll container, `FocusHandler` calls `scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" })` before re-checking `isFocusable()`, and restores scroll positions if the target is still not focusable (e.g. disabled).
- **Cross-tick preemption & `delay` clamping:** A later `set()`—even with no delay or a shorter delay—cancels and supersedes a pending delayed `set()` timer across ticks (`force()`, `cancel()`, and `clear()` also cancel any pending timer and render delegate). Negative `delay` values are clamped to `0`; non-finite values (`NaN`, `Infinity`) log a warning and fall back to `0`.
- **Non-blurring `cancel()` vs. view-scoped `clear()`:** `cancel()` drops any pending `set()` timer, render delegate, queued stack, and pending trace log without touching `document.activeElement`. `clear()` calls `cancel()` and also blurs `document.activeElement` only when it is contained within `view.getDomRef()` via shadow-DOM-piercing `composedContains` (blurring the deepest shadow `activeElement` for Web Components). Focus outside the view DOM—including the FLP shell bar, a newly navigated target view, and dialogs/popovers rendered in `#sap-ui-static`—is left untouched.
- **Post-`destroy()` behavior & `isDestroyed()`:** After `destroy()`, `isDestroyed()` returns `true`, `set()`/`force()`/`cancel()`/`clear()` become no-ops (`force()` returns `false`), and `trace()` returns `[]`.
- **Debugging with `trace(logOnFlush?)`:** Returns the array of currently queued element IDs. When `logOnFlush` is `true` (the default), it also logs the stack via `sap/base/Log` on the next flush.
- **Coexistence with UI5:** UI5's internal `FocusHandler` still handles standard re-render focus preservation; this helper only bridges timing gaps.

## How UI5 busy and modal blocking interacts with `FocusHandler`

`Control.setBusy(true)` sets `busy` with `bSuppressInvalidate = true` (no re-render) and mounts a `.sapUiBlockLayer` overlay after `busyIndicatorDelay` (default 1000 ms). The underlying DOM mechanism changed across OpenUI5 versions:

| Behavior                              | OpenUI5 1.127 (baseline)                                                                                          | OpenUI5 1.154+                                                                                                                                                                |
| :------------------------------------ | :---------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Blocking mechanism**                | Tabbable sentinel spans + capture-phase event suppression                                                         | `inert` attribute on children; `.sapUiBlockLayer` (`tabindex="0"`) is the sole tab stop                                                                                       |
| **`getFocusDomRef()` while busy**     | Points to inner control DOM                                                                                       | Overridden on the busy control to return `.sapUiBlockLayer`                                                                                                                   |
| **`isFocusable()` / `:sapFocusable`** | `isFocusable()` hit-tests for a mounted `.sapUiBLy` / `.sapUiBlockLayer` above the target; neither checks `inert` | Same hit test, but `>=` also rejects a busy control whose `getFocusDomRef()` is the block layer; still no `inert` check (the browser refuses focus on `inert` nodes natively) |
| **Focus on `setBusy(false)`**         | `control.focus()` if the block layer held focus; a non-focusable container (`Panel`, `View`) drops it to `<body>` | Restored if focus stayed on the busy indicator                                                                                                                                |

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

`force()` runs the same blocker check synchronously (skipping both the `setTimeout` flush and render deferral; it warns and returns `false` if blocked or not focusable, and returns `true` when focus was applied). Blocker checks walk the rendered DOM (through Shadow DOM hosts and slots), not `getParent()`, and treat a `busy`/`blocked` control as blocking only when the section UI5 blocks wraps the target. So controls inside a dependent `Dialog`/`Popover` in `#sap-ui-static` stay focusable while the owning `View`/`Panel` is `busy`, a `Page` with `contentOnlyBusy` keeps its header, subheader and footer focusable, a list's header toolbar stays focusable while its items load, and a busy `ComponentContainer` blocks the controls of its component. A target scrolled out of view inside an unblocked scroll container is scrolled in and focused; a target in a dialog covered by a second modal is skipped. Parking an `onAfterRendering` delegate on a non-invalidating blocker would leave it dormant until an unrelated future re-render (such as a binding updating `valueState` or `placeholder`), hijacking focus from whatever the user is doing; logging a warning and skipping avoids that.

> [!TIP]
> **Refocusing reliably across all OpenUI5 versions:** call `focusHandler.set(...)` when the blocker clears:
>
> - **Dialog:** inside `afterClose` (not inside the button `press` handler)
> - **MessageBox:** inside `onClose`
> - **Busy container:** in the same tick as `setBusy(false)` (`set()` flushes at end-of-tick, after the block layer and `inert` are removed)
