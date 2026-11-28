#!/usr/bin/env node
// Prune purely internal helper .d.ts references from packages/lib/dist/index.d.ts
// so consumer IDE autocomplete is not polluted by internal implementation modules.
// Fails loudly if any kept .d.ts file imports a pruned module (by module ID or
// relative path) or if any INTERNAL_DTS_PATHS entry is stale.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { INTERNAL_DTS_PATHS } from "./internal-modules.mjs";

const DEFAULT_DIST_DIR = resolve(import.meta.dirname, "../packages/lib/dist");
const REF_RE = /^\/\/\/\s*<reference\s+path="([^"]+)"\s*\/>$/;
const SPECIFIER_RE = /(?:from\s+|import\s*\(\s*|import\s+|reference\s+path=)(["'])([^"']+)\1/g;

/** @param {string} refPath */
function toModuleId(refPath) {
	return refPath.replace(/^\.\/resources\//, "").replace(/\.d\.ts$/, "");
}

/** @param {string} fromDir @param {string} specifier */
function resolveRelativeDts(fromDir, specifier) {
	const cleaned = specifier.replace(/\.d\.ts$/, "").replace(/\.js$/, "");
	return resolve(fromDir, `${cleaned}.d.ts`);
}

/**
 * @param {string} [distDir]
 * @param {ReadonlySet<string>} [internalPaths]
 */
export function pruneIndexDts(distDir = DEFAULT_DIST_DIR, internalPaths = INTERNAL_DTS_PATHS) {
	const indexPath = resolve(distDir, "index.d.ts");
	const lines = readFileSync(indexPath, "utf8").split(/\r?\n/);
	const keptLines = [];
	const keptPaths = [];
	const prunedModules = new Set();
	const prunedAbsPaths = new Set();
	const matchedInternal = new Set();

	for (const line of lines) {
		const match = REF_RE.exec(line);
		if (match && internalPaths.has(match[1])) {
			matchedInternal.add(match[1]);
			prunedModules.add(toModuleId(match[1]));
			prunedAbsPaths.add(resolve(distDir, match[1]));
			continue;
		}
		if (match) {
			keptPaths.push(match[1]);
		}
		keptLines.push(line);
	}

	const stale = [...internalPaths].filter((p) => !matchedInternal.has(p));
	if (stale.length > 0) {
		throw new Error(
			`prune-index-dts: stale INTERNAL_DTS_PATHS entries not found in index.d.ts: ${stale.join(", ")}`,
		);
	}

	for (const refPath of keptPaths) {
		const absFile = resolve(distDir, refPath);
		const fileDir = dirname(absFile);
		const content = readFileSync(absFile, "utf8");
		for (const m of content.matchAll(SPECIFIER_RE)) {
			const spec = m[2];
			if (prunedModules.has(spec)) {
				throw new Error(
					`prune-index-dts: kept declaration ${refPath} references pruned module "${spec}"`,
				);
			}
			if (spec.startsWith(".") && prunedAbsPaths.has(resolveRelativeDts(fileDir, spec))) {
				throw new Error(
					`prune-index-dts: kept declaration ${refPath} references pruned module via relative path "${spec}"`,
				);
			}
		}
	}

	writeFileSync(indexPath, keptLines.join("\n"));
	return { prunedCount: matchedInternal.size, keptCount: keptPaths.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		pruneIndexDts();
	} catch (err) {
		console.error(err instanceof Error ? err.message : String(err));
		process.exit(1);
	}
}
