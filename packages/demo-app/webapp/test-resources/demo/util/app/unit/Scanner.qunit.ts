import { scanner } from "demo/util/app/model/formatter";
import { padded, rejectFail, digitsThenStrip } from "demo/util/app/model/parsers";
import Scanner from "demo/util/app/controller/Scanner.controller";

const CONTROLLER_NAME = "demo.util.app.controller.Scanner";

QUnit.module("Scanner - visibleWhitespace");

QUnit.test("whitespace-only differences stay visible", (assert: Assert) => {
	assert.strictEqual(
		scanner.visibleWhitespace("  42 "),
		'"  42 "',
		"surrounding spaces are inside quotes",
	);
	assert.notStrictEqual(
		scanner.visibleWhitespace(" 42"),
		scanner.visibleWhitespace("42"),
		"padded differs from bare",
	);
});

QUnit.test("an empty or absent value reads (empty)", (assert: Assert) => {
	assert.strictEqual(scanner.visibleWhitespace(""), "(empty)", "empty string");
	assert.strictEqual(scanner.visibleWhitespace(undefined), "(empty)", "undefined");
	assert.strictEqual(scanner.visibleWhitespace(null), "(empty)", "null");
});

QUnit.module("Scanner - parsers");

QUnit.test("padded extracts digits and pads to eight", (assert: Assert) => {
	assert.strictEqual(digitsThenStrip("ab00012"), "12");
	assert.strictEqual(padded("ab12"), "00000012", "padded to 8");
	assert.strictEqual(padded("123456789"), "123456789", "never truncated");
	assert.strictEqual(padded("abc"), "", "empty digit extract stays empty");
});

QUnit.test("rejectFail throws for FAIL input and uppercases otherwise", (assert: Assert) => {
	assert.throws(() => rejectFail("FAIL-123"), "throws so ScannerInput falls back");
	assert.strictEqual(rejectFail("abc"), "ABC", "normal input is transformed");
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
