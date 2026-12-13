import Log from "sap/base/Log";
import BaseObject from "sap/ui/base/Object";
import Element from "sap/ui/core/Element";
import type { FocusInfo } from "sap/ui/core/library";
import type View from "sap/ui/core/mvc/View";

const logger = Log.getLogger("ui5.misc.util.focus.FocusHandler");

/**
 * Pending render delegate: a one-shot `onAfterRendering` hook attached to
 * an element that wasn't focusable yet at flush time. Cleared whenever a
 * new `set()`/`force()` supersedes the focus target, or on
 * `cancel()`/`clear()`/`destroy()`.
 */
type RenderDelegate = { onAfterRendering(event?: { srcControl?: Element }): void };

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

/** Flat-tree parent (slot, light DOM, shadow host): the order `Element.isFocusable` walks. */
function flatParent(node: globalThis.Element): globalThis.Element | null {
	if (node.assignedSlot) return node.assignedSlot;
	if (node.parentElement) return node.parentElement;
	const root = node.getRootNode();
	return root instanceof ShadowRoot ? root.host : null;
}

/** `inert` propagates through the flat tree, so a slotted node inside an inert shadow wrapper is inert too. */
function isInert(node: globalThis.Element): boolean {
	for (let current: globalThis.Element | null = node; current; current = flatParent(current)) {
		if (current.hasAttribute("inert")) return true;
	}
	return false;
}

// `_sBusySection` / `_sBlockSection` are the sections `Control.setBusy` / `setBlocked` cover
// (`sap.m.Page` contentOnlyBusy: "cont"; `sap.m.ListBase` while loading: "listUl"). UI5 has no public getter.
type SectionedControl = Element &
	Partial<{
		getBusy(): boolean;
		getBlocked(): boolean;
		_sBusySection: string | null;
		_sBlockSection: string | null;
	}>;

/** Mirrors `Control.js`: the block layer covers `getDomRef(section) || getDomRef()`. */
function blocksNode(control: SectionedControl, node: globalThis.Element): boolean {
	const sections: (string | null | undefined)[] = [];
	if (control.getBusy?.()) sections.push(control._sBusySection);
	if (control.getBlocked?.()) sections.push(control._sBlockSection);
	return sections.some((section) => {
		const blockedDom = (section && control.getDomRef(section)) || control.getDomRef();
		return Boolean(blockedDom && composedContains(blockedDom, node));
	});
}

/**
 * Walks the rendered DOM rather than `getParent()`: a dependent Dialog/Popover in
 * #sap-ui-static is not covered by its busy owner, while a busy `ComponentContainer`
 * (not reachable from its component's controls via `getParent()`) is.
 */
function hasBusyOrBlockedAncestor(domRef: globalThis.Element): boolean {
	for (let node: globalThis.Element | null = domRef; node; node = flatParent(node)) {
		const id = node.getAttribute("data-sap-ui") || node.id;
		if (!id) continue;
		const control = Element.getElementById(id);
		if (control && blocksNode(control, domRef)) return true;
	}
	return false;
}

function isBlocker(el: globalThis.Element, domRef: globalThis.Element): boolean {
	return (
		el.classList.contains("sapUiBLy") ||
		(el.classList.contains("sapUiBlockLayer") &&
			Boolean(el.parentElement && composedContains(el.parentElement, domRef)))
	);
}

/** Elements stacked at the center of the node's box clipped to the viewport ([] when off-viewport). */
function hitAtVisibleCenter(node: globalThis.Element): globalThis.Element[] {
	const rect = node.getBoundingClientRect();
	const left = Math.max(rect.left, 0);
	const right = Math.min(rect.right, window.innerWidth);
	const top = Math.max(rect.top, 0);
	const bottom = Math.min(rect.bottom, window.innerHeight);
	if (right <= left || bottom <= top) return [];
	return document.elementsFromPoint((left + right) / 2, (top + bottom) / 2);
}

