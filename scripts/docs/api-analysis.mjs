import { basename, relative, sep } from "node:path";
import * as ts from "typescript/ast";
import { collectIndirectExportNames } from "../typescript.mjs";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import {
	documentedMembers,
	findAmbientModuleName,
	readControlMetadata,
} from "./metadata-reader.mjs";

/** @import {ApiSymbol} from "./api-model" */
/** @import {extractApiWithProgram} from "./extract-api.mjs" */
/** @import * as tsc from "typescript/sync" */

/** @param {ts.Declaration} node */
export function isPrivateMember(node) {
	if (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Private) return true;
	const name = ts.getNameOfDeclaration(node);
	return name !== undefined && ts.isIdentifier(name) && name.text.startsWith("_");
}

/** @param {ts.Node} node */
export function hasInternalTag(node) {
	return ts
		.getJSDocTags(node)
		.some((t) => t.tagName.text === "internal" || t.tagName.text === "private");
}

/**
 * Shared public-member predicate aligned with `extract-api.mjs` (private,
 * `_`-prefixed, and `@internal` members are hidden; `protected` members remain
 * part of the public subclassing API).
 *
 * @param {tsc.Symbol | undefined} propSym
 */
export function isPublicTsMember(propSym) {
	if (!propSym || propSym.name.startsWith("_")) return false;
	const decl = (propSym.valueDeclaration ?? propSym.declarations?.[0])?.resolve();
	if (!decl) return true;
	return !isPrivateMember(decl) && !hasInternalTag(decl);
}

/** @param {ApiSymbol} sym */
function collectSymbolMemberNames(sym) {
	const members = new Set(documentedMembers(sym).map((member) => member.name));
	for (const acc of sym.ui5Metadata?.generatedAccessors ?? []) members.add(acc);
	return members;
}

/**
 * Index the public API by module, symbol and member name.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 */
