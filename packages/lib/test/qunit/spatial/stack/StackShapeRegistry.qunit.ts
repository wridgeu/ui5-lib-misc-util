import {
	getStackShape,
	listStackShapes,
	registerStackShape,
	resetStackShapes,
	unregisterStackShape,
	type StackShapeRenderer,
} from "ui5/misc/util/spatial/stack/StackShapeRegistry";

QUnit.module("spatial/stack/StackShapeRegistry", {
	afterEach() {
		resetStackShapes();
	},
});

QUnit.test(
	"supports custom registration, whitespace guard, name trimming, and reversible built-in override",
	(assert) => {
		const custom: StackShapeRenderer = {
			renderIso() {},
			renderElevation() {},
			renderTop() {},
		};
		const originalBox = getStackShape("Box");
		assert.strictEqual(unregisterStackShape("Box"), false, "unmodified built-in returns false");

		const beforeCount = listStackShapes().length;
		registerStackShape("   ", custom);
		assert.strictEqual(
			listStackShapes().length,
			beforeCount,
			"whitespace-only name is ignored",
		);

		registerStackShape(" CustomBarrel ", custom);
		assert.strictEqual(getStackShape("CustomBarrel"), custom);
		assert.strictEqual(unregisterStackShape(" CustomBarrel "), true);
		assert.strictEqual(getStackShape("CustomBarrel"), originalBox, "unknown falls back to Box");

		registerStackShape("Box", custom);
		assert.strictEqual(getStackShape("Box"), custom);
		assert.strictEqual(
			getStackShape("UnknownShape"),
			custom,
			"unknown falls back to overridden Box",
		);
		assert.strictEqual(unregisterStackShape("Box"), true, "removes custom override on Box");
		assert.strictEqual(getStackShape("Box"), originalBox, "restores original built-in Box");
	},
);