/**
 * Hit-tests the target, or, when it is off-viewport or clipped by a scroll container,
 * its nearest ancestor that is actually hit (as `Element.isFocusable` walks up).
 * "covered": a block layer is stacked above it; "clipped": an unblocked ancestor stands in;
 * "visible": the target itself is hit with no block layer above it.
 */
function probeExposure(domRef: globalThis.Element): "covered" | "clipped" | "visible" {
	const lightTarget = toLightDomElement(domRef);
	for (let node: globalThis.Element | null = domRef; node; node = flatParent(node)) {
		const probe = toLightDomElement(node);
		const hit = hitAtVisibleCenter(probe);
		// Probe only where the node itself is painted: ancestors (body) are hit even where it is clipped.
		if (!hit.some((el) => probe.contains(el))) continue;
		// As `Element.isFocusable`: the topmost hit element on the target's ancestor chain.
		const targetIdx = hit.findIndex((el) => el.contains(lightTarget));
		const blockerIdx = hit.findIndex((el) => isBlocker(el, domRef));
		if (blockerIdx !== -1 && blockerIdx <= targetIdx) return "covered";
		return node === domRef ? "visible" : "clipped";
	}
	return "visible";
}

/**
 * Classifies a rendered target. "blocked": the target or a DOM ancestor UI5 control is
 * `busy`/`blocked` over the target's section, it sits in an `inert` subtree (OpenUI5
 * 1.154+ busy/block layer), or a block layer (`.sapUiBLy` / `.sapUiBlockLayer`) covers it;
 * none of these re-render the target when cleared. "clipped": unblocked but scrolled out
 * of view. "clear": anything else, including a target that is not rendered yet.
 */
function getBlockState(element: Element): "blocked" | "clipped" | "clear" {
	const domRef = element.getFocusDomRef?.() ?? element.getDomRef?.();
	if (!domRef?.isConnected) return "clear";
	if (blocksNode(element, domRef) || hasBusyOrBlockedAncestor(domRef) || isInert(domRef)) {
		return "blocked";
	}
	const exposure = probeExposure(domRef);
	if (exposure === "covered") return "blocked";
	return exposure === "clipped" ? "clipped" : "clear";
}

function captureScrollPositions(node: globalThis.Element): [globalThis.Element, number, number][] {
	const positions: [globalThis.Element, number, number][] = [];
	for (let current: globalThis.Element | null = node; current; current = flatParent(current)) {
		positions.push([current, current.scrollTop, current.scrollLeft]);
	}
	return positions;
}

/**
 * `Element.isFocusable` hit-tests at the target's own center, so it reports a field scrolled
 * out of an unblocked scroll container as unfocusable; scroll it in first, as `focus()` would,
 * and restore scroll positions if the target is still not focusable (e.g. disabled).
 */
function isFocusableNow(element: Element, state: "clipped" | "clear"): boolean {
	if (element.isFocusable()) return true;
	if (state !== "clipped") return false;
	const domRef = element.getFocusDomRef?.() ?? element.getDomRef?.();
	if (!domRef) return false;
	const saved = captureScrollPositions(domRef);
	domRef.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
	if (element.isFocusable()) return true;
	for (const [el, top, left] of saved) {
		el.scrollTop = top;
		el.scrollLeft = left;
	}
	return false;
}

/**
 * Options for {@link FocusHandler.set}.
 *
 * @since 0.1.0
 */
export interface FocusSetOptions {
	/**
	 * Milliseconds to wait before attempting focus. Defaults to `0` (end-of-tick).
	 * Negative numbers are clamped to `0`; non-finite values log a warning and fall back to `0`.
	 */
	delay?: number;
}

