import Log from "sap/base/Log";
import DataType from "sap/ui/base/DataType";
import Lib from "sap/ui/core/Lib";
import library, {
	BarcodeEmptyBehavior,
	BarcodeErrorCode,
	BarcodeErrorCorrectionLevel,
	BarcodeRotation,
	BarcodeSymbology,
	ConfirmActionType,
	ConfirmHoldVariant,
	ConfirmMethod,
	ConfirmMode,
	FillDirection,
	FillScope,
	Rotation,
	StackCarrier,
	StackLabelMode,
	StackOrientation,
	StackShape,
} from "ui5/misc/util/library";
import { FILL_DIRECTIONS, FILL_SCOPES } from "../../shared/engine-fuzz-core";

QUnit.module("library: enum registration");

QUnit.test("the grid fuzzers exercise every registered fill direction and scope", (assert) => {
	assert.deepEqual(FILL_DIRECTIONS.toSorted(), Object.values(FillDirection).toSorted());
	assert.deepEqual(FILL_SCOPES.toSorted(), Object.values(FillScope).toSorted());
});

interface StringEnumCase {
	name: string;
	values: string[];
	rejects: string[];
}

// XML views use the qualified UI5 type names. Verify every registered string
// enum FQN validates its member values and rejects misspelled or invalid inputs.
const stringEnums: StringEnumCase[] = [
	{
		name: "ui5.misc.util.spatial.cellgrid.PlacementMode",
		values: ["Strict", "NearestFit"],
		rejects: ["strict", "Unknown", ""],
	},
	{
		name: "ui5.misc.util.spatial.cellgrid.SwapMode",
		values: ["None", "Single", "Multi"],
		rejects: ["single", "All"],
	},
	{
		name: "ui5.misc.util.spatial.dynamicgrid.FillDirection",
		values: [...FILL_DIRECTIONS],
		rejects: ["row", "Diagonal"],
	},
	{
		name: "ui5.misc.util.spatial.dynamicgrid.FillScope",
		values: [...FILL_SCOPES],
		rejects: ["all", "Some"],
	},
	{
		name: "ui5.misc.util.spatial.compartmentgrid.StartCorner",
		values: ["TopLeft", "TopRight", "BottomLeft", "BottomRight"],
		rejects: ["Top", "Centered"],
	},
	{
		name: "ui5.misc.util.spatial.Accent",
		values: ["Grey", "Blue", "Red", "White", "None"],
		rejects: ["grey", "Pink"],
	},
	{
		name: "ui5.misc.util.spatial.CornerShape",
		values: ["Rounded", "Sharp"],
		rejects: ["rounded", "Pointed"],
	},
	{
		name: "ui5.misc.util.spatial.DropAction",
		values: ["Move", "Swap", "Nest", "Unnest", "Blocked"],
		rejects: ["move", "Drop"],
	},
	{
		name: "ui5.misc.util.scanner.DebounceMode",
		values: ["Trailing", "Leading", "Dedupe"],
		rejects: ["trailing", "Immediate", ""],
	},
	{
		name: "ui5.misc.util.spatial.stack.StackOrientation",
		values: Object.values(StackOrientation),
		rejects: ["front", "Top"],
	},
	{
		name: "ui5.misc.util.spatial.stack.StackLabelMode",
		values: Object.values(StackLabelMode),
		rejects: ["auto", "None"],
	},
	{
		name: "ui5.misc.util.spatial.stack.StackLimitMode",
		values: ["Load", "Total"],
		rejects: ["load", "Gross", ""],
	},
	{
		name: "ui5.misc.util.barcode.BarcodeEmptyBehavior",
		values: Object.values(BarcodeEmptyBehavior),
		rejects: ["placeholder", "Hidden"],
	},
	{
		name: "ui5.misc.util.barcode.BarcodeErrorCode",
		values: Object.values(BarcodeErrorCode),
		rejects: ["empty_value", "UNKNOWN"],
	},
	{
		name: "ui5.misc.util.actions.ConfirmMode",
		values: Object.values(ConfirmMode),
		rejects: ["hold", "Tap"],
	},
	{
		name: "ui5.misc.util.actions.ConfirmActionType",
		values: Object.values(ConfirmActionType),
		rejects: ["accept", "Transparent"],
	},
	{
		name: "ui5.misc.util.actions.ConfirmHoldVariant",
		values: Object.values(ConfirmHoldVariant),
		rejects: ["bar", "Circle"],
	},
	{
		name: "ui5.misc.util.actions.ConfirmMethod",
		values: Object.values(ConfirmMethod),
		rejects: Object.keys(ConfirmMethod),
	},
];

for (const e of stringEnums) {
	QUnit.test(`${e.name}: registered and validates known values`, (assert: Assert) => {
		const t = DataType.getType(e.name);
		assert.ok(t, `${e.name} resolves via DataType.getType`);
		for (const v of e.values) {
			assert.ok(t!.isValid(v), `${e.name}.isValid(${JSON.stringify(v)}) === true`);
		}
		for (const v of e.rejects) {
			assert.notOk(t!.isValid(v), `${e.name}.isValid(${JSON.stringify(v)}) === false`);
		}
	});
}

