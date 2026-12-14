import NumberFormat from "sap/ui/core/format/NumberFormat";
import Message from "sap/ui/core/message/Message";
import {
	grid,
	messaging,
	scanner,
	barcodeLabel,
	decimal2,
	ewmPackstation,
	lightBar,
	quantityWithUnit,
} from "demo/util/app/model/formatter";
import { normalizeBarcode } from "demo/util/app/model/parsers";
const { huItem, huState, trayRotation, lastEvent, selectedCompartment } = grid;
const { messageButtonIcon, messageButtonType } = messaging;
const { gs1FieldValue } = scanner;

QUnit.module("formatter - event log");
QUnit.test("returns the newest log line", (assert) => {
	assert.strictEqual(lastEvent("[1] new\n[0] old\n"), "[1] new");
	assert.strictEqual(lastEvent(undefined), "");
});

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

QUnit.module("formatter - normalizeBarcode & decimal2");

QUnit.test("normalizeBarcode trims whitespace and uppercases input", (assert: Assert) => {
	assert.strictEqual(normalizeBarcode("  hu-tote-1710-01 \t"), "HU-TOTE-1710-01");
	assert.strictEqual(normalizeBarcode("   "), "");
});

QUnit.test(
	"decimal2 formats finite numbers with 2 locale-aware fraction digits",
	(assert: Assert) => {
		const fmt = NumberFormat.getFloatInstance({ minFractionDigits: 2, maxFractionDigits: 2 });
		assert.strictEqual(decimal2(12.5), fmt.format(12.5), "number formatted to 2 decimals");
		assert.strictEqual(decimal2("3.146"), fmt.format(3.146), "numeric string formatted");
		assert.strictEqual(decimal2(null), "", "null returns empty string");
		assert.strictEqual(decimal2(undefined), "", "undefined returns empty string");
		assert.strictEqual(decimal2(""), "", "empty string returns empty string");
		assert.strictEqual(decimal2(Number.NaN), "", "NaN returns empty string");
	},
);

QUnit.module("formatter - ewmPackstation");

QUnit.test(
	"maps task and compartment status values to semantic states and labels",
	(assert: Assert) => {
		assert.strictEqual(ewmPackstation.taskStatusState("CONF"), "Success");
		assert.strictEqual(ewmPackstation.taskStatusState("PART"), "Warning");
		assert.strictEqual(ewmPackstation.taskStatusState("EXCP"), "Error");
		assert.strictEqual(ewmPackstation.taskStatusState("OPEN"), "Information");
		assert.strictEqual(ewmPackstation.taskStatusState("toString"), "Information");

		assert.strictEqual(ewmPackstation.taskNumberState("CONF"), "Success");
		assert.strictEqual(ewmPackstation.taskNumberState("EXCP"), "Error");
		assert.strictEqual(ewmPackstation.taskNumberState("OPEN"), "None");

		assert.strictEqual(
			ewmPackstation.compartmentStatusText(
				true,
				"P1",
				"WT1",
				1,
				3,
				"EA",
				"Blocked",
				"Empty",
				"Other",
			),
			"Blocked",
		);
		assert.strictEqual(
			ewmPackstation.compartmentStatusText(
				false,
				"",
				"",
				0,
				0,
				"",
				"Blocked",
				"Empty",
				"Other",
			),
			"Empty",
		);
		assert.strictEqual(
			ewmPackstation.compartmentStatusText(
				false,
				"P1",
				"",
				0,
				0,
				"EA",
				"Blocked",
				"Empty",
				"Other",
			),
			"Other",
		);
		assert.strictEqual(
			ewmPackstation.compartmentStatusText(
				false,
				"P1",
				"WT1",
				1,
				3,
				"EA",
				"Blocked",
				"Empty",
				"Other",
			),
			"1/3 EA",
		);

		assert.strictEqual(ewmPackstation.compartmentStatusState(true, "OPEN", "WT1"), "Error");
		assert.strictEqual(ewmPackstation.compartmentStatusState(false, "EXCP", "WT1"), "Error");
		assert.strictEqual(ewmPackstation.compartmentStatusState(false, "CONF", "WT1"), "Success");
		assert.strictEqual(
			ewmPackstation.compartmentStatusState(false, "OPEN", "WT1"),
			"Information",
		);
		assert.strictEqual(ewmPackstation.compartmentStatusState(false, "", ""), "None");
	},
);

