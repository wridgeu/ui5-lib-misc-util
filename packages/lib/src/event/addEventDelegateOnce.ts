import type Control from "sap/ui/core/Control";
import type Element from "sap/ui/core/Element";
import type jQuery from "sap/ui/thirdparty/jquery";

// Keep autocomplete and JavaScript validation on the same supported methods.
const ELEMENT_METHODS = [
	"onclick",
	"ondblclick",
	"oncontextmenu",
	"onfocusin",
	"onfocusout",
	"onkeydown",
	"onkeypress",
	"onkeyup",
	"onmousedown",
	"onmouseup",
	"onmouseover",
	"onmouseout",
	"oninput",
	"onchange",
	"onpaste",
	"oncut",
	"ondragstart",
	"ondragenter",
	"ondragover",
	"ondragleave",
	"ondragend",
	"ondrop",
	"ontouchstart",
	"ontouchend",
	"ontouchmove",
	"ontouchcancel",
	"ontap",
	"onsapenter",
	"onsapspace",
	"onsapescape",
	"onsaptabnext",
	"onsaptabprevious",
	"onsapup",
	"onsapdown",
	"onsapleft",
	"onsapright",
	"onsaphome",
	"onsapend",
	"onsapdelete",
	"onsapbackspace",
	"onThemeChanged",
] as const;
const RENDER_METHODS = ["onBeforeRendering", "onAfterRendering"] as const;
/** Browser events, UI5 keyboard shortcuts and theme changes on elements. @public */
export type ElementDelegateMethod = (typeof ELEMENT_METHODS)[number];
/** Controls also receive rendering hooks. @public */
export type ControlDelegateMethod = ElementDelegateMethod | (typeof RENDER_METHODS)[number];
/** A delegate callback bound to the original element. @public */
export type DelegateHandler<T extends Element> = (this: T, event: jQuery.Event) => void;

/** @internal */
const DELEGATE_PROXIES = [
	"sap.m.MenuItem",
	"sap.m.semantic.SemanticControl",
	"sap.f.semantic.SemanticControl",
];

/**
 * Keep the copied delegate's closure separate from the caller's element and callback.
 * @internal
 */
function createDelegate<T extends Element>(
	method: `on${string}`,
	requests: WeakMap<T, DelegateHandler<T>>,
) {
	const delegate = {
		// A parent update can reveal an unchanged v4 child. Keep the original
		// rendering hook blocking until it runs or is cancelled.
		canSkipRendering: false,
		[method](this: T, event: jQuery.Event) {
			// UI5 rebinds the element context on clones. A bubbling event's
			// srcControl can be a child, so use the receiver for ownership.
			const callback = requests.get(this);
			requests.delete(this);
			if (this.isDestroyed?.()) return;
			if (!callback) {
				// UI5 1.127 and 1.154 copy delegates without counting them as
				// render blockers. Removing a copy must not decrement that count.
				// The same delegate object is shared with the original.
				delegate.canSkipRendering = true;
				try {
					this.removeEventDelegate(delegate);
				} finally {
					delegate.canSkipRendering = false;
				}
				return;
			}
			this.removeEventDelegate(delegate);
			callback.call(this, event);
		},
	};
	return delegate;
}

/**
 * Call a handler once on the original element. For example, use `onAfterRendering`
 * for a control's next render or `onsapenter` for the next Enter keypress.
 * Each registration detaches before the callback runs. Events on clones leave
 * the original registration pending. For UI5 control events such as `press`
 * or `change`, use `attachEventOnce`.
 *
 * @param element Original UI5 element. Rendering hooks require a Control.
 * @param method Delegate method name, including the `on` prefix.
 * @param callback Receives the UI5 event with the original element as this.
 * @returns A cancel function that is safe to call more than once.
 * @throws TypeError for unsupported methods, delegate proxies, destroyed targets or invalid callbacks.
 * @since 0.2.0
 * @public
 */
export default function addEventDelegateOnce<T extends Control>(
	element: T,
	method: ControlDelegateMethod,
	callback: DelegateHandler<T>,
): () => void;
export default function addEventDelegateOnce<T extends Element>(
	element: T,
	method: ElementDelegateMethod,
	callback: DelegateHandler<T>,
): () => void;
export default function addEventDelegateOnce<T extends Element>(
	element: T,
	method: ControlDelegateMethod,
	callback: DelegateHandler<T>,
): () => void {
	if (
		!element ||
		typeof element !== "object" ||
		typeof element.addEventDelegate !== "function" ||
		typeof element.removeEventDelegate !== "function" ||
		element.isDestroyed?.() ||
		typeof callback !== "function"
	) {
		throw new TypeError("Expected a live UI5 element and a callback.");
	}
	const control = element.isA?.("sap.ui.core.Control") !== false;
	if (!control && element.isA(DELEGATE_PROXIES)) {
		throw new TypeError("Delegate proxies cannot guarantee delivery on the original element.");
	}
	if (
		!ELEMENT_METHODS.some((name) => name === method) &&
		!(control && RENDER_METHODS.some((name) => name === method))
	) {
		throw new TypeError("Unsupported delegate method for this element: " + method);
	}
	const requests = new WeakMap<T, DelegateHandler<T>>();
	requests.set(element, callback);
	const delegate = createDelegate(method, requests);
	const target = new WeakRef(element);
	element.addEventDelegate(delegate, element);
	return () => {
		const original = target.deref();
		if (original && requests.delete(original)) original.removeEventDelegate(delegate);
	};
}
