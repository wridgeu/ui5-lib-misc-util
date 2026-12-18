#!/usr/bin/env node
// CI gate: validates public API conventions, `@since` coverage, JSDoc `{@link}`
// targets, `@internal` boundary hygiene, and `library.ts` manifest parity in a
// single TypeScript compilation pass. Pass `--with-docs` to also run the active
// Markdown docs symbol/path checks using the same TS program.
//
// Usage: node scripts/docs/check-api.mjs [--with-docs]

import { relative, resolve, sep } from "node:path";
import * as ts from "typescript/ast";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import { collectIndirectExportNames } from "../typescript.mjs";
import { checkSince } from "./check-since.mjs";
import { extractApiWithProgram } from "./extract-api.mjs";
import { readLinkText } from "./metadata-reader.mjs";
import {
	analyzePublicSources,
	buildApiIndex,
	hasInternalTag,
	isPrivateMember,
	isPublicTsMember,
	recordStatementNames,
} from "./api-analysis.mjs";
import { checkDocsSymbols } from "./check-docs-symbols.mjs";
import { checkSnippets } from "./check-snippets.mjs";

/** @import * as tsc from "typescript/sync" */

const ALLOWED_TS_ENUMS = new Set(["Rotation"]);
const HUNGARIAN_INTERFACE_RE = /^I[A-Z]/;

/** @param {ts.Node} node */
function hasNamespaceTag(node) {
	return ts.getJSDocTags(node).some((t) => t.tagName.text === "namespace");
}

/** @param {ts.Statement} stmt @param {Set<string>} indirectExports */
function isPublicStatement(stmt, indirectExports) {
	if (ts.canHaveModifiers(stmt) && stmt.modifiers?.some(ts.isExportKeyword)) return true;
	if (!ts.isDeclarationStatement(stmt)) return false;
	const name = ts.getNameOfDeclaration(stmt);
	return name !== undefined && ts.isIdentifier(name) && indirectExports.has(name.text);
}

/** @param {ts.SourceFile} sf */
function collectFileImports(sf) {
	/** @type {Set<string>} */
	const imports = new Set();
	for (const stmt of sf.statements) {
		if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
		const clause = stmt.importClause;
		if (!clause) continue;
		if (clause.name) imports.add(clause.name.text);
		if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
			for (const el of clause.namedBindings.elements) imports.add(el.name.text);
		} else if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
			imports.add(clause.namedBindings.name.text);
		}
	}
	return imports;
}

/** @param {ts.SourceFile} sf */
function collectFileTopLevelDecls(sf) {
	/** @type {Set<string>} */
	const names = new Set();
	for (const stmt of sf.statements) recordStatementNames(stmt, names);
	return names;
}

/** @param {string} rawTarget */
function parseLinkTarget(rawTarget) {
	const cleaned = rawTarget.trim().split(/[\s|]/)[0] ?? "";
	return cleaned.replace(/<[^>]*>/g, "").replace(/\(\)$/, "");
}

/**
 * Extract `{@link}` targets from a TypeScript JSDoc comment node list using
 * native `ts.JSDocLink*` AST nodes (ignoring detached comments and `@example`).
 *
 * @param {string | ts.NodeArray<ts.JSDocComment> | undefined} comment
 * @param {ts.SourceFile} sf
 * @param {Array<{ target: string, line: number }>} out
 */
function collectLinksFromComment(comment, sf, out) {
	if (!comment || typeof comment === "string") return;
	for (const part of comment) {
		if (!ts.isJSDocLink(part) && !ts.isJSDocLinkCode(part) && !ts.isJSDocLinkPlain(part))
			continue;
		const raw = readLinkText(part).replace(/^\{@link(?:code|plain)?\s*|\}$/g, "");
		const target = parseLinkTarget(raw);
		if (!target) continue;
		const line = sf.getLineAndCharacterOfPosition(part.getStart(sf)).line + 1;
		out.push({ target, line });
	}
}

