import MessageToast from "sap/m/MessageToast";
import type { CheckBox$SelectEvent } from "sap/m/CheckBox";
import type { Select$ChangeEvent } from "sap/m/Select";
import type JSONModel from "sap/ui/model/json/JSONModel";
import type { CompartmentGrid$ItemPressEvent } from "ui5/misc/util/gridvis/compartmentgrid/CompartmentGrid";
import GridvisCompartmentGrid from "demo/util/app/controller/GridvisCompartmentGrid.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisCompartmentGrid";

/** A controller with its JSON models installed by `onInit`, no view rendered. */
function stubController(sandbox: sinon.SinonSandbox): {
	controller: GridvisCompartmentGrid;
	models: Record<string, JSONModel>;
} {
	const controller = new GridvisCompartmentGrid(CONTROLLER_NAME);
	const models: Record<string, JSONModel> = {};
	sandbox.stub(controller, "getView").returns({
		getModel: (name: string) => models[name],
		setModel: (model: JSONModel, name: string) => {
			models[name] = model;
		},
	} as never);
	controller.onInit();
	return { controller, models };
}

function pressEvent(state: string, preventDefault: () => void): CompartmentGrid$ItemPressEvent {
	return {
		getParameter: (name: string) =>
			({ key: "k", item: { getState: () => state, getTitle: () => "T" } })[name],
		preventDefault,
	} as unknown as CompartmentGrid$ItemPressEvent;
}

QUnit.module("GridvisCompartmentGrid - selected label");

QUnit.test(
	"formatSelected tolerates missing inputs and prefers the item title",
	function (assert: Assert) {
		const controller = new GridvisCompartmentGrid(CONTROLLER_NAME);
		const items = [{ key: "A", title: "Bin A" }, { huident: "HU-1" }];

		assert.strictEqual(
			controller.formatSelected(undefined, "none"),
			"none",
			"No key shows the hint",
		);
		assert.strictEqual(
			controller.formatSelected("", undefined, undefined),
			"",
			"No hint, no throw",
		);
		assert.strictEqual(controller.formatSelected("A", "none", items), "Bin A (A)", "Title and key");
		assert.strictEqual(
			controller.formatSelected("HU-1", "none", items),
			"HU-1",
			"EWM item without title",
		);
		assert.strictEqual(
			controller.formatSelected("zzz", "none", items),
			"zzz",
			"Unmatched key stays visible",
		);
		assert.strictEqual(
			controller.formatSelected("A", "none", undefined),
			"A",
			"Items not loaded yet",
		);
		controller.destroy();
	},
);

QUnit.test("formatLastEvent returns the newest log line only", function (assert: Assert) {
	const controller = new GridvisCompartmentGrid(CONTROLLER_NAME);
	assert.strictEqual(controller.formatLastEvent("[1] new\n[0] old\n"), "[1] new");
	assert.strictEqual(controller.formatLastEvent(undefined), "");
	controller.destroy();
});

QUnit.module("GridvisCompartmentGrid - reset");

QUnit.test("reset clears the EWM selection", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, models } = stubController(this);
	models.ewm.setProperty("/selectedKey", "HU-B1");

	controller.onResetToDefaults();

	assert.strictEqual(models.ewm.getProperty("/selectedKey"), "", "EWM selection cleared");
	controller.destroy();
});

QUnit.module("GridvisCompartmentGrid - scenarios");

QUnit.test(
	"the added scenarios load with unique keys",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = stubController(this);
		for (const idx of ["5", "6", "7"]) {
			controller.onScenarioChange({
				getParameter: () => ({ getKey: () => idx }),
			} as unknown as Select$ChangeEvent);
			const keys = (models.compartmentgrid.getProperty("/items") as { key: string }[]).map(
				(i) => i.key,
			);
			assert.ok(keys.length > 0, `Scenario ${idx} has items`);
			assert.strictEqual(new Set(keys).size, keys.length, `Scenario ${idx} keys are unique`);
		}
		controller.destroy();
	},
);

QUnit.module("GridvisCompartmentGrid - itemPress veto");

QUnit.test(
	"an error compartment is vetoed only while the flag is set",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = stubController(this);
		this.stub(MessageToast, "show");
		const prevent = this.spy();

		controller.onItemPress(pressEvent("error", prevent));
		assert.strictEqual(prevent.callCount, 0, "Flag off: not vetoed");

		models.playground.setProperty("/vetoSelection", true);
		controller.onItemPress(pressEvent("success", prevent));
		assert.strictEqual(prevent.callCount, 0, "Flag on, non-error: not vetoed");

		controller.onItemPress(pressEvent("error", prevent));
		assert.strictEqual(prevent.callCount, 1, "Flag on, error: vetoed");
		controller.destroy();
	},
);

QUnit.module("GridvisCompartmentGrid - theming toggle");

QUnit.test(
	"the themed checkbox toggles the class on both grids",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		const toggled: [string, boolean][] = [];
		this.stub(controller, "byId").returns({
			toggleStyleClass: (cls: string, on: boolean) => toggled.push([cls, on]),
		} as never);

		controller.onThemedToggle({ getParameter: () => true } as unknown as CheckBox$SelectEvent);

		assert.deepEqual(
			toggled,
			[
				["demoCompartmentGridThemed", true],
				["demoCompartmentGridThemed", true],
			],
			"Class switched on for generic and EWM grid",
		);
		controller.destroy();
	},
);

QUnit.module("GridvisCompartmentGrid - mutation gaps");

QUnit.test(
	"reset restores the playground defaults and keeps other properties",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = stubController(this);
		models.playground.setProperty("/title", "Changed");
		models.playground.setProperty("/vetoSelection", true);
		models.playground.setProperty("/keptByMerge", 1);

		controller.onResetToDefaults();

		assert.strictEqual(models.playground.getProperty("/title"), "HU-001", "Title restored");
		assert.strictEqual(
			models.playground.getProperty("/vetoSelection"),
			false,
			"Veto flag restored",
		);
		assert.strictEqual(models.playground.getProperty("/keptByMerge"), 1, "Merge keeps the rest");
		controller.destroy();
	},
);

QUnit.test(
	"an unset themed checkbox parameter switches the class off",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		const toggled: boolean[] = [];
		this.stub(controller, "byId").returns({
			toggleStyleClass: (_cls: string, on: boolean) => toggled.push(on),
		} as never);

		controller.onThemedToggle({ getParameter: () => undefined } as unknown as CheckBox$SelectEvent);

		assert.deepEqual(toggled, [false, false], "Off on both grids");
		controller.destroy();
	},
);

QUnit.test("formatSelected matches an empty key only by that key", function (assert: Assert) {
	const controller = new GridvisCompartmentGrid(CONTROLLER_NAME);

	assert.strictEqual(
		controller.formatSelected("HU-1", "none", [{ key: "", huident: "HU-1", title: "Wrong" }]),
		"HU-1",
		"An empty key does not fall through to huident",
	);
	controller.destroy();
});

QUnit.test("a vetoed press is logged", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, models } = stubController(this);
	this.stub(MessageToast, "show");
	models.playground.setProperty("/vetoSelection", true);

	controller.onItemPress(pressEvent("error", () => {}));

	assert.ok(
		(models.playground.getProperty("/eventLog") as string).includes(
			"Item press vetoed: k (state error)",
		),
		"Veto logged",
	);
	controller.destroy();
});
