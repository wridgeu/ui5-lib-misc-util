import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { withoutWorkspaceSelectors } from "./npm-workspace-env.mjs";

// Run through the same npm CLI as the workspace script, including on Windows.
const cwd = resolve(import.meta.dirname, "../packages/lib");
const { name, version } = JSON.parse(readFileSync(resolve(cwd, "package.json"), "utf8"));
const npm = process.env.npm_execpath;
assert.ok(npm, "Run npm run pack:check --workspace=packages/lib");
const env = withoutWorkspaceSelectors(process.env);
const stage = resolve(cwd, "dist");
assert.ok(existsSync(resolve(stage, "package.json")), "Run npm run build before packing.");
const pkg = JSON.parse(readFileSync(resolve(stage, "package.json"), "utf8"));
assert.equal(pkg.version, version, "Rebuild after changing the library version.");
assert.ok(!pkg.private && !pkg.scripts, "The published package must be independently repackable.");
assert.equal(pkg.main, "resources/ui5/misc/util/library.js");
assert.equal(pkg.types, "index.d.ts");
const packages = JSON.parse(
	execFileSync(process.execPath, [npm, "pack", "--dry-run", "--json"], {
		cwd: stage,
		env,
		encoding: "utf8",
	}),
);
assert.deepEqual(
	packages.map((entry) => entry.name),
	[name],
	"Expected only the library package",
);
const [pack] = packages;
const paths = pack.files.map((file) => file.path);
assert.ok(!paths.some((path) => path.startsWith("dist/")));
assert.deepEqual(
	paths.filter((path) => /^resources\/.*\.d\.ts(?:\.map)?$/.test(path)),
	[],
);
for (const entry of [
	pkg.main,
	pkg.types,
	"types/ui5/misc/util/event/addEventDelegateOnce.d.ts",
	"types/ui5/misc/util/event/addEventDelegateOnce.d.ts.map",
	".ui5/build-manifest.json",
	"src/library.ts",
	"README.md",
	"LICENSE",
]) {
	assert.ok(paths.includes(entry), `Missing package entry ${entry}. Build the library first.`);
}
assert.deepEqual(
	paths.filter((path) => /(^|\/)consumer(\/|\.)/.test(path)),
	[],
	"Consumer fixtures must stay out of the npm package",
);
process.stdout.write(`Verified ${pack.filename} (${paths.length} files, no consumer fixtures).\n`);
