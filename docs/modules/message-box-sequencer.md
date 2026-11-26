> [Docs](../README.md) › Modules › `messageBoxSequencer`

# messageBoxSequencer

> API reference below. For consumer recipes (batched queueing with a template, single-message queueing, per-box `MessageBox` options override) see [Recipes: messageBoxSequencer](../recipes/message-box-sequencer.md).

Ensures `MessageBox` dialogs are shown one at a time in FIFO order. While a MessageBox opened through this sequencer is still open, subsequent `handleMessage` calls are queued and shown one by one as each box closes. MessageBoxes opened elsewhere (`MessageBox.*` directly, `MessageHandler`) are not tracked.

```typescript
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

// In Component.init()
this.messageBoxSequencer = new MessageBoxSequencer();

// Usage: calls arriving while a box is open get queued
this.messageBoxSequencer.handleMessage("First message");
this.messageBoxSequencer.handleMessage("Second message"); // shown after first is closed
this.messageBoxSequencer.handleMessage("Third message", { icon: MessageBox.Icon.WARNING });
```

Results are per call: pass `onClose(action)` in each call's options. `getQueueDepth()` returns the number of waiting messages (excluding the one on screen), and `clear()` drops the queue while leaving the open box alone. `destroy()` closes the open box and discards the queue; `handleMessage` calls after it are no-ops.
