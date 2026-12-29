#!/usr/bin/env node
// CI gate: validates that active Markdown documentation stays aligned with the
// extracted public API model (`api-model.json`):
//   1. `ui5/misc/util/...` module paths resolve to real public modules
//   2. Backticked `KnownSymbol.member` / `KnownSymbol#member` references exist
//   3. Consumer docs do not leak `@internal` symbols or internal helper modules
//   4. Every public control and module group is listed in top-level READMEs
//
// Usage: node scripts/docs/check-docs-symbols.mjs

import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import { analyzeApi } from "./api-analysis.mjs";
import { extractApiWithProgram } from "./extract-api.mjs";
import { markdown, markdownTargets } from "./markdown.mjs";
import { SKILL_PATH } from "./versions.mjs";

/** @import {ApiAnalysis} from "./api-analysis.mjs" */
/** @import * as tsc from "typescript/sync" */

// Docs that intentionally describe internal implementation helpers or file layout.
const INTERNAL_DOCS_ALLOWED = [
	/^docs\/architecture\//,
	/^docs\/getting-started\/extraction-guide\.md$/,
];

const MODULE_PATH_RE = /\bui5\/misc\/util\/([A-Za-z0-9_/-]+)/g;
const INLINE_CODE_RE = /`([^`\r\n]+)`/g;
const SYMBOL_MEMBER_RE = /\b([A-Z][A-Za-z0-9_]*)[.#]([A-Za-z_][A-Za-z0-9_]*)\b/g;
const IDENTIFIER_RE = /\b([A-Za-z][A-Za-z0-9_]*)\b/g;
const BARE_FILENAME_RE =
	/^[A-Za-z0-9_.-]+\.(?:[cm]?[jt]sx?|d\.ts|json|md|less|css|xml|html|ya?ml|properties|svg|png|txt|sh)$/i;
const PATH_LIKE_RE = /^(?:\.{0,2}\/)?[A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+$/;
const NON_MODULE_PREFIXES = ["themes/", "i18n/", "messagebundle"];

/** @param {string} rootDir */
function collectActiveDocs(rootDir) {
	/** @type {string[]} */
	const files = [];
	for (const top of [
		"README.md",
		"packages/lib/README.md",
		"packages/demo-app/README.md",
		SKILL_PATH,
	]) {
		if (existsSync(resolve(rootDir, top))) files.push(top);
	}
	if (existsSync(resolve(rootDir, "docs"))) {
		for (const rel of globSync("docs/**/*.md", {
			cwd: rootDir,
			exclude: ["docs/archive/**"],
		})) {
			files.push(rel.replaceAll(sep, "/"));
		}
	}
	return files.toSorted();
}

/** @param {string} rel */
function allowsInternalRefs(rel) {
	return INTERNAL_DOCS_ALLOWED.some((re) => re.test(rel));
}

/**
 * Strip fenced code blocks (preserving line numbers and tracking fence marker
 * character + length) so inline-code checks only inspect prose backticks.
 *
 * @param {string} text
 */
function stripFencedBlocks(text) {
	const lines = text.split(/\r?\n/);
	/** @type {{ char: string, len: number } | null} */
	let activeFence = null;
	return lines.map((line) => {
		const fenceMatch = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
		if (!activeFence) {
			if (fenceMatch) {
				const marker = fenceMatch[1];
				activeFence = { char: marker[0], len: marker.length };
				return "";
			}
			return line;
		}
		if (
			fenceMatch &&
			fenceMatch[1][0] === activeFence.char &&
			fenceMatch[1].length >= activeFence.len &&
			fenceMatch[2].trim() === ""
		) {
			activeFence = null;
		}
		return "";
	});
}

/**
 * Validate `ui5/misc/util/...` module paths in a single Markdown file.
 *
 * @param {string} rel
 * @param {string} text
 * @param {Set<string>} validModuleIds
 * @param {Set<string>} internalModuleIds
 * @param {Set<string>} moduleDirs
 * @param {string[]} errors
 */
function checkModulePaths(rel, text, validModuleIds, internalModuleIds, moduleDirs, errors) {
	const lines = text.split(/\r?\n/);
	const allowInternal = allowsInternalRefs(rel);

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		for (const match of line.matchAll(MODULE_PATH_RE)) {
			const tail = match[1] ?? "";
			if (!tail || NON_MODULE_PREFIXES.some((p) => tail.startsWith(p))) continue;
			const afterMatch = line.slice((match.index ?? 0) + match[0].length);
			// Ignore file extensions (`.ts`, `.less`), directory slashes, or glob wildcards —
			// but do NOT skip sentence-ending periods like `ui5/misc/util/does/NotExist.`.
			if (/^(?:\.[A-Za-z0-9_]+|\/|\*)/.test(afterMatch)) continue;

			const fullId = `ui5/misc/util/${tail.replace(/\/$/, "")}`;
			if (validModuleIds.has(fullId) || moduleDirs.has(fullId)) continue;
			if (internalModuleIds.has(fullId)) {
				if (!allowInternal) {
					errors.push(
						`${rel}:${i + 1}: consumer doc references internal module \`${fullId}\``,
					);
				}
				continue;
			}
			errors.push(`${rel}:${i + 1}: unknown module path \`${fullId}\``);
		}
	}
}

