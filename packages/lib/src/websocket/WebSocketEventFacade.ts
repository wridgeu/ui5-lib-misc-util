import BaseObject from "sap/ui/base/Object";
import type EventProvider from "sap/ui/base/EventProvider";

// UI5's attachEvent/detachEvent/attachEventOnce accept `Function` in their type
// definitions. We use a narrower callback type here for better type safety.
type EventHandler = (...args: any[]) => void;

/**
 * Typed convenience layer for attaching/detaching events on an EventProvider.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketEventFacade extends BaseObject {
	private readonly _provider: EventProvider;

	/**
	 * Creates a facade wrapping the given EventProvider.
	 *
	 * @param provider - The EventProvider to delegate to
	 */
	constructor(provider: EventProvider) {
		super();
		this._provider = provider;
	}

	/**
	 * Attaches a persistent event handler.
	 *
	 * @param eventType - The event name
	 * @param handler - The callback function
	 * @param listener - Optional listener context
	 * @returns This instance for chaining
	 */
	public on(eventType: string, handler: EventHandler, listener?: object): this {
		this._provider.attachEvent(eventType, handler, listener);
		return this;
	}

	/**
	 * Attaches a one-time event handler.
	 *
	 * @param eventType - The event name
	 * @param handler - The callback function
	 * @param listener - Optional listener context
	 * @returns This instance for chaining
	 */
	public once(eventType: string, handler: EventHandler, listener?: object): this {
		this._provider.attachEventOnce(eventType, handler, listener);
		return this;
	}

	/**
	 * Detaches a previously attached event handler.
	 *
	 * @param eventType - The event name
	 * @param handler - The callback function to remove
	 * @param listener - Optional listener context
	 * @returns This instance for chaining
	 */
	public off(eventType: string, handler: EventHandler, listener?: object): this {
		this._provider.detachEvent(eventType, handler, listener);
		return this;
	}
}
