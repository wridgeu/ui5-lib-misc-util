# `ui5/misc/util/messageBoxSequencer/MessageBoxSequencer`

Source: [`packages/lib/src/messageBoxSequencer/MessageBoxSequencer.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/messageBoxSequencer/MessageBoxSequencer.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/messageBoxSequencer/MessageBoxSequencer)

```ts
import MessageBoxSequencer, {
	type MessageBoxSequencerOptions
} from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";
```

#### `MessageBoxSequencer` (class, default export, @since 0.1.0)

Ensures MessageBox dialogs are shown sequentially in FIFO order. When a MessageBox opened through this sequencer instance is already open, subsequent calls are queued and shown one at a time as each is closed. Tracking is per-instance: MessageBoxes opened directly via `MessageBox.*`, through `MessageHandler`, or through another `MessageBoxSequencer` instance are not tracked.

Extends: `sap.ui.base.Object`

Constructor: `new MessageBoxSequencer(): MessageBoxSequencer`

Methods:

- `handleMessage(message: string, options?: MessageBoxSequencerOptions | undefined): Promise<string | null>` — Shows a message or queues it if another MessageBox from this sequencer instance is already open. Messages are displayed in FIFO order, one at a time.
  - `message`: - The message text to display
  - `options`: - Optional MessageBox.show() options (icon, title, actions, etc.)
  - Returns: Promise resolving with the selected action string, or `null` on dismiss / clear / destroy / show failure
- `getQueueDepth(): number` — Returns the count of queued messages waiting to display. Excludes the currently-displayed message. Useful for rendering a queue-depth badge without consumer-side bookkeeping.
  - Returns: Number of messages currently waiting in the queue
- `isOpen(): boolean` — Returns whether this sequencer currently has a live (non-destroyed) MessageBox dialog open.
  - Returns: `true` if a sequencer-owned dialog is currently open
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this sequencer.
  - Returns: `true` once `destroy()` was called
- `clear(): void` — Drops every queued message without dequeuing them, settling their `onClose` callbacks and returned Promises with `null`. The currently-displayed dialog (if any) stays open. Useful for navigation-flush scenarios.
- `destroy(): void` — Detaches the active dialog's close listener, closes the in-flight dialog so an FLP app-close does not strand it on screen, settles the active and queued entries with `null`, and destroys the base object.

#### `MessageBoxSequencerOptions` (type, named export, type-only import, @since 0.1.0)

Options accepted by `MessageBoxSequencer.handleMessage`.

```ts
type MessageBoxSequencerOptions = Omit<
	NonNullable<Parameters<typeof MessageBox.show>[1]>,
	"id" | "onClose"
> & {
	/** Receives the chosen action or `null` on cancellation. A returned promise does not delay the queue. */
	onClose?: (action: string | null) => void | Promise<void>;
};
```
