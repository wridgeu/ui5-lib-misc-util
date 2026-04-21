import Log from "sap/base/Log";
import ResourceBundle from "sap/base/i18n/ResourceBundle";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import MessageBox from "sap/m/MessageBox";
import MessageItem from "sap/m/MessageItem";
import MessageToast from "sap/m/MessageToast";
import MessageView from "sap/m/MessageView";
import BaseObject from "sap/ui/base/Object";
// @ts-expect-error -- sap/ui/base/BindingParser is a UI5 internal module without official type declarations in @openui5/types
import BindingParser from "sap/ui/base/BindingParser";
import type Component from "sap/ui/core/Component";
import Lib from "sap/ui/core/Lib";
import type { ValueState } from "sap/ui/core/library";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import type MessageProcessor from "sap/ui/core/message/MessageProcessor";
import type { MessageProcessor$MessageChangeEvent } from "sap/ui/core/message/MessageProcessor";
import MessageType from "sap/ui/core/message/MessageType";
import type MessageModel from "sap/ui/model/message/MessageModel";
import ResourceModel from "sap/ui/model/resource/ResourceModel";
import {
	ErrorCategory,
	MessageDisplayMode,
	type IAddMessageOptions,
	type IAttachOptions,
	type IConfirmOptions,
	type IHttpError,
	type IHttpErrorOptions,
	type IMessageViewOptions,
	type IShowMethodOptions,
	type IShowOptions,
} from "./types";

const LOG_COMPONENT = "ui5.misc.util.messaging.MessageHandler";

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
}

/**
 * Component-scoped centralized message handling utility.
 *
 * Each component should create its own MessageHandler instance. The handler integrates
 * with the global UI5 Messaging service for MessageModel-backed messages, and provides
 * convenience methods for showing toasts, message boxes, and confirmation dialogs.
 *
 * @namespace ui5.misc.util.messaging
 * @since 0.1.0
 */
export default class MessageHandler extends BaseObject {
	private _resourceBundle?: ResourceBundle;
	private _resourceBundleReady?: Promise<void>;
	private _ownMessages: Set<Message> = new Set();
	private _destroyed = false;
	private _modelSubscriptions: Map<MessageProcessor, IModelSubscription> = new Map();
	private _activeMessageViewDialog: Dialog | null = null;

	/**
	 * Creates a new MessageHandler bound to the given component.
	 * Loads the i18n resource bundle for message text resolution.
	 *
	 * @param component - The owning UI5 component
	 */
	constructor(component: Component) {
		super();
		this._initResourceBundle(component);
	}

	public override destroy(): void {
		// Set the destroyed flag before clearing state so any deferred
		// _whenBundleReady task that resolves after this point can short
		// out before touching MessageBox/MessageToast/Messaging.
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
		this._resourceBundle = undefined;
		this._resourceBundleReady = undefined;
		super.destroy();
	}

