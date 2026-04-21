import type Message from "sap/ui/core/message/Message";
import MessageType from "sap/ui/core/message/MessageType";

/**
 * HTTP error categories derived from status codes.
 */
export enum ErrorCategory {
	/** Network-level failure (status 0 or undefined) */
	NETWORK = "NETWORK",
	/** Validation error (HTTP 422) */
	VALIDATION = "VALIDATION",
	/** Authentication required (HTTP 401) */
	AUTHENTICATION = "AUTHENTICATION",
	/** Insufficient permissions (HTTP 403) */
	AUTHORIZATION = "AUTHORIZATION",
	/** Resource not found (HTTP 404) */
	NOT_FOUND = "NOT_FOUND",
	/** Client error in the 4xx range (excluding specific codes above) */
	BUSINESS_LOGIC = "BUSINESS_LOGIC",
	/** Server error in the 5xx range */
	TECHNICAL = "TECHNICAL",
	/** Unrecognized status code */
	UNKNOWN = "UNKNOWN",
}

/**
 * Controls how a message is displayed to the user.
 */
export enum MessageDisplayMode {
	/** Display in a MessagePopover (adds to MessageModel) */
	POPOVER = "POPOVER",
	/** Display as a MessageBox dialog */
	BOX = "BOX",
	/** Display as a transient MessageToast */
	TOAST = "TOAST",
}

/** Options for the unified MessageHandler.show() method. */
export interface IShowOptions {
	/** The message severity */
	type: MessageType;
	/** Plain message text (already translated by the caller if needed) */
	text: string;
	/** Dialog title (plain text, already translated by the caller) */
	title?: string;
	/** How to display the message (default: BOX) */
	displayMode?: MessageDisplayMode;
	/** Whether to persist the message in the MessageModel */
	persist?: boolean;
	/** Detailed description (plain text, already translated by the caller) */
	description?: string;
}

/** Options for the convenience show* methods (showError, showWarning, etc.). */
export type IShowMethodOptions = Partial<Omit<IShowOptions, "type" | "text">> & {
	/** Optional error object to log before displaying */
	error?: unknown;
};

/** Options for adding a message to the MessageModel without displaying it. */
export interface IAddMessageOptions {
	/** The message severity */
	type: MessageType;
	/** Plain message text (already translated by the caller if needed) */
	text: string;
	/** Detailed description (plain text, already translated by the caller) */
	description?: string;
	/** Binding target path for the message */
	target?: string;
	/** Whether the message persists across model updates */
	persistent?: boolean;
}

/** Error object with HTTP status information. */
export interface IHttpError extends Error {
	/** HTTP status code (alternative property name) */
	status?: number;
	/** HTTP status code */
	statusCode?: number;
	/** HTTP status text */
	statusText?: string;
}

/** Options for handleHttpError, extending show method options with logging control. */
export interface IHttpErrorOptions extends IShowMethodOptions {
	/** Whether to log the error to the console (default: true) */
	logToConsole?: boolean;
	/**
	 * Overrides the severity chosen by the categorizer. Use when a single
	 * call needs to display the result at a different severity (for
	 * example a 422 surfaced as `Warning` even though the categorizer
	 * returns `Error`).
	 */
	type?: MessageType;
}

/**
 * Result of categorizing an HTTP error. Drives both the log category and
 * the display routing for `MessageHandler.handleHttpError`.
 */
export interface IHttpErrorCategory {
	/** Diagnostic category, surfaced in the log prefix. */
	category: ErrorCategory;
	/** Severity used to pick the MessageBox / Toast variant. */
	type: MessageType;
	/** Display surface (defaults to `BOX` when omitted). */
	displayMode?: MessageDisplayMode;
	/** Optional title for `BOX` / `POPOVER` display. */
	displayTitle?: string;
}

/**
 * Function signature for customizing how HTTP errors are categorized and
 * displayed. Receives the error and the HTTP status (already extracted
 * from `status` or `statusCode`), returns the routing decision.
 */
export type HttpErrorCategorizer = (
	error: IHttpError,
	status: number | undefined,
) => IHttpErrorCategory;

/**
 * Options for `MessageHandler.attachToModel()` subscriptions.
 *
 * `filter` and `transform` let a consumer shape the message stream without
 * subclassing the low-level `ODataMessageParser`. `dedupe` and
 * `normalizePunctuation` guard against repeat notifications from chatty
 * backends.
 */
