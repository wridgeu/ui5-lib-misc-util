// Resolve UI5 imports for the Node test runners without loading the UI5 runtime.
import { registerHooks } from "node:module";
import { extname } from "node:path";

const UI5_PREFIX = "ui5/misc/util/";
const logStub = new URL("./sap-base-log-stub.mjs", import.meta.url);
const basicGridItem = new URL("./basic-grid-item.ts", import.meta.url);
const gridItem = new URL("./grid-item.ts", import.meta.url);
const src = new URL("../../src/", import.meta.url);

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === "sap/base/Log") {
			return { url: logStub.href, shortCircuit: true };
		}
		if (specifier.startsWith(UI5_PREFIX)) {
			const path = specifier.slice(UI5_PREFIX.length);
			// Geometry tests need only item accessors. Keep the fixture out of production imports.
			if (context.parentURL?.endsWith("CellGridHelper.qunit.ts")) {
				if (path === "spatial/basiccellgrid/BasicCellGridItem") {
					return { url: basicGridItem.href, shortCircuit: true };
				}
				if (path === "spatial/cellgrid/CellGridItem") {
					return { url: gridItem.href, shortCircuit: true };
				}
			}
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
