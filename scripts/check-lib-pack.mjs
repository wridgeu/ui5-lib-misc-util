import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Run through the same npm CLI as the workspace script, including on Windows.
const cwd = resolve(import.meta.dirname, "../packages/lib");
const { main, types } = JSON.parse(readFileSync(resolve(cwd, "package.json"), "utf8"));
const [pack] = JSON.parse(
	execFileSync(process.execPath, [process.env.npm_execpath, "pack", "--dry-run", "--json"], {
		cwd,
		encoding: "utf8",
	}),
);
const paths = pack.files.map((file) => file.path);
for (const entry of [main, types]) {
	assert.ok(paths.includes(entry), `Missing package entry ${entry}. Build the library first.`);
}
assert.deepEqual(
	paths.filter((path) => /(^|\/)consumer(\/|\.)/.test(path)),
	[],
	"Consumer fixtures must stay out of the npm package",
);
process.stdout.write(`Verified ${pack.filename} (${paths.length} files, no consumer fixtures).\n`);
