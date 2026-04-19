import Log from "sap/base/Log";
import ResourceBundle from "sap/base/i18n/ResourceBundle";
import MessageBox from "sap/m/MessageBox";
import MessageToast from "sap/m/MessageToast";
import BaseObject from "sap/ui/base/Object";
// @ts-expect-error -- sap/ui/base/BindingParser is a UI5 internal module without official type declarations in @openui5/types
import BindingParser from "sap/ui/base/BindingParser";
import type Component from "sap/ui/core/Component";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import MessageType from "sap/ui/core/message/MessageType";
import type MessageModel from "sap/ui/model/message/MessageModel";
import ResourceModel from "sap/ui/model/resource/ResourceModel";
import {
	ErrorCategory,
	MessageDisplayMode,
	type IAddMessageOptions,
	type IConfirmOptions,
	type IHttpError,
	type IHttpErrorOptions,
	type IShowMethodOptions,
	type IShowOptions,
} from "./types";

const LOG_COMPONENT = "ui5.misc.util.messaging.MessageHandler";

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
					options.onClose(index);
				},
			});
		});
	}
}
