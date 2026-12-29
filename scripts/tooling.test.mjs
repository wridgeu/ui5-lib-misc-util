import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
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
import { load } from "js-yaml";
import { require as requireTs } from "tsx/cjs/api";
import { discoverDefaultExports, discoverInternalSrcPaths } from "./internal-modules.mjs";
import { resolvePackageBin } from "./npm-workspace-env.mjs";
import {
	computeWorktreePortBase,
	filterQUnitTests,
	formatQUnitFailure,
	isLinkedWorktree,
	quoteShellArg,
	resolveSelectedProjects,
	resolveSuiteServerConfig,
} from "./playwright/qunit-shared.mjs";
import {
	isProcessAlive,
	killProcessTree,
	parseServerArgs,
	prepareLaunch,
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

it("documents the type lists used for strict npm consumers", () => {
	const { compilerOptions } = JSON.parse(
		readFileSync(join(ROOT, "packages/lib/test/consumer/consumer.json"), "utf8"),
	);
	assert.equal(compilerOptions.skipLibCheck, false);
	const { name } = JSON.parse(readFileSync(join(ROOT, "packages/lib/package.json"), "utf8"));
	for (const file of ["docs/getting-started/installation.md", "packages/lib/README.md"]) {
		const markdown = readFileSync(join(ROOT, file), "utf8");
		const lists = [...markdown.matchAll(/```json\s+([\s\S]*?)```/g)]
			.map(([, json]) => JSON.parse(json).compilerOptions?.types)
			.filter(Boolean);
		assert.deepEqual(
			lists,
			[
				[...compilerOptions.types, name],
				["@sapui5/types", "jquery", "qunit", "three", name],
			],
			file,
		);
	}
});

it("detects default exports by their public name in declarations", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "declaration-exports-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const files = [
		"export default class Foo {}",
		"declare class Foo {}\nexport { Foo as default };",
		'export { default } from "./0";',
		'export { default as Foo } from "./0";',
		'export * from "./0";',
		"/*\nexport default class Foo {}\n*/\nexport interface Bar {}",
	].map((source, i) => {
		const file = join(dir, i + ".d.ts");
		writeFileSync(file, source);
		return file;
	});
	assert.deepEqual(discoverDefaultExports(files), new Set(files.slice(0, 3)));
});

