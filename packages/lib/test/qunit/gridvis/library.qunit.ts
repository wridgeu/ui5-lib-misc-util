import DataType from "sap/ui/base/DataType";
import "ui5/misc/util/library";

// Library-level cross-cutting tests: every gridvis enum the library claims
// to register must be reachable via DataType lookup, accept its documented
// values, and reject obvious garbage. A round-trip test here catches future
// copy-paste mistakes in `library.ts` before they reach a consumer XML
// view.

QUnit.module("gridvis library: enum registration");

interface StringEnumCase {
	name: string;
	values: string[];
	rejects: string[];
}

const stringEnums: StringEnumCase[] = [
	{
		name: "ui5.misc.util.gridvis.advancedtablar.PlacementMode",
		values: ["Strict", "NearestFit"],
		rejects: ["strict", "Unknown", ""],
	},
	{
		name: "ui5.misc.util.gridvis.advancedtablar.SwapMode",
		values: ["Single", "Multi"],
		rejects: ["single", "None"],
	},
	{
		name: "ui5.misc.util.gridvis.dynamicgrid.FillDirection",
		values: ["Row", "Column", "None"],
		rejects: ["row", "Diagonal"],
	},
	{
		name: "ui5.misc.util.gridvis.dynamicgrid.FillScope",
		values: ["All", "Neighbors"],
		rejects: ["all", "Some"],
	},
	{
		name: "ui5.misc.util.gridvis.tote.StartCorner",
		values: ["TopLeft", "TopRight", "BottomLeft", "BottomRight"],
		rejects: ["Top", "Centered"],
	},
	{
		name: "ui5.misc.util.gridvis.Design",
		values: ["Grey", "Blue", "Red", "White", "None"],
		rejects: ["grey", "Pink"],
	},
	{
		name: "ui5.misc.util.gridvis.CornerShape",
		values: ["Rounded", "Sharp"],
		rejects: ["rounded", "Pointed"],
	},
];

for (const e of stringEnums) {
	QUnit.test(`${e.name}: registered and validates known values`, (assert: Assert) => {
		const t = DataType.getType(e.name) as
			| { isValid(v: unknown): boolean; getName(): string }
			| undefined;
		assert.ok(t, `${e.name} resolves via DataType.getType`);
		assert.strictEqual(t!.getName(), e.name, "Type name round-trips");
		for (const v of e.values) {
			assert.ok(t!.isValid(v), `${e.name}.isValid(${JSON.stringify(v)}) === true`);
		}
		for (const v of e.rejects) {
			assert.notOk(t!.isValid(v), `${e.name}.isValid(${JSON.stringify(v)}) === false`);
		}
	});
}

QUnit.test(
	"ui5.misc.util.gridvis.advancedtablar.Rotation: registered numeric type",
	(assert: Assert) => {
		const t = DataType.getType("ui5.misc.util.gridvis.advancedtablar.Rotation") as
			| { isValid(v: unknown): boolean }
			| undefined;
		assert.ok(t, "Rotation resolves");
		for (const v of [0, 90, 180, 270]) {
			assert.ok(t!.isValid(v), `Rotation accepts ${v}`);
		}
		for (const v of [45, -90, 1, 360]) {
			assert.notOk(t!.isValid(v), `Rotation rejects ${v}`);
		}
	},
);
