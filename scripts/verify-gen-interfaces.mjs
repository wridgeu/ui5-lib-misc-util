#!/usr/bin/env node
// Guard: *.gen.d.ts files are generator output and must not be hand-edited.
//
// Pre-check: any working-tree drift on tracked *.gen.d.ts is rejected first
// so the generator cannot silently overwrite a hand-edit. Then runs
// generate-interfaces in packages/lib and re-checks: a fresh diff after
// regeneration means a source .ts moved without staging the new output.

import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const libPkg = resolve(root, "packages/lib");

function listGenFiles() {
	const ls = spawnSync("git", ["ls-files", "-co", "--exclude-standard", "packages/lib/src/"], {
		cwd: root,
		encoding: "utf8",
	});
	if (ls.status !== 0) {
		process.stderr.write(`verify-gen-interfaces: git ls-files failed\n${ls.stderr ?? ""}`);
		process.exit(1);
	}
	return ls.stdout.split("\n").filter((f) => f.endsWith(".gen.d.ts"));
}

function rejectIfDirty(files, message) {
	const result = spawnSync("git", ["diff", "--exit-code", "--", ...files], {
		cwd: root,
		stdio: "inherit",
	});
	// git diff ignores untracked files, so a new control's unstaged output needs its own check.
	const status = spawnSync("git", ["status", "--porcelain", "--", ...files], {
		cwd: root,
		encoding: "utf8",
	});
	const untracked = status.stdout.split("\n").some((l) => l.startsWith("??"));
	if (result.status !== 0 || untracked) {
		process.stderr.write(`\n${message}\n`);
		process.exit(1);
	}
}

const genFiles = listGenFiles();
if (genFiles.length === 0) {
	process.stderr.write(
		"verify-gen-interfaces: no *.gen.d.ts files tracked under packages/lib/src/\n",
	);
	process.exit(0);
}

rejectIfDirty(
	genFiles,
	"*.gen.d.ts files have local modifications. Do not hand-edit generator output; edit packages/lib/src/**/*.ts (excluding *.gen.d.ts) and run `npm run generate-interfaces` in packages/lib to regenerate.",
);

const gen = spawnSync("npm run generate-interfaces", {
	cwd: libPkg,
	stdio: "inherit",
	shell: true,
});
if (gen.status !== 0) {
	process.exit(gen.status ?? 1);
}

const postGenFiles = listGenFiles();
rejectIfDirty(
	postGenFiles,
	"*.gen.d.ts files are out of sync with their sources. Stage the output of `npm run generate-interfaces` (in packages/lib) alongside the source change.",
);