QUnit.test(
	"ui5.misc.util.spatial.CSSGridTrack: registered track type rejects CSS injection",
	(assert: Assert) => {
		const t = DataType.getType("ui5.misc.util.spatial.CSSGridTrack");
		assert.ok(t, "CSSGridTrack resolves");
		for (const v of [
			"1fr",
			"0.5fr",
			"minmax(0, 1.5fr)",
			"1fr 2fr",
			"5rem",
			"auto",
			"minmax(4rem, 1fr)",
			"fit-content(10rem)",
			"calc(100% - 2rem)",
			"repeat(3, 1fr)",
			"50%",
			"120px",
			"8ch",
			"10vmin",
			"5vmax",
			"minmax(10vmin, 1fr)",
			"repeat(auto-fill, minmax(5vmax, 1fr))",
			"min(10vmin, 5rem)",
			"INHERIT",
		]) {
			assert.ok(t!.isValid(v), `CSSGridTrack accepts ${JSON.stringify(v)}`);
		}
		for (const v of [
			"",
			"   ",
			"/**/",
			"/* comment */",
			"1fr /*",
			"1fr/*",
			"1fr; background: red",
			"1fr} body { color: red",
			"url(javascript:alert(1))",
			"expression(alert(1))",
			'1fr" onclick="alert(1)',
			"minmax(1fr",
			"minmax(4rem, 1fr",
			"calc((()))",
			"((()))",
			"100calc%",
			"min max + - * / , %",
			"minmax(1fr, 2fr)",
			"1fr !important",
			"var(--track)",
			"1fr)",
		]) {
			assert.notOk(t!.isValid(v), `CSSGridTrack rejects ${JSON.stringify(v)}`);
		}
	},
);

for (const [name, values] of [
	["ui5.misc.util.spatial.cellgrid.Rotation", Rotation],
	["ui5.misc.util.barcode.BarcodeRotation", BarcodeRotation],
] as const) {
	QUnit.test(`${name}: registered numeric type`, (assert: Assert) => {
		const t = DataType.getType(name)!;
		assert.deepEqual(Object.values(values), [0, 90, 180, 270], "clockwise quarter turns");
		for (const v of Object.values(values)) assert.ok(t.isValid(v), `accepts ${v}`);
		for (const v of [45, -90, 1, 360, Number.NaN]) assert.notOk(t.isValid(v), `rejects ${v}`);
	});
}

for (const [name, fallback] of [
	["ui5.misc.util.spatial.stack.StackCarrier", StackCarrier.Pallet],
	["ui5.misc.util.spatial.stack.StackShape", StackShape.Box],
	["ui5.misc.util.barcode.BarcodeSymbology", BarcodeSymbology.Code128],
] as const) {
	QUnit.test(`${name}: empty names select the preset and custom names survive`, (assert) => {
		const type = DataType.getType(name)!;
		assert.strictEqual(type.parseValue("  "), fallback);
		assert.strictEqual(type.parseValue(" external "), "external");
	});
}

QUnit.test(
	"barcode error correction normalizes letter case and accepts the encoder default",
	(assert) => {
		const level = DataType.getType("ui5.misc.util.barcode.BarcodeErrorCorrectionLevel")!;
		for (const value of ["", ...Object.values(BarcodeErrorCorrectionLevel)]) {
			const input = `  ${value.toLowerCase()} `;
			assert.ok(level.isValid(input));
			assert.strictEqual(level.parseValue(input), value);
		}
		assert.notOk(level.isValid("Low"));
	},
);

QUnit.test("the library namespace exposes the enum objects registered with UI5", (assert) => {
	// Named and default imports share one object after UI5 transpilation.
	// DataType gives us an independent reference to each registered enum.
	const published = new Map<string, unknown>(Object.entries(library));
	for (const { name } of stringEnums) {
		const member = name.slice(name.lastIndexOf(".") + 1);
		const type = DataType.getType(name)!;
		assert.ok(type.isEnumType(), name);
		assert.strictEqual(published.get(member), type.getEnumValues(), member);
	}
});

// Lib.init falls back to a sync load, with a warning, for every dependency
// whose library.js has not run yet, so library.ts must import them first.
QUnit.module("spatial library: dependencies");

QUnit.test("Lib.init finds every dependency already initialized", (assert: Assert) => {
	assert.ok(Log.getLevel() >= Log.Level.WARNING, "precondition: warnings are recorded");
	assert.deepEqual(
		Log.getLogEntries()
			.map((entry) => entry.message)
			.filter((message) => message.startsWith("Dependency from ui5.misc.util to ")),
		[],
		"no unresolved-dependency warning",
	);
});

// ThemeManager does not fall back to `base` for `sap_*` themes, so a missing
// theme folder leaves every spatial control unstyled under that theme.
QUnit.module("spatial library: theme CSS");

for (const theme of [
	"sap_horizon",
	"sap_horizon_dark",
	"sap_horizon_hcb",
	"sap_horizon_hcw",
	"sap_fiori_3",
	"sap_fiori_3_dark",
	"sap_fiori_3_hcb",
	"sap_fiori_3_hcw",
]) {
	QUnit.test(`${theme}: library.css is served`, async (assert: Assert) => {
		const url = sap.ui.require.toUrl(`ui5/misc/util/themes/${theme}/library.css`);
		const response = await fetch(url);
		assert.ok(response.ok, `${url} responds ${response.status}`);
	});
}

// UI5 Tooling fills in `supportedLocales` for the library bundle from the
// .properties files it finds. Without a `fallbackLocale` from that list, the
// runtime logs an error the first time a spatial control reads the bundle.
QUnit.module("spatial library: messagebundle");

QUnit.test(
	"library bundle loads without a locale error",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const errorSpy = this.spy(Log, "error");
		const bundle = Lib.getResourceBundleFor("ui5.misc.util");
		assert.strictEqual(
			bundle?.getText("CELLGRID_DROP_MOVE"),
			"Move",
			"base bundle text resolves",
		);
		assert.deepEqual(
			errorSpy.getCalls().map((call) => call.args[0]),
			[],
			"no error logged while loading the bundle",
		);
	},
);
