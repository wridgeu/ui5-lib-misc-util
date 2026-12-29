import Log from "sap/base/Log";
import ActionState, {
	all,
	disabled,
	enabled,
	hidden,
	type Rule,
} from "ui5/misc/util/actions/ActionState";

type State = { ready: boolean; count: number; station: boolean };
type Id = "start" | "add" | "print";

const needReady: Rule<State> = (s) => (s.ready ? "enabled" : disabled("needReady"));
const rules: Record<Id, Rule<State>> = {
	start: needReady,
	add: all(needReady, (s) => (s.count < 1 ? "enabled" : disabled("full"))),
	print: (s) => (s.station ? "enabled" : "hidden"),
};

/** A promise plus its resolver, so a test controls when a handler finishes. */
function deferred(): { promise: Promise<void>; resolve: () => void } {
	let resolve!: () => void;
	const promise = new Promise<void>((r) => (resolve = r));
	return { promise, resolve };
}

function create(
	state: Partial<State> = {},
	handlers: Partial<Record<Id, () => unknown>> = {},
	explain: Id[] = [],
): ActionState<State, Id> {
	return new ActionState<State, Id>({
		state: { ready: true, count: 0, station: true, ...state },
		rules,
		handlers: {
			start: () => undefined,
			add: () => undefined,
			print: () => undefined,
			...handlers,
		},
		explainWhenDisabled: explain,
		getText: (key) => `T:${key}`,
	});
}

const FAILED = "The action failed.";

function read(actions: ActionState<State, Id>, path: string): unknown {
	return actions.getModel().getProperty(path);
}

QUnit.module("actions/ActionState: rules");

QUnit.test("all(): most restrictive result wins, first reason on a tie", (assert) => {
	const rule = all<State>(
		enabled,
		() => disabled("a"),
		() => disabled("b"),
	);
	assert.deepEqual(
		rule({ ready: true, count: 0, station: true }),
		{ disabled: "a" },
		"first disabled reason wins",
	);
	const hiddenWins = all<State>(() => disabled("a"), hidden);
	assert.strictEqual(
		hiddenWins({ ready: true, count: 0, station: true }),
		"hidden",
		"hidden beats disabled",
	);
	assert.strictEqual(
		all<State>()({ ready: true, count: 0, station: true }),
		"enabled",
		"no rules means enabled",
	);
});

QUnit.module("actions/ActionState: view model");

QUnit.test("writes enabled, visible and translated reason per action", (assert) => {
	const actions = create({ ready: false, station: false });
	assert.strictEqual(read(actions, "/start/enabled"), false, "disabled is not enabled");
	assert.strictEqual(read(actions, "/start/visible"), true, "disabled stays visible");
	assert.strictEqual(
		read(actions, "/start/reason"),
		"T:needReady",
		"reason goes through getText",
	);
	assert.strictEqual(read(actions, "/print/visible"), false, "hidden is invisible");
	assert.strictEqual(read(actions, "/print/reason"), "", "hidden carries no reason");
	assert.strictEqual(
		actions.getModel().getDefaultBindingMode(),
		"OneWay",
		"bindings do not write availability back",
	);
	actions.destroy();
});

QUnit.test("without getText the reason key itself is shown", (assert) => {
	const actions = new ActionState<State, Id>({
		state: { ready: false, count: 0, station: true },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
	});
	assert.strictEqual(read(actions, "/start/reason"), "needReady", "the key");
	actions.destroy();
});

QUnit.test("the initial state is copied", (assert) => {
	const initial = { ready: false, count: 0, station: true };
	const actions = new ActionState<State, Id>({
		state: initial,
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
	});
	initial.ready = true;
	assert.strictEqual(
		actions.getState().ready,
		false,
		"later writes to the passed object do not leak in",
	);
	actions.destroy();
});

QUnit.test("setState re-derives every action", (assert) => {
	const actions = create({ ready: false });
	actions.setState({ ready: true });
	assert.strictEqual(read(actions, "/start/enabled"), true, "start follows the new state");
	assert.strictEqual(read(actions, "/start/reason"), "", "reason is cleared");
	actions.setState({ count: 1 });
	assert.strictEqual(read(actions, "/add/enabled"), false, "add is blocked once full");
	assert.strictEqual(actions.getState().ready, true, "the patch merges into the earlier state");
	actions.destroy();
});

QUnit.test(
	"explainWhenDisabled keeps a disabled action pressable, but not a hidden one",
	(assert) => {
		const actions = create({ ready: false, station: false }, {}, ["start", "print"]);
		assert.strictEqual(read(actions, "/start/enabled"), true, "stays enabled while disabled");
		assert.strictEqual(
			read(actions, "/start/reason"),
			"T:needReady",
			"and still carries its reason",
		);
		assert.strictEqual(read(actions, "/print/enabled"), false, "a hidden one is not enabled");
		actions.destroy();
	},
);