/**
 * Check whether a `Symbol.member` reference is valid for the given doc file.
 *
 * @param {string} owner
 * @param {string} member
 * @param {boolean} allowInternal
 * @param {ApiAnalysis} api
 */
function hasSymbolMember(owner, member, allowInternal, { index, allTsMembers, publicTsMembers }) {
	const syms = index.symbolsByName.get(owner);
	if (!syms) return true;
	if (syms.some((s) => s.external)) return true;
	if (syms.some((s) => index.symbolMembers.get(s.fqn)?.has(member))) return true;
	const memberMap = allowInternal ? allTsMembers : publicTsMembers;
	return Boolean(memberMap.get(owner)?.has(member));
}

/**
 * @param {string} rel
 * @param {number} lineNum
 * @param {string} snippet
 * @param {boolean} allowInternal
 * @param {ApiAnalysis} api
 * @param {string[]} errors
 */
function checkSnippetSymbols(rel, lineNum, snippet, allowInternal, api, errors) {
	const trimmed = snippet.trim();
	if (BARE_FILENAME_RE.test(trimmed) || PATH_LIKE_RE.test(trimmed)) return;

	// Skip dot-qualified UI5 framework FQNs (`sap.ui.core.TextAlign`) and
	// `sap/base/Log` logger component names (`ui5.misc.util.spatial.StateText`).
	const isDottedFqn = /^(?:sap|ui5\.misc\.util)\./.test(trimmed);
	if (!allowInternal && !isDottedFqn) {
		for (const idMatch of trimmed.matchAll(IDENTIFIER_RE)) {
			const ident = idMatch[1] ?? "";
			if (api.internalNames.has(ident) && !api.index.symbolsByName.has(ident)) {
				errors.push(
					`${rel}:${lineNum}: consumer doc references \`@internal\` symbol \`${ident}\``,
				);
			}
		}
	}

	for (const symMatch of trimmed.matchAll(SYMBOL_MEMBER_RE)) {
		const owner = symMatch[1] ?? "";
		const member = symMatch[2] ?? "";
		if (!hasSymbolMember(owner, member, allowInternal, api)) {
			errors.push(
				`${rel}:${lineNum}: unknown member \`${member}\` on public symbol \`${owner}\` in \`${snippet}\``,
			);
		}
	}
}

/**
 * Validate backticked `KnownSymbol.member` / `KnownSymbol#member` and `@internal`
 * symbol mentions in prose lines of a single Markdown file.
 *
 * @param {string} rel
 * @param {string[]} proseLines
 * @param {ApiAnalysis} api
 * @param {string[]} errors
 */
function checkProseSymbols(rel, proseLines, api, errors) {
	const allowInternal = allowsInternalRefs(rel);
	for (let i = 0; i < proseLines.length; i++) {
		const line = proseLines[i];
		if (!line.includes("`")) continue;
		for (const codeMatch of line.matchAll(INLINE_CODE_RE)) {
			checkSnippetSymbols(rel, i + 1, codeMatch[1] ?? "", allowInternal, api, errors);
		}
	}
}

/** @param {string} content @param {string} group */
function containsGroupRef(content, group) {
	const kebab = group.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
	const lower = content.toLowerCase();
	return lower.includes(`\`${group.toLowerCase()}\``) || lower.includes(`/${kebab}.md`);
}

/**
 * Recipe indexes cover runnable examples, including showcases outside the library modules.
 * @param {string[]} files
 * @param {string} rootDir
 * @param {string[]} errors
 */
