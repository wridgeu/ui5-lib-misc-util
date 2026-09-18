import Log from "sap/base/Log";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import MessageBox from "sap/m/MessageBox";
import MessageItem from "sap/m/MessageItem";
import MessageToast from "sap/m/MessageToast";
import MessageView from "sap/m/MessageView";
import Lib from "sap/ui/core/Lib";
import { ValueState } from "sap/ui/core/library";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import MessageProcessor, {
	type MessageProcessor$MessageChangeEvent,
} from "sap/ui/core/message/MessageProcessor";
import MessageType from "sap/ui/core/message/MessageType";
import type PropertyBinding from "sap/ui/model/PropertyBinding";
import type MessageModel from "sap/ui/model/message/MessageModel";
const LOG_COMPONENT = "ui5.misc.util.messaging.MessageHandler";

/** HTTP error categories derived from status codes. */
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

/** Controls how a message is displayed to the user. */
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
export type IShowMethodOptions = Partial<Omit<IShowOptions, "type" | "text">>;

/** Options for `showError`, adding an optional error object for logging. */
export interface IShowErrorOptions extends IShowMethodOptions {
	/** Optional error object to log before displaying */
	error?: unknown;
}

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
	/**
	 * HTTP status code. Accepts `number` (typical fetch / XHR surfaces) or
	 * `string` (V2 ODataModel batched-response errors, where datajs parses
	 * the status off the multipart boundary as text). `handleHttpError`
	 * coerces to a number before invoking the categorizer.
	 */
	status?: number | string;
	/** HTTP status code (alternative property name). Same shape as {@link status}. */
	statusCode?: number | string;
	/** HTTP status text */
	statusText?: string;
}

/** Options for handleHttpError, extending show method options with logging control. */
export interface IHttpErrorOptions extends IShowMethodOptions {
	/** Optional error object to log before displaying */
	error?: unknown;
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
 * displayed. Receives the error and the HTTP status (already extracted from
 * `status` or `statusCode` and normalized to a number; `NaN` if the source
 * was a non-numeric string), returns the routing decision.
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
	 * With `displayMode: POPOVER`, a single transformed message is not
	 * written back to the MessageModel; the popover keeps showing the
	 * original. Use BOX/TOAST or a `dispatcher` when the rewrite must be
	 * visible.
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
	 * displayed through this attachment while an identical message is still
	 * in the global MessageModel. Prevents re-showing the same validation
	 * error when a backend replays it on the next request. Once every copy
	 * has left the model (including via `Messaging.removeMessages` /
	 * `removeAllMessages`), the next identical message displays again. Such a
	 * removal is picked up in a microtask; until then, an event that still
	 * lists the removed message in `oldMessages` (as V2 does) stays suppressed.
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
	 * Group name for the MessageView items. When set, the MessageView
	 * groups the batch under a header with this name. When omitted, the
	 * items render ungrouped.
	 */
	groupName?: string;

	/**
	 * Called after the dialog is closed. Receives `true` if the user
	 * explicitly pressed the close button, `false` if the dialog was
	 * dismissed by other means.
	 *
	 * `replaced` is `true` when the callback fires because the library
	 * tore the dialog down on the consumer's behalf: a subsequent
	 * `showMessageView` call replaced this dialog (see the
	 * replace-the-latest semantics on {@link MessageHandler.showMessageView}),
	 * or {@link MessageHandler.destroy} was called while the dialog was
	 * still on screen. In both cases `closedByUser` is `false`.
	 * `replaced` is `undefined` on the normal user-dismissal path.
	 *
	 * May return a Promise; rejections are logged via `Log.error` and
	 * otherwise ignored. The library does not await.
	 */
	onClose?: (closedByUser: boolean, replaced?: boolean) => void | Promise<void>;
}

/** Options for the confirmation dialog. */
export interface IConfirmOptions {
	/** Plain confirmation message text (already translated by the caller) */
	text: string;
	/**
	 * Dialog title (plain text, already translated by the caller). Defaults
	 * to the localized `sap.m` confirmation title (`MSGBOX_TITLE_CONFIRM`).
	 */
	title?: string;
	/** Action button labels (plain text, already translated by the caller) */
	actions: string[];
	/** Index of the emphasized action button */
	emphasizedAction?: number;
	/**
	 * Callback receiving the index of the selected action. Receives `-1`
	 * when the dialog is dismissed without a deliberate action: user
	 * pressed Esc / clicked the X / clicked outside, OR
	 * {@link MessageHandler.destroy} was called while the confirm was
	 * still on screen. A post-destroy click on the leftover MessageBox is
	 * suppressed so the consumer callback never runs against a
	 * torn-down owner component.
	 *
	 * May return a Promise; rejections are logged via `Log.error` and
	 * otherwise ignored. The library does not await.
	 */
	onClose: (selectedIndex: number) => void | Promise<void>;
}

export { MessageType };

/**
 * Severity order for the hardest-severity helper used by `showMessageView`.
 * Higher index = stronger signal. `None` sits at the bottom so an empty
 * batch resolves to it.
 */
const SEVERITY_ORDER: MessageType[] = [
	MessageType.None,
	MessageType.Success,
	MessageType.Information,
	MessageType.Warning,
	MessageType.Error,
];

interface IModelSubscription {
	handler: (event: MessageProcessor$MessageChangeEvent) => void;
	options: IAttachOptions;
	/**
	 * Maps every original message that reached the dedupe check (duplicates
	 * included) to the dedupe key it produced. A key is held while any of
	 * its messages is still live, so `_onMessageChange` never re-invokes
	 * `transform` to decide, and the dedupe is correct regardless of
	 * `transform`'s purity.
	 */
	keyByOriginal: Map<Message, string>;
}

