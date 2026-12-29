// Runs headless QUnit files under plain Node (`npm run test:engine`,
// and per mutant under Stryker).
//
// Resolves the QUnit CLI through Node's lookup instead of a fixed
// node_modules path, so it also works from Stryker's sandbox copy.

import { globSync } from "node:fs";
import { fileURLToPath } from "node:url";

const testDir = new URL("../qunit/", import.meta.url);
const engines = globSync("spatial/dynamicgrid/GridEngine{,.*}.qunit.ts", { cwd: testDir });
if (!engines.length) throw new Error(`No GridEngine tests in ${testDir}`);

// Only these additional suites run without a DOM or a live UI5 runtime.
const suites = [
	...engines.toSorted(),
	"spatial/basiccellgrid/BasicCellGridHelper.qunit.ts",
	"spatial/cellgrid/CellGridHelper.qunit.ts",
	"spatial/stack/StackHelper.qunit.ts",
	"scanner/parsers.qunit.ts",
];

process.argv.push(...suites.map((suite) => fileURLToPath(new URL(suite, testDir))));
// Stryker's command runner sets this for every mutant run.
if (process.env.__STRYKER_ACTIVE_MUTANT__ !== undefined) {
	process.argv.push("--require", fileURLToPath(new URL("../mutation/bail.cjs", import.meta.url)));
}
await import(import.meta.resolve("qunit/bin/qunit.js"));