/** @param {ts.Node} node @param {ts.SourceFile} sf */
function extractJsDocLinkTargets(node, sf) {
	/** @type {Array<{ target: string, line: number }>} */
	const results = [];
	for (const entry of ts.getJSDocCommentsAndTags(node)) {
		if (ts.isJSDoc(entry)) {
			collectLinksFromComment(entry.comment, sf, results);
			for (const tag of entry.tags ?? []) {
				if (tag.tagName.text === "example") continue;
				collectLinksFromComment(tag.comment, sf, results);
			}
		} else if (entry.tagName.text !== "example") {
			collectLinksFromComment(entry.comment, sf, results);
		}
	}
	return results;
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.Node | null} ownerNode
 * @param {string} memberName
 */
function typeHasPublicMember(checker, ownerNode, memberName) {
	if (!ownerNode) return false;
	const type = checker.getTypeAtLocation(ownerNode);
	if (isPublicTsMember(type.getProperty(memberName))) return true;
	if (ts.isClassDeclaration(ownerNode)) {
		const sym = checker.getSymbolAtLocation(ownerNode.name ?? ownerNode);
		if (sym) {
			const staticType = checker.getTypeOfSymbolAtLocation(sym, ownerNode);
			if (isPublicTsMember(staticType.getProperty(memberName))) return true;
		}
	}
	return false;
}

/** @param {string} target */
function isExternalLinkTarget(target) {
	return (
		/^https?:\/\//.test(target) ||
		target.startsWith("sap.") ||
		target.startsWith("module:sap/") ||
		target.startsWith("jQuery")
	);
}

/** @param {string} target @param {ReturnType<typeof buildApiIndex>} index */
function validateModuleLink(target, index) {
	const modId = target.slice("module:".length);
	if (index.moduleIds.has(modId)) return null;
	const relSrc = `${modId.replace(/^ui5\/misc\/util\//, "")}.ts`;
	if (INTERNAL_SRC_PATHS.has(relSrc)) {
		return `public JSDoc \`{@link ${target}}\` references internal module \`${modId}\``;
	}
	return `unresolved module link \`{@link ${target}}\``;
}

/**
 * @param {string} target
 * @param {number} sepIdx
 * @param {{
 *   checker: tsc.Checker,
 *   fileImports: Set<string>,
 *   index: ReturnType<typeof buildApiIndex>,
 *   declBySymbolName: Map<string, ts.Node[]>,
 * }} ctx
 */
function validateQualifiedLink(target, sepIdx, ctx) {
	const owner = target.slice(0, sepIdx);
	const member = target.slice(sepIdx + 1);
	const fqnSym = ctx.index.symbolsByFqn.get(owner);
	const syms = fqnSym ? [fqnSym] : ctx.index.symbolsByName.get(owner);
	if (!syms) {
		return ctx.fileImports.has(owner)
			? null
			: `unresolved symbol \`${owner}\` in \`{@link ${target}}\``;
	}
	const hasInModel = syms.some((s) => ctx.index.symbolMembers.get(s.fqn)?.has(member));
	const declKey = fqnSym ? fqnSym.name : owner;
	const decls = ctx.declBySymbolName.get(declKey) ?? [];
	if (hasInModel || decls.some((d) => typeHasPublicMember(ctx.checker, d, member))) return null;
	return `unresolved member \`${member}\` on \`${owner}\` in \`{@link ${target}}\``;
}

/** @param {string} target @param {Parameters<typeof validateLinkTarget>[1]} ctx */
function isKnownBareTarget(target, ctx) {
	return (
		ctx.index.symbolsByName.has(target) ||
		ctx.index.settingsTypes.has(target) ||
		ctx.fileImports.has(target) ||
		ctx.fileDecls.has(target) ||
		typeHasPublicMember(ctx.checker, ctx.ownerNode, target)
	);
}

/**
 * @param {string} target
 * @param {{
 *   checker: tsc.Checker,
 *   ownerNode: ts.Node | null,
 *   fileImports: Set<string>,
 *   fileDecls: Set<string>,
 *   index: ReturnType<typeof buildApiIndex>,
 *   internalNames: Set<string>,
 *   declBySymbolName: Map<string, ts.Node[]>,
 * }} ctx
 * @returns {string | null} Error message or `null` if valid.
 */
