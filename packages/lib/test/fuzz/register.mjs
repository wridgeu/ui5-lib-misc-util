// Resolve UI5 imports for the Node test runners without loading the UI5 runtime.
import { registerHooks } from "node:module";
import { extname } from "node:path";

const UI5_PREFIX = "ui5/misc/util/";
const logStub = new URL("./sap-base-log-stub.mjs", import.meta.url);
const src = new URL("../../src/", import.meta.url);

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === "sap/base/Log") {
			return { url: logStub.href, shortCircuit: true };
		}
		if (specifier.startsWith(UI5_PREFIX)) {
			const path = specifier.slice(UI5_PREFIX.length);
			return { url: new URL(`${path}.ts`, src).href, shortCircuit: true };
		}
		// UI5 TypeScript modules use extensionless sibling imports.
		if (
			specifier.startsWith(".") &&
			!extname(specifier) &&
			context.parentURL?.endsWith(".ts")
		) {
			return nextResolve(`${specifier}.ts`, context);
		}
		return nextResolve(specifier, context);
	},
});