QUnit.test("rejects the reserved ids", (assert) => {
	for (const id of ["busy", "running", "message", "messageType"]) {
		assert.throws(
			() =>
				new ActionState({
					state: {},
					rules: { [id]: enabled },
					handlers: { [id]: () => undefined },
				}),
			new RegExp(`"${id}" is reserved`),
			`${id} collides with /${id}`,
		);
	}
});

QUnit.test(
	"a rule without a handler fails in the constructor, not on the first press",
	(assert) => {
		assert.throws(
			() =>
				new ActionState({
					state: {},
					rules: { pack: enabled, close: enabled },
					// e.g. a JS app that forgot one entry; TS reports it at compile time
					handlers: { pack: () => undefined } as never,
				}),
			/no handler for action "close"/,
			"names the action",
		);
	},
);

QUnit.test("refresh() re-resolves reasons through getText", async (assert) => {
	let prefix = "A:";
	const actions = new ActionState<State, Id>({
		state: { ready: false, count: 0, station: true },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
		getText: (key) => `${prefix}${key}`,
	});
	await actions.execute("start"); // blocked: "A:needReady"
	prefix = "B:"; // e.g. the async i18n bundle has loaded
	actions.refresh();
	assert.strictEqual(read(actions, "/start/reason"), "B:needReady", "reason translated again");
	assert.strictEqual(read(actions, "/message"), "A:needReady", "the shown message is kept as is");
	actions.destroy();
});

QUnit.module("actions/ActionState: execute");

QUnit.test("a blocked action reports its reason and does not run", async (assert) => {
	const start = sinon.spy();
	const actions = create({ ready: false }, { start });
	await actions.execute("start");
	assert.strictEqual(start.callCount, 0, "handler not called");
	assert.strictEqual(read(actions, "/message"), "T:needReady", "reason in the message");
	actions.setState({ ready: true });
	assert.strictEqual(read(actions, "/message"), "", "a state change clears the stale reason");
	actions.destroy();
});

QUnit.test("a hidden action shows a generic reason", async (assert) => {
	const print = sinon.spy();
	const actions = create({ station: false }, { print });
	await actions.execute("print");
	assert.strictEqual(print.callCount, 0, "handler not called");
	assert.strictEqual(
		read(actions, "/message"),
		"This action is not available here.",
		"the library's default text",
	);
	actions.destroy();
});

QUnit.test("busy is true while a handler runs", async (assert) => {
	const started = deferred();
	const pending = deferred();
	const actions = create({}, { start: () => (started.resolve(), pending.promise) });
	const done = actions.execute("start");
	await started.promise;
	assert.strictEqual(read(actions, "/busy"), true, "busy during the handler");
	pending.resolve();
	await done;
	assert.strictEqual(read(actions, "/busy"), false, "busy cleared afterwards");
	actions.destroy();
});

QUnit.test("running names the action whose handler runs", async (assert) => {
	const started = deferred();
	const pending = deferred();
	const actions = create({}, { start: () => (started.resolve(), pending.promise) });
	assert.strictEqual(read(actions, "/running"), "", "nothing runs at first");
	const done = actions.execute("start");
	await started.promise;
	assert.strictEqual(
		read(actions, "/running"),
		"start",
		"the running action, for busy on its button",
	);
	pending.resolve();
	await done;
	assert.strictEqual(read(actions, "/running"), "", "cleared afterwards");
	actions.destroy();
});

QUnit.test(
	"messageType: Warning for a reason, Error for a failure",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const actions = create(
			{ ready: false },
			{
				add: () => {
					throw new Error("server said no");
				},
			},
		);
		this.stub(Log, "warning");
		assert.strictEqual(read(actions, "/messageType"), "Information", "no message yet");
		await actions.execute("start");
		assert.strictEqual(read(actions, "/messageType"), "Warning", "a block reason");
		actions.setState({ ready: true });
		await actions.execute("add");
		assert.strictEqual(read(actions, "/messageType"), "Error", "a failed handler");
		actions.setState({ count: 1 });
		assert.strictEqual(
			read(actions, "/message"),
			"server said no",
			"a handler error survives a state change after a block",
		);
		actions.destroy();
	},
);

QUnit.test("setMessage() sets its type; an empty text is Information", (assert) => {
	const actions = create();
	actions.setMessage("Label printed", "Success");
	assert.strictEqual(read(actions, "/messageType"), "Success", "the given type");
	actions.setMessage("", "Error");
	assert.strictEqual(read(actions, "/message"), "", "cleared");
	assert.strictEqual(read(actions, "/messageType"), "Information", "whatever the type");
	actions.destroy();
});

