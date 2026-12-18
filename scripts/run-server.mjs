/**
 * Cross-platform dev/test server lifecycle wrapper.
 *
 * Launches `ui5 serve`, `vitepress preview`, or an arbitrary command directly
 * via Node (avoiding intermediate npm/cmd wrappers that leak grandchildren on
 * Windows), strips `ui5-middleware-livereload` via `js-yaml` in headless test
 * runs without duplicating `ui5*.yaml` files, attaches an IPC disconnect guard
 * to Node children, and tears down the full process tree on signals, parent
 * exit (`--watch-parent` / `--watch-pid`), or max lifetime (`--ttl`).
 */

import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	lstatSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { constants as osConstants, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

/** @import { ChildProcess } from "node:child_process" */
/** @import { ParseArgsOptionsConfig } from "node:util" */

const REPO_ROOT = resolve(import.meta.dirname, "..");
const PARENT_POLL_MS = 2000;
const GRACEFUL_SHUTDOWN_MS = 2500;
const MAX_TCP_PORT = 65_535;
const MAX_TTL_SECONDS = Math.floor(2_147_483_647 / 1000);
const STALE_TEMP_GRACE_MS = 60_000;
const STALE_TEMP_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const FRAMEWORK_CACHE = ".ui5/serveframework";
const LIVERELOAD_MIDDLEWARE = "ui5-middleware-livereload";
const IPC_GUARD_IMPORT =
	"data:text/javascript,process.channel?.unref();process.once('disconnect',()=>process.exit(0));";

// Matches temp configs written by `prepareUi5Launch`: `ui5-headless-<pid>-<12-hex>.yaml`.
const TEMP_CONFIG_PATTERN = /^ui5-headless-(\d+)-[0-9a-f]{12}\.yaml$/;
const POSITIVE_INT_PATTERN = /^\d+$/;

/**
 * @typedef {{name?: string, beforeMiddleware?: string, configuration?: Record<string,unknown>, afterMiddleware?: string}} Middleware
 * @typedef {{name:string, version:string, libraries:{name:string}[]}} Framework
 * @typedef {{kind?: string, framework?:Framework, server?: {customMiddleware?: Middleware[]}}} Ui5Config
 * @typedef {{
 *   DEFAULT_SCHEMA: unknown,
 *   loadAll(text: string, iterator: undefined, options: {schema: unknown}): (Ui5Config | null)[],
 *   dump(doc: Ui5Config, options: {lineWidth: number}): string
 * }} YamlApi
 */

/** @type {YamlApi | undefined} */
let cachedJsYaml;

function getJsYaml() {
	if (cachedJsYaml) {
		return cachedJsYaml;
	}
	const ui5CliPkgPath = resolvePackageJson("@ui5/cli", REPO_ROOT);
	/** @type {YamlApi} */
	const yaml = createRequire(ui5CliPkgPath)("js-yaml");
	cachedJsYaml = yaml;
	return yaml;
}

/**
 * Resolve `<pkgName>/package.json` from `cwd` or the repository root.
 *
 * @param {string} pkgName
 * @param {string} cwd
 * @returns {string}
 */
function resolvePackageJson(pkgName, cwd) {
	const searchBases = [resolve(cwd, "package.json"), resolve(REPO_ROOT, "package.json")];
	let lastErr = null;
	for (const base of searchBases) {
		try {
			return createRequire(base).resolve(`${pkgName}/package.json`);
		} catch (err) {
			lastErr = err;
		}
	}
	const detail =
		lastErr instanceof Error && "code" in lastErr && lastErr.code
			? ` (${lastErr.code}: ${lastErr.message})`
			: "";
	throw new Error(`Could not resolve "${pkgName}/package.json" from "${cwd}"${detail}.`);
}

/**
 * Resolve a package's CLI entrypoint from its `package.json` `bin` field
 * (works even when the package's `"exports"` map does not export `./bin/*`).
 *
 * @param {string} pkgName
 * @param {string} binName
 * @param {string} [cwd]
 * @returns {string}
 */
export function resolvePackageBin(pkgName, binName, cwd = REPO_ROOT) {
	const pkgJsonPath = resolvePackageJson(pkgName, cwd);
	const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
	const relBin = typeof pkg.bin === "string" ? pkg.bin : pkg.bin?.[binName];
	if (typeof relBin !== "string" || relBin.trim() === "") {
		throw new Error(`Package "${pkgName}" has no "${binName}" entry in package.json#bin.`);
	}
	return resolve(dirname(pkgJsonPath), relBin);
}

/**
 * @param {Middleware[]} middlewares
 */
function assertNoLivereloadDependents(middlewares) {
	for (const entry of middlewares) {
		if (
			entry?.afterMiddleware === LIVERELOAD_MIDDLEWARE ||
			entry?.beforeMiddleware === LIVERELOAD_MIDDLEWARE
		) {
			throw new Error(
				`Cannot strip ${LIVERELOAD_MIDDLEWARE}: middleware "${entry?.name ?? "unknown"}" depends on it.`,
			);
		}
	}
}

/**
 * @param {Ui5Config} doc
 */
function stripLivereloadFromDoc(doc) {
	const { server } = doc;
	if (!server) return false;
	const middlewares = server.customMiddleware;
	if (!Array.isArray(middlewares)) return false;

	assertNoLivereloadDependents(middlewares);
	const filtered = middlewares.filter((entry) => entry?.name !== LIVERELOAD_MIDDLEWARE);
	if (filtered.length === middlewares.length) return false;
	if (filtered.length === 0) {
		delete server.customMiddleware;
	} else {
		server.customMiddleware = filtered;
	}
	return true;
}

/**
 * serveframework 3.8.2 reads the catalog even with saveLibsLocal enabled.
 * Older OpenUI5 releases disappear from the CDN, so supply the declared
 * packages locally. Leave downloaded catalogs and SAPUI5 alone.
 * @param {string} cwd
 * @param {Framework | undefined} framework
 */
function ensureOpenUI5Catalog(cwd, framework) {
	if (framework?.name !== "OpenUI5" || !framework.libraries?.length) return;
	const { version, libraries } = framework;
	if (!/^\d+\.\d+\.\d+$/.test(version)) return;
	const dir = join(cwd, FRAMEWORK_CACHE, "openui5", version);
	const file = join(dir, "sap-ui-version.json");
	if (existsSync(file)) return;
	mkdirSync(dir, { recursive: true });
	writeFileSync(
		file,
		JSON.stringify({
			version,
			libraries: libraries.map(({ name }) => ({
				name,
				version,
				npmPackageName: `@openui5/${name}`,
			})),
		}),
		{ flag: "wx" },
	);
}

/** @param {Ui5Config} doc */
function addFrameworkPreloads(doc) {
	const middlewares = ((doc.server ??= {}).customMiddleware ??= []);
	const name = "ui5-middleware-serveframework";
	if (middlewares.some((entry) => entry.name === name)) return false;
	// Serve framework bundles before project transpilers and mock handlers.
	for (const entry of middlewares) {
		if (entry.afterMiddleware === "compression") entry.afterMiddleware = name;
	}
	middlewares.unshift({
		name,
		afterMiddleware: "compression",
		configuration: { saveLibsLocal: true, cachePath: FRAMEWORK_CACHE },
	});
	return true;
}

/**
 * Apply test-only middleware changes without rewriting the development config.
 * @param {string} yamlText
 * @param {{preloadFramework?:boolean, noLivereload?:boolean}} options
 * @param {string} [cwd] Workspace to initialize when launching a server.
 */
export function configureUi5Server(yamlText, { preloadFramework, noLivereload }, cwd) {
	const jsyaml = getJsYaml();
	const docs = jsyaml.loadAll(yamlText, undefined, { schema: jsyaml.DEFAULT_SCHEMA });
	let modified = false;
	for (const doc of docs) {
		if (!doc || (doc.kind ?? "project") !== "project") continue;
		if (noLivereload && stripLivereloadFromDoc(doc)) modified = true;
		if (preloadFramework && addFrameworkPreloads(doc)) {
			if (cwd) ensureOpenUI5Catalog(cwd, doc.framework);
			modified = true;
		}
	}
	if (!modified) {
		return yamlText;
	}
	return docs
		.filter((doc) => doc !== null && doc !== undefined)
		.map((doc) => jsyaml.dump(doc, { lineWidth: -1 }))
		.join("---\n");
}

/**
 * Probe whether a PID is currently alive.
 *
 * @param {number} pid
 * @returns {boolean}
 */
export function isProcessAlive(pid) {
	if (!Number.isInteger(pid) || pid <= 0) {
		return false;
	}
	try {
		process.kill(pid, 0);
		return true;
	} catch (err) {
		return err instanceof Error && "code" in err && err.code === "EPERM";
	}
}

/**
 * Collect descendant PIDs (bottom-up: leaves before parents) on POSIX using `ps`.
 *
 * @param {number} rootPid
 * @returns {number[]}
 */
function listPosixDescendants(rootPid) {
	const res = spawnSync("ps", ["-eo", "pid=,ppid="], { encoding: "utf8" });
	if (res.status !== 0 || !res.stdout) {
		return [];
	}
	const childrenByParent = new Map();
	for (const line of res.stdout.split(/\r?\n/)) {
		const parts = line.trim().split(/\s+/);
		if (parts.length < 2) continue;
		const pid = Number.parseInt(parts[0], 10);
		const ppid = Number.parseInt(parts[1], 10);
		if (!Number.isInteger(pid) || !Number.isInteger(ppid)) continue;
		const list = childrenByParent.get(ppid) ?? [];
		list.push(pid);
		childrenByParent.set(ppid, list);
	}
	const descendants = [];
	const stack = [...(childrenByParent.get(rootPid) ?? [])];
	while (stack.length > 0) {
		const current = stack.pop();
		descendants.push(current);
		const kids = childrenByParent.get(current);
		if (kids) stack.push(...kids);
	}
	return descendants.toReversed();
}

function resolveTaskkillPath() {
	const sysRoot = process.env.SystemRoot || "C:\\Windows";
	return join(sysRoot, "System32", "taskkill.exe");
}

/**
 * Terminate a process and its descendants across Windows and POSIX.
 *
 * @param {number | undefined} pid
 * @param {{ platform?: NodeJS.Platform; signal?: NodeJS.Signals }} [options]
 */
export function killProcessTree(pid, { platform = process.platform, signal = "SIGTERM" } = {}) {
	if (pid === undefined || !Number.isInteger(pid) || pid <= 0) {
		return;
	}
	if (platform === "win32") {
		const args = ["/PID", String(pid), "/T", "/F"];
		let res = spawnSync("taskkill", args, { stdio: "ignore", windowsHide: true });
		if (res.error) {
			res = spawnSync(resolveTaskkillPath(), args, { stdio: "ignore", windowsHide: true });
		}
		if (res.error || isProcessAlive(pid)) {
			try {
				process.kill(pid, "SIGKILL");
			} catch {
				// Process already exited.
			}
		}
		return;
	}
	const targets = [...listPosixDescendants(pid), pid];
	for (const targetPid of targets) {
		try {
			process.kill(targetPid, signal);
		} catch {
			// Process already exited.
		}
	}
}

/**
 * @param {string} raw
 * @param {string} flagName
 * @param {number} max
 */
function parseBoundedInt(raw, flagName, max) {
	if (typeof raw !== "string" || !POSITIVE_INT_PATTERN.test(raw)) {
		throw new Error(`${flagName} expects a positive integer (got "${raw ?? ""}").`);
	}
	const value = Number.parseInt(raw, 10);
	if (!Number.isSafeInteger(value) || value <= 0 || value > max) {
		throw new Error(`${flagName} must be an integer between 1 and ${max} (got "${raw}").`);
	}
	return value;
}

/**
 * @param {string} raw
 * @param {string} flagName
 */
function requireNonEmpty(raw, flagName) {
	if (typeof raw !== "string" || raw.trim() === "") {
		throw new Error(`${flagName} requires a non-empty value.`);
	}
	return raw;
}

/** @satisfies {ParseArgsOptionsConfig} */
const CLI_OPTIONS = {
	workspace: { type: "string" },
	config: { type: "string" },
	port: { type: "string", short: "p" },
	"preload-framework": { type: "boolean", default: false },
	"no-livereload": { type: "boolean", default: false },
	"watch-parent": { type: "boolean", default: false },
	"watch-pid": { type: "string" },
	ttl: { type: "string" },
};

/** @typedef {ReturnType<typeof parseServerOptions>["values"]} ServerOptions */

/** @param {string[]} args */
function parseServerOptions(args) {
	return parseArgs({ args, options: CLI_OPTIONS, allowPositionals: true, strict: true });
}

/**
 * @param {string} mode
 * @param {ServerOptions} values
 * @param {string[]} positionals
 * @param {string[]} extraArgs
 */
function validateParsedOptions(mode, values, positionals, extraArgs) {
	if (positionals.length > 0) {
		throw new Error(`Unexpected positional arguments before "--": ${positionals.join(" ")}`);
	}
	if (values["watch-parent"] && values["watch-pid"] !== undefined) {
		throw new Error("Specify either --watch-parent or --watch-pid, not both.");
	}
	if (
		mode !== "ui5" &&
		(values.config !== undefined || values["no-livereload"] || values["preload-framework"])
	) {
		throw new Error(
			'--config, --preload-framework and --no-livereload are only valid in "ui5" mode.',
		);
	}
	if (mode === "exec" && values.port !== undefined) {
		throw new Error('--port is not valid in "exec" mode.');
	}
	if (mode === "exec" && (extraArgs.length === 0 || extraArgs[0].trim() === "")) {
		throw new Error('Mode "exec" requires a non-empty command after "--".');
	}
}

/**
 * @param {ServerOptions} values
 */
function resolveWatchParent(values) {
	const watchParentFromPpid = Boolean(values["watch-parent"]);
	if (values["watch-pid"] !== undefined) {
		return {
			watchParentPid: parseBoundedInt(
				values["watch-pid"],
				"--watch-pid",
				Number.MAX_SAFE_INTEGER,
			),
			watchParentFromPpid: false,
		};
	}
	return {
		watchParentPid: watchParentFromPpid ? process.ppid : null,
		watchParentFromPpid,
	};
}

/**
 * Parse CLI arguments for `scripts/run-server.mjs` using Node's native `util.parseArgs`.
 *
 * @param {readonly string[]} argv
 * @returns {{
 *   mode: "ui5" | "vitepress" | "exec";
 *   cwd: string;
 *   config: string;
 *   port: number | null;
 *   preloadFramework: boolean;
 *   noLivereload: boolean;
 *   watchParentPid: number | null;
 *   watchParentFromPpid: boolean;
 *   ttlSeconds: number | null;
 *   extraArgs: string[];
 * }}
 */
export function parseServerArgs(argv) {
	const mode = argv[0];
	if (mode !== "ui5" && mode !== "vitepress" && mode !== "exec") {
		throw new Error(`Expected mode "ui5", "vitepress", or "exec" (got "${mode ?? ""}").`);
	}

	const separatorIndex = argv.indexOf("--", 1);
	const optionArgv = separatorIndex === -1 ? argv.slice(1) : argv.slice(1, separatorIndex);
	const extraArgs = separatorIndex === -1 ? [] : argv.slice(separatorIndex + 1);

	const { values, positionals } = parseServerOptions(optionArgv);

	validateParsedOptions(mode, values, positionals, extraArgs);
	const { watchParentPid, watchParentFromPpid } = resolveWatchParent(values);

	return {
		mode,
		cwd:
			values.workspace !== undefined ? requireNonEmpty(values.workspace, "--workspace") : ".",
		config:
			values.config !== undefined ? requireNonEmpty(values.config, "--config") : "ui5.yaml",
		port:
			values.port !== undefined ? parseBoundedInt(values.port, "--port", MAX_TCP_PORT) : null,
		preloadFramework: Boolean(values["preload-framework"]),
		noLivereload: Boolean(values["no-livereload"]),
		watchParentPid,
		watchParentFromPpid,
		ttlSeconds:
			values.ttl !== undefined ? parseBoundedInt(values.ttl, "--ttl", MAX_TTL_SECONDS) : null,
		extraArgs,
	};
}

/**
 * Remove stale `ui5-headless-<pid>-*.yaml` temp configs.
 *
 * Skips files newer than `graceMs` (prevents racing a concurrently starting
 * server across shared `/tmp` PID namespaces) and removes files either whose
 * owning PID has exited or that are older than `maxAgeMs` (guards against
 * permanent leaks when OS PIDs are recycled).
 *
 * @param {string} [dir]
 * @param {{ now?: number; graceMs?: number; maxAgeMs?: number }} [options]
 * @returns {number}
 */
export function pruneStaleTempConfigs(
	dir = tmpdir(),
	{ now = Date.now(), graceMs = STALE_TEMP_GRACE_MS, maxAgeMs = STALE_TEMP_MAX_AGE_MS } = {},
) {
	let removed = 0;
	let entries = [];
	try {
		entries = readdirSync(dir);
	} catch {
		return 0;
	}
	for (const name of entries) {
		const match = name.match(TEMP_CONFIG_PATTERN);
		if (!match) continue;
		const fullPath = join(dir, name);
		let stat;
		try {
			stat = lstatSync(fullPath);
		} catch {
			continue;
		}
		if (!stat.isFile()) continue;
		const ageMs = now - stat.mtimeMs;
		if (ageMs < graceMs) continue;
		const ownerPid = Number.parseInt(match[1], 10);
		if (ageMs > maxAgeMs || !isProcessAlive(ownerPid)) {
			try {
				rmSync(fullPath, { force: true });
				removed++;
			} catch {
				// Best-effort cleanup.
			}
		}
	}
	return removed;
}

/**
 * @param {ReturnType<typeof parseServerArgs>} parsed
 * @param {string} cwd
 */
function prepareUi5Launch(parsed, cwd) {
	const ui5Bin = resolvePackageBin("@ui5/cli", "ui5", cwd);
	const args = ["--import", IPC_GUARD_IMPORT, ui5Bin, "serve"];
	let tempConfigPath = null;

	const sourceConfigPath = resolve(cwd, parsed.config);
	if (parsed.noLivereload || parsed.preloadFramework) {
		pruneStaleTempConfigs();
		const rawYaml = readFileSync(sourceConfigPath, "utf8");
		const configured = configureUi5Server(rawYaml, parsed, cwd);
		if (configured !== rawYaml) {
			const suffix = randomBytes(6).toString("hex");
			tempConfigPath = join(tmpdir(), `ui5-headless-${process.pid}-${suffix}.yaml`);
			writeFileSync(tempConfigPath, configured, {
				encoding: "utf8",
				flag: "wx",
				mode: 0o600,
			});
			args.push("--config", tempConfigPath);
		} else if (parsed.config !== "ui5.yaml") {
			args.push("--config", sourceConfigPath);
		}
	} else if (parsed.config !== "ui5.yaml") {
		args.push("--config", sourceConfigPath);
	}

	if (parsed.port !== null) {
		args.push("--port", String(parsed.port));
	}
	args.push(...parsed.extraArgs);
	return { command: process.execPath, args, tempConfigPath, useIpc: true };
}

/**
 * Build the child process launch specification for a parsed CLI invocation.
 *
 * @param {ReturnType<typeof parseServerArgs>} parsed
 * @param {string} cwd
 */
export function prepareLaunch(parsed, cwd) {
	if (parsed.mode === "ui5") {
		return prepareUi5Launch(parsed, cwd);
	}
	if (parsed.mode === "vitepress") {
		const vpBin = resolvePackageBin("vitepress", "vitepress", cwd);
		const args = ["--import", IPC_GUARD_IMPORT, vpBin, "preview", "."];
		if (parsed.port !== null) {
			args.push("--port", String(parsed.port));
		}
		args.push(...parsed.extraArgs);
		return { command: process.execPath, args, tempConfigPath: null, useIpc: true };
	}
	const [command, ...args] = parsed.extraArgs;
	return { command, args, tempConfigPath: null, useIpc: false };
}

/**
 * @param {string | null} tempConfigPath
 */
function removeTempConfigSafe(tempConfigPath) {
	if (!tempConfigPath) return;
	try {
		rmSync(tempConfigPath, { force: true, maxRetries: 3 });
	} catch {
		// Stale files are reclaimed by `pruneStaleTempConfigs` on the next run.
	}
}

/**
 * @param {ChildProcess} child
 * @param {number} timeoutMs
 */
function waitForChildExit(child, timeoutMs) {
	if (child.exitCode !== null || child.signalCode !== null) {
		return Promise.resolve(true);
	}
	return new Promise((resolveExit) => {
		const timer = setTimeout(() => {
			child.off("exit", onExit);
			resolveExit(false);
		}, timeoutMs);
		timer.unref();
		function onExit() {
			clearTimeout(timer);
			resolveExit(true);
		}
		child.once("exit", onExit);
	});
}

function runMain() {
	const parsed = parseServerArgs(process.argv.slice(2));

	// Fail fast before writing temp files or booting a server if the watched parent already exited.
	if (parsed.watchParentFromPpid && process.platform !== "win32" && process.ppid <= 1) {
		process.exit(0);
	}
	if (parsed.watchParentPid !== null && !isProcessAlive(parsed.watchParentPid)) {
		process.exit(0);
	}

	const cwd = resolve(REPO_ROOT, parsed.cwd);
	const { command, args, tempConfigPath, useIpc } = prepareLaunch(parsed, cwd);

	// Keep `detached: false` so POSIX callers (Playwright, Ctrl-C, CI timeouts)
	// can signal the entire process group atomically without pipe deadlocks.
	const child = spawn(command, args, {
		cwd,
		stdio: useIpc ? ["inherit", "inherit", "inherit", "ipc"] : "inherit",
		windowsHide: true,
	});

	let shuttingDown = false;
	/** @type {NodeJS.Timeout | undefined} */
	let parentTimer;
	/** @type {NodeJS.Timeout | undefined} */
	let ttlTimer;

	function stopTimers() {
		if (parentTimer) clearInterval(parentTimer);
		if (ttlTimer) clearTimeout(ttlTimer);
	}

	/** @param {string} reason @param {number} exitCode */
	async function shutdown(reason, exitCode) {
		if (shuttingDown) {
			killProcessTree(child.pid, { signal: "SIGKILL" });
			removeTempConfigSafe(tempConfigPath);
			process.exit(exitCode);
		}
		shuttingDown = true;
		stopTimers();
		if (reason) {
			console.error(`[run-server] stopping child (${reason})`);
		}
		if (child.exitCode === null && child.signalCode === null) {
			killProcessTree(child.pid, { signal: "SIGTERM" });
			if (process.platform !== "win32") {
				const exited = await waitForChildExit(child, GRACEFUL_SHUTDOWN_MS);
				if (!exited) {
					killProcessTree(child.pid, { signal: "SIGKILL" });
					await waitForChildExit(child, 500);
				}
			}
		}
		removeTempConfigSafe(tempConfigPath);
		process.exit(exitCode);
	}

	const { watchParentPid } = parsed;
	if (watchParentPid !== null) {
		parentTimer = setInterval(() => {
			if (!isProcessAlive(watchParentPid)) {
				void shutdown(`parent PID ${watchParentPid} exited`, 0);
			}
		}, PARENT_POLL_MS);
		parentTimer.unref();
	}

	if (parsed.ttlSeconds !== null) {
		ttlTimer = setTimeout(() => {
			void shutdown(`TTL ${parsed.ttlSeconds}s reached`, 0);
		}, parsed.ttlSeconds * 1000);
		ttlTimer.unref();
	}

	for (const sig of /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"])) {
		const sigNum = osConstants.signals[sig] ?? 0;
		process.on(sig, () => {
			void shutdown(`received ${sig}`, 128 + sigNum);
		});
	}

	process.on("exit", () => {
		stopTimers();
		if (child.exitCode === null && child.signalCode === null) {
			killProcessTree(child.pid, { signal: "SIGKILL" });
		}
		removeTempConfigSafe(tempConfigPath);
	});

	child.on("error", (err) => {
		stopTimers();
		removeTempConfigSafe(tempConfigPath);
		console.error(`[run-server] spawn error: ${err.message}`);
		process.exit(1);
	});

	child.on("exit", (code, signal) => {
		if (shuttingDown) return;
		stopTimers();
		removeTempConfigSafe(tempConfigPath);
		if (signal) {
			const sigNum = osConstants.signals[signal] ?? 0;
			process.exit(128 + sigNum);
		}
		process.exit(code ?? 0);
	});
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	runMain();
}
