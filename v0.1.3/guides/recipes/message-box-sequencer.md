# messageBoxSequencer

`MessageBoxSequencer` serializes `MessageBox` calls. If a second call arrives while a box is open, the sequencer queues it and shows it after the first box closes. The demo tests batched queuing with a template (`Message #index`), a fixed three-message queue, per-call options, and timed `clear()` and `destroy()` runs.

**Demo view:** [`view/MessageBoxSequencer.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/MessageBoxSequencer.view.xml) · [`controller/MessageBoxSequencer.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts)

**Lib reference:** [messageBoxSequencer](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/message-box-sequencer.md)

## Recipe: queue N messages with a template

`handleMessage(text, options?)` is the only method you need. `getQueueDepth()` returns how many messages wait behind the open box. The controller copies that count into `/queueDepth` after enqueuing and again inside a deferred `onClose` (`buildOptions()`). Deferring is necessary because `MessageBox` runs `onClose` before the sequencer's `afterClose` dequeues the next message.

```ts
private queueBatch(seq: LibMessageBoxSequencer, count: number, template: string): void {
	for (let i = 1; i <= count; i++) {
		seq.handleMessage(template.replaceAll("#index", String(i)), this.buildOptions());
	}
}
```

See: [`MessageBoxSequencer.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: queue a single templated message

Use the same API for a single call. This fits events that arrive over time (such as save-flow warnings or notifications) rather than a batch.

```ts
const message = template.replaceAll("#index", "1");
const seq = this.getOwnerComponent().getMessageBoxSequencer();

seq.handleMessage(message, this.buildOptions());
this.refreshQueueDepth();
```

See: [`MessageBoxSequencer.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: per-call options

The second argument to `handleMessage` is the `MessageBox.show` options object, without `id` (which the sequencer owns). Always pass a `title`, falling back to the type name when blank, because `MessageBox.show` renders an empty header bar without one. For a `QUESTION` box, pass OK and Cancel explicitly because `MessageBox.show` defaults to OK only.

```ts
private buildOptions(): MessageBoxSequencerOptions {
	const model = this.playground();
	const icon = (model.getProperty("/boxIcon") as string | undefined) || "NONE";
	const title = ((model.getProperty("/boxTitle") as string | undefined) ?? "").trim();
	return {
		...(icon !== "NONE" ? { icon: icon as MessageBoxSequencerOptions["icon"] } : {}),
		// A blank title falls back to the type ("Warning"), so the header is never empty.
		title: title || this.text(`sequencerTitle.${icon}`),
		// A question needs a choice; MessageBox.show defaults to OK only.
		...(icon === "QUESTION"
			? {
					actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
					emphasizedAction: MessageBox.Action.OK,
				}
			: {}),
		onClose: (action) => {
			if (this._dropping || this._lifecycle !== "visible") return;
			this.later(() => {
				this.refreshQueueDepth();
				const depth = this.playground().getProperty("/queueDepth") as number;
				this.logEvent(`Closed (action ${String(action)}), depth now ${depth}`);
			}, 0);
		},
	};
}
```

See: [`MessageBoxSequencer.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Recipe: drop the waiting messages with `clear()` or `destroy()`

`clear()` drops every waiting message and keeps the open box. `destroy()` drops waiting messages and closes the open box. Both invoke each dropped entry's `onClose` with `null` (the same value as Escape), so `onClose` cannot distinguish them. The demo sets a flag around the call to suppress per-item logging in `onClose`, then logs one summary line. Because the open box blocks the page, the demo triggers both from a timer. It runs `destroy()` on a private instance so the component's shared sequencer stays usable.

```ts
const dropped = seq.getQueueDepth();
this.dropping(() => seq.clear());
this.refreshQueueDepth();
```

```ts
const dropped = seq.getQueueDepth();
this.dropping(() => seq.destroy());
```

See: [`MessageBoxSequencer.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/MessageBoxSequencer.controller.ts).

## Known gotchas

- **Per-box `MessageBox` options.** `handleMessage(text, options?)` forwards the second `MessageBox` options argument, so you can pass `icon: MessageBox.Icon.WARNING` and other overrides; defaults match `MessageBox.show`.
- **Plain strings only.** The sequencer takes resolved strings, not i18n keys. Resolve keys from your resource bundle before calling `handleMessage`.