QUnit.module("formatter - gs1FieldValue");

QUnit.test(
	"formats Date in local calendar time, passes primitives, blanks nullish",
	(assert: Assert) => {
		assert.strictEqual(
			gs1FieldValue(new Date(2026, 2, 5)),
			"2026-03-05",
			"local date preserved",
		);
		assert.strictEqual(gs1FieldValue("ABC-123"), "ABC-123", "string");
		assert.strictEqual(gs1FieldValue(42), "42", "number");
		assert.strictEqual(gs1FieldValue(null), "", "null");
		assert.strictEqual(gs1FieldValue(undefined), "", "undefined");
	},
);

QUnit.module("formatter - quantityWithUnit");

QUnit.test("formats finite numbers with 3 decimals and optional trimmed unit", (assert: Assert) => {
	const fmt = NumberFormat.getFloatInstance({ decimals: 3 });
	assert.strictEqual(
		quantityWithUnit(1234.5, " KG "),
		`${fmt.format(1234.5)} KG`,
		"numeric value with trimmed unit",
	);
	assert.strictEqual(
		quantityWithUnit("12.5", "EA"),
		`${fmt.format(12.5)} EA`,
		"numeric string parsed",
	);
	assert.strictEqual(
		quantityWithUnit(0, "   "),
		fmt.format(0),
		"zero formats without trailing space when unit is blank",
	);
	assert.strictEqual(quantityWithUnit(null, "KG"), "", "null returns empty");
	assert.strictEqual(quantityWithUnit(undefined, "KG"), "", "undefined returns empty");
	assert.strictEqual(quantityWithUnit("", "KG"), "", "empty string returns empty");
	assert.strictEqual(quantityWithUnit("not-a-number", "KG"), "", "NaN returns empty");
	assert.strictEqual(
		quantityWithUnit(Number.POSITIVE_INFINITY, "KG"),
		"",
		"Infinity returns empty",
	);
});

QUnit.module("formatter - huState");

QUnit.test("maps material and lock flags in precedence order", (assert: Assert) => {
	assert.strictEqual(
		huState("1", true, true, true, true),
		"Material",
		"material short-circuits before lock flags",
	);
	assert.strictEqual(
		huState("2", true, true, true, true),
		"MovementBlocked",
		"movementBlocked takes top lock precedence",
	);
	assert.strictEqual(
		huState("2", false, true, true, true),
		"ContentBlocked",
		"contentBlocked beats closed and inStock",
	);
	assert.strictEqual(huState("2", false, false, true, true), "Closed", "closed beats inStock");
	assert.strictEqual(huState("2", false, false, false, true), "InStock", "inStock fallback");
	assert.strictEqual(huState(undefined, null, null, null, null), "", "all falsy returns empty");
});

QUnit.module("formatter - huItem");

QUnit.test("title, subtitle and movable branch on HandlingUnitTypeOfContent", (assert: Assert) => {
	const fmt = NumberFormat.getFloatInstance({ decimals: 3 });

	assert.strictEqual(huItem.title("2", "HU-99", "MAT-1"), "HU-99", "nested HU title");
	assert.strictEqual(huItem.title("1", "HU-99", "MAT-1"), "MAT-1", "material title");
	assert.strictEqual(huItem.title("2", null, "MAT-1"), "", "missing nested HU title");
	assert.strictEqual(huItem.title("9", "HU-99", "MAT-1"), "", "unknown content type title");

	assert.strictEqual(
		huItem.subtitle("2", 5, "KG", 10, "EA"),
		`${fmt.format(5)} KG`,
		"nested HU uses gross weight",
	);
	assert.strictEqual(
		huItem.subtitle("1", 5, "KG", 10, "EA"),
		`${fmt.format(10)} EA`,
		"material uses quantity",
	);
	assert.strictEqual(huItem.subtitle(undefined, 5, "KG", 10, "EA"), "", "unknown type subtitle");

	assert.strictEqual(huItem.movable("2", true), false, "movement-blocked nested HU is pinned");
	assert.strictEqual(huItem.movable("2", false), true, "unblocked nested HU is movable");
	assert.strictEqual(huItem.movable("1", true), true, "material items stay movable");
	assert.strictEqual(huItem.movable(undefined, undefined), true, "undefined inputs stay movable");
});

