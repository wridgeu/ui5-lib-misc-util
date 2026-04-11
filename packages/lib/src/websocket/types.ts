/** Configuration for the exponential backoff retry strategy. */
export interface RetryStrategySettings {
	/** Starting delay in ms before the first retry (default: 1000) */
	initialDelay?: number;
	/** Upper bound for the delay in ms (default: 16000) */
	maxDelay?: number;
	/** Maximum number of retry attempts before giving up (default: 10) */
	maxAttempts?: number;
	/** Maximum random jitter in ms added to each delay (default: 3000) */
	maxJitter?: number;
}

/** A WebSocket message after parsing, with an action identifier and payload. */
export interface ParsedMessage {
	/** The action identifier extracted from the message */
	action: string;
	/** The message payload */
	data: unknown;
}

/** Function that parses a raw WebSocket frame into a ParsedMessage, or null if unparseable. */
export type MessageParser = (rawData: string) => ParsedMessage | null;

/** Callback invoked when a registered action is received. */
export type ActionHandler = (data: unknown) => void;

// ---------------------------------------------------------------------------
// WebSocketService event parameter types
// ---------------------------------------------------------------------------

/** Parameters of the `close` event fired by WebSocketService. */
export interface WebSocketCloseEventParameters {
	/** Close code reported by the underlying socket, or undefined on manual close. */
	code: number | undefined;
}

/** Parameters of the `message` event fired by WebSocketService. */
export interface WebSocketMessageEventParameters {
	/** Raw message body as delivered by the underlying socket. */
	data: string;
	/** Result of running the message parser, or null when no action was found. */
	parsed: ParsedMessage | null;
}

/** Parameters of the `retryScheduled` event forwarded from RetryStrategy. */
export interface WebSocketRetryScheduledEventParameters {
	/** 1-based attempt counter for the retry that was just scheduled. */
	attempt: number;
	/** Delay in ms (including jitter) before the scheduled retry will run. */
	delay: number;
}

/** Parameters of the `retryMaxAttemptsReached` event forwarded from RetryStrategy. */
export interface WebSocketRetryMaxAttemptsReachedEventParameters {
	/** Total number of attempts made before giving up. */
	attempts: number;
}

/**
 * Event map for WebSocketService. The keys are the event names, the values are
 * the parameter shapes. This is the single source of truth for the typed
 * eventing surface exposed through WebSocketEventFacade and used internally by
 * WebSocketService's private `_fire` helper — new events go here first.
 */
export interface WebSocketServiceEventMap {
	open: object;
	error: object;
	close: WebSocketCloseEventParameters;
	message: WebSocketMessageEventParameters;
	retryScheduled: WebSocketRetryScheduledEventParameters;
	retryMaxAttemptsReached: WebSocketRetryMaxAttemptsReachedEventParameters;
	retryReset: object;
}
