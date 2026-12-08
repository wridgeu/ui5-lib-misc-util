> [Docs](../README.md) › [Recipes](README.md) › `messageBoxSequencer`

# messageBoxSequencer

`MessageBoxSequencer` serializes `MessageBox` calls. If a second call arrives while a box is open, the sequencer queues it and shows it after the first box closes. The demo tests batched queuing with a template (`Message #index`), a fixed three-message queue, per-call options, and timed `clear()` and `destroy()` runs.

**Demo view:** [`view/MessageBoxSequencer.view.xml`](../../packages/demo-app/webapp/view/MessageBoxSequencer.view.xml) · [`controller/MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts)

**Lib reference:** [messageBoxSequencer](../modules/message-box-sequencer.md)

## Recipe: queue N messages with a template

`handleMessage(text, options?)` is the only method you need. `getQueueDepth()` returns how many messages wait behind the open box. The controller copies that count into `/queueDepth` after enqueuing and again inside a deferred `onClose` (`buildOptions()`). Deferring is necessary because `MessageBox` runs `onClose` before the sequencer's `afterClose` dequeues the next message.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-batch

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: queue a single templated message

Use the same API for a single call. This fits events that arrive over time (such as save-flow warnings or notifications) rather than a batch.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-single

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: per-call options

The second argument to `handleMessage` is the `MessageBox.show` options object, without `id` (which the sequencer owns). Always pass a `title`, falling back to the type name when blank, because `MessageBox.show` renders an empty header bar without one. For a `QUESTION` box, pass OK and Cancel explicitly because `MessageBox.show` defaults to OK only.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-options

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: drop the waiting messages with `clear()` or `destroy()`

`clear()` drops every waiting message and keeps the open box. `destroy()` drops waiting messages and closes the open box. Both invoke each dropped entry's `onClose` with `null` (the same value as Escape), so `onClose` cannot distinguish them. The demo sets a flag around the call to suppress per-item logging in `onClose`, then logs one summary line. Because the open box blocks the page, the demo triggers both from a timer. It runs `destroy()` on a private instance so the component's shared sequencer stays usable.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-clear

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-destroy

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Known gotchas

- **Per-box `MessageBox` options.** `handleMessage(text, options?)` forwards the second `MessageBox` options argument, so you can pass `icon: MessageBox.Icon.WARNING` and other overrides; defaults match `MessageBox.show`.
- **Plain strings only.** The sequencer takes resolved strings, not i18n keys. Resolve keys from your resource bundle before calling `handleMessage`.