/**
 * Constructor options for `MessageHandler`.
 */
export interface IMessageHandlerOptions {
	/**
	 * Custom HTTP error categorizer. Receives every error passed through
	 * `handleHttpError` and returns the category, severity, and display
	 * routing. The default mapping covers HTTP 4xx / 5xx with sensible
	 * defaults; override to remap codes (for example 401 to
	 * `Warning` + `POPOVER`).
	 */
	categorize?: HttpErrorCategorizer;
}

/**
 * Component-scoped centralized message handling utility.
 *
 * Each component should create its own `MessageHandler` instance. The
 * handler is itself a `sap.ui.core.message.MessageProcessor`: it registers
 * with `sap/ui/core/Messaging` on construction and tags every message it
 * produces with `processor: this`, so its messages live under their own
 * scope in UI5's per-processor message store. UI5's processor-destroy hook
 * automatically removes that scope when the handler is destroyed; no
 * manual bookkeeping. This is the same pattern UI5's own producers
 * (`ControlMessageProcessor`, V2 / V4 `ODataModel`) follow.
 *
 * Aside from registering itself, the handler provides convenience methods
 * for showing toasts, message boxes, and confirmation dialogs, plus an
 * `attachToModel` pipeline for routing messages produced by external
 * `MessageProcessor`s (typically OData models) through a custom dispatcher.
 *
 * API contract: every `text` / `title` / `description` / `closeLabel` /
 * `actions` entry is a plain string. The handler never resolves i18n keys
 * on behalf of the caller. When translation is needed, consumers resolve
 * it themselves against their own `ResourceBundle`
 * (`getOwnerComponent().getModel("i18n").getResourceBundle().getText(...)`)
 * and pass the resulting string in. This matches UI5's own surfaces
 * (`MessageToast.show`, `MessageBox.*`, `new Message({ message })`), all
 * of which take plain strings.
 *
 * @namespace ui5.misc.util.messaging
 * @since 0.1.0
 */
export default class MessageHandler extends MessageProcessor {
	// `mMessages` is set by `MessageProcessor`'s runtime constructor but
	// not declared in `@openui5/types`; we declare it here so the override
	// of `setMessages` below can assign without a cast.
	protected mMessages: Record<string, Message[]> | null = null;
	private _destroyed = false;
	private _modelSubscriptions: Map<MessageProcessor, IModelSubscription> = new Map();
	/** Change binding on the global MessageModel, shared by every dedupe subscription. */
	private _liveBinding: PropertyBinding | null = null;
	/**
	 * Every message seen in the MessageModel since it last settled (one
	 * microtask after a change), so it still contains messages the current
	 * synchronous update removed.
	 */
	private _recentlyLive = new Set<Message>();
	private _settlePending = false;
	private _activeMessageViewDialog: Dialog | null = null;
	private _activeMessageViewOnClose:
		| ((closedByUser: boolean, replaced?: boolean) => void | Promise<void>)
		| null = null;
	// confirm() opens a MessageBox via `MessageBox.show`, which does not
	// return a handle to the underlying dialog. We track the consumer
	// onClose here so destroy() can settle a still-on-screen confirm with
	// the documented `-1` dismissal sentinel instead of leaving the
	// awaited Promise hanging.
	private _activeConfirmOnClose: ((selectedIndex: number) => void | Promise<void>) | null = null;
	// MessageBox stacks dialogs, so a second confirm() can land before the
	// first is dismissed. We settle the displaced callback with `-1`
	// immediately and record it here so the eventual UI5-driven onClose
	// from the still-open prior box does not double-fire the consumer.
	private _displacedConfirms = new WeakSet<(selectedIndex: number) => void | Promise<void>>();
	private _categorize: HttpErrorCategorizer;

	/**
	 * Creates a new MessageHandler with an optional HTTP-error categorizer.
	 *
	 * The handler registers itself as a `MessageProcessor` so messages it
	 * produces are scoped to this instance in UI5's per-processor message
	 * store. UI5's destroy hook then auto-removes them when the handler is
	 * destroyed (no manual bookkeeping required).
	 *
	 * @param options - Optional overrides for the message pipeline.
	 */
	constructor(options?: IMessageHandlerOptions) {
		super();
		Messaging.registerMessageProcessor(this);
		this._categorize = options?.categorize ?? this._defaultCategorize.bind(this);
	}

	/**
	 * `MessageProcessor` contract: `Messaging._pushMessages` calls this
	 * whenever it pushes the per-processor message map back to the
	 * processor (currently on add/remove/update flows that touch this
	 * scope, and on register if pre-existing messages are pending).
	 *
	 * The handler does not render messages on itself; consumers bind the
	 * global `MessageModel` (returned by {@link getMessageModel}) into
	 * their own surfaces. So we only store the latest map on the
	 * inherited `mMessages` field for shape-completeness; no further work.
	 */
	public override setMessages(mMessages: Record<string, Message[]>): void {
		// UI5's `_pushMessages` may pass `null` when the per-processor map
		// is empty, despite the public type. JS allows the assignment; we
		// keep the override's signature aligned with the base.
		this.mMessages = mMessages;
	}

