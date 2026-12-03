#!/usr/bin/env node
// CI gate: validates that active Markdown documentation stays aligned with the
// extracted public API model (`api-model.json`):
//   1. `ui5/misc/util/...` module paths resolve to real public modules
//   2. Backticked `KnownSymbol.member` / `KnownSymbol#member` references exist
//   3. Consumer docs do not leak `@internal` symbols or internal helper modules
//   4. Every public control and module group is listed in top-level READMEs
//
// Usage: node scripts/docs/check-docs-symbols.mjs

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import { analyzePublicSources, buildApiIndex } from "./check-api.mjs";
import { extractApiWithProgram } from "./extract-api.mjs";

const DEFAULT_ROOT = resolve(import.meta.dirname, "../..");

// Docs that intentionally describe internal implementation helpers or file layout.
const INTERNAL_DOCS_ALLOWED = [
	/^docs\/architecture\//,
	/^docs\/getting-started\/extraction-guide\.md$/,
];

const MODULE_PATH_RE = /\bui5\/misc\/util\/([A-Za-z0-9_/-]+)/g;
const INLINE_CODE_RE = /`([^`\r\n]+)`/g;
const SYMBOL_MEMBER_RE = /\b([A-Z][A-Za-z0-9_]*)[.#]([A-Za-z_][A-Za-z0-9_]*)\b/g;
const IDENTIFIER_RE = /\b([A-Z][A-Za-z0-9_]*)\b/g;
const BARE_FILENAME_RE =
	/^[A-Za-z0-9_.-]+\.(?:[cm]?[jt]sx?|d\.ts|json|md|less|css|xml|html|ya?ml|properties|svg|png|txt|sh)$/i;
const PATH_LIKE_RE = /^(?:\.{0,2}\/)?[A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+$/;
const NON_MODULE_PREFIXES = ["themes/", "i18n/", "messagebundle"];

/** @param {string} p */
function toPosix(p) {
	return p.replaceAll("\\", "/");
}

/** @param {string} dir @param {string} rootDir @param {string[]} out */
function walkMarkdown(dir, rootDir, out) {
	if (!existsSync(dir)) return;
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = resolve(dir, entry.name);
		const rel = toPosix(relative(rootDir, full));
		if (entry.isDirectory()) {
			if (rel === "docs/archive" || rel.startsWith("docs/archive/")) continue;
			walkMarkdown(full, rootDir, out);
		} else if (entry.name.endsWith(".md")) {
			out.push(rel);
		}
	}
}

/** @param {string} rootDir */
function collectActiveDocs(rootDir) {
	/** @type {string[]} */
	const files = [];
	for (const top of ["README.md", "packages/lib/README.md"]) {
		if (existsSync(resolve(rootDir, top))) files.push(top);
	}
	walkMarkdown(resolve(rootDir, "docs"), rootDir, files);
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
					errors.push(`${rel}:${i + 1}: consumer doc references internal module \`${fullId}\``);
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
 * @param {ReturnType<typeof buildApiIndex>} index
 * @param {ReturnType<typeof analyzePublicSources>} analysis
 */
function hasSymbolMember(owner, member, allowInternal, index, analysis) {
	const syms = index.symbolsByName.get(owner);
	if (!syms) return true;
	if (syms.some((s) => s.external)) return true;
	if (syms.some((s) => index.symbolMembers.get(s.fqn)?.has(member))) return true;
	const memberMap = allowInternal ? analysis.allTsMembers : analysis.publicTsMembers;
	return Boolean(memberMap.get(owner)?.has(member));
}

/**
 * @param {string} rel
 * @param {number} lineNum
 * @param {string} snippet
 * @param {boolean} allowInternal
 * @param {ReturnType<typeof buildApiIndex>} index
 * @param {ReturnType<typeof analyzePublicSources>} analysis
 * @param {string[]} errors
 */
