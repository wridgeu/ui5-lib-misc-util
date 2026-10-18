/**
 * Format-check wrapper that propagates oxfmt's per-file exit codes.
 *
 * oxfmt 0.41.0 directory mode (`oxfmt --check .`) prints format
 * violations to stdout but exits 0, which makes `npm run check` a
 * false-positive green gate. Multi-file mode (passing explicit paths)
 * does propagate exit codes correctly, so this script enumerates the
 * relevant tracked files via `git ls-files`, applies `.oxfmtignore`,
 * and invokes oxfmt with the resulting list.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";

// Invoke the oxfmt CLI shim directly with the current Node binary.
// Going through `npx` would require either `shell: true` (which then
// has to escape every filename passed in `args`, with [DEP0190] in
// newer Node) or platform-specific `npx.cmd` handling on Windows.
// Spawning Node against the bin entry sidesteps both.
const OXFMT_BIN = "node_modules/oxfmt/bin/oxfmt";

const IGNORE_FILE = ".oxfmtignore";
const EXTENSIONS = new Set([
	"ts",
	"tsx",
	"js",
	"mjs",
	"cjs",
	"json",
	"jsonc",
	"md",
	"yaml",
	"yml",
	"css",
	"less",
	"scss",
	"sass",
	"html",
]);

/**
 * Compile a single .oxfmtignore line into a predicate over POSIX paths.
 * Supports the gitignore subset actually used in this repo:
 *   - `**\/*.suffix`   → endsWith
 *   - `**\/name`       → basename equals
 *   - `dir/`           → path starts with `dir/`
 *   - `name`           → basename equals (bare)
 * Anything more exotic falls back to a literal substring match and
 * should be replaced with a proper matcher if .oxfmtignore grows.
 *
 * @param {string} pattern Raw line from .oxfmtignore
 * @returns {(path: string) => boolean}
 */
function compilePattern(pattern) {
	if (pattern.startsWith("**/*")) {
		// Skip the full `**/*` prefix so `**/*.gen.d.ts` becomes `.gen.d.ts`.
		const suffix = pattern.slice(4);
		return (p) => p.endsWith(suffix);
	}
	if (pattern.startsWith("**/")) {
		const name = pattern.slice(3);
		return (p) => basename(p) === name;
	}
	if (pattern.endsWith("/")) {
		return (p) => p.startsWith(pattern);
	}
	if (!pattern.includes("/") && !pattern.includes("*")) {
		return (p) => basename(p) === pattern;
	}
	return (p) => p.includes(pattern);
}

const ignoreMatchers = readFileSync(IGNORE_FILE, "utf8")
	.split(/\r?\n/)
	.map((l) => l.trim())
	.filter((l) => l && !l.startsWith("#"))
	.map(compilePattern);

const ls = spawnSync("git", ["ls-files", "-z"], { encoding: "buffer" });
if (ls.status !== 0) {
	process.stderr.write(ls.stderr.toString("utf8"));
	process.exit(ls.status ?? 1);
}

const files = ls.stdout
	.toString("utf8")
	.split("\0")
	.filter(Boolean)
	.filter((p) => existsSync(p))
	.filter((p) => {
		const ext = p.split(".").pop();
		return EXTENSIONS.has(ext);
	})
	.filter((p) => !ignoreMatchers.some((m) => m(p)));

if (files.length === 0) {
	console.log("No files to check.");
	process.exit(0);
}

// Batch to stay under Windows' CreateProcess 32,767-char command-line limit.
// Average path length here is ~60 chars, so 50 files per batch (~3KB)
// leaves ample headroom.
const BATCH = 50;
let exitCode = 0;
for (let i = 0; i < files.length; i += BATCH) {
	const batch = files.slice(i, i + BATCH);
	const result = spawnSync(
		process.execPath,
		[OXFMT_BIN, `--ignore-path=${IGNORE_FILE}`, "--check", ...batch],
		{ stdio: "inherit" },
	);
	if ((result.status ?? 1) !== 0) exitCode = result.status ?? 1;
}
process.exit(exitCode);
