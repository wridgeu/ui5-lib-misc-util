import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import ts from "typescript";
import {
	checkApi,
	checkApiConventions,
	checkJsDocLinks,
	checkLibraryManifestParity,
} from "./check-api.mjs";
import { checkDocsSymbols } from "./check-docs-symbols.mjs";
import { extractApiWithProgram } from "./extract-api.mjs";

const extracted = extractApiWithProgram();
const { model, program, publicFiles, rootDir } = extracted;

/**
 * Create a tiny in-memory TypeScript program on disk for isolated AST gate tests.
 *
 * @param {Record<string, string>} files
 */
function withTempProgram(files, fn) {
	const tmp = mkdtempSync(join(tmpdir(), "guardrails-test-"));
	try {
		const paths = [];
		for (const [rel, content] of Object.entries(files)) {
			const abs = join(tmp, rel);
			mkdirSync(join(abs, ".."), { recursive: true });
			writeFileSync(abs, content, "utf8");
			paths.push(abs);
		}
		const prog = ts.createProgram(paths, {
			target: ts.ScriptTarget.ES2022,
			module: ts.ModuleKind.ESNext,
			strict: true,
		});
		fn(prog, paths, tmp);
	} finally {
		rmSync(tmp, { recursive: true, force: true });
	}
}

describe("check-api", () => {
	it("passes on the live repository", () => {
		const res = checkApi(extracted);
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.ok(res.checkedCount >= 100);
		assert.ok(res.linksChecked >= 50);
	});

	it("catches unresolved {@link} tags, private/internal member links, and bad module: links", () => {
		withTempProgram(
			{
				"packages/lib/src/sample/Sample.ts": [
					"/** @internal */",
					"export class SecretHelper {}",
					"/** @internal */",
					"export const SecretMap = { a: 1 } as const;",
					"",
					"/**",
					" * Valid generic {@link PublicService<string>} and FQN member {@link ui5.misc.util.sample.Sample.PublicService#run}.",
					" * Valid module {@link module:ui5/misc/util/sample/Sample}.",
					" * Broken link {@link DoesNotExist} and internal links {@link SecretHelper} {@link SecretMap}.",
					" * Bad module links {@link module:ui5/misc/util/gridvis/StateText} {@link module:ui5/misc/util/nope/Missing}.",
					" * @since 0.1.0",
					" */",
					"export class PublicService<T = unknown> {",
					"  private _secret(): void {}",
					"  /** Bad members {@link #missingMethod} {@link #_secret} {@link PublicService#ghost}. */",
					"  run(): void {}",
					"}",
				].join("\n"),
			},
			(prog, paths, tmp) => {
				const fakeModel = {
					schemaVersion: 1,
					library: "ui5.misc.util",
					version: "0.1.0",
					manifest: { name: "ui5.misc.util", controls: [], elements: [], types: [] },
					modules: [
						{
							id: "ui5/misc/util/sample/Sample",
							fqn: "ui5.misc.util.sample.Sample",
							moduleGroup: "sample",
							sourceFile: "packages/lib/src/sample/Sample.ts",
							symbols: [
								{
									name: "PublicService",
									fqn: "ui5.misc.util.sample.Sample.PublicService",
									kind: "class",
									since: "0.1.0",
									members: { properties: [], methods: [{ name: "run" }] },
								},
							],
						},
					],
				};
				const res = checkJsDocLinks(prog, fakeModel, paths, tmp);
				assert.equal(res.ok, false);
				assert.ok(res.errors.some((e) => e.includes("DoesNotExist")));
				assert.ok(res.errors.some((e) => e.includes("SecretHelper") && e.includes("@internal")));
				assert.ok(res.errors.some((e) => e.includes("SecretMap") && e.includes("@internal")));
				assert.ok(res.errors.some((e) => e.includes("StateText") && e.includes("internal module")));
				assert.ok(res.errors.some((e) => e.includes("nope/Missing")));
				assert.ok(res.errors.some((e) => e.includes("#missingMethod")));
				assert.ok(res.errors.some((e) => e.includes("#_secret")));
				assert.ok(res.errors.some((e) => e.includes("ghost")));
				assert.ok(!res.errors.some((e) => e.includes("PublicService<string>")));
				assert.ok(!res.errors.some((e) => e.includes("PublicService#run")));
			},
		);
	});

	it("enforces no Hungarian I-prefix interfaces, no TS enums (including default exports), and @namespace on controls", () => {
		withTempProgram(
			{
				"packages/lib/src/sample/BadControl.ts": [
					"export interface IBadInline { x: number; }",
					"interface IBadDefault { y: number; }",
					"export { type IBadDefault };",
					"enum BadDefaultEnum { A = 'A' }",
					"export enum Rotation { None = 0 }",
					"/** Missing namespace tag */",
					"export default class BadControl {}",
					"/** Plain helper class in same file does not require @namespace */",
					"export class PlainHelper {}",
				].join("\n"),
			},
			(prog, paths, tmp) => {
				const fakeModel = {
					schemaVersion: 1,
					library: "ui5.misc.util",
					version: "0.1.0",
					manifest: { name: "ui5.misc.util", controls: [], elements: [], types: [] },
					modules: [
						{
							id: "ui5/misc/util/sample/BadControl",
							fqn: "ui5.misc.util.sample.BadControl",
							moduleGroup: "sample",
							sourceFile: "packages/lib/src/sample/BadControl.ts",
							symbols: [
								{
									name: "BadControl",
									fqn: "ui5.misc.util.sample.BadControl",
									kind: "control",
									since: "0.1.0",
								},
							],
						},
					],
				};
				const res = checkApiConventions(prog, fakeModel, paths, tmp);
				assert.equal(res.ok, false);
				assert.ok(res.errors.some((e) => e.includes("IBadInline")));
				assert.ok(res.errors.some((e) => e.includes("IBadDefault")));
				assert.ok(res.errors.some((e) => e.includes("BadDefaultEnum")));
				assert.ok(!res.errors.some((e) => e.includes("Rotation")));
				assert.ok(res.errors.some((e) => e.includes("BadControl") && e.includes("@namespace")));
				assert.ok(!res.errors.some((e) => e.includes("PlainHelper")));
			},
		);
	});

	it("catches two-way library.ts manifest parity drift (extra and missing controls/types)", () => {
		const driftedModel = structuredClone(model);
		driftedModel.manifest.controls.push("ui5.misc.util.ghost.GhostControl");
		driftedModel.manifest.types.push("ui5.misc.util.ghost.GhostType");
		const res = checkLibraryManifestParity(
			driftedModel,
			'DataType.registerEnum("ui5.misc.util.unlisted.UnlistedEnum", {});',
			{
				controls: new Set([...model.manifest.controls, "ui5.misc.util.new.MissingFromLib"]),
				elements: new Set(model.manifest.elements),
			},
		);
		assert.equal(res.ok, false);
		assert.ok(res.errors.some((e) => e.includes("GhostControl")));
		assert.ok(res.errors.some((e) => e.includes("GhostType")));
		assert.ok(res.errors.some((e) => e.includes("MissingFromLib")));
		assert.ok(res.errors.some((e) => e.includes("UnlistedEnum")));
	});
});

