/**
 * Cross-platform dev/test server lifecycle wrapper.
 *
 * Launches `ui5 serve`, `vitepress preview`, or an arbitrary command directly
 * via Node (avoiding intermediate npm/cmd wrappers that leak grandchildren on
 * Windows), strips `ui5-middleware-livereload` in headless test runs without
 * duplicating `ui5*.yaml` files, and tears down the full process tree on
 * signals, parent exit (`--watch-parent`), or max lifetime (`--ttl`).
 */

import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const REPO_ROOT = resolve(import.meta.dirname, "..");
const PARENT_POLL_MS = 2000;

/**
 * Remove the `ui5-middleware-livereload` middleware block from a `ui5*.yaml`
 * document while preserving every other middleware and setting verbatim.
 *
 * Throws if another middleware declares `afterMiddleware: ui5-middleware-livereload`
 * so ordering assumptions fail loudly instead of silently breaking server startup.
 *
 * @param {string} yamlText
 * @returns {string}
 */
export function stripLivereloadMiddleware(yamlText) {
	if (/^\s*afterMiddleware:\s*["']?ui5-middleware-livereload["']?\s*(?:#.*)?$/m.test(yamlText)) {
		throw new Error(
			"Cannot strip ui5-middleware-livereload: another middleware depends on it via afterMiddleware.",
		);
	}

	const eol = yamlText.includes("\r\n") ? "\r\n" : "\n";
	const lines = yamlText.split(/\r?\n/);
	const out = [];
	let skippingIndent = -1;

	for (const line of lines) {
		if (skippingIndent >= 0) {
			if (line.trim() === "") {
				continue;
			}
			const indent = line.length - line.trimStart().length;
			if (indent > skippingIndent) {
				continue;
			}
			skippingIndent = -1;
		}

		const match = line.match(
			/^(\s*)-\s+name:\s*["']?ui5-middleware-livereload["']?\s*(?:#.*)?$/,
		);
		if (match) {
			skippingIndent = match[1].length;
			continue;
		}
		out.push(line);
	}

	return out.join(eol);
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
		return err?.code === "EPERM";
	}
}

/**
 * Terminate a process and its descendants across Windows and POSIX.
 *
 * @param {number | undefined} pid
 * @param {NodeJS.Platform} [platform]
 */
export function killProcessTree(pid, platform = process.platform) {
	if (!Number.isInteger(pid) || pid <= 0) {
		return;
	}
	if (platform === "win32") {
		spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
			stdio: "ignore",
			windowsHide: true,
		});
		return;
	}
	try {
		process.kill(-pid, "SIGTERM");
	} catch {
		try {
			process.kill(pid, "SIGTERM");
		} catch {
			// Process already exited.
		}
	}
}

function parsePositiveInt(raw, flagName) {
	if (raw === undefined || !/^\d+$/.test(raw)) {
		throw new Error(`${flagName} expects a positive integer (got "${raw ?? ""}").`);
	}
	const value = Number.parseInt(raw, 10);
	if (value <= 0) {
		throw new Error(`${flagName} expects a positive integer (got "${raw}").`);
	}
	return value;
}

function requireValue(args, idx, flagName) {
	const value = args[idx + 1];
	if (value === undefined || value === "--") {
		throw new Error(`${flagName} requires a value.`);
	}
	return value;
}

function consumeOption(args, idx, parsed) {
	const flag = args[idx];
	if (flag === "--workspace" || flag === "--cwd") {
		parsed.cwd = requireValue(args, idx, flag);
		return idx + 1;
	}
	if (flag === "--config") {
		parsed.config = requireValue(args, idx, flag);
		return idx + 1;
	}
	if (flag === "--port") {
		parsed.port = parsePositiveInt(args[idx + 1], "--port");
		return idx + 1;
	}
	if (flag === "--no-livereload") {
		parsed.noLivereload = true;
		return idx;
	}
	if (flag === "--ttl") {
		parsed.ttlSeconds = parsePositiveInt(args[idx + 1], "--ttl");
		return idx + 1;
	}
	if (flag === "--watch-parent") {
		const next = args[idx + 1];
		if (next && /^\d+$/.test(next)) {
			parsed.watchParentPid = parsePositiveInt(next, "--watch-parent");
			return idx + 1;
		}
		parsed.watchParentPid = process.ppid;
		return idx;
	}
	throw new Error(`Unknown option: ${flag}`);
}

/**
 * Parse CLI arguments for `scripts/run-server.mjs`.
 *
 * @param {readonly string[]} argv
 * @returns {{
 *   mode: "ui5" | "vitepress" | "exec";
 *   cwd: string;
 *   config: string;
 *   port: number | null;
 *   noLivereload: boolean;
 *   watchParentPid: number | null;
 *   ttlSeconds: number | null;
 *   extraArgs: string[];
 * }}
 */
export function parseServerArgs(argv) {
	const mode = argv[0];
	if (mode !== "ui5" && mode !== "vitepress" && mode !== "exec") {
		throw new Error(`Expected mode "ui5", "vitepress", or "exec" (got "${mode ?? ""}").`);
	}

	const parsed = {
		mode,
		cwd: ".",
		config: "ui5.yaml",
		port: null,
		noLivereload: false,
		watchParentPid: null,
		ttlSeconds: null,
		extraArgs: [],
	};

	for (let i = 1; i < argv.length; i++) {
		if (argv[i] === "--") {
			parsed.extraArgs = argv.slice(i + 1);
			break;
		}
		i = consumeOption(argv, i, parsed);
	}

	if (mode === "exec" && parsed.extraArgs.length === 0) {
		throw new Error('Mode "exec" requires a command after "--".');
	}
	return parsed;
}