	/**
	 * Detaches every model subscription, settles any still-on-screen
	 * showMessageView / confirm with the documented library-driven sentinel
	 * (`replaced=true` for showMessageView, `-1` for confirm) so awaited
	 * Promises resolve instead of hanging, destroys the backing dialogs, and
	 * tears down the MessageProcessor base. UI5's `MessageProcessor` destroy
	 * hook calls `Messaging.unregisterMessageProcessor(this)`, which
	 * auto-removes every message scoped to this processor from the global
	 * `MessageModel`. No explicit `clearMessages()` call needed.
	 *
	 * UI5 `Dialog.destroy()` does not fire `afterClose`, so without these
	 * destroy-time callback invocations the consumer Promise would never
	 * resolve. The `_destroyed` guard inside the existing afterClose / MessageBox
	 * onClose closures prevents a double-fire if the framework ever changes.
	 *
	 * Caveat on `confirm`: it opens through `MessageBox.confirm`, which returns
	 * no handle to the dialog it creates, so destroy can settle the callback but
	 * cannot close the box. A confirm that is still on screen stays visible (in a
	 * launchpad, over whatever renders next) until the user presses one of its
	 * buttons; MessageBox closes itself on that press and the consumer callback
	 * is suppressed, having already been settled with `-1`. `showMessageView`
	 * has no such gap: its dialog is tracked and destroyed here.
	 */
	public override destroy(): void {
		this._destroyed = true;
		for (const [model, subscription] of this._modelSubscriptions) {
			model.detachMessageChange(subscription.handler);
		}
		this._modelSubscriptions.clear();
		this._releaseMessageModelObserver();

		// Settle pending consumer callbacks BEFORE destroying the backing
		// dialogs. Order matters: setting `_destroyed = true` above ensures
		// any concurrent in-flight callbacks see the destroyed flag and
		// short-circuit through `_onCallbackRejection`.
		if (this._activeMessageViewOnClose) {
			const onClose = this._activeMessageViewOnClose;
			this._activeMessageViewOnClose = null;
			const result = onClose(false, true);
			if (result instanceof Promise) {
				result.catch((error: unknown) =>
					this._onCallbackRejection("ShowMessageView onClose", error),
				);
			}
		}
		if (this._activeConfirmOnClose) {
			const onClose = this._activeConfirmOnClose;
			this._activeConfirmOnClose = null;
			const result = onClose(-1);
			if (result instanceof Promise) {
				result.catch((error: unknown) =>
					this._onCallbackRejection("Confirm onClose", error),
				);
			}
		}

		if (this._activeMessageViewDialog) {
			this._activeMessageViewDialog.destroy();
			this._activeMessageViewDialog = null;
		}
		super.destroy();
	}

	/**
	 * Routes a fire-and-forget consumer callback rejection (`dispatcher`,
	 * `showMessageView`'s `onClose`, `confirm`'s `onClose`) to the UI5 logger
	 * so it does not escape as `unhandledrejection`. Short-circuits when the
	 * handler is destroyed, mirroring the `oDialog.isDestroyed()` guard
	 * pattern used by `sap.m.MessageBox`'s async `details` loader. This
	 * covers two cases: (a) the callback fired before destroy and its
	 * Promise rejects afterwards, and (b) the callback was invoked by
	 * `destroy()` itself to settle a pending consumer Promise (`replaced=true`
	 * for showMessageView, `-1` for confirm). In both cases the consumer
	 * cannot react meaningfully to the rejection, so it is suppressed.
	 * Prefers `error.stack` for richer debugging context, falling back to
	 * `error.message` for non-`Error` rejections.
	 */
	private _onCallbackRejection(callbackName: string, error: unknown): void {
		if (this._destroyed) return;
		const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
		Log.error(`${callbackName} callback rejected`, detail, LOG_COMPONENT);
	}

	// ---------------------------------------------------------------------------
	// Public API
	// ---------------------------------------------------------------------------

	/**
	 * Unified message display. Routes to Toast, MessageBox, or MessageModel based on
	 * the displayMode option. Persists to the MessageModel when persist=true.
	 *
	 * @param options - Display options including type, message text, and display mode
	 */
	public show(options: IShowOptions): void {
		const displayMode = options.displayMode ?? MessageDisplayMode.BOX;

		if (options.persist) {
			this.addMessage({
				type: options.type,
				text: options.text,
				description: options.description,
				persistent: true,
			});
		}

		switch (displayMode) {
			case MessageDisplayMode.TOAST:
				MessageToast.show(options.text);
				break;

			case MessageDisplayMode.POPOVER:
				if (!options.persist) {
					this.addMessage({
						type: options.type,
						text: options.text,
						description: options.description,
					});
				}
				break;

			case MessageDisplayMode.BOX:
			default:
				this._showMessageBox(options.type, options.text, options.title);
				break;
		}
	}

	private _showMessageBox(type: MessageType, message: string, title?: string): void {
		switch (type) {
			case MessageType.Error:
				MessageBox.error(message, { title });
				break;
			case MessageType.Warning:
				MessageBox.warning(message, { title });
				break;
			case MessageType.Success:
				MessageBox.success(message, { title });
				break;
			case MessageType.Information:
			default:
				MessageBox.information(message, { title });
				break;
		}
	}

