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
type DelegateMethod<T extends Element> =
	| (typeof ELEMENT_METHODS)[number]
	| ([T] extends [Control] ? (typeof RENDER_METHODS)[number] : never);
type Handler<T extends Element> = (this: T, event: jQuery.Event) => void;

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
	requests: WeakMap<T, Handler<T>>,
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
 * Run once when the original element next handles the named delegate method
 * (e.g. onAfterRendering, onkeydown or onsapenter). UI5 copies public delegates to
 * clones, which detach themselves without consuming the original request.
 * Each registration is independent, even on the same element. The delegate detaches
 * before calling user code, including during synchronous nested dispatch.
 * Use attachEventOnce for control events such as press or change.
 *
 * @param element Original UI5 element. Rendering hooks require a Control.
 * @param method Supported delegate method, including the on prefix.
 * @param callback Receives the UI5 event with the original element as this.
 * @returns An idempotent cancel function. Call it when the owning controller exits.
 * @throws TypeError for an unsupported method, target or callback.
 * @since 0.2.0
 * @public
 */
export default function addEventDelegateOnce<T extends Element>(
	element: T,
	method: DelegateMethod<T>,
	callback: Handler<T>,
): () => void {
	if (typeof callback !== "function" || element.isDestroyed?.()) {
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
	const requests = new WeakMap<T, Handler<T>>();
	requests.set(element, callback);
	const delegate = createDelegate(method, requests);
	const target = new WeakRef(element);
	element.addEventDelegate(delegate, element);
	return () => {
		const original = target.deref();
		if (original && requests.delete(original)) original.removeEventDelegate(delegate);
	};
}