function resolveBin(specifier, cwd) {
	const searchBases = [resolve(cwd, "package.json"), resolve(REPO_ROOT, "package.json")];
	for (const base of searchBases) {
		try {
			return createRequire(base).resolve(specifier);
		} catch {
			// Try next resolution root.
		}
	}
	throw new Error(`Could not resolve "${specifier}" from "${cwd}" or "${REPO_ROOT}".`);
}

/**
 * Remove stale `ui5-headless-<pid>-*.yaml` temp configs whose owning PID has
 * already exited (e.g. after a forced `taskkill /F` shutdown on Windows).
 *
 * @param {string} [dir]
 * @returns {number}
 */
export function pruneStaleTempConfigs(dir = tmpdir()) {
	let removed = 0;
	let entries = [];
	try {
		entries = readdirSync(dir);
	} catch {
		return 0;
	}
	for (const name of entries) {
		const match = name.match(/^ui5-headless-(\d+)-[0-9a-f]+\.yaml$/);
		if (!match) {
			continue;
		}
		const ownerPid = Number.parseInt(match[1], 10);
		if (!isProcessAlive(ownerPid)) {
			try {
				rmSync(join(dir, name), { force: true });
				removed++;
			} catch {
				// Best-effort cleanup.
			}
		}
	}
	return removed;
}

function prepareUi5Launch(parsed, cwd) {
	const ui5Bin = resolveBin("@ui5/cli/bin/ui5.cjs", cwd);
	const args = [ui5Bin, "serve"];
	let tempConfigPath = null;

	const sourceConfigPath = isAbsolute(parsed.config)
		? parsed.config
		: resolve(cwd, parsed.config);
	if (parsed.noLivereload) {
		pruneStaleTempConfigs();
		const rawYaml = readFileSync(sourceConfigPath, "utf8");
		const stripped = stripLivereloadMiddleware(rawYaml);
		if (stripped !== rawYaml) {
			const suffix = randomBytes(6).toString("hex");
			tempConfigPath = join(tmpdir(), `ui5-headless-${process.pid}-${suffix}.yaml`);
			writeFileSync(tempConfigPath, stripped, "utf8");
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
	return { command: process.execPath, args, tempConfigPath };
}

function prepareLaunch(parsed, cwd) {
	if (parsed.mode === "ui5") {
		return prepareUi5Launch(parsed, cwd);
	}
	if (parsed.mode === "vitepress") {
		const vpBin = resolveBin("vitepress/bin/vitepress.js", cwd);
		const args = [vpBin, "preview", "."];
		if (parsed.port !== null) {
			args.push("--port", String(parsed.port));
		}
		args.push(...parsed.extraArgs);
		return { command: process.execPath, args, tempConfigPath: null };
	}
	const [command, ...args] = parsed.extraArgs;
	return { command, args, tempConfigPath: null };
}

function runMain() {
	const parsed = parseServerArgs(process.argv.slice(2));
	const cwd = resolve(REPO_ROOT, parsed.cwd);
	const { command, args, tempConfigPath } = prepareLaunch(parsed, cwd);

	const child = spawn(command, args, {
		cwd,
		stdio: "inherit",
		detached: process.platform !== "win32",
		windowsHide: true,
	});

	let cleaned = false;
	let parentTimer = null;
	let ttlTimer = null;

	function cleanup(reason) {
		if (cleaned) {
			return;
		}
		cleaned = true;
		if (parentTimer) clearInterval(parentTimer);
		if (ttlTimer) clearTimeout(ttlTimer);
		if (reason) {
			console.error(`[run-server] stopping child (${reason})`);
		}
		if (child.exitCode === null && child.signalCode === null) {
			killProcessTree(child.pid);
		}
		if (tempConfigPath) {
			rmSync(tempConfigPath, { force: true });
		}
	}

	if (parsed.watchParentPid !== null) {
		parentTimer = setInterval(() => {
			if (!isProcessAlive(parsed.watchParentPid)) {
				cleanup(`parent PID ${parsed.watchParentPid} exited`);
				process.exit(0);
			}
		}, PARENT_POLL_MS);
		parentTimer.unref();
	}

	if (parsed.ttlSeconds !== null) {
		ttlTimer = setTimeout(() => {
			cleanup(`TTL ${parsed.ttlSeconds}s reached`);
			process.exit(0);
		}, parsed.ttlSeconds * 1000);
		ttlTimer.unref();
	}

	for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) {
		process.on(sig, () => {
			cleanup(`received ${sig}`);
			process.exit(0);
		});
	}
	process.on("exit", () => cleanup());

	child.on("error", (err) => {
		cleanup(`spawn error: ${err.message}`);
		process.exit(1);
	});
	child.on("exit", (code, signal) => {
		cleanup();
		process.exit(code ?? (signal ? 1 : 0));
	});
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	runMain();
}