QUnit.test(
	"execute resolves with what happened",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const actions = create(
			{ station: false },
			{
				add: () => {
					throw new Error("server said no");
				},
			},
		);
		this.stub(Log, "warning");
		assert.strictEqual(await actions.execute("start"), "executed", "the handler ran");
		assert.strictEqual(await actions.execute("print"), "blocked", "the rule blocked it");
		assert.strictEqual(await actions.execute("add"), "failed", "the handler failed");
		actions.destroy();
	},
);

QUnit.test("hiddenReason replaces the generic key for a hidden action", async (assert) => {
	const actions = new ActionState<State, Id>({
		state: { ready: true, count: 0, station: false },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
		hiddenReason: "app.notOnThisStation",
		getText: (key) => `T:${key}`,
	});
	await actions.execute("print");
	assert.strictEqual(read(actions, "/message"), "T:app.notOnThisStation", "the app's own key");
	actions.destroy();
});

QUnit.test("queued actions are decided on the state the previous one left", async (assert) => {
	const pending = deferred();
	let actions!: ActionState<State, Id>;
	const add = sinon.spy(async () => {
		await pending.promise;
		actions.setState({ count: actions.getState().count + 1 });
	});
	actions = create({}, { add });
	const first = actions.execute("add");
	const second = actions.execute("add"); // pressed while the first still runs; rule allows it right now
	pending.resolve();
	await Promise.all([first, second]);
	assert.strictEqual(add.callCount, 1, "second press re-checked after the first and blocked");
	assert.strictEqual(read(actions, "/message"), "T:full", "the second press explains why");
	actions.destroy();
});

QUnit.test("a throwing handler shows its error and clears busy", async (assert) => {
	const actions = create(
		{},
		{
			add: () => {
				throw new Error("server said no");
			},
		},
	);
	await actions.execute("add");
	assert.strictEqual(read(actions, "/message"), "server said no", "error in the message");
	assert.strictEqual(read(actions, "/busy"), false, "busy cleared after the error");
	actions.destroy();
});

QUnit.test("a handler's setMessage() survives the state it sets afterwards", async (assert) => {
	let actions!: ActionState<State, Id>;
	const add = () => {
		actions.setMessage("server said no", "Error"); // caught rejection, then the handler refreshes its data
		actions.setState({ count: 1 });
	};
	actions = create({}, { add });
	await actions.execute("add");
	assert.strictEqual(read(actions, "/message"), "server said no", "message kept after setState");
	actions.destroy();
});

QUnit.test("an explainWhenDisabled action explains on press and does not run", async (assert) => {
	const start = sinon.spy();
	const actions = create({ ready: false }, { start }, ["start"]);
	await actions.execute("start");
	assert.strictEqual(start.callCount, 0, "handler not called although the button is enabled");
	assert.strictEqual(read(actions, "/message"), "T:needReady", "the press explains");
	actions.destroy();
});

QUnit.test("an action start clears an earlier error message", async (assert) => {
	const actions = create(
		{},
		{
			add: () => {
				throw new Error("server said no");
			},
		},
	);
	await actions.execute("add");
	actions.setState({ count: 1 }); // an error message survives state changes...
	assert.strictEqual(read(actions, "/message"), "server said no", "kept after setState");
	await actions.execute("start");
	assert.strictEqual(read(actions, "/message"), "", "...but not the next action");
	actions.destroy();
});

QUnit.test("a disabled reason clears when the next action starts", async (assert) => {
	const actions = create({ count: 1 });
	await actions.execute("add"); // blocked: "T:full"
	await actions.execute("start");
	assert.strictEqual(
		read(actions, "/message"),
		"",
		"the reason does not outlive the next action",
	);
	actions.destroy();
});

QUnit.test(
	"an error outside the handler does not stop the queue",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const start = sinon.spy();
		let broken = false;
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules: {
				...rules,
				add: () => {
					if (!broken) return "enabled";
					broken = false; // fails once, e.g. on one unexpected state combination
					throw new Error("rule bug");
				},
			},
			handlers: { start, add: () => undefined, print: () => undefined },
		});
		const error = this.stub(Log, "error"); // execute() logs programming errors
		broken = true;
		await actions.execute("add"); // resolves, does not reject
		assert.strictEqual(
			read(actions, "/message"),
			FAILED,
			"generic failure text shown without leaking internal error",
		);
		assert.strictEqual(read(actions, "/messageType"), "Error", "as an error");
		assert.strictEqual(error.callCount, 1, "and logged");
		assert.ok(String(error.firstCall.args[1]).includes("rule bug"), "detailed error logged");
		await actions.execute("unknown" as Id);
		assert.strictEqual(
			read(actions, "/message"),
			FAILED,
			"generic failure text for unknown id",
		);
		assert.ok(
			String(error.secondCall.args[1]).includes('unknown action "unknown"'),
			"unknown id logged",
		);
		await actions.execute("start");
		assert.strictEqual(start.callCount, 1, "later actions still run");
		actions.destroy();
	},
);

