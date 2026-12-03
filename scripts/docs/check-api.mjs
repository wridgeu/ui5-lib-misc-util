#!/usr/bin/env node
// CI gate: validates public API conventions, `@since` coverage, JSDoc `{@link}`
// targets, `@internal` boundary hygiene, and `library.ts` manifest parity in a
// single TypeScript compilation pass.
//
// Usage: node scripts/docs/check-api.mjs

import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import { checkSince } from "./check-since.mjs";
import { extractApiWithProgram } from "./extract-api.mjs";
import { readControlMetadata, readJSDocInfo } from "./metadata-reader.mjs";

const ALLOWED_TS_ENUMS = new Set(["Rotation"]);
const HUNGARIAN_INTERFACE_RE = /^I[A-Z]/;
const JSDOC_LINK_RE = /\{@link(?:code|plain)?\s+([^}]+)\}/g;
const DATA_TYPE_CREATE_RE = /DataType\.createType\(\s*["']([^"']+)["']/g;
const DATA_TYPE_REGISTER_ENUM_RE = /DataType\.registerEnum\(\s*["']([^"']+)["']/g;

/** @param {string} p */
function toPosix(p) {
	return p.replaceAll("\\", "/");
}

/** @param {ts.Node} node */
function isExported(node) {
	const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
	return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
}

/** @param {ts.Node} node */
function isPrivateMember(node) {
	const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
	if (mods?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword)) return true;
	if ("name" in node && node.name && ts.isIdentifier(/** @type {ts.Node} */ (node.name))) {
		return /** @type {ts.Identifier} */ (node.name).text.startsWith("_");
	}
	return false;
}

/** @param {ts.Node} node */
function hasInternalTag(node) {
	return readJSDocInfo(node).internal;
}

/** @param {ts.Node} node */
function hasNamespaceTag(node) {
	return ts.getJSDocTags(node).some((t) => t.tagName.text === "namespace");
}

/**
 * Collect names exported indirectly via `export default Name` or `export { Name }`.
 *
 * @param {ts.SourceFile} sf
 */
function collectIndirectExportNames(sf) {
	/** @type {Set<string>} */
	const names = new Set();
	for (const stmt of sf.statements) {
		if (ts.isExportAssignment(stmt) && ts.isIdentifier(stmt.expression)) {
			names.add(stmt.expression.text);
		} else if (
			ts.isExportDeclaration(stmt) &&
			stmt.exportClause &&
			ts.isNamedExports(stmt.exportClause)
		) {
			for (const el of stmt.exportClause.elements) {
				names.add((el.propertyName ?? el.name).text);
			}
		}
	}
	return names;
}

/** @param {ts.Statement} stmt @param {Set<string>} indirectExports */
function isPublicStatement(stmt, indirectExports) {
	if (isExported(stmt)) return true;
	if ("name" in stmt && stmt.name && ts.isIdentifier(/** @type {ts.Node} */ (stmt.name))) {
		return indirectExports.has(/** @type {ts.Identifier} */ (stmt.name).text);
	}
	return false;
}

/** @param {Record<string, any>} sym */
function collectSymbolMemberNames(sym) {
	/** @type {Set<string>} */
	const members = new Set();
	const namedGroups = [
		sym.members?.properties,
		sym.members?.methods,
		sym.ui5Metadata?.properties,
		sym.ui5Metadata?.aggregations,
		sym.ui5Metadata?.associations,
		sym.ui5Metadata?.events,
		sym.values,
	];
	for (const group of namedGroups) {
		for (const item of group ?? []) members.add(item.name);
	}
	for (const acc of sym.ui5Metadata?.generatedAccessors ?? []) members.add(acc);
	return members;
}

/**
 * Build fast lookup tables from an extracted API model.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 */
export function buildApiIndex(model) {
	/** @type {Set<string>} */
	const moduleIds = new Set();
	/** @type {Map<string, any[]>} */
	const symbolsByName = new Map();
	/** @type {Map<string, any>} */
	const symbolsByFqn = new Map();
	/** @type {Map<string, Set<string>>} */
	const symbolMembers = new Map();
	/** @type {Set<string>} */
	const settingsTypes = new Set();

	for (const mod of model.modules) {
		moduleIds.add(mod.id);
		for (const sym of mod.symbols) {
			const list = symbolsByName.get(sym.name) ?? [];
			list.push(sym);
			symbolsByName.set(sym.name, list);
			symbolsByFqn.set(sym.fqn, sym);
			symbolMembers.set(sym.fqn, collectSymbolMemberNames(sym));
			if (sym.ui5Metadata?.settingsType) {
				settingsTypes.add(sym.ui5Metadata.settingsType);
			}
		}
	}

	return { moduleIds, symbolsByName, symbolsByFqn, symbolMembers, settingsTypes };
}

/**
 * Collect `@internal`-tagged top-level symbol names and basenames of internal
 * helper modules so public JSDoc and Markdown docs cannot link to them.
 *
 * @param {ts.Program} program
 * @param {string[]} publicFiles
 */
export function collectInternalNames(program, publicFiles) {
	/** @type {Set<string>} */
	const internalSymbols = new Set();
	for (const rel of INTERNAL_SRC_PATHS) {
		const base = rel.split("/").pop()?.replace(/\.ts$/, "");
		if (base) internalSymbols.add(base);
	}
	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		for (const stmt of sf.statements) {
			if (!hasInternalTag(stmt)) continue;
			recordNamedStatement(stmt, internalSymbols);
		}
	}
	return internalSymbols;
}