function validateLinkTarget(target, ctx) {
	if (isExternalLinkTarget(target)) return null;
	if (target.startsWith("module:")) return validateModuleLink(target, ctx.index);

	const rootName = target.replace(/^#/, "").split(/[#.]/)[0] ?? "";
	if (rootName && ctx.internalNames.has(rootName) && !ctx.index.symbolsByName.has(rootName)) {
		return `public JSDoc \`{@link ${target}}\` references \`@internal\` symbol or module \`${rootName}\``;
	}

	if (target.startsWith("#")) {
		return typeHasPublicMember(ctx.checker, ctx.ownerNode, target.slice(1))
			? null
			: `unresolved local member \`{@link ${target}}\``;
	}

	if (ctx.index.symbolsByFqn.has(target)) return null;

	const sepIdx = Math.max(target.lastIndexOf("#"), target.lastIndexOf("."));
	if (sepIdx !== -1) return validateQualifiedLink(target, sepIdx, ctx);

	return isKnownBareTarget(target, ctx) ? null : `unresolved JSDoc \`{@link ${target}}\``;
}

/** @param {ts.ObjectLiteralExpression} obj @param {(node: ts.Node) => void} visit */
function walkObjectLiteralProps(obj, visit) {
	for (const prop of obj.properties) {
		if (!ts.isPropertyAssignment(prop)) continue;
		visit(prop);
		if (ts.isObjectLiteralExpression(prop.initializer)) {
			walkObjectLiteralProps(prop.initializer, visit);
		}
	}
}

/** @param {ts.ClassElement | ts.TypeElement} member @param {ts.ClassDeclaration | ts.InterfaceDeclaration} stmt @param {(node: ts.Node, owner: ts.Node | null) => void} checkNode */
function checkContainerMember(member, stmt, checkNode) {
	if (isPrivateMember(member) || hasInternalTag(member)) return;
	checkNode(member, stmt);
	if (
		ts.isPropertyDeclaration(member) &&
		member.name.getText() === "metadata" &&
		member.initializer &&
		ts.isObjectLiteralExpression(member.initializer)
	) {
		walkObjectLiteralProps(member.initializer, (n) => checkNode(n, stmt));
	}
}

/** @param {ts.Statement} stmt @param {(node: ts.Node, owner: ts.Node | null) => void} checkNode */
function checkStatementChildren(stmt, checkNode) {
	if (ts.isClassDeclaration(stmt) || ts.isInterfaceDeclaration(stmt)) {
		for (const member of stmt.members) checkContainerMember(member, stmt, checkNode);
	} else if (ts.isEnumDeclaration(stmt)) {
		for (const member of stmt.members) {
			if (!hasInternalTag(member)) checkNode(member, stmt);
		}
	} else if (ts.isTypeAliasDeclaration(stmt) && ts.isTypeLiteralNode(stmt.type)) {
		for (const member of stmt.type.members) {
			if (!hasInternalTag(member)) checkNode(member, stmt);
		}
	}
}

/**
 * Validate all `{@link}` tags in public JSDoc comments across `packages/lib/src`.
 *
 * @param {tsc.Program} program
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {string[]} publicFiles
 * @param {string} rootDir
 * @param {{ index?: ReturnType<typeof buildApiIndex>, analysis?: ReturnType<typeof analyzePublicSources> }} [shared]
 */
export function checkJsDocLinks(program, model, publicFiles, rootDir, shared = {}) {
	const checker = program.getProject().checker;
	const index = shared.index ?? buildApiIndex(model);
	const analysis =
		shared.analysis ??
		analyzePublicSources(program, publicFiles, resolve(rootDir, "packages/lib/src"));
	/** @type {string[]} */
	const errors = [];
	let linksChecked = 0;

	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		const rel = relative(rootDir, filePath).replaceAll(sep, "/");
		const fileImports = collectFileImports(sf);
		const fileDecls = collectFileTopLevelDecls(sf);
		const indirectExports = collectIndirectExportNames(sf.statements);

		/** @param {ts.Node} node @param {ts.Node | null} ownerNode */
		const checkNode = (node, ownerNode) => {
			for (const { target, line } of extractJsDocLinkTargets(node, sf)) {
				linksChecked += 1;
				const err = validateLinkTarget(target, {
					checker,
					ownerNode,
					fileImports,
					fileDecls,
					index,
					internalNames: analysis.internalNames,
					declBySymbolName: analysis.declBySymbolName,
				});
				if (err) errors.push(`${rel}:${line}: ${err}`);
			}
		};

		for (const stmt of sf.statements) {
			if (!isPublicStatement(stmt, indirectExports) || hasInternalTag(stmt)) continue;
			const isContainer = ts.isClassDeclaration(stmt) || ts.isInterfaceDeclaration(stmt);
			checkNode(stmt, isContainer ? stmt : null);
			checkStatementChildren(stmt, checkNode);
		}
	}

	return { ok: errors.length === 0, errors, linksChecked };
}

