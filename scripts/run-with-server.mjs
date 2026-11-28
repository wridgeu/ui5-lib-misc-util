/**
 * Server lifecycle manager for test runners.
 *
 * Starts a dev server, waits for it to become ready, spawns a test
 * runner, then cleans up the server process tree on exit.
 *
 * Cross-platform: process tree cleanup uses platform-appropriate methods
 * (POSIX process groups on Unix/macOS, taskkill on Windows).
 *
 * @see {@link ../packages/lib/test/wdio-qunit.conf.ts} QUnit config
 */
import { spawn, execFileSync } from "node:child_process";
import { constants, platform } from "node:os";

const args = process.argv.slice(2);
const SAFE_SCRIPT_NAME_RE = /^[A-Za-z0-9:_-]+$/;

/**
 * Extract a named CLI argument value from process.argv.
 *
 * @param {string} name Flag name to look up (e.g. "--ready-url")
 * @returns {string | undefined} The value following the flag, or undefined if not present
 */
function getArg(name) {
	const idx = args.indexOf(name);
	return idx !== -1 ? args[idx + 1] : undefined;
}

/** @param {string} flag @param {string} value */
function assertSafeScriptName(flag, value) {
	if (!SAFE_SCRIPT_NAME_RE.test(value)) {
		console.error(`run-with-server: invalid ${flag} "${value}" (expected [A-Za-z0-9:_-]+)`);
		process.exit(1);
	}
	return value;
}

const readyUrl = getArg("--ready-url") || "http://localhost:8083";
const serverScript = assertSafeScriptName(
	"--server-script",
	getArg("--server-script") || "start:lib-test",
);
const testScript = assertSafeScriptName("--test-script", getArg("--test-script") || "wdio:qunit");

let serverExit;

async function waitForServer(url, maxAttempts = 60) {
	for (let i = 0; i < maxAttempts; i++) {
		if (serverExit !== undefined) throw new Error(`server exited with ${serverExit}`);
		try {
			const res = await fetch(url);
			if (res.ok) return;
		} catch {}
		await new Promise((r) => setTimeout(r, 1000));
	}
	throw new Error(`Server not ready at ${url} after ${maxAttempts}s`);
}

/**
 * Kill a process and its entire child tree.
 *
 * Node's ChildProcess.kill() only kills the direct process, not its
 * children. When `npm run start:lib` spawns `ui5 serve`, killing npm
 * leaves ui5 running as an orphan (blocking the port on next run).
 *
 * This function handles tree killing on all platforms:
 * - **Windows**: `taskkill /T /F` kills the entire process tree.
 *   Process groups (detached) are not used because Windows does not
 *   propagate signals to child processes via groups.
 * - **Unix/macOS**: The process is started with `detached: true` to
 *   create a process group. `process.kill(-pid)` sends SIGTERM to
 *   the entire group (npm + ui5 serve + any children).
 *
 * @param {import("node:child_process").ChildProcess} proc Process to kill
 * @param {NodeJS.Signals} [signal="SIGTERM"] Signal sent to the Unix process group
 */
function killProcessTree(proc, signal = "SIGTERM") {
	if (!proc?.pid) return;
	if (platform() === "win32") {
		try {
			execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
		} catch {
			// Process may have already exited
		}
	} else {
		try {
			process.kill(-proc.pid, signal);
		} catch {
			// Fallback: kill the direct process if group kill fails
			// (e.g., process already exited or not a group leader)
			try {
				proc.kill();
			} catch {
				// Already dead, nothing to do
			}
		}
	}
}

// ui5 serve moves to the next free port when its default port is taken, so
// waitForServer would pass against whatever already answers at readyUrl.
try {
	await fetch(readyUrl);
	console.error(`${readyUrl} is already in use; stop that server first.`);
	process.exit(1);
} catch {}

const isWin = platform() === "win32";

/** @param {string} script @param {"pipe" | "inherit"} stdio */
function spawnNpmRun(script, stdio) {
	const npmExecPath = process.env.npm_execpath;
	// On Unix/macOS, create a process group so killProcessTree can send signals
	// to the entire tree. Not needed on Windows where taskkill /T handles it.
	const opts = { stdio, detached: !isWin };
	if (npmExecPath) {
		return spawn(process.execPath, [npmExecPath, "run", script], opts);
	}
	if (isWin) {
		return spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm", "run", script], opts);
	}
	return spawn("npm", ["run", script], opts);
}

const server = spawnNpmRun(serverScript, "pipe");

server.once("exit", (c) => {
	serverExit = c ?? 1;
});
server.stdout.pipe(process.stdout);
server.stderr.pipe(process.stderr);

// Node exits on these signals without running the finally below, and the
// detached Unix process groups do not receive the terminal signal themselves.
// Windows delivers console events to the whole attached tree already.
let test;
for (const sig of isWin ? ["SIGINT", "SIGTERM"] : ["SIGINT", "SIGTERM", "SIGHUP", "SIGQUIT"]) {
	process.on(sig, () => {
		// Forward the received signal so the runner's own handler (e.g. wdio's
		// graceful SIGINT shutdown) still runs.
		if (test && !isWin) killProcessTree(test, sig);
		killProcessTree(server);
		process.exit(128 + constants.signals[sig]);
	});
}

// On Unix, the server is detached (process group leader). Unref it so
// Node doesn't keep the event loop alive solely because of the server's
// stdio pipes. If killProcessTree fails, the parent should still exit.
if (!isWin) server.unref();

try {
	await waitForServer(readyUrl);

	test = spawnNpmRun(testScript, "inherit");

	const code = await new Promise((resolve) => test.on("close", resolve));
	process.exitCode = code ?? 1;
} finally {
	killProcessTree(server);
}
