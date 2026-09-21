import Log from "sap/base/Log";
import BaseObject from "sap/ui/base/Object";
import Element from "sap/ui/core/Element";
import type { FocusInfo } from "sap/ui/core/library";
import type View from "sap/ui/core/mvc/View";

const logger = Log.getLogger("ui5.misc.util.focus.FocusHandler");

/**
 * Pending render delegate: a one-shot `onAfterRendering` hook attached to
 * an element that wasn't focusable yet at flush time. Cleared whenever a
 * new `set()`/`force()` supersedes the focus target, or on `destroy()`.
 */
type RenderDelegate = { onAfterRendering(): void };

/**
 * Returns the control's current text value if it looks like an
 * `sap.m.InputBase` descendant, else undefined. Used to compute
 * `selectionEnd` for `applyFocusInfo` without introducing a hard
 * dependency on `sap.m`.
 */
function readInputValue(element: Element): string | undefined {
	const candidate = element as Partial<{ getValue(): string }>;
	if (typeof candidate.getValue !== "function") return undefined;
	const value = candidate.getValue();
	return typeof value === "string" ? value : undefined;
}

/**
 * Focus management for timing gaps where UI5's built-in FocusHandler cannot
 * yet target the control: async fragment loading (the target does not exist
 * when `focus()` is called), cached view re-navigation (the previously
 * focused control is no longer in the DOM), and dialog content rendered
 * after attachment. The helper queues focus until the end of the current
 * tick; the last call in a tick wins. Targets whose DOM is not rendered
 * yet are automatically deferred to the next `onAfterRendering` via a
 * one-shot delegate, mirroring the upstream `sap/ui/core/FocusHandler`
 * patching pattern. Busy, blocked or modal-covered targets are not
 * re-rendered when the blocker goes away; see `set()`.
 *
 * **Target contract.** `set()` and `force()` accept UI5 elements only
 * (either a `sap/ui/core/Element` instance or an ID resolvable via
 * `view.byId` or `Element.getElementById`). Raw `HTMLElement`s are not
 * supported; if you need to focus a plain DOM node, call
 * `domNode.focus()` directly. `clear()` is deliberately broader: it
 * blurs whatever currently holds focus (UI5 control, raw input, iframe,
 * etc.) via the DOM API, since the consumer does not own or know the
 * currently-focused element at call time. In a Fiori launchpad, prefer
 * view-local IDs or `Element` references: the string-id fallback uses the
 * page-global `Element.getElementById` registry, and a raw ID not
 * component-prefixed can resolve to a sibling app's control.
 *
 * @namespace ui5.misc.util.focus
 * @since 0.1.0
 */
export default class FocusHandler extends BaseObject {
	private readonly _view: View;
	private _stack: Element[] = [];
	private _traceCall = false;
	private _timeoutId: ReturnType<typeof setTimeout> | null = null;
	private _pendingRenderDelegate: { element: Element; delegate: RenderDelegate } | null = null;

	/**
	 * Creates a new FocusHandler scoped to the given view.
	 *
	 * @param view - The view used for scoped control lookups
	 */
	constructor(view: View) {
		super();
		this._view = view;
	}

