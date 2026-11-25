import BaseObject from "sap/ui/base/Object";
import uid from "sap/base/util/uid";
import Log from "sap/base/Log";
import type Dialog from "sap/m/Dialog";
import MessageBox from "sap/m/MessageBox";
import InstanceManager from "sap/m/InstanceManager";

const logger = Log.getLogger("ui5.misc.util.messageBoxSequencer.MessageBoxSequencer");

type MessageBoxOptions = Parameters<typeof MessageBox.show>[1];

interface QueuedMessage {
	message: string;
	options?: MessageBoxOptions;
}

/**
 * Ensures MessageBox dialogs are shown sequentially in FIFO order. When a
 * MessageBox is already open, subsequent calls are queued and shown one at
 * a time as each is closed.
 *
 * Result handling is per-call: pass `options.onClose(action)` on each
 * `handleMessage` invocation and the underlying `sap.m.MessageBox.show`
 * invokes it with the chosen action string. The sequencer adds no
 * action-aggregation event of its own; the per-call callback is the
 * canonical result hook. Consumers needing a Promise-shaped result
 * adapt at the call site (`new Promise(resolve => sequencer.handleMessage(text, { onClose: resolve }))`).
 *
 * @namespace ui5.misc.util.messageBoxSequencer
 * @since 0.1.0
 */
export default class MessageBoxSequencer extends BaseObject {
	private readonly _dialogId: string;
	private _messageQueue: QueuedMessage[] = [];
	private _currentDialog: Dialog | null = null;
	private _destroyed = false;

	constructor() {
		super();
		this._dialogId = `__MessageBoxSequencer-${uid()}`;
	}

	/**
	 * Shows a message or queues it if another MessageBox is already open.
	 * Messages are displayed in FIFO order, one at a time.
	 *
	 * Calls after {@link destroy} are no-ops so a late callback (a resolved
	 * promise, a delayed timer, an FLP cross-app intent firing after
	 * `Component.exit`) cannot pop a stray dialog from a torn-down sequencer.
	 *
	 * @param message - The message text to display
	 * @param options - Optional MessageBox.show() options (icon, title, actions, etc.)
	 */
	public handleMessage(message: string, options?: MessageBoxOptions): void {
		if (this._destroyed) return;
		if (this._currentDialog) {
			this._messageQueue.push({ message, options });
			return;
		}
		this._showAndAttach(message, options);
	}

	/**
	 * Returns the count of queued messages waiting to display. Excludes the
	 * currently-displayed message. Useful for rendering a queue-depth badge
	 * without consumer-side bookkeeping.
	 */
	public getQueueDepth(): number {
		return this._messageQueue.length;
	}

	/**
	 * Drops every queued message without dequeuing them. The currently-displayed
	 * dialog (if any) stays open; queued messages are discarded so the queue
	 * does not drain after the user dismisses the active dialog. Useful for
	 * navigation-flush scenarios.
	 */
	public clear(): void {
		this._messageQueue = [];
	}

	/**
	 * Shows a MessageBox with this sequencer's scoped ID and caches the
	 * resulting dialog in `_currentDialog` so subsequent calls can skip
	 * the `InstanceManager` lookup.
	 *
	 * As of 1.127, MessageBox.show registers the dialog with InstanceManager
	 * synchronously: the Dialog is constructed, open()'ed, and
	 * InstanceManager.addDialogInstance is called before show() returns.
	 * The sync lookup is therefore safe.
	 */
	private _showAndAttach(message: string, options?: MessageBoxOptions): void {
		if (options?.id !== undefined && options.id !== this._dialogId) {
			logger.warning(
				"MessageBoxSequencer.handleMessage: caller-provided 'id' was overridden by the sequencer's scoped id; pass options without 'id' to silence this warning.",
			);
		}
		MessageBox.show(message, {
			...options,
			id: this._dialogId,
			// MessageBox runs onClose before destroying the dialog; a throw would skip afterClose and stall the queue.
			onClose: (action: string | null) => {
				if (this._destroyed) return;
				try {
					options?.onClose?.(action);
				} catch (error) {
					logger.error("MessageBoxSequencer: onClose threw", String(error));
				}
			},
		});
		this._currentDialog = this._getDialogInstance() ?? null;
		if (this._currentDialog) {
			this._currentDialog.attachAfterClose(this._afterCloseHandler, this);
		}
	}

	private _getDialogInstance(): Dialog | undefined {
		return (InstanceManager.getOpenDialogs() as Dialog[]).find(
			(dialog) => dialog.getId() === this._dialogId,
		);
	}

	private _afterCloseHandler(): void {
		if (this._destroyed) return;
		this._currentDialog = null;
		const next = this._messageQueue.shift();
		if (next) {
			this._showAndAttach(next.message, next.options);
		}
	}

	/**
	 * Detaches the active dialog's close listener, closes the in-flight
	 * dialog so an FLP app-close does not strand it on screen, clears the
	 * queue, and destroys the base object. The active dialog vanishes
	 * immediately; there is intentionally no `flush()` variant because
	 * `Component.exit` is synchronous and a Promise-returning flush cannot
	 * actually delay teardown.
	 *
	 * The active dialog is closed (not destroyed directly) so `sap.m.MessageBox`'s
	 * own onclose handler still runs and destroys the dialog itself. The
	 * sequencer's afterClose listener is detached first to prevent it
	 * dequeuing a follow-up message into the about-to-die sequencer.
	 */
	public override destroy(): void {
		this._destroyed = true;
		if (this._currentDialog) {
			this._currentDialog.detachAfterClose(this._afterCloseHandler, this);
			this._currentDialog.close();
			this._currentDialog = null;
		}
		this._messageQueue = [];
		super.destroy();
	}
}
