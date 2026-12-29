# `ui5/misc/util/actions/ActionState`

Source: [`packages/lib/src/actions/ActionState.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/actions/ActionState.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/actions/ActionState)

```ts
import ActionState, {
	type ActionMessageType,
	type ActionStateOptions,
	type ActionStatus,
	all,
	type Availability,
	disabled,
	/* ... */
} from "ui5/misc/util/actions/ActionState";
```

#### `ActionState<S extends object, A extends string>` (class, default export, @since 0.1.0)

Derives action availability from state and runs every action through `execute`.

Extends: `sap.ui.base.Object`

Constructor: `new ActionState<S extends object, A extends string>(settings: ActionStateOptions<S, A>): ActionState<S, A>`

Creates a new `ActionState` instance, snapshots `rules`, `handlers`, and `explainWhenDisabled`, initializes the OneWay view model, and runs the initial rule evaluation.

- `settings`: - State, rules, handlers, and optional i18n/queue settings.
- Throws: When an action id is reserved (`"busy"`, `"running"`, `"message"`, `"messageType"`), empty, contains `"/"`, or has no own function handler.

Methods:

- `getModel(): JSONModel` — The read-only view model (OneWay by default); set it on the view as the `actions` model.
- `getState(): Readonly<S>` — Returns the current state snapshot (read-only).
- `setState(patch: Partial<S>): void` — Merges a partial state (shallow, like React's `setState`) and always re-evaluates every rule, even when no top-level property changed. When a value actually changes (`Object.is`), clears `/message` if it holds a disabled reason (stale now); a `setMessage()` text or handler error stays until the next action starts. Resending unchanged values (a push, a poll) keeps the reason; mutating a nested object in place keeps the same reference, so a stale disabled reason in `/message` is not cleared — pass a new object reference when nested fields change.
- `getAvailability(id: A): Availability` — Evaluates and returns the current availability of one action.
  - `id`: - Action id defined in `rules`.
  - Throws: When `id` is not an own key of `rules`.
- `execute(id: A, arg?: unknown): Promise<ExecuteResult>` — The single entry point for every trigger of an action. Serializes: an action pressed while another one runs waits for it and is then decided on the state the first one left. Never rejects: a disabled action, a throwing handler and a programming error (unknown id, throwing rule) all end up in `/message`, and the queue keeps running. Resolves with the result, for callers that act on it.
- `setMessage(text: string, type: ActionMessageType): void` — Writes `/message` and `/messageType`, e.g. a confirmation (`"Success"`) or a warning. Passing `""` clears `/message` and forces `/messageType` to `"Information"` (regardless of `type`). The message is cleared automatically when the next queued action starts running its handler. For a failed request, let the handler throw and map the text with `getErrorText` instead: a handler that catches and calls `setMessage` resolves, so `execute` reports `"executed"`.
- `refresh(): void` — Re-evaluates without a state change, e.g. once the i18n bundle behind `getText` has loaded. A `/message` already shown keeps its text.
- `isDestroyed(): boolean` — Returns `true` after `destroy` has been called.
- `destroy(): void` — Destroys the internal view model and marks this instance destroyed. Subsequent `setState`, `setMessage`, and `refresh` calls become no-ops, and `execute` resolves `"dropped"` immediately.

#### `ActionMessageType` (type, named export, type-only import, @since 0.1.0)

The `/messageType` values; bind a `MessageStrip`'s `type` to it. `"Information"` while `/message` is empty, because `MessageStrip` does not support `"None"`.

Values: `Information`, `Success`, `Warning`, `Error`

#### `ActionStateOptions<S extends object, A extends string>` (type, named export, type-only import, @since 0.1.0)

Configuration options for `ActionState`.

```ts
type ActionStateOptions<S extends object, A extends string> = {
	/** Initial state. Copied; later changes go through `setState`. */
	state: S;
	/** One rule per action id. */
	rules: Record<A, Rule<S>>;
	/**
	 * One handler per action id; it receives the argument passed to `execute`. Return a
	 * Promise to keep the next queued action waiting for it. It must settle: never await
	 * another `execute` or anything only a later trigger settles, and time out calls that can
	 * hang. A handler that never settles blocks every action of this instance.
	 */
	handlers: Record<A, (arg?: unknown) => unknown>;
	/**
	 * Actions that stay pressable while disabled, so a press shows the reason instead of
	 * doing nothing. Use it where the user might not know how to enable a disabled control,
	 * typically finalizing actions such as Close or Post. Has no effect on `"hidden"`
	 * actions (`visible` and `enabled` remain `false`). When `dropWhileBusy: true`,
	 * presses while busy resolve `"dropped"` before rules run, without showing the
	 * disabled reason.
	 */
	explainWhenDisabled?: readonly NoInfer<A>[];
	/**
	 * The reason key (looked up through `getText` or `i18n`) a press on a hidden action
	 * shows. Passing `""` falls back to the library default ("This action is not
	 * available here.").
	 */
	hiddenReason?: string;
	/**
	 * Synchronous i18n lookup for reason keys, typically `(key) => bundle.getText(key)`.
	 * Without it (and without `i18n`) the key itself is shown; if it throws, the key is
	 * shown and the error logged. Takes precedence over `i18n` when both are provided.
	 */
	getText?: (key: string) => string;
	/**
	 * Optional UI5 `ResourceModel`, `ResourceBundle`, or `Promise<ResourceBundle>` used
	 * to translate reason keys without manual async bundle caching and `refresh()`
	 * boilerplate. When a `ResourceModel` or `Promise<ResourceBundle>` resolves
	 * asynchronously, the view model is automatically refreshed once loaded (unless
	 * already destroyed); an already-shown `/message` is not re-translated. Ignored if
	 * `getText` is also provided.
	 */
	i18n?: ResourceModel | ResourceBundle | Promise<ResourceBundle>;
	/**
	 * When `true`, any action calls already queued behind a failing action are dropped
	 * (resolving `"dropped"` without running their handlers or overwriting the error
	 * `/message`). Subsequent calls made after the failure run normally. Has no effect
	 * when `dropWhileBusy: true` (nothing ever queues; logs a warning in the constructor).
	 * Defaults to `false`.
	 */
	clearQueueOnError?: boolean;
	/**
	 * When `true`, calling `execute()` while another action is already running or queued
	 * immediately resolves `"dropped"` before rules run, without queueing the call or
	 * overwriting `/message` (including for `explainWhenDisabled` actions, which will not
	 * show their disabled reason while busy). Useful on packstations where rapid scans
	 * should not queue behind an in-flight OData request. Makes `clearQueueOnError: true`
	 * a no-op and also drops un-awaited `execute()` calls triggered from inside a running
	 * handler. Defaults to `false`.
	 */
	dropWhileBusy?: boolean;
	/**
	 * The `/message` text for a failed handler. Default: the error's `message`, or the
	 * library's "The action failed." when it has none (`reject()` without a reason). The V2
	 * ODataModel's `error` callback (and so ODataV2ModelPromisifier's rejection) carries the
	 * generic "HTTP request failed" and keeps the server text in `responseText`, so map it
	 * here. Return `""` when the error is already shown elsewhere, e.g. the OData models'
	 * server messages in `Messaging`, and `undefined` to keep the default. Runs only for
	 * errors thrown/rejected by action handlers; internal programming errors outside
	 * handlers (such as an unknown action id or a throwing rule) bypass `getErrorText` and
	 * write the library's generic `ACTIONS_FAILED` message instead.
	 */
	getErrorText?: (error: unknown, id: NoInfer<A>) => string | undefined;
};
```

#### `ActionStatus` (type, named export, type-only import, @since 0.1.0)

What the view model holds per action id.

```ts
type ActionStatus = {
	/**
	 * Whether the bound control is enabled. Also `true` for actions listed in
	 * `explainWhenDisabled` while their rule returns `{ disabled: reason }`
	 * (in which case `reason` is still populated).
	 */
	enabled: boolean;
	/** False when the rule hides this action. Disabled actions remain visible. */
	visible: boolean;
	/**
	 * Translated reason while the action's rule returns `{ disabled: reason }`
	 * (populated even when `enabled` is `true` for `explainWhenDisabled`
	 * actions), else `""`.
	 */
	reason: string;
};
```

#### `all` (function, named export, @since 0.1.0)

Combines rules; the most restrictive result wins (`hidden` over `disabled` over `enabled`). Between two `disabled` results the first rule's reason wins, so list the precondition the user has to fix first.

Signature: `all<S>(...rules: Rule<S>[]): Rule<S>`

#### `Availability` (type, named export, type-only import, @since 0.1.0)

Whether an action is available, as one rule decides it.

```ts
type Availability =
	| "enabled"
	| "hidden"
	| {
			/** i18n key explaining why this visible action is unavailable. */
			disabled: string;
	  };
```

#### `disabled` (function, named export, @since 0.1.0)

Not available right now, with an i18n reason key.

Signature: `disabled(reason: string): Availability`

#### `enabled` (function, named export, @since 0.1.0)

Always available. Neutral element for `all`.

Signature: `enabled(): Availability`

#### `ExecuteResult` (type, named export, type-only import, @since 0.1.0)

What `execute` did: ran the handler (`"executed"`), was blocked by its rule (`"blocked"`), failed (`"failed"`), or was dropped without running or writing `/message` (`"dropped"` — after `destroy()`, by `dropWhileBusy`, or by `clearQueueOnError`).

Values: `executed`, `blocked`, `failed`, `dropped`

#### `hidden` (function, named export, @since 0.1.0)

Not part of this scenario; for state that is fixed for the session.

Signature: `hidden(): Availability`

#### `Rule<S>` (type, named export, type-only import, @since 0.1.0)

A pure function from state to availability. No UI5 access, no side effects.

```ts
type Rule<S> = (state: Readonly<S>) => Availability;
```
