import Log from "sap/base/Log";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import "ui5/misc/util/library";
import CellGrid from "ui5/misc/util/gridvis/cellgrid/CellGrid";
import CellGridItem from "ui5/misc/util/gridvis/cellgrid/CellGridItem";
import { getStateText, normalizeBuiltInState } from "ui5/misc/util/gridvis/StateText";
import { toCssTextAlign } from "ui5/misc/util/gridvis/TextAlign";

QUnit.module("gridvis StateText");

QUnit.test("built-in states resolve to library texts case-insensitively", (assert: Assert) => {
	assert.strictEqual(getStateText("error"), "Error");
	assert.strictEqual(getStateText("warning"), "Warning");
	assert.strictEqual(getStateText("success"), "Success");
	assert.strictEqual(getStateText("information"), "Information");
	assert.strictEqual(getStateText("Error"), "Error");
	assert.strictEqual(getStateText("Warning"), "Warning");
	assert.strictEqual(getStateText("Success"), "Success");
	assert.strictEqual(getStateText("Information"), "Information");
});

QUnit.test("normalizeBuiltInState lowercases built-in ValueState names only", (assert: Assert) => {
	assert.strictEqual(normalizeBuiltInState("Error"), "error");
	assert.strictEqual(normalizeBuiltInState("WARNING"), "warning");
	assert.strictEqual(normalizeBuiltInState("Success"), "success");
	assert.strictEqual(normalizeBuiltInState("Information"), "information");
	assert.strictEqual(normalizeBuiltInState("Picked"), "Picked", "custom states keep original case");
	assert.strictEqual(
		normalizeBuiltInState("toString"),
		"toString",
		"prototype keys are not states",
	);
	assert.strictEqual(normalizeBuiltInState(""), "");
});

QUnit.test("consumer-defined and empty states are returned verbatim", (assert: Assert) => {
	assert.strictEqual(getStateText("picked"), "picked");
	assert.strictEqual(getStateText("Picked"), "Picked");
	assert.strictEqual(getStateText("toString"), "toString", "prototype keys are not states");
	assert.strictEqual(getStateText(""), "");
});

QUnit.test(
	"normalizeBuiltInState rejects invalid CSS class tokens and logs a warning",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warnStub = this.stub(Log, "warning");
		assert.strictEqual(normalizeBuiltInState("  Error  "), "error", "trims built-in state");
		assert.strictEqual(
			getStateText("  Error  "),
			"Error",
			"getStateText trims built-in states to match normalizeBuiltInState",
		);
		assert.strictEqual(
			normalizeBuiltInState("in-progress_2"),
			"in-progress_2",
			"allows hyphens, underscores, and alphanumerics",
		);
		assert.strictEqual(normalizeBuiltInState("   "), "", "whitespace-only returns empty");
		assert.strictEqual(
			normalizeBuiltInState("In Progress"),
			"",
			"rejects whitespace inside custom state",
		);
		assert.strictEqual(
			normalizeBuiltInState('foo" onclick="alert(1)'),
			"",
			"rejects quotes and injection payloads",
		);
		assert.strictEqual(
			getStateText("In Progress"),
			"In Progress",
			"screen-reader text still returns raw custom state",
		);
		assert.strictEqual(warnStub.callCount, 2, "logs a warning for each invalid token");
	},
);

QUnit.test(
	"gridvis renderer does not throw InvalidCharacterError when state contains whitespace",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const grid = new CellGrid({
			columns: 2,
			rows: 1,
			items: [
				new CellGridItem({ key: "a", column: 1, row: 1, state: "In Progress" }),
				new CellGridItem({ key: "b", column: 2, row: 1, state: "in-progress" }),
			],
		});
		try {
			grid.placeAt(host);
			await nextUIUpdate();
			const cells = host.querySelectorAll(".ui5MiscUtilCellGridCell");
			assert.strictEqual(cells.length, 2, "both items rendered without throwing");
			assert.notOk(
				[...cells[0]!.classList].some((c) => c.startsWith("ui5MiscUtilCellGridCell--")),
				"invalid state token does not emit a modifier class",
			);
			assert.ok(
				cells[1]!.classList.contains("ui5MiscUtilCellGridCell--in-progress"),
				"valid custom state token emits its modifier class",
			);
		} finally {
			grid.destroy();
			host.remove();
		}
	},
);

QUnit.module("gridvis TextAlign");

QUnit.test("toCssTextAlign maps to logical values for Begin/End", (assert: Assert) => {
	assert.strictEqual(toCssTextAlign("Begin"), "start");
	assert.strictEqual(toCssTextAlign("End"), "end");
	assert.strictEqual(toCssTextAlign("Left"), "left");
	assert.strictEqual(toCssTextAlign("Right"), "right");
	assert.strictEqual(toCssTextAlign("Center"), "center");
	assert.strictEqual(toCssTextAlign("Initial"), "start");
});
