> [Docs](../README.md) › Modules › `messageBoxSequencer`

# messageBoxSequencer

> Narrative guide below. Full generated API reference: [`MessageBoxSequencer`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/messageBoxSequencer/MessageBoxSequencer). For consumer recipes (batched queueing with a template, single-message queueing, per-box `MessageBox` options override) see [Recipes: messageBoxSequencer](../recipes/message-box-sequencer.md).

Ensures `MessageBox` dialogs are shown one at a time in FIFO order. Tracking is per-instance: while a MessageBox opened through this sequencer is still open, subsequent `handleMessage` calls are queued and shown one by one as each box closes. MessageBoxes opened elsewhere (`MessageBox.*` directly, `MessageHandler`, or another `MessageBoxSequencer` instance) are not tracked.

```ts
import MessageBox from "sap/m/MessageBox";
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

// In Component.init()
this.messageBoxSequencer = new MessageBoxSequencer();

// Usage: calls arriving while a box is open get queued
this.messageBoxSequencer.handleMessage("First message");
this.messageBoxSequencer.handleMessage("Second message"); // shown after first is closed
this.messageBoxSequencer.handleMessage("Third message", { icon: MessageBox.Icon.WARNING });

// In Component.exit()
this.messageBoxSequencer.destroy();
```

`handleMessage()` returns a `Promise<string | null>` resolving with the chosen `MessageBox` action (or `null` on dismiss, `clear()`, `destroy()`, synchronous `MessageBox.show()` throw, or post-`destroy()` calls). An optional `onClose(action)` in `MessageBoxSequencerOptions` receives the same value — except for calls made after `destroy()`, which resolve to `null` immediately without invoking `options.onClose`.

- **`options.id`:** Omitted from `MessageBoxSequencerOptions` because the sequencer assigns its own instance-scoped ID; passing `id` at runtime (e.g. from untyped JS) logs a warning and is overridden.
- **`closeOnNavigation`:** `sap.m.MessageBox` defaults `closeOnNavigation` to `true`, so a route change closes the active box and fires `afterClose`, which pops the next queued box unless you call `clear()` first.
- **`getQueueDepth()` timing:** Returns the number of waiting messages (excluding the one on screen). Because `sap.m.MessageBox` invokes `onClose` before `afterClose` dequeues the next message, reading `getQueueDepth()` synchronously inside `onClose` still includes the next waiting message; read it after `await handleMessage(...)` (or in a subsequent tick) to observe the post-dequeue count.
- **Synchronous `MessageBox.show()` failure:** If `MessageBox.show()` throws synchronously (or fails to register an open dialog), the failed entry settles with `null` (both `onClose(null)` and Promise resolution) and the sequencer continues draining the queue.
- **External dialog destruction (`dependentOn`):** If the active dialog is destroyed externally (for example because a `dependentOn` owner was destroyed), the next `handleMessage()` call detects the destroyed dialog, settles the dangling entry with `null`, and opens the new message without stalling the queue.
- **State inspection & teardown:** `isOpen()` reports whether a live sequencer-owned dialog is currently open; `isDestroyed()` reports whether `destroy()` has been called. `clear()` drops and settles the queue with `null` while leaving the open box alone. `destroy()` closes the open box and settles both active and queued entries with `null`.
