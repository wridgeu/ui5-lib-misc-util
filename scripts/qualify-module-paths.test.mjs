import assert from "node:assert/strict";
import { test } from "node:test";
import ts from "typescript";
import qualifyModulePaths from "ui5-tooling-transpile/lib/qualifyModulePaths.js";

test("qualified namespace re-exports compile inside an ambient UI5 module", () => {
	const source = `
		// export * as example from "./leave-this-alone";
		import type {
			Value
		} from "./values";
		export * as numbers from "./values";
		export type * as types from '../shared';
		export type Alias = import("./values").Value;
		export type { Value };
	`;
	const body = qualifyModulePaths(ts, source, "/resources/lib/sub/index.ts", "lib/sub/index");
	assert.ok(body.includes('// export * as example from "./leave-this-alone";'));
	assert.ok(body.includes('export * as numbers from "lib/sub/values"'));
	assert.ok(body.includes('export type * as types from "lib/shared"'));
	assert.ok(body.includes('import("lib/sub/values").Value'));
	const declarations = `
		declare module "lib/sub/values" { export type Value = number; }
		declare module "lib/shared" { export type Shared = string; }
		declare module "lib/sub/index" { ${body} }
	`;
	const options = { noEmit: true, types: [], module: ts.ModuleKind.ESNext };
	const host = ts.createCompilerHost(options);
	const read = host.readFile;
	host.readFile = (name) => (name === "fixture.d.ts" ? declarations : read(name));
	const program = ts.createProgram(["fixture.d.ts"], options, host);
	assert.deepEqual(
		ts.getPreEmitDiagnostics(program).map((d) => d.messageText),
		[],
	);
});