function checkRecipeIndexes(files, rootDir, errors) {
	const recipes = files.filter(
		(file) => file.startsWith("docs/recipes/") && !file.endsWith("/README.md"),
	);
	for (const index of ["docs/recipes/README.md", "packages/demo-app/README.md"]) {
		if (!files.includes(index)) continue;
		const path = resolve(rootDir, index);
		const { links } = markdownTargets(markdown.parse(readFileSync(path, "utf8"), {}));
		const targets = new Set(links.map((link) => resolve(dirname(path), link.split("#", 1)[0])));
		for (const recipe of recipes) {
			if (!targets.has(resolve(rootDir, recipe)))
				errors.push(`${index}: missing recipe link to ${recipe}`);
		}
	}
}

/**
 * Verify the library overviews include every public control and utility group.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {string} rootDir
 * @param {string[]} errors
 */
function checkDocInventory(model, rootDir, errors) {
	const controls = model.modules
		.flatMap((m) => m.symbols)
		.filter((s) => s.kind === "control")
		.map((s) => s.name);

	const groups = [
		...new Set(
			model.modules
				.map((m) => m.moduleGroup)
				.filter((g) => g !== "library" && g !== "spatial" && !g.startsWith("spatial/")),
		),
	];

	for (const rel of [
		"README.md",
		"docs/README.md",
		"packages/lib/README.md",
		"site/api/index.md",
		SKILL_PATH,
	]) {
		const full = resolve(rootDir, rel);
		if (!existsSync(full)) continue;
		const content = readFileSync(full, "utf8");
		for (const ctrl of controls) {
			if (!new RegExp(`\\b${ctrl}\\b`).test(content)) {
				errors.push(`${rel}: missing public control \`${ctrl}\` from overview inventory`);
			}
		}
		for (const group of groups) {
			if (!containsGroupRef(content, group)) {
				errors.push(
					`${rel}: missing public module group \`${group}\` from overview inventory`,
				);
			}
		}
	}
}

/**
 * Collect valid public module IDs (extracted API modules + `library` + shipped
 * `*Renderer.ts` modules from the TypeScript program).
 *
 * @param {ApiAnalysis["index"]} index
 * @param {tsc.Program} program
 * @param {string} srcDir
 */
function buildValidModuleIds(index, program, srcDir) {
	const valid = new Set(index.moduleIds);
	valid.add("ui5/misc/util/library");
	for (const file of program.getSourceFileNames()) {
		if (!file.endsWith("Renderer.ts")) continue;
		const rel = relative(srcDir, file).replaceAll(sep, "/");
		if (!rel.startsWith("..")) {
			valid.add(`ui5/misc/util/${rel.replace(/\.ts$/, "")}`);
		}
	}
	return valid;
}

/**
 * Validate active Markdown documentation against an extracted API model.
 *
 * @param {ApiAnalysis} api
 */
export function checkDocsSymbols(api) {
	const { rootDir, srcDir, model, program, index } = api;
	const validModuleIds = buildValidModuleIds(index, program, srcDir);
	const internalModuleIds = new Set(
		[...INTERNAL_SRC_PATHS].map((p) => `ui5/misc/util/${p.replace(/\.ts$/, "")}`),
	);
	/** @type {Set<string>} */
	const moduleDirs = new Set();
	for (const id of index.moduleIds) {
		const parts = id.split("/");
		for (let i = 3; i < parts.length; i++) {
			moduleDirs.add(parts.slice(0, i).join("/"));
		}
	}

	const files = collectActiveDocs(rootDir);
	/** @type {string[]} */
	const errors = [];

	for (const rel of files) {
		const text = readFileSync(resolve(rootDir, rel), "utf8");
		checkModulePaths(rel, text, validModuleIds, internalModuleIds, moduleDirs, errors);
		checkProseSymbols(rel, stripFencedBlocks(text), api, errors);
	}

	checkDocInventory(model, rootDir, errors);
	checkRecipeIndexes(files, rootDir, errors);

	return { ok: errors.length === 0, errors, filesScanned: files.length };
}

function main() {
	const extracted = extractApiWithProgram();
	using _program = extracted.program;
	const result = checkDocsSymbols(analyzeApi(extracted));
	if (!result.ok) {
		for (const err of result.errors) {
			console.error(`ERROR: ${err}`);
		}
		process.exitCode = 1;
		return;
	}
	console.log(`check-docs-symbols: OK (${result.filesScanned} active Markdown files checked)`);
}

if (import.meta.main) {
	main();
}