QUnit.test("destroy while a handler runs ends the queue quietly", async (assert) => {
	const started = deferred();
	const pending = deferred();
	const add = sinon.spy();
	const start = sinon.spy(() => (started.resolve(), pending.promise));
	const actions = create({}, { start, add });
	const first = actions.execute("start");
	const second = actions.execute("add");
	await started.promise;
	assert.strictEqual(start.callCount, 1, "the handler is running when destroy comes");
	actions.destroy();
	pending.resolve();
	const [firstResult, secondResult] = await Promise.all([first, second]);
	assert.strictEqual(firstResult, "executed", "the running handler still completes");
	assert.strictEqual(
		read(actions, "/busy"),
		undefined,
		"destroy empties the model, and the handler settling later does not refill it",
	);
	assert.strictEqual(add.callCount, 0, "the queued action does not run after destroy");
	assert.strictEqual(secondResult, "dropped", "a call queued before destroy resolves dropped");
});

QUnit.test(
	"execute after destroy resolves at once, even behind a stuck handler",
	async (assert) => {
		const started = deferred();
		const add = sinon.spy(() => (started.resolve(), new Promise(() => undefined)));
		const actions = create({}, { add });
		void actions.execute("add"); // e.g. onExit cleared the timer this handler waits for
		await started.promise;
		assert.strictEqual(add.callCount, 1, "the stuck handler is running");
		actions.destroy();
		const outcome = await Promise.race([
			actions.execute("start"),
			new Promise((resolve) => setTimeout(() => resolve("hung"), 50)),
		]);
		assert.strictEqual(outcome, "dropped", "does not queue behind the stuck handler");
	},
);

QUnit.module("actions/ActionState: errors and edge cases");

QUnit.test(
	'getErrorText maps a failure; "" writes no message, undefined keeps the default',
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// V2 ODataModel's error callback (so the promisifier's rejection) carries datajs' generic
		// message; the server text is in responseText.
		const v2Error = {
			message: "HTTP request failed",
			statusCode: 400,
			responseText: JSON.stringify({ error: { message: { value: "HU is locked" } } }),
		};
		const seen: unknown[] = [];
		let mode: "map" | "suppress" | "default" = "map";
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules,
			handlers: {
				start: () => Promise.reject(v2Error),
				add: () => undefined,
				print: () => undefined,
			},
			getErrorText: (error, id) => {
				seen.push(id);
				if (mode === "suppress") return "";
				if (mode === "default") return undefined;
				const { responseText } = error as { responseText: string };
				return (JSON.parse(responseText) as { error: { message: { value: string } } }).error
					.message.value;
			},
		});
		this.stub(Log, "warning");
		await actions.execute("start");
		assert.strictEqual(read(actions, "/message"), "HU is locked", "the server text is shown");
		assert.deepEqual(seen, ["start"], "called with the action id");
		mode = "suppress";
		await actions.execute("start");
		assert.strictEqual(
			read(actions, "/message"),
			"",
			"already shown elsewhere, e.g. Messaging",
		);
		mode = "default";
		await actions.execute("start");
		assert.strictEqual(read(actions, "/message"), "HTTP request failed", "the default text");
		actions.destroy();
	},
);

QUnit.test(
	"a throwing getErrorText shows the handler's error and keeps the queue running",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules,
			handlers: {
				start: () => Promise.reject(new Error("first")),
				add: () => undefined,
				print: () => undefined,
			},
			getErrorText: () => {
				throw new Error("mapper bug");
			},
		});
		this.stub(Log, "warning");
		this.stub(Log, "error");
		assert.strictEqual(await actions.execute("start"), "failed", "counted as failed");
		assert.strictEqual(
			read(actions, "/message"),
			"first",
			"the handler's error, not the mapper's",
		);
		assert.strictEqual(await actions.execute("add"), "executed", "the queue keeps running");
		actions.destroy();
	},
);

QUnit.test(
	"a throwing getText shows the key and does not change the result",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		let broken = false;
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 1, station: true }, // add is disabled, so every update calls getText
			rules,
			handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
			getText: (key) => {
				if (broken) throw new Error("bundle");
				return `T:${key}`;
			},
		});
		const error = this.stub(Log, "error");
		broken = true;
		assert.strictEqual(
			await actions.execute("start"),
			"executed",
			"the handler ran, so executed",
		);
		assert.strictEqual(read(actions, "/add/reason"), "full", "falls back to the key");
		assert.strictEqual(read(actions, "/busy"), false, "busy cleared");
		assert.ok(error.called, "the failing lookup is logged");
		actions.destroy();
	},
);