QUnit.module("formatter - message button");

QUnit.test("the most severe message picks the button type and icon", (assert: Assert) => {
	type Type = "Error" | "Warning" | "Success" | "Information";
	const of = (...types: Type[]) => types.map((type) => new Message({ type, message: type }));
	assert.strictEqual(messageButtonType(of("Information", "Error", "Warning")), "Negative");
	assert.strictEqual(
		messageButtonIcon(of("Information", "Error", "Warning")),
		"sap-icon://error",
	);
	assert.strictEqual(messageButtonType(of("Success", "Warning")), "Critical");
	assert.strictEqual(messageButtonType(of("Information", "Success")), "Success");
	assert.strictEqual(messageButtonType(of("Information")), "Neutral");
	assert.strictEqual(messageButtonIcon(of("Information")), "sap-icon://information");
	assert.strictEqual(messageButtonType(undefined), "Neutral", "formatters run with undefined");
});

QUnit.module("formatter - ewmPackstation transfer & DnD");

QUnit.test("canDragTransfer, dragReadyAttr, and transfer dialog formatters", (assert: Assert) => {
	assert.strictEqual(ewmPackstation.canDragTransfer({ id: "HU-1" }, false, "layout"), true);
	assert.strictEqual(ewmPackstation.canDragTransfer(null, false, "layout"), false);
	assert.strictEqual(ewmPackstation.canDragTransfer({ id: "HU-1" }, true, "layout"), false);
	assert.strictEqual(ewmPackstation.canDragTransfer({ id: "HU-1" }, false, "summary"), false);
	assert.strictEqual(ewmPackstation.dragReadyAttr({ id: "HU-1" }, false, "layout"), "true");
	assert.strictEqual(ewmPackstation.dragReadyAttr({ id: "HU-1" }, false, "summary"), "false");

	assert.strictEqual(ewmPackstation.canPartialTransfer(2), true);
	assert.strictEqual(ewmPackstation.canPartialTransfer(1), false);
	assert.strictEqual(ewmPackstation.canPartialTransfer(undefined), false);
	assert.strictEqual(ewmPackstation.isPartialTransferMode("partial"), true);
	assert.strictEqual(ewmPackstation.isPartialTransferMode("full"), false);

	assert.strictEqual(ewmPackstation.isTransferConfirmEnabled(false, 2, 3), true);
	assert.strictEqual(ewmPackstation.isTransferConfirmEnabled(true, 2, 3), false);
	assert.strictEqual(ewmPackstation.isTransferConfirmEnabled(false, 1.5, 3), false);
	assert.strictEqual(ewmPackstation.isTransferConfirmEnabled(false, 0, 3), false);
	assert.strictEqual(ewmPackstation.isTransferConfirmEnabled(false, 4, 3), false);
	assert.strictEqual(ewmPackstation.isTransferConfirmEnabled(false, Number.NaN, 3), false);
});

QUnit.module("formatter - lightBar");