function checkSnippetSymbols(rel, lineNum, snippet, allowInternal, index, analysis, errors) {
	const trimmed = snippet.trim();
	if (BARE_FILENAME_RE.test(trimmed) || PATH_LIKE_RE.test(trimmed)) return;

	// Skip dot-qualified UI5 framework FQNs (`sap.ui.core.TextAlign`) and
	// `sap/base/Log` logger component names (`ui5.misc.util.gridvis.StateText`).
	const isDottedFqn = /^(?:sap|ui5\.misc\.util)\./.test(trimmed);
	if (!allowInternal && !isDottedFqn) {
		for (const idMatch of trimmed.matchAll(IDENTIFIER_RE)) {
			const ident = idMatch[1] ?? "";
			if (analysis.internalNames.has(ident) && !index.symbolsByName.has(ident)) {
				errors.push(`${rel}:${lineNum}: consumer doc references \`@internal\` symbol \`${ident}\``);
			}
		}
	}

	for (const symMatch of trimmed.matchAll(SYMBOL_MEMBER_RE)) {
		const owner = symMatch[1] ?? "";
		const member = symMatch[2] ?? "";
		if (!hasSymbolMember(owner, member, allowInternal, index, analysis)) {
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
 * @param {ReturnType<typeof buildApiIndex>} index
 * @param {ReturnType<typeof analyzePublicSources>} analysis
 * @param {string[]} errors
 */
function checkProseSymbols(rel, proseLines, index, analysis, errors) {
	const allowInternal = allowsInternalRefs(rel);
	for (let i = 0; i < proseLines.length; i++) {
		const line = proseLines[i];
		if (!line.includes("`")) continue;
		for (const codeMatch of line.matchAll(INLINE_CODE_RE)) {
			checkSnippetSymbols(rel, i + 1, codeMatch[1] ?? "", allowInternal, index, analysis, errors);
		}
	}
}

/** @param {string} content @param {string} name */
function containsWord(content, name) {
	return new RegExp(`\\b${name}\\b`).test(content);
}

/** @param {string} content @param {string} group */
function containsGroupRef(content, group) {
	const kebab = group.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
	const lower = content.toLowerCase();
	return lower.includes(`\`${group.toLowerCase()}\``) || lower.includes(`/${kebab}.md`);
}

/**
 * Verify every public control and module group is listed in `docs/README.md`
 * and `packages/lib/README.md`.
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
				.filter((g) => g !== "library" && g !== "gridvis" && !g.startsWith("gridvis/")),
		),
	];

	for (const rel of ["docs/README.md", "packages/lib/README.md"]) {
		const full = resolve(rootDir, rel);
		if (!existsSync(full)) continue;
		const content = readFileSync(full, "utf8");
		for (const ctrl of controls) {
			if (!containsWord(content, ctrl)) {
				errors.push(`${rel}: missing public control \`${ctrl}\` from overview inventory`);
			}
		}
		for (const group of groups) {
			if (!containsGroupRef(content, group)) {
				errors.push(`${rel}: missing public module group \`${group}\` from overview inventory`);
			}
		}
	}
}

/**
 * Collect valid public module IDs (extracted API modules + `library` + shipped
 * `*Renderer.ts` modules from the TypeScript program).
 *
 * @param {ReturnType<typeof buildApiIndex>} index
 * @param {import("typescript").Program} program
 * @param {string} srcDir
 */
function buildValidModuleIds(index, program, srcDir) {
	const valid = new Set(index.moduleIds);
	valid.add("ui5/misc/util/library");
	for (const sf of program.getSourceFiles()) {
		if (sf.isDeclarationFile || !sf.fileName.endsWith("Renderer.ts")) continue;
		const rel = toPosix(relative(srcDir, sf.fileName));
		if (!rel.startsWith("..")) {
			valid.add(`ui5/misc/util/${rel.replace(/\.ts$/, "")}`);
		}
	}
	return valid;
}

/**
 * Validate active Markdown documentation against an extracted API model.
 *
 * @param {{
 *   rootDir?: string,
 *   model?: ReturnType<typeof extractApiWithProgram>["model"],
 *   program?: import("typescript").Program,
 *   publicFiles?: string[],
 *   index?: ReturnType<typeof buildApiIndex>,
 *   analysis?: ReturnType<typeof analyzePublicSources>,
 * }} [options]
 */
export function checkDocsSymbols(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	let model = options.model;
	let program = options.program;
	let publicFiles = options.publicFiles;
	let srcDir = resolve(rootDir, "packages/lib/src");
	if (!model || !program || !publicFiles) {
		const extracted = extractApiWithProgram({ rootDir });
		model = model ?? extracted.model;
		program = program ?? extracted.program;
		publicFiles = publicFiles ?? extracted.publicFiles;
		srcDir = extracted.srcDir;
	}

	const index = options.index ?? buildApiIndex(model);
	const analysis = options.analysis ?? analyzePublicSources(program, publicFiles, srcDir);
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
		checkProseSymbols(rel, stripFencedBlocks(text), index, analysis, errors);
	}

	checkDocInventory(model, rootDir, errors);

	return { ok: errors.length === 0, errors, filesScanned: files.length };
}

function main() {
	const result = checkDocsSymbols();
	if (!result.ok) {
		for (const err of result.errors) {
			console.error(`ERROR: ${err}`);
		}
		process.exit(1);
	}
	console.log(`check-docs-symbols: OK (${result.filesScanned} active Markdown files checked)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main();
}