/** @param {ts.Statement} stmt @param {Set<string>} out */
function recordNamedStatement(stmt, out) {
	if (
		(ts.isClassDeclaration(stmt) ||
			ts.isInterfaceDeclaration(stmt) ||
			ts.isTypeAliasDeclaration(stmt) ||
			ts.isFunctionDeclaration(stmt) ||
			ts.isEnumDeclaration(stmt)) &&
		stmt.name
	) {
		out.add(stmt.name.text);
	} else if (ts.isVariableStatement(stmt)) {
		for (const decl of stmt.declarationList.declarations) {
			if (ts.isIdentifier(decl.name)) out.add(decl.name.text);
		}
	}
}

/** @param {ts.SourceFile} sf */
function collectFileImports(sf) {
	/** @type {Map<string, string>} */
	const imports = new Map();
	for (const stmt of sf.statements) {
		if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
		const spec = stmt.moduleSpecifier.text;
		const clause = stmt.importClause;
		if (!clause) continue;
		if (clause.name) imports.set(clause.name.text, spec);
		if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
			for (const el of clause.namedBindings.elements) {
				imports.set(el.name.text, spec);
			}
		} else if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
			imports.set(clause.namedBindings.name.text, spec);
		}
	}
	return imports;
}

/** @param {ts.SourceFile} sf */
function collectFileTopLevelDecls(sf) {
	/** @type {Set<string>} */
	const names = new Set();
	for (const stmt of sf.statements) {
		recordNamedStatement(stmt, names);
	}
	return names;
}

/** @param {string} rawTarget */
function parseLinkTarget(rawTarget) {
	const cleaned = rawTarget.trim().split(/[\s|]/)[0] ?? "";
	return cleaned.replace(/<[^>]*>/g, "").replace(/\(\)$/, "");
}

/** @param {ts.Node} node @param {ts.SourceFile} sf */
function extractJsDocLinkTargets(node, sf) {
	const fullText = sf.getFullText();
	const ranges = ts.getLeadingCommentRanges(fullText, node.getFullStart()) ?? [];
	/** @type {Array<{ target: string, line: number }>} */
	const results = [];
	for (const range of ranges) {
		const comment = fullText.slice(range.pos, range.end);
		if (!comment.startsWith("/**")) continue;
		for (const match of comment.matchAll(JSDOC_LINK_RE)) {
			const target = parseLinkTarget(match[1] ?? "");
			if (!target) continue;
			const offset = range.pos + (match.index ?? 0);
			const line = sf.getLineAndCharacterOfPosition(offset).line + 1;
			results.push({ target, line });
		}
	}
	return results;
}

/** @param {ts.Symbol | undefined} propSym */
function isPublicTsProperty(propSym) {
	if (!propSym) return false;
	if (propSym.name.startsWith("_")) return false;
	const decl = propSym.valueDeclaration ?? propSym.declarations?.[0];
	if (!decl) return true;
	return !isPrivateMember(decl) && !hasInternalTag(decl);
}

