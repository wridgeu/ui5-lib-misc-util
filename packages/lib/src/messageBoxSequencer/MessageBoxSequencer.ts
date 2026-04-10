import BaseObject from "sap/ui/base/Object";
import uid from "sap/base/util/uid";
import type Dialog from "sap/m/Dialog";
import MessageBox from "sap/m/MessageBox";
import InstanceManager from "sap/m/InstanceManager";

interface QueuedMessage {
	message: string;
	options?: object;
}

/**
 * Ensures MessageBox dialogs are shown sequentially in FIFO order.
 * When a MessageBox is already open, subsequent calls are queued
 * and shown one at a time as each is closed.
 *
 * @namespace ui5.misc.util.messageBoxSequencer
 * @since 0.1.0
 */
export default class MessageBoxSequencer extends BaseObject {
	private readonly _dialogId: string;
	private _messageQueue: QueuedMessage[] = [];
	private _handlerAttached = false;
	private _destroyed = false;

	constructor() {
		super();
		this._dialogId = `__MessageBoxSequencer-${uid()}`;
	}

	/**
	 * Shows a message or queues it if another MessageBox is already open.
	 * Messages are displayed in FIFO order, one at a time.
	 *
	 * @param message - The message text to display
	 * @param options - Optional MessageBox.show() options (icon, title, actions, etc.)
	 */
	public handleMessage(message: string, options?: object): void {
		if (this._getDialogInstance()) {
			this._messageQueue.push({ message, options });
			return;
		}
		this._showAndAttach(message, options);
	}

	/**
	 * Shows a MessageBox with this sequencer's scoped ID and attaches the
	 * {@link _afterCloseHandler} to the resulting dialog instance, if one was
	 * registered with {@link InstanceManager}.
	 *
	 * @param message - The message text to display
	 * @param options - Optional MessageBox.show() options (icon, title, actions, etc.)
	 */
	private _showAndAttach(message: string, options?: object): void {
		MessageBox.show(message, {
			...options,
			id: this._dialogId,
		});
		const dialogInstance = this._getDialogInstance();
		if (dialogInstance) {
			this._attachAfterCloseHandler(dialogInstance);
		}
	}

	private _getDialogInstance(): Dialog | undefined {
		return (InstanceManager.getOpenDialogs() as Dialog[]).find(
			(dialog) => dialog.getId() === this._dialogId,
		);
	}

	private _attachAfterCloseHandler(dialogInstance: Dialog): void {
		if (!this._handlerAttached) {
			this._handlerAttached = true;
			dialogInstance.attachAfterClose(this._afterCloseHandler, this);
		}
	}

	/**
	 * Dequeues and shows the next message directly instead of recursing through
	 * {@link handleMessage}. Recursing would re-check {@link InstanceManager} for
	 * an "already open" dialog, and whether that check still sees the just-closed
	 * dialog depends on the order in which `sap.m` close listeners run. Showing
	 * the next message directly breaks that dependency.
	 */
	private _afterCloseHandler(): void {
		if (this._destroyed) return;
		this._handlerAttached = false;
		const next = this._messageQueue.shift();
		if (next) {
			this._showAndAttach(next.message, next.options);
		}
	}

	public destroy(): void {
		const dialogInstance = this._getDialogInstance();
		if (dialogInstance && this._handlerAttached) {
			dialogInstance.detachAfterClose(this._afterCloseHandler, this);
		}
		this._messageQueue = [];
		this._handlerAttached = false;
		this._destroyed = true;
		super.destroy();
	}
}