QUnit.test(
	"a rejection that is not an Error shows its message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// A plain { message } object, as from ODataV2ModelPromisifier (see getErrorText for V2's generic text)
		const actions = create(
			{},
			{ start: () => Promise.reject({ message: "conflict", statusCode: 409 }) },
		);
		this.stub(Log, "warning");
		await actions.execute("start");
		assert.strictEqual(read(actions, "/message"), "conflict", "message, not [object Object]");
		actions.destroy();
	},
);

QUnit.test(
	"a rejection without a message text shows the library's failed text",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		let rejection: unknown;
		const actions = create({}, { start: () => Promise.reject(rejection) });
		const rows: [unknown, string, string][] = [
			["timeout", "timeout", "a rejected string is the message"],
			[new Error(), FAILED, "an Error without a message"],
			[undefined, FAILED, "reject() without a reason, e.g. a dialog cancel"],
			[null, FAILED, "null"],
			[{ statusCode: 500 }, FAILED, "an object without message"],
			[{ message: 5 }, FAILED, "a message that is not a string"],
		];
		this.stub(Log, "warning");
		for (const [value, expected, label] of rows) {
			rejection = value;
			assert.strictEqual(await actions.execute("start"), "failed", `${label}: failed`);
			assert.strictEqual(read(actions, "/message"), expected, label);
		}
		assert.strictEqual(read(actions, "/messageType"), "Error", "as an error");
		actions.destroy();
	},
);

QUnit.test(
	"a throwing model update does not change the result or stop the queue",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const start = sinon.spy();
		const actions = create({}, { start });
		// e.g. a bound formatter throws once
		const setData = this.stub(actions.getModel(), "setData").callThrough();
		setData.onFirstCall().throws(new Error("formatter"));
		const error = this.stub(Log, "error");
		assert.strictEqual(await actions.execute("start"), "executed", "the handler ran");
		assert.strictEqual(start.callCount, 1, "exactly once");
		assert.strictEqual(await actions.execute("start"), "executed", "the next call runs");
		assert.strictEqual(start.callCount, 2, "and calls the handler");
		assert.ok(error.called, "the failing update is logged");
		actions.destroy();
	},
);

QUnit.test(
	"a handler error is logged with its stack",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const error = new TypeError("x is undefined");
		const actions = create(
			{},
			{
				start: () => {
					throw error;
				},
			},
		);
		const warning = this.stub(Log, "warning");
		await actions.execute("start");
		assert.strictEqual(warning.callCount, 1, "logged once");
		assert.strictEqual(
			warning.firstCall.args[1],
			error,
			"with the Error, so the stack survives",
		);
		actions.destroy();
	},
);

QUnit.test("setState without a change keeps the block reason", async (assert) => {
	const actions = create({ ready: false });
	await actions.execute("start");
	actions.setState({ ready: false, count: 0 }); // e.g. a push or poll resending the same values
	assert.strictEqual(read(actions, "/message"), "T:needReady", "the explanation stays");
	actions.setState({ ready: false, count: 1 }); // one value changed
	assert.strictEqual(read(actions, "/message"), "", "a real change still clears it");
	actions.destroy();
});

QUnit.test("setState counts a new object as a change, even with equal content", async (assert) => {
	type Sel = State & { sel: { id: string } };
	const actions = new ActionState<Sel, Id>({
		state: { ready: false, count: 0, station: true, sel: { id: "A" } },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
	});
	await actions.execute("start");
	actions.setState({ sel: { ...actions.getState().sel } }); // e.g. a fresh selection object
	assert.strictEqual(
		actions.getModel().getProperty("/message"),
		"",
		"the block reason is cleared",
	);
	actions.destroy();
});

QUnit.test(
	"one throwing rule does not freeze the view model or busy",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		type Bad = State & { order: { items: unknown[] } | null };
		const actions: ActionState<Bad, Id> = new ActionState<Bad, Id>({
			state: { ready: true, count: 0, station: true, order: { items: [] } },
			rules: {
				...rules,
				add: (s) => (s.order!.items.length < 1 ? "enabled" : disabled("full")),
			},
			handlers: {
				start: () => actions.setState({ order: null, ready: false }),
				add: () => undefined,
				print: () => undefined,
			},
		});
		const error = this.stub(Log, "error");
		await actions.execute("start");
		assert.strictEqual(actions.getModel().getProperty("/busy"), false, "busy is cleared");
		assert.strictEqual(
			actions.getModel().getProperty("/start/enabled"),
			false,
			"other actions still re-derive",
		);
		assert.strictEqual(
			actions.getModel().getProperty("/add/enabled"),
			false,
			"the broken action is disabled",
		);
		assert.strictEqual(
			actions.getModel().getProperty("/add/visible"),
			true,
			"shown as disabled, not hidden",
		);
		assert.ok(error.called, "the rule error is logged");
		actions.destroy();
	},
);

