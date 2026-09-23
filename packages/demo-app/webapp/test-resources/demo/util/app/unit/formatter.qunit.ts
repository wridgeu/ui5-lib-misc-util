import { trayRotation } from "demo/util/app/model/formatter";

QUnit.module("formatter - trayRotation");

QUnit.test("maps the service's orientation values onto degrees", (assert: Assert) => {
	assert.strictEqual(trayRotation("ROT000"), 0, "ROT000 is unrotated");
	assert.strictEqual(trayRotation("ROT090"), 90, "ROT090 is a quarter turn");
	assert.strictEqual(trayRotation("ROT180"), 180, "ROT180 is a half turn");
	assert.strictEqual(trayRotation("ROT270"), 270, "ROT270 is three quarters");
});

QUnit.test("an absent or unknown orientation reads as unrotated", (assert: Assert) => {
	// A formatter runs with undefined inputs during binding setup, and a
	// value the mapping does not know must not cost the whole grid.
	assert.strictEqual(trayRotation(undefined), 0, "undefined");
	assert.strictEqual(trayRotation(null), 0, "null");
	assert.strictEqual(trayRotation(""), 0, "empty string");
	assert.strictEqual(trayRotation("ROT045"), 0, "a value outside the mapping");
});

QUnit.test("a prototype member name is not an orientation", (assert: Assert) => {
	// Regression: the lookup indexed a plain object literal with a
	// backend-supplied `Edm.String(40)`, so these resolved to the inherited
	// prototype member. A function is not nullish, so it survived the `?? 0`
	// fallback and reached a numeric UI5 property.
	for (const name of ["toString", "constructor", "valueOf", "hasOwnProperty", "__proto__"]) {
		assert.strictEqual(trayRotation(name), 0, `${name} reads as unrotated`);
	}
});
