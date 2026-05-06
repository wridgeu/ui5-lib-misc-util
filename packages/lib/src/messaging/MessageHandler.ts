import Log from "sap/base/Log";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import MessageBox from "sap/m/MessageBox";
import MessageItem from "sap/m/MessageItem";
import MessageToast from "sap/m/MessageToast";
import MessageView from "sap/m/MessageView";
import BaseObject from "sap/ui/base/Object";
import Lib from "sap/ui/core/Lib";
import type { ValueState } from "sap/ui/core/library";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import type {
	default as MessageProcessor,
	MessageProcessor$MessageChangeEvent,
} from "sap/ui/core/message/MessageProcessor";
import MessageType from "sap/ui/core/message/MessageType";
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
	/** HTTP status code (alternative property name) */
	status?: number;
	/** HTTP status code */
	statusCode?: number;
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
	dedupeKeys: Set<string>;
	/**
	 * Maps an `oldMessages` entry back to the dedupe key it produced when it
	 * first passed through the pipeline. Lets `_onMessageChange` release keys
	 * on removal without re-invoking `transform`, so the dedupe cleanup is
	 * correct regardless of `transform`'s purity.
	 */
	keyByOriginal: WeakMap<Message, string>;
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
 * Each component should create its own MessageHandler instance. The handler
 * integrates with the global UI5 Messaging service for MessageModel-backed
 * messages, and provides convenience methods for showing toasts, message
 * boxes, and confirmation dialogs.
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
export default class MessageHandler extends BaseObject {
	private _ownMessages: Set<Message> = new Set();
	private _destroyed = false;
	private _modelSubscriptions: Map<MessageProcessor, IModelSubscription> = new Map();
	private _activeMessageViewDialog: Dialog | null = null;
	private _categorize: HttpErrorCategorizer;

	/**
	 * Creates a new MessageHandler with an optional HTTP-error categorizer.
	 *
	 * @param options - Optional overrides for the message pipeline.
	 */
	constructor(options?: IMessageHandlerOptions) {
		super();
		this._categorize = options?.categorize ?? this._defaultCategorize.bind(this);
	}

	/**
	 * Detaches every model subscription, closes any active MessageView dialog,
	 * clears owned messages, and tears down the BaseObject.
	 */
	public override destroy(): void {
		this._destroyed = true;
		for (const [model, subscription] of this._modelSubscriptions) {
			model.detachMessageChange(subscription.handler);
		}
		this._modelSubscriptions.clear();
		if (this._activeMessageViewDialog) {
			this._activeMessageViewDialog.destroy();
			this._activeMessageViewDialog = null;
		}
		this.clearMessages();
		super.destroy();
	}

	/**
	 * Routes a fire-and-forget consumer callback rejection (`dispatcher`,
	 * `showMessageView`'s `onClose`, `confirm`'s `onClose`) to the UI5 logger
	 * so it does not escape as `unhandledrejection`. Short-circuits when the
	 * handler has been destroyed in the interval between the callback firing
	 * and its returned Promise rejecting, mirroring the
	 * `oDialog.isDestroyed()` guard pattern used by `sap.m.MessageBox`'s
	 * async `details` loader. Prefers `error.stack` for richer debugging
	 * context, falling back to `error.message` for non-`Error` rejections.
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
	 * Adds a message to the global UI5 MessageModel via the Messaging service.
	 *
	 * @param options - Message type, text, optional description, target, and
	 *                  persistent flag (defaults to `false`, meaning the
	 *                  message is auto-cleared on the next request against the
	 *                  same MessageProcessor)
	 * @returns The created Message instance
	 */
	public addMessage(options: IAddMessageOptions): Message {
		const message = new Message({
			message: options.text,
			description: options.description,
			type: options.type,
			target: options.target,
			persistent: options.persistent ?? false,
		});

		Messaging.addMessages(message);
		this._ownMessages.add(message);
		return message;
	}

	/**
	 * Removes specific messages from the MessageModel. Also untracks the
	 * removed messages from the internal `_ownMessages` registry, so a later
	 * `clearMessages()` does not attempt to remove them again.
	 *
	 * @param messages - A single message or array of messages to remove
	 */
	public removeMessages(messages: Message | Message[]): void {
		Messaging.removeMessages(messages);
		const toRemove = Array.isArray(messages) ? messages : [messages];
		for (const msg of toRemove) {
			this._ownMessages.delete(msg);
		}
	}