QUnit.test(
	"derives slot visibility, operator badges, quantity cues, and step text",
	(assert: Assert) => {
		assert.strictEqual(lightBar.isActive("lightbar-opA"), true);
		assert.strictEqual(lightBar.isActive("lightbar-opB"), true);
		assert.strictEqual(lightBar.isActive("lightbar-done"), false);
		assert.strictEqual(lightBar.isActive("lightbar-dim"), false);
		assert.strictEqual(lightBar.isDone("lightbar-done"), true);
		assert.strictEqual(lightBar.isDone("lightbar-opA"), false);

		assert.strictEqual(lightBar.hasOperator("opA"), true);
		assert.strictEqual(lightBar.hasOperator("opB"), true);
		assert.strictEqual(lightBar.hasOperator(""), false);
		assert.strictEqual(lightBar.operatorTag("opA"), "OP-A");
		assert.strictEqual(lightBar.operatorTag("opB"), "OP-B");
		assert.strictEqual(lightBar.operatorTag(""), "");
		assert.strictEqual(lightBar.operatorState("opA"), "Information");
		assert.strictEqual(lightBar.operatorState("opB"), "Warning");
		assert.strictEqual(lightBar.operatorState(""), "None");

		assert.strictEqual(lightBar.quantityCue(4), "×4");
		assert.strictEqual(lightBar.quantityCue(0), "");
		assert.strictEqual(lightBar.nextStepButtonType("Success"), "Emphasized");
		assert.strictEqual(lightBar.nextStepButtonType("Information"), "Default");
		assert.strictEqual(
			lightBar.stationStepText("{0} · Step {1} / {2}", "Put-Wall Lane A", 0, 5),
			"Put-Wall Lane A · Step 1 / 5",
		);
	},
);

QUnit.module("formatter - barcodeLabel");

QUnit.test("derives text visibility, format badge, and SSCC validation state", (assert: Assert) => {
	assert.strictEqual(barcodeLabel.hasText("FRAGILE"), true);
	assert.strictEqual(barcodeLabel.hasText("   "), false);
	assert.strictEqual(barcodeLabel.hasText(undefined), false);

	assert.strictEqual(barcodeLabel.formatLabel("A6", "4×6 in", "A6"), "A6");
	assert.strictEqual(barcodeLabel.formatLabel("4x6", "4×6 in", "A6"), "4×6 in");

	assert.strictEqual(barcodeLabel.ssccValueState("", ""), "Warning");
	assert.strictEqual(barcodeLabel.ssccValueState("(00)123", "Bad length"), "Error");
	assert.strictEqual(barcodeLabel.ssccValueState("(00)006141411234567890", ""), "None");

	assert.strictEqual(barcodeLabel.ssccValueStateText("", "", "Required"), "Required");
	assert.strictEqual(
		barcodeLabel.ssccValueStateText("(00)123", "Bad length", "Required"),
		"Bad length",
	);
	assert.strictEqual(
		barcodeLabel.ssccValueStateText("(00)006141411234567890", "", "Required"),
		"",
	);

	assert.strictEqual(barcodeLabel.isExportable("(00)006141411234567890", ""), true);
	assert.strictEqual(barcodeLabel.isExportable("   ", ""), false);
	assert.strictEqual(barcodeLabel.isExportable("(00)123", "Bad length"), false);
});

QUnit.module("formatter - selected compartment");
QUnit.test(
	"selectedCompartment tolerates missing inputs and prefers the item title",
	function (assert: Assert) {
		const items = [{ key: "A", title: "Bin A" }, { huident: "HU-1" }];

		assert.strictEqual(selectedCompartment(undefined, "none"), "none", "No key shows the hint");
		assert.strictEqual(selectedCompartment("", undefined, undefined), "", "No hint, no throw");
		assert.strictEqual(selectedCompartment("A", "none", items), "Bin A (A)", "Title and key");
		assert.strictEqual(
			selectedCompartment("HU-1", "none", items),
			"HU-1",
			"EWM item without title",
		);
		assert.strictEqual(
			selectedCompartment("zzz", "none", items),
			"zzz",
			"Unmatched key stays visible",
		);
		assert.strictEqual(
			selectedCompartment("A", "none", undefined),
			"A",
			"Items not loaded yet",
		);
	},
);

QUnit.test("selectedCompartment matches an empty key only by that key", function (assert: Assert) {
	assert.strictEqual(
		selectedCompartment("HU-1", "none", [{ key: "", huident: "HU-1", title: "Wrong" }]),
		"HU-1",
		"An empty key does not fall through to huident",
	);
});

QUnit.test("message count hides an empty message list", (assert: Assert) => {
	assert.strictEqual(messaging.messageCount(undefined), "");
	assert.strictEqual(messaging.messageCount([]), "");
	assert.strictEqual(messaging.messageCount([new Message()]), "1");
});
