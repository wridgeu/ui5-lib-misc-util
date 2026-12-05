sap.ui.define([], function () {
  "use strict";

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

  function lookup(machine, step, event) {
    if (!Object.hasOwn(machine, step)) return undefined;
    const transitions = machine[step];
    return transitions != null && Object.hasOwn(transitions, event) ? transitions[event] : undefined;
  }

  /**
   * Whether `step` accepts `event`.
   *
   * @since 0.1.0
   */
  function can(machine, step, event) {
    return lookup(machine, step, event) !== undefined;
  }

  /**
   * The step `event` leads to from `step`.
   *
   * @throws {Error} When `step` does not accept `event`
   * @since 0.1.0
   */
  function next(machine, step, event) {
    const target = lookup(machine, step, event);
    if (target === undefined) throw new Error(`StateMachine: step "${step}" does not accept "${event}"`);
    return target;
  }
  var __exports = {
    __esModule: true
  };
  __exports.can = can;
  __exports.next = next;
  return __exports;
});
//# sourceMappingURL=StateMachine-dbg.js.map
