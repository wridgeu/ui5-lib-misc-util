import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import {
	API_SLUG_DEFAULT_ROUTE,
	DEMO_GROUPS,
	getApiDemoConfig,
} from "../../site/.vitepress/demoRoutes.ts";
import { formatSymbolCompact } from "./api-markdown.mjs";
import { formatImportSnippet } from "./api-snippets.mjs";
import { checkSince } from "./check-since.mjs";
import { checkSiteBuild } from "./check-site-build.mjs";
import { checkSnippets, extractRegion } from "./check-snippets.mjs";
import { extractApi } from "./extract-api.mjs";
import { parseChangelogText } from "./parse-changelog.mjs";
import { buildRedirectHtml, updatePagesTree } from "./publish-pages.mjs";
import { api } from "../typescript.mjs";
import { isClassDeclaration } from "typescript/ast";
import { readControlMetadata, readJSDocInfo, readLibraryManifest } from "./metadata-reader.mjs";

const model = extractApi();

/** @param {string} source */
function extractExample(source) {
	const rootDir = mkdtempSync(join(tmpdir(), "api-types-"));
	try {
		const lib = join(rootDir, "packages/lib");
		mkdirSync(join(lib, "src"), { recursive: true });
		writeFileSync(join(lib, "package.json"), '{"version":"1.0.0"}');
		writeFileSync(join(lib, "tsconfig.json"), '{"include":["src"]}');
		writeFileSync(join(lib, "src/example.ts"), source);
		return extractApi({ rootDir });
	} finally {
		rmSync(rootDir, { recursive: true, force: true });
	}
}