	/**
	 * Shows an error message. Defaults to BOX display mode.
	 * When `options.error` is provided, logs it via `Log.error` before
	 * displaying. `Error` instances are forwarded to `Log.error` directly so
	 * the browser console renders the stack trace; strings pass through as-is;
	 * any other payload is JSON-serialized (with a `String(err)` fallback if
	 * serialization throws, e.g. on circular references).
	 *
	 * @param text - The plain message text (already translated if needed)
	 * @param options - Optional display mode, title, persistence, and error object
	 *
	 * @example
	 * this.messageHandler.showError("Save failed", {
	 *   title: "Error",
	 *   error: caughtError,
	 * });
	 *
	 * @example
	 * this.messageHandler.showError("Validation failed", {
	 *   displayMode: MessageDisplayMode.POPOVER,
	 *   persist: true,
	 * });
	 */
	public showError(text: string, options?: IShowErrorOptions): void {
		if (options?.error) {
			const err = options.error;
			let details: string | Error;
			if (err instanceof Error || typeof err === "string") {
				details = err;
			} else {
				try {
					details = JSON.stringify(err);
				} catch {
					details = String(err);
				}
			}
			Log.error(`MessageHandler.showError: ${text}`, details, LOG_COMPONENT);
		}
		this.show({
			type: MessageType.Error,
			text,
			displayMode: options?.displayMode ?? MessageDisplayMode.BOX,
			title: options?.title,
			persist: options?.persist,
			description: options?.description,
		});
	}

	/**
	 * Shows a warning message. Defaults to BOX display mode.
	 *
	 * @param text - The plain message text (already translated if needed)
	 * @param options - Optional display mode, title, and persistence
	 *
	 * @example
	 * this.messageHandler.showWarning("Unsaved changes detected");
	 */
	public showWarning(text: string, options?: IShowMethodOptions): void {
		this.show({
			type: MessageType.Warning,
			text,
			displayMode: options?.displayMode ?? MessageDisplayMode.BOX,
			title: options?.title,
			persist: options?.persist,
			description: options?.description,
		});
	}

	/**
	 * Shows a success message. Defaults to TOAST display mode.
	 *
	 * @param text - The plain message text (already translated if needed)
	 * @param options - Optional display mode, title, and persistence
	 *
	 * @example
	 * this.messageHandler.showSuccess("Saved successfully");
	 */
	public showSuccess(text: string, options?: IShowMethodOptions): void {
		this.show({
			type: MessageType.Success,
			text,
			displayMode: options?.displayMode ?? MessageDisplayMode.TOAST,
			title: options?.title,
			persist: options?.persist,
			description: options?.description,
		});
	}

	/**
	 * Shows an informational message. Defaults to TOAST display mode.
	 *
	 * @param text - The plain message text (already translated if needed)
	 * @param options - Optional display mode, title, and persistence
	 *
	 * @example
	 * this.messageHandler.showInfo("Hint text", {
	 *   displayMode: MessageDisplayMode.BOX,
	 * });
	 */
	public showInfo(text: string, options?: IShowMethodOptions): void {
		this.show({
			type: MessageType.Information,
			text,
			displayMode: options?.displayMode ?? MessageDisplayMode.TOAST,
			title: options?.title,
			persist: options?.persist,
			description: options?.description,
		});
	}

	/**
	 * Adds a message to the global UI5 `MessageModel` and tags it with this
	 * handler as its `MessageProcessor`. The resulting `Message` is scoped
	 * to this handler in `Messaging`'s per-processor store and is removed
	 * by {@link clearMessages} or automatically when the handler is
	 * destroyed. For surgical removal of a specific `Message` instance,
	 * call `Messaging.removeMessages(...)` directly.
	 *
	 * @param options - Message type, text, optional description, target, and
	 *                  `persistent` flag. The flag is forwarded onto the
	 *                  `Message` for downstream consumers that filter on it;
	 *                  the handler itself does not run model requests, so the
	 *                  OData state-message auto-clear path does not apply.
	 * @returns The created Message instance
	 */
	public addMessage(options: IAddMessageOptions): Message {
		const message = new Message({
			message: options.text,
			description: options.description,
			type: options.type,
			target: options.target,
			persistent: options.persistent ?? false,
			processor: this,
		});

		Messaging.addMessages(message);
		return message;
	}

	/**
	 * Removes only messages this `MessageHandler` instance produced from the
	 * global UI5 `MessageModel`. Filtering is done via the standard UI5
	 * mechanism: every message the handler creates carries `processor: this`,
	 * so the model is queried for entries whose `getMessageProcessor()`
	 * matches this instance.
	 *
	 * In UI5 lifecycle terms these are app-controlled transition messages:
	 * they are not bound to an entity reload, so the state-message
	 * auto-clear path that the OData V2/V4 parsers apply does not run on
	 * them. `clearMessages()` is the explicit reset point, analogous to
	 * the busy-session boundaries Fiori Elements uses to drop transition
	 * messages it produced.
	 *
	 * Messages produced by other processors are left in place:
	 *
	 * - direct `Messaging.addMessages(...)` calls without a processor
	 * - other `MessageHandler` instances on different components
	 * - the OData V2/V4 message parsers (Layer C) that push backend
	 *   messages with the model as their processor
	 * - any UI5-internal `MessageProcessor` (e.g. `ControlMessageProcessor`
	 *   for validation messages, a model-level processor on a `Binding`)
	 *
	 * For surgical removal use `Messaging.removeMessages(specific)`, or
	 * `Messaging.removeAllMessages()` for the blunt "clear everything"
	 * path. Destroying the handler also drops every message scoped to it
	 * via UI5's processor-destroy hook.
	 */
	public clearMessages(): void {
		const all = Messaging.getMessageModel().getProperty("/") as Message[] | null;
		if (!all || all.length === 0) return;
		const own = all.filter((m) => m.getMessageProcessor() === this);
		if (own.length > 0) {
			Messaging.removeMessages(own);
		}
	}

