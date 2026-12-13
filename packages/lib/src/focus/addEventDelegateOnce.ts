/**
 * @file Cancellable one-shot UI5 event delegates.
 * @internal
 */
import type Element from "sap/ui/core/Element";
import type jQuery from "sap/ui/thirdparty/jquery";

type Handler<T extends Element> = (this: T, event: jQuery.Event) => void;

// Keep the copied delegate's closure separate from the caller's element and callback.
function createDelegate<T extends Element>(
	method: `on${string}`,
	requests: WeakMap<T, Handler<T>>,
) {
	const delegate = {
		[method](this: T, event: jQuery.Event) {
			// UI5 rebinds the element context on clones. A bubbling event's
			// srcControl can be a child, so use the receiver for ownership.
			const callback = requests.get(this);
			requests.delete(this);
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
 * synchronous nested dispatch cannot run the callback twice.
 * @internal
 */
export default function addEventDelegateOnce<T extends Element>(
	element: T,
	method: `on${string}`,
	callback: Handler<T>,
): () => void {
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