/**
 * @param {ts.Statement} stmt
 * @param {ts.SourceFile} sf
 * @param {string} rel
 * @param {Set<string>} indirectExports
 * @param {Set<string>} controlNames
 * @param {string[]} errors
 */
function checkStatementConventions(stmt, sf, rel, indirectExports, controlNames, errors) {
	if (hasInternalTag(stmt)) return;
	const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;

	// Check ALL TS `enum` declarations regardless of `export` modifier because
	// `enum X {}; export default X;` and non-exported enums still emit runtime
	// IIFEs that violate modern TypeScript's erasable-syntax direction.
	if (ts.isEnumDeclaration(stmt) && !ALLOWED_TS_ENUMS.has(stmt.name.text)) {
		errors.push(
			`${rel}:${line}: \`enum ${stmt.name.text}\` is disallowed; use \`as const\` + union type`,
		);
	}

	if (!isPublicStatement(stmt, indirectExports)) return;

	if (ts.isInterfaceDeclaration(stmt) && HUNGARIAN_INTERFACE_RE.test(stmt.name.text)) {
		errors.push(
			`${rel}:${line}: exported interface \`${stmt.name.text}\` must not use an \`I\` prefix`,
		);
	}
	if (
		ts.isClassDeclaration(stmt) &&
		controlNames.has(stmt.name?.text ?? "default") &&
		!hasNamespaceTag(stmt)
	) {
		errors.push(
			`${rel}:${line}: UI5 control/element \`${stmt.name?.text ?? "default"}\` is missing \`@namespace\` JSDoc tag`,
		);
	}
}

/**
 * Enforce TypeScript & UI5 public API conventions:
 * - No Hungarian `I`-prefix on exported interfaces (TypeScript team guideline)
 * - No TS `enum` outside `Rotation` (prefer `as const` + union types, aligned
 *   with TypeScript `erasableSyntaxOnly` and UI5 Babel transpilation)
 * - `@namespace` on UI5 controls/elements (retained for OpenUI5 1.127 backwards
 *   compatibility and `@ui5/ts-interface-generator`, even though newer UI5
 *   tooling no longer strictly requires it)
 *
 * @param {tsc.Program} program
 * @param {string[]} publicFiles
 * @param {string} rootDir
 * @param {ReturnType<typeof analyzePublicSources>} [prebuiltAnalysis]
 */
export function checkApiConventions(program, publicFiles, rootDir, prebuiltAnalysis) {
	const analysis =
		prebuiltAnalysis ??
		analyzePublicSources(program, publicFiles, resolve(rootDir, "packages/lib/src"));

	/** @type {string[]} */
	const errors = [];
	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		const rel = relative(rootDir, filePath).replaceAll(sep, "/");
		const indirectExports = collectIndirectExportNames(sf.statements);
		const controlNames = analysis.controlNamesByFile.get(filePath) ?? new Set();
		for (const stmt of sf.statements) {
			checkStatementConventions(stmt, sf, rel, indirectExports, controlNames, errors);
		}
	}

	return { ok: errors.length === 0, errors };
}