	/**
	 * Returns the global MessageModel from the Messaging service.
	 *
	 * @returns The global message model
	 */
	public getMessageModel(): MessageModel {
		return Messaging.getMessageModel();
	}

	/**
	 * Handles HTTP errors by categorizing by status code, logging, and
	 * displaying the result through the unified `show` pipeline.
	 *
	 * The default status-to-category mapping is:
	 *
	 * | Status         | Category         |
	 * | -------------- | ---------------- |
	 * | 0 / undefined  | `NETWORK`        |
	 * | 401            | `AUTHENTICATION` |
	 * | 403            | `AUTHORIZATION`  |
	 * | 404            | `NOT_FOUND`      |
	 * | 422            | `VALIDATION`     |
	 * | other 4xx      | `BUSINESS_LOGIC` |
	 * | 5xx            | `TECHNICAL`      |
	 * | anything else  | `UNKNOWN`        |
	 *
	 * Every default category routes as `MessageType.Error` +
	 * `MessageDisplayMode.BOX`. Override the full mapping by passing a
	 * `categorize` callback to the constructor, or replace it at runtime
	 * via `setCategorize`. Per-call options on `IHttpErrorOptions`
	 * (`type`, `displayMode`, `title`) win over the categorizer result.
	 *
	 * @param error - The HTTP error. Cast internally; safe to pass an unknown.
	 * @param text - The plain user-facing message text (already translated if needed).
	 * @param options - Optional display mode, severity, logging, persistence.
	 */
	public handleHttpError(error: unknown, text: string, options?: IHttpErrorOptions): void {
		const httpError = error as IHttpError;
		const rawStatus = httpError?.status ?? httpError?.statusCode;
		// V2 batched-response errors deliver statusCode as a string; coerce so
		// the categorizer's === / >= checks behave uniformly. Malformed inputs
		// become NaN, which fails every comparison and lands in UNKNOWN.
		const status = typeof rawStatus === "string" ? Number(rawStatus) : rawStatus;
		const result = this._categorize(httpError, status);

		if (options?.logToConsole !== false) {
			Log.error(
				`MessageHandler.handleHttpError [${result.category}] (status: ${String(rawStatus ?? "unknown")}): ${text}`,
				httpError?.stack ?? httpError?.message,
				LOG_COMPONENT,
			);
		}

		this.show({ text, ...this._resolveHttpDisplay(result, options) });
	}

	/**
	 * Folds the categorizer's result together with the per-call overrides:
	 * `IHttpErrorOptions` wins over the category, which wins over the
	 * `MessageDisplayMode.BOX` fallback.
	 */
	private _resolveHttpDisplay(
		result: IHttpErrorCategory,
		options: IHttpErrorOptions | undefined,
	): Omit<IShowOptions, "text"> {
		return {
			type: options?.type ?? result.type,
			displayMode: options?.displayMode ?? result.displayMode ?? MessageDisplayMode.BOX,
			title: options?.title ?? result.displayTitle,
			persist: options?.persist,
			description: options?.description,
		};
	}

	/**
	 * Replaces the HTTP error categorizer at runtime. Useful for tests
	 * that want to stub a specific categorization without re-constructing
	 * the handler. Pass `undefined` to restore the default.
	 *
	 * @param fn - The replacement categorizer, or `undefined` to reset.
	 */
	public setCategorize(fn: HttpErrorCategorizer | undefined): void {
		this._categorize = fn ?? this._defaultCategorize.bind(this);
	}

	private _defaultCategorize(_error: IHttpError, status: number | undefined): IHttpErrorCategory {
		let category: ErrorCategory;
		if (status === undefined || status === 0) category = ErrorCategory.NETWORK;
		else if (status === 401) category = ErrorCategory.AUTHENTICATION;
		else if (status === 403) category = ErrorCategory.AUTHORIZATION;
		else if (status === 404) category = ErrorCategory.NOT_FOUND;
		else if (status === 422) category = ErrorCategory.VALIDATION;
		else if (status >= 400 && status < 500) category = ErrorCategory.BUSINESS_LOGIC;
		else if (status >= 500 && status < 600) category = ErrorCategory.TECHNICAL;
		else category = ErrorCategory.UNKNOWN;

		return {
			category,
			type: MessageType.Error,
			displayMode: MessageDisplayMode.BOX,
		};
	}

	/**
	 * Shows a confirmation dialog.
	 * The onClose callback receives the index of the selected action, or -1 when
	 * the dialog is dismissed without selecting an action.
	 *
	 * @param options - Confirmation options including message, title, actions, and callback
	 */
	public confirm(options: IConfirmOptions): void {
		const emphasizedAction =
			options.emphasizedAction !== undefined
				? options.actions[options.emphasizedAction]
				: undefined;

		// A confirm() that arrives while a prior one is still on screen
		// displaces the prior: settle it with `-1` now, and mark it so the
		// eventual click on the older box does not double-fire the consumer.
		if (this._activeConfirmOnClose && this._activeConfirmOnClose !== options.onClose) {
			const displaced = this._activeConfirmOnClose;
			this._activeConfirmOnClose = null;
			this._displacedConfirms.add(displaced);
			const result = displaced(-1);
			if (result instanceof Promise) {
				result.catch((error: unknown) =>
					this._onCallbackRejection("Confirm onClose", error),
				);
			}
		}

		this._activeConfirmOnClose = options.onClose;

		MessageBox.confirm(options.text, {
			title: options.title,
			actions: options.actions,
			emphasizedAction,
			onClose: (selectedAction: string | null) => {
				// If destroy() already invoked the callback with the `-1`
				// sentinel, suppress this post-destroy click so the consumer
				// callback does not run against a torn-down owner component
				// and the callback is not double-fired.
				if (this._destroyed) return;
				// Same suppression for the displaced-by-overlap case.
				if (this._displacedConfirms.has(options.onClose)) {
					this._displacedConfirms.delete(options.onClose);
					return;
				}
				if (this._activeConfirmOnClose === options.onClose) {
					this._activeConfirmOnClose = null;
				}
				const index =
					selectedAction === null ? -1 : options.actions.indexOf(selectedAction);
				const result = options.onClose(index);
				if (result instanceof Promise) {
					result.catch((error: unknown) =>
						this._onCallbackRejection("Confirm onClose", error),
					);
				}
			},
		});
	}

