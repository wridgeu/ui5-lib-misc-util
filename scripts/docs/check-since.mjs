#!/usr/bin/env node
// CI gate: validates `@since` semver tag coverage and ensures no internal
// modules leak into the extracted public API model.
//
// Usage: node scripts/docs/check-since.mjs

import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import { compareSemverDesc, isReleaseTag, resolveRepoRefFromBase } from "./versions.mjs";
import { documentedMembers } from "./metadata-reader.mjs";

/** @import {ApiSymbol} from "./api-model" */
/** @typedef {Pick<ApiSymbol, "fqn" | "since" | "members" | "ui5Metadata" | "values">} VersionedSymbol */

/**
 * @param {string} since
 * @param {string} name
 * @param {string | undefined} release
 * @param {string[]} errors
 */
function checkVersion(since, name, release, errors) {
	const tag = `v${since}`;
	if (!isReleaseTag(tag)) {
		errors.push(`Invalid \`@since\` value "${since}" on ${name} (expected X.Y.Z)`);
	} else if (release && compareSemverDesc(tag, release) < 0) {
		errors.push(`\`@since ${since}\` on ${name} is newer than release ${release}`);
	}
}

/**
 * Validate `@since` tags and internal-module exclusions on an extracted API model.
 *
 * @param {{modules: {sourceFile:string, symbols: VersionedSymbol[]}[]}} model
 * @param {string} [repoRef] Only stable releases bound the version of new API.
 */
export function checkSince(model, repoRef) {
	const release = repoRef && isReleaseTag(repoRef) ? repoRef : undefined;
	const errors = [];
	let checkedCount = 0;

	for (const mod of model.modules) {
		const relSrc = mod.sourceFile.replace(/^packages\/lib\/src\//, "");
		if (INTERNAL_SRC_PATHS.has(relSrc)) {
			errors.push(`Internal module leaked into API model: ${mod.sourceFile}`);
		}
		for (const sym of mod.symbols) {
			checkedCount += 1;
			if (sym.since) {
				checkVersion(sym.since, sym.fqn, release, errors);
			} else {
				errors.push(
					`Missing \`@since\` tag on public symbol ${sym.fqn} (${mod.sourceFile})`,
				);
			}
			for (const ctor of sym.members?.constructors ?? []) {
				if (ctor.since) checkVersion(ctor.since, `${sym.fqn}#constructor`, release, errors);
			}
			for (const member of documentedMembers(sym)) {
				if (member.since) {
					checkVersion(member.since, `${sym.fqn}#${member.name}`, release, errors);
				}
			}
		}
	}

	return { ok: errors.length === 0, errors, checkedCount };
}

if (import.meta.main) {
	const { extractApi } = await import("./extract-api.mjs");
	const model = extractApi();
	const result = checkSince(model, resolveRepoRefFromBase(process.env.DOCS_BASE));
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
