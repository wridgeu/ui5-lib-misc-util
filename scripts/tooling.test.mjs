import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	globSync,
	mkdtempSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { describe, it } from "node:test";
import ts from "typescript";
import { discoverInternalSrcPaths } from "./internal-modules.mjs";
import {
	computeWorktreePortBase,
	filterQUnitTests,
	formatQUnitFailure,
	isLinkedWorktree,
	resolveSelectedProjects,
	resolveSuiteServerConfig,
} from "./playwright/qunit-shared.mjs";
import { pruneIndexDts } from "./prune-index-dts.mjs";
import {
	isProcessAlive,
	parseServerArgs,
	pruneStaleTempConfigs,
	stripLivereloadMiddleware,
} from "./run-server.mjs";
import {
	checkGenInterfaceIntegrity,
	findDrift,
	restoreSnapshot,
	snapshotFiles,
} from "./verify-gen-interfaces.mjs";

const ROOT = resolve(import.meta.dirname, "..");

describe("pruneIndexDts", () => {
	it("prunes internal references and allows clean public declarations", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-dts-ok-"));
		try {
			const resDir = join(tmp, "resources/ui5/misc/util/spatial");
			mkdirSync(resDir, { recursive: true });
			writeFileSync(
				join(tmp, "index.d.ts"),
				[
					'/// <reference path="./resources/ui5/misc/util/spatial/Public.d.ts" />',
					'/// <reference path="./resources/ui5/misc/util/spatial/Internal.d.ts" />',
				].join("\n"),
			);
			writeFileSync(join(resDir, "Public.d.ts"), "export const x: number;\n");
			writeFileSync(join(resDir, "Internal.d.ts"), "export const secret: number;\n");

			const result = pruneIndexDts(
				tmp,
				new Set(["./resources/ui5/misc/util/spatial/Internal.d.ts"]),
			);
			assert.deepEqual(result, { prunedCount: 1, keptCount: 1 });
			const updated = readFileSync(join(tmp, "index.d.ts"), "utf8");
			assert.ok(updated.includes("Public.d.ts"));
			assert.ok(!updated.includes("Internal.d.ts"));
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("rejects both module-ID and relative references to pruned declarations", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-dts-leak-"));
		try {
			const resDir = join(tmp, "resources/ui5/misc/util/spatial");
			mkdirSync(resDir, { recursive: true });
			writeFileSync(
				join(tmp, "index.d.ts"),
				[
					'/// <reference path="./resources/ui5/misc/util/spatial/Public.d.ts" />',
					'/// <reference path="./resources/ui5/misc/util/spatial/Internal.d.ts" />',
				].join("\n"),
			);
			writeFileSync(join(resDir, "Internal.d.ts"), "export type Secret = string;\n");

			writeFileSync(
				join(resDir, "Public.d.ts"),
				'export type { Secret } from "ui5/misc/util/spatial/Internal";\n',
			);
			assert.throws(
				() =>
					pruneIndexDts(
						tmp,
						new Set(["./resources/ui5/misc/util/spatial/Internal.d.ts"]),
					),
				/references pruned module "ui5\/misc\/util\/spatial\/Internal"/,
			);

			writeFileSync(
				join(resDir, "Public.d.ts"),
				'export type { Secret } from "./Internal";\n',
			);
			assert.throws(
				() =>
					pruneIndexDts(
						tmp,
						new Set(["./resources/ui5/misc/util/spatial/Internal.d.ts"]),
					),
				/references pruned module via relative path "\.\/Internal"/,
			);

			writeFileSync(join(resDir, "Public.d.ts"), 'import "./Internal";\n');
			assert.throws(
				() =>
					pruneIndexDts(
						tmp,
						new Set(["./resources/ui5/misc/util/spatial/Internal.d.ts"]),
					),
				/references pruned module via relative path "\.\/Internal"/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("discovers only files with @file + @internal in the single leading JSDoc block", () => {
		const tmp = mkdtempSync(join(tmpdir(), "internal-mod-"));
		try {
			mkdirSync(join(tmp, "sub"), { recursive: true });
			writeFileSync(
				join(tmp, "sub/InternalHelper.ts"),
				"/** @file Internal helper. @internal */\nexport const a = 1;\n",
			);
			writeFileSync(join(tmp, "Empty.ts"), "// comment only\n");
			writeFileSync(
				join(tmp, "PublicFile.ts"),
				"/** @file Public module. */\nexport const p = 1;\n",
			);
			writeFileSync(
				join(tmp, "PublicWithInternalExport.ts"),
				"/** @file Public helper. */\n/** @internal */\nexport const secret = 1;\n",
			);
			writeFileSync(
				join(tmp, "SymbolOnlyInternal.ts"),
				"/** @internal */\nexport type Local = string;\n",
			);
			writeFileSync(
				join(tmp, "MyRenderer.ts"),
				"/** @file Internal. @internal */\nexport default {};\n",
			);
			writeFileSync(
				join(tmp, "Types.d.ts"),
				"/** @file Internal. @internal */\nexport type T = 1;\n",
			);

			const found = discoverInternalSrcPaths(tmp);
			assert.deepEqual([...found], ["sub/InternalHelper.ts"]);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("fails loudly when INTERNAL_DTS_PATHS contains a stale entry", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-dts-stale-"));
		try {
			const resDir = join(tmp, "resources/ui5/misc/util/spatial");
			mkdirSync(resDir, { recursive: true });
			writeFileSync(
				join(tmp, "index.d.ts"),
				'/// <reference path="./resources/ui5/misc/util/spatial/Public.d.ts" />\n',
			);
			writeFileSync(join(resDir, "Public.d.ts"), "export const x: number;\n");

			assert.throws(
				() =>
					pruneIndexDts(tmp, new Set(["./resources/ui5/misc/util/spatial/Removed.d.ts"])),
				/stale INTERNAL_DTS_PATHS/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("QUnit testsuite registration", () => {
	it("registers every library *.qunit.ts file in packages/lib/test/qunit/testsuite.qunit.ts", async () => {
		const qunitDir = resolve(ROOT, "packages/lib/test/qunit");
		const { default: suite } = await import("../packages/lib/test/qunit/testsuite.qunit.ts");
		const registered = Object.keys(suite.tests).toSorted();

		const onDisk = globSync("**/*.qunit.ts", {
			cwd: qunitDir,
			exclude: ["**/testsuite.qunit.ts"],
		})
			.map((f) => f.replaceAll(sep, "/").replace(/\.qunit\.ts$/, ""))
			.toSorted();

		assert.deepEqual(registered, onDisk);
	});

	it("registers every demo-app *.qunit.ts file in testsuite.qunit.ts", async () => {
		const unitDir = resolve(ROOT, "packages/demo-app/webapp/test-resources/demo/util/app/unit");
		const { default: suite } =
			await import("../packages/demo-app/webapp/test-resources/demo/util/app/testsuite.qunit.ts");
		const registered = Object.keys(suite.tests).toSorted();

		const onDisk = globSync("**/*.qunit.ts", {
			cwd: unitDir,
			exclude: ["**/testsuite.qunit.ts"],
		})
			.map((f) => f.replaceAll(sep, "/").replace(/\.qunit\.ts$/, ""))
			.toSorted();

		assert.deepEqual(registered, onDisk);
	});
});

describe("verify-gen-interfaces snapshot/drift helpers", () => {
	it("detects modified, added, and removed files and restores the original snapshot", () => {
		const tmp = mkdtempSync(join(tmpdir(), "verify-gen-"));
		try {
			writeFileSync(join(tmp, "A.gen.d.ts"), "original A\n");
			writeFileSync(join(tmp, "B.gen.d.ts"), "original B\n");
			const before = snapshotFiles(["A.gen.d.ts", "B.gen.d.ts"], tmp);

			assert.deepEqual(
				findDrift(before, ["A.gen.d.ts", "B.gen.d.ts"], tmp),
				[],
				"clean tree has no drift",
			);

			// Modify A, remove B from postGen list, add C.
			writeFileSync(join(tmp, "A.gen.d.ts"), "mutated A\n");
			writeFileSync(join(tmp, "C.gen.d.ts"), "unexpected C\n");
			const drifted = findDrift(before, ["A.gen.d.ts", "C.gen.d.ts"], tmp);
			assert.deepEqual(drifted.toSorted(), ["A.gen.d.ts", "B.gen.d.ts", "C.gen.d.ts"]);

			restoreSnapshot(before, ["A.gen.d.ts", "C.gen.d.ts"], tmp);
			assert.strictEqual(readFileSync(join(tmp, "A.gen.d.ts"), "utf8"), "original A\n");
			assert.strictEqual(readFileSync(join(tmp, "B.gen.d.ts"), "utf8"), "original B\n");
			assert.strictEqual(existsSync(join(tmp, "C.gen.d.ts")), false);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("detects nested JSDoc openers in *.gen.d.ts without flagging string literals or valid {@link} tags", () => {
		const tmp = mkdtempSync(join(tmpdir(), "verify-gen-integrity-"));
		try {
			writeFileSync(
				join(tmp, "Clean.gen.d.ts"),
				[
					"/**",
					" * Gets the value of property `columns`. See {@link PlacementMode}.",
					" */",
					'export interface Clean { readonly literal: "/** not a comment"; getColumns(): number; }',
				].join("\n"),
			);
			assert.deepEqual(checkGenInterfaceIntegrity(["Clean.gen.d.ts"], tmp), []);

			writeFileSync(
				join(tmp, "Broken.gen.d.ts"),
				[
					"/**",
					" * Outer comment",
					" * /** Accidental nested JSDoc",
					" */",
					"/** /** Same-line nested JSDoc */",
					"export interface Broken {}",
				].join("\n"),
			);
			const errs = checkGenInterfaceIntegrity(["Broken.gen.d.ts"], tmp);
			assert.equal(errs.length, 2);
			assert.match(errs[0], /Broken\.gen\.d\.ts:3: nested `\/\*\*`/);
			assert.match(errs[1], /Broken\.gen\.d\.ts:5: nested `\/\*\*`/);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("check-md-links", () => {
	it("passes on valid local links/anchors (ignoring code fences) and fails on broken links/anchors", () => {
		const tmp = mkdtempSync(join(tmpdir(), "md-links-"));
		try {
			writeFileSync(join(tmp, "target.md"), "# Target Heading\n\n## Sub Section\n");
			const good = join(tmp, "good.md");
			writeFileSync(
				good,
				[
					"# Intro",
					"[valid file](./target.md)",
					"[valid anchor](./target.md#sub-section)",
					"[self anchor](#intro)",
					"```md",
					"[broken inside fence](./does-not-exist.md)",
					"```",
				].join("\n"),
			);
			const okRes = spawnSync(
				process.execPath,
				[resolve(ROOT, "scripts/check-md-links.mjs"), good],
				{
					cwd: ROOT,
					encoding: "utf8",
				},
			);
			assert.strictEqual(okRes.status, 0, okRes.stderr);

			const bad = join(tmp, "bad.md");
			writeFileSync(
				bad,
				["[missing](./nope.md)", "[bad anchor](./target.md#missing-anchor)"].join("\n"),
			);
			const badRes = spawnSync(
				process.execPath,
				[resolve(ROOT, "scripts/check-md-links.mjs"), bad],
				{
					cwd: ROOT,
					encoding: "utf8",
				},
			);
			assert.strictEqual(badRes.status, 1);
			assert.match(badRes.stderr, /missing:/);
			assert.match(badRes.stderr, /anchor #missing-anchor not found/);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("playwright QUnit helpers", () => {
	it("filters case-insensitively by comma-separated tokens and throws on empty match", () => {
		const all = ["odata/ODataErrorParser", "scanner/ScannerInput", "focus/FocusHandler"];
		assert.deepEqual(filterQUnitTests(all, undefined), all);
		assert.deepEqual(filterQUnitTests(all, "  "), all);
		assert.deepEqual(filterQUnitTests(all, "SCANNER, focus"), [
			"scanner/ScannerInput",
			"focus/FocusHandler",
		]);
		assert.throws(() => filterQUnitTests(all, "does-not-exist"), /matched no QUnit tests/);
	});

	it("resolves selected Playwright projects from CLI flags and defaults to all suites", () => {
		assert.deepEqual(resolveSelectedProjects(["node", "playwright", "test"]), [
			"lib",
			"demo",
			"e2e",
			"e2e-flp",
		]);
		assert.deepEqual(resolveSelectedProjects(["node", "playwright", "test", "--project=lib"]), [
			"lib",
		]);
		assert.deepEqual(
			resolveSelectedProjects(["node", "playwright", "test", "--project", "demo"]),
			["demo"],
		);
		assert.deepEqual(
			resolveSelectedProjects([
				"node",
				"playwright",
				"test",
				"--project=lib",
				"--project=lib",
			]),
			["lib"],
		);
		assert.deepEqual(
			resolveSelectedProjects(["node", "playwright", "test", "--project=unknown"]),
			[],
		);
	});

	it("formats QUnit failures with module, assertion diff, and page errors", () => {
		const msg = formatQUnitFailure(
			"scanner/ScannerInput",
			{
				total: 5,
				failed: 1,
				failures: [
					{
						module: "ScannerInput",
						name: "parses code",
						assertions: [
							{
								message: "parsed value",
								expected: '"ABC"',
								actual: '"XYZ"',
								source: "at ScannerInput.qunit.ts:42",
							},
						],
					},
				],
			},
			["Uncaught ReferenceError: boom"],
		);
		assert.match(msg, /QUnit suite "scanner\/ScannerInput" failed \(1\/5 assertions\)/);
		assert.match(msg, /ScannerInput > parses code/);
		assert.match(msg, /expected: "ABC"/);
		assert.match(msg, /actual:\s+"XYZ"/);
		assert.match(msg, /Uncaught ReferenceError: boom/);
	});

	it("detects linked git worktrees and derives deterministic isolated ports", () => {
		const tmp = mkdtempSync(join(tmpdir(), "wt-detect-"));
		try {
			const mainDir = join(tmp, "main-checkout");
			const linkedDir = join(tmp, "linked-worktree");
			mkdirSync(join(mainDir, ".git"), { recursive: true });
			mkdirSync(linkedDir, { recursive: true });
			writeFileSync(join(linkedDir, ".git"), "gitdir: ../main-checkout/.git/worktrees/wt1\n");

			assert.strictEqual(isLinkedWorktree(mainDir), false);
			assert.strictEqual(isLinkedWorktree(linkedDir), true);
			assert.strictEqual(isLinkedWorktree(join(tmp, "missing")), false);

			const baseA = computeWorktreePortBase(linkedDir);
			assert.strictEqual(baseA, computeWorktreePortBase(linkedDir.toUpperCase()));
			assert.ok(baseA >= 18_000 && baseA < 28_000 && baseA % 10 === 0);
			assert.notStrictEqual(baseA, computeWorktreePortBase(join(tmp, "linked-worktree-2")));

			const mainCfg = resolveSuiteServerConfig("demo", {
				repoRoot: mainDir,
				env: {},
				watchParentPid: 4242,
			});
			assert.strictEqual(mainCfg.baseUrl, "http://localhost:8082");
			assert.strictEqual(mainCfg.reuseExistingServer, true);
			assert.match(mainCfg.command ?? "", /--no-livereload --watch-parent 4242$/);

			const ciCfg = resolveSuiteServerConfig("e2e-flp", {
				repoRoot: mainDir,
				env: { CI: "true" },
				watchParentPid: 4242,
			});
			assert.strictEqual(ciCfg.baseUrl, "http://localhost:8084");
			assert.strictEqual(ciCfg.reuseExistingServer, false);
			assert.match(ciCfg.command ?? "", /--config ui5-flp\.yaml --port 8084 --no-livereload/);

			const wtDemo = resolveSuiteServerConfig("demo", {
				repoRoot: linkedDir,
				env: {},
				watchParentPid: 4242,
			});
			const wtLib = resolveSuiteServerConfig("lib", {
				repoRoot: linkedDir,
				env: {},
				watchParentPid: 4242,
			});
			const wtFlp = resolveSuiteServerConfig("e2e-flp", {
				repoRoot: linkedDir,
				env: {},
				watchParentPid: 4242,
			});
			assert.strictEqual(wtDemo.port, baseA);
			assert.strictEqual(wtLib.port, baseA + 1);
			assert.strictEqual(wtFlp.port, baseA + 2);
			assert.strictEqual(wtDemo.reuseExistingServer, false);

			const overrideCfg = resolveSuiteServerConfig("demo", {
				repoRoot: linkedDir,
				env: { DEMO_TEST_BASE_URL: "http://localhost:9999" },
			});
			assert.strictEqual(overrideCfg.baseUrl, "http://localhost:9999");
			assert.strictEqual(overrideCfg.command, null);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("run-server lifecycle wrapper", () => {
	it("strips ui5-middleware-livereload from demo-app ui5 configs while keeping other middlewares", () => {
		for (const rel of ["packages/demo-app/ui5.yaml", "packages/demo-app/ui5-flp.yaml"]) {
			const raw = readFileSync(resolve(ROOT, rel), "utf8");
			const stripped = stripLivereloadMiddleware(raw);
			assert.ok(
				!stripped.includes("ui5-middleware-livereload"),
				`${rel} still contains livereload`,
			);
			assert.ok(
				stripped.includes("ui5-tooling-modules-middleware"),
				`${rel} lost modules middleware`,
			);
			assert.ok(stripped.includes("sap-fe-mockserver"), `${rel} lost mockserver`);
			assert.ok(stripped.includes("resources:"), `${rel} lost resources section`);
		}

		const libYaml = readFileSync(resolve(ROOT, "packages/lib/ui5.yaml"), "utf8");
		assert.strictEqual(stripLivereloadMiddleware(libYaml), libYaml);

		const nestedYaml = [
			"server:",
			"  customMiddleware:",
			"    - name: ui5-middleware-livereload",
			"      afterMiddleware: compression",
			"      configuration:",
			"        port: 35729",
			"    - name: keep-me",
			"      afterMiddleware: compression",
		].join("\n");
		const cleaned = stripLivereloadMiddleware(nestedYaml);
		assert.ok(!cleaned.includes("ui5-middleware-livereload"));
		assert.ok(!cleaned.includes("35729"));
		assert.ok(cleaned.includes("- name: keep-me"));

		assert.throws(
			() =>
				stripLivereloadMiddleware(
					"  - name: other\n    afterMiddleware: ui5-middleware-livereload\n",
				),
			/another middleware depends on it/,
		);
	});

	it("parses CLI arguments and validates errors", () => {
		assert.deepEqual(
			parseServerArgs([
				"ui5",
				"--workspace",
				"packages/demo-app",
				"--config",
				"ui5-flp.yaml",
				"--port",
				"8084",
				"--no-livereload",
				"--watch-parent",
				"1234",
				"--ttl",
				"900",
			]),
			{
				mode: "ui5",
				cwd: "packages/demo-app",
				config: "ui5-flp.yaml",
				port: 8084,
				noLivereload: true,
				watchParentPid: 1234,
				ttlSeconds: 900,
				extraArgs: [],
			},
		);

		assert.throws(() => parseServerArgs(["badmode"]), /Expected mode/);
		assert.throws(() => parseServerArgs(["ui5", "--port", "abc"]), /--port expects/);
		assert.throws(() => parseServerArgs(["ui5", "--workspace"]), /--workspace requires/);
		assert.throws(() => parseServerArgs(["exec"]), /requires a command/);
		assert.strictEqual(isProcessAlive(process.pid), true);
		assert.strictEqual(isProcessAlive(-1), false);
	});

	it("prunes stale ui5-headless temp configs for dead PIDs without touching live ones", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-ui5-tmp-"));
		try {
			const liveFile = join(tmp, `ui5-headless-${process.pid}-aabbccddeeff.yaml`);
			const deadFile = join(tmp, "ui5-headless-99999999-112233445566.yaml");
			const otherFile = join(tmp, "unrelated.yaml");
			writeFileSync(liveFile, "live\n");
			writeFileSync(deadFile, "dead\n");
			writeFileSync(otherFile, "other\n");

			assert.strictEqual(pruneStaleTempConfigs(tmp), 1);
			assert.strictEqual(existsSync(liveFile), true);
			assert.strictEqual(existsSync(deadFile), false);
			assert.strictEqual(existsSync(otherFile), true);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("terminates a long-running child process automatically when --ttl expires", () => {
		const res = spawnSync(
			process.execPath,
			[
				resolve(ROOT, "scripts/run-server.mjs"),
				"exec",
				"--ttl",
				"1",
				"--",
				process.execPath,
				"-e",
				"setInterval(() => {}, 10_000)",
			],
			{ cwd: ROOT, encoding: "utf8", timeout: 10_000 },
		);
		assert.strictEqual(res.status, 0, res.stderr);
		assert.match(res.stderr, /TTL 1s reached/);
	});
});

describe("v2-hu EntityContainer PackOnTray", () => {
	function loadV2HuContainer() {
		const src = readFileSync(
			resolve(ROOT, "packages/demo-app/webapp/mockdata/v2-hu/EntityContainer.ts"),
			"utf8",
		);
		const { outputText } = ts.transpileModule(src, {
			compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
		});
		const mod = { exports: {} };
		new Function("module", "exports", outputText)(mod, mod.exports);
		return mod.exports;
	}

	it("rejects non-finite StartPositionX/Y with 400 without mutating BoxSet", async () => {
		const container = loadV2HuContainer();
		const box = {
			HandlingUnitUUID: "hu-1",
			EWMHghstLvlHandlingUnitUUID: "tray-0",
			StartPositionX: 1,
			StartPositionY: 2,
		};
		const ctx = {
			base: {
				getEntityInterface: async () => ({
					fetchEntries: async () => [box],
				}),
			},
			throwError(message, statusCode) {
				const err = new Error(message);
				err.statusCode = statusCode;
				throw err;
			},
		};

		for (const badQuery of [
			"/PackOnTray?HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&StartPositionX=abc&StartPositionY=1",
			"/PackOnTray?HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&StartPositionX=&StartPositionY=1",
			"/PackOnTray?HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&StartPositionX=1",
			"/PackOnTray?HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&StartPositionX=Infinity&StartPositionY=1",
			"/PackOnTray?HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&StartPositionX=1.5&StartPositionY=1",
			"/PackOnTray?HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&StartPositionX=40000&StartPositionY=1",
		]) {
			await assert.rejects(
				() =>
					container.executeAction.call(
						ctx,
						{ name: "PackOnTray" },
						{},
						{},
						{ url: badQuery },
					),
				(err) => err.statusCode === 400 && /Invalid pack position/.test(err.message),
			);
		}
		assert.strictEqual(
			box.StartPositionX,
			1,
			"BoxSet StartPositionX untouched on invalid inputs",
		);
		assert.strictEqual(
			box.StartPositionY,
			2,
			"BoxSet StartPositionY untouched on invalid inputs",
		);

		const updated = await container.executeAction.call(
			ctx,
			{ name: "PackOnTray" },
			{},
			{},
			{
				url: "/PackOnTray?HandlingUnitUUID='hu-1'&TrayUUID='tray-1'&StartPositionX=3&StartPositionY=4",
			},
		);
		assert.strictEqual(updated.StartPositionX, 3);
		assert.strictEqual(updated.StartPositionY, 4);
		assert.strictEqual(updated.EWMHghstLvlHandlingUnitUUID, "tray-1");
	});
});

describe("GitHub Actions workflow hygiene", () => {
	it("enforces SHA-pinned actions, safe expressions, and env-passed event data", () => {
		const files = globSync(".github/workflows/*.yml", { cwd: ROOT });
		assert.ok(files.length > 0, "expected at least one workflow file");

		for (const rel of files) {
			const content = readFileSync(resolve(ROOT, rel), "utf8");
			const lines = content.split(/\r?\n/);

			// 1. Guard against falsy-branch ternary traps (`cond && 0 || fallback`
			//    or `cond && false || fallback` or `cond && '' || fallback`).
			assert.doesNotMatch(
				content,
				/\$\{\{[^}]*&&\s*(?:0|false|''|"")\s*\|\|[^}]*\}\}/,
				`${rel}: falsy value in \`&& <falsy> ||\` GitHub Actions expression always falls through`,
			);

			// 2. Every remote `uses:` action must be pinned to a 40-char commit SHA.
			for (const [idx, line] of lines.entries()) {
				const usesMatch = line.match(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/);
				if (!usesMatch) continue;
				const ref = usesMatch[1];
				if (ref.startsWith("./")) continue;
				assert.match(
					ref,
					/@[0-9a-f]{40}$/,
					`${rel}:${idx + 1}: action "${ref}" must be pinned to a 40-char commit SHA`,
				);
			}

			// 3. Avoid interpolating `${{ github.event.* }}` directly in single-line `run:`.
			for (const [idx, line] of lines.entries()) {
				if (/^\s*run:\s/.test(line)) {
					assert.doesNotMatch(
						line,
						/\$\{\{\s*github\.event\./,
						`${rel}:${idx + 1}: pass github.event.* via env: instead of interpolating in run:`,
					);
				}
			}
		}
	});
});