function buildApiIndex(model) {
	/** @type {Set<string>} */
	const moduleIds = new Set();
	/** @type {Map<string, ApiSymbol[]>} */
	const symbolsByName = new Map();
	/** @type {Map<string, ApiSymbol>} */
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

/** @param {tsc.Type} target @returns {"control" | "element" | null} */
function matchUi5BaseKind(target) {
	let isElement = false;
	for (const decl of target.getSymbol()?.declarations ?? []) {
		const node = decl.resolve();
		if (!node) continue;
		const modName = findAmbientModuleName(node) ?? node.getSourceFile().fileName;
		if (modName === "sap/ui/core/Control" || modName.endsWith("sap/ui/core/Control.d.ts")) {
			return "control";
		}
		if (modName === "sap/ui/core/Element" || modName.endsWith("sap/ui/core/Element.d.ts")) {
			isElement = true;
		}
	}
	return isElement ? "element" : null;
}

/**
 * Classify a UI5 `static readonly metadata` class by walking its TypeScript
 * base-type chain and inspecting the ancestor's ambient module declaration
 * (`"sap/ui/core/Control"` vs `"sap/ui/core/Element"`). Returns `null` for
 * plain `ManagedObject` subclasses that are neither a Control nor an Element.
 *
 * @param {tsc.Checker} checker
 * @param {ts.ClassDeclaration} stmt
 * @returns {"control" | "element" | null}
 */
function classifyUi5MetadataClass(checker, stmt) {
	const sym = stmt.name ? checker.getSymbolAtLocation(stmt.name) : undefined;
	const root = sym ? checker.getDeclaredTypeOfSymbol(sym) : checker.getTypeAtLocation(stmt);
	const stack = [root];
	const seen = new Set();
	let isElement = false;

	while (stack.length > 0) {
		const cur = stack.pop();
		if (!cur || seen.has(cur)) continue;
		seen.add(cur);
		const target = cur.isTypeReference() ? cur.getTarget() : cur;
		const match = matchUi5BaseKind(target);
		if (match === "control") return "control";
		if (match === "element") isElement = true;
		const bases = target.isClassOrInterface() ? checker.getBaseTypes(target) : [];
		for (const base of bases) stack.push(base);
	}
	return isElement ? "element" : null;
}

/**
 * Record properties of a TypeScript type into the public and all member maps.
 *
 * @param {string} name
 * @param {tsc.Type} type
 * @param {Map<string, Set<string>>} publicTsMembers
 * @param {Map<string, Set<string>>} allTsMembers
 */
function recordTypeMembers(name, type, publicTsMembers, allTsMembers) {
	const pubSet = publicTsMembers.get(name) ?? new Set();
	const allSet = allTsMembers.get(name) ?? new Set();
	for (const prop of type.getProperties()) {
		allSet.add(prop.name);
		if (isPublicTsMember(prop)) pubSet.add(prop.name);
	}
	publicTsMembers.set(name, pubSet);
	allTsMembers.set(name, allSet);
}

/** @param {ts.Statement} stmt @param {Set<string>} out */
export function recordStatementNames(stmt, out) {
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

/**
 * @param {ts.Statement} stmt
 * @param {tsc.Checker} checker
 * @param {Map<string, ts.Node[]>} declBySymbolName
 * @param {Map<string, Set<string>>} publicTsMembers
 * @param {Map<string, Set<string>>} allTsMembers
 */
function indexStatementDeclsAndMembers(
	stmt,
	checker,
	declBySymbolName,
	publicTsMembers,
	allTsMembers,
) {
	if (
		(ts.isClassDeclaration(stmt) ||
			ts.isInterfaceDeclaration(stmt) ||
			ts.isTypeAliasDeclaration(stmt) ||
			ts.isEnumDeclaration(stmt)) &&
		stmt.name
	) {
		const name = stmt.name.text;
		const list = declBySymbolName.get(name) ?? [];
		list.push(stmt);
		declBySymbolName.set(name, list);
		if (!ts.isTypeAliasDeclaration(stmt)) {
			recordTypeMembers(name, checker.getTypeAtLocation(stmt), publicTsMembers, allTsMembers);
			if (ts.isClassDeclaration(stmt)) {
				const sym = checker.getSymbolAtLocation(stmt.name);
				if (sym) {
					recordTypeMembers(
						name,
						checker.getTypeOfSymbolAtLocation(sym, stmt),
						publicTsMembers,
						allTsMembers,
					);
				}
			}
		}
		return;
	}
	if (ts.isVariableStatement(stmt)) {
		for (const decl of stmt.declarationList.declarations) {
			if (!ts.isIdentifier(decl.name)) continue;
			const name = decl.name.text;
			const list = declBySymbolName.get(name) ?? [];
			list.push(decl);
			declBySymbolName.set(name, list);
			recordTypeMembers(
				name,
				checker.getTypeAtLocation(decl.initializer ?? decl),
				publicTsMembers,
				allTsMembers,
			);
		}
	}
}

/**
 * Collect the declarations and UI5 metadata used by the API and Markdown checks.
 *
 * @param {ReturnType<typeof extractApiWithProgram>} extracted
 */
export function analyzeApi({ model, program, publicFiles, srcDir, rootDir }) {
	const checker = program.getProject().checker;
	const internalNames = new Set(Array.from(INTERNAL_SRC_PATHS, (path) => basename(path, ".ts")));
	/** @type {Map<string, ts.Node[]>} */
	const declBySymbolName = new Map();
	/** @type {Set<string>} */
	const controls = new Set();
	/** @type {Set<string>} */
	const elements = new Set();
	const files = [];
	/** @type {Map<string, Set<string>>} */
	const publicTsMembers = new Map();
	/** @type {Map<string, Set<string>>} */
	const allTsMembers = new Map();

	for (const filePath of publicFiles) {
		const sf = program.getSourceFile(filePath);
		if (!sf) continue;
		const fqn = `ui5.misc.util.${relative(srcDir, filePath).replace(/\.ts$/, "").replaceAll(sep, ".")}`;
		/** @type {Set<string>} */
		const controlNames = new Set();
		files.push({
			sf,
			rel: relative(rootDir, filePath).replaceAll(sep, "/"),
			indirectExports: collectIndirectExportNames(sf.statements),
			controlNames,
		});

		for (const stmt of sf.statements) {
			if (hasInternalTag(stmt)) {
				recordStatementNames(stmt, internalNames);
				continue;
			}
			indexStatementDeclsAndMembers(
				stmt,
				checker,
				declBySymbolName,
				publicTsMembers,
				allTsMembers,
			);
			if (ts.isClassDeclaration(stmt) && readControlMetadata(stmt)) {
				controlNames.add(stmt.name?.text ?? "default");
				const kind = classifyUi5MetadataClass(checker, stmt);
				if (kind === "control") controls.add(fqn);
				else if (kind === "element") elements.add(fqn);
			}
		}
	}

	return {
		internalNames,
		declBySymbolName,
		controls,
		elements,
		files,
		model,
		program,
		srcDir,
		rootDir,
		index: buildApiIndex(model),
		publicTsMembers,
		allTsMembers,
	};
}

/** @typedef {ReturnType<typeof analyzeApi>} ApiAnalysis */
