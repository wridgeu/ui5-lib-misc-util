#!/usr/bin/env node
// CI gate: validates `@since` semver tag coverage and ensures no internal
// modules leak into the extracted public API model.
//
// Usage: node scripts/docs/check-since.mjs

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import { extractApi } from "./extract-api.mjs";

const SEMVER_RE = /^\d+\.\d+\.\d+$/;

/** @param {Record<string, any>} sym */
function collectNestedMembers(sym) {
	const groups = [
		sym.members?.properties,
		sym.members?.methods,
		sym.ui5Metadata?.properties,
		sym.ui5Metadata?.aggregations,
		sym.ui5Metadata?.associations,
		sym.ui5Metadata?.events,
		sym.values,
	];
	return groups.flatMap((g) => g ?? []);
}

/** @param {Record<string, any>} sym @param {string} sourceFile @param {string[]} errors */
function checkSymbolSince(sym, sourceFile, errors) {
	if (!sym.since) {
		errors.push(`Missing \`@since\` tag on public symbol ${sym.fqn} (${sourceFile})`);
	} else if (!SEMVER_RE.test(sym.since)) {
		errors.push(`Invalid \`@since\` value "${sym.since}" on ${sym.fqn} (expected X.Y.Z)`);
	}
	for (const member of collectNestedMembers(sym)) {
		if (member.since && !SEMVER_RE.test(member.since)) {
			errors.push(
				`Invalid \`@since\` value "${member.since}" on ${sym.fqn}#${member.name} (expected X.Y.Z)`,
			);
		}
	}
}

/**
 * Validate `@since` tags and internal-module exclusions on an extracted API model.
 *
 * @param {ReturnType<typeof extractApi>} model
 */
export function checkSince(model) {
	const errors = [];
	let checkedCount = 0;

	for (const mod of model.modules) {
		const relSrc = mod.sourceFile.replace(/^packages\/lib\/src\//, "");
		if (INTERNAL_SRC_PATHS.has(relSrc)) {
			errors.push(`Internal module leaked into API model: ${mod.sourceFile}`);
		}
		for (const sym of mod.symbols) {
			checkedCount += 1;
			checkSymbolSince(sym, mod.sourceFile, errors);
		}
	}

	return { ok: errors.length === 0, errors, checkedCount };
}

function main() {
	const model = extractApi();
	const result = checkSince(model);
	if (!result.ok) {
		for (const err of result.errors) {
			console.error(`ERROR: ${err}`);
		}
		process.exit(1);
	}
	console.log(
		`check-since: OK (${result.checkedCount} public symbols checked across ${model.modules.length} modules)`,
	);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main();
}