	/**
	 * Removes only messages created by this instance from the MessageModel.
	 */
	public clearMessages(): void {
		if (this._ownMessages.size > 0) {
			Messaging.removeMessages(Array.from(this._ownMessages));
			this._ownMessages.clear();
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
		const status = httpError?.status ?? httpError?.statusCode;
		const result = this._categorize(httpError, status);

		if (options?.logToConsole !== false) {
			Log.error(
				`MessageHandler.handleHttpError [${result.category}] (status: ${String(status ?? "unknown")}): ${text}`,
				httpError?.stack ?? httpError?.message,
				LOG_COMPONENT,
			);
		}

		this.show({
			type: options?.type ?? result.type,
			text,
			displayMode: options?.displayMode ?? result.displayMode ?? MessageDisplayMode.BOX,
			title: options?.title ?? result.displayTitle,
			persist: options?.persist,
			description: options?.description,
		});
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
		else if (status >= 500) category = ErrorCategory.TECHNICAL;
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

		MessageBox.show(options.text, {
			icon: MessageBox.Icon.QUESTION,
			title: options.title,
			actions: options.actions,
			emphasizedAction,
			onClose: (selectedAction: string | undefined) => {
				const index =
					selectedAction === undefined ? -1 : options.actions.indexOf(selectedAction);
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
		if (this._modelSubscriptions.has(model)) {
			this.detachFromModel(model);
		}
		const resolvedOptions = options ?? {};
		const subscription: IModelSubscription = {
			handler: (event: MessageProcessor$MessageChangeEvent) =>
				this._onMessageChange(event, resolvedOptions, subscription),
			options: resolvedOptions,
			dedupeKeys: new Set(),
			keyByOriginal: new WeakMap(),
		};
		model.attachMessageChange(subscription.handler);
		this._modelSubscriptions.set(model, subscription);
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

		const dedupeEnabled = options.dedupe !== false;
		const normalizePunctuation = options.normalizePunctuation ?? false;

		// Drop dedupe keys for messages that left the model so a re-trigger of
		// the same {type, text, target} dispatches again. Without this the set
		// grows monotonically and silently suppresses legitimate re-errors
		// (e.g. user fixes a field, re-breaks it with the same value). The key
		// is looked up by the original `Message` instance via `keyByOriginal`
		// rather than re-derived through `transform`, so a non-deterministic
		// or side-effecting `transform` cannot desynchronize the cleanup. A
		// missing entry (filtered, transformed-to-null, or duplicate-skipped
		// on insertion) leaves the lookup undefined and `Set.delete(undefined)`
		// is a safe no-op.
		if (dedupeEnabled && oldMessages && oldMessages.length > 0) {
			for (const gone of oldMessages) {
				const key = subscription.keyByOriginal.get(gone);
				if (key === undefined) continue;
				subscription.dedupeKeys.delete(key);
				subscription.keyByOriginal.delete(gone);
			}
		}

		if (!newMessages || newMessages.length === 0) return;

		const displayable: Message[] = [];

		for (const original of newMessages) {
			if (options.filter && !options.filter(original)) continue;

			let message = original;
			if (options.transform) {
				const transformed = options.transform(original);
				if (transformed === null) {
					// transform=null drops the message entirely, including
					// from the global MessageModel so bindings (e.g. a
					// MessagePopover) also see it gone.
					Messaging.removeMessages(original);
					continue;
				}
				message = transformed;
			}

			if (dedupeEnabled) {
				const key = this._dedupeKey(message, normalizePunctuation);
				if (subscription.dedupeKeys.has(key)) continue;
				subscription.dedupeKeys.add(key);
				// Key the entry against the ORIGINAL message instance so the
				// `oldMessages` cleanup branch can release it on removal
				// without invoking `transform` a second time.
				subscription.keyByOriginal.set(original, key);
			}

			displayable.push(message);
		}

		if (displayable.length === 0) return;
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
				// Message already lives in the MessageModel; bindings will
				// surface it without any extra action from the handler.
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
			text = text.replace(/[.!?;:,]+$/, "");
		}
		// Join all targets with a separator UI5 binding paths cannot contain,
		// so two messages with the same type+text but different targets (e.g.
		// /Orders('1')/Amount vs /Orders('1')/Quantity) keep distinct keys.
		const targets = message.getTargets();
		const target = targets && targets.length > 0 ? targets.join("\u0001") : "";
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
	 * Calling `showMessageView` a second time while a dialog is still open
	 * destroys the first dialog and opens a new one (replace-the-latest
	 * semantics; not a queue).
	 *
	 * Safe to call with an empty array (no-op).
	 *
	 * @param messages - The messages to display
	 * @param options - Optional title / close-label / group-name / onClose overrides
	 */
	public showMessageView(messages: Message[], options?: IMessageViewOptions): void {
		if (messages.length === 0) return;

		if (this._activeMessageViewDialog) {
			this._activeMessageViewDialog.destroy();
			this._activeMessageViewDialog = null;
		}

		const hardest = this._getHardestSeverity(messages);
		const title = options?.title ?? this._severityLabel(hardest);
		const groupName = options?.groupName ?? title;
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
					groupName,
				}),
		);

		const messageView = new MessageView({ items });

		let closedByUser = false;
		const dialog = new Dialog({
			title,
			// MessageType and ValueState share the same string values
			// ("Error" / "Warning" / "Success" / "Information" / "None"),
			// so the runtime-safe cross-enum cast is a string-identity.
			state: hardest as unknown as ValueState,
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
			afterClose: () => {
				// Only null the pointer if it still refers to this dialog.
				// If destroy() already ran, the pointer is already null and
				// clobbering it could race with a concurrent showMessageView
				// call that has set a successor.
				if (this._activeMessageViewDialog === dialog) {
					this._activeMessageViewDialog = null;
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
