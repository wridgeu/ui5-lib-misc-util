import Log from "sap/base/Log";
import type ManagedObject from "sap/ui/base/ManagedObject";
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

function toLightDomElement(node: globalThis.Element): globalThis.Element {
	let current: globalThis.Element = node;
	let root = current.getRootNode();
	while (root instanceof ShadowRoot) {
		current = root.host;
		root = current.getRootNode();
	}
	return current;
}

function composedContains(ancestor: globalThis.Element, node: globalThis.Element): boolean {
	let current: globalThis.Element | null = node;
	while (current) {
		if (ancestor.contains(current)) return true;
		const root = current.getRootNode();
		current = root instanceof ShadowRoot ? root.host : null;
	}
	return false;
}

function composedClosest(node: globalThis.Element, selector: string): globalThis.Element | null {
	let current: globalThis.Element | null = node;
	while (current) {
		const match = current.closest(selector);
		if (match) return match;
		const root = current.getRootNode();
		current = root instanceof ShadowRoot ? root.host : null;
	}
	return null;
}

function hasBusyOrBlockedAncestor(element: Element, domRef: globalThis.Element): boolean {
	let current: ManagedObject | null | undefined = element;
	while (current) {
		const candidate = current as Partial<{
			getBusy(): boolean;
			getBlocked(): boolean;
			getDomRef(): globalThis.Element | null;
		}>;
		if (candidate.getBusy?.() || candidate.getBlocked?.()) {
			// A dependent Dialog/Popover has its owning View/Panel as getParent(),
			// but renders in #sap-ui-static outside the busy ancestor's DOM.
			if (typeof candidate.getDomRef !== "function") return true;
			const ancestorDom = candidate.getDomRef();
			if (ancestorDom && composedContains(ancestorDom, domRef)) return true;
		}
		current = current.getParent?.();
	}
	return false;
}

function isCoveredByBlockLayer(domRef: globalThis.Element): boolean {
	if (typeof document.elementsFromPoint !== "function") return false;
	const rect = domRef.getBoundingClientRect();
	if (rect.width <= 0 || rect.height <= 0) return false;

	const lightDomRef = toLightDomElement(domRef);
	const hit = document.elementsFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
	if (hit.length > 0) {
		const targetIdx = hit.findIndex((el) => el.contains(lightDomRef));
		const blockerIdx = hit.findIndex(
			(el) =>
				el.classList.contains("sapUiBLy") ||
				(el.classList.contains("sapUiBlockLayer") &&
					Boolean(el.parentElement && composedContains(el.parentElement, domRef))),
		);
		return blockerIdx !== -1 && (targetIdx === -1 || targetIdx >= blockerIdx);
	}

	// Off-viewport target: elementsFromPoint returns [] outside the viewport.
	// A full-viewport modal block layer (.sapUiBLy) still covers anything outside #sap-ui-static.
	const centerHit = document.elementsFromPoint(window.innerWidth / 2, window.innerHeight / 2);
	return (
		centerHit.some((el) => el.classList.contains("sapUiBLy")) &&
		lightDomRef.closest("#sap-ui-static") === null
	);
}

/**
 * Returns true when the element is rendered in the DOM but blocked by a
 * non-invalidating state that will not re-render it when cleared:
 * the element or an ancestor UI5 control is `busy` or `blocked`, its DOM
 * sits inside an `inert` subtree (OpenUI5 1.154+ busy/block layer), or a
 * UI5 block layer (`.sapUiBLy` / `.sapUiBlockLayer`) covers it.
 */
function isBlockedInDom(element: Element): boolean {
	const domRef = element.getFocusDomRef?.() ?? element.getDomRef?.();
	if (!domRef?.isConnected) return false;
	return (
		hasBusyOrBlockedAncestor(element, domRef) ||
		composedClosest(domRef, "[inert]") !== null ||
		isCoveredByBlockLayer(domRef)
	);
}

