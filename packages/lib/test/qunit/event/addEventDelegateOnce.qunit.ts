import Input from "sap/m/Input";
import MenuItem from "sap/m/MenuItem";
import Control from "sap/ui/core/Control";
import Item from "sap/ui/core/Item";
import VBox from "sap/m/VBox";
import SaveAction from "sap/m/semantic/SaveAction";
import JSONModel from "sap/ui/model/json/JSONModel";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import addEventDelegateOnce from "ui5/misc/util/event/addEventDelegateOnce";
import ConfirmAction from "ui5/misc/util/actions/ConfirmAction";

QUnit.module("addEventDelegateOnce");

QUnit.test("invalid targets fail at registration", (assert) => {
	for (const target of [null, undefined, "myInput", document.body, { addEventDelegate() {} }]) {
		assert.throws(
			() => Reflect.apply(addEventDelegateOnce, undefined, [target, "onclick", () => {}]),
			/Expected a live UI5 element/,
		);
	}
});

QUnit.test("rejects misspelled methods, invalid callbacks and destroyed controls", (assert) => {
	const input = new Input();
	try {
		for (const method of ["onChange", "onPress", "onAfterRender"]) {
			assert.throws(
				() => Reflect.apply(addEventDelegateOnce, undefined, [input, method, () => {}]),
				TypeError,
			);
		}
		assert.throws(
			() => Reflect.apply(addEventDelegateOnce, undefined, [input, "onclick", null]),
			TypeError,
		);
	} finally {
		input.destroy();
	}
	assert.throws(() => addEventDelegateOnce(input, "onclick", () => {}), TypeError);
});

QUnit.test("only legacy proxy menu items reject one-shot delegates", async (assert) => {
	const item = new MenuItem({ text: "Save" });
	let keys = 0;
	let renders = 0;
	try {
		if (!(item instanceof Control)) {
			assert.throws(() => addEventDelegateOnce(item, "onkeydown", () => {}), TypeError);
			return;
		}
		addEventDelegateOnce(item, "onkeydown", () => keys++);
		addEventDelegateOnce(item, "onAfterRendering", () => renders++);
		item.placeAt("qunit-fixture");
		await nextUIUpdate();
		for (let i = 0; i < 2; i++) {
			item.getDomRef()!.dispatchEvent(
				new KeyboardEvent("keydown", { key: "a", bubbles: true }),
			);
		}
		assert.strictEqual(renders, 1);
		assert.strictEqual(keys, 1);
	} finally {
		item.destroy();
	}
});

QUnit.test(
	"non-control elements can handle browser events but have no rendering hook",
	(assert) => {
		const item = new Item();
		try {
			assert.throws(
				() =>
					Reflect.apply(addEventDelegateOnce, undefined, [
						item,
						"onAfterRendering",
						() => {},
					]),
				TypeError,
			);
			assert.throws(
				() =>
					Reflect.apply(addEventDelegateOnce, undefined, [
						item,
						"onBeforeRendering",
						() => {},
					]),
				TypeError,
			);
			const cancel = addEventDelegateOnce(item, "onkeydown", () => {});
			assert.ok(cancel);
			cancel();
		} finally {
			item.destroy();
		}
	},
);

for (const method of ["onBeforeRendering", "onAfterRendering"] as const) {
	QUnit.test(
		method + " on a template preserves subsequent rendering delegates on v4 clones",
		async (assert) => {
			const template = new ConfirmAction({ text: "Save" });
			const cancel = addEventDelegateOnce(template, method, () =>
				assert.ok(false, "clone invoked original"),
			);
			const clone = template.clone();
			const parent = new VBox({ items: [clone] });
			const originalParent = new VBox({ items: [template] });
			try {
				parent.placeAt("qunit-fixture");
				await nextUIUpdate();
				cancel();
				originalParent.placeAt("qunit-fixture");
				await nextUIUpdate();
				const originalRender = sinon.spy(template, "onAfterRendering");
				originalParent.invalidate();
				await nextUIUpdate();
				assert.ok(
					originalRender.notCalled,
					"cancel after clone render restores original skipping",
				);
				let renders = 0;
				clone.addEventDelegate({
					onAfterRendering() {
						renders++;
					},
				});
				parent.invalidate();
				await nextUIUpdate();
				assert.strictEqual(
					renders,
					1,
					"normal rendering delegate prevents skipping the clone",
				);
			} finally {
				cancel();
				parent.destroy();
				originalParent.destroy();
			}
		},
	);
}

QUnit.test("a semantic proxy cannot register a clone-bound callback", (assert) => {
	const action = new SaveAction();
	try {
		assert.throws(
			() =>
				Reflect.apply(addEventDelegateOnce, undefined, [
					action,
					"onAfterRendering",
					() => {},
				]),
			TypeError,
		);
		assert.throws(
			() => Reflect.apply(addEventDelegateOnce, undefined, [action, "onkeydown", () => {}]),
			TypeError,
		);
	} finally {
		action.destroy();
	}
});

QUnit.test("destroy during dispatch suppresses a queued callback", async (assert) => {
	const input = new Input();
	let calls = 0;
	input.addEventDelegate({
		onAfterRendering() {
			input.destroy();
		},
	});
	addEventDelegateOnce(input, "onAfterRendering", () => calls++);
	input.placeAt("qunit-fixture");
	await nextUIUpdate();
	assert.strictEqual(calls, 0);
});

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
