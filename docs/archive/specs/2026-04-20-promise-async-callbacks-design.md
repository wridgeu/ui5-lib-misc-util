---
status: implemented
date: 2026-04-20
issue: 65
note: Promise/async callback support shipped across MessageHandler, DialogManager, and MessageBoxSequencer (multi-commit landing in main). Spec retained as historical context.
---

# Promise / async support for fire-and-forget callbacks

Issue: #65

## Problem

Several `MessageHandler` options accept consumer callbacks that are today synchronous by contract and by runtime behavior. When a JS consumer accidentally writes `async dispatcher` or `async onClose`, the returned Promise is silently ignored: any rejection surfaces as an `unhandledrejection` instead of flowing through the library's logger. TypeScript catches the footgun at compile time, but JS-only consumers get no feedback.

For the two fire-and-forget callback groups (`dispatcher`, `onClose` on `IMessageViewOptions`, `onClose` on `IConfirmOptions`), async is a legitimate and common pattern (routing through a `DialogManager.open` Promise, awaiting a router navigation, persisting a read state, issuing a confirmed OData call). The library never needs the return value, so allowing a Promise costs nothing at the call site and removes the need for consumers to wrap their async code in defensive IIFEs.

For the sync-required callback group (`filter`, `transform`, `dropFilter`), the call site is a synchronous UI5 event handler or a synchronous iteration. Allowing async here would cascade into the UI5 event contract. That group stays strictly synchronous; it is explicitly out of scope for this change.

## Scope

In scope:

1. Widen the return types of `IAttachOptions.dispatcher`, `IMessageViewOptions.onClose`, and `IConfirmOptions.onClose` to `void | Promise<void>`.
2. At each of the three call sites inside `MessageHandler`, detect a returned Promise and attach `.catch(Log.error)` so rejections land in the UI5 logger under the existing `LOG_COMPONENT`.
3. Update the JSDoc on the three widened callbacks and add one short paragraph in `packages/lib/README.md` documenting the async support.
4. Add QUnit tests that cover async-resolve, async-reject, sync-throw-still-propagates, and sync-untouched baselines.

Out of scope:

- No changes to `filter`, `transform`, or `dropFilter`. They stay strictly sync.
- No runtime Promise-detection warning for the sync-required callbacks. TypeScript already enforces the contract; JS-only footguns are not addressed in this pass.
- No `await` on the library side. Call sites stay synchronous.
- No microtask deferral (`Promise.resolve().then(() => cb())`). Current sync-throw behavior through UI5's event machinery is preserved verbatim.
- No new integration docs, no demo-app changes, no changelog entry.

## Design

### Type surface (`packages/lib/src/messaging/types.ts`)

Three edits. Each widens a fire-and-forget callback return type and adds one line of JSDoc.

```ts
// IAttachOptions
dispatcher?: (messages: Message[]) => void | Promise<void>;

// IMessageViewOptions
onClose?: (closedByUser: boolean) => void | Promise<void>;

// IConfirmOptions
onClose: (selectedIndex: number) => void | Promise<void>;
```

JSDoc addition (same text on all three, adapted per parameter list):

> May return a Promise; rejections are logged via `Log.error` and otherwise ignored. The library does not await.

### Runtime behavior (`packages/lib/src/messaging/MessageHandler.ts`)

Three inline call-site edits. Each one follows the same shape: detect a Promise return, attach `.catch` with a site-specific log message and the shared `LOG_COMPONENT`.

Site 1 is `_onMessageChange`, around line 618, the dispatcher branch.

```ts
if (options.dispatcher) {
	const result = options.dispatcher(displayable);
	if (result instanceof Promise) {
		result.catch((error: unknown) => {
			Log.error(
				"dispatcher callback rejected",
				error instanceof Error ? error.message : String(error),
				LOG_COMPONENT,
			);
		});
	}
	return;
}
```

Site 2 is `showMessageView` in the `afterClose` handler, around line 748, inside the existing `!this._destroyed` guard.

```ts
if (!this._destroyed) {
	const result = options?.onClose?.(closedByUser);
	if (result instanceof Promise) {
		result.catch((error: unknown) => {
			Log.error(
				"showMessageView onClose callback rejected",
				error instanceof Error ? error.message : String(error),
				LOG_COMPONENT,
			);
		});
	}
}
```

