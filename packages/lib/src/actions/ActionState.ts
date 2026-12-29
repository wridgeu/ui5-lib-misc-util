import Log from "sap/base/Log";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import BaseObject from "sap/ui/base/Object";
import Lib from "sap/ui/core/Lib";
import BindingMode from "sap/ui/model/BindingMode";
import JSONModel from "sap/ui/model/json/JSONModel";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";

const logger = Log.getLogger("ui5.misc.util.actions.ActionState");

/**
 * Whether an action is available, as one rule decides it.
 *
 * - `"enabled"`: the action can run.
 * - `{ disabled: reason }`: visible but not available right now; `reason` is an i18n key
 *   that says why.
 * - `"hidden"`: the action does not exist in this scenario. Reserve it for state that is
 *   fixed for the session (station, role, profile), so buttons do not move under the
 *   user while they work.
 *
 * @since 0.1.0
 */
export type Availability =
	| "enabled"
	| "hidden"
	| {
			/** i18n key explaining why this visible action is unavailable. */
			disabled: string;
	  };

/**
 * A pure function from state to availability. No UI5 access, no side effects.
 *
 * @since 0.1.0
 */
export type Rule<S> = (state: Readonly<S>) => Availability;

/**
 * Not available right now, with an i18n reason key.
 *
 * @since 0.1.0
 */
export function disabled(reason: string): Availability {
	return { disabled: reason };
}

/**
 * Not part of this scenario; for state that is fixed for the session.
 *
 * @since 0.1.0
 */
export function hidden(): Availability {
	return "hidden";
}

/**
 * Always available. Neutral element for {@link all}.
 *
 * @since 0.1.0
 */
export function enabled(): Availability {
	return "enabled";
}

/**
 * The text of a rejection: Errors and plain `{ message }` objects (OData V2 errors) alike.
 * `""` when there is none, e.g. `reject()` without a reason.
 */
function messageOf(error: unknown): string {
	if (typeof error === "object" && error !== null)
		return "message" in error && typeof error.message === "string" ? error.message : "";
	return error === undefined || error === null ? "" : String(error);
}

function logError(text: string, error: unknown): void {
	logger.error(text, error instanceof Error ? error : messageOf(error));
}

/** A default text from the library's message bundle, loaded synchronously if preload has not run. */
function libText(key: string): string {
	return Lib.getResourceBundleFor("ui5.misc.util")?.getText(key) ?? key;
}

function errorText(error: unknown): string {
	return messageOf(error) || libText("ACTIONS_FAILED");
}

function rank(availability: Availability): number {
	if (availability === "enabled") return 0;
	return availability === "hidden" ? 2 : 1;
}

/**
 * Combines rules; the most restrictive result wins (`hidden` over `disabled` over
 * `enabled`). Between two `disabled` results the first rule's reason wins, so list the
 * precondition the user has to fix first.
 *
 * @since 0.1.0
 */
export function all<S>(...rules: Rule<S>[]): Rule<S> {
	return (state) => {
		let result: Availability = "enabled";
		for (const rule of rules) {
			const availability = rule(state);
			if (rank(availability) > rank(result)) result = availability;
		}
		return result;
	};
}

/**
 * What the view model holds per action id.
 *
 * @since 0.1.0
 */
