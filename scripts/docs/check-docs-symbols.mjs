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
import ts from "typescript";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import { buildApiIndex, collectInternalNames } from "./check-api.mjs";
import { extractApiWithProgram } from "./extract-api.mjs";
import { readJSDocInfo } from "./metadata-reader.mjs";

const DEFAULT_ROOT = resolve(import.meta.dirname, "../..");

// File extensions / filename segments that should never be mistaken for
// `Symbol.member` references (e.g. `Accent.ts`, `ScannerInput.qunit.ts`).
const FILE_SEGMENTS = new Set([
	"controller",
	"css",
	"d",
	"gen",
	"js",
	"json",
	"less",
	"md",
	"mjs",
	"mts",
	"properties",
	"qunit",
	"ts",
	"view",
	"xml",
]);

// Docs that intentionally describe internal implementation helpers or file layout.
const INTERNAL_DOCS_ALLOWED = [
	/^docs\/architecture\//,
	/^docs\/getting-started\/extraction-guide\.md$/,
];

const MODULE_PATH_RE = /\bui5\/misc\/util\/([A-Za-z0-9_/-]+)/g;
const INLINE_CODE_RE = /`([^`\r\n]+)`/g;
const SYMBOL_MEMBER_RE = /\b([A-Z][A-Za-z0-9_]*)[.#]([A-Za-z_][A-Za-z0-9_]*)\b/g;
const IDENTIFIER_RE = /\b([A-Z][A-Za-z0-9_]*)\b/g;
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

/** @param {ts.Symbol} propSym */
function isPublicTsMember(propSym) {
	if (propSym.name.startsWith("_")) return false;
	const decl = propSym.valueDeclaration ?? propSym.declarations?.[0];
	if (!decl) return true;
	const mods = ts.canHaveModifiers(decl) ? ts.getModifiers(decl) : undefined;
	if (
		mods?.some(
			(m) => m.kind === ts.SyntaxKind.PrivateKeyword || m.kind === ts.SyntaxKind.ProtectedKeyword,
		)
	) {
		return false;
	}
	return !readJSDocInfo(decl).internal;
}

/**
 * Build two TypeScript-level member maps directly from `@openui5/types` and
 * library sources:
 * - `publicTsMembers`: public instance + static properties/methods (covers
 *   inherited UI5 `Control`/`Element`/`InputBase` APIs without a hardcoded list)
 * - `allTsMembers`: includes `@internal` members for architecture docs
 *
 * @param {ts.Program} program
 * @param {string[]} publicFiles
 */
function buildTsMemberMaps(program, publicFiles) {
	const checker = program.getTypeChecker();
	/** @type {Map<string, Set<string>>} */
	const publicTsMembers = new Map();
	/** @type {Map<string, Set<string>>} */
	const allTsMembers = new Map();

	/** @param {string} name @param {ts.Type} type */
	const recordProps = (name, type) => {
		const pubSet = publicTsMembers.get(name) ?? new Set();
		const allSet = allTsMembers.get(name) ?? new Set();
		for (const prop of type.getProperties()) {
			allSet.add(prop.name);
			if (isPublicTsMember(prop)) pubSet.add(prop.name);
		}
		publicTsMembers.set(name, pubSet);
		allTsMembers.set(name, allSet);
	};

	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		for (const stmt of sf.statements) {
			if (
				(ts.isClassDeclaration(stmt) ||
					ts.isInterfaceDeclaration(stmt) ||
					ts.isEnumDeclaration(stmt)) &&
				stmt.name
			) {
				recordProps(stmt.name.text, checker.getTypeAtLocation(stmt));
				if (ts.isClassDeclaration(stmt)) {
					const sym = checker.getSymbolAtLocation(stmt.name);
					if (sym) recordProps(stmt.name.text, checker.getTypeOfSymbolAtLocation(sym, stmt));
				}
			} else if (ts.isVariableStatement(stmt)) {
				for (const decl of stmt.declarationList.declarations) {
					if (ts.isIdentifier(decl.name)) {
						recordProps(decl.name.text, checker.getTypeAtLocation(decl.initializer ?? decl));
					}
				}
			}
		}
	}

	return { publicTsMembers, allTsMembers };
}

/**
 * Validate `ui5/misc/util/...` module paths in a single Markdown file.
 *
 * @param {string} rel
 * @param {string} text
 * @param {string} rootDir
 * @param {Set<string>} moduleIds
 * @param {Set<string>} internalModuleIds
 * @param {Set<string>} moduleDirs
 * @param {string[]} errors
 */
function checkModulePaths(rel, text, rootDir, moduleIds, internalModuleIds, moduleDirs, errors) {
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

			const cleanTail = tail.replace(/\/$/, "");
			const fullId = `ui5/misc/util/${cleanTail}`;
			if (moduleIds.has(fullId) || fullId === "ui5/misc/util/library" || moduleDirs.has(fullId)) {
				continue;
			}
			// Shipped control Renderers are excluded from api-model.json but are valid UI5 modules.
			if (
				cleanTail.endsWith("Renderer") &&
				existsSync(resolve(rootDir, `packages/lib/src/${cleanTail}.ts`))
			) {
				continue;
			}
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
 * @param {{ publicTsMembers: Map<string, Set<string>>, allTsMembers: Map<string, Set<string>> }} tsMaps
 */
function hasSymbolMember(owner, member, allowInternal, index, tsMaps) {
	const syms = index.symbolsByName.get(owner);
	if (!syms) return true;
	if (syms.some((s) => s.external)) return true;
	if (syms.some((s) => index.symbolMembers.get(s.fqn)?.has(member))) return true;
	const memberMap = allowInternal ? tsMaps.allTsMembers : tsMaps.publicTsMembers;
	return Boolean(memberMap.get(owner)?.has(member));
}

/**
 * @param {string} rel
 * @param {number} lineNum
 * @param {string} snippet
 * @param {boolean} allowInternal
 * @param {ReturnType<typeof buildApiIndex>} index
 * @param {{ publicTsMembers: Map<string, Set<string>>, allTsMembers: Map<string, Set<string>> }} tsMaps
 * @param {Set<string>} internalNames
 * @param {string[]} errors
 */
function checkSnippetSymbols(
	rel,
	lineNum,
	snippet,
	allowInternal,
	index,
	tsMaps,
	internalNames,
	errors,
) {
	if (snippet.includes("/")) return;
	// Skip dot-qualified UI5 framework FQNs (`sap.ui.core.TextAlign`) and
	// `sap/base/Log` logger component names (`ui5.misc.util.gridvis.StateText`).
	const isDottedFqn = /^(?:sap|ui5\.misc\.util)\./.test(snippet);
	if (!allowInternal && !isDottedFqn) {
		for (const idMatch of snippet.matchAll(IDENTIFIER_RE)) {
			const ident = idMatch[1] ?? "";
			if (internalNames.has(ident) && !index.symbolsByName.has(ident)) {
				errors.push(`${rel}:${lineNum}: consumer doc references \`@internal\` symbol \`${ident}\``);
				return;
			}
		}
	}
	for (const symMatch of snippet.matchAll(SYMBOL_MEMBER_RE)) {
		const owner = symMatch[1] ?? "";
		const member = symMatch[2] ?? "";
		if (FILE_SEGMENTS.has(member)) continue;
		if (!hasSymbolMember(owner, member, allowInternal, index, tsMaps)) {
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
 * @param {{ publicTsMembers: Map<string, Set<string>>, allTsMembers: Map<string, Set<string>> }} tsMaps
 * @param {Set<string>} internalNames
 * @param {string[]} errors
 */
function checkProseSymbols(rel, proseLines, index, tsMaps, internalNames, errors) {
	const allowInternal = allowsInternalRefs(rel);
	for (let i = 0; i < proseLines.length; i++) {
		const line = proseLines[i];
		if (!line.includes("`")) continue;
		for (const codeMatch of line.matchAll(INLINE_CODE_RE)) {
			checkSnippetSymbols(
				rel,
				i + 1,
				codeMatch[1] ?? "",
				allowInternal,
				index,
				tsMaps,
				internalNames,
				errors,
			);
		}
	}
}

/** @param {string} content @param {string} name */
function containsWord(content, name) {
	return new RegExp(`\\b${name}\\b`).test(content);
}

/** @param {string} content @param {string} ctrl */
function containsControlRef(content, ctrl) {
	if (containsWord(content, ctrl)) return true;
	const slug = ctrl.toLowerCase();
	const lower = content.toLowerCase();
	return lower.includes(`/${slug}.md`) || lower.includes(`gridvis/${slug}`);
}

/** @param {string} content @param {string} group */
function containsGroupRef(content, group) {
	const kebab = group.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
	const lower = content.toLowerCase();
	return (
		lower.includes(`\`${group.toLowerCase()}\``) ||
		lower.includes(`/${kebab}.md`) ||
		lower.includes(`/${group.toLowerCase()}/`) ||
		lower.includes(`\`${kebab}\``)
	);
}

/**
 * Verify every public control and module group is listed in top-level READMEs
 * (`README.md`, `docs/README.md`, `packages/lib/README.md`) and every `gridvis`
 * control is listed in `docs/controls/README.md`.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {string} rootDir
 * @param {string[]} errors
 */
function checkDocInventory(model, rootDir, errors) {
	const targets = ["README.md", "docs/README.md", "packages/lib/README.md"];
	const controls = model.modules
		.flatMap((m) => m.symbols)
		.filter((s) => s.kind === "control")
		.map((s) => s.name);
	const gridvisControls = model.modules
		.filter((m) => m.moduleGroup.startsWith("gridvis/"))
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

	for (const rel of targets) {
		const full = resolve(rootDir, rel);
		if (!existsSync(full)) continue;
		const content = readFileSync(full, "utf8");
		for (const ctrl of controls) {
			if (!containsControlRef(content, ctrl)) {
				errors.push(`${rel}: missing public control \`${ctrl}\` from overview inventory`);
			}
		}
		for (const group of groups) {
			if (!containsGroupRef(content, group)) {
				errors.push(`${rel}: missing public module group \`${group}\` from overview inventory`);
			}
		}
	}

	const controlsReadme = resolve(rootDir, "docs/controls/README.md");
	if (existsSync(controlsReadme)) {
		const content = readFileSync(controlsReadme, "utf8");
		for (const ctrl of gridvisControls) {
			if (!containsWord(content, ctrl)) {
				errors.push(
					`docs/controls/README.md: missing gridvis control \`${ctrl}\` from controls overview`,
				);
			}
		}
	}
}

/**
 * Validate active Markdown documentation against an extracted API model.
 *
 * @param {{
 *   rootDir?: string,
 *   model?: ReturnType<typeof extractApiWithProgram>["model"],
 *   program?: ts.Program,
 *   publicFiles?: string[],
 *   internalNames?: Set<string>,
 * }} [options]
 */
export function checkDocsSymbols(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	let model = options.model;
	let program = options.program;
	let publicFiles = options.publicFiles;
	if (!model || !program || !publicFiles) {
		const extracted = extractApiWithProgram({ rootDir });
		model = model ?? extracted.model;
		program = program ?? extracted.program;
		publicFiles = publicFiles ?? extracted.publicFiles;
	}
	const internalNames = options.internalNames ?? collectInternalNames(program, publicFiles);

	const index = buildApiIndex(model);
	const tsMaps = buildTsMemberMaps(program, publicFiles);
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
		checkModulePaths(rel, text, rootDir, index.moduleIds, internalModuleIds, moduleDirs, errors);
		checkProseSymbols(rel, stripFencedBlocks(text), index, tsMaps, internalNames, errors);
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