Site 3 is `confirm`, around line 519, inside the `MessageBox.show` `onClose`.

```ts
onClose: (selectedAction: string) => {
	const index = resolvedActions.indexOf(selectedAction);
	const result = options.onClose(index);
	if (result instanceof Promise) {
		result.catch((error: unknown) => {
			Log.error(
				"confirm onClose callback rejected",
				error instanceof Error ? error.message : String(error),
				LOG_COMPONENT,
			);
		});
	}
};
```

Invariants preserved across all three sites:

- Sync consumers: `result` is `undefined`, `instanceof Promise` is false, the new branch is skipped. Zero behavioral change.
- Sync throws: the `.catch` does not wrap the call itself, only the returned Promise. Sync throws from a sync consumer callback continue to propagate into UI5's event machinery exactly as today.
- Destroyed-guard: `showMessageView`'s existing `!this._destroyed` check is untouched. A late-resolving consumer Promise that logs after destroy is fine because `Log.error` does not reach back into the destroyed component.

### Documentation

`packages/lib/README.md`, messaging section. One paragraph added alongside the existing callback-contract note:

> **Async callbacks.** `dispatcher`, `showMessageView`'s `onClose`, and `confirm`'s `onClose` accept `void | Promise<void>`. Returning a Promise is supported; rejections are captured and logged. The library does not await these callbacks; they remain fire-and-forget. `filter`, `transform`, and `dropFilter` stay strictly synchronous; returning a Promise from them is a type error and, in untyped JS, silently treated as "allow".

No new design doc beyond this spec. No integration-guide entry. No demo-app update.

## Tests

All additions live in `packages/lib/test/qunit/messaging/MessageHandler.qunit.ts` and reuse the existing `Log.error` stubbing pattern.

1. `dispatcher, async resolves`. Attach a model, fire `messageChange`, provide `dispatcher: async (msgs) => { /* record */ }`. Assert dispatcher ran, no `Log.error` call.
2. `dispatcher, async rejects`. Dispatcher returns a rejected Promise. Flush microtasks (`await Promise.resolve()` twice). Assert `Log.error` called once with message `"dispatcher callback rejected"` and the site's `LOG_COMPONENT`.
3. `showMessageView onClose, async rejects`. Open `showMessageView`, trigger close, `onClose: async () => { throw new Error("boom"); }`. Assert `Log.error` called with `"showMessageView onClose callback rejected"`.
4. `confirm onClose, async rejects`. Call `confirm({ ..., onClose: async () => { throw ... } })`, simulate MessageBox action click, flush microtasks, assert `Log.error` with `"confirm onClose callback rejected"`.
5. `dispatcher, sync throw still propagates`. Regression guard: a sync-throwing dispatcher is not swallowed by the new `.catch`. Simulate the throw and assert UI5's event-handler path sees it unchanged.
6. `sync consumers untouched`. Baseline regression: sync `dispatcher`, `showMessageView` `onClose`, and `confirm` `onClose` return `undefined`. No `Log.error` call; no Promise machinery is invoked.

No new test harness; no changes to `wdio-qunit.conf.ts` or `testsuite.qunit.ts`.

## Non-goals

- Async support for `filter`, `transform`, `dropFilter`. The call site is sync; revisiting is a separate issue.
- Runtime Promise-detection warning on sync-required callbacks. TypeScript enforces the contract. Adding an `instanceof Promise` check in a hot drag-over loop is overhead for a footgun the type system already blocks.
- `EventProvider` conversion, preventability events, `messageItemFactory`, `dialogFactory`. Tracked under #60.

## Rollout

Purely additive type widening plus defensive `.catch` at three call sites. No API break. No consumer migration required. Ships as one PR on a single branch.

## Files touched

- `packages/lib/src/messaging/types.ts`: three callback return-type widenings plus matching JSDoc.
- `packages/lib/src/messaging/MessageHandler.ts`: three inline `.catch` additions.
- `packages/lib/README.md`: one-paragraph note in the messaging section.
- `packages/lib/test/qunit/messaging/MessageHandler.qunit.ts`: six new QUnit cases.