	/**
	 * Resolves once the i18n ResourceBundle is loaded. Modern UI5 application
	 * templates declare i18n with `async: true` in the manifest (the
	 * recommended path; sync ResourceModel access has been emitting
	 * deprecation warnings for several minor versions and was disallowed in
	 * UI5 2.x). In async mode the bundle loads off the critical path;
	 * awaiting this guarantees that subsequent show/confirm calls resolve
	 * i18n keys against the loaded bundle without going through the
	 * internal deferral hop. With sync i18n the returned promise is already
	 * resolved.
	 */
	public whenReady(): Promise<void> {
		return this._resourceBundleReady ?? Promise.resolve();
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
	// Initialization
	// ---------------------------------------------------------------------------

	private _initResourceBundle(component: Component): void {
		const i18nModel = component.getModel("i18n") as ResourceModel | undefined;
		if (!i18nModel) return;
		const bundleOrPromise = i18nModel.getResourceBundle();
		if (bundleOrPromise instanceof Promise) {
			this._resourceBundleReady = bundleOrPromise
				.then((bundle) => {
					this._resourceBundle = bundle;
				})
				.catch((error: unknown) => {
					const detail =
						error instanceof Error ? (error.stack ?? error.message) : String(error);
					Log.error("Failed to load i18n ResourceBundle", detail, LOG_COMPONENT);
				});
		} else {
			this._resourceBundle = bundleOrPromise as ResourceBundle;
		}
	}

	/**
	 * Runs `task` synchronously when the ResourceBundle is already available
	 * (async i18n that has finished loading, or sync i18n) and defers it to
	 * the load completion otherwise. Modern UI5 application templates
	 * configure i18n as async, so the deferred path is the common one for
	 * calls made early in the component lifecycle. Public methods that
	 * produce side effects (show, confirm) route through this so messages
	 * display with resolved text instead of raw keys when called during the
	 * async load gap.
	 */
	private _whenBundleReady(task: () => void): void {
		if (this._resourceBundle || !this._resourceBundleReady) {
			task();
			return;
		}
		this._resourceBundleReady
			.then(() => {
				// Drop the deferred task if destroy() ran between the show()/
				// confirm() call that scheduled it and the bundle resolution:
				// otherwise the late task would call MessageToast/MessageBox or
				// add untracked entries to the global Messaging model after the
				// owning component is gone.
				if (this._destroyed) return;
				task();
			})
			.catch((error: unknown) => {
				// Surface any exception thrown inside the deferred task (or
				// a late bundle rejection) through the UI5 logger. Without
				// this the rejection propagates as an unhandledrejection and
				// is silently swallowed in production.
				Log.error(
					"Deferred message task failed",
					error instanceof Error ? error.message : String(error),
					LOG_COMPONENT,
				);
			});
	}

	// ---------------------------------------------------------------------------
	// i18n helpers
	// ---------------------------------------------------------------------------

	/**
	 * Parses an i18n binding string like "{i18n>my.key}" and returns the key.
	 * Plain strings are passed through unchanged.
	 */
	private _parseI18nBinding(binding: string | undefined): string | undefined {
		if (!binding) return undefined;
		const bindingInfo = BindingParser.simpleParser(binding);
		if (bindingInfo?.path) {
			if (bindingInfo.model && bindingInfo.model !== "i18n") {
				Log.warning(
					`Expected i18n model but got "${bindingInfo.model}"`,
					undefined,
					LOG_COMPONENT,
				);
				return binding;
			}
			return bindingInfo.path;
		}
		return binding;
	}

	private _resolveText(key: string | undefined, args?: string[]): string {
		if (!key) return "";
		const resolvedKey = this._parseI18nBinding(key) ?? key;
		if (!this._resourceBundle) {
			Log.warning(
				`ResourceBundle not yet loaded; returning key "${resolvedKey}" as-is`,
				undefined,
				LOG_COMPONENT,
			);
			return resolvedKey;
		}
		return this._resourceBundle.getText(resolvedKey, args) ?? resolvedKey;
	}

	// ---------------------------------------------------------------------------
	// Public API
	// ---------------------------------------------------------------------------

	/**
	 * Unified message display. Routes to Toast, MessageBox, or MessageModel based on
	 * the displayMode option. Persists to the MessageModel when persist=true.
	 *
	 * @param options - Display options including type, message key, and display mode
	 */
	public show(options: IShowOptions): void {
		this._whenBundleReady(() => {
			const message = this._resolveText(options.messageKey, options.messageArgs);
			const title = options.titleKey ? this._resolveText(options.titleKey) : undefined;
			const displayMode = options.displayMode ?? MessageDisplayMode.BOX;

			if (options.persist) {
				this.addMessage({
					type: options.type,
					messageKey: options.messageKey,
					messageArgs: options.messageArgs,
					descriptionKey: options.descriptionKey,
					group: options.group,
					persistent: true,
				});
			}

			switch (displayMode) {
				case MessageDisplayMode.TOAST:
					MessageToast.show(message);
					break;

				case MessageDisplayMode.POPOVER:
					if (!options.persist) {
						this.addMessage({
							type: options.type,
							messageKey: options.messageKey,
							messageArgs: options.messageArgs,
							descriptionKey: options.descriptionKey,
							group: options.group,
						});
					}
					break;

				case MessageDisplayMode.BOX:
				default:
					this._showMessageBox(options.type, message, title);
					break;
			}
		});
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
	 * When options.error is provided, logs the error stack trace before displaying.
	 *
	 * @param messageKey - The i18n key or binding string for the message text
	 * @param options - Optional display mode, title, persistence, and error object
	 *
	 * @example
	 * // Show an error MessageBox with a title
	 * this.messageHandler.showError("msg.saveFailed", {
	 *   titleKey: "msg.errorTitle",
	 *   error: caughtError,
	 * });
	 *
	 * @example
	 * // Show an error as a persistent message in the MessagePopover
	 * this.messageHandler.showError("msg.validationFailed", {
	 *   displayMode: MessageDisplayMode.POPOVER,
	 *   persist: true,
	 * });
	 */
	public showError(messageKey: string, options?: IShowMethodOptions): void {
		if (options?.error) {
			const err = options.error;
			const stack = err instanceof Error ? err.stack : String(err);
			Log.error(`MessageHandler.showError: ${messageKey}`, stack, LOG_COMPONENT);
		}
		this.show({
			type: MessageType.Error,
			messageKey,
			displayMode: options?.displayMode ?? MessageDisplayMode.BOX,
			messageArgs: options?.messageArgs,
			titleKey: options?.titleKey,
			persist: options?.persist,
			group: options?.group,
			descriptionKey: options?.descriptionKey,
		});
	}

	/**
	 * Shows a warning message. Defaults to BOX display mode.
	 *
	 * @param messageKey - The i18n key or binding string for the message text
	 * @param options - Optional display mode, title, and persistence
	 *
	 * @example
	 * this.messageHandler.showWarning("msg.unsavedChanges");
	 */
	public showWarning(messageKey: string, options?: IShowMethodOptions): void {
		this.show({
			type: MessageType.Warning,
			messageKey,
			displayMode: options?.displayMode ?? MessageDisplayMode.BOX,
			messageArgs: options?.messageArgs,
			titleKey: options?.titleKey,
			persist: options?.persist,
			group: options?.group,
			descriptionKey: options?.descriptionKey,
		});
	}

	/**
	 * Shows a success message. Defaults to TOAST display mode.
	 *
	 * @param messageKey - The i18n key or binding string for the message text
	 * @param options - Optional display mode, title, and persistence
	 *
	 * @example
	 * this.messageHandler.showSuccess("msg.saveSuccessful");
	 */
	public showSuccess(messageKey: string, options?: IShowMethodOptions): void {
		this.show({
			type: MessageType.Success,
			messageKey,
			displayMode: options?.displayMode ?? MessageDisplayMode.TOAST,
			messageArgs: options?.messageArgs,
			titleKey: options?.titleKey,
			persist: options?.persist,
			group: options?.group,
			descriptionKey: options?.descriptionKey,
		});
	}

	/**
	 * Shows an informational message. Defaults to TOAST display mode.
	 *
	 * @param messageKey - The i18n key or binding string for the message text
	 * @param options - Optional display mode, title, and persistence
	 *
	 * @example
	 * this.messageHandler.showInfo("{i18n>msg.hint}", {
	 *   displayMode: MessageDisplayMode.BOX,
	 * });
	 */
	public showInfo(messageKey: string, options?: IShowMethodOptions): void {
		this.show({
			type: MessageType.Information,
			messageKey,
			displayMode: options?.displayMode ?? MessageDisplayMode.TOAST,
			messageArgs: options?.messageArgs,
			titleKey: options?.titleKey,
			persist: options?.persist,
			group: options?.group,
			descriptionKey: options?.descriptionKey,
		});
	}

	/**
	 * Adds a message to the global UI5 MessageModel via the Messaging service.
	 *
	 * @param options - Message type, text key, and optional target/persistence
	 * @returns The created Message instance
	 */
	public addMessage(options: IAddMessageOptions): Message {
		const messageText = this._resolveText(options.messageKey, options.messageArgs);
		const description = options.descriptionKey
			? this._resolveText(options.descriptionKey)
			: undefined;

		const message = new Message({
			message: messageText,
			description,
			type: options.type,
			target: options.target,
			persistent: options.persistent ?? false,
		});

		Messaging.addMessages(message);
		this._ownMessages.add(message);
		return message;
	}

	/**
	 * Removes specific messages from the MessageModel.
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
	 * Handles HTTP errors by categorizing by status code, logging, and displaying
	 * an appropriate error message.
	 *
	 * @param error - The HTTP error object
	 * @param messageKey - The i18n key for the user-facing message
	 * @param options - Optional display mode, logging, and persistence
	 */
	public handleHttpError(
		error: IHttpError,
		messageKey: string,
		options?: IHttpErrorOptions,
	): void {
		const category = this._categorizeHttpError(error);
		const status = error.status ?? error.statusCode;
		const logToConsole = options?.logToConsole ?? true;

		const logMessage = `HTTP ${category} error (status: ${String(status ?? "unknown")}): ${messageKey}`;
		if (logToConsole) {
			Log.error(logMessage, error.stack ?? error.message, LOG_COMPONENT);
		}

		this.showError(messageKey, {
			...options,
			error,
		});
	}

	private _categorizeHttpError(error: IHttpError): ErrorCategory {
		const status = error.status ?? error.statusCode;
		if (status === undefined || status === 0) return ErrorCategory.NETWORK;
		if (status === 401) return ErrorCategory.AUTHENTICATION;
		if (status === 403) return ErrorCategory.AUTHORIZATION;
		if (status === 404) return ErrorCategory.NOT_FOUND;
		if (status === 422) return ErrorCategory.VALIDATION;
		if (status >= 400 && status < 500) return ErrorCategory.BUSINESS_LOGIC;
		if (status >= 500) return ErrorCategory.TECHNICAL;
		return ErrorCategory.UNKNOWN;
	}

	/**
	 * Shows a confirmation dialog with i18n-resolved action labels.
	 * The onClose callback receives the index of the selected action, or -1 when
	 * the dialog is dismissed without selecting an action.
	 *
	 * @param options - Confirmation options including message, title, actions, and callback
	 */
	public confirm(options: IConfirmOptions): void {
		this._whenBundleReady(() => {
			const message = this._resolveText(options.messageKey);
			const title = options.titleKey ? this._resolveText(options.titleKey) : undefined;
			const resolvedActions = options.actions.map((actionKey) =>
				this._resolveText(actionKey),
			);
			const emphasizedAction =
				options.emphasizedAction !== undefined
					? resolvedActions[options.emphasizedAction]
					: undefined;

			MessageBox.show(message, {
				icon: MessageBox.Icon.QUESTION,
				title,
				actions: resolvedActions,
				emphasizedAction,
				onClose: (selectedAction: string) => {
					const index = resolvedActions.indexOf(selectedAction);
					const result = options.onClose(index);
					if (result instanceof Promise) {
						result.catch((error: unknown) =>
							this._onCallbackRejection("Confirm onClose", error),
						);
					}
				},
			});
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
		// UI5 1.120 published TS types declare `newMessages` as a single
		// `Message`, but at runtime it is always a `Message[]`. See
		// `Messaging.updateMessages` which fires
		// `processor.fireEvent("messageChange", { newMessages, oldMessages })`
		// with arrays on both slots.
		const newMessages = event.getParameter("newMessages") as unknown as Message[] | undefined;
		if (!newMessages || newMessages.length === 0) return;

		const dedupeEnabled = options.dedupe !== false;
		const normalizePunctuation = options.normalizePunctuation ?? false;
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
		// text; no i18n hop, no deferred bundle wait.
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
		const title = options?.titleKey
			? this._resolveText(options.titleKey)
			: this._severityLabel(hardest);
		const groupName = options?.groupName ?? title;
		const closeText = options?.closeLabelKey
			? this._resolveText(options.closeLabelKey)
			: (Lib.getResourceBundleFor("sap.m")?.getText("MSGBOX_CLOSE") ?? "Close");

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