	// ---------------------------------------------------------------------------
	// Model attachment (messageChange pipeline)
	// ---------------------------------------------------------------------------

	/**
	 * Subscribes to the given processor's `messageChange` event and routes
	 * incoming messages through this handler's display pipeline. Works
	 * uniformly for `sap.ui.model.odata.v2.ODataModel` and
	 * `sap.ui.model.odata.v4.ODataModel` because both models inherit from
	 * `sap.ui.model.Model` which extends `MessageProcessor`, and both write
	 * through `sap/ui/core/Messaging` which fires `messageChange` on every
	 * affected processor.
	 *
	 * Calling `attachToModel` with a model that is already attached replaces
	 * the prior subscription (detach + re-attach with the new options). This
	 * mirrors the singleton-configured ergonomics of other UI5 "set" APIs.
	 *
	 * All subscriptions are detached automatically in `destroy()`.
	 *
	 * @param model - The message-emitting model (typically a V2 or V4 ODataModel)
	 * @param options - Filter, transform, dedupe, and display-mode options
	 */
	public attachToModel(model: MessageProcessor, options?: IAttachOptions): void {
		if (model === this) {
			throw new Error(
				"MessageHandler.attachToModel: cannot attach a handler to itself; " +
					"every message added by this handler would re-enter the dispatcher and loop. " +
					"Pass an external MessageProcessor (typically the OData model).",
			);
		}
		if (this._modelSubscriptions.has(model)) {
			this.detachFromModel(model);
		}
		const resolvedOptions = options ?? {};
		const subscription: IModelSubscription = {
			handler: (event: MessageProcessor$MessageChangeEvent) =>
				this._onMessageChange(event, resolvedOptions, subscription),
			options: resolvedOptions,
			keyByOriginal: new Map(),
		};
		model.attachMessageChange(subscription.handler);
		this._modelSubscriptions.set(model, subscription);
		if (resolvedOptions.dedupe !== false) this._observeMessageModel();
	}

	/**
	 * Removes a previous `attachToModel` subscription. No-op when the model
	 * was not attached.
	 *
	 * @param model - The model to detach
	 */
	public detachFromModel(model: MessageProcessor): void {
		const subscription = this._modelSubscriptions.get(model);
		if (!subscription) return;
		model.detachMessageChange(subscription.handler);
		this._modelSubscriptions.delete(model);
		if (![...this._modelSubscriptions.values()].some((s) => s.options.dedupe !== false)) {
			this._releaseMessageModelObserver();
		}
	}

	private _observeMessageModel(): void {
		if (this._liveBinding) return;
		this._recentlyLive = new Set(this._liveMessages());
		this._liveBinding = Messaging.getMessageModel().bindProperty("/");
		this._liveBinding.attachChange(this._onMessageModelChange, this);
	}

	private _releaseMessageModelObserver(): void {
		this._liveBinding?.detachChange(this._onMessageModelChange, this);
		this._liveBinding = null;
		this._recentlyLive.clear();
	}

	private _onMessageModelChange(): void {
		// `Messaging.updateMessages` removes, adds and fires `messageChange`
		// in one synchronous call, so a message the update removed stays in
		// the set until the microtask after it.
		for (const message of this._liveMessages()) this._recentlyLive.add(message);
		if (this._settlePending) return;
		this._settlePending = true;
		queueMicrotask(() => {
			this._settlePending = false;
			if (this._liveBinding) this._recentlyLive = new Set(this._liveMessages());
		});
	}

	private _liveMessages(): Message[] {
		return (Messaging.getMessageModel().getProperty("/") as Message[] | null) ?? [];
	}

	private _onMessageChange(
		event: MessageProcessor$MessageChangeEvent,
		options: IAttachOptions,
		subscription: IModelSubscription,
	): void {
		// UI5 1.120 published TS types declare `newMessages` / `oldMessages`
		// as a single `Message`, but at runtime both are always a `Message[]`.
		// See `Messaging.updateMessages` which fires
		// `processor.fireEvent("messageChange", { newMessages, oldMessages })`
		// with arrays on both slots.
		const newMessages = event.getParameter("newMessages") as Message[] | undefined;
		const oldMessages = event.getParameter("oldMessages") as Message[] | undefined;

		if (!newMessages || newMessages.length === 0) return;

		const heldKeys =
			options.dedupe === false
				? new Set<string>()
				: this._collectHeldKeys(oldMessages, subscription);

		const { displayable, dropped } = this._partitionMessages(
			newMessages,
			options,
			subscription,
			heldKeys,
		);

		if (dropped.length > 0) Messaging.removeMessages(dropped);
		if (displayable.length === 0) return;
		this._dispatchMessages(displayable, options);
	}

