import BaseObject from "sap/ui/base/Object";
import type Event from "sap/ui/base/Event";
import type EventProvider from "sap/ui/base/EventProvider";
import type { WebSocketServiceEventMap } from "./types";

/** Callback for an event named `K` on the WebSocketService event map. */
type WebSocketEventHandler<K extends keyof WebSocketServiceEventMap> = (
	event: Event<WebSocketServiceEventMap[K]>,
) => void;

/**
 * Typed convenience layer for attaching/detaching events on a WebSocketService.
 *
 * Event names and their parameter shapes are pinned by {@link WebSocketServiceEventMap},
 * so consumers get autocomplete on event names and a typed `event.getParameter(...)`.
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
	public on<K extends keyof WebSocketServiceEventMap>(
		eventType: K,
		handler: WebSocketEventHandler<K>,
		listener?: object,
	): this {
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
	public once<K extends keyof WebSocketServiceEventMap>(
		eventType: K,
		handler: WebSocketEventHandler<K>,
		listener?: object,
	): this {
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
	public off<K extends keyof WebSocketServiceEventMap>(
		eventType: K,
		handler: WebSocketEventHandler<K>,
		listener?: object,
	): this {
		this._provider.detachEvent(eventType, handler, listener);
		return this;
	}
}