describe("extractApi", () => {
	it("reads metadata through parentheses, const assertions and satisfies", () => {
		using file = api.createSourceFile(
			"wrapped.ts",
			`
			class Widget {
				static metadata = {
					properties: ({
						checked: ({ type: "boolean" as const, defaultValue: false as const }) satisfies Property,
						size: "int" as const,
					} as const),
					events: {
						changed: ({
							allowPreventDefault: true as const,
							parameters: { index: { type: ("int") } as const } satisfies Parameters,
						} as const),
					} as const,
				} satisfies Metadata;
			}
			Lib.init(({ name: "test.ui" as const, controls: ["test.ui.Widget" as const] as const }) satisfies Library);
			DataType.registerEnum(("test.ui.Value" as const), {});
		`,
		);
		const declaration = file.sourceFile.statements[0];
		assert.ok(isClassDeclaration(declaration));
		const meta = readControlMetadata(declaration);
		assert.deepEqual(
			meta?.properties.map((p) => [p.type, p.defaultValue]),
			[
				["boolean", false],
				["int", undefined],
			],
		);
		assert.equal(meta?.events[0]?.allowPreventDefault, true);
		assert.equal(meta?.events[0]?.parameters[0]?.type, "int");
		const manifest = readLibraryManifest(file.sourceFile);
		assert.equal(manifest.name, "test.ui");
		assert.deepEqual(manifest.controls, ["test.ui.Widget"]);
		assert.deepEqual(manifest.registeredDataTypes, ["test.ui.Value"]);
	});

	it("detects unversioned named exports next to a versioned default", () => {
		const example = extractExample(`
			/** @since 0.1.0 */
			export default class Service {}
			/** A later addition. */
			export interface Settings {}
		`);
		const result = checkSince(example);
		assert.equal(result.errors.length, 1);
		assert.match(result.errors[0], /Settings/);
	});

	it("retains written method overload types and later JSDoc without deprecating all signatures", () => {
		const example = extractExample(`
			type Label = string;
			export default class Service {
				/** Find a label. */
				find(id: number): Label;
				/**
				 * @param alias Old label.
				 * @returns The matching label.
				 * @throws When absent.
				 * @deprecated Use a numeric ID.
				 */
				find(alias: Label): Label;
				find(key: number | string): string { return String(key); }
			}
		`);
		const symbol = example.modules[0].symbols[0];
		const method = symbol.members?.methods?.[0];
		assert.ok(method);
		assert.equal(method.overloads[0].returnType, "Label");
		assert.equal(method.overloads[1].params[0].type, "Label");
		assert.equal(method.overloads[1].signature, "(alias: Label): Label");
		assert.equal(method.paramsDoc?.alias, "Old label.");
		assert.equal(method.returns, "The matching label.");
		assert.deepEqual(method.throws, ["When absent."]);
		assert.ok(!method.deprecated);
		const markdown = formatSymbolCompact(symbol, "/");
		assert.ok(markdown.includes("find(alias: Label): Label` (Deprecated: Use a numeric ID.)"));
	});

	it("matches UI5 aggregation cardinality when multiple is omitted, non-boolean or asserted", () => {
		using file = api.createSourceFile(
			"cardinality.ts",
			`class Example {
			static metadata = {aggregations:{
				items:{}, boxes:{multiple:undefined}, forms:{multiple:null},
				header:{multiple:false as const}, body:{multiple:false}, buttons:{multiple:true}, labels:"sap.m.Label"
			}, associations:{
				owner:{}, label:{multiple:undefined}, content:{multiple:false as const}, inputs:{multiple:true}, parent:"sap.m.Panel"
			}};
		}`,
		);
		const declaration = file.sourceFile.statements[0];
		assert.ok(isClassDeclaration(declaration));
		const metadata = readControlMetadata(declaration);
		assert.deepEqual(
			metadata?.aggregations.map((entry) => entry.cardinality),
			["0..n", "0..n", "0..n", "0..1", "0..1", "0..n", "0..n"],
		);
		assert.deepEqual(
			metadata?.associations.map((entry) => entry.cardinality),
			["0..1", "0..1", "0..1", "0..n", "0..1"],
		);
		assert.equal(metadata?.aggregations[0].type, "sap.ui.core.Control");
		assert.equal(metadata?.aggregations.at(-1)?.type, "sap.m.Label");
		assert.equal(metadata?.associations.at(-1)?.type, "sap.m.Panel");
	});
	it("preserves instance and static links in JSDoc descriptions and tags", () => {
		using file = api.createSourceFile(
			"links.ts",
			`/**
		 * See {@link Foo#bar
		 * the label} and {@linkcode Foo.baz label}.
		 * @returns {@linkplain Foo#value
		 * result}
		 */
		export function example() {}`,
		);
		const doc = readJSDocInfo(file.sourceFile.statements[0]);
		assert.equal(
			doc.description,
			"See {@link Foo#bar the label} and {@linkcode Foo.baz label}.",
		);
		assert.equal(doc.returns, "{@linkplain Foo#value result}");
	});

	it("keeps every field of long inferred return types", () => {
		const fields = Array.from({ length: 30 }, (_, i) => `field${i}: ${i}`);
		const example = extractExample(
			`export function example() { return { ${fields.join(", ")} }; }`,
		);
		const overload = example.modules[0].symbols[0].overloads?.[0];
		assert.ok(overload);
		assert.equal(overload.returnType.match(/field\d+: number/g)?.length, fields.length);
		assert.ok(overload.signature.endsWith(overload.returnType));
	});

	it("keeps the complete barcode constant and its namespace property", () => {
		const symbols = model.modules.flatMap((m) => m.symbols);
		const barcode = symbols.find((s) => s.name === "BarcodeSymbology" && s.kind === "const");
		const namespace = symbols.find((s) => s.name === "LibraryNamespace");
		const property = namespace?.members?.properties?.find((p) => p.name === "BarcodeSymbology");
		assert.ok(barcode?.typeText);
		assert.match(barcode.typeText, /readonly PDF417: "PDF417"/);
		assert.doesNotMatch(barcode.typeText, /\.\.\./);
		assert.equal(property?.type, barcode.typeText);
	});

	it("prints the full return type after a long parameter list", () => {
		const projection = model.modules
			.flatMap((m) => m.symbols)
			.find((s) => s.name === "createIsometricProjection");
		const overload = projection?.overloads?.[0];
		assert.ok(overload);
		assert.match(overload.returnType, /strategy: StackProjectionStrategy; scale: number/);
		assert.ok(overload.signature.endsWith(overload.returnType));
	});

	it("preserves optional fields and leaves constructor prefixes to the site", () => {
		const symbols = model.modules.flatMap((m) => m.symbols);
		const options = symbols.find((s) => s.name === "BarcodeExportOptions");
		assert.equal(
			options?.members?.properties?.find((p) => p.name === "mimeType")?.optional,
			true,
		);
		const actionState = symbols.find((s) => s.name === "ActionState");
		assert.ok(actionState?.members?.constructors);
		assert.match(actionState.members.constructors[0].signature, /^</);
	});

	it("preserves delegate overload aliases in signatures and parameter metadata", () => {
		const fn = model.modules
			.flatMap((m) => m.symbols)
			.find((s) => s.name === "addEventDelegateOnce");
		assert.ok(fn?.overloads);
		assert.deepEqual(
			fn.overloads.map((o) => o.params[1].type),
			["ControlDelegateMethod", "ElementDelegateMethod"],
		);
		for (const { signature, params } of fn.overloads) {
			assert.ok(signature.includes("method: " + params[1].type));
			assert.equal(params[2].type, "DelegateHandler<T>");
			assert.doesNotMatch(signature, /;$/);
		}
	});

	it("extracts library manifest with controls, elements, and registered types in parity", () => {
		assert.equal(model.schemaVersion, 1);
		assert.equal(model.library, "ui5.misc.util");
		assert.ok(model.manifest.controls.length >= 4, "expected registered controls");
		assert.ok(model.manifest.elements.length >= 4, "expected registered elements");
		assert.ok(model.manifest.types.length > 0, "expected registered types");
		assert.equal(
			model.manifest.registeredDataTypes.length,
			model.manifest.types.length,
			"registeredDataTypes should stay in parity with library.ts types",
		);
	});

	it("excludes internal helper modules and renderer files", () => {
		const files = model.modules.map((m) => m.sourceFile);
		assert.ok(
			!model.modules.some((m) => m.symbols.some((s) => s.name === "MarkedEvent")),
			"@private handler types belong in emitted signatures only",
		);
		assert.ok(!files.some((f) => f.endsWith("Renderer.ts")), "Renderer files must be excluded");
		assert.ok(
			!files.some((f) => f.endsWith("BasicCellGridHelper.ts")),
			"BasicCellGridHelper.ts must be excluded",
		);
		assert.ok(
			!files.some((f) => f.endsWith("CellGridHelper.ts")),
			"CellGridHelper.ts must be excluded",
		);
		assert.ok(
			!files.some((f) => f.endsWith("CompartmentGridHelper.ts")),
			"CompartmentGridHelper.ts must be excluded",
		);
		assert.ok(!files.some((f) => f.endsWith("StateText.ts")), "StateText.ts must be excluded");
		assert.ok(!files.some((f) => f.endsWith("TextAlign.ts")), "TextAlign.ts must be excluded");
		assert.ok(
			files.some((f) => f.endsWith("ODataV4ModelHelper.ts")),
			"Public ODataV4ModelHelper.ts must remain included",
		);
	});

	it("extracts UI5 control metadata and separates generated accessors from custom methods", () => {
		const mod = model.modules.find(
			(m) => m.id === "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid",
		);
		assert.ok(mod, "BasicCellGrid module should be present");
		const ctrl = mod.symbols.find((s) => s.isDefault);
		assert.ok(ctrl, "BasicCellGrid default symbol should be present");
		assert.equal(ctrl.kind, "control");
		assert.ok(ctrl.members?.methods);
		assert.equal(ctrl.since, "0.1.0");
		assert.ok(ctrl.ui5Metadata, "Control should carry ui5Metadata");
		assert.equal(ctrl.ui5Metadata.settingsType, "$BasicCellGridSettings");
		assert.equal(ctrl.ui5Metadata.defaultAggregation, "items");
		assert.ok(ctrl.ui5Metadata.properties.length >= 15);
		assert.ok(
			ctrl.ui5Metadata.events.some(
				(e) => e.name === "dropRequested" && e.allowPreventDefault,
			),
		);
		assert.ok(ctrl.ui5Metadata.generatedAccessors.includes("getColumns"));
		assert.ok(
			!ctrl.members.methods.some((m) => m.name === "getColumns"),
			"Generated accessors must not pollute custom methods",
		);
		assert.ok(
			!ctrl.members.methods.some((m) => m.name === "getDropAreaRect"),
			"`@internal` methods must be excluded",
		);

		const cgMod = model.modules.find((m) => m.id === "ui5/misc/util/spatial/cellgrid/CellGrid");
		const cg = cgMod?.symbols.find((s) => s.isDefault);
		assert.ok(
			cg?.members?.methods?.some((m) => m.name === "checkPlacement"),
			"Public custom methods on controls must be preserved",
		);
		assert.ok(
			!cg?.members?.methods?.some(
				(m) => m.name === "ontap" || m.name === "onBeforeRendering",
			),
			"UI5 lifecycle/delegate hooks must be omitted from control methods",
		);
		assert.ok(
			!cgMod?.symbols.some((s) => s.name.startsWith("$") || s.name.includes("$")),
			"`.gen.d.ts`-only generated types must not pollute module symbols",
		);
	});

	it("marks internal and external re-exports cleanly", () => {
		const dm = model.modules.find((m) => m.id === "ui5/misc/util/dialog/DialogManager");
		const reExport = dm?.symbols.find((s) => s.name === "DialogHandle");
		assert.equal(reExport?.reExportedFrom, "ui5/misc/util/dialog/DialogProvider");

		const mh = model.modules.find((m) => m.id === "ui5/misc/util/messaging/MessageHandler");
		const msgType = mh?.symbols.find((s) => s.name === "MessageType");
		assert.equal(msgType?.external, true);
		assert.equal(msgType?.kind, "enum");
		assert.equal(msgType?.reExportedFrom, "sap/ui/core/message/MessageType");
		assert.deepEqual(msgType?.values?.map((v) => v.name).toSorted(), [
			"Error",
			"Information",
			"None",
			"Success",
			"Warning",
		]);
	});

	it("keeps the original kind, UI5 registration and generics on every local re-export", () => {
		const modules = new Map(model.modules.map((mod) => [mod.id, mod]));
		let count = 0;
		for (const symbol of model.modules.flatMap((mod) => mod.symbols)) {
			if (!symbol.reExportedFrom || symbol.external) continue;
			count += 1;
			const name = symbol.reExportedName ?? symbol.name;
			const original = modules
				.get(symbol.reExportedFrom)
				?.symbols.find((s) => s.name === name);
			assert.ok(original, symbol.fqn);
			assert.equal(symbol.kind, original.kind, symbol.fqn);
			assert.equal(symbol.isUi5Type, original.isUi5Type, symbol.fqn);
			assert.deepEqual(symbol.typeParameters, original.typeParameters, symbol.fqn);
		}
		assert.ok(count > 0, "expected at least one local re-export");
	});

	it("extracts full inheritance chains with UI5 and internal library links", () => {
		const scannerMod = model.modules.find((m) => m.id === "ui5/misc/util/scanner/ScannerInput");
		const scanner = scannerMod?.symbols.find((s) => s.isDefault);
		assert.deepEqual(
			scanner?.inheritanceChain?.map((e) => e.fqn),
			[
				"sap.m.InputBase",
				"sap.ui.core.Control",
				"sap.ui.core.Element",
				"sap.ui.base.ManagedObject",
				"sap.ui.base.EventProvider",
				"sap.ui.base.Object",
			],
		);
		assert.equal(scanner?.inheritanceChain?.[0]?.source, "ui5");

		const isoMod = model.modules.find(
			(m) => m.id === "ui5/misc/util/spatial/stack/StackIsoView",
		);
		const iso = isoMod?.symbols.find((s) => s.isDefault);
		assert.deepEqual(iso?.inheritanceChain?.[0], {
			name: "StackViewBase",
			fqn: "ui5.misc.util.spatial.stack.StackViewBase",
			source: "library",
			apiSlug: "spatial/stack/StackViewBase",
		});
		assert.equal(iso?.inheritanceChain?.[1]?.fqn, "sap.ui.core.Control");

		const audioMod = model.modules.find((m) => m.id === "ui5/misc/util/feedback/AudioFeedback");
		const audio = audioMod?.symbols.find((s) => s.isDefault);
		assert.deepEqual(audio?.inheritanceChain, [
			{ name: "Object", fqn: "sap.ui.base.Object", source: "ui5" },
		]);
	});

	it("extracts class implements chains and interface inheritance chains", () => {
		const bwipMod = model.modules.find((m) => m.id === "ui5/misc/util/barcode/BwipJsEncoder");
		const bwip = bwipMod?.symbols.find((s) => s.isDefault);
		assert.deepEqual(bwip?.implementsChain, [
			{
				name: "BarcodeEncoder",
				fqn: "ui5.misc.util.barcode.BarcodeEncoder",
				source: "library",
				apiSlug: "barcode/BarcodeEncoder",
			},
		]);

		const wsMod = model.modules.find(
			(m) => m.id === "ui5/misc/util/websocket/WebSocketService",
		);
		const wsOpts = wsMod?.symbols.find((s) => s.name === "WebSocketServiceOptions");
		assert.deepEqual(wsOpts?.inheritanceChain, [
			{
				name: "RetryStrategyOptions",
				fqn: "ui5.misc.util.websocket.RetryStrategy.RetryStrategyOptions",
				source: "library",
				apiSlug: "websocket/RetryStrategy",
			},
		]);

		const mhMod = model.modules.find((m) => m.id === "ui5/misc/util/messaging/MessageHandler");
		const showErrOpts = mhMod?.symbols.find((s) => s.name === "ShowErrorOptions");
		assert.deepEqual(showErrOpts?.extends, ["ShowMethodOptions"]);
		assert.equal(showErrOpts?.inheritanceChain?.[0]?.name, "ShowMethodOptions");

		const httpErr = mhMod?.symbols.find((s) => s.name === "HttpError");
		assert.deepEqual(httpErr?.inheritanceChain, [
			{ name: "Error", fqn: "Error", source: "builtin" },
		]);
	});

	it("distinguishes abstract bases and protected hooks from consumer calls", () => {
		const defaults = model.modules.flatMap((m) => m.symbols.filter((s) => s.isDefault));
		const stackBase = defaults.find((s) => s.name === "StackViewBase");
		assert.equal(stackBase?.abstract, true);
		assert.equal(defaults.find((s) => s.name === "StackIsoView")?.abstract, false);
		assert.equal(stackBase?.members?.constructors?.[0]?.visibility, "public");
		assert.equal(
			defaults
				.find((s) => s.name === "ScannerInput")
				?.members?.methods?.find((m) => m.name === "parse")?.visibility,
			"protected",
		);
	});

	it("distinguishes required dialog hooks from concrete lifecycle methods", () => {
		const dialog = model.modules.find(
			(m) => m.id === "ui5/misc/util/dialog/AbstractDialogController",
		);
		const members = dialog?.symbols.find((s) => s.isDefault)?.members;
		assert.ok(members);
		assert.equal(members.methods?.find((m) => m.name === "onData")?.abstract, true);
		assert.equal(members.methods?.find((m) => m.name === "onInit")?.abstract, false);
		assert.equal(
			members.properties?.find((p) => p.name === "ownerComponent")?.visibility,
			"protected",
		);
	});

	it("keeps a type alias import usable when the module also exports a runtime value", () => {
		const example = extractExample(`
			export type Method = (typeof Method)[keyof typeof Method];
			export const Method = { Read: "GET", Write: "POST" } as const;
			export type Options = { method: Method };
		`);
		const mod = example.modules[0];
		const method = mod.symbols.find((s) => s.name === "Method");
		assert.ok(method);
		assert.doesNotMatch(formatSymbolCompact(method, "/"), /type-only import/);
		assert.equal(
			formatImportSnippet(mod),
			'import { Method, type Options } from "ui5/misc/util/example";',
		);
	});

	it("resolves string values from indexed constants without listing a partial mixed union", () => {
		const example = extractExample(`
			const modes = { Short: "compact", Long: "expanded" } as const;
			export type Mode = (typeof modes)[keyof typeof modes];
			const options = { Text: "enabled", Count: 3 } as const;
			export type Option = (typeof options)[keyof typeof options];
		`);
		const mode = example.modules[0].symbols.find((s) => s.name === "Mode");
		const mixed = example.modules[0].symbols.find((s) => s.name === "Option");
		assert.ok(mode && mixed);
		assert.deepEqual(mode.values?.map((v) => v.value).toSorted(), ["compact", "expanded"]);
		assert.doesNotMatch(mode.typeText ?? "", /typeof modes/);
		assert.equal(mixed.values, null);
		assert.match(mixed.typeText ?? "", /enabled/);
		assert.match(mixed.typeText ?? "", /3/);
	});

	it("extracts string-literal UI5 enums and numeric Rotation enum", () => {
		const accentMod = model.modules.find((m) => m.id === "ui5/misc/util/spatial/Accent");
		assert.ok(accentMod);
		const accent = accentMod.symbols.find((s) => s.isDefault);
		assert.equal(accent?.kind, "enum");
		assert.equal(accent?.isUi5Type, true);
		assert.deepEqual(
			accent?.values?.map((v) => v.name),
			["Grey", "Blue", "Red", "White", "None"],
		);

		const rotMod = model.modules.find(
			(m) => m.id === "ui5/misc/util/spatial/cellgrid/Rotation",
		);
		assert.ok(rotMod);
		const rot = rotMod.symbols.find((s) => s.isDefault);
		assert.equal(rot?.kind, "enum");
		assert.equal(rot?.isUi5Type, true);
		assert.equal(rot?.values?.length, 4);
	});

	it("is deterministic across repeated runs", () => {
		const second = extractApi();
		assert.equal(JSON.stringify(model), JSON.stringify(second));
	});

	it("never emits `default`, `__type`, or broken library slugs in heritage", () => {
		const validSlugs = new Set(
			model.modules.map((m) => m.id.replace(/^ui5\/misc\/util\//, "")),
		);
		for (const mod of model.modules) {
			for (const sym of mod.symbols) {
				assert.ok(
					!(sym.extends ?? []).includes("default"),
					`${sym.fqn} must not have extends=["default"]`,
				);
				assert.ok(
					!(sym.extends ?? []).some((e) => e.startsWith("__")),
					`${sym.fqn} must not have synthetic extends=${JSON.stringify(sym.extends)}`,
				);
				for (const entry of [
					...(sym.inheritanceChain ?? []),
					...(sym.implementsChain ?? []),
				]) {
					if (entry.source === "library") {
						assert.ok(
							entry.apiSlug && validSlugs.has(entry.apiSlug),
							`${sym.fqn} references non-public library slug "${entry.apiSlug}"`,
						);
					}
				}
				if (sym.reExportedFrom?.startsWith("ui5/misc/util/")) {
					const reExportSlug = sym.reExportedFrom.slice("ui5/misc/util/".length);
					assert.ok(
						validSlugs.has(reExportSlug),
						`${sym.fqn} reExportedFrom non-public library slug "${reExportSlug}"`,
					);
				}
			}
		}
	});

	it("omits implementation signatures on overloaded methods", () => {
		/** @param {string} modId @param {string} methodName */
		const findMethod = (modId, methodName) => {
			const mod = model.modules.find((m) => m.id === modId);
			const sym = mod?.symbols.find((s) => s.isDefault);
			return sym?.members?.methods?.find((m) => m.name === methodName);
		};

		const v2Read = findMethod("ui5/misc/util/odata/ODataV2ModelPromisifier", "read");
		assert.equal(v2Read?.overloads.length, 5);

		const v2Remove = findMethod("ui5/misc/util/odata/ODataV2ModelPromisifier", "remove");
		assert.equal(v2Remove?.overloads.length, 3);

		const v4List = findMethod("ui5/misc/util/odata/ODataV4ModelHelper", "requestList");
		assert.equal(v4List?.overloads.length, 3);

		const getRoot = findMethod(
			"ui5/misc/util/dialog/AbstractDialogController",
			"getRootControl",
		);
		assert.equal(getRoot?.overloads.length, 2);
		assert.ok(
			!getRoot?.overloads.some((o) => o.signature.includes("type?: UI5Class<Control>")),
		);

		const regAction = findMethod(
			"ui5/misc/util/websocket/WebSocketActionRouter",
			"registerAction",
		);
		assert.equal(regAction?.overloads.length, 2);
		assert.ok(!regAction?.overloads.some((o) => o.signature.includes("parseOrHandler")));
	});
});

describe("checkSince", () => {
	it("passes on the real library API model", () => {
		const res = checkSince(model);
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.ok(res.checkedCount > 30);
	});

	it("bounds symbol and member dates only when checking a release snapshot", () => {
		const fixture = {
			modules: [
				{
					sourceFile: "packages/lib/src/example/Foo.ts",
					symbols: [
						{
							fqn: "Foo",
							since: "0.10.0",
							values: [
								{ name: "Old", since: "0.9.8" },
								{ name: "New", since: "0.10.1" },
							],
						},
					],
				},
			],
		};
		assert.equal(checkSince(fixture, "main").ok, true);
		assert.equal(checkSince(fixture, "v0.10.1").ok, true);
		assert.equal(checkSince(fixture, "v0.9.9").errors.length, 2);
		const { errors } = checkSince(fixture, "v0.10.0");
		assert.equal(errors.length, 1);
		assert.match(errors[0], /Foo#New is newer than release v0\.10\.0/);
	});

	it("flags missing and invalid semver `@since` tags", () => {
		const fake = {
			modules: [
				{
					sourceFile: "packages/lib/src/example/Foo.ts",
					symbols: [
						{ fqn: "ui5.misc.util.example.Foo", since: null },
						{ fqn: "ui5.misc.util.example.Bar", since: "v1.0" },
					],
				},
			],
		};
		const res = checkSince(fake);
		assert.equal(res.ok, false);
		assert.equal(res.errors.length, 2);
		assert.ok(res.errors[0].includes("`@since`"));
	});
});

describe("checkSnippets & extractRegion", () => {
	it("extracts TS and XML regions accurately", () => {
		const tsSrc = [
			"const a = 1;",
			"// #region doc:demo",
			"const b = 2;",
			"// #endregion doc:demo",
		].join("\n");
		assert.deepEqual(extractRegion(tsSrc, "doc:demo"), {
			found: true,
			closed: true,
			content: "const b = 2;",
		});

		const xmlSrc = [
			"<View>",
			"  <!-- #region doc:xml -->",
			"  <Text />",
			"  <!-- #endregion doc:xml -->",
			"</View>",
		].join("\n");
		assert.deepEqual(extractRegion(xmlSrc, "doc:xml"), {
			found: true,
			closed: true,
			content: "  <Text />",
		});
	});

	it("validates valid includes and reports missing files, regions, unclosed, and empty regions", () => {
		const tmp = mkdtempSync(join(tmpdir(), "snippets-test-"));
		try {
			mkdirSync(join(tmp, "docs/recipes"), { recursive: true });
			mkdirSync(join(tmp, "src"), { recursive: true });
			writeFileSync(
				join(tmp, "src/sample.ts"),
				[
					"// #region doc:ok",
					"export const x = 1;",
					"// #endregion doc:ok",
					"// #region doc:empty",
					"// #endregion doc:empty",
					"// #region doc:unclosed",
					"export const y = 2;",
				].join("\n"),
			);
			writeFileSync(
				join(tmp, "docs/recipes/good.md"),
				[
					"<<< ../../src/sample.ts#doc:ok",
					"",
					"~~~md",
					"<<< ./missing.ts#ignored",
					"~~~",
					"",
					"````md",
					"```",
					"<<< ./missing.ts#ignored",
					"````",
					"",
					"`Inline code spans",
					"<<< ./missing.ts#ignored",
					"multiple lines.`",
				].join("\n"),
			);
			const okRes = checkSnippets({ rootDir: tmp, docsDir: join(tmp, "docs") });
			assert.equal(okRes.ok, true);
			assert.equal(okRes.checkedCount, 1);

			writeFileSync(
				join(tmp, "docs/recipes/bad.md"),
				[
					"<<< ../../src/missing.ts#doc:x",
					"<<< ../../src/sample.ts#doc:nope",
					"<<< ../../src/sample.ts#doc:empty",
					"<<< ../../src/sample.ts#doc:unclosed",
				].join("\n"),
			);
			const badRes = checkSnippets({ rootDir: tmp, docsDir: join(tmp, "docs") });
			assert.equal(badRes.ok, false);
			assert.equal(badRes.errors.length, 4);

			writeFileSync(join(tmp, "docs/recipes/escape.md"), "<<< ../../../outside.ts#doc:x\n");
			const escapeRes = checkSnippets({ rootDir: tmp, docsDir: join(tmp, "docs") });
			assert.equal(escapeRes.ok, false);
			assert.ok(escapeRes.errors.some((e) => e.includes("escapes repository root")));
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("parseChangelogText", () => {
	it("extracts versions and breaking-change blocks cleanly", () => {
		const sample = [
			"# Changelog",
			"",
			"## [0.2.0](https://example.com) (2026-12-01)",
			"",
			"### ⚠ BREAKING CHANGES",
			"",
			"* Renamed `DialogOptions` to `DialogManagerOptions`.",
			"",
			"### Features",
			"",
			"* Added something.",
			"",
			"## [0.1.0](https://example.com) (2026-11-27)",
			"",
			"### Features",
			"",
			"* Initial release.",
		].join("\n");

		const releases = parseChangelogText(sample);
		assert.equal(releases.length, 2);
		assert.equal(releases[0].version, "0.2.0");
		assert.equal(releases[0].date, "2026-12-01");
		assert.equal(releases[0].hasBreakingChanges, true);
		assert.ok(releases[0].breakingChanges.includes("DialogManagerOptions"));
		assert.equal(releases[1].version, "0.1.0");
		assert.equal(releases[1].hasBreakingChanges, false);
	});
});

describe("updatePagesTree", () => {
	it("manages multi-version snapshots, versions.json, and latest redirects cleanly", () => {
		const tmp = mkdtempSync(join(tmpdir(), "pages-test-"));
		try {
			const pagesDir = join(tmp, "gh-pages");
			const distDir = join(tmp, "dist");
			mkdirSync(distDir, { recursive: true });
			writeFileSync(join(distDir, "index.html"), "<h1>docs</h1>");

			// 1. Pre-release `next` build
			const m1 = updatePagesTree({ pagesDir, distDir, version: "next" });
			assert.equal(m1.latest, null);
			assert.equal(m1.versions.length, 1);
			assert.ok(
				readFileSync(join(pagesDir, "index.html"), "utf8").includes(
					"/ui5-lib-misc-util/next/",
				),
			);

			// 2. First stable release v0.1.0
			const m2 = updatePagesTree({ pagesDir, distDir, version: "v0.1.0" });
			assert.equal(m2.latest, "v0.1.0");
			assert.deepEqual(
				m2.versions.map((v) => v.tag),
				["v0.1.0", "main"],
			);
			assert.ok(
				readFileSync(join(pagesDir, "latest/index.html"), "utf8").includes(
					"/ui5-lib-misc-util/v0.1.0/",
				),
			);

			// 3. Subsequent `next` push preserves v0.1.0 as latest
			const m3 = updatePagesTree({ pagesDir, distDir, version: "next" });
			assert.equal(m3.latest, "v0.1.0");

			// 4. Second release v0.2.0 becomes latest while keeping v0.1.0
			const m4 = updatePagesTree({ pagesDir, distDir, version: "v0.2.0" });
			assert.equal(m4.latest, "v0.2.0");
			assert.deepEqual(
				m4.versions.map((v) => v.tag),
				["v0.2.0", "v0.1.0", "main"],
			);
			assert.equal(m4.versions[0].label, "v0.2.0 (latest)");
			assert.equal(m4.versions[1].label, "v0.1.0");

			// 5. Rejects malformed / path-traversal version names
			assert.throws(
				() => updatePagesTree({ pagesDir, distDir, version: "../escape" }),
				/Invalid version/,
			);
			assert.throws(
				() => updatePagesTree({ pagesDir, distDir, version: "." }),
				/Invalid version/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("escapes HTML attributes and </script> sequences in buildRedirectHtml", () => {
		const html = buildRedirectHtml('/base/"</script><script>alert(1)</script>');
		assert.ok(!html.includes('"</script>'), "raw </script> must not appear in redirect HTML");
		assert.ok(html.includes("&quot;&lt;/script&gt;"));
		assert.ok(html.includes("\\u003c/script>"));
	});
});

describe("checkSiteBuild", () => {
	for (const base of ["/ui5-lib-misc-util/next/", "/ui5-lib-misc-util/v0.1.2/"]) {
		it(`passes on valid built HTML and skips demo/ files under ${base}`, () => {
			const tmp = mkdtempSync(join(tmpdir(), "site-check-ok-"));
			try {
				mkdirSync(join(tmp, "api/odata"), { recursive: true });
				mkdirSync(join(tmp, "guides"), { recursive: true });
				mkdirSync(join(tmp, "demo/resources/ui5/misc/util"), { recursive: true });

				writeFileSync(
					join(tmp, "guides/diagram.html"),
					'<div class="sdk-mermaid pele"><svg viewBox="0 0 10 10"></svg></div>',
				);
				writeFileSync(
					join(tmp, "api/odata/Foo.html"),
					'<div class="sdk-code-block"><button class="copy"></button></div>',
				);
				writeFileSync(join(tmp, "api/index.html"), "<h1>API</h1>");
				// demo/ files are skipped for Mermaid/Vue checks even if they contain arbitrary markup,
				// while still verifying the CDN bootstrap and bundled library exist.
				writeFileSync(
					join(tmp, "demo/index.html"),
					'<script id="sap-ui-bootstrap" src="https://sdk.openui5.org/resources/sap-ui-core.js"></script><div class="language-mermaid"></div>',
				);
				writeFileSync(join(tmp, "demo/resources/ui5/misc/util/library.js"), "// stub");
				const publicBase = "https://wridgeu.github.io" + base;
				mkdirSync(join(tmp, "skills/ui5-lib-misc-util"), { recursive: true });
				const docs = [
					"llms-full.txt",
					"skills/ui5-lib-misc-util/SKILL.md",
					"guides/diagram.md",
					"api/odata/Foo.md",
				];
				for (const name of docs) writeFileSync(join(tmp, name), "# Title\n\nContent.\n");
				writeFileSync(
					join(tmp, "skills/ui5-lib-misc-util/SKILL.md"),
					"---\nname: ui5-lib-misc-util\ndescription: Help with UI5.\n---\n\n# Title\n\nContent.\n",
				);
				writeFileSync(
					join(tmp, "llms.txt"),
					[
						"# ui5-lib-misc-util",
						"",
						"> Summary.",
						"",
						...docs.map((name) => `- [${name}](${publicBase}${name})`),
					].join("\n"),
				);

				mkdirSync(join(tmp, "assets/chunks"), { recursive: true });
				const search = join(tmp, "assets/chunks/@localSearchIndexroot.test.js");
				const ids = ["/api/odata/Foo", "/api/#api-reference", "/guides/diagram#title"];
				const index = { documentCount: ids.length, documentIds: { ...ids } };
				writeFileSync(
					search,
					"export default " + JSON.stringify(JSON.stringify(index)) + ";",
				);
				const res = checkSiteBuild(tmp, base);
				assert.deepEqual(res.errors, []);
				assert.equal(res.ok, true);
				assert.equal(res.htmlFilesChecked, 3);
				assert.equal(res.mermaidRenderedCount, 1);
				assert.equal(res.apiPagesChecked, 1);
				const wrongRef = base.endsWith("/next/") ? "v0.1.2" : "main";
				writeFileSync(
					join(tmp, "guides/diagram.html"),
					[
						'<div class="sdk-mermaid pele"><svg viewBox="0 0 10 10"></svg></div>',
						`<a href="https://github.com/wridgeu/ui5-lib-misc-util/blob/${wrongRef}/README.md">Source</a>`,
						`<img src='https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/${wrongRef}/a.png'>`,
						`<a href="${base}missing" target="_BLanK">Broken</a>`,
					].join("\n"),
				);
				const errors = checkSiteBuild(tmp, base).errors;
				assert.equal(
					errors.filter((e) => e.includes("unexpected repository ref")).length,
					2,
				);
				assert.ok(errors.some((e) => e.includes("broken new-tab link")));
			} finally {
				rmSync(tmp, { recursive: true, force: true });
			}
		});
	}

	it("reports unrendered Mermaid, leaked Vue tags, and broken API pages", () => {
		const tmp = mkdtempSync(join(tmpdir(), "site-check-bad-"));
		try {
			mkdirSync(join(tmp, "api/odata"), { recursive: true });
			mkdirSync(join(tmp, "guides"), { recursive: true });

			writeFileSync(
				join(tmp, "guides/broken.html"),
				'<div class="language-mermaid vp-adaptive-theme"></div><p>[!TIP] leaked alert</p>',
			);
			writeFileSync(
				join(tmp, "api/odata/Bad.html"),
				"<p>&lt;script setup&gt;</p><p>&lt;ApiSymbolView /&gt;</p><p>Press &lt;kbd&gt;R&lt;/kbd&gt;</p>",
			);

			const res = checkSiteBuild(tmp);
			assert.equal(res.ok, false);
			assert.ok(res.errors.some((e) => e.includes("language-mermaid")));
			assert.ok(res.errors.some((e) => e.includes("unrendered GFM alert token ([!TIP])")));
			assert.ok(res.errors.some((e) => e.includes("&lt;ApiSymbolView")));
			assert.ok(res.errors.some((e) => e.includes("&lt;script setup&gt;")));
			assert.ok(res.errors.some((e) => e.includes("escaped &lt;kbd&gt; tag")));
			assert.ok(res.errors.some((e) => e.includes("missing rendered VitePress code block")));
			assert.ok(
				res.errors.some((e) => e.includes("Expected at least one rendered Mermaid SVG")),
			);
			assert.ok(res.errors.some((e) => e.includes("Missing static demo bundle entry")));
			assert.ok(res.errors.some((e) => e.includes("Missing bundled library in static demo")));
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("throws when dist directory does not exist", () => {
		assert.throws(
			() => checkSiteBuild(join(tmpdir(), "does-not-exist-site-dist-999")),
			/Missing/,
		);
	});
});

describe("demoRoutes registry drift check", () => {
	const rootDir = resolve(import.meta.dirname, "../..");
	/** @type {{"sap.ui5": {routing: {routes: {pattern: string}[]}}}} */
	const manifest = JSON.parse(
		readFileSync(resolve(rootDir, "packages/demo-app/webapp/manifest.json"), "utf8"),
	);
	const manifestPatterns = new Set(
		manifest["sap.ui5"].routing.routes.map((r) => r.pattern).filter(Boolean),
	);

	it("maps every sample route to a real route pattern in demo-app manifest.json", () => {
		for (const [group, config] of Object.entries(DEMO_GROUPS)) {
			assert.ok(config.samples.length > 0, `${group} must declare at least one sample`);
			for (const sample of config.samples) {
				assert.ok(
					manifestPatterns.has(sample.route),
					`demoRoutes.ts (${group}): route "${sample.route}" not found in packages/demo-app/webapp/manifest.json`,
				);
			}
		}
		for (const [slug, route] of Object.entries(API_SLUG_DEFAULT_ROUTE)) {
			assert.ok(
				manifestPatterns.has(route),
				`API_SLUG_DEFAULT_ROUTE (${slug}): route "${route}" not found in manifest.json`,
			);
		}
	});

	it("maps every guide and recipe link to an existing docs/ markdown file", () => {
		for (const [group, config] of Object.entries(DEMO_GROUPS)) {
			for (const [field, routePath] of [
				["guide", config.guide],
				["recipe", config.recipe],
			]) {
				const relDoc = `${routePath.replace(/^\/guides\//, "")}.md`;
				const absDoc = resolve(rootDir, "docs", relDoc);
				assert.ok(
					existsSync(absDoc),
					`demoRoutes.ts (${group}.${field}): ${routePath} -> missing docs/${relDoc}`,
				);
			}
		}
	});

	it("covers every public moduleGroup extracted from packages/lib", () => {
		const groups = new Set(model.modules.map((m) => m.moduleGroup));
		for (const group of groups) {
			if (group === "library") continue;
			assert.ok(
				getApiDemoConfig(group, "")?.guide,
				`Public moduleGroup "${group}" is missing from site/.vitepress/demoRoutes.ts`,
			);
		}
	});
});