/** Options for {@link FocusHandler.set}. */
export interface FocusSetOptions {
	/** Milliseconds to wait before attempting focus. Defaults to `0` (end-of-tick). */
	delay?: number;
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
 * patching pattern. Rendered targets blocked by a busy, blocked, `inert`,
 * or modal layer are skipped instead of deferred (clearing those blockers
 * does not re-render the target); see `set()`.
 *
 * **Target contract.** `set()` and `force()` accept UI5 elements only
 * (either a `sap/ui/core/Element` instance or an ID resolvable via
 * `view.byId` or `Element.getElementById`). Raw `HTMLElement`s are not
 * supported; if you need to focus a plain DOM node, call
 * `domNode.focus()` directly. `clear()` blurs the currently focused DOM
 * element only when it lives inside this handler's view
 * (`view.getDomRef()?.contains(activeElement)`), so calling `clear()` on
 * navigation away cannot steal focus from the FLP shell bar or a newly
 * navigated target view. In a Fiori launchpad, prefer view-local IDs or
 * `Element` references: the string-id fallback uses the page-global
 * `Element.getElementById` registry, and a raw ID not component-prefixed
 * can resolve to a sibling app's control.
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
	private _destroyed = false;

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
	 *    one-shot delegate. Handles "control exists but DOM not ready yet"
	 *    and invalidating states like `enabled="false"`. If the target is
	 *    already rendered but blocked by a non-invalidating layer (the
	 *    target or an ancestor is `busy`/`blocked`, sits inside an `inert`
	 *    subtree, or is covered by a block layer `.sapUiBLy` / `.sapUiBlockLayer`),
	 *    `set()` logs a warning and skips focus instead of parking a
	 *    dormant render delegate that could hijack focus on a later
	 *    unrelated render. Call `set()` after removing the blocker (e.g.
	 *    in the popup's `afterClose`, or in the same tick as `setBusy(false)`).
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
	public set(element: string | Element, options?: FocusSetOptions): void {
		if (this._destroyed) return;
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
	 * Immediate focus, bypasses queue. No-ops if the target is blocked in the
	 * DOM (the target or an ancestor is `busy`/`blocked`, `inert` subtree, or
	 * modal block layer) or not focusable per `Element.isFocusable()`. On a
	 * blocked or non-focusable target, `force()` logs a warning and drops the
	 * queued stack and pending render delegate before no-opping; if a fallback
	 * is wanted, call `set(fallback)` after a defensive `force(primary)`.
	 *
	 * @param element - A UI5 Element or its ID
	 *
	 * @example
	 * this.focusHandler.force("confirmButton");
	 */
	public force(element: string | Element): void {
		if (this._destroyed) return;
		const control = this._resolveElement(element);
		if (!control) {
			logger.warning(`FocusHandler.force: could not resolve element "${String(element)}"`);
			return;
		}
		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
			this._timeoutId = null;
		}
		this._cancelPendingRender();
		this._stack = [];
		if (isBlockedInDom(control) || !control.isFocusable()) {
			logger.warning(
				`FocusHandler.force: element "${control.getId()}" is not focusable (no DOM ref, blocked, or off-screen)`,
			);
			return;
		}
		this._applyFocus(control);
	}

	/**
	 * Blurs the currently focused element if it is contained within this
	 * handler's view (`view.getDomRef()?.contains(activeElement)`) AND cancels
	 * any pending `set()` flush or render-deferred focus. Focus held outside
	 * the view (e.g. the FLP shell bar or a newly navigated target view) is
	 * left untouched.
	 */
	public clear(): void {
		if (this._destroyed) return;
		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
			this._timeoutId = null;
		}
		this._cancelPendingRender();
		this._stack = [];

		let activeElement: globalThis.Element | null = document.activeElement;
		const viewDom = this._view.getDomRef?.();
		if (activeElement && viewDom && composedContains(viewDom, activeElement)) {
			while (activeElement.shadowRoot?.activeElement) {
				activeElement = activeElement.shadowRoot.activeElement;
			}
			(activeElement as HTMLElement).blur?.();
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
	 * Skip with a warning if the element is rendered but blocked by a
	 * non-invalidating layer; otherwise apply focus now if focusable, or
	 * attach a one-shot `onAfterRendering` delegate and retry on the next render.
	 */
	private _applyFocusDeferred(element: Element): void {
		if (this._destroyed || element.isDestroyed?.()) return;
		if (isBlockedInDom(element)) {
			logger.warning(
				`FocusHandler.set: element "${element.getId()}" is blocked by a busy, inert, or modal layer; skipping focus`,
			);
			return;
		}
		if (element.isFocusable()) {
			this._applyFocus(element);
			return;
		}
		this._attachRenderDelegate(element);
	}

	private _applyFocus(element: Element): void {
		// applyFocusInfo keeps control-specific focus logic (InputBase selects the range).
		// The cast adds InputBase's selection fields, missing from @openui5/types' `{ preventScroll? }`.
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
				// OpenUI5 snapshots aDelegates before invoking; guard against same-cycle cancellation.
				if (this._pendingRenderDelegate?.delegate !== delegate) return;
				this._cancelPendingRender();
				// Re-enter the deferred path: if the element is now focusable
				// we focus; if still not (unlikely, but possible if the render
				// produced a hidden DOM), we re-attach for the next cycle.
				this._applyFocusDeferred(element);
			},
		};
		this._pendingRenderDelegate = { element, delegate };
		element.addEventDelegate(delegate);
	}

	private _cancelPendingRender(): void {
		const pending = this._pendingRenderDelegate;
		if (!pending) return;
		// Cleared first so a re-entrant call sees no pending delegate; safe on a destroyed element.
		this._pendingRenderDelegate = null;
		pending.element.removeEventDelegate(pending.delegate);
	}

	private _resolveElement(element: string | Element): Element | undefined {
		if (typeof element !== "string") {
			return element;
		}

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
		this._destroyed = true;
		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
			this._timeoutId = null;
		}
		this._cancelPendingRender();
		this._stack = [];
		super.destroy();
	}
}
