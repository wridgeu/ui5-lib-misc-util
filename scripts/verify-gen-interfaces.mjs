#!/usr/bin/env node
// Guard: *.gen.d.ts files are generator output and must not be hand-edited.
//
// Pre-check: any working-tree drift on tracked *.gen.d.ts is rejected first
// so the generator cannot silently overwrite a hand-edit. Then snapshots the
// tracked *.gen.d.ts bytes, runs generate-interfaces in packages/lib, checks
// for drift, and restores any mutated/created *.gen.d.ts files in `finally`
// so `npm run check` never leaves the working tree dirty.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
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

function isDirty(files) {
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
	return result.status !== 0 || untracked;
}

function snapshotFiles(files) {
	const snapshot = new Map();
	for (const rel of files) {
		snapshot.set(rel, readFileSync(resolve(root, rel)));
	}
	return snapshot;
}

function restoreSnapshot(snapshot, postGenFiles) {
	for (const [rel, original] of snapshot) {
		const abs = resolve(root, rel);
		if (!existsSync(abs) || !readFileSync(abs).equals(original)) {
			writeFileSync(abs, original);
		}
	}
	for (const rel of postGenFiles) {
		if (!snapshot.has(rel)) {
			unlinkSync(resolve(root, rel));
		}
	}
}

const genFiles = listGenFiles();
if (genFiles.length === 0) {
	process.stderr.write(
		"verify-gen-interfaces: no *.gen.d.ts files tracked under packages/lib/src/\n",
	);
	process.exit(0);
}

if (isDirty(genFiles)) {
	process.stderr.write(
		"\n*.gen.d.ts files have local modifications. Do not hand-edit generator output; edit packages/lib/src/**/*.ts (excluding *.gen.d.ts) and run `npm run generate-interfaces` in packages/lib to regenerate.\n",
	);
	process.exit(1);
}

const snapshot = snapshotFiles(genFiles);
let exitCode = 0;
try {
	const gen = spawnSync("npm run generate-interfaces", {
		cwd: libPkg,
		stdio: "inherit",
		shell: true,
	});
	if (gen.status !== 0) {
		exitCode = gen.status ?? 1;
	} else {
		const postGenFiles = listGenFiles();
		if (isDirty(postGenFiles)) {
			process.stderr.write(
				"\n*.gen.d.ts files are out of sync with their sources. Run `npm run generate-interfaces` in packages/lib and stage the output alongside the source change.\n",
			);
			exitCode = 1;
		}
	}
} finally {
	restoreSnapshot(snapshot, listGenFiles());
}
process.exit(exitCode);