QUnit.test("execute passes its argument to the handler, per queued call", async (assert) => {
	const pending = deferred();
	const seen: unknown[] = [];
	const actions = create(
		{},
		{
			start: async (hu?: unknown) => {
				await pending.promise;
				seen.push(hu);
			},
		},
	);
	const first = actions.execute("start", "HU-1");
	const second = actions.execute("start", "HU-2"); // scanned while the first still runs
	pending.resolve();
	await Promise.all([first, second]);
	assert.deepEqual(seen, ["HU-1", "HU-2"], "each call keeps its own value");
	actions.destroy();
});

QUnit.test(
	"explainWhenDisabled does not narrow the inferred action ids (compile-time)",
	(assert) => {
		// Compile-time guard: without NoInfer, A would be inferred as "close" and "pack" would not type-check.
		const actions = new ActionState({
			state: {},
			rules: { pack: enabled, close: enabled },
			handlers: { pack: () => undefined, close: () => undefined },
			explainWhenDisabled: ["close"],
		});
		actions.destroy();
		assert.expect(0);
	},
);

QUnit.test("getAvailability names an unknown action instead of a TypeError", (assert) => {
	const actions = new ActionState({
		state: {},
		rules: { pack: enabled },
		handlers: { pack: () => undefined },
	});
	assert.throws(
		() => actions.getAvailability("unknown" as "pack"),
		/unknown action "unknown"/,
		"JS callers get the action name",
	);
	actions.destroy();
});

QUnit.test("setState, setMessage, and refresh are no-ops after destroy", (assert) => {
	const actions = create({});
	actions.destroy();
	actions.setState({ count: 99 });
	actions.setMessage("late", "Error");
	actions.refresh();
	assert.strictEqual(read(actions, "/busy"), undefined, "destroyed model stays empty");
	assert.strictEqual(
		read(actions, "/message"),
		undefined,
		"late setMessage does not refill model",
	);
});

QUnit.module("actions/ActionState: packstation ergonomics");

QUnit.test(
	"dropWhileBusy drops concurrent calls (including same-tick calls) without queueing",
	async (assert) => {
		const pending = deferred();
		const seen: unknown[] = [];
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules,
			handlers: {
				start: async (hu?: unknown) => {
					seen.push(hu);
					await pending.promise;
				},
				add: () => undefined,
				print: () => undefined,
			},
			dropWhileBusy: true,
		});

		const first = actions.execute("start", "HU-1");
		const second = actions.execute("start", "HU-2"); // same tick, while first is pending
		assert.strictEqual(await second, "dropped", "concurrent call resolves dropped immediately");
		assert.strictEqual(
			read(actions, "/message"),
			"",
			"dropped call does not overwrite /message",
		);

		pending.resolve();
		assert.strictEqual(await first, "executed", "first call finishes");
		assert.deepEqual(seen, ["HU-1"], "only the first call ran");

		assert.strictEqual(
			await actions.execute("start", "HU-3"),
			"executed",
			"next call after idle runs normally",
		);
		assert.deepEqual(seen, ["HU-1", "HU-3"]);
		actions.destroy();
	},
);

QUnit.test(
	"clearQueueOnError drops queued actions behind a failing handler without clearing the error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Log, "warning");
		const pending = deferred();
		const addSpy = sinon.spy();
		const printSpy = sinon.spy();
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules,
			handlers: {
				start: async () => {
					await pending.promise;
					throw new Error("HU blocked");
				},
				add: addSpy,
				print: printSpy,
			},
			clearQueueOnError: true,
		});

		const first = actions.execute("start");
		const second = actions.execute("add");
		const third = actions.execute("print");
		pending.resolve();

		const [r1, r2, r3] = await Promise.all([first, second, third]);
		assert.strictEqual(r1, "failed", "first call failed");
		assert.strictEqual(r2, "dropped", "second queued call dropped");
		assert.strictEqual(r3, "dropped", "third queued call dropped");
		assert.strictEqual(addSpy.callCount, 0, "queued add handler did not run");
		assert.strictEqual(printSpy.callCount, 0, "queued print handler did not run");
		assert.strictEqual(read(actions, "/message"), "HU blocked", "error message preserved");

		// A fresh call after the failure runs normally
		assert.strictEqual(
			await actions.execute("add"),
			"executed",
			"new call after failure executes",
		);
		assert.strictEqual(addSpy.callCount, 1);
		actions.destroy();
	},
);