/**
 * @param {Set<string>} manifestSet
 * @param {Set<string>} discoveredSet
 * @param {string} label
 * @param {string[]} errors
 */
function diffManifestSet(manifestSet, discoveredSet, label, errors) {
	for (const fqn of manifestSet.difference(discoveredSet)) {
		errors.push(`library.ts lists ${label} "${fqn}" not found in public library sources`);
	}
	for (const fqn of discoveredSet.difference(manifestSet)) {
		errors.push(`Public ${label} "${fqn}" is missing from library.ts Lib.init ${label}s`);
	}
}

/**
 * Verify two-way parity between `library.ts` (`Lib.init` + `DataType.createType`
 * / `DataType.registerEnum` parsed from AST in `readLibraryManifest`) and the
 * public controls/elements discovered from source ASTs.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {{ controls: Set<string>, elements: Set<string>, index?: ReturnType<typeof buildApiIndex> }} discovered
 */
export function checkLibraryManifestParity(model, discovered) {
	/** @type {string[]} */
	const errors = [];
	const index = discovered.index ?? buildApiIndex(model);

	diffManifestSet(new Set(model.manifest.controls), discovered.controls, "control", errors);
	diffManifestSet(new Set(model.manifest.elements), discovered.elements, "element", errors);

	const manifestTypes = new Set(model.manifest.types);
	const registeredDataTypes = new Set(model.manifest.registeredDataTypes ?? []);
	for (const fqn of manifestTypes
		.difference(registeredDataTypes)
		.difference(index.symbolsByFqn)) {
		errors.push(
			`library.ts lists type "${fqn}" not exported in public API model or DataType.createType/registerEnum`,
		);
	}
	for (const fqn of registeredDataTypes.difference(manifestTypes)) {
		errors.push(`DataType "${fqn}" registered in library.ts is missing from Lib.init types`);
	}

	return { ok: errors.length === 0, errors };
}

/**
 * Run all API-surface checks in a single TypeScript compilation pass.
 *
 * @param {ReturnType<typeof extractApiWithProgram>} extracted
 */
export function checkApi(extracted) {
	const { model, program, publicFiles, rootDir, srcDir } = extracted;
	const index = buildApiIndex(model);
	const analysis = analyzePublicSources(program, publicFiles, srcDir);

	const sinceRes = checkSince(model);
	const linksRes = checkJsDocLinks(program, model, publicFiles, rootDir, { index, analysis });
	const convRes = checkApiConventions(program, publicFiles, rootDir, analysis);
	const manifestRes = checkLibraryManifestParity(model, {
		controls: analysis.controls,
		elements: analysis.elements,
		index,
	});

	const errors = [
		...sinceRes.errors,
		...linksRes.errors,
		...convRes.errors,
		...manifestRes.errors,
	];

	return {
		ok: errors.length === 0,
		errors,
		checkedCount: sinceRes.checkedCount,
		linksChecked: linksRes.linksChecked,
		moduleCount: model.modules.length,
		index,
		analysis,
	};
}

function main() {
	const withDocs = process.argv.includes("--with-docs");
	const extracted = extractApiWithProgram();
	using _program = extracted.program;
	const result = checkApi(extracted);
	const errors = [...result.errors];
	let docsScanned = 0;

	if (withDocs) {
		const docsRes = checkDocsSymbols(extracted, result);
		const snippetsRes = checkSnippets({ rootDir: extracted.rootDir });
		errors.push(...docsRes.errors, ...snippetsRes.errors);
		docsScanned = docsRes.filesScanned;
	}

	if (errors.length > 0) {
		for (const err of errors) {
			console.error(`ERROR: ${err}`);
		}
		process.exitCode = 1;
		return;
	}
	const docsSuffix = withDocs ? `, ${docsScanned} active Markdown files` : "";
	console.log(
		`check-api: OK (${result.checkedCount} public symbols, ${result.linksChecked} JSDoc links across ${result.moduleCount} modules${docsSuffix})`,
	);
}

if (import.meta.main) {
	main();
}