	/**
	 * Collects the dedupe keys that are still held by a live message.
	 *
	 * A dedupe key is held while a message that produced it is live, so a
	 * re-trigger of the same {type, text, target} dispatches again once
	 * the original is gone (e.g. user fixes a field, re-breaks it with the
	 * same value). Liveness comes from the global MessageModel:
	 * transition messages never appear in `oldMessages`, and
	 * `Messaging.removeMessages` / `removeAllMessages` fire no event. A
	 * message this update replaced (`oldMessages`) also counts when it
	 * was live before the update, so a backend replay (`oldMessages=[A]`,
	 * `newMessages=[A']`) stays suppressed. `oldMessages` alone is not
	 * proof: V2's `ODataMessageParser` keeps listing messages that were
	 * removed through `Messaging` in the meantime. Keys come from
	 * `keyByOriginal`, never from re-running `transform`, so a
	 * non-deterministic or side-effecting `transform` cannot desynchronize
	 * the release.
	 */
	private _collectHeldKeys(
		oldMessages: Message[] | undefined,
		subscription: IModelSubscription,
	): Set<string> {
		const heldKeys = new Set<string>();
		const live = new Set(this._liveMessages());
		for (const replaced of oldMessages ?? []) {
			if (this._recentlyLive.has(replaced)) live.add(replaced);
		}
		for (const [tracked, key] of subscription.keyByOriginal) {
			if (live.has(tracked)) heldKeys.add(key);
			else subscription.keyByOriginal.delete(tracked);
		}
		return heldKeys;
	}

	/**
	 * Runs `filter`, `transform` and dedupe over the incoming batch.
	 *
	 * @returns The messages to display, and the ones `transform` dropped and
	 *   that must therefore also leave the global MessageModel
	 */
	private _partitionMessages(
		newMessages: Message[],
		options: IAttachOptions,
		subscription: IModelSubscription,
		heldKeys: Set<string>,
	): { displayable: Message[]; dropped: Message[] } {
		const dedupeEnabled = options.dedupe !== false;
		const normalizePunctuation = options.normalizePunctuation ?? false;
		const displayable: Message[] = [];
		const dropped: Message[] = [];

		for (const original of newMessages) {
			if (options.filter && !options.filter(original)) continue;

			let message = original;
			if (options.transform) {
				const transformed = options.transform(original);
				if (transformed === null) {
					// transform=null drops the message entirely, including
					// from the global MessageModel so bindings (e.g. a
					// MessagePopover) also see it gone.
					dropped.push(original);
					continue;
				}
				message = transformed;
			}

			if (dedupeEnabled) {
				const key = this._dedupeKey(message, normalizePunctuation);
				// Key the entry against the ORIGINAL message instance, the one
				// that lives in the MessageModel. Duplicates are tracked too so
				// the key stays held while any copy is live.
				subscription.keyByOriginal.set(original, key);
				if (heldKeys.has(key)) continue;
				heldKeys.add(key);
			}

			displayable.push(message);
		}

		return { displayable, dropped };
	}

	/** Hands the surviving messages to the dispatcher, or displays them. */
	private _dispatchMessages(displayable: Message[], options: IAttachOptions): void {
		if (options.dispatcher) {
			const result = options.dispatcher(displayable);
			if (result instanceof Promise) {
				result.catch((error: unknown) => this._onCallbackRejection("Dispatcher", error));
			}
			return;
		}
		if (displayable.length === 1) {
			this._displaySingle(displayable[0]!, options.displayMode ?? MessageDisplayMode.BOX);
		} else {
			this.showMessageView(displayable);
		}
	}

	private _displaySingle(message: Message, displayMode: MessageDisplayMode): void {
		// Messages sourced from messageChange already carry backend-resolved
		// text; no extra resolution step needed.
		const text = message.getMessage();
		// getType() widens to `MessageType | keyof typeof MessageType`; the
		// string values are identical so a direct cast is runtime-safe.
		const type = message.getType() as MessageType;
		switch (displayMode) {
			case MessageDisplayMode.TOAST:
				MessageToast.show(text);
				break;
			case MessageDisplayMode.POPOVER:
				// The original message lives in the MessageModel; a transform
				// result is not written back, so bindings surface the original.
				break;
			case MessageDisplayMode.BOX:
			default:
				this._showMessageBox(type, text);
				break;
		}
	}

	private _dedupeKey(message: Message, normalizePunctuation: boolean): string {
		let text = message.getMessage();
		if (normalizePunctuation) {
			// Backward scan instead of `/[.!?;:,]+$/`: the anchored regex
			// backtracks quadratically on a long punctuation run that is
			// followed by a non-punctuation char.
			let end = text.length;
			while (end > 0 && ".!?;:,".includes(text[end - 1]!)) end--;
			text = text.slice(0, end);
		}
		// Join all targets with a separator UI5 binding paths cannot contain,
		// so two messages with the same type+text but different targets (e.g.
		// /Orders('1')/Amount vs /Orders('1')/Quantity) keep distinct keys.
		const target = message.getTargets().join("\u0001");
		return `${message.getType()}\u0000${text}\u0000${target}`;
	}

	// ---------------------------------------------------------------------------
	// Batch display (MessageView dialog)
	// ---------------------------------------------------------------------------

