/**
 * A finite state machine written as a transition table: for each step of a process, the
 * events it accepts and the step each one leads to. A missing entry means "not possible in
 * this step". Its states are called steps so they do not clash with the `ActionState` state
 * object.
 *
 * Use it as one input to `ActionState` rules when a screen is a sequence of steps (scan HU,
 * pack, weigh, close): a rule asks `can(machine, state.step, action)`, and the handler
 * moves on with `setState({ step: next(machine, step, action) })`. Conditions on data
 * (weight missing, capacity reached) stay in the rules. When the transitions themselves
 * vary per scenario, or you need nested or parallel states, move to a statechart library
 * such as XState instead of growing this table.
 *
 * @example
 * const packing: StateMachine<"noHu" | "packing" | "closed", "openHu" | "packItem" | "closeHu"> = {
 * 	noHu: { openHu: "packing" },
 * 	packing: { packItem: "packing", closeHu: "closed" },
 * 	closed: { openHu: "packing" },
 * };
 * @namespace ui5.misc.util.actions
 * @since 0.1.0
 */
export type StateMachine<Step extends string, Event extends string> = Record<
	Step,
	Partial<Record<Event, Step>>
>;

function lookup<Step extends string, Event extends string>(
	machine: StateMachine<Step, Event>,
	step: Step,
	event: Event,
): Step | undefined {
	if (!Object.hasOwn(machine, step)) return undefined;
	const transitions = machine[step];
	return transitions != null && Object.hasOwn(transitions, event)
		? transitions[event]
		: undefined;
}

/**
 * Whether `step` accepts `event`.
 *
 * @since 0.1.0
 */
export function can<Step extends string, Event extends string>(
	machine: StateMachine<Step, Event>,
	step: Step,
	event: Event,
): boolean {
	return lookup(machine, step, event) !== undefined;
}

/**
 * The step `event` leads to from `step`.
 *
 * @throws {Error} When `step` does not accept `event`
 * @since 0.1.0
 */
export function next<Step extends string, Event extends string>(
	machine: StateMachine<Step, Event>,
	step: Step,
	event: Event,
): Step {
	const target = lookup(machine, step, event);
	if (target === undefined)
		throw new Error(`StateMachine: step "${step}" does not accept "${event}"`);
	return target;
}
