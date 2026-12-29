import Log from "sap/base/Log";
import DataType from "sap/ui/base/DataType";
import Lib from "sap/ui/core/Lib";
import library, {
	Accent,
	BarcodeErrorCorrectionLevel,
	BarcodeRotation,
	BarcodeSymbology,
	CornerShape,
	DebounceMode,
	DropAction,
	FillDirection,
	FillScope,
	PlacementMode,
	Rotation,
	StackLimitMode,
	StartCorner,
	SwapMode,
} from "ui5/misc/util/library";
import { FILL_DIRECTIONS, FILL_SCOPES } from "../../shared/engine-fuzz-core";

// Library-level cross-cutting tests: every spatial enum the library claims
// to register must be reachable via DataType lookup, accept its documented
// values, and reject obvious garbage. A round-trip test here catches future
// copy-paste mistakes in `library.ts` before they reach a consumer XML
// view.

QUnit.module("spatial library: enum registration");

QUnit.test("the grid fuzzers exercise every registered fill direction and scope", (assert) => {
	assert.deepEqual(FILL_DIRECTIONS.toSorted(), Object.values(FillDirection).toSorted());
	assert.deepEqual(FILL_SCOPES.toSorted(), Object.values(FillScope).toSorted());
});

interface StringEnumCase {
	name: string;
	values: string[];
	rejects: string[];
}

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
		name: "ui5.misc.util.spatial.stack.StackLimitMode",
		values: ["Load", "Total"],
		rejects: ["load", "Gross", ""],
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
		]) {
			assert.ok(t!.isValid(v), `CSSGridTrack accepts ${JSON.stringify(v)}`);
		}
		for (const v of [
			"",
			"   ",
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

QUnit.test(
	"barcode presets and normalized error correction agree with their UI5 types",
	(assert) => {
		const symbology = DataType.getType("ui5.misc.util.barcode.BarcodeSymbology")!;
		assert.strictEqual(symbology.parseValue("  "), BarcodeSymbology.Code128);
		assert.strictEqual(symbology.parseValue(" external "), "external");
		const level = DataType.getType("ui5.misc.util.barcode.BarcodeErrorCorrectionLevel")!;
		for (const value of ["", ...Object.values(BarcodeErrorCorrectionLevel)]) {
			const input = `  ${value.toLowerCase()} `;
			assert.ok(level.isValid(input));
			assert.strictEqual(level.parseValue(input), value);
		}
		assert.notOk(level.isValid("Low"));
	},
);

QUnit.test("library.ts exposes typed named and default enum exports", (assert: Assert) => {
	assert.strictEqual(
		library.StartCorner,
		StartCorner,
		"default.StartCorner matches named export",
	);
	assert.strictEqual(library.Rotation, Rotation, "default.Rotation matches named export");
	assert.strictEqual(library.PlacementMode, PlacementMode, "default.PlacementMode matches named");
	assert.strictEqual(library.SwapMode, SwapMode, "default.SwapMode matches named");
	assert.strictEqual(library.FillDirection, FillDirection, "default.FillDirection matches named");
	assert.strictEqual(library.FillScope, FillScope, "default.FillScope matches named");
	assert.strictEqual(library.Accent, Accent, "default.Accent matches named");
	assert.strictEqual(library.CornerShape, CornerShape, "default.CornerShape matches named");
	assert.strictEqual(library.DropAction, DropAction, "default.DropAction matches named");
	assert.strictEqual(library.DebounceMode, DebounceMode, "default.DebounceMode matches named");
	assert.strictEqual(
		library.StackLimitMode,
		StackLimitMode,
		"default.StackLimitMode matches named",
	);
	const topLeft: "TopLeft" = library.StartCorner.TopLeft;
	assert.strictEqual(topLeft, "TopLeft", "enum members keep literal string types");
	const quarter: 90 = library.Rotation.Quarter;
	assert.strictEqual(quarter, 90, "Rotation members keep literal numeric types");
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