QUnit.test("i18n accepts a synchronous ResourceBundle", (assert) => {
	const bundle = { getText: (key: string) => `SYNC:${key}` };
	const actions = new ActionState<State, Id>({
		state: { ready: false, count: 0, station: true },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
		i18n: bundle as never,
	});
	assert.strictEqual(
		read(actions, "/start/reason"),
		"SYNC:needReady",
		"translated synchronously",
	);
	actions.destroy();

	// Explicit getText wins over i18n and skips reading i18n
	const getResourceBundle = sinon.spy();
	const actionsWithGetText = new ActionState<State, Id>({
		state: { ready: false, count: 0, station: true },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
		getText: (key) => `CUSTOM:${key}`,
		i18n: { getResourceBundle } as never,
	});
	assert.strictEqual(
		read(actionsWithGetText, "/start/reason"),
		"CUSTOM:needReady",
		"getText takes precedence over i18n",
	);
	assert.strictEqual(getResourceBundle.callCount, 0, "i18n is not queried when getText is set");
	actionsWithGetText.destroy();
});

QUnit.test("i18n accepts a Promise<ResourceBundle> and refreshes when resolved", async (assert) => {
	let resolveBundle!: (b: { getText(k: string): string }) => void;
	const bundlePromise = new Promise<{ getText(k: string): string }>((r) => {
		resolveBundle = r;
	});
	const actions = new ActionState<State, Id>({
		state: { ready: false, count: 0, station: true },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
		i18n: bundlePromise as never,
	});

	assert.strictEqual(
		read(actions, "/start/reason"),
		"needReady",
		"falls back to key while loading",
	);
	resolveBundle({ getText: (key) => `ASYNC:${key}` });
	await bundlePromise;
	await Promise.resolve();
	assert.strictEqual(
		read(actions, "/start/reason"),
		"ASYNC:needReady",
		"automatically refreshed once bundle resolved",
	);
	actions.destroy();
});

QUnit.test("i18n accepts a ResourceModel (async getResourceBundle)", async (assert) => {
	const bundle = { getText: (key: string) => `MODEL:${key}` };
	const resourceModel = { getResourceBundle: () => Promise.resolve(bundle) };
	const actions = new ActionState<State, Id>({
		state: { ready: false, count: 0, station: true },
		rules,
		handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
		i18n: resourceModel as never,
	});
	await Promise.resolve();
	await Promise.resolve();
	assert.strictEqual(
		read(actions, "/start/reason"),
		"MODEL:needReady",
		"resolved via ResourceModel.getResourceBundle()",
	);
	actions.destroy();
});

QUnit.test(
	"i18n rejection logs error and falls back to keys; destroy before resolve is a no-op",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const errStub = this.stub(Log, "error");
		const actions = new ActionState<State, Id>({
			state: { ready: false, count: 0, station: true },
			rules,
			handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
			i18n: Promise.reject(new Error("network")) as never,
		});
		await Promise.resolve();
		await Promise.resolve();
		assert.strictEqual(read(actions, "/start/reason"), "needReady", "falls back to key");
		assert.ok(errStub.calledOnce, "bundle load failure logged");
		actions.destroy();

		// Destroy before resolve
		let resolveLate!: (b: { getText(k: string): string }) => void;
		const latePromise = new Promise<{ getText(k: string): string }>((r) => {
			resolveLate = r;
		});
		const actions2 = new ActionState<State, Id>({
			state: { ready: false, count: 0, station: true },
			rules,
			handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
			i18n: latePromise as never,
		});
		actions2.destroy();
		resolveLate({ getText: (k) => `LATE:${k}` });
		await latePromise;
		await Promise.resolve();
		assert.strictEqual(
			read(actions2, "/start/reason"),
			undefined,
			"destroyed model stays empty",
		);
	},
);

QUnit.test(
	"constructor rejects prototype-inherited handler keys when not own properties",
	(assert: Assert) => {
		assert.throws(
			() =>
				new ActionState<State, "toString">({
					state: { ready: true, count: 0, station: true },
					rules: { toString: () => "enabled" },
					handlers: {} as unknown as Record<"toString", () => void>,
				}),
			/no handler for action "toString"/,
			"inherited Object.prototype.toString is not accepted as a handler",
		);
	},
);

QUnit.test(
	"getErrorText is not invoked when ActionState is destroyed while a failing handler is in flight",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Log, "warning");
		let rejectHandler!: (err: Error) => void;
		const getErrorText = sinon.spy(() => "mapped");
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules,
			handlers: {
				start: () =>
					new Promise<void>((_res, rej) => {
						rejectHandler = rej;
					}),
				add: () => undefined,
				print: () => undefined,
			},
			getErrorText,
		});

		const pending = actions.execute("start");
		await Promise.resolve();
		actions.destroy();
		rejectHandler(new Error("late failure"));
		assert.strictEqual(await pending, "failed", "still resolves as failed");
		assert.ok(getErrorText.notCalled, "getErrorText skipped after destroy()");
	},
);

QUnit.test("a busy binding can destroy the owner before the handler starts", async (assert) => {
	const start = sinon.spy();
	const actions = new ActionState<State, Id>({
		state: { ready: true, count: 0, station: true },
		rules,
		handlers: { start, add: () => undefined, print: () => undefined },
	});
	const busy = actions.getModel().bindProperty("/busy");
	busy.attachChange(() => {
		if (busy.getValue()) actions.destroy();
	});
	assert.strictEqual(await actions.execute("start"), "dropped");
	assert.notOk(start.called, "no work starts after the owner has been destroyed");
	busy.destroy();
});

