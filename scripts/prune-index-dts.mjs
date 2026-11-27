#!/usr/bin/env node
// Prune purely internal helper .d.ts references from packages/lib/dist/index.d.ts
// so consumer IDE autocomplete is not polluted by internal implementation modules.
// Fails loudly if any kept .d.ts file imports a pruned module.

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const distDir = resolve(import.meta.dirname, "../packages/lib/dist");
const indexPath = resolve(distDir, "index.d.ts");

const INTERNAL_DTS_PATHS = new Set([
	"./resources/ui5/misc/util/gridvis/StateText.d.ts",
	"./resources/ui5/misc/util/gridvis/TextAlign.d.ts",
	"./resources/ui5/misc/util/gridvis/basiccellgrid/BasicCellGridHelper.d.ts",
	"./resources/ui5/misc/util/gridvis/cellgrid/CellGridHelper.d.ts",
	"./resources/ui5/misc/util/gridvis/compartmentgrid/CompartmentGridHelper.d.ts",
]);

const REF_RE = /^\/\/\/\s*<reference\s+path="([^"]+)"\s*\/>$/;

function toModuleId(refPath) {
	return refPath.replace(/^\.\/resources\//, "").replace(/\.d\.ts$/, "");
}

const lines = readFileSync(indexPath, "utf8").split(/\r?\n/);
const keptLines = [];
const keptPaths = [];
const prunedModules = [];

for (const line of lines) {
	const match = REF_RE.exec(line);
	if (match && INTERNAL_DTS_PATHS.has(match[1])) {
		prunedModules.push(toModuleId(match[1]));
		continue;
	}
	if (match) {
		keptPaths.push(match[1]);
	}
	keptLines.push(line);
}

for (const refPath of keptPaths) {
	const content = readFileSync(resolve(distDir, refPath), "utf8");
	for (const modId of prunedModules) {
		if (content.includes(`"${modId}"`) || content.includes(`'${modId}'`)) {
			console.error(
				`prune-index-dts: kept declaration ${refPath} references pruned module "${modId}"`,
			);
			process.exit(1);
		}
	}
}

writeFileSync(indexPath, keptLines.join("\n"));