export interface IAttachOptions {
	/**
	 * Return `false` to suppress display of a message. The message still
	 * lives in the global MessageModel and stays bindable via `messages>/`,
	 * so a `sap.m.MessagePopover` can still surface it. The filter only
	 * gates display via this handler.
	 *
	 * Default: always `true`.
	 */
	filter?: (message: Message) => boolean;

	/**
	 * Return a transformed `Message` to display, or `null` to drop it
	 * entirely (which also removes it from the global MessageModel). Runs
	 * after `filter`. Use cases: reclassify severity, rewrite text for the
	 * end user, strip target information, merge related messages.
	 *
	 * Default: pass-through.
	 */
	transform?: (message: Message) => Message | null;

	/**
	 * How to display a single surviving message. Batches (2 or more
	 * messages from one `messageChange` event) always use
	 * `showMessageView` regardless of this setting.
	 *
	 * Default: `MessageDisplayMode.BOX`.
	 */
	displayMode?: MessageDisplayMode;

	/**
	 * Skip messages whose `{type, text, target}` tuple has already been
	 * displayed through this attachment. Prevents re-showing the same
	 * validation error when a backend replays it on the next request.
	 *
	 * Default: `true`.
	 */
	dedupe?: boolean;

	/**
	 * Sub-flag for `dedupe`. When `true`, normalizes trailing punctuation
	 * so `"Field required"` and `"Field required."` compare equal. Works
	 * around the SAP Gateway V2 quirk that sometimes returns the same
	 * validation text with and without a trailing period.
	 *
	 * Default: `false`. Enable only when the backend is known to exhibit
	 * this behavior.
	 */
	normalizePunctuation?: boolean;

	/**
	 * Custom dispatch for messages that pass `filter` / `transform` /
	 * `dedupe`. When set, it replaces the default display logic entirely:
	 * the consumer is responsible for rendering (e.g. through their own
	 * `DialogManager`-owned dialog, a bound `sap.m.MessagePopover`, a
	 * queueing scheme).
	 *
	 * `displayMode` is ignored when `dispatcher` is set, and the default
	 * single-message / batch-`showMessageView` dispatch is skipped.
	 *
	 * Called with one or more messages; never with an empty array.
	 *
	 * May return a Promise; rejections are logged via `Log.error` and
	 * otherwise ignored. The library does not await.
	 */
	dispatcher?: (messages: Message[]) => void | Promise<void>;
}

/** Options for `MessageHandler.showMessageView()`. */
export interface IMessageViewOptions {
	/**
	 * Optional dialog title (plain text, already translated by the caller).
	 * When omitted, the title falls back to a severity-based label from
	 * the `sap.m` resource bundle (`MSGBOX_TITLE_ERROR` / `_WARNING` /
	 * `_SUCCESS` / `_INFO`, or `MESSAGE_VIEW_ARIA_LABEL` for mixed / none),
	 * already localized in every UI5-supported locale.
	 */
	title?: string;

	/**
	 * Optional close-button label (plain text, already translated by the
	 * caller). When omitted, the label falls back to the `sap.m` resource
	 * bundle's `MSGBOX_CLOSE`, already localized.
	 */
	closeLabel?: string;

	/**
	 * Group name for the MessageView items. All messages in the batch
	 * share the same group so they render together. Default is the
	 * resolved dialog title.
	 */
	groupName?: string;

	/**
	 * Called after the dialog is closed. Receives `true` if the user
	 * explicitly pressed the close button, `false` if the dialog was
	 * dismissed by other means.
	 *
	 * May return a Promise; rejections are logged via `Log.error` and
	 * otherwise ignored. The library does not await.
	 */
	onClose?: (closedByUser: boolean) => void | Promise<void>;
}

/** Options for the confirmation dialog. */
export interface IConfirmOptions {
	/** Plain confirmation message text (already translated by the caller) */
	text: string;
	/** Dialog title (plain text, already translated by the caller) */
	title?: string;
	/** Action button labels (plain text, already translated by the caller) */
	actions: string[];
	/** Index of the emphasized action button */
	emphasizedAction?: number;
	/**
	 * Callback receiving the index of the selected action (-1 if dismissed).
	 *
	 * May return a Promise; rejections are logged via `Log.error` and
	 * otherwise ignored. The library does not await.
	 */
	onClose: (selectedIndex: number) => void | Promise<void>;
}

export { MessageType };
