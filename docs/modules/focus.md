> [Docs](../README.md) › Modules › `focus`

# focus

> Narrative guide below. Full generated API reference: [`FocusHandler`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/focus/FocusHandler). For consumer recipes (controller-scoped lifecycle, queued `set()` with last-wins semantics, `force()` preemption, observing focus via `onfocusin`) see [Recipes: focus](../recipes/focus.md).

Focus management for timing gaps where UI5's built-in `FocusHandler` cannot yet target the control. Typical scenarios: async fragment loading (the focus target does not exist at the time `focus()` is called), view navigation with cached views (the focus target's DOM is discarded and re-instantiated, so the cached control reference points at detached DOM), and dialog content that is rendered after the dialog attaches to its parent. The helper queues focus until the end of the current tick; the last call in a tick wins.

Two complementary deferral mechanisms cover the realistic failure modes:

- **Render deferral (automatic).** When the resolved target is not yet focusable (`Element.isFocusable()` returns false), focus is deferred to the target's next `onAfterRendering` via a one-shot delegate. Mirrors the upstream `sap/ui/core/FocusHandler` patching pattern. Deferral only helps when the target's DOM is not rendered yet. Removing a busy, blocked or modal-covered state (`setBusy(false)`, `setBlocked(false)`, closing a popup) does not re-render the target, so the delegate would move focus on a later, unrelated render. Call `set()` after removing the blocker (e.g. in the popup's `afterClose`), or `clear()` to drop the delegate.
- **Explicit delay (opt-in, `{ delay: ms }`).** Shifts the flush itself by N milliseconds. Required for scenarios where the DOM is ready but the _environment_ is not: iOS / Android virtual keyboard sliding in, barcode scanner or USB HID keyboard initialising, CSS transitions on an opening dialog or panel, initial-page-load layout that has not settled. These happen _after_ `onAfterRendering` fires, so render deferral alone cannot cover them; real-world Fiori apps reach for an explicit `setTimeout` here. See for example Holger Schäfer's UI5Con 2025 talk "UI5 & Fiori Enhancement" ([timestamped segment](https://youtu.be/0D0_M4RDiZY?t=11373)) where exactly this pattern is used for a scan input on a Fiori initial-page floorplan. The two mechanisms stack: the delay elapses first, and if the element is still not focusable the render delegate takes over.

```typescript
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

// Controller-scoped (not component-scoped)
export default class Main extends Controller {
	private focusHandler!: FocusHandler;

	public onInit(): void {
		this.focusHandler = new FocusHandler(this.getView());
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
		// Immediate focus, bypasses queue
		this.focusHandler.force("nameInput");
	}

	public onExit(): void {
		this.focusHandler.destroy();
	}
}
```

UI5 already saves/restores focus across re-renders via its internal `FocusHandler`. Focus is applied via `element.applyFocusInfo({ selectionStart: 0, selectionEnd })` so `sap.m.InputBase` descendants (Input, TextArea, MaskInput) get select-all-on-focus through the control's protected `applyFocusInfo` hook; the base `Element` implementation calls `focus()`, and controls may override it (e.g. DatePicker skips focus on non-desktop touch devices). `clear()` cancels pending focus requests and blurs `document.activeElement` only when it is inside the handler's view (`view.getDomRef()?.contains(activeElement)`), so navigating away never steals focus from the FLP shell bar or the target view.
