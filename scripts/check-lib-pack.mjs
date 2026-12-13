import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Run through the same npm CLI as the workspace script, including on Windows.
const cwd = resolve(import.meta.dirname, "../packages/lib");
const { name, main, types } = JSON.parse(readFileSync(resolve(cwd, "package.json"), "utf8"));
const npm = process.env.npm_execpath;
assert.ok(npm, "Run npm run pack:check --workspace=packages/lib");
// Inherited selectors can redirect the nested pack to a sibling workspace.
const env = { ...process.env };
for (const key of Object.keys(env)) {
	if (/^npm_config_workspaces?$/i.test(key)) delete env[key];
}
const packages = JSON.parse(
	execFileSync(process.execPath, [npm, "pack", "--dry-run", "--json"], {
		cwd,
		env,
		encoding: "utf8",
	}),
);
assert.deepEqual(
	packages.map((pkg) => pkg.name),
	[name],
	"Expected only the library package",
);
const [pack] = packages;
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