QUnit.test(
	"dropWhileBusy allows immediate execute() when /busy transitions to false synchronously during _update()",
	async (assert: Assert) => {
		const pending = deferred();
		const addSpy = sinon.spy();
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules,
			handlers: {
				start: () => pending.promise,
				add: addSpy,
				print: () => undefined,
			},
			dropWhileBusy: true,
		});

		let followUp: Promise<string> | undefined;
		const busyBinding = actions.getModel().bindProperty("/busy");
		busyBinding.attachChange(() => {
			if (busyBinding.getValue() === false && !followUp) {
				followUp = actions.execute("add");
			}
		});

		const first = actions.execute("start");
		await Promise.resolve();
		assert.strictEqual(read(actions, "/busy"), true, "busy while start runs");

		pending.resolve();
		assert.strictEqual(await first, "executed", "first action completes");
		assert.ok(followUp, "follow-up execute triggered synchronously on /busy=false");
		assert.strictEqual(
			await followUp,
			"executed",
			"follow-up execute is not dropped by stale _pendingCount",
		);
		assert.strictEqual(addSpy.callCount, 1, "follow-up handler ran");
		busyBinding.destroy();
		actions.destroy();
	},
);

QUnit.test(
	"constructor rejects empty action id and action ids containing '/'",
	(assert: Assert) => {
		assert.throws(
			() =>
				new ActionState({
					state: {},
					rules: { "": enabled },
					handlers: { "": () => undefined },
				}),
			/invalid action id ""/,
			"empty string action id rejected",
		);
		assert.throws(
			() =>
				new ActionState({
					state: {},
					rules: { "a/b": enabled },
					handlers: { "a/b": () => undefined },
				}),
			/invalid action id "a\/b"/,
			"action id containing '/' rejected",
		);
	},
);

QUnit.test("constructor ignores inherited reserved keys on rules prototype", (assert: Assert) => {
	const proto = { busy: enabled };
	const ownRules = Object.assign(Object.create(proto) as Record<string, Rule<object>>, {
		pack: enabled,
	});
	const actions = new ActionState({
		state: {},
		rules: ownRules,
		handlers: { pack: () => undefined },
	});
	assert.strictEqual(actions.getModel().getProperty("/pack/enabled"), true, "own rule works");
	actions.destroy();
});

QUnit.test(
	"constructor snapshots rules, handlers, and explainWhenDisabled against later mutation",
	async (assert: Assert) => {
		const originalHandler = sinon.spy();
		const rulesMap: Record<"start", Rule<State>> = { start: needReady };
		const handlersMap: Record<"start", () => unknown> = { start: originalHandler };
		const explainList: "start"[] = ["start"];

		const actions = new ActionState<State, "start">({
			state: { ready: false, count: 0, station: true },
			rules: rulesMap,
			handlers: handlersMap,
			explainWhenDisabled: explainList,
		});

		// Mutate caller-owned objects after construction
		rulesMap.start = () => "hidden";
		handlersMap.start = () => {
			throw new Error("mutated handler");
		};
		explainList.length = 0;

		actions.refresh();
		assert.strictEqual(
			actions.getModel().getProperty("/start/visible"),
			true,
			"rules snapshot preserved",
		);
		assert.strictEqual(
			actions.getModel().getProperty("/start/enabled"),
			true,
			"explainWhenDisabled snapshot preserved",
		);

		actions.setState({ ready: true });
		assert.strictEqual(
			await actions.execute("start"),
			"executed",
			"handlers snapshot preserved",
		);
		assert.strictEqual(originalHandler.callCount, 1, "original handler invoked");
		actions.destroy();
	},
);

QUnit.test(
	"constructor logs a warning when both dropWhileBusy and clearQueueOnError are true",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const actions = new ActionState<State, Id>({
			state: { ready: true, count: 0, station: true },
			rules,
			handlers: { start: () => undefined, add: () => undefined, print: () => undefined },
			dropWhileBusy: true,
			clearQueueOnError: true,
		});
		assert.ok(
			warn.calledWithMatch(sinon.match(/clearQueueOnError.*dropWhileBusy/i)),
			"warning logged when both dropWhileBusy and clearQueueOnError are enabled",
		);
		actions.destroy();
	},
);

QUnit.test("isDestroyed reflects instance lifecycle", (assert: Assert) => {
	const actions = create({});
	assert.strictEqual(actions.isDestroyed(), false, "false before destroy()");
	actions.destroy();
	assert.strictEqual(actions.isDestroyed(), true, "true after destroy()");
});
