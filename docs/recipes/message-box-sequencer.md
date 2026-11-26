> [Docs](../README.md) › [Recipes](README.md) › `messageBoxSequencer`

# messageBoxSequencer

`MessageBoxSequencer` serializes `MessageBox` calls so a second call arriving while a box is open gets queued and shown after the first closes. The demo exercises batched queuing with a template (`Message #index`) and a hardcoded three-message queue.

**Demo view:** [`view/MessageBoxSequencer.view.xml`](../../packages/demo-app/webapp/view/MessageBoxSequencer.view.xml) · [`controller/MessageBoxSequencer.controller.ts`](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts)

**Lib reference:** [messageBoxSequencer](../modules/message-box-sequencer.md)

## Recipe: queue N messages with a template

`handleMessage(text, options?)` is the only call you need. `getQueueDepth()` returns the number of messages waiting behind the open box; the controller copies it into a `/queueDepth` model field after enqueuing and again from a deferred `onClose` (`buildOptions()`), because `MessageBox` runs `onClose` before the sequencer's `afterClose` dequeues the next message.

```typescript
for (let i = 1; i <= count; i++) {
	seq.handleMessage(template.replaceAll("#index", String(i)), this.buildOptions());
}

this.refreshQueueDepth();
```

See: [`MessageBoxSequencer.controller.ts` lines 94-105](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#L94-L105).

## Recipe: queue a single templated message

Same API, one call. Useful when the queue is driven by events arriving over time (save-flow warnings, notifications) rather than a batch.

```typescript
const message = template.replaceAll("#index", "1");
const seq = this.getOwnerComponent().getMessageBoxSequencer();

seq.handleMessage(message, this.buildOptions());
this.refreshQueueDepth();
```

See: [`MessageBoxSequencer.controller.ts` lines 112-116](../../packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts#L112-L116).

## Known gotchas

- `handleMessage(text, options?)` accepts the second `MessageBox` options argument, so you can set `icon: MessageBox.Icon.WARNING` and other per-box overrides. Defaults match `MessageBox.show`.
- The sequencer takes plain strings, not i18n keys. Resolve first, pass the resolved string.
