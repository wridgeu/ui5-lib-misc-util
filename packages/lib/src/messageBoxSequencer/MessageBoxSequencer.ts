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
	private readonly dialogId: string;
	private messageQueue: QueuedMessage[] = [];
	private handlerAttached = false;
	private destroyed = false;

	constructor() {
		super();
		this.dialogId = `__MessageBoxSequencer-${uid()}`;
	}

	/**
	 * Shows a message or queues it if another MessageBox is already open.
	 * Messages are displayed in FIFO order, one at a time.
	 *
	 * @param message - The message text to display
	 * @param options - Optional MessageBox.show() options (icon, title, actions, etc.)
	 */
	public handleMessage(message: string, options?: object): void {
		if (this.getDialogInstance()) {
			this.messageQueue.push({ message, options });
			return;
		}

		MessageBox.show(message, {
			...options,
			id: this.dialogId,
		});

		const dialogInstance = this.getDialogInstance();
		if (dialogInstance) {
			this.attachAfterCloseHandler(dialogInstance);
		}
	}

	private getDialogInstance(): Dialog | undefined {
		return (InstanceManager.getOpenDialogs() as Dialog[]).find(
			(dialog) => dialog.getId() === this.dialogId,
		);
	}

	private attachAfterCloseHandler(dialogInstance: Dialog): void {
		if (!this.handlerAttached) {
			this.handlerAttached = true;
			dialogInstance.attachAfterClose(this.afterCloseHandler, this);
		}
	}

	private afterCloseHandler(): void {
		if (this.destroyed) return;
		this.handlerAttached = false;
		const next = this.messageQueue.shift();
		if (next) {
			this.handleMessage(next.message, next.options);
		}
	}

	public destroy(): void {
		const dialogInstance = this.getDialogInstance();
		if (dialogInstance && this.handlerAttached) {
			dialogInstance.detachAfterClose(this.afterCloseHandler, this);
		}
		this.messageQueue = [];
		this.handlerAttached = false;
		this.destroyed = true;
		super.destroy();
	}
}
