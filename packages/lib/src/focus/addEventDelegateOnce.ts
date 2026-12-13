/**
 * @file Cancellable one-shot UI5 event delegates.
 * @internal
 */
import type Element from "sap/ui/core/Element";
import type jQuery from "sap/ui/thirdparty/jquery";

/** @internal */
type Handler<T extends Element> = (this: T, event: jQuery.Event) => void;

/**
 * Keep the copied delegate's closure separate from the caller's element and callback.
 * @internal
 */
function createDelegate<T extends Element>(
	method: `on${string}`,
	requests: WeakMap<T, Handler<T>>,
) {
	const delegate = {
		// Observe the next actual render without forcing a v4 child to render.
		// UI5 copies delegates to clones without counting them as render blockers.
		canSkipRendering: true,
		[method](this: T, event: jQuery.Event) {
			// UI5 rebinds the element context on clones. A bubbling event's
			// srcControl can be a child, so use the receiver for ownership.
			const callback = requests.get(this);
			requests.delete(this);
			if (this.isDestroyed?.()) return;
			this.removeEventDelegate(delegate);
			callback?.call(this, event);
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
 * semantic proxies, which bind the original receiver even on clones.
 * @internal
 */
export default function addEventDelegateOnce<T extends Element>(
	element: T,
	method: `on${string}`,
	callback: Handler<T>,
): (() => void) | null {
	if (element.isA?.("sap.m.semantic.SemanticControl")) return null;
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
