// Node ESM loader hook (resolve-hook interception).
//
// Rewrites three classes of specifiers so engine-fuzz-core.ts, GridEngine.ts
// and the engine QUnit files can be imported under plain Node without the
// UI5 AMD runtime:
//
//   1. "sap/base/Log"                         -> local Log stub (.mjs)
//   2. "ui5/misc/util/spatial/dynamicgrid/X"  -> packages/lib/src/spatial/dynamicgrid/X.ts
//   3. "./x" (no extension) from a .ts file    -> "./x.ts"
//
// Registered from each runner's `--import ./register.mjs` preload.
// Keeps engine + fuzz-core source pristine (no path/runtime shims).

import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as resolvePath } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const logStubUrl = pathToFileURL(resolvePath(here, "sap-base-log-stub.mjs")).href;
const srcRoot = resolvePath(here, "..", "..", "src");

const UI5_PREFIX = "ui5/misc/util/";

/** @type {import("node:module").ResolveHook} */
export const resolve = (specifier, context, nextResolve) => {
	if (specifier === "sap/base/Log") {
		return { url: logStubUrl, shortCircuit: true };
	}
	if (specifier.startsWith(UI5_PREFIX)) {
		const rel = specifier.slice(UI5_PREFIX.length); // e.g. "spatial/dynamicgrid/GridEngine"
		const fileUrl = pathToFileURL(resolvePath(srcRoot, `${rel}.ts`)).href;
		return { url: fileUrl, shortCircuit: true };
	}
	// QUnit files import siblings UI5-style, without an extension.
	if (
		specifier.startsWith(".") &&
		!/\.[^/]*$/.test(specifier) &&
		context.parentURL?.endsWith(".ts")
	) {
		return nextResolve(`${specifier}.ts`, context);
	}
	return nextResolve(specifier, context);
};
