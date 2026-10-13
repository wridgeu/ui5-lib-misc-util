// Runs the GridEngine QUnit files under plain Node (`npm run test:engine`,
// and per mutant under Stryker). Wired in via `node --import ./register.mjs`.
//
// Resolves the QUnit CLI through Node's lookup instead of a fixed
// node_modules path, so it also works from Stryker's sandbox copy.

import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const testDir = fileURLToPath(new URL("../qunit/gridvis/dynamicgrid/", import.meta.url));

process.argv.push(
	`${testDir}GridEngine.qunit.ts`,
	`${testDir}GridEngine.behavior.qunit.ts`,
	`${testDir}GridEngine.validation.qunit.ts`,
	`${testDir}GridEngine.fuzz.qunit.ts`,
);
// Stryker's command runner sets this for every mutant run.
if (process.env.__STRYKER_ACTIVE_MUTANT__ !== undefined) {
	process.argv.push("--require", fileURLToPath(new URL("../mutation/bail.cjs", import.meta.url)));
}
await import(pathToFileURL(require.resolve("qunit/bin/qunit.js")).href);
