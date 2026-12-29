// Runs the GridEngine QUnit files under plain Node (`npm run test:engine`,
// and per mutant under Stryker).
//
// Resolves the QUnit CLI through Node's lookup instead of a fixed
// node_modules path, so it also works from Stryker's sandbox copy.

import { globSync } from "node:fs";
import { fileURLToPath } from "node:url";

const testDir = new URL("../qunit/spatial/dynamicgrid/", import.meta.url);
const suites = globSync("GridEngine{,.*}.qunit.ts", { cwd: testDir }).toSorted();
if (!suites.length) throw new Error(`No GridEngine tests in ${testDir}`);

process.argv.push(...suites.map((suite) => fileURLToPath(new URL(suite, testDir))));
// Stryker's command runner sets this for every mutant run.
if (process.env.__STRYKER_ACTIVE_MUTANT__ !== undefined) {
	process.argv.push("--require", fileURLToPath(new URL("../mutation/bail.cjs", import.meta.url)));
}
await import(import.meta.resolve("qunit/bin/qunit.js"));