/** @param {ts.TypeChecker} checker @param {ts.Node | null} ownerNode @param {string} memberName */
function typeHasPublicMember(checker, ownerNode, memberName) {
	if (!ownerNode) return false;
	const type = checker.getTypeAtLocation(ownerNode);
	if (isPublicTsProperty(type.getProperty(memberName))) return true;
	if (ts.isClassDeclaration(ownerNode)) {
		const sym = checker.getSymbolAtLocation(ownerNode.name ?? ownerNode);
		if (sym) {
			const staticType = checker.getTypeOfSymbolAtLocation(sym, ownerNode);
			if (isPublicTsProperty(staticType.getProperty(memberName))) return true;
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
 *   checker: ts.TypeChecker,
 *   fileImports: Map<string, string>,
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
 *   checker: ts.TypeChecker,
 *   ownerNode: ts.Node | null,
 *   fileImports: Map<string, string>,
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

/** @param {ts.Program} program @param {string[]} publicFiles */
function buildDeclBySymbolName(program, publicFiles) {
	/** @type {Map<string, ts.Node[]>} */
	const map = new Map();
	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		for (const stmt of sf.statements) {
			if (
				(ts.isClassDeclaration(stmt) ||
					ts.isInterfaceDeclaration(stmt) ||
					ts.isTypeAliasDeclaration(stmt) ||
					ts.isEnumDeclaration(stmt)) &&
				stmt.name
			) {
				const list = map.get(stmt.name.text) ?? [];
				list.push(stmt);
				map.set(stmt.name.text, list);
			}
		}
	}
	return map;
}

/**
 * Walk nested JSDoc-bearing nodes inside `static readonly metadata` so `{@link}`
 * tags on UI5 properties, aggregations, associations, events, and event params
 * are validated too.
 *
 * @param {ts.ObjectLiteralExpression} obj
 * @param {(node: ts.Node) => void} visit
 */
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

/**
 * Walk child declarations inside an exported statement (class/interface members,
 * enum members, type-literal properties, and UI5 `static readonly metadata`).
 *
 * @param {ts.Statement} stmt
 * @param {(node: ts.Node, owner: ts.Node | null) => void} checkNode
 */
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
 * @param {ts.Program} program
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {string[]} publicFiles
 * @param {string} rootDir
 * @param {ReturnType<typeof buildApiIndex>} [prebuiltIndex]
 */
export function checkJsDocLinks(program, model, publicFiles, rootDir, prebuiltIndex) {
	const checker = program.getTypeChecker();
	const index = prebuiltIndex ?? buildApiIndex(model);
	const internalNames = collectInternalNames(program, publicFiles);
	const declBySymbolName = buildDeclBySymbolName(program, publicFiles);
	/** @type {string[]} */
	const errors = [];
	let linksChecked = 0;

	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		const rel = toPosix(relative(rootDir, filePath));
		const fileImports = collectFileImports(sf);
		const fileDecls = collectFileTopLevelDecls(sf);
		const indirectExports = collectIndirectExportNames(sf);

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
					internalNames,
					declBySymbolName,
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
 * Classify a UI5 metadata-bearing class as a Control vs Element using the
 * TypeScript instance type: `sap.ui.core.Control` defines `placeAt` while
 * `sap.ui.core.Element` does not.
 *
 * @param {ts.TypeChecker} checker
 * @param {ts.ClassDeclaration} stmt
 */
function isElementClass(checker, stmt) {
	const sym = stmt.name ? checker.getSymbolAtLocation(stmt.name) : undefined;
	const instanceType = sym ? checker.getDeclaredTypeOfSymbol(sym) : checker.getTypeAtLocation(stmt);
	return !instanceType.getProperty("placeAt");
}

/**
 * Independently detect UI5 Control / Element classes from AST (`static readonly metadata`)
 * so manifest parity and `@namespace` checks do not depend circularly on `library.ts`.
 *
 * @param {ts.Program} program
 * @param {string[]} publicFiles
 * @param {string} srcDir
 */
function discoverAstUi5ControlsAndElements(program, publicFiles, srcDir) {
	const checker = program.getTypeChecker();
	/** @type {Set<string>} */
	const controls = new Set();
	/** @type {Set<string>} */
	const elements = new Set();
	/** @type {Map<string, Set<string>>} */
	const controlNamesByFile = new Map();

	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		const relFromSrc = toPosix(relative(srcDir, filePath));
		const fqn = `ui5.misc.util.${relFromSrc.replace(/\.ts$/, "").replaceAll("/", ".")}`;
		for (const stmt of sf.statements) {
			if (!ts.isClassDeclaration(stmt) || hasInternalTag(stmt) || !readControlMetadata(stmt)) {
				continue;
			}
			const set = controlNamesByFile.get(filePath) ?? new Set();
			set.add(stmt.name?.text ?? "default");
			controlNamesByFile.set(filePath, set);
			(isElementClass(checker, stmt) ? elements : controls).add(fqn);
		}
	}

	return { controls, elements, controlNamesByFile };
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
 * @param {ts.Program} program
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {string[]} publicFiles
 * @param {string} rootDir
 * @param {string} [srcDir]
 */
export function checkApiConventions(program, model, publicFiles, rootDir, srcDir) {
	const resolvedSrcDir = srcDir ?? resolve(rootDir, "packages/lib/src");
	const { controlNamesByFile } = discoverAstUi5ControlsAndElements(
		program,
		publicFiles,
		resolvedSrcDir,
	);
	// Also include any controls/elements declared in `model` for synthetic unit tests
	// that pass classes without `static readonly metadata`.
	for (const mod of model.modules) {
		const abs = resolve(rootDir, mod.sourceFile);
		for (const sym of mod.symbols) {
			if (sym.kind === "control" || sym.kind === "element") {
				const set = controlNamesByFile.get(abs) ?? new Set();
				set.add(sym.name);
				controlNamesByFile.set(abs, set);
			}
		}
	}

	/** @type {string[]} */
	const errors = [];
	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		const rel = toPosix(relative(rootDir, filePath));
		const indirectExports = collectIndirectExportNames(sf);
		const controlNames = controlNamesByFile.get(filePath) ?? new Set();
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
	for (const fqn of manifestSet) {
		if (!discoveredSet.has(fqn)) {
			errors.push(`library.ts lists ${label} "${fqn}" not found in public library sources`);
		}
	}
	for (const fqn of discoveredSet) {
		if (!manifestSet.has(fqn)) {
			errors.push(`Public ${label} "${fqn}" is missing from library.ts Lib.init ${label}s`);
		}
	}
}

/**
 * Verify two-way parity between `library.ts` (`Lib.init` + `DataType.createType`
 * / `DataType.registerEnum`) and the public controls/elements/types discovered
 * from source ASTs.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {string} librarySourceText
 * @param {{ controls?: Set<string>, elements?: Set<string>, index?: ReturnType<typeof buildApiIndex> }} [discovered]
 */
export function checkLibraryManifestParity(model, librarySourceText, discovered = {}) {
	/** @type {string[]} */
	const errors = [];
	const index = discovered.index ?? buildApiIndex(model);

	const astControls =
		discovered.controls ??
		new Set(
			model.modules
				.flatMap((m) => m.symbols)
				.filter((s) => s.kind === "control")
				.map((s) => s.fqn),
		);
	const astElements =
		discovered.elements ??
		new Set(
			model.modules
				.flatMap((m) => m.symbols)
				.filter((s) => s.kind === "element")
				.map((s) => s.fqn),
		);

	/** @type {Set<string>} */
	const registeredDataTypes = new Set();
	for (const m of librarySourceText.matchAll(DATA_TYPE_CREATE_RE)) {
		if (m[1]) registeredDataTypes.add(m[1]);
	}
	for (const m of librarySourceText.matchAll(DATA_TYPE_REGISTER_ENUM_RE)) {
		if (m[1]) registeredDataTypes.add(m[1]);
	}

	diffManifestSet(new Set(model.manifest.controls), astControls, "control", errors);
	diffManifestSet(new Set(model.manifest.elements), astElements, "element", errors);

	const manifestTypes = new Set(model.manifest.types);
	for (const fqn of manifestTypes) {
		if (!index.symbolsByFqn.has(fqn) && !registeredDataTypes.has(fqn)) {
			errors.push(
				`library.ts lists type "${fqn}" not exported in public API model or DataType.createType/registerEnum`,
			);
		}
	}
	for (const fqn of registeredDataTypes) {
		if (!manifestTypes.has(fqn)) {
			errors.push(`DataType "${fqn}" registered in library.ts is missing from Lib.init types`);
		}
	}

	return { ok: errors.length === 0, errors };
}

/**
 * Run all API-surface checks in a single TypeScript compilation pass.
 *
 * @param {{
 *   rootDir?: string,
 *   model?: ReturnType<typeof extractApiWithProgram>["model"],
 *   program?: ts.Program,
 *   publicFiles?: string[],
 *   srcDir?: string,
 * }} [options]
 */
export function checkApi(options = {}) {
	const extracted =
		options.model && options.program && options.publicFiles && options.rootDir && options.srcDir
			? options
			: extractApiWithProgram({ rootDir: options.rootDir });

	const { model, program, publicFiles, rootDir, srcDir } = extracted;
	const index = buildApiIndex(model);
	const librarySf = program.getSourceFile(resolve(srcDir, "library.ts"));
	const libraryText = librarySf ? librarySf.getFullText() : "";
	const { controls, elements } = discoverAstUi5ControlsAndElements(program, publicFiles, srcDir);

	const sinceRes = checkSince(model);
	const linksRes = checkJsDocLinks(program, model, publicFiles, rootDir, index);
	const convRes = checkApiConventions(program, model, publicFiles, rootDir, srcDir);
	const manifestRes = checkLibraryManifestParity(model, libraryText, {
		controls,
		elements,
		index,
	});

	const errors = [...sinceRes.errors, ...linksRes.errors, ...convRes.errors, ...manifestRes.errors];

	return {
		ok: errors.length === 0,
		errors,
		checkedCount: sinceRes.checkedCount,
		linksChecked: linksRes.linksChecked,
		moduleCount: model.modules.length,
	};
}

function main() {
	const result = checkApi();
	if (!result.ok) {
		for (const err of result.errors) {
			console.error(`ERROR: ${err}`);
		}
		process.exit(1);
	}
	console.log(
		`check-api: OK (${result.checkedCount} public symbols, ${result.linksChecked} JSDoc links checked across ${result.moduleCount} modules)`,
	);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main();
}
