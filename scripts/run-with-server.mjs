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
import { spawn, execSync } from "node:child_process";
import { constants, platform } from "node:os";

const args = process.argv.slice(2);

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

const readyUrl = getArg("--ready-url") || "http://localhost:8083";
const serverScript = getArg("--server-script") || "start:lib-test";
const testScript = getArg("--test-script") || "wdio:qunit";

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
	if (platform() === "win32") {
		try {
			execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: "ignore" });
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
const server = spawn(`npm run ${serverScript}`, {
	stdio: "pipe",
	shell: true,
	// On Unix/macOS, create a process group so killProcessTree can send
	// SIGTERM to the entire tree. Not needed on Windows where taskkill /T
	// handles tree killing without process groups.
	detached: !isWin,
});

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

	test = spawn(`npm run ${testScript}`, {
		stdio: "inherit",
		shell: true,
		// On Unix, create a process group so the signal handler can kill the
		// whole test tree, not just the shell wrapper. The group lives in a new
		// session without a controlling terminal, so terminal signals (Ctrl+C,
		// Ctrl+\, hangup) reach the test only through that handler.
		detached: !isWin,
	});

	const code = await new Promise((resolve) => test.on("close", resolve));
	process.exitCode = code ?? 1;
} finally {
	killProcessTree(server);
}
