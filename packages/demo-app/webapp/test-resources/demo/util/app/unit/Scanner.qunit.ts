import Scanner, { visibleWhitespace } from "demo/util/app/controller/Scanner.controller";

const CONTROLLER_NAME = "demo.util.app.controller.Scanner";

QUnit.module("Scanner - visibleWhitespace");

QUnit.test("whitespace-only differences stay visible", (assert: Assert) => {
	assert.strictEqual(
		visibleWhitespace("  42 "),
		'"  42 "',
		"surrounding spaces are inside quotes",
	);
	assert.notStrictEqual(
		visibleWhitespace(" 42"),
		visibleWhitespace("42"),
		"padded differs from bare",
	);
});

QUnit.test("an empty or absent value reads (empty)", (assert: Assert) => {
	assert.strictEqual(visibleWhitespace(""), "(empty)", "empty string");
	assert.strictEqual(visibleWhitespace(undefined), "(empty)", "undefined");
	assert.strictEqual(visibleWhitespace(null), "(empty)", "null");
});

QUnit.module("Scanner - parsers");

QUnit.test("onParsePadded extracts digits and pads to eight", (assert: Assert) => {
	const controller = new Scanner(CONTROLLER_NAME);
	assert.strictEqual(controller.onParsePadded("ab12"), "00000012", "padded to 8");
	assert.strictEqual(controller.onParsePadded("123456789"), "123456789", "never truncated");
	assert.strictEqual(controller.onParsePadded("abc"), "", "empty digit extract stays empty");
	controller.destroy();
});

QUnit.test("onParseFailing throws for FAIL input and uppercases otherwise", (assert: Assert) => {
	const controller = new Scanner(CONTROLLER_NAME);
	assert.throws(() => controller.onParseFailing("FAIL-123"), "throws so ScannerInput falls back");
	assert.strictEqual(controller.onParseFailing("abc"), "ABC", "normal input is transformed");
	controller.destroy();
});

QUnit.module("Scanner - actions");

QUnit.test(
	"onTry fills the targeted input with the sample and focuses it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Scanner(CONTROLLER_NAME);
		const input = { setValue: this.spy(), focus: this.spy() };
		const byId = this.stub(controller, "byId").returns(input as never);
		const data: Record<string, string> = { target: "padded", sample: "ab12" };
		const button = { data: (key: string) => data[key] };

		controller.onTry({ getSource: () => button } as never);

		assert.ok(byId.calledOnceWithExactly("padded"), "looks up the target input");
		assert.ok(input.setValue.calledOnceWithExactly("ab12"), "sample filled in");
		assert.ok(input.focus.calledOnce, "input focused");
		controller.destroy();
	},
);

QUnit.test(
	"onOpenGs1 navigates to the scannerGs1 route",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Scanner(CONTROLLER_NAME);
		const navTo = this.spy();
		this.stub(controller, "getRouter").returns({ navTo } as never);

		controller.onOpenGs1();

		assert.ok(navTo.calledOnceWithExactly("scannerGs1"), "route name");
		controller.destroy();
	},
);
