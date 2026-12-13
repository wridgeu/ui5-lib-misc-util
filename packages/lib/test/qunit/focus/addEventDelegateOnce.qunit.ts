import Input from "sap/m/Input";
import VBox from "sap/m/VBox";
import JSONModel from "sap/ui/model/json/JSONModel";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import addEventDelegateOnce from "ui5/misc/util/focus/addEventDelegateOnce";

QUnit.module("addEventDelegateOnce");

QUnit.test(
	"aggregation binding clones do not consume their template's rendering request",
	async (assert) => {
		const template = new Input();
		const model = new JSONModel({ rows: [{}, {}] });
		const parent = new VBox();
		let calls = 0;
		addEventDelegateOnce(template, "onAfterRendering", () => calls++);
		try {
			parent.setModel(model);
			parent.bindAggregation("items", { path: "/rows", template, templateShareable: true });
			parent.placeAt("qunit-fixture");
			await nextUIUpdate();
			assert.strictEqual(parent.getItems().length, 2);
			assert.strictEqual(calls, 0);
			template.placeAt("qunit-fixture");
			await nextUIUpdate();
			assert.strictEqual(calls, 1);
		} finally {
			parent.destroy();
			template.destroy();
			model.destroy();
		}
	},
);

QUnit.test(
	"a child keydown is delivered once to the registered parent, even on re-entry",
	async (assert) => {
		const child = new Input();
		const parent = new VBox({ items: [child] });
		const send = () =>
			child
				.getFocusDomRef()!
				.dispatchEvent(
					new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }),
				);
		try {
			parent.placeAt("qunit-fixture");
			await nextUIUpdate();
			let calls = 0;
			const cancel = addEventDelegateOnce(parent, "onkeydown", function (event) {
				calls++;
				assert.strictEqual(this, parent);
				assert.strictEqual(event.target, child.getFocusDomRef());
				event.preventDefault();
				if (calls === 1) send();
			});
			assert.notOk(send(), "callback can cancel the original browser event");
			assert.ok(send(), "later dispatches are unaffected");
			cancel();
			assert.strictEqual(calls, 1);
		} finally {
			parent.destroy();
		}
	},
);

QUnit.test(
	"pseudo-event registrations are independent across clones and cancellations",
	async (assert) => {
		const original = new Input();
		const calls: string[] = [];
		const cancel = addEventDelegateOnce(original, "onsapenter", () => calls.push("cancelled"));
		addEventDelegateOnce(original, "onsapenter", () => calls.push("first"));
		addEventDelegateOnce(original, "onsapenter", () => calls.push("second"));
		const clone = original.clone();
		try {
			cancel();
			cancel();
			original.placeAt("qunit-fixture");
			clone.placeAt("qunit-fixture");
			await nextUIUpdate();
			const enter = (input: Input) =>
				input
					.getFocusDomRef()!
					.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
			enter(clone);
			assert.deepEqual(calls, [], "clone cannot consume the original requests");
			enter(original);
			enter(original);
			assert.deepEqual(calls, ["first", "second"]);
		} finally {
			clone.destroy();
			original.destroy();
		}
	},
);

QUnit.test("a cancelled delegate already queued for dispatch stays inert", async (assert) => {
	const input = new Input();
	try {
		let calls = 0;
		addEventDelegateOnce(input, "onAfterRendering", () => cancel());
		const cancel = addEventDelegateOnce(input, "onAfterRendering", () => calls++);
		input.placeAt("qunit-fixture");
		await nextUIUpdate();
		assert.strictEqual(calls, 0);
	} finally {
		input.destroy();
	}
});