describe("internal modules", () => {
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
				join(tmp, "WithDocumentedExport.ts"),
				"/** @file Navigation. @internal */\n\n/** Direction. @internal */\nexport type Direction = 'up' | 'down';\n",
			);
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
			assert.deepEqual([...found], ["WithDocumentedExport.ts", "sub/InternalHelper.ts"]);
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
					"type Binding = `{${string}}`;",
					"/** Color #000000 /** nested */",
				].join("\n"),
			);
			const errs = checkGenInterfaceIntegrity(["Broken.gen.d.ts"], tmp);
			assert.equal(errs.length, 3);
			assert.match(errs[2], /Broken\.gen\.d\.ts:8: nested/);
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
					"~~~md",
					"![broken in tilde fence](./absent.png)",
					"~~~",
					"`[broken example](./absent.md)`",
					"",
					'<a id="manual"></a>',
					"",
					"[self](#manual)",
					"[encoded fragment](#%6Danual)",
					"[encoded heading](./target.md#%73ub-section)",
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
				[
					"[missing](./nope.md)",
					"[bad anchor](./target.md#missing-anchor)",
					"![missing image](./missing.png)",
					"[broken reference][ref]",
					"",
					"[ref]: ./missing-reference.md",
				].join("\n"),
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
			assert.match(badRes.stderr, /missing\.png/);
			assert.match(badRes.stderr, /missing-reference\.md/);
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
		assert.deepEqual(resolveSelectedProjects(["--project", "lib", "demo", "--workers", "2"]), [
			"lib",
			"demo",
		]);
		assert.deepEqual(resolveSelectedProjects(["--project=demo", "lib"]), ["demo"]);
		assert.deepEqual(resolveSelectedProjects(["--project=E2E*"]), ["e2e", "e2e-flp"]);
		assert.deepEqual(
			resolveSelectedProjects(["node", "playwright", "test", "--project=unknown"]),
			[],
		);
	});

	it("fails on uncaught browser errors even when every assertion passes", () => {
		const summary = { total: 1, passed: 1, failed: 0, runtime: 10, failures: [] };
		assert.equal(formatQUnitFailure("clean", summary), "");
		const message = formatQUnitFailure("uncaught", summary, ["outside QUnit"]);
		assert.match(message, /uncaught browser error/);
		assert.match(message, /outside QUnit/);
	});

	it("formats QUnit failures with module, assertion diff, and page errors", () => {
		const msg = formatQUnitFailure(
			"scanner/ScannerInput",
			{
				total: 5,
				passed: 4,
				runtime: 10,
				failed: 1,
				failures: [
					{
						module: "ScannerInput",
						name: "parses code",
						failed: 1,
						total: 5,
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

	it("detects linked git worktrees (excluding submodules) and derives isolated ports", () => {
		const tmp = mkdtempSync(join(tmpdir(), "wt-detect-"));
		try {
			const mainDir = join(tmp, "main-checkout");
			const linkedDir = join(tmp, "linked-worktree");
			const submoduleDir = join(tmp, "submod");
			const separateDir = join(tmp, "separate-git");

			mkdirSync(join(mainDir, ".git", "worktrees", "wt1"), { recursive: true });
			writeFileSync(join(mainDir, ".git", "worktrees", "wt1", "commondir"), "../..\n");
			mkdirSync(join(mainDir, ".git", "modules", "submod"), { recursive: true });
			mkdirSync(join(tmp, "ext-gitdir"), { recursive: true });

			mkdirSync(linkedDir, { recursive: true });
			writeFileSync(join(linkedDir, ".git"), "gitdir: ../main-checkout/.git/worktrees/wt1\n");
			mkdirSync(submoduleDir, { recursive: true });
			writeFileSync(
				join(submoduleDir, ".git"),
				"gitdir: ../main-checkout/.git/modules/submod\n",
			);
			mkdirSync(separateDir, { recursive: true });
			writeFileSync(join(separateDir, ".git"), "gitdir: ../ext-gitdir\n");

			assert.strictEqual(isLinkedWorktree(mainDir), false);
			assert.strictEqual(isLinkedWorktree(linkedDir), true);
			assert.strictEqual(isLinkedWorktree(submoduleDir), false);
			assert.strictEqual(isLinkedWorktree(separateDir), false);
			assert.strictEqual(isLinkedWorktree(join(tmp, "missing")), false);

			// Fixed deterministic paths (no random mkdtempSync birthday-collision flake).
			const winBase = computeWorktreePortBase("C:/worktrees/alpha", "win32");
			assert.strictEqual(winBase, computeWorktreePortBase("c:\\WORKTREES\\ALPHA", "win32"));
			assert.ok(winBase >= 10_000 && winBase < 32_000 && winBase % 5 === 0);
			assert.notStrictEqual(winBase, computeWorktreePortBase("C:/worktrees/beta", "win32"));
			assert.notStrictEqual(
				computeWorktreePortBase("/worktrees/PR-1", "linux"),
				computeWorktreePortBase("/worktrees/pr-1", "linux"),
			);

			const mainCfg = resolveSuiteServerConfig("demo", {
				repoRoot: mainDir,
				env: {},
				watchParentPid: 4242,
				nodeExecPath: "C:\\Program Files\\nodejs\\node.exe",
				platform: "win32",
			});
			assert.strictEqual(mainCfg.baseUrl, "http://localhost:8082");
			assert.strictEqual(mainCfg.reuseExistingServer, true);
			assert.match(mainCfg.command ?? "", /^"C:\\Program Files\\nodejs\\node\.exe" /);
			assert.match(mainCfg.command ?? "", /--no-livereload --watch-pid 4242$/);

			const libCfg = resolveSuiteServerConfig("lib", {
				repoRoot: mainDir,
				env: { PLAYWRIGHT_ISOLATED: "1" },
				watchParentPid: 4242,
				nodeExecPath: "/usr/bin/node",
				platform: "linux",
			});
			assert.strictEqual(libCfg.reuseExistingServer, false);
			assert.ok(!(libCfg.command ?? "").includes("--no-livereload"));

			const mainFlp = resolveSuiteServerConfig("e2e-flp", { repoRoot: mainDir, env: {} });
			assert.strictEqual(mainFlp.port, computeWorktreePortBase(mainDir) + 2);
			assert.strictEqual(mainFlp.reuseExistingServer, false);
			const ciCfg = resolveSuiteServerConfig("e2e-flp", {
				repoRoot: mainDir,
				env: { CI: "true", PLAYWRIGHT_ISOLATED: "0" },
				watchParentPid: 4242,
				nodeExecPath: "/usr/bin/node",
				platform: "linux",
			});
			assert.strictEqual(ciCfg.baseUrl, "http://localhost:8084");
			assert.strictEqual(ciCfg.reuseExistingServer, false);
			assert.match(ciCfg.command ?? "", /--config ui5-flp\.yaml --port 8084 --no-livereload/);

			const wtBase = computeWorktreePortBase(linkedDir);
			const wtDemo = resolveSuiteServerConfig("demo", { repoRoot: linkedDir, env: {} });
			const wtLib = resolveSuiteServerConfig("lib", { repoRoot: linkedDir, env: {} });
			const wtFlp = resolveSuiteServerConfig("e2e-flp", { repoRoot: linkedDir, env: {} });
			const wtE2e = resolveSuiteServerConfig("e2e", { repoRoot: linkedDir, env: {} });
			assert.deepEqual(
				[wtDemo.port, wtLib.port, wtFlp.port, wtE2e.port],
				[wtBase, wtBase + 1, wtBase + 2, wtBase + 3],
			);
			assert.strictEqual(wtDemo.reuseExistingServer, false);

			const optOutCfg = resolveSuiteServerConfig("demo", {
				repoRoot: linkedDir,
				env: { PLAYWRIGHT_ISOLATED: "0" },
			});
			assert.strictEqual(optOutCfg.port, 8082);
			assert.strictEqual(optOutCfg.reuseExistingServer, true);

			const portBaseCfg = resolveSuiteServerConfig("e2e", {
				repoRoot: mainDir,
				env: { PLAYWRIGHT_PORT_BASE: "22000" },
			});
			assert.strictEqual(portBaseCfg.port, 22003);
			assert.strictEqual(portBaseCfg.reuseExistingServer, false);
			assert.throws(
				() =>
					resolveSuiteServerConfig("demo", {
						repoRoot: mainDir,
						env: { PLAYWRIGHT_PORT_BASE: "80" },
					}),
				/PLAYWRIGHT_PORT_BASE must be between/,
			);

			const overrideCfg = resolveSuiteServerConfig("demo", {
				repoRoot: linkedDir,
				env: { DEMO_TEST_BASE_URL: "http://localhost:9999" },
			});
			assert.strictEqual(overrideCfg.baseUrl, "http://localhost:9999");
			assert.strictEqual(overrideCfg.command, null);

			assert.strictEqual(quoteShellArg("plain-arg", "linux"), "plain-arg");
			assert.strictEqual(quoteShellArg("a 'b' c", "linux"), "'a '\\''b'\\'' c'");
			assert.strictEqual(
				quoteShellArg("C:\\Program Files\\nodejs\\node.exe", "win32"),
				'"C:\\Program Files\\nodejs\\node.exe"',
			);
			assert.throws(
				() => quoteShellArg("bad%PATH%", "win32"),
				/Unsafe Windows shell argument/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("run-server lifecycle wrapper", () => {
	it("strips ui5-middleware-livereload via js-yaml across edge cases and protects dependents", () => {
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

		// Sole middleware: must remove `customMiddleware` cleanly (no `null` value).
		const soleMiddlewareYaml = [
			'specVersion: "4.0"',
			"metadata:",
			"  name: minimal",
			"type: application",
			"server:",
			"  customMiddleware:",
			"    - name: ui5-middleware-livereload",
			"      afterMiddleware: compression",
		].join("\n");
		const soleStripped = stripLivereloadMiddleware(soleMiddlewareYaml);
		assert.ok(!soleStripped.includes("customMiddleware"));
		assert.ok(!soleStripped.includes("ui5-middleware-livereload"));

		// Column-0 comment + alternate key order + nested configuration.
		const trickyYaml = [
			"server:",
			"  customMiddleware:",
			"    - name: keep-first",
			"      afterMiddleware: compression",
			"    - afterMiddleware: keep-first",
			"# column-0 comment inside block",
			"      name: ui5-middleware-livereload",
			"      configuration:",
			"        port: 35729",
			"    - { name: keep-last, afterMiddleware: keep-first }",
		].join("\n");
		const cleaned = stripLivereloadMiddleware(trickyYaml);
		assert.ok(!cleaned.includes("ui5-middleware-livereload"));
		assert.ok(!cleaned.includes("35729"));
		assert.ok(cleaned.includes("keep-first"));
		assert.ok(cleaned.includes("keep-last"));

		assert.throws(
			() =>
				stripLivereloadMiddleware(
					"server:\n  customMiddleware:\n    - name: other\n      afterMiddleware: ui5-middleware-livereload\n",
				),
			/depends on it/,
		);
		assert.throws(
			() =>
				stripLivereloadMiddleware(
					"server:\n  customMiddleware:\n    - name: other\n      beforeMiddleware: ui5-middleware-livereload\n",
				),
			/depends on it/,
		);
	});

	it("resolves package binaries via package.json#bin for both @ui5/cli and vitepress", () => {
		const ui5Bin = resolvePackageBin("@ui5/cli", "ui5", resolve(ROOT, "packages/demo-app"));
		const vpBin = resolvePackageBin("vitepress", "vitepress", resolve(ROOT, "site"));
		assert.strictEqual(existsSync(ui5Bin), true, `missing ${ui5Bin}`);
		assert.strictEqual(existsSync(vpBin), true, `missing ${vpBin}`);

		const vpLaunch = prepareLaunch(
			parseServerArgs(["vitepress", "--workspace=site", "--port=4173"]),
			resolve(ROOT, "site"),
		);
		assert.strictEqual(vpLaunch.command, process.execPath);
		assert.strictEqual(vpLaunch.useIpc, true);
		assert.ok(vpLaunch.args.includes(vpBin));
		assert.ok(vpLaunch.args.includes("4173"));

		assert.throws(() => resolvePackageBin("@nonexistent-scope/missing-pkg-xyz", "bin", ROOT), {
			code: "MODULE_NOT_FOUND",
		});
	});

	it("parses CLI arguments via native util.parseArgs and validates bounds and modes", () => {
		assert.deepEqual(
			parseServerArgs([
				"ui5",
				"--workspace=packages/demo-app",
				"--config=ui5-flp.yaml",
				"-p",
				"8084",
				"--no-livereload",
				"--watch-pid",
				"1234",
				"--ttl=900",
			]),
			{
				mode: "ui5",
				cwd: "packages/demo-app",
				config: "ui5-flp.yaml",
				port: 8084,
				noLivereload: true,
				watchParentPid: 1234,
				watchParentFromPpid: false,
				ttlSeconds: 900,
				extraArgs: [],
			},
		);

		const bareWatch = parseServerArgs([
			"vitepress",
			"--workspace",
			"site",
			"--watch-parent",
			"--ttl",
			"60",
		]);
		assert.strictEqual(bareWatch.watchParentFromPpid, true);
		assert.strictEqual(bareWatch.watchParentPid, process.ppid);
		assert.strictEqual(bareWatch.ttlSeconds, 60);

		const execParsed = parseServerArgs(["exec", "--ttl", "5", "--", "node", "-v"]);
		assert.deepEqual(execParsed.extraArgs, ["node", "-v"]);

		assert.throws(() => parseServerArgs(["badmode"]), /Expected mode/);
		assert.throws(() => parseServerArgs(["ui5", "--port", "abc"]), /--port expects/);
		assert.throws(() => parseServerArgs(["ui5", "--port", "70000"]), /between 1 and 65535/);
		assert.throws(() => parseServerArgs(["ui5", "--ttl", "99999999"]), /between 1 and 2147483/);
		assert.throws(() => parseServerArgs(["ui5", "--workspace", ""]), /non-empty value/);
		assert.throws(() => parseServerArgs(["ui5", "--config", ""]), /non-empty value/);
		assert.throws(
			() => parseServerArgs(["ui5", "--watch-parent", "--watch-pid", "123"]),
			/not both/,
		);
		assert.throws(
			() => parseServerArgs(["vitepress", "--no-livereload"]),
			/only valid in "ui5" mode/,
		);
		assert.throws(() => parseServerArgs(["exec", "--port", "8080", "--", "node"]), /not valid/);
		assert.throws(() => parseServerArgs(["exec"]), /requires a non-empty command/);
		assert.throws(() => parseServerArgs(["exec", "--", ""]), /requires a non-empty command/);
		assert.strictEqual(isProcessAlive(process.pid), true);
		assert.strictEqual(isProcessAlive(-1), false);
	});

	it("prunes stale ui5-headless temp configs with startup grace window and max-age cap", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-ui5-tmp-"));
		try {
			const liveFile = join(tmp, `ui5-headless-${process.pid}-aabbccddeeff.yaml`);
			const deadFile = join(tmp, "ui5-headless-99999999-112233445566.yaml");
			const otherFile = join(tmp, "unrelated.yaml");
			writeFileSync(liveFile, "live\n");
			writeFileSync(deadFile, "dead\n");
			writeFileSync(otherFile, "other\n");

			// Within 60s grace window: nothing deleted (prevents cross-namespace startup race).
			assert.strictEqual(pruneStaleTempConfigs(tmp, { now: Date.now() + 5_000 }), 0);
			assert.strictEqual(existsSync(deadFile), true);

			// Past grace window: dead PID removed, live PID kept, unrelated kept.
			assert.strictEqual(pruneStaleTempConfigs(tmp, { now: Date.now() + 120_000 }), 1);
			assert.strictEqual(existsSync(liveFile), true);
			assert.strictEqual(existsSync(deadFile), false);
			assert.strictEqual(existsSync(otherFile), true);

			// Past 24h max-age cap: even a live (possibly recycled) PID temp config is pruned.
			assert.strictEqual(
				pruneStaleTempConfigs(tmp, { now: Date.now() + 25 * 60 * 60 * 1000 }),
				1,
			);
			assert.strictEqual(existsSync(liveFile), false);
			assert.strictEqual(existsSync(otherFile), true);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("terminates both child and grandchild processes when --ttl expires", () => {
		const tmp = mkdtempSync(join(tmpdir(), "ttl-tree-"));
		const pidFile = join(tmp, "pids.json");
		const pidsToReap = [];
		try {
			const childScript = [
				'const { spawn } = require("node:child_process");',
				'const { writeFileSync } = require("node:fs");',
				'const gc = spawn(process.execPath, ["-e", "setInterval(() => {}, 10_000)"], { stdio: "ignore" });',
				`writeFileSync(${JSON.stringify(pidFile)}, JSON.stringify({ child: process.pid, grandchild: gc.pid }));`,
				"setInterval(() => {}, 10_000);",
			].join(" ");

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
					childScript,
				],
				{ cwd: ROOT, encoding: "utf8", timeout: 15_000 },
			);
			assert.strictEqual(res.status, 0, res.stderr);
			assert.match(res.stderr, /TTL 1s reached/);

			const recorded = JSON.parse(readFileSync(pidFile, "utf8"));
			pidsToReap.push(recorded.child, recorded.grandchild);
			assert.strictEqual(isProcessAlive(recorded.child), false, "child still alive");
			assert.strictEqual(
				isProcessAlive(recorded.grandchild),
				false,
				"grandchild still alive",
			);
		} finally {
			for (const pid of pidsToReap) {
				killProcessTree(pid, { signal: "SIGKILL" });
			}
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("terminates child automatically when --watch-pid target exits", async () => {
		const tmp = mkdtempSync(join(tmpdir(), "watch-pid-"));
		const childPidFile = join(tmp, "child.pid");
		const dummyParent = spawn(process.execPath, ["-e", "setInterval(() => {}, 10_000)"], {
			stdio: "ignore",
		});
		/** @type {ReturnType<typeof spawn> | null} */
		let runner = null;
		let recordedChildPid = null;
		try {
			const childScript = [
				`require("node:fs").writeFileSync(${JSON.stringify(childPidFile)}, String(process.pid));`,
				"setInterval(() => {}, 10_000);",
			].join(" ");
			runner = spawn(
				process.execPath,
				[
					resolve(ROOT, "scripts/run-server.mjs"),
					"exec",
					"--watch-pid",
					String(dummyParent.pid),
					"--",
					process.execPath,
					"-e",
					childScript,
				],
				{ cwd: ROOT, stdio: ["ignore", "ignore", "pipe"] },
			);

			// Wait until child has started and written its PID.
			const deadline = Date.now() + 8_000;
			while (!existsSync(childPidFile) && Date.now() < deadline) {
				await new Promise((r) => setTimeout(r, 50));
			}
			assert.strictEqual(existsSync(childPidFile), true, "child never started");
			recordedChildPid = Number.parseInt(readFileSync(childPidFile, "utf8"), 10);

			// Kill the watched parent and wait for run-server to self-terminate.
			killProcessTree(dummyParent.pid, { signal: "SIGKILL" });
			const watchedRunner = runner;
			const exitCode = await new Promise((resolveCode, reject) => {
				const timer = setTimeout(
					() => reject(new Error("run-server did not exit")),
					10_000,
				);
				watchedRunner.once("exit", (code) => {
					clearTimeout(timer);
					resolveCode(code);
				});
			});
			assert.strictEqual(exitCode, 0);
			assert.strictEqual(
				isProcessAlive(recordedChildPid),
				false,
				"watched child still alive",
			);
		} finally {
			killProcessTree(dummyParent.pid, { signal: "SIGKILL" });
			if (runner?.pid) killProcessTree(runner.pid, { signal: "SIGKILL" });
			if (recordedChildPid) killProcessTree(recordedChildPid, { signal: "SIGKILL" });
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("v2-hu EntityContainer PackOnTray", () => {
	it("rejects non-finite StartPositionX/Y with 400 without mutating BoxSet", async () => {
		/** @type {typeof import("../packages/demo-app/webapp/mockdata/v2-hu/EntityContainer.ts")} */
		const container = requireTs(
			"../packages/demo-app/webapp/mockdata/v2-hu/EntityContainer.ts",
			import.meta.url,
		);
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
			/** @param {string} message @param {number} statusCode */
			throwError(message, statusCode) {
				throw Object.assign(new Error(message), { statusCode });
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
				(err) =>
					err instanceof Error &&
					"statusCode" in err &&
					err.statusCode === 400 &&
					/Invalid pack position/.test(err.message),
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
		assert.ok(updated);
		assert.strictEqual(updated.StartPositionX, 3);
		assert.strictEqual(updated.StartPositionY, 4);
		assert.strictEqual(updated.EWMHghstLvlHandlingUnitUUID, "tray-1");
	});
});

describe("GitHub Actions workflow hygiene", () => {
	it("keeps the Pages publisher on the workflow revision when building an older tag", () => {
		const source = readFileSync(join(ROOT, ".github/workflows/docs.yml"), "utf8");
		/** @typedef {{run?: string, uses?: string, with?: {ref?: string, path?: string}, "working-directory"?: string}} Step */
		const workflow = /** @type {{jobs: Record<string, {steps: Step[]}>}} */ (load(source));
		const { steps } = workflow.jobs["deploy-docs"];
		const tag = steps.find(
			(step) =>
				step.uses?.startsWith("actions/checkout@") &&
				step.with?.ref?.includes("inputs.tag"),
		);
		const path = tag?.with?.path;
		assert.ok(path && path !== ".", "release sources must have their own directory");
		const build = steps.findIndex(
			(step) =>
				step["working-directory"] === path && step.run?.includes("npm run build:docs"),
		);
		assert.ok(build > steps.indexOf(tag), "build the checked-out release");
		const stage = steps
			.slice(build + 1)
			.find((step) => step.run?.includes("scripts/docs/publish-pages.mjs"));
		assert.ok(stage?.run?.includes(`--dist-dir ${path}/site/.vitepress/dist`));
		assert.equal(stage?.["working-directory"] ?? ".", ".");
	});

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