export type ActionStatus = {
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

/**
 * The `/messageType` values; bind a `MessageStrip`'s `type` to it. `"Information"` while
 * `/message` is empty, because `MessageStrip` does not support `"None"`.
 *
 * @since 0.1.0
 */
export type ActionMessageType = "Information" | "Success" | "Warning" | "Error";

/**
 * What `execute` did: ran the handler (`"executed"`), was blocked by its rule (`"blocked"`),
 * failed (`"failed"`), or was dropped without running or writing `/message` (`"dropped"` —
 * after `destroy()`, by `dropWhileBusy`, or by `clearQueueOnError`).
 *
 * @since 0.1.0
 */
export type ExecuteResult = "executed" | "blocked" | "failed" | "dropped";

/**
 * Configuration options for {@link ActionState}.
 *
 * @since 0.1.0
 */
export type ActionStateOptions<S extends object, A extends string> = {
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

/**
 * Derives action availability from state and runs every action through `execute`.
 *
 * Controllers update the state (`setState`); nobody writes availability. After every state
 * change all rules are evaluated and the result replaces the data of {@link getModel}, a
 * view model with `/<actionId>/{enabled, visible, reason}` plus `/busy`, `/running`,
 * `/message` and `/messageType`. Bind controls to it OneWay. Button presses, keyboard
 * shortcuts and scanner submits all call `execute(id)`, which queues behind a running
 * action, checks the rule again on the state of that moment, and either runs the handler or
 * writes the reason to `/message`.
 *
 * Controller-scoped: create in `onInit`, `destroy()` in `onExit`.
 *
 * @namespace ui5.misc.util.actions
 * @since 0.1.0
 */
export default class ActionState<S extends object, A extends string> extends BaseObject {
	private readonly _model = new JSONModel();
	private readonly _settings: ActionStateOptions<S, A>;
	private readonly _explainWhenDisabled: ReadonlySet<A>;
	private _state: S;
	/** The id whose handler runs, `""` when idle. */
	private _running: A | "" = "";
	private _message = "";
	private _messageType: ActionMessageType = "Information";
	/** The message is a disabled reason from `execute`, which goes stale once the state moves. */
	private _messageIsReason = false;
	private _queue: Promise<unknown> = Promise.resolve();
	private _pendingCount = 0;
	private _errorEpoch = 0;
	private _bundle: ResourceBundle | null = null;
	private _destroyed = false;

	/**
	 * Creates a new `ActionState` instance, snapshots `rules`, `handlers`, and
	 * `explainWhenDisabled`, initializes the OneWay view model, and runs the initial
	 * rule evaluation.
	 *
	 * @param settings - State, rules, handlers, and optional i18n/queue settings.
	 * @throws {Error} When an action id is reserved (`"busy"`, `"running"`, `"message"`,
	 *   `"messageType"`), empty, contains `"/"`, or has no own function handler.
	 */
	constructor(settings: ActionStateOptions<S, A>) {
		super();
		for (const reserved of ["busy", "running", "message", "messageType"]) {
			if (Object.hasOwn(settings.rules, reserved))
				throw new Error(`ActionState: "${reserved}" is reserved, rename the action`);
		}
		// TS checks this; JS apps would otherwise only find out on the first press.
		for (const id of Object.keys(settings.rules) as A[]) {
			if (id === "" || id.includes("/"))
				throw new Error(
					`ActionState: invalid action id "${id}" (must be non-empty and not contain "/")`,
				);
			if (
				!Object.hasOwn(settings.handlers, id) ||
				typeof settings.handlers[id] !== "function"
			)
				throw new Error(`ActionState: no handler for action "${id}"`);
		}
		if (settings.dropWhileBusy && settings.clearQueueOnError) {
			logger.warning(
				"ActionState: clearQueueOnError has no effect when dropWhileBusy is true",
			);
		}
		this._settings = {
			...settings,
			rules: { ...settings.rules },
			handlers: { ...settings.handlers },
		};
		this._explainWhenDisabled = new Set(settings.explainWhenDisabled ?? []);
		this._state = { ...settings.state };
		this._model.setDefaultBindingMode(BindingMode.OneWay);
		this._initI18n(settings.i18n);
		this._update();
	}

	/** The read-only view model (OneWay by default); set it on the view as the `actions` model. */
	public getModel(): JSONModel {
		return this._model;
	}

	/** Returns the current state snapshot (read-only). */
	public getState(): Readonly<S> {
		return this._state;
	}

	/**
	 * Merges a partial state (shallow, like React's `setState`) and always re-evaluates
	 * every rule, even when no top-level property changed. When a value actually changes
	 * (`Object.is`), clears `/message` if it holds a disabled reason (stale now); a
	 * `setMessage()` text or handler error stays until the next action starts. Resending
	 * unchanged values (a push, a poll) keeps the reason; mutating a nested object in place
	 * keeps the same reference, so a stale disabled reason in `/message` is not cleared —
	 * pass a new object reference when nested fields change.
	 */
	public setState(patch: Partial<S>): void {
		if (this._destroyed) return;
		const changed = (Object.keys(patch) as (keyof S)[]).some(
			(key) => !Object.is(patch[key], this._state[key]),
		);
		this._state = { ...this._state, ...patch };
		if (changed && this._messageIsReason) this._setMessage("", "Information");
		this._update();
	}

	/**
	 * Evaluates and returns the current availability of one action.
	 *
	 * @param id - Action id defined in `rules`.
	 * @throws {Error} When `id` is not an own key of `rules`.
	 */
	public getAvailability(id: A): Availability {
		if (!Object.hasOwn(this._settings.rules, id))
			throw new Error(`ActionState: unknown action "${id}"`);
		return this._settings.rules[id](this._state);
	}

	/**
	 * The single entry point for every trigger of an action. Serializes: an action pressed
	 * while another one runs waits for it and is then decided on the state the first one left.
	 * Never rejects: a disabled action, a throwing handler and a programming error (unknown
	 * id, throwing rule) all end up in `/message`, and the queue keeps running. Resolves with
	 * the result, for callers that act on it.
	 */
	public execute(id: A, arg?: unknown): Promise<ExecuteResult> {
		// Not behind the queue: a handler that never settled must not hang calls after destroy.
		if (this._destroyed) return Promise.resolve("dropped");
		if (this._settings.dropWhileBusy && this._pendingCount > 0) {
			return Promise.resolve("dropped");
		}
		this._pendingCount += 1;
		let decremented = false;
		const markDone = (): void => {
			if (decremented) return;
			decremented = true;
			this._pendingCount -= 1;
		};
		const queuedEpoch = this._errorEpoch;
		const result = this._queue
			.then(() => this._run(id, arg, queuedEpoch, markDone))
			.catch((error: unknown): ExecuteResult => {
				markDone();
				this._fail(error);
				return "failed";
			})
			.finally(markDone);
		this._queue = result;
		return result;
	}

	/**
	 * Writes `/message` and `/messageType`, e.g. a confirmation (`"Success"`) or a warning.
	 * Passing `""` clears `/message` and forces `/messageType` to `"Information"`
	 * (regardless of `type`). The message is cleared automatically when the next queued
	 * action starts running its handler. For a failed request, let the handler throw and
	 * map the text with `getErrorText` instead: a handler that catches and calls
	 * `setMessage` resolves, so `execute` reports `"executed"`.
	 */
	public setMessage(text: string, type: ActionMessageType): void {
		if (this._destroyed) return;
		this._setMessage(text, type);
		this._update();
	}

	/**
	 * Re-evaluates without a state change, e.g. once the i18n bundle behind `getText` has
	 * loaded. A `/message` already shown keeps its text.
	 */
	public refresh(): void {
		if (this._destroyed) return;
		this._update();
	}

	/**
	 * Returns `true` after {@link destroy} has been called.
	 *
	 * @since 0.1.0
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Destroys the internal view model and marks this instance destroyed. Subsequent
	 * `setState`, `setMessage`, and `refresh` calls become no-ops, and `execute` resolves
	 * `"dropped"` immediately.
	 */
	public override destroy(): void {
		this._destroyed = true;
		this._bundle = null;
		this._model.destroy();
		super.destroy();
	}

	private async _run(
		id: A,
		arg: unknown,
		queuedEpoch: number,
		markDone: () => void,
	): Promise<ExecuteResult> {
		if (this._destroyed) {
			markDone();
			return "dropped";
		}
		if (this._settings.clearQueueOnError && queuedEpoch !== this._errorEpoch) {
			markDone();
			return "dropped";
		}
		const availability = this.getAvailability(id);
		if (availability !== "enabled") {
			markDone();
			this._setMessage(this._blockedText(availability), "Warning", true);
			this._update();
			return "blocked";
		}
		this._running = id;
		this._setMessage("", "Information");
		try {
			// A synchronous busy binding can dispose the owner during publication.
			this._update();
			if (this._destroyed) return "dropped";
			await this._settings.handlers[id](arg);
			return "executed";
		} catch (error) {
			if (this._settings.clearQueueOnError) {
				this._errorEpoch += 1;
			}
			logger.warning(
				`Action "${id}" failed`,
				error instanceof Error ? error : messageOf(error),
			);
			if (!this._destroyed) {
				this._setMessage(this._mappedErrorText(error, id) ?? errorText(error), "Error");
			}
			return "failed";
		} finally {
			this._running = "";
			markDone();
			this._update();
		}
	}

	/** Last line of defense for errors outside the handler, so one bad call cannot stop the queue. */
	private _fail(error: unknown): void {
		if (this._settings.clearQueueOnError) {
			this._errorEpoch += 1;
		}
		logError("Action failed outside its handler", error);
		if (this._destroyed) return;
		this._setMessage(libText("ACTIONS_FAILED"), "Error");
		this._update();
	}

	private _blockedText(availability: Exclude<Availability, "enabled">): string {
		if (availability !== "hidden") return this._text(availability.disabled);
		const { hiddenReason } = this._settings;
		return hiddenReason ? this._text(hiddenReason) : libText("ACTIONS_NOT_AVAILABLE");
	}

	/** `getErrorText`'s answer; a throwing mapper is logged and must not hide the handler's error. */
	private _mappedErrorText(error: unknown, id: A): string | undefined {
		try {
			return this._settings.getErrorText?.(error, id);
		} catch (mapperError) {
			logError(`getErrorText failed for action "${id}"`, mapperError);
			return undefined;
		}
	}

	private _setMessage(text: string, type: ActionMessageType, isReason = false): void {
		this._message = text;
		this._messageType = text ? type : "Information";
		this._messageIsReason = isReason;
	}

	private _initI18n(source: ActionStateOptions<S, A>["i18n"]): void {
		if (!source || this._settings.getText) return;
		const candidate =
			typeof (source as Partial<ResourceModel>).getResourceBundle === "function"
				? (source as ResourceModel).getResourceBundle()
				: source;
		if (typeof (candidate as PromiseLike<ResourceBundle>)?.then === "function") {
			void (candidate as PromiseLike<ResourceBundle>).then(
				(bundle) => {
					if (this._destroyed) return;
					this._bundle = bundle;
					this._update();
				},
				(error: unknown) => {
					logError("Loading i18n resource bundle failed", error);
				},
			);
			return;
		}
		this._bundle = candidate as ResourceBundle;
	}

	/** Falls back to the key when the lookup throws, so i18n cannot change what `execute` reports. */
	private _text(key: string): string {
		if (this._settings.getText) {
			try {
				return this._settings.getText(key);
			} catch (error) {
				logError(`getText("${key}") failed`, error);
				return key;
			}
		}
		if (this._bundle) {
			try {
				return this._bundle.getText(key) ?? key;
			} catch (error) {
				logError(`i18n.getText("${key}") failed`, error);
				return key;
			}
		}
		return key;
	}

	private _update(): void {
		if (this._destroyed) return;
		const data: Record<string, unknown> = {
			busy: this._running !== "",
			running: this._running,
			message: this._message,
			messageType: this._messageType,
		};
		for (const id of Object.keys(this._settings.rules) as A[]) {
			data[id] = this._status(id);
		}
		// One setData per change: JSONModel compares each bound value (deepEqual), so only
		// bindings whose value actually changed update their control. A throwing bound
		// formatter must not change what execute reports or stop the queue.
		try {
			this._model.setData(data);
		} catch (error) {
			logError("Updating the actions model failed", error);
		}
	}

	private _status(id: A): ActionStatus {
		let availability: Availability;
		try {
			availability = this.getAvailability(id);
		} catch (error) {
			// One broken rule must not freeze the other actions, /busy or /message.
			logError(`Rule for action "${id}" failed`, error);
			return { enabled: false, visible: true, reason: "" };
		}
		const explain = this._explainWhenDisabled.has(id);
		return {
			enabled: availability === "enabled" || (explain && availability !== "hidden"),
			visible: availability !== "hidden",
			reason: typeof availability === "object" ? this._text(availability.disabled) : "",
		};
	}
}
