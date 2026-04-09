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
