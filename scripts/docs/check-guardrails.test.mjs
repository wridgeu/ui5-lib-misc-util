import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import * as ts from "typescript/ast";
import { analyzeApi } from "./api-analysis.mjs";
import { api } from "../typescript.mjs";
import { ModuleKind } from "typescript/sync";
import {
	checkApi,
	checkApiConventions,
	checkJsDocLinks,
	checkLibraryManifestParity,
} from "./check-api.mjs";
import {
	collectExcludedFromResourcesJson,
	createStaticDemoFilter,
	pruneEmptyDirs,
} from "./build-demo-pages.mjs";
import { checkDocsSymbols } from "./check-docs-symbols.mjs";
import { markdown } from "./markdown.mjs";
import { checkSiteBuild } from "./check-site-build.mjs";
import { extractApiWithProgram } from "./extract-api.mjs";

const analyzed = analyzeApi(extractApiWithProgram());
const { model, program, rootDir } = analyzed;
after(() => program.dispose());

/**
 * Create a temporary TypeScript project for isolated AST gate tests.
 *
 * @param {Record<string, string>} files
 * @param {(fixture: Omit<ReturnType<typeof extractApiWithProgram>, "model">) => void} fn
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
		using prog = api.createProgram(paths, {
			target: ts.ScriptTarget.ES2022,
			module: ModuleKind.ESNext,
			strict: true,
		});
		fn({
			program: prog,
			publicFiles: [...prog.getRootFileNames()],
			rootDir: tmp,
			srcDir: join(tmp, "packages/lib/src"),
		});
	} finally {
		rmSync(tmp, { recursive: true, force: true });
	}
}

describe("check-api", () => {
	it("passes on the live repository (including --with-docs CLI entrypoint)", () => {
		const res = checkApi(analyzed);
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.ok(res.checkedCount >= 100);
		assert.ok(res.linksChecked >= 50);

		const cli = spawnSync(
			process.execPath,
			[resolve(rootDir, "scripts/docs/check-api.mjs"), "--with-docs"],
			{ cwd: rootDir, encoding: "utf8" },
		);
		assert.equal(cli.status, 0, cli.stderr);
		assert.match(cli.stdout, /active Markdown files/);
	});

	it("catches unresolved {@link} tags (including inside static readonly metadata), private/internal member links, and bad module: links", () => {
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
					" * Bad module links {@link module:ui5/misc/util/spatial/StateText} {@link module:ui5/misc/util/nope/Missing}.",
					" * @example",
					" * // {@link IgnoredInsideExampleTag} must not fail",
					" * @since 0.1.0",
					" */",
					"export class PublicService<T = unknown> {",
					"  static readonly metadata = {",
					"    properties: {",
					"      /** Broken metadata link {@link MissingMetadataTarget}. */",
					'      count: { type: "int", defaultValue: 0 },',
					"    },",
					"  };",
					"  private secret(): void {}",
					"  /** @internal */",
					"  internalOnly(): void {}",
					"  protected hook(): void {}",
					"  /** Valid {@link #hook}; bad {@link #missingMethod} {@link #secret} {@link #internalOnly} {@link PublicService<string>#ghost}. */",
					"  run(): void {}",
					"}",
				].join("\n"),
			},
			(fixture) => {
				const fakeModel = {
					schemaVersion: 1,
					library: "ui5.misc.util",
					version: "0.1.0",
					manifest: {
						name: "ui5.misc.util",
						controls: [],
						elements: [],
						types: [],
						registeredDataTypes: [],
					},
					modules: [
						{
							id: "ui5/misc/util/sample/Sample",
							fqn: "ui5.misc.util.sample.Sample",
							moduleGroup: "sample",
							sourceFile: "packages/lib/src/sample/Sample.ts",
							symbols: [
								{
									name: "PublicService",
									isDefault: false,
									fqn: "ui5.misc.util.sample.Sample.PublicService",
									kind: "class",
									since: "0.1.0",
									members: {
										properties: [],
										methods: [{ name: "run", overloads: [] }],
									},
								},
							],
						},
					],
				};
				const res = checkJsDocLinks(analyzeApi({ ...fixture, model: fakeModel }));
				assert.equal(res.ok, false);
				assert.ok(res.errors.some((e) => e.includes("DoesNotExist")));
				assert.ok(
					res.errors.some((e) => e.includes("SecretHelper") && e.includes("@internal")),
				);
				assert.ok(
					res.errors.some((e) => e.includes("SecretMap") && e.includes("@internal")),
				);
				assert.ok(
					res.errors.some(
						(e) => e.includes("StateText") && e.includes("internal module"),
					),
				);
				assert.ok(res.errors.some((e) => e.includes("nope/Missing")));
				assert.ok(res.errors.some((e) => e.includes("MissingMetadataTarget")));
				assert.ok(res.errors.some((e) => e.includes("#missingMethod")));
				assert.ok(res.errors.some((e) => e.includes("#secret")));
				assert.ok(res.errors.some((e) => e.includes("#internalOnly")));
				assert.ok(res.errors.some((e) => e.includes("ghost")));
				assert.ok(!res.errors.some((e) => e.includes("#hook")));
				assert.ok(!res.errors.some((e) => e.includes("IgnoredInsideExampleTag")));
				assert.ok(!res.errors.some((e) => e.includes("PublicService<string>")));
				assert.ok(!res.errors.some((e) => e.includes("PublicService#run")));
			},
		);
	});

	it("enforces no Hungarian I-prefix interfaces, no TS enums (including default exports), and @namespace on real metadata controls even when omitted from library.ts", () => {
		withTempProgram(
			{
				"packages/lib/src/sample/BadControl.ts": [
					"export interface IBadInline { x: number; }",
					"interface IBadDefault { y: number; }",
					"export { type IBadDefault };",
					"enum BadDefaultEnum { A = 'A' }",
					"export enum Rotation { None = 0 }",
					"/** Missing namespace tag on a real UI5 metadata class omitted from library.ts */",
					"export default class BadControl {",
					'  static readonly metadata = { properties: { label: { type: "string" } } };',
					"}",
					"/** Plain helper class in same file does not require @namespace */",
					"export class PlainHelper {}",
				].join("\n"),
			},
			(fixture) => {
				const res = checkApiConventions(analyzeApi({ ...fixture, model }));
				assert.equal(res.ok, false);
				assert.ok(res.errors.some((e) => e.includes("IBadInline")));
				assert.ok(res.errors.some((e) => e.includes("IBadDefault")));
				assert.ok(res.errors.some((e) => e.includes("BadDefaultEnum")));
				assert.ok(!res.errors.some((e) => e.includes("Rotation")));
				assert.ok(
					res.errors.some((e) => e.includes("BadControl") && e.includes("@namespace")),
				);
				assert.ok(!res.errors.some((e) => e.includes("PlainHelper")));
			},
		);
	});

	it("requires both a runtime registration and a public type for each manifest entry", () => {
		const manifest = structuredClone(model.manifest);
		const registered = manifest.registeredDataTypes;
		const [unregistered] = registered.splice(0, 1);
		const unpublished = "ui5.misc.util.ghost.MissingDeclaration";
		registered.push(unpublished);
		manifest.types.push(unpublished);
		const res = checkLibraryManifestParity({ ...analyzed, model: { ...model, manifest } });
		assert.ok(
			res.errors.some((e) => e.includes(unregistered)),
			"unregistered exported type",
		);
		assert.ok(
			res.errors.some((e) => e.includes(unpublished)),
			"registered type without a declaration",
		);
	});

	it("catches two-way library.ts manifest parity drift (extra and missing controls/types)", () => {
		const manifest = structuredClone(model.manifest);
		manifest.controls.push("ui5.misc.util.ghost.GhostControl");
		manifest.types.push("ui5.misc.util.ghost.GhostType");
		manifest.registeredDataTypes.push("ui5.misc.util.unlisted.UnlistedEnum");
		const res = checkLibraryManifestParity({
			...analyzed,
			model: { ...model, manifest },
			controls: new Set([...analyzed.controls, "ui5.misc.util.new.MissingFromLib"]),
		});
		assert.equal(res.ok, false);
		assert.ok(res.errors.some((e) => e.includes("GhostControl")));
		assert.ok(res.errors.some((e) => e.includes("GhostType")));
		assert.ok(res.errors.some((e) => e.includes("MissingFromLib")));
		assert.ok(res.errors.some((e) => e.includes("UnlistedEnum")));
	});
});