/**
 * Focus management for timing gaps where UI5's built-in FocusHandler cannot
 * yet target the control: async fragment loading (after the fragment is
 * instantiated and added to the view, before its DOM is rendered), cached
 * view re-navigation (the previously focused control is no longer in the
 * DOM), and dialog content rendered after attachment. The helper queues
 * focus until the end of the current tick; the last call wins (including
 * across ticks when a newer `set()` supersedes a pending delayed `set()`).
 * Targets whose DOM is not rendered yet are automatically deferred to the
 * next `onAfterRendering` via a one-shot delegate, mirroring the upstream
 * `sap/ui/core/FocusHandler` patching pattern. Rendered targets blocked by a
 * busy, blocked, `inert`, or modal layer are skipped instead of deferred
 * (clearing those blockers does not re-render the target); see `set()`.
 *
 * **Target contract.** `set()` and `force()` accept UI5 elements only
 * (either a `sap/ui/core/Element` instance or an ID resolvable via
 * `view.byId` or `Element.getElementById`). Resolution is synchronous: the
 * UI5 `Element` instance must already exist when `set("id")` is called (only
 * DOM rendering is deferred). Raw `HTMLElement`s are not supported; if you
 * need to focus a plain DOM node, call `domNode.focus()` directly.
 * Focus is applied via `applyFocusInfo({ selectionStart: 0, selectionEnd })`
 * so `sap.m.InputBase` descendants select all text on focus, and unblocked
 * targets clipped inside a scroll container are scrolled into view before
 * checking `isFocusable()`.
 *
 * `clear()` blurs the currently focused DOM element only when it lives
 * inside this handler's view (using shadow-DOM-piercing containment so
 * focused Web Component shadow descendants are blurred too), leaving focus
 * outside the view—including the FLP shell bar, a newly navigated view, and
 * dialogs/popovers rendered in `#sap-ui-static`—untouched. In a Fiori
 * launchpad, prefer view-local IDs or `Element` references: the string-id
 * fallback uses the page-global `Element.getElementById` registry, and a raw
 * ID not component-prefixed can resolve to a sibling app's control.
 *
 * Controller-scoped: create in `onInit()` and call {@link destroy} in `onExit()`
 * to cancel pending timers and detach any pending render delegate.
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
	 * Queue focus for end of current event loop tick (or after `options.delay`
	 * milliseconds). Multiple calls collapse to the last one, including across
	 * ticks: a later `set()` cancels any pending delayed `set()` timer and any
	 * pending render delegate.
	 *
	 * The UI5 `Element` is resolved synchronously at call time (`view.byId`,
	 * then `Element.getElementById`). If the control instance does not exist
	 * yet or is destroyed, `set()` logs a warning and returns immediately
	 * without canceling any already-pending focus; only DOM rendering is deferred.
	 *
	 * Two complementary deferral mechanisms are in play:
	 *
	 * 1. **Render deferral** (automatic). If the resolved target is not yet
	 *    focusable at flush time (`Element.isFocusable()` returns false),
	 *    focus is deferred to the target's next `onAfterRendering` via a
	 *    one-shot delegate. Unblocked targets clipped inside a scroll
	 *    container are scrolled into view (`scrollIntoView`) before
	 *    re-checking `isFocusable()` (restoring scroll positions if still
	 *    unfocusable). Handles "control exists but DOM not ready yet"
	 *    and invalidating states like `enabled="false"`. If the target is
	 *    already rendered but blocked by a non-invalidating layer (the
	 *    target or a UI5 control wrapping it in the DOM is `busy`/`blocked`, sits inside an `inert`
	 *    subtree, or is covered by a block layer `.sapUiBLy` / `.sapUiBlockLayer`),
	 *    `set()` logs a warning and skips focus instead of parking a
	 *    dormant render delegate that could hijack focus on a later
	 *    unrelated render. Call `set()` after removing the blocker (e.g.
	 *    in the popup's `afterClose`, or in the same tick as `setBusy(false)`).
	 *
	 * 2. **Explicit delay** (opt-in via `options.delay`). Shifts the flush
	 *    itself by N milliseconds. Negative numbers are clamped to `0`;
	 *    non-finite values (`NaN`, `Infinity`) log a warning and fall back
	 *    to `0`. Required for scenarios where the DOM is ready but the
	 *    *environment* isn't: iOS/Android virtual keyboard sliding in,
	 *    barcode scanner or USB HID keyboard initialising, CSS transitions
	 *    on an opening dialog or panel, initial-page-load layout that
	 *    hasn't settled. These are *not* covered by render deferral because
	 *    `onAfterRendering` fires before the browser is done painting and
	 *    before external devices are warmed up.
	 *
	 * The two mechanisms stack: when both apply, the explicit delay elapses
	 * first, then if the element is still not focusable the render delegate
	 * takes over. Focus is applied via `applyFocusInfo({ selectionStart: 0,
	 * selectionEnd })` so `sap.m.InputBase` descendants select all text.
	 *
	 * If the target never becomes focusable (permanently hidden, visibility
	 * bound off), the delegate re-attaches on every render of the target
	 * until `cancel()`, `clear()`, or `destroy()` runs; call `cancel()` (or
	 * `clear()` to also blur) when navigating away from a flow whose target
	 * may not appear. No-op after `destroy()`.
	 *
	 * @param element - A UI5 Element or its ID (view-scoped lookup first, then global)
	 * @param options - Optional deferral controls
	 * @param options.delay - Milliseconds to wait before attempting focus.
	 *   Defaults to `0` (end-of-tick). Negative values clamp to `0`;
	 *   non-finite values warn and fall back to `0`. Typical non-zero
	 *   values: `200`-`500` for CSS transitions / mobile keyboards, `1000`
	 *   for slow-boot barcode scanners or kiosk keyboards.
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
		if (control.isDestroyed?.()) {
			logger.warning(`FocusHandler.set: element "${control.getId()}" is destroyed`);
			return;
		}
		this._stack.push(control);

		const rawDelay = options?.delay ?? 0;
		let delay: number;
		if (typeof rawDelay !== "number" || !Number.isFinite(rawDelay)) {
			logger.warning(
				`FocusHandler.set: invalid delay "${String(rawDelay)}", falling back to 0`,
			);
			delay = 0;
		} else {
			delay = Math.max(0, rawDelay);
		}

		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
		}
		this._cancelPendingRender();
		this._timeoutId = setTimeout(() => this._flush(), delay);
	}

	/**
	 * Immediate focus, bypasses queue. Unblocked targets clipped inside a
	 * scroll container are scrolled into view before checking `isFocusable()`.
	 * Focus is applied via `applyFocusInfo({ selectionStart: 0, selectionEnd })`
	 * so `sap.m.InputBase` descendants select all text.
	 *
	 * Returns `true` when focus was applied, or `false` when it no-opped
	 * because the instance is destroyed, the target cannot be resolved or is
	 * destroyed (in which case it returns early without canceling any
	 * already-pending focus), or the target is blocked in the DOM (the target
	 * or a UI5 control wrapping it is `busy`/`blocked`, `inert` subtree, or
	 * modal block layer) or not focusable per `Element.isFocusable()`. On a
	 * blocked or non-focusable target, `force()` logs a warning and cancels
	 * any pending `set()` timer and render delegate before returning `false`.
	 *
	 * @param element - A UI5 Element or its ID
	 * @returns `true` if focus was applied, `false` if `force()` no-opped
	 *
	 * @example
	 * if (!this.focusHandler.force("primary")) {
	 * 	this.focusHandler.set("fallback");
	 * }
	 */
	public force(element: string | Element): boolean {
		if (this._destroyed) return false;
		const control = this._resolveElement(element);
		if (!control) {
			logger.warning(`FocusHandler.force: could not resolve element "${String(element)}"`);
			return false;
		}
		if (control.isDestroyed?.()) {
			logger.warning(`FocusHandler.force: element "${control.getId()}" is destroyed`);
			return false;
		}
		this.cancel();
		const state = getBlockState(control);
		if (state === "blocked" || !isFocusableNow(control, state)) {
			logger.warning(
				`FocusHandler.force: element "${control.getId()}" is not focusable (no DOM ref, blocked, or off-screen)`,
			);
			return false;
		}
		this._applyFocus(control);
		return true;
	}

	/**
	 * Cancels any pending `set()` timer, render-deferred focus delegate,
	 * queued stack, and pending trace log without blurring
	 * `document.activeElement`. Use this instead of `clear()` when you want
	 * to drop scheduled focus while leaving the user's current focus intact.
	 * No-op after `destroy()`.
	 *
	 * @since 0.1.0
	 */
	public cancel(): void {
		if (this._destroyed) return;
		if (this._timeoutId !== null) {
			clearTimeout(this._timeoutId);
			this._timeoutId = null;
		}
		this._cancelPendingRender();
		this._stack = [];
		this._traceCall = false;
	}

	/**
	 * Blurs the currently focused element if it is contained within this
	 * handler's view (piercing open shadow roots via `composedContains` and
	 * blurring the deepest shadow `activeElement`) AND cancels any pending
	 * `set()` flush or render-deferred focus via {@link cancel}. Focus held
	 * outside the view DOM—including the FLP shell bar, a newly navigated
	 * target view, and dialogs/popovers rendered in `#sap-ui-static`—is left
	 * untouched. No-op after `destroy()`.
	 */
	public clear(): void {
		if (this._destroyed) return;
		this.cancel();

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
	 * Debug: returns array of queued element IDs waiting in the pre-flush stack
	 * (does not include a target that has already flushed into a pending render
	 * delegate). If `logOnFlush` is `true`, logs the stack on next flush.
	 *
	 * @param logOnFlush - When true, logs the focus stack on the next flush
	 * @returns Array of queued element IDs
	 */
	public trace(logOnFlush = true): string[] {
		if (this._destroyed) return [];
		this._traceCall = logOnFlush;
		return this._stack.map((el) => el.getId());
	}

	private _flush(): void {
		if (this._traceCall) {
			const ids = this._stack.map((el) => el.getId());
			logger.info(`Focus trace:\n${ids.map((id) => `\t${id}`).join("\n")}`);
			this._traceCall = false;
		}

		const element = this._stack.at(-1);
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
		const state = getBlockState(element);
		if (state === "blocked") {
			logger.warning(
				`FocusHandler.set: element "${element.getId()}" is blocked by a busy, inert, or modal layer; skipping focus`,
			);
			return;
		}
		if (isFocusableNow(element, state)) {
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
			onAfterRendering: (event) => {
				// The public fallback copies delegates to clones. Only the original owns this request.
				if (event?.srcControl && event.srcControl !== element) {
					event.srcControl.removeEventDelegate(delegate);
					return;
				}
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
		// UI5's public addEventDelegate always copies the callback to clones.
		// Use Element's non-cloning registration when available (1.127+).
		const target = element as Element & {
			addDelegate?: (
				d: RenderDelegate,
				before: boolean,
				context: object,
				clone: boolean,
			) => void;
		};
		if (target.addDelegate) target.addDelegate(delegate, false, delegate, false);
		else element.addEventDelegate(delegate);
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
			const candidate = element as Partial<Element> | null | undefined;
			if (
				typeof candidate?.isFocusable === "function" &&
				typeof candidate?.applyFocusInfo === "function"
			) {
				return element;
			}
			return undefined;
		}

		const viewControl = this._view.byId(element);
		if (viewControl) {
			return viewControl;
		}

		// Fallback to global lookup (Element.getElementById since 1.119)
		return Element.getElementById(element);
	}

	/**
	 * Returns `true` after {@link destroy} has been called.
	 *
	 * @since 0.1.0
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Cancels any pending focus flush and render delegate, marks this
	 * instance destroyed, and releases internal references. Subsequent
	 * `set()`, `force()`, `cancel()`, and `clear()` calls become no-ops
	 * (`force()` returns `false`), and `trace()` returns `[]`.
	 */
	public override destroy(): void {
		this.cancel();
		this._destroyed = true;
		super.destroy();
	}
}
