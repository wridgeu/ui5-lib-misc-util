> [Docs](../README.md) › [Recipes](README.md) › `messageBoxSequencer`

# messageBoxSequencer

`MessageBoxSequencer` serializes `MessageBox` calls so a second call arriving while a box is open gets queued and shown after the first closes. The demo exercises batched queuing with a template (`Message #index`), a hardcoded three-message queue, per-call options, and timed `clear()` / `destroy()` runs.

**Demo view:** [`view/MessageBoxSequencer.view.xml`](../../packages/demo-app/webapp/view/MessageBoxSequencer.view.xml) · [`controller/MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts)

**Lib reference:** [messageBoxSequencer](../modules/message-box-sequencer.md)

## Recipe: queue N messages with a template

`handleMessage(text, options?)` is the only call you need. `getQueueDepth()` returns the number of messages waiting behind the open box; the controller copies it into a `/queueDepth` model field after enqueuing and again from a deferred `onClose` (`buildOptions()`), because `MessageBox` runs `onClose` before the sequencer's `afterClose` dequeues the next message.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-batch

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: queue a single templated message

Same API, one call. Useful when the queue is driven by events arriving over time (save-flow warnings, notifications) rather than a batch.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-single

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: per-call options

The second `handleMessage` argument is the `MessageBox.show` options object, minus `id` (the sequencer owns it). The demo always sets a `title`, falling back to the type name when the title field is blank, because `MessageBox.show` without a title renders an empty header bar. A `QUESTION` box gets OK and Cancel: `MessageBox.show` defaults to OK only, which leaves nothing to decide.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-options

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: drop the waiting messages with `clear()` or `destroy()`

`clear()` drops every waiting message and keeps the open box; `destroy()` also closes the open box. Both settle each dropped entry's `onClose` with `null`, the same action as Escape, so an `onClose` that logs closes cannot tell the two apart. The demo raises a flag around the call and skips logging in `onClose` while it is set, then writes one summary line. The open box blocks the page, so the demo runs both from a timer; `destroy()` runs on a private instance, since destroying the component's sequencer would break the rest of the app.

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-clear

<<< ../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#doc:sequencer-destroy

See: [`MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Known gotchas

- `handleMessage(text, options?)` accepts the second `MessageBox` options argument, so you can set `icon: MessageBox.Icon.WARNING` and other per-box overrides. Defaults match `MessageBox.show`.
- The sequencer takes plain strings, not i18n keys. Resolve first, pass the resolved string.
