# `ui5/misc/util/actions/StateMachine`

Source: [`packages/lib/src/actions/StateMachine.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/actions/StateMachine.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/actions/StateMachine)

```ts
import {
	can,
	next,
	type StateMachine
} from "ui5/misc/util/actions/StateMachine";
```

#### `can` (function, named export, @since 0.1.0)

Whether `step` accepts `event`.

Signature: `can<Step extends string, Event extends string>(machine: StateMachine<Step, Event>, step: Step, event: Event): boolean`

#### `next` (function, named export, @since 0.1.0)

The step `event` leads to from `step`.

Signature: `next<Step extends string, Event extends string>(machine: StateMachine<Step, Event>, step: Step, event: Event): Step`

- Throws: When `step` does not accept `event`

#### `StateMachine<Step extends string, Event extends string>` (type, named export, type-only import, @since 0.1.0)

A finite state machine written as a transition table: for each step of a process, the events it accepts and the step each one leads to. A missing entry means "not possible in this step". Its states are called steps so they do not clash with the `ActionState` state object.

```ts
type StateMachine<Step extends string, Event extends string> = Record<
	Step,
	Partial<Record<Event, Step>>
>;
```