	/**
	 * Queue focus for end of current event loop tick. Multiple calls in the
	 * same tick: last one wins.
	 *
	 * Two complementary deferral mechanisms are in play:
	 *
	 * 1. **Render deferral** (automatic). If the resolved target is not yet
	 *    focusable at flush time (`Element.isFocusable()` returns false),
	 *    focus is deferred to the target's next `onAfterRendering` via a
	 *    one-shot delegate. Handles "control exists but DOM not ready yet".
	 *    It does not handle busy, blocked or modal-covered targets: removing
	 *    the blocker (e.g. `setBusy(false)`, closing the popup) does not
	 *    re-render the target, so the delegate would move focus on a later,
	 *    unrelated render. Call `set()` after removing the blocker (e.g. in
	 *    the popup's `afterClose`), or `clear()` to drop the delegate.
	 *
	 * 2. **Explicit delay** (opt-in via `options.delay`). Shifts the flush
	 *    itself by N milliseconds. Required for scenarios where the DOM is
	 *    ready but the *environment* isn't: iOS/Android virtual keyboard
	 *    sliding in, barcode scanner or USB HID keyboard initialising, CSS
	 *    transitions on an opening dialog or panel, initial-page-load
	 *    layout that hasn't settled. These are *not* covered by render
	 *    deferral because `onAfterRendering` fires before the browser is
	 *    done painting and before external devices are warmed up.
	 *
	 * The two mechanisms stack: when both apply, the explicit delay elapses
	 * first, then if the element is still not focusable the render delegate
	 * takes over.
	 *
	 * If the target never becomes focusable (permanently hidden, visibility
	 * bound off), the delegate re-attaches on every render of the target
	 * until `clear()` or `destroy()` runs; call `clear()` when navigating
	 * away from a flow whose target may not appear.
	 *
	 * @param element - A UI5 Element or its ID (view-scoped lookup first, then global)
	 * @param options - Optional deferral controls
	 * @param options.delay - Milliseconds to wait before attempting focus.
	 *   Defaults to `0` (end-of-tick). Typical non-zero values: `200`-`500`
	 *   for CSS transitions / mobile keyboards, `1000` for slow-boot
	 *   barcode scanners or kiosk keyboards.
	 *
	 * @example
	 * this.focusHandler.set("myInput");
	 *
	 * @example
	 * this.focusHandler.set("scanInput", { delay: 300 });
	 */
	public set(element: string | Element, options?: { delay?: number }): void {
		const control = this._resolveElement(element);
		if (!control) {
			logger.warning(`FocusHandler.set: could not resolve element "${String(element)}"`);
			return;
		}
		this._stack.push(control);

		const delay = Math.max(0, options?.delay ?? 0);

		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
		}
		this._cancelPendingRender();
		this._timeoutId = setTimeout(() => this._flush(), delay);
	}

	/**
	 * Immediate focus, bypasses queue. No-ops if the target is not
	 * focusable per `Element.isFocusable()`. On a non-focusable target,
	 * `force()` logs a warning and drops the queued stack and pending
	 * render delegate before no-opping; if a fallback is wanted, call
	 * `set(fallback)` after a defensive `force(primary)`.
	 *
	 * @param element - A UI5 Element or its ID
	 *
	 * @example
	 * this.focusHandler.force("confirmButton");
	 */
	public force(element: string | Element): void {
		const control = this._resolveElement(element);
		if (!control) {
			logger.warning(`FocusHandler.force: could not resolve element "${String(element)}"`);
			return;
		}
		if (!control.isFocusable()) {
			logger.warning(
				`FocusHandler.force: element "${control.getId()}" is not focusable (no DOM ref, blocked, or off-screen)`,
			);
			if (this._timeoutId !== null) {
				clearTimeout(this._timeoutId);
				this._timeoutId = null;
			}
			this._cancelPendingRender();
			this._stack = [];
			return;
		}
		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
			this._timeoutId = null;
		}
		this._cancelPendingRender();
		this._stack = [];
		this._applyFocus(control);
	}

	/**
	 * Blurs the currently focused element AND cancels any pending `set()`
	 * flush or render-deferred focus. Use this to dismiss in-flight focus
	 * intent (e.g. on navigation away from the view).
	 */
	public clear(): void {
		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
			this._timeoutId = null;
		}
		this._cancelPendingRender();
		this._stack = [];

		const activeElement = document.activeElement as HTMLElement | null;
		if (activeElement) {
			activeElement.blur();
		}
	}

	/**
	 * Debug: returns array of queued element IDs.
	 * If logOnFlush is true, logs the stack on next flush.
	 *
	 * @param logOnFlush - When true, logs the focus stack on the next flush
	 * @returns Array of queued element IDs
	 */
	public trace(logOnFlush = true): string[] {
		this._traceCall = logOnFlush;
		return this._stack.map((el) => el.getId());
	}

	private _flush(): void {
		if (this._traceCall) {
			const ids = this._stack.map((el) => el.getId());
			logger.info(`Focus trace:\n${ids.map((id) => `\t${id}`).join("\n")}`);
			this._traceCall = false;
		}

		const element = this._stack[this._stack.length - 1];
		this._stack = [];
		this._timeoutId = null;

		if (element) {
			this._applyFocusDeferred(element);
		}
	}

	/**
	 * Apply focus now if the element is focusable, otherwise attach a
	 * one-shot `onAfterRendering` delegate and retry on the next render.
	 */
	private _applyFocusDeferred(element: Element): void {
		if (element.isFocusable()) {
			this._applyFocus(element);
		} else {
			this._attachRenderDelegate(element);
		}
	}

	private _applyFocus(element: Element): void {
		// Route through the control's protected `applyFocusInfo` hook so
		// control-specific focus logic applies: `sap.m.InputBase`
		// descendants (Input, TextArea, MaskInput, etc.) select the given
		// range, and some controls override it (e.g. DatePicker skips
		// focus on touch devices).
		// Cast widens @openui5/types' narrow `{ preventScroll? }` shape to
		// include InputBase's `selectionStart`/`selectionEnd`; runtime
		// accepts them unconditionally.
		const value = readInputValue(element);
		(element.applyFocusInfo as (info: FocusInfo) => Element)({
			selectionStart: 0,
			selectionEnd: value !== undefined ? value.length : 0,
		});
	}

	private _attachRenderDelegate(element: Element): void {
		this._cancelPendingRender();
		const delegate: RenderDelegate = {
			onAfterRendering: () => {
				this._cancelPendingRender();
				// Re-enter the deferred path: if the element is now focusable
				// we focus; if still not (unlikely, but possible if the render
				// produced a hidden DOM), we re-attach for the next cycle.
				this._applyFocusDeferred(element);
			},
		};
		element.addEventDelegate(delegate);
		this._pendingRenderDelegate = { element, delegate };
	}

	private _cancelPendingRender(): void {
		const pending = this._pendingRenderDelegate;
		if (!pending) return;
		// Nullify the field before calling removeEventDelegate so any
		// reentrant code path (synchronous callback during removal,
		// exception propagating up) sees a clean slate.
		// removeEventDelegate on an already-destroyed element only splices
		// its retained delegate array, so it is safe to call.
		this._pendingRenderDelegate = null;
		pending.element.removeEventDelegate(pending.delegate);
	}

	private _resolveElement(element: string | Element): Element | undefined {
		if (typeof element !== "string") {
			return element;
		}

		// Try view-scoped lookup first
		const viewControl = this._view.byId(element);
		if (viewControl) {
			return viewControl;
		}

		// Fallback to global lookup (Element.getElementById since 1.119)
		return Element.getElementById(element);
	}

	/**
	 * Cancels any pending focus flush and releases internal references.
	 */
	public override destroy(): void {
		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
			this._timeoutId = null;
		}
		this._cancelPendingRender();
		this._stack = [];
		super.destroy();
	}
}
