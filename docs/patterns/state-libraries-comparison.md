# Action state vs. state libraries and UI5's own tools

A companion to [Derived Action State](derived-action-state.md). It compares `ActionState` with general-purpose state libraries (MobX, Redux Toolkit, Zustand, Jotai, Valtio, signals, XState, TanStack Query) and with what UI5 already ships (JSONModel, expression binding, the OData V2 and V4 models, `Messaging`, busy handling). It answers three questions: what each tool solves, when to reach for it in a UI5 app, and how it combines with `ActionState`.

Versions, licenses and sizes were checked on 2026-10-31 against npm and the bundlephobia API. Sizes are the whole main entry, minified and gzipped, so treat them as approximate. UI5 claims were checked in the OpenUI5 1.127 sources.

## Contents

- [The short answer](#the-short-answer)
- [What the problem needs](#what-the-problem-needs)
- [Comparison sheet: state libraries](#comparison-sheet-state-libraries)
- [What UI5 already gives you](#what-ui5-already-gives-you)
- [When to reach for what](#when-to-reach-for-what)
- [Combining them with ActionState](#combining-them-with-actionstate)
- [Sources](#sources)

## The short answer

- **Nothing in the list owns the whole problem.** State libraries derive values well, but none of them explains why an action is unavailable, and only XState (by modelling states), Redux Toolkit (a thunk `condition` that skips the call) and TanStack Query (by opt-in queuing) do anything about a second press while the first runs. UI5 derives values in bindings and the OData models know what the server allows, but no UI5 API checks or serializes a trigger: `sap.m.Button` fires `press` on every tap while it is enabled, and a busy control still takes clicks until its `busyIndicatorDelay` (1000 ms by default) has passed.
- **They are state sources, not replacements.** A MobX store, an XState actor, a TanStack query or an OData context can each feed `setState`. `ActionState` stays the one place that turns the state into availability and reasons, and runs every trigger through `execute()`.
- **Default for a UI5 screen:** a JSONModel for domain or view state, expression bindings for one-off display logic, `ActionState` for actions, and the OData model for server data. Add a library only for a need from [When to reach for what](#when-to-reach-for-what).

## What the problem needs

The availability of an action on a station screen needs five things. The sheets below are scored against them.

| Need                 | Meaning                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| Derived availability | Enabled and visible follow from state; nobody writes them by hand.                                    |
| Reason               | The user can see why an action is disabled.                                                           |
| Single entry point   | Every trigger (button, shortcut, scanner) is checked again when it runs, and triggers do not overlap. |
| Async                | A running action is visible (`busy`), and its failure ends up in front of the user.                   |
| UI5 binding          | Controls bind to it as a `sap.ui.model.Model`, without an adapter to maintain.                        |

## Comparison sheet: state libraries

| Library (version)                                   | Model                                            | Derived availability                                    | Reason                                             | Entry point (second press)                                                                                                                                                                                                                                          | Async                                                | UI5 binding                                                                                               | Size (approx.)                 | License          |
| --------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------ | ---------------- |
| **ActionState** (this library)                      | State in, pure rules, one view model             | Yes: one rule per action                                | Yes: i18n key per rule result, `/message` on press | Yes: queued, re-checked, explained                                                                                                                                                                                                                                  | `/busy`, `/running`, errors to `/message`            | `getModel()` is a JSONModel                                                                               | Part of the library preload    | MIT (this repo)  |
| **MobX** 7.1.3                                      | Observables, lazily cached `computed`            | Yes: a `computed` per action                            | By hand                                            | No; `flow` is cancellable but has no concurrency policy                                                                                                                                                                                                             | `action`/`runInAction` after each `await`, or `flow` | Adapter: [`ui5-mobx`](https://github.com/cpro-js/ui5-mobx) (last push 2023, low activity) or hand-written | 14.7 KB                        | MIT              |
| **mobx-state-tree** 9.0.0                           | Typed tree on MobX, snapshots and patches        | Views (computeds)                                       | By hand                                            | Not documented                                                                                                                                                                                                                                                      | `flow` actions                                       | As MobX                                                                                                   | 22.1 KB + MobX                 | MIT              |
| **Redux Toolkit** 2.13.0                            | One store, memoized selectors (`createSelector`) | Yes: a selector per action                              | By hand                                            | Opt-in: `createAsyncThunk`'s `condition(arg, { getState })` skips the call while your slice marks the previous one as in flight (a flag you set from the thunk's `pending`/`fulfilled`/`rejected` actions); dropped, not queued. RTK Query runs every mutation call | Thunks, RTK Query                                    | Only archived adapters ([`openui5-redux-model`](https://github.com/cevou/openui5-redux-model))            | 13.9 KB                        | MIT              |
| **Zustand** 5.0.16                                  | Small store with `subscribe`                     | Selectors by hand                                       | By hand                                            | No                                                                                                                                                                                                                                                                  | Plain async functions                                | `subscribe` → `JSONModel.setData`                                                                         | 0.5 KB (bundlephobia's figure) | MIT              |
| **Jotai** 3.0.1                                     | Atoms with tracked derived atoms                 | Derived atoms                                           | By hand                                            | No                                                                                                                                                                                                                                                                  | Async atoms (React Suspense oriented)                | None found                                                                                                | 3.2 KB                         | MIT              |
| **Valtio** 2.3.2                                    | Mutable proxy, immutable snapshots               | `derive` is unmaintained ("migrate to valtio-reactive") | By hand                                            | No                                                                                                                                                                                                                                                                  | Mutate the proxy                                     | None found                                                                                                | 2.5 KB                         | MIT              |
| **Preact Signals** (`@preact/signals-core` 1.14.5)  | Push-pull signals, lazy `computed`               | Yes                                                     | By hand                                            | No                                                                                                                                                                                                                                                                  | `effect`                                             | `effect` → JSONModel                                                                                      | 2.1 KB                         | MIT              |
| **TC39 Signals**                                    | Proposed language primitive                      | `Signal.Computed`                                       | n/a                                                | n/a                                                                                                                                                                                                                                                                 | Left to frameworks                                   | n/a                                                                                                       | n/a                            | Stage 1 proposal |
| **XState** 5.33.3                                   | Statecharts and actors                           | `snapshot.can(event)`, guards included                  | By hand (a guard can map to a reason)              | By design: an event the current state does not handle is ignored                                                                                                                                                                                                    | Invoked actors, in-flight states                     | `subscribe` → JSONModel                                                                                   | 14.2 KB                        | MIT              |
| **TanStack Query** (`@tanstack/query-core` 5.105.0) | Cache for server state                           | Query status only                                       | No                                                 | Opt-in: mutations with the same `scope.id` run in serial (queued, not dropped); the default runs them in parallel                                                                                                                                                   | `isPending`, retries, invalidation                   | `QueryObserver.subscribe` → JSONModel                                                                     | 11.2 KB                        | MIT              |

What the sheet shows:

- **Derived values are a solved problem everywhere.** Every library can compute "can close" from state. That part is the smallest piece of the problem; a pure function does it too.
- **Reasons are missing everywhere.** Every library leaves "why is it disabled" to you, so the condition gets written twice (once for enabled, once for the message) and the two drift apart. `ActionState` puts both in one rule result.
- **A single checked entry point is missing almost everywhere.** In-flight guards, re-checks and double-press handling are application code with every library except XState, where a state such as `submitting` that ignores `SUBMIT` gives you the guard for free. Redux Toolkit's thunk `condition` drops a second call and TanStack Query's mutation `scope.id` queues it, but neither checks it again.
- **UI5 integration is the hidden cost.** UI5 controls bind to `sap.ui.model.Model` subclasses. The few adapters that exist are archived or barely maintained. The pragmatic bridge, `subscribe(() => jsonModel.setData(snapshot))`, works but is one-way, and you write it per screen.

## What UI5 already gives you

Check these before adding anything. Each one solves part of the problem with no dependency.

| UI5 feature                                                           | Since                                                                                                  | What it solves                                                                                                             | What it does not                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **JSONModel** + `setData`                                             | old                                                                                                    | Client state store. Bindings update only when their value changes (deep comparison), so one `setData` per change is cheap. | No reason text, no in-flight tracking. The default binding mode is TwoWay, so set `OneWay` for derived data (`ActionState` does).                                                                                                                                                                                                                                                                              |
| **Expression binding** and formatters                                 | (1.28, no `@since` in source)                                                                          | Declarative `enabled`/`visible` from model values.                                                                         | One boolean per attribute, the logic sits in XML attributes (hard to unit-test), and there is no reason. Fine for one-off display logic; hoist repeated expressions into a view-state flag.                                                                                                                                                                                                                    |
| **OData V2** `hasPendingChanges` / `hasPendingRequests`               | public                                                                                                 | Tells you whether unsaved changes or requests exist.                                                                       | Neither is bindable nor fires an event of its own. Re-read both on the model's `propertyChange` (a TwoWay edit lands in the deferred `changes` group and sends no request), on `requestSent`/`requestCompleted` (which also cover `submitChanges`), and after the `resetChanges()` Promise resolves.                                                                                                           |
| **OData V2** `callFunction`                                           | public                                                                                                 | Calls a function import, with group and `refreshAfterChange` options.                                                      | Does not check, serialize or derive availability. `sap:applicable-path` is not evaluated by the V2 model.                                                                                                                                                                                                                                                                                                      |
| **OData V4** deferred operation binding + `invoke()`                  | `invoke` 1.123 (`execute` 1.37, deprecated since 1.123)                                                | Bound and unbound actions, with parameters under `$Parameter`, relative to a row context.                                  | No in-flight flag and no double-invoke guard found in the source.                                                                                                                                                                                                                                                                                                                                              |
| **OData V4** advertised actions (`#ns.Action`)                        | in 1.127                                                                                               | The server says per entity whether an action is available; a property binding on `#ns.Action` follows it.                  | No reason, and nothing combines it with client rules.                                                                                                                                                                                                                                                                                                                                                          |
| **OData V4** `@Core.OperationAvailable`                               | via `AnnotationHelper.format` (1.63; binding-parameter stripping for operation annotations since 1.71) | Server-driven availability through XML templating or a binding on the annotated path.                                      | Not evaluated by the core model at runtime; Fiori Elements evaluates it for you.                                                                                                                                                                                                                                                                                                                               |
| **OData V4** `Context.hasPendingChanges`, `isTransient`, `isSelected` | 1.53 / 1.43 / public 1.130                                                                             | Row state: unsaved, not yet created, selected (`@$ui5.context.isSelected` is bindable).                                    | `hasPendingChanges` is a method, not a binding, and the model fires no "pending changes changed" event. Re-read it on the model's `propertyChange` (TwoWay edits, since 1.110), again when that event's `promise` (the PATCH outcome) settles, since with the default `$auto` group the change stays pending until the PATCH succeeds, and after your own `create`, `delete`, `submitBatch` or `resetChanges`. |
| **`sap/ui/core/Messaging`**                                           | 1.118                                                                                                  | Central, bindable message list, including OData server messages.                                                           | Not tied to an action. A good target for long-lived errors; `/message` is for action feedback.                                                                                                                                                                                                                                                                                                                 |
| **Control `busy`** / `BusyIndicator`                                  | old                                                                                                    | Shows work in progress.                                                                                                    | Not a guard until `busyIndicatorDelay` has passed (1000 ms by default); see the busy note in the [Quick start](derived-action-state.md#quick-start).                                                                                                                                                                                                                                                           |
| **`sap.m.Button` press**                                              | n/a                                                                                                    | Fires `press` on tap.                                                                                                      | No throttling; a second tap fires again while the button is enabled.                                                                                                                                                                                                                                                                                                                                           |
| **`CommandExecution`**                                                | 1.70                                                                                                   | Keyboard shortcuts and one enabled flag per command.                                                                       | Its bindable `$cmd` model is restricted to `sap.suite.ui.generic`, so freestyle apps cannot bind to it. A shortcut handler can call `execute(id)`.                                                                                                                                                                                                                                                             |

The gaps none of them fill are exactly the parts `ActionState` adds: a reason per rule result, one place that combines server availability with client rules, a serialized entry point that checks the rule again, and a derived value that both the controller (`getAvailability(id)`) and the view (the `actions` model) read without writing the logic twice.

## When to reach for what

| Situation                                                                                          | Reach for                                                 | Why                                                                                                                                 |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Buttons depend on scenario, step and UI state                                                      | `ActionState` (+ `StateMachine`)                          | Reasons, entry point and binding in one piece.                                                                                      |
| Display-only logic in one place ("show the badge if count > 0")                                    | Expression binding                                        | No code needed. Move it into a rule once it decides whether an action is enabled.                                                   |
| The server decides availability per entity                                                         | OData V4 advertised actions or `@Core.OperationAvailable` | The backend stays the authority. Pass the flag into the state so the reason and `execute()` work.                                   |
| Many interdependent derived values outside OData (a large client-side calculation, a configurator) | MobX                                                      | Fine-grained, cached derivations. Pass the result to `setState`; do not rebuild `execute()` on MobX.                                |
| Steps with branches, retries, cancel, timeouts, nested or parallel modes                           | XState                                                    | Transitions are data, in-flight states are explicit, and `snapshot.can()` answers availability. Grow out of `StateMachine` into it. |
| Caching non-OData REST data (dedupe, refetch, stale-while-revalidate)                              | TanStack Query core                                       | OData models already own caching, batching and change sets for OData; a second cache would compete with them.                       |
| Sharing logic with a React or Angular code base                                                    | The library that code base uses                           | A shared store pays for its adapter. Without that reason, a JSONModel is already the client store.                                  |
| Redux, Zustand, Jotai or Valtio in a UI5-only app                                                  | Usually nothing                                           | Their main strength is React render optimization, which UI5 bindings already cover.                                                 |

Signs that you need more than `ActionState`:

- the state machine table grows guards that depend on each other, or you need "cancel" and "retry" as real states: use a statechart;
- availability depends on derived values that other parts of the screen also compute: compute them once (MobX or a plain function) and pass the results into the state;
- actions in independent areas must run in parallel: use one `ActionState` per area;
- availability differs per row of a table: bind to the row's own data (an advertised action, a formatter on the row context), and keep the screen's `ActionState` for screen-level actions.

## Combining them with ActionState

Each library becomes one more source for `setState`. The rules and `execute()` stay the same.

**XState as the source of the step.** Put the snapshot into the state and ask it in the rules:

```typescript
const rules = {
	closeHu: (s: State) =>
		s.snapshot.can({ type: "closeHu" }) ? enabled() : disabled("actions.reason.openHuFirst"),
};

const actor = createActor(packingMachine).start();
// subscribe() does not replay the current snapshot, so seed it here.
this.actions = new ActionState({ state: { snapshot: actor.getSnapshot() }, rules, handlers });
actor.subscribe((snapshot) => this.actions.setState({ snapshot }));
// The handler sends the event: actor.send({ type: "closeHu" }).
```

**MobX as the calculation model.** A reaction passes plain values, not observables, into the state:

```typescript
const dispose = reaction(
	() => ({ weight: store.totalWeight, overweight: store.isOverweight }),
	(values) => this.actions.setState(values),
	{ fireImmediately: true },
);
// Call dispose() in onExit next to this.actions.destroy().
```

**OData V4 server availability.** The server's answer is one more value in the state, so the client rule adds the reason and `execute()` adds serialization.

Do not combine the server flag with `actions>` in an XML expression such as `enabled="{= ${actions>/post/enabled} && !!%{#ns.Post} }"`: it is the cross-model expression the [anti-patterns](derived-action-state.md#anti-patterns) warn about, it has no reason, and it disables an action listed in `explainWhenDisabled`, so the press never reaches `execute()`. Instead, read the flag after the data arrives and pass it into the state. The rule returns `disabled("actions.reason.serverDenied")` when the flag is missing:

```typescript
// In the binding's change and dataReceived handlers, and after awaiting requestSideEffects.
// After your own invoke, read the flag from its result instead.
const data = await context.requestObject();
this.actions.setState({ postAdvertised: "#ns.Post" in data });
```

The element binding's `$select` must include the qualified action name (for example `parameters: { $select: ["Status", "ns.Post"] }`): when any `$select` is given, which `autoExpandSelect` always does, the server should omit actions that are not selected (OData 4.01 URL Conventions, section 5.1.4), and `requestObject()` never requests more than the binding selected.

**TanStack Query for REST.** A `QueryObserver` from `@tanstack/query-core` passes the load state into the state:

```typescript
const observer = new QueryObserver(queryClient, { queryKey: ["hu", huId], queryFn: fetchHu });
// subscribe() reports changes only; a cached result that is still fresh never reaches the listener, so seed it here.
const seed = observer.getCurrentResult();
this.actions.setState({ huLoaded: seed.isSuccess, hu: seed.data });
const unsubscribe = observer.subscribe((result) =>
	this.actions.setState({ huLoaded: result.isSuccess, hu: result.data }),
);
```

In each case the library owns what it is good at (derivations, transitions, caching), the state carries the result, and `ActionState` owns availability, reasons and `execute()`. Every subscription needs its matching unsubscribe in `onExit`, next to `this.actions.destroy()` (`unsubscribe()`, `dispose()`, `actor.stop()`).

## Sources

State libraries (checked 2026-10-31):

- MobX: [computeds](https://mobx.js.org/computeds.html), [actions and flow](https://mobx.js.org/actions.html)
- Redux Toolkit: [createSelector](https://redux.js.org/toolkit/api/createSelector), [RTK Query mutations](https://redux.js.org/toolkit/rtk-query/usage/mutations), [createAsyncThunk `condition`](https://redux.js.org/toolkit/api/createAsyncThunk#canceling-before-execution)
- [Zustand](https://github.com/pmndrs/zustand), [Jotai store](https://jotai.org/docs/core/store), [Valtio derive (unmaintained)](https://valtio.dev/docs/api/utils/derive)
- [Preact signals-core](https://github.com/preactjs/signals/blob/main/packages/core/README.md), [Angular signals](https://angular.dev/guide/signals), [TC39 Signals proposal](https://github.com/tc39/proposal-signals) (Stage 1)
- [XState states and `can()`](https://stately.ai/docs/states)
- [TanStack Query mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations) (`scope`)
- Sizes: [bundlephobia](https://bundlephobia.com); versions and licenses: npm registry
- UI5 adapters: [cpro-js/ui5-mobx](https://github.com/cpro-js/ui5-mobx), [martwz/openui5-mobx-model](https://github.com/martwz/openui5-mobx-model) (last push 2019), [cevou/openui5-redux-model](https://github.com/cevou/openui5-redux-model) (archived)

UI5 (OpenUI5 1.127 sources in the UI5 framework cache, `sap.ui.core` and `sap.m`):

- `sap/ui/model/Model.js` (TwoWay default), `sap/ui/model/json/JSONModel.js`, `JSONPropertyBinding.js`
- `sap/ui/model/odata/v2/ODataModel.js` (`hasPendingChanges`, `hasPendingRequests`, `callFunction`)
- `sap/ui/model/odata/v4/ODataContextBinding.js` (`invoke`, `execute`), `ODataPropertyBinding.js` (`#` advertised actions), `AnnotationHelper.js` (`format`), `Context.js`
- `sap/ui/core/Messaging.js`, `sap/ui/core/Control.js` and `BlockLayerUtils.js` (busy delay), `sap/ui/core/BusyIndicator.js`, `sap/ui/core/CommandExecution.js`
- `sap/m/Button.js` (`ontap` fires `press` with no throttling)