	/**
	 * Opens a single `sap.m.Dialog` with an embedded `sap.m.MessageView` that
	 * lists the given messages. The dialog's state and title are derived from
	 * the hardest severity in the batch (`Error > Warning > Information >
	 * Success > None`). The dialog is destroyed on close.
	 *
	 * Calling `showMessageView` again while a previous batch is still on
	 * screen and not already closing replaces it (replace-the-latest; not a
	 * queue). A dialog the user is closing finishes its close and reports
	 * `closedByUser` as usual. The previous dialog's `onClose` callback
	 * fires first with `closedByUser=false, replaced=true` so consumer-side
	 * cleanup runs before the dialog is destroyed. UI5's `Dialog.exit()`
	 * does not fire `afterClose`, so the destroy path on its own would
	 * swallow the signal.
	 *
	 * Safe to call with an empty array (no-op).
	 *
	 * @param messages - The messages to display
	 * @param options - Optional title / close-label / group-name / onClose overrides
	 */
	public showMessageView(messages: Message[], options?: IMessageViewOptions): void {
		if (messages.length === 0) return;

		if (this._activeMessageViewDialog) {
			const previousOnClose = this._activeMessageViewOnClose;
			if (previousOnClose) {
				const result = previousOnClose(false, true);
				if (result instanceof Promise) {
					result.catch((error: unknown) =>
						this._onCallbackRejection("ShowMessageView onClose", error),
					);
				}
			}
			this._activeMessageViewDialog.destroy();
			this._activeMessageViewDialog = null;
			this._activeMessageViewOnClose = null;
		}

		const hardest = this._getHardestSeverity(messages);
		const title = options?.title ?? this._severityLabel(hardest);
		const closeText =
			options?.closeLabel ??
			Lib.getResourceBundleFor("sap.m")?.getText("MSGBOX_CLOSE") ??
			"Close";

		const items = messages.map(
			(message) =>
				new MessageItem({
					title: message.getMessage(),
					type: message.getType() as MessageType,
					description: message.getDescription(),
					groupName: options?.groupName,
				}),
		);

		// MessageView reads item group names only when groupItems is on.
		const messageView = new MessageView({
			items,
			groupItems: options?.groupName !== undefined,
		});

		let closedByUser = false;
		const dialog = new Dialog({
			title,
			// MessageType and ValueState share member names; reverse-key into ValueState.
			state: ValueState[hardest as keyof typeof ValueState],
			resizable: true,
			draggable: true,
			content: [messageView],
			buttons: [
				new Button({
					text: closeText,
					press: () => {
						closedByUser = true;
						dialog.close();
					},
				}),
			],
			contentHeight: "400px",
			contentWidth: "480px",
			verticalScrolling: false,
			// Release the active slot as soon as closing starts. afterClose
			// fires only after the close animation, and a showMessageView
			// call in that window must not report the user's close as a
			// replace or destroy the dialog before afterClose delivers it.
			beforeClose: () => {
				if (this._activeMessageViewDialog === dialog) {
					this._activeMessageViewDialog = null;
					this._activeMessageViewOnClose = null;
				}
			},
			afterClose: () => {
				// Only null the pointers if they still refer to this dialog.
				// If destroy() already ran, the dialog pointer is already
				// null and clobbering it could race with a concurrent
				// showMessageView call that has set a successor.
				if (this._activeMessageViewDialog === dialog) {
					this._activeMessageViewDialog = null;
					this._activeMessageViewOnClose = null;
				}
				dialog.destroy();
				// Skip the consumer callback if the handler was destroyed
				// while the close animation was in flight: the owning
				// component may already be torn down and calling back into
				// it would run application code on invalid state.
				if (!this._destroyed) {
					const result = options?.onClose?.(closedByUser);
					if (result instanceof Promise) {
						result.catch((error: unknown) =>
							this._onCallbackRejection("ShowMessageView onClose", error),
						);
					}
				}
			},
		});

		this._activeMessageViewDialog = dialog;
		this._activeMessageViewOnClose = options?.onClose ?? null;
		dialog.open();
	}

	private _getHardestSeverity(messages: Message[]): MessageType {
		let hardest = MessageType.None;
		let hardestIndex = 0;
		for (const message of messages) {
			const type = message.getType() as MessageType;
			const index = SEVERITY_ORDER.indexOf(type);
			if (index > hardestIndex) {
				hardest = type;
				hardestIndex = index;
			}
		}
		return hardest;
	}

	private _severityLabel(type: MessageType): string {
		// Resolve against sap.m's resource bundle so the fallback is
		// localized in every UI5-supported locale. sap.m is always loaded
		// by the time this runs (the handler imports MessageBox, Dialog,
		// MessageView from it), so getResourceBundleFor returns sync. The
		// English string in each branch is a last-resort fallback for the
		// unlikely case the bundle is unavailable.
		const bundle = Lib.getResourceBundleFor("sap.m");
		switch (type) {
			case MessageType.Error:
				return bundle?.getText("MSGBOX_TITLE_ERROR") ?? "Error";
			case MessageType.Warning:
				return bundle?.getText("MSGBOX_TITLE_WARNING") ?? "Warning";
			case MessageType.Information:
				return bundle?.getText("MSGBOX_TITLE_INFO") ?? "Information";
			case MessageType.Success:
				return bundle?.getText("MSGBOX_TITLE_SUCCESS") ?? "Success";
			default:
				return bundle?.getText("MESSAGE_VIEW_ARIA_LABEL") ?? "Messages";
		}
	}
}
