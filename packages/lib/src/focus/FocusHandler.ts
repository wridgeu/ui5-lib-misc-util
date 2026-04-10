import Log from "sap/base/Log";
import BaseObject from "sap/ui/base/Object";
import Element from "sap/ui/core/Element";
import type View from "sap/ui/core/mvc/View";

const logger = Log.getLogger("ui5.misc.util.focus.FocusHandler");

/**
 * Focus management for timing gaps where UI5's built-in FocusHandler cannot
 * yet target the control: async fragment loading (the target does not exist
 * when `focus()` is called), cached view re-navigation (the previously
 * focused control is no longer in the DOM), and dialog content rendered
 * after attachment. The helper queues focus until the end of the current
 * tick, or for a configurable delay, and the last call in a tick wins.
 *
 * @namespace ui5.misc.util.focus
 * @since 0.1.0
 */
export default class FocusHandler extends BaseObject {
	private readonly view: View;
	private stack: Element[] = [];
	private called = false;
	private traceCall = false;
	private timeoutId: ReturnType<typeof setTimeout> | null = null;

	/**
	 * Creates a new FocusHandler scoped to the given view.
	 *
	 * @param view - The view used for scoped control lookups
	 */
	constructor(view: View) {
		super();
		this.view = view;
	}

	/**
	 * Queue focus for end of current event loop tick.
	 * Multiple calls in the same tick: last one wins.
	 *
	 * @param element - A UI5 Element or its ID (view-scoped lookup first, then global)
	 * @param addDelay - When true, delays focus by 1 second (useful after async rendering)
	 *
	 * @example
	 * // Focus an input after a fragment loads
	 * this.focusHandler.set("myInput");
	 *
	 * @example
	 * // Focus with delay after navigation
	 * this.focusHandler.set("searchField", true);
	 */
	public set(element: string | Element, addDelay = false): void {
		const control = this.resolveElement(element);
		if (!control) {
			logger.warning(`FocusHandler.set: could not resolve element "${element}"`);
			return;
		}
		this.stack.push(control);

		const delay = addDelay ? 1000 : 0;

		if (this.called) {
			// Later calls in the same tick always supersede the pending timer so
			// the most recent caller's delay preference wins. Without this, a
			// later `set(..., false)` would still have to wait out an earlier
			// `set(..., true)`'s 1 s delay (reverse transition), and a later
			// `set(..., true)` after a `set(..., false)` would flush immediately
			// without the requested delay (forward transition).
			if (this.timeoutId !== null) {
				clearTimeout(this.timeoutId);
			}
			this.timeoutId = setTimeout(() => this.flush(), delay);
		} else {
			this.called = true;
			this.timeoutId = setTimeout(() => this.flush(), delay);
		}
	}

	/**
	 * Immediate focus, bypasses queue.
	 *
	 * @param element - A UI5 Element or its ID
	 *
	 * @example
	 * // Force focus on a specific control right now
	 * this.focusHandler.force("confirmButton");
	 */
	public force(element: string | Element): void {
		const control = this.resolveElement(element);
		if (!control) {
			logger.warning(`FocusHandler.force: could not resolve element "${element}"`);
			return;
		}
		this.applyFocus(control);
	}

	/** Blur the currently focused element. */
	public clear(): void {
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
		this.traceCall = logOnFlush;
		return this.stack.map((el) => el.getId());
	}

	private flush(): void {
		if (this.traceCall) {
			const ids = this.stack.map((el) => el.getId());
			logger.info(`Focus trace:\n${ids.map((id) => `\t${id}`).join("\n")}`);
			this.traceCall = false;
		}

		const element = this.stack[this.stack.length - 1];
		if (element) {
			this.applyFocus(element);
		}

		this.stack = [];
		this.called = false;
		this.timeoutId = null;
	}

	private applyFocus(element: Element): void {
		this.clear();

		// If control supports text selection, select all text
		const control = element as any;
		if (typeof control.getValue === "function" && typeof control.selectText === "function") {
			const value = control.getValue() as string;
			if (value) {
				control.selectText(0, value.length);
			}
		}

		// Use the UI5 focus API (delegates to getFocusDomRef, handles browser quirks)
		element.focus();
	}

	private resolveElement(element: string | Element): Element | undefined {
		if (typeof element !== "string") {
			return element;
		}

		// Try view-scoped lookup first
		const viewControl = this.view.byId(element);
		if (viewControl) {
			return viewControl;
		}

		// Fallback to global lookup (Element.getElementById since 1.119)
		return Element.getElementById(element);
	}

	public destroy(): void {
		if (this.timeoutId !== null) {
			clearTimeout(this.timeoutId);
			this.timeoutId = null;
		}
		this.stack = [];
		this.called = false;
		super.destroy();
	}
}
