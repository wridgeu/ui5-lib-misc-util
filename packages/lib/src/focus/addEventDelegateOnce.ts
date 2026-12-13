/**
 * @file Cancellable one-shot UI5 event delegates.
 * @internal
 */
import type Element from "sap/ui/core/Element";
import type jQuery from "sap/ui/thirdparty/jquery";

/** @internal */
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
 * Each registration is independent, even on the same element. Returns an
 * idempotent cancellation function. Detach before invoking user code so a
 * synchronous nested dispatch cannot run the callback twice. Returns null for
 * rendering hooks on non-controls and proxies that lose the receiving element.
 * @internal
 */
export default function addEventDelegateOnce<T extends Element>(
	element: T,
	method: `on${string}`,
	callback: Handler<T>,
): (() => void) | null {
	if (element.isA?.("sap.ui.core.Control") === false) {
		// Only controls receive rendering hooks. Other elements can still
		// receive browser events unless a proxy rewrites the delegate context.
		if (method === "onBeforeRendering" || method === "onAfterRendering") return null;
		// Newer MenuItem implementations are controls and bypass this check.
		if (element.isA(DELEGATE_PROXIES)) return null;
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
