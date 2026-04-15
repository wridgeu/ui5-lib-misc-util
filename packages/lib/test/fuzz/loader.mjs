// Node ESM loader hook (option B: resolve-hook interception).
//
// Rewrites two classes of specifiers so engine-fuzz-core.ts and GridEngine.ts
// can be imported under plain Node without the UI5 AMD runtime:
//
//   1. "sap/base/Log"                         -> local Log stub (.mjs)
//   2. "ui5/misc/util/gridvis/dynamicgrid/X"  -> packages/lib/src/gridvis/dynamicgrid/X.ts
//
// Registered from each runner's `--import ./register.mjs` preload.
// Keeps engine + fuzz-core source pristine (no path/runtime shims).

import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as resolvePath } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const logStubUrl = pathToFileURL(resolvePath(here, "sap-base-log-stub.mjs")).href;
const srcRoot = resolvePath(here, "..", "..", "src");

const UI5_PREFIX = "ui5/misc/util/";

export function resolve(specifier, context, nextResolve) {
	if (specifier === "sap/base/Log") {
		return { url: logStubUrl, shortCircuit: true };
	}
	if (specifier.startsWith(UI5_PREFIX)) {
		const rel = specifier.slice(UI5_PREFIX.length); // e.g. "gridvis/dynamicgrid/GridEngine"
		const fileUrl = pathToFileURL(resolvePath(srcRoot, `${rel}.ts`)).href;
		return { url: fileUrl, shortCircuit: true };
	}
	return nextResolve(specifier, context);
}