describe("check-docs-symbols", () => {
	it("the extraction guide lists every shared spatial source file", () => {
		const guide = readFileSync(
			join(rootDir, "docs/getting-started/extraction-guide.md"),
			"utf8",
		);
		const documented = markdown
			.parse(guide, {})
			.flatMap((block) => block.children ?? [])
			.filter((token) => token.type === "code_inline")
			.map((token) => token.content)
			.filter((path) => path.startsWith("spatial/") && path.endsWith(".ts"));
		const shared = readdirSync(join(rootDir, "packages/lib/src/spatial"))
			.filter((name) => name.endsWith(".ts"))
			.map((name) => `spatial/${name}`);
		assert.deepEqual(new Set(documented), new Set(shared));
	});

	it("passes on the live repository", () => {
		const res = checkDocsSymbols(analyzed);
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.ok(res.filesScanned >= 20);
	});

	it("checks the root module list and both recipe indexes against their respective sources", (t) => {
		const tmp = mkdtempSync(join(tmpdir(), "docs-inventory-"));
		t.after(() => rmSync(tmp, { recursive: true, force: true }));
		mkdirSync(join(tmp, "packages/demo-app"), { recursive: true });
		mkdirSync(join(tmp, "docs/recipes"), { recursive: true });
		writeFileSync(join(tmp, "README.md"), "# Modules\n");
		writeFileSync(join(tmp, "packages/demo-app/README.md"), "`CellGrid.bogus`");
		writeFileSync(join(tmp, "docs/recipes/README.md"), "sample.md");
		writeFileSync(join(tmp, "docs/recipes/sample.md"), "# A demo");
		const { errors } = checkDocsSymbols({ ...analyzed, rootDir: tmp });
		assert.ok(errors.some((e) => e.startsWith("README.md:") && e.includes("BasicCellGrid")));
		assert.ok(
			errors.some((e) => e.startsWith("packages/demo-app/README.md:") && e.includes("bogus")),
		);
		for (const index of ["docs/recipes/README.md", "packages/demo-app/README.md"]) {
			assert.ok(errors.some((e) => e.startsWith(index + ":") && e.includes("sample.md")));
		}
	});

	it("catches stale paths, invalid members, @internal leaks, and missing inventory while allowing valid UI5/fence cases", () => {
		const tmp = mkdtempSync(join(tmpdir(), "docs-symbols-test-"));
		try {
			mkdirSync(join(tmp, "docs/modules"), { recursive: true });
			mkdirSync(join(tmp, "docs/architecture"), { recursive: true });
			mkdirSync(join(tmp, "packages/lib"), { recursive: true });

			writeFileSync(
				join(tmp, "docs/README.md"),
				"# Docs\nOnly mentions BasicCellGrid and `messaging`.\n",
				"utf8",
			);
			writeFileSync(join(tmp, "packages/lib/README.md"), "# Lib\n", "utf8");
			writeFileSync(
				join(tmp, "docs/modules/sample.md"),
				[
					"Import ui5/misc/util/does/NotExist. Also `ui5/misc/util/spatial/StateText`.",
					"Use `parseTracks(raw)`.",
					"Use `MessageDisplayMode.BOX`, `CellGrid.bogus`, `CellGrid.nonExistent / 2`, and `new RetryStrategy()`.",
					"Valid: `ScannerInput#setValueState`, `CellGrid.ts`, `CellGrid.svg`, `packages/lib/src/spatial/CellGrid.ts`.",
					"````ts",
					"```",
					"`CellGrid.ignoredInsideFence()`",
					"````",
					"",
					"| Member | Notes |",
					"| --- | --- |",
					"| `CellGrid.inTable` | line 12 |",
				].join("\n"),
				"utf8",
			);
			writeFileSync(
				join(tmp, "docs/architecture/internal.md"),
				"Internal helper `ui5/misc/util/spatial/StateText` and `RetryStrategy` are allowed here.\n",
				"utf8",
			);

			const res = checkDocsSymbols({ ...analyzed, rootDir: tmp });
			assert.equal(res.ok, false);
			assert.ok(res.errors.some((e) => e.includes("ui5/misc/util/does/NotExist")));
			assert.ok(
				res.errors.some(
					(e) => e.includes("ui5/misc/util/spatial/StateText") && e.includes("sample.md"),
				),
			);
			assert.ok(!res.errors.some((e) => e.includes("architecture/internal.md")));
			assert.ok(res.errors.some((e) => e.includes("parseTracks") && e.includes("sample.md")));
			assert.ok(
				res.errors.some((e) => e.includes("MessageDisplayMode") && e.includes("BOX")),
			);
			assert.ok(res.errors.some((e) => e.includes("CellGrid") && e.includes("bogus")));
			assert.ok(res.errors.some((e) => e.includes("CellGrid") && e.includes("nonExistent")));
			assert.ok(
				res.errors.some(
					(e) => e.includes("sample.md:12:") && e.includes("CellGrid.inTable"),
				),
			);
			assert.ok(
				res.errors.some((e) => e.includes("RetryStrategy") && e.includes("sample.md")),
			);
			assert.ok(!res.errors.some((e) => e.includes("setValueState")));
			assert.ok(!res.errors.some((e) => e.includes("CellGrid.ts")));
			assert.ok(!res.errors.some((e) => e.includes("CellGrid.svg")));
			assert.ok(!res.errors.some((e) => e.includes("ignoredInsideFence")));
			// BasicCellGrid must not satisfy word-boundary check for CellGrid!
			assert.ok(
				res.errors.some(
					(e) =>
						e.includes("docs/README.md") &&
						e.includes("missing public control `CellGrid`"),
				),
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("check-site-build", () => {
	it("rejects a missing or incomplete local search index, even with many sections", (t) => {
		const tmp = mkdtempSync(join(tmpdir(), "search-index-"));
		t.after(() => rmSync(tmp, { recursive: true, force: true }));
		mkdirSync(join(tmp, "assets"), { recursive: true });
		mkdirSync(join(tmp, "guides"), { recursive: true });
		writeFileSync(join(tmp, "guides/example.html"), "<h1>Example</h1>");
		const errors = () =>
			checkSiteBuild(tmp, "/").errors.filter((e) => e.includes("Local search"));
		assert.ok(errors().length, "a missing index must fail");
		const search = join(tmp, "assets/search-root.test.json");
		writeFileSync(search, "export default 'unexpected';");
		assert.ok(errors().length, "a malformed index must fail");
		const ids = Array.from({ length: 100 }, (_, i) => "/guides/other#" + i);
		const index = { documentCount: ids.length, documentIds: { ...ids } };
		writeFileSync(search, JSON.stringify({ ...index, documentCount: ids.length + 1 }));
		assert.match(errors().join("\n"), /document count mismatch/);
		writeFileSync(search, JSON.stringify(index));
		assert.match(errors().join("\n"), /guides\/example/);
		writeFileSync(join(tmp, "assets/search-root.old.json"), JSON.stringify(index));
		assert.match(errors().join("\n"), /found 2/);
	});
	it("flags new-tab links that skip the site base or point to missing assets", () => {
		const tmp = mkdtempSync(join(tmpdir(), "site-build-test-"));
		try {
			mkdirSync(join(tmp, "guides"), { recursive: true });
			mkdirSync(join(tmp, "interactive"), { recursive: true });
			writeFileSync(join(tmp, "interactive/y.html"), "<html></html>", "utf8");
			writeFileSync(
				join(tmp, "guides/page.html"),
				'<a href="/interactive/x.html" target="_blank"></a><a href="/next/interactive/y.html" target="_blank"></a><a target="_blank" href="/next/interactive/missing.html"></a>',
				"utf8",
			);
			const res = checkSiteBuild(tmp, "/next/");
			assert.ok(res.errors.some((e) => e.includes("/interactive/x.html")));
			assert.ok(res.errors.some((e) => e.includes("/next/interactive/missing.html")));
			assert.ok(!res.errors.some((e) => e.includes("/next/interactive/y.html")));
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("flags escaped or unrendered AudioWaveforms tags and missing image assets", () => {
		const tmp = mkdtempSync(join(tmpdir(), "site-build-test-"));
		try {
			mkdirSync(join(tmp, "guides"), { recursive: true });
			mkdirSync(join(tmp, "images/feedback"), { recursive: true });
			writeFileSync(join(tmp, "images/feedback/gain-envelope.svg"), "<svg/>", "utf8");
			writeFileSync(
				join(tmp, "guides/page.html"),
				[
					"&lt;AudioWaveforms /&gt;",
					"<audiowaveforms></audiowaveforms>",
					'<img src="/next/images/feedback/gain-envelope.svg" alt="ok">',
					'<img src="/next/images/feedback/missing.svg" alt="missing">',
					'<img src="/images/feedback/gain-envelope.svg" alt="bad-base">',
				].join("\n"),
				"utf8",
			);
			const res = checkSiteBuild(tmp, "/next/");
			assert.ok(res.errors.some((e) => e.includes("&lt;AudioWaveforms")));
			assert.ok(res.errors.some((e) => e.includes("<audiowaveforms>")));
			assert.ok(res.errors.some((e) => e.includes("missing.svg")));
			assert.ok(res.errors.some((e) => e.includes("/images/feedback/gain-envelope.svg")));
			assert.ok(
				!res.errors.some((e) => e.includes("/next/images/feedback/gain-envelope.svg")),
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("flags leaked debug, sourcemap, LESS, manifest, and mockdata artifacts in demo/", () => {
		const tmp = mkdtempSync(join(tmpdir(), "site-build-demo-test-"));
		try {
			mkdirSync(join(tmp, "demo/controller"), { recursive: true });
			mkdirSync(join(tmp, "demo/mockdata/v2"), { recursive: true });
			mkdirSync(join(tmp, "demo/resources/ui5/misc/util/themes/base"), { recursive: true });
			writeFileSync(
				join(tmp, "demo/index.html"),
				'<script id="sap-ui-bootstrap" src="https://sdk.openui5.org/resources/sap-ui-core.js"></script>',
				"utf8",
			);
			writeFileSync(join(tmp, "demo/resources/ui5/misc/util/library.js"), "", "utf8");
			writeFileSync(join(tmp, "demo/controller/App-dbg.controller.js"), "", "utf8");
			writeFileSync(join(tmp, "demo/Component.js.map"), "", "utf8");
			writeFileSync(join(tmp, "demo/resources.json"), "{}", "utf8");
			writeFileSync(join(tmp, "demo/mockdata/v2/data.json"), "[]", "utf8");
			writeFileSync(
				join(tmp, "demo/resources/ui5/misc/util/themes/base/library.less"),
				"",
				"utf8",
			);

			const res = checkSiteBuild(tmp, "/");
			const leakError = res.errors.find((e) =>
				e.includes("unexpected non-runtime artifact(s)"),
			);
			assert.ok(leakError, `Expected leakage error, got: ${res.errors.join("; ")}`);
			assert.ok(leakError.includes("5 unexpected non-runtime artifact(s)"), leakError);
			assert.ok(!leakError.includes("demo/index.html"), leakError);
			assert.ok(!leakError.includes("library.js"), leakError);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("build-demo-pages helpers", () => {
	it("filters UI5 resources.json isDebug entries, manifests, and non-runtime extensions", () => {
		const tmp = mkdtempSync(join(tmpdir(), "build-demo-filter-"));
		try {
			mkdirSync(join(tmp, "controller"), { recursive: true });
			mkdirSync(join(tmp, "resources/ui5/misc/util/themes/base"), { recursive: true });
			writeFileSync(
				join(tmp, "resources.json"),
				JSON.stringify({
					resources: [
						{ name: "Component.js" },
						{ name: "Component-dbg.js", isDebug: true },
						{ name: "controller/App.controller.js" },
						{ name: "controller/App-dbg.controller.js", isDebug: true },
						{ name: "Component.js.map", isDebug: true },
					],
				}),
				"utf8",
			);
			writeFileSync(
				join(tmp, "resources/ui5/misc/util/resources.json"),
				JSON.stringify({
					resources: [
						{ name: "library.js" },
						{ name: "library-dbg.js", isDebug: true },
						{ name: "themes/base/library.css" },
						{ name: "themes/base/library.source.less" },
					],
				}),
				"utf8",
			);
			for (const rel of [
				"Component.js",
				"Component-dbg.js",
				"Component.js.map",
				"controller/App.controller.js",
				"controller/App-dbg.controller.js",
				"resources/ui5/misc/util/library.js",
				"resources/ui5/misc/util/library-dbg.js",
				"resources/ui5/misc/util/themes/base/library.css",
				"resources/ui5/misc/util/themes/base/library.source.less",
			]) {
				writeFileSync(join(tmp, rel), "", "utf8");
			}

			const filter = createStaticDemoFilter(tmp);
			assert.equal(filter(join(tmp, "Component.js")), true);
			assert.equal(filter(join(tmp, "controller/App.controller.js")), true);
			assert.equal(filter(join(tmp, "resources/ui5/misc/util/library.js")), true);
			assert.equal(
				filter(join(tmp, "resources/ui5/misc/util/themes/base/library.css")),
				true,
			);

			assert.equal(filter(join(tmp, "resources.json")), false);
			assert.equal(filter(join(tmp, "resources/ui5/misc/util/resources.json")), false);
			assert.equal(filter(join(tmp, "Component-dbg.js")), false);
			assert.equal(filter(join(tmp, "controller/App-dbg.controller.js")), false);
			assert.equal(filter(join(tmp, "Component.js.map")), false);
			assert.equal(filter(join(tmp, "resources/ui5/misc/util/library-dbg.js")), false);
			assert.equal(
				filter(join(tmp, "resources/ui5/misc/util/themes/base/library.source.less")),
				false,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("throws when resources.json manifests are missing", () => {
		const tmp = mkdtempSync(join(tmpdir(), "build-demo-missing-manifest-"));
		try {
			assert.throws(() => collectExcludedFromResourcesJson(tmp), /no resources\.json/i);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("prunes empty nested directories while preserving non-empty ones", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-empty-dirs-"));
		try {
			mkdirSync(join(tmp, "a/empty-leaf"), { recursive: true });
			mkdirSync(join(tmp, "b/kept-leaf"), { recursive: true });
			writeFileSync(join(tmp, "b/kept-leaf/file.css"), "", "utf8");
			assert.equal(pruneEmptyDirs(tmp), false);
			assert.equal(existsSync(join(tmp, "a")), false);
			assert.equal(existsSync(join(tmp, "b/kept-leaf/file.css")), true);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});