describe("check-docs-symbols", () => {
	it("passes on the live repository", () => {
		const res = checkDocsSymbols({ model, program, publicFiles, rootDir });
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.ok(res.filesScanned >= 20);
	});

	it("catches stale paths, invalid members, @internal leaks, and missing inventory while allowing valid UI5/fence cases", () => {
		const tmp = mkdtempSync(join(tmpdir(), "docs-symbols-test-"));
		try {
			mkdirSync(join(tmp, "docs/modules"), { recursive: true });
			mkdirSync(join(tmp, "docs/architecture"), { recursive: true });
			mkdirSync(join(tmp, "docs/controls"), { recursive: true });
			mkdirSync(join(tmp, "packages/lib"), { recursive: true });

			writeFileSync(
				join(tmp, "docs/README.md"),
				"# Docs\nOnly mentions BasicCellGrid and `messaging`.\n",
				"utf8",
			);
			writeFileSync(join(tmp, "packages/lib/README.md"), "# Lib\n", "utf8");
			writeFileSync(join(tmp, "docs/controls/README.md"), "# Controls\nBasicCellGrid\n", "utf8");
			writeFileSync(
				join(tmp, "docs/modules/sample.md"),
				[
					"Import ui5/misc/util/does/NotExist. Also `ui5/misc/util/gridvis/StateText`.",
					"Use `MessageDisplayMode.BOX`, `CellGrid#doesNotExist()`, and `new RetryStrategy()`.",
					"Valid: `ScannerInput#setValueState`, `CellGrid.ts`.",
					"````ts",
					"```",
					"`CellGrid.ignoredInsideFence()`",
					"````",
				].join("\n"),
				"utf8",
			);
			writeFileSync(
				join(tmp, "docs/architecture/internal.md"),
				"Internal helper `ui5/misc/util/gridvis/StateText` and `RetryStrategy` are allowed here.\n",
				"utf8",
			);

			const res = checkDocsSymbols({ rootDir: tmp, model, program, publicFiles });
			assert.equal(res.ok, false);
			assert.ok(res.errors.some((e) => e.includes("ui5/misc/util/does/NotExist")));
			assert.ok(
				res.errors.some(
					(e) => e.includes("ui5/misc/util/gridvis/StateText") && e.includes("sample.md"),
				),
			);
			assert.ok(!res.errors.some((e) => e.includes("architecture/internal.md")));
			assert.ok(res.errors.some((e) => e.includes("MessageDisplayMode") && e.includes("BOX")));
			assert.ok(res.errors.some((e) => e.includes("CellGrid") && e.includes("doesNotExist")));
			assert.ok(res.errors.some((e) => e.includes("RetryStrategy") && e.includes("sample.md")));
			assert.ok(!res.errors.some((e) => e.includes("setValueState")));
			assert.ok(!res.errors.some((e) => e.includes("CellGrid.ts")));
			assert.ok(!res.errors.some((e) => e.includes("ignoredInsideFence")));
			// BasicCellGrid must not satisfy word-boundary check for CellGrid!
			assert.ok(
				res.errors.some(
					(e) => e.includes("docs/README.md") && e.includes("missing public control `CellGrid`"),
				),
			);
			assert.ok(
				res.errors.some(
					(e) =>
						e.includes("docs/controls/README.md") &&
						e.includes("missing gridvis control `CellGrid`"),
				),
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});
