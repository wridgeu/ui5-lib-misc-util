import BaseObject from "sap/ui/base/Object";
import uid from "sap/base/util/uid";
import Log from "sap/base/Log";
import Element from "sap/ui/core/Element";
import type Dialog from "sap/m/Dialog";
import MessageBox from "sap/m/MessageBox";
import InstanceManager from "sap/m/InstanceManager";

const logger = Log.getLogger("ui5.misc.util.messageBoxSequencer.MessageBoxSequencer");

type MessageBoxOptions = Parameters<typeof MessageBox.show>[1];

interface QueuedMessage {
	message: string;
	options?: MessageBoxOptions;
	resolve: (action: string | null) => void;
}

/**
 * Ensures MessageBox dialogs are shown sequentially in FIFO order. When a
 * MessageBox is already open, subsequent calls are queued and shown one at
 * a time as each is closed.
 *
 * Result handling is per-call: `handleMessage()` returns a `Promise<string | null>`
 * that resolves with the chosen `MessageBox` action string (or `null` on
 * dismiss, `clear()`, `destroy()`, or when called after `destroy()`). An
 * optional `options.onClose(action)` callback is also invoked with the same
 * value.
 *
 * @namespace ui5.misc.util.messageBoxSequencer
 * @since 0.1.0
 */
export default class MessageBoxSequencer extends BaseObject {
	private readonly _dialogId: string;
	private _messageQueue: QueuedMessage[] = [];
	private _currentDialog: Dialog | null = null;
	private _currentEntry: Pick<QueuedMessage, "options" | "resolve"> | null = null;
	private _draining = false;
	private _destroyed = false;

	constructor() {
		super();
		this._dialogId = `__MessageBoxSequencer-${uid()}`;
	}

	/**
	 * Shows a message or queues it if another MessageBox is already open.
	 * Messages are displayed in FIFO order, one at a time.
	 *
	 * Calls after {@link destroy} no-op and resolve to `null` so a late callback
	 * (a resolved promise, a delayed timer, an FLP cross-app intent firing after
	 * `Component.exit`) cannot pop a stray dialog from a torn-down sequencer.
	 *
	 * @param message - The message text to display
	 * @param options - Optional MessageBox.show() options (icon, title, actions, etc.)
	 * @returns Promise resolving with the selected action string, or `null` on dismiss / clear / destroy
	 */
	public handleMessage(message: string, options?: MessageBoxOptions): Promise<string | null> {
		if (this._destroyed) return Promise.resolve(null);
		if (this._currentDialog?.isDestroyed()) {
			this._currentDialog = null;
			const dangling = this._currentEntry;
			this._currentEntry = null;
			if (dangling) {
				this._settleEntry(dangling, null);
			}
			if (this._destroyed) return Promise.resolve(null);
		}
		const { promise, resolve } = Promise.withResolvers<string | null>();
		const entry: QueuedMessage = {
			message,
			options: options ? { ...options } : undefined,
			resolve,
		};
		this._messageQueue.push(entry);
		if (!this._currentDialog && !this._draining) {
			this._showAndAttach(this._messageQueue.shift()!);
		}
		return promise;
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
	 * Drops every queued message without dequeuing them, settling their
	 * `onClose` callbacks and returned Promises with `null`. The
	 * currently-displayed dialog (if any) stays open. Useful for
	 * navigation-flush scenarios.
	 */
	public clear(): void {
		const dropped = this._messageQueue;
		this._messageQueue = [];
		for (const entry of dropped) {
			this._settleEntry(entry, null);
		}
	}

	private _settleEntry(
		entry: Pick<QueuedMessage, "options" | "resolve">,
		action: string | null,
	): void {
		try {
			const result: unknown = entry.options?.onClose?.(action);
			if (typeof (result as PromiseLike<unknown> | null | undefined)?.then === "function") {
				(result as PromiseLike<unknown>).then(undefined, (error: unknown) => {
					if (!this._destroyed) {
						logger.error("MessageBoxSequencer: onClose rejected", String(error));
					}
				});
			}
		} catch (error) {
			logger.error("MessageBoxSequencer: onClose threw", String(error));
		}
		entry.resolve?.(action);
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
	private _showAndAttach(entry: QueuedMessage): void {
		this._draining = true;
		try {
			let current = entry;
			for (;;) {
				if (this._tryShow(current)) return;
				if (this._destroyed || this._currentDialog) return;
				const next = this._messageQueue.shift();
				if (!next) return;
				current = next;
			}
		} finally {
			this._draining = false;
		}
	}

	private _tryShow(entry: QueuedMessage): boolean {
		const { message, options } = entry;
		if (options?.id !== undefined && options.id !== this._dialogId) {
			logger.warning(
				"MessageBoxSequencer.handleMessage: caller-provided 'id' was overridden by the sequencer's scoped id; pass options without 'id' to silence this warning.",
			);
		}
		this._currentEntry = entry;
		try {
			MessageBox.show(message, {
				...options,
				id: this._dialogId,
				// MessageBox runs onClose before destroying the dialog; a throw would skip afterClose and stall the queue.
				onClose: (action: string | null) => {
					if (this._destroyed || this._currentEntry !== entry) return;
					this._currentEntry = null;
					this._settleEntry(entry, action);
				},
			});
		} catch (error) {
			logger.error("MessageBoxSequencer: MessageBox.show threw", String(error));
			this._currentDialog = null;
			// MessageBox.show registers the Dialog under `_dialogId` before calling
			// `addDependent` / `open()`; destroy any leftover instance so subsequent
			// calls do not fail with "adding element with duplicate id".
			Element.getElementById(this._dialogId)?.destroy();
			if (this._currentEntry === entry) {
				this._currentEntry = null;
				this._settleEntry(entry, null);
			}
			return false;
		}
		this._currentDialog = this._getDialogInstance() ?? null;
		if (!this._currentDialog) {
			logger.warning(
				"MessageBoxSequencer: MessageBox.show did not register an open dialog; settling entry with null.",
			);
			if (this._currentEntry === entry) {
				this._currentEntry = null;
				this._settleEntry(entry, null);
			}
			return false;
		}
		this._currentDialog.attachAfterClose(this._afterCloseHandler, this);
		return true;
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
			this._showAndAttach(next);
		}
	}

	/**
	 * Detaches the active dialog's close listener, closes the in-flight
	 * dialog so an FLP app-close does not strand it on screen, settles the
	 * active and queued entries with `null`, and destroys the base object.
	 *
	 * The active dialog is closed (not destroyed directly) so `sap.m.MessageBox`'s
	 * own onclose handler still runs and destroys the dialog itself. The
	 * sequencer's afterClose listener is detached first to prevent it
	 * dequeuing a follow-up message into the about-to-die sequencer.
	 */
	public override destroy(): void {
		this._destroyed = true;
		const active = this._currentEntry;
		this._currentEntry = null;
		const queued = this._messageQueue;
		this._messageQueue = [];

		if (this._currentDialog) {
			const dialog = this._currentDialog;
			this._currentDialog = null;
			if (!dialog.isDestroyed()) {
				dialog.detachAfterClose(this._afterCloseHandler, this);
				dialog.close();
			}
		}
		if (active) {
			this._settleEntry(active, null);
		}
		for (const entry of queued) {
			this._settleEntry(entry, null);
		}
		super.destroy();
	}
}
