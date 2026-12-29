#!/usr/bin/env node
// Deterministic TypeScript 7 Checker API extractor for ui5-lib-misc-util.
// Emits a normalized `api-model.json` IR consumed by the VitePress docs site
// and CI validation gates.
//
// Usage:
//   node scripts/docs/extract-api.mjs [--out <path>] [--check]

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import * as ts from "typescript/ast";
import { api } from "../typescript.mjs";
import { formatDiagnostics, SymbolFlags, TypeFormatFlags } from "typescript/sync";
import { createCallSignatureDeclaration } from "typescript/ast/factory";
import { INTERNAL_SRC_PATHS } from "../internal-modules.mjs";
import {
	findAmbientModuleName,
	readControlMetadata,
	readGeneratedInterfaceInfo,
	readJSDocInfo,
	readLibraryManifest,
} from "./metadata-reader.mjs";

/** @import * as tsc from "typescript/sync" */

/** @import {ApiSymbol, ApiModule, InheritanceEntry, MethodInfo} from "./api-model" */

const DEFAULT_ROOT = resolve(import.meta.dirname, "../..");

// UI5 control/element lifecycle and browser-event delegate hooks omitted from
// public consumer method tables (they are framework callbacks, not consumer API).
const UI5_CONTROL_HOOKS = new Set([
	"init",
	"exit",
	"onBeforeRendering",
	"onAfterRendering",
	"onThemeChanged",
	"onfocusin",
	"onkeydown",
	"ontap",
	"invalidate",
	"getFocusDomRef",
	"getFocusInfo",
	"applyFocusInfo",
]);

/** @param {string} name */
function isUi5ControlHook(name) {
	return UI5_CONTROL_HOOKS.has(name) || name.startsWith("onsap") || /^update[A-Z]/.test(name);
}

/** @param {string} p */
function toPosix(p) {
	return p.replaceAll("\\", "/");
}

/** @param {ts.ClassElement} node */
function getVisibility(node) {
	const flags = ts.getCombinedModifierFlags(node);
	if (flags & ts.ModifierFlags.Private) return "private";
	if (flags & ts.ModifierFlags.Protected) return "protected";
	return "public";
}

/** @param {ts.ClassElement} node */
function isStaticMember(node) {
	return Boolean(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Static);
}

/**
 * @param {tsc.Checker} checker
 * @param {tsc.Signature} sig
 */
function formatSignature(checker, sig) {
	// Use the written overload types in both the signature and its parameter list.
	const declaration = sig.declaration?.resolve();
	const overload =
		declaration &&
		(ts.isFunctionDeclaration(declaration) || ts.isMethodDeclaration(declaration)) &&
		!declaration.body &&
		declaration.type
			? declaration
			: undefined;
	const params = sig.getParameters().map((p) => {
		const decl = p.valueDeclaration?.resolve();
		const location = decl ?? declaration;
		const param = decl && ts.isParameterDeclaration(decl) ? decl : undefined;
		const optional = Boolean(param?.questionToken || param?.initializer);
		const rest = Boolean(param?.dotDotDotToken);
		const type =
			(overload ? param?.type?.getText() : undefined) ??
			checker.typeToString(
				location
					? checker.getTypeOfSymbolAtLocation(p, location)
					: checker.getTypeOfSymbol(p),
				undefined,
				TypeFormatFlags.NoTruncation,
			);
		return { name: p.name, type, optional, rest };
	});
	const returnType =
		overload?.type?.getText() ??
		checker.typeToString(sig.getReturnType(), undefined, TypeFormatFlags.NoTruncation);
	if (!overload) {
		const signature = checker.signatureToString(sig, undefined, TypeFormatFlags.NoTruncation);
		return { signature, params, returnType };
	}

	const call = createCallSignatureDeclaration(
		overload.typeParameters,
		overload.parameters,
		overload.type,
	);
	const signature = api.printer.printNode(call).replace(/;$/, "");
	return { signature, params, returnType };
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.MethodDeclaration} member
 * @param {string} visibility
 * @param {ReturnType<typeof readJSDocInfo>} doc
 * @param {Map<string, MethodInfo>} seenMethods
 * @param {Set<string>} overloadedKeys
 */
function recordClassMethod(checker, member, visibility, doc, seenMethods, overloadedKeys) {
	const name = member.name.getText();
	const isStatic = isStaticMember(member);
	const key = `${isStatic ? "static:" : ""}${name}`;
	if (member.body && overloadedKeys.has(key)) return;
	const sig = checker.getSignatureFromDeclaration(member);
	if (!sig) return;
	const formatted = {
		...formatSignature(checker, sig),
		...(doc.deprecated && { deprecated: doc.deprecated }),
	};
	const existing = seenMethods.get(key);
	if (existing) {
		existing.overloads.push(formatted);
		if (!existing.summary && doc.summary) {
			existing.summary = doc.summary;
			existing.description = doc.description;
		}
		existing.since ??= doc.since;
		existing.paramsDoc = { ...doc.params, ...existing.paramsDoc };
		existing.returns ??= doc.returns;
		existing.throws = [...new Set([...(existing.throws ?? []), ...doc.throws])];
		// A deprecated call signature does not necessarily retire the whole method.
		if (existing.deprecated !== doc.deprecated) existing.deprecated = null;
		return;
	}
	const entry = {
		name,
		static: isStatic,
		abstract: Boolean(ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Abstract),
		visibility,
		overloads: [formatted],
		summary: doc.summary,
		description: doc.description,
		since: doc.since,
		deprecated: doc.deprecated,
		paramsDoc: doc.params,
		returns: doc.returns,
		throws: doc.throws,
	};
	seenMethods.set(key, entry);
}

/** @param {ts.ClassDeclaration} decl */
function collectOverloadedMethodKeys(decl) {
	const keys = new Set();
	for (const member of decl.members) {
		if (ts.isMethodDeclaration(member) && member.name && !member.body) {
			keys.add(`${isStaticMember(member) ? "static:" : ""}${member.name.getText()}`);
		}
	}
	return keys;
}

/** @param {string} name @param {Set<string>} generatedSet @param {boolean} isUi5Control */
function shouldSkipMethod(name, generatedSet, isUi5Control) {
	return (
		name.startsWith("_") || generatedSet.has(name) || (isUi5Control && isUi5ControlHook(name))
	);
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.ConstructorDeclaration} member
 * @param {ReturnType<typeof readJSDocInfo>} doc
 * @param {boolean} hasOverloadedCtor
 */
function extractClassConstructor(checker, member, doc, hasOverloadedCtor) {
	if (hasOverloadedCtor && member.body) return null;
	const sig = checker.getSignatureFromDeclaration(member);
	if (!sig) return null;
	const formatted = formatSignature(checker, sig);
	return {
		...formatted,
		visibility: getVisibility(member),
		since: doc.since,
		deprecated: doc.deprecated,
		throws: doc.throws,
		// The renderer distinguishes construction from subclass-only signatures.
		signature: formatted.signature.replace(/^new /, ""),
		summary: doc.summary,
		description: doc.description,
		paramsDoc: doc.params,
	};
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.PropertyDeclaration} member
 * @param {string} visibility
 * @param {ReturnType<typeof readJSDocInfo>} doc
 */
function extractClassProperty(checker, member, visibility, doc) {
	const name = member.name.getText();
	if (name === "metadata" || name === "renderer" || name.startsWith("_")) return null;
	return {
		name,
		type: checker.typeToString(
			checker.getTypeAtLocation(member),
			undefined,
			TypeFormatFlags.NoTruncation,
		),
		static: isStaticMember(member),
		visibility,
		summary: doc.summary,
		description: doc.description,
		since: doc.since,
		deprecated: doc.deprecated,
	};
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.ClassDeclaration} decl
 * @param {Set<string>} generatedSet
 * @param {boolean} isUi5Control
 */
function extractClassMembers(checker, decl, generatedSet, isUi5Control) {
	const constructors = [];
	const properties = [];
	/** @type {Map<string, MethodInfo>} */
	const seenMethods = new Map();
	const overloadedKeys = collectOverloadedMethodKeys(decl);
	const hasOverloadedCtor = decl.members.some((m) => ts.isConstructorDeclaration(m) && !m.body);

	for (const member of decl.members) {
		const visibility = getVisibility(member);
		if (visibility === "private") continue;
		const doc = readJSDocInfo(member);
		if (doc.internal) continue;

		if (ts.isConstructorDeclaration(member)) {
			const ctor = extractClassConstructor(checker, member, doc, hasOverloadedCtor);
			if (ctor) constructors.push(ctor);
		} else if (ts.isPropertyDeclaration(member) && member.name) {
			const prop = extractClassProperty(checker, member, visibility, doc);
			if (prop) properties.push(prop);
		} else if (ts.isMethodDeclaration(member) && member.name) {
			if (!shouldSkipMethod(member.name.getText(), generatedSet, isUi5Control)) {
				recordClassMethod(checker, member, visibility, doc, seenMethods, overloadedKeys);
			}
		}
	}

	return { constructors, properties, methods: [...seenMethods.values()] };
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.InterfaceDeclaration} decl
 */
function extractInterfaceMembers(checker, decl) {
	const properties = [];
	const methods = [];

	for (const member of decl.members) {
		const doc = readJSDocInfo(member);
		if (doc.internal) continue;
		if (ts.isPropertySignatureDeclaration(member) && member.name) {
			properties.push({
				name: member.name.getText(),
				type: checker.typeToString(
					checker.getTypeAtLocation(member),
					undefined,
					TypeFormatFlags.NoTruncation,
				),
				optional: member.postfixToken?.kind === ts.SyntaxKind.QuestionToken,
				summary: doc.summary,
				description: doc.description,
				since: doc.since,
				deprecated: doc.deprecated,
			});
		} else if (ts.isMethodSignatureDeclaration(member) && member.name) {
			const sig = checker.getSignatureFromDeclaration(member);
			if (!sig) continue;
			methods.push({
				name: member.name.getText(),
				optional: member.postfixToken?.kind === ts.SyntaxKind.QuestionToken,
				overloads: [formatSignature(checker, sig)],
				summary: doc.summary,
				description: doc.description,
				since: doc.since,
				deprecated: doc.deprecated,
				paramsDoc: doc.params,
				returns: doc.returns,
				throws: doc.throws,
			});
		}
	}

	return { properties, methods };
}

/** @param {string | undefined} rawName @param {string} fallback */
function normalizeSymbolName(rawName, fallback) {
	return rawName && rawName !== "default" && !rawName.startsWith("__") ? rawName : fallback;
}

/**
 * Resolves a symbol's public export name in its declaring source file using the
 * TypeScript checker (`getExportsOfModule`), rather than inspecting AST
 * modifier flags (which miss `export { Foo }` / `export default Foo`).
 *
 * @param {tsc.Checker} checker
 * @param {tsc.Symbol} sym
 * @param {ts.SourceFile} sf
 */
function findModuleExportName(checker, sym, sf) {
	const modSym = checker.getSymbolAtLocation(sf);
	if (!modSym) return null;
	for (const exp of checker.getExportsOfModule(modSym)) {
		const target = exp.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(exp) : exp;
		if (target === sym) return exp.name;
	}
	return null;
}

/** @param {string} rel */
function isPublicLibraryRelPath(rel) {
	return (
		Boolean(rel) &&
		!rel.startsWith("../") &&
		!INTERNAL_SRC_PATHS.has(rel) &&
		!rel.endsWith(".d.ts") &&
		!rel.endsWith("Renderer.ts")
	);
}

/**
 * @param {tsc.Checker} checker
 * @param {tsc.Symbol | undefined} sym
 * @param {ts.Declaration} decl
 * @param {string} srcDir
 * @returns {InheritanceEntry | null}
 */
function resolveLibraryInheritanceEntry(checker, sym, decl, srcDir) {
	const sf = decl.getSourceFile();
	const fileName = toPosix(sf.fileName);
	const normSrc = `${toPosix(srcDir)}/`;
	if (!fileName.startsWith(normSrc)) return null;
	const rel = fileName.slice(normSrc.length);
	const slug = rel.replace(/\.ts$/, "");
	const fileStem = slug.split("/").at(-1) ?? slug;
	const exportName = sym ? findModuleExportName(checker, sym, sf) : null;
	if (!exportName || !isPublicLibraryRelPath(rel) || readJSDocInfo(decl).internal) {
		const name = normalizeSymbolName(sym?.name, fileStem);
		return { name, fqn: name, source: "external" };
	}
	const baseFqn = `ui5.misc.util.${slug.replaceAll("/", ".")}`;
	if (exportName === "default" || exportName === fileStem) {
		return { name: fileStem, fqn: baseFqn, source: "library", apiSlug: slug };
	}
	return { name: exportName, fqn: `${baseFqn}.${exportName}`, source: "library", apiSlug: slug };
}

/**
 * @param {tsc.Checker} checker
 * @param {tsc.Symbol | undefined} sym
 * @param {string} srcDir
 * @param {string} [fallbackName]
 * @returns {InheritanceEntry}
 */
function resolveInheritanceEntry(checker, sym, srcDir, fallbackName) {
	const decl = (sym?.valueDeclaration ?? sym?.declarations?.[0])?.resolve();
	const ambientMod = findAmbientModuleName(decl);
	if (ambientMod?.startsWith("sap/")) {
		const fqn = ambientMod.replaceAll("/", ".");
		return { name: fqn.split(".").at(-1) ?? fqn, fqn, source: "ui5" };
	}
	if (decl) {
		const libEntry = resolveLibraryInheritanceEntry(checker, sym, decl, srcDir);
		if (libEntry) return libEntry;
	}
	const symName = normalizeSymbolName(sym?.name, fallbackName ?? "unknown");
	return { name: symName, fqn: symName, source: symName === "Error" ? "builtin" : "external" };
}

/** @param {ts.HeritageClauseElement} expr */
function heritageName(expr) {
	return ts.isTypeReferenceNode(expr) ? expr.typeName : expr.expression;
}

/**
 * @param {tsc.Checker} checker
 * @param {tsc.Type} type
 * @param {ts.HeritageClauseElement} expr
 */
function resolveHeritageTypeSymbol(checker, type, expr) {
	const exprSym = checker.getSymbolAtLocation(heritageName(expr));
	if (exprSym) {
		const resolved =
			exprSym.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(exprSym) : exprSym;
		if (!resolved.name.startsWith("__")) return resolved;
	}
	const sym = type.getAliasSymbol() ?? type.getSymbol();
	return sym && !sym.name.startsWith("__") ? sym : undefined;
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.ClassDeclaration} decl
 * @param {string} srcDir
 * @param {Set<string>} [seenFqns]
 */
function extractClassInheritanceChain(checker, decl, srcDir, seenFqns = new Set()) {
	const chain = [];
	const seen = new Set();
	let current = checker.getTypeAtLocation(decl);
	while (current && typeof current.getBaseTypes === "function") {
		const base = (current.getBaseTypes() ?? [])[0];
		if (!base || seen.has(base)) break;
		seen.add(base);
		const entry = resolveInheritanceEntry(checker, base.getSymbol(), srcDir);
		if (!seenFqns.has(entry.fqn)) {
			seenFqns.add(entry.fqn);
			chain.push(entry);
		}
		current = base;
	}
	return chain;
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.InterfaceDeclaration} decl
 * @param {string} srcDir
 */
function extractInterfaceInheritanceChain(checker, decl, srcDir) {
	const chain = [];
	const seenFqns = new Set();
	/** @type {Set<ts.InterfaceDeclaration | ts.ClassDeclaration>} */
	const seenDecls = new Set([decl]);
	const queue = [decl];
	while (queue.length > 0) {
		const currentDecl = queue.shift();
		if (!currentDecl) break;
		const extClause = currentDecl.heritageClauses?.find(
			(c) => c.token === ts.SyntaxKind.ExtendsKeyword,
		);
		for (const expr of extClause?.types ?? []) {
			const exprSym = resolveHeritageTypeSymbol(
				checker,
				checker.getTypeAtLocation(expr),
				expr,
			);
			const entry = resolveInheritanceEntry(
				checker,
				exprSym,
				srcDir,
				heritageName(expr).getText(),
			);
			if (seenFqns.has(entry.fqn)) continue;
			seenFqns.add(entry.fqn);
			chain.push(entry);
			const allDecls =
				exprSym?.declarations.map((d) => d.resolve()).filter((d) => d !== undefined) ?? [];
			const ifaceDecls = allDecls.filter((d) => ts.isInterfaceDeclaration(d));
			if (ifaceDecls.length > 0) {
				for (const nextIface of ifaceDecls) {
					if (seenDecls.has(nextIface)) continue;
					seenDecls.add(nextIface);
					queue.push(nextIface);
				}
				continue;
			}
			const classDecl = allDecls.find((d) => ts.isClassDeclaration(d));
			if (classDecl && !seenDecls.has(classDecl)) {
				seenDecls.add(classDecl);
				chain.push(...extractClassInheritanceChain(checker, classDecl, srcDir, seenFqns));
			}
		}
	}
	return chain;
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.ClassDeclaration | ts.InterfaceDeclaration} decl
 * @param {string} srcDir
 */
function extractInheritanceChain(checker, decl, srcDir) {
	return ts.isInterfaceDeclaration(decl)
		? extractInterfaceInheritanceChain(checker, decl, srcDir)
		: extractClassInheritanceChain(checker, decl, srcDir);
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.ClassDeclaration} decl
 * @param {string} srcDir
 */
function extractImplementsChain(checker, decl, srcDir) {
	const chain = [];
	const seenFqns = new Set();
	for (const clause of decl.heritageClauses ?? []) {
		if (clause.token !== ts.SyntaxKind.ImplementsKeyword) continue;
		for (const expr of clause.types) {
			const type = checker.getTypeAtLocation(expr);
			const sym = resolveHeritageTypeSymbol(checker, type, expr);
			const entry = resolveInheritanceEntry(
				checker,
				sym,
				srcDir,
				heritageName(expr).getText(),
			);
			if (seenFqns.has(entry.fqn)) continue;
			seenFqns.add(entry.fqn);
			chain.push(entry);
		}
	}
	return chain;
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.ClassDeclaration | ts.InterfaceDeclaration} decl
 */
function readHeritage(checker, decl) {
	/** @type {string[]} */
	const extendsList = [];
	/** @type {string[]} */
	const implementsList = [];
	for (const clause of decl.heritageClauses ?? []) {
		const target = clause.token === ts.SyntaxKind.ExtendsKeyword ? extendsList : implementsList;
		for (const expr of clause.types) {
			const type = checker.getTypeAtLocation(expr);
			const sym = resolveHeritageTypeSymbol(checker, type, expr);
			const symName = sym?.name;
			target.push(
				symName && symName !== "default" && !symName.startsWith("__")
					? symName
					: heritageName(expr).getText(),
			);
		}
	}
	return { extends: extendsList, implements: implementsList };
}

/**
 * Expand references to constant tuples and maps so the rendered signature and
 * the list of choices describe the same values, even for private constants.
 * Preserve the author's order for directly written unions.
 *
 * @param {tsc.Checker} checker
 * @param {ts.TypeAliasDeclaration} decl
 */
function readAliasType(checker, decl) {
	const parts = ts.isUnionTypeNode(decl.type) ? decl.type.types : [decl.type];
	const fromConstant = parts.some(
		(part) =>
			ts.isIndexedAccessTypeNode(part) &&
			ts.isParenthesizedTypeNode(part.objectType) &&
			ts.isTypeQueryNode(part.objectType.type),
	);
	if (!fromConstant) {
		return { typeText: decl.type.getText(), values: readUnionValues(decl.type) };
	}
	const type = checker.getTypeFromTypeNode(decl.type);
	const flags = TypeFormatFlags.NoTruncation | TypeFormatFlags.InTypeAlias;
	return {
		typeText: checker.typeToString(type, decl, flags),
		values: readUnionValues(checker.typeToTypeNode(type, decl, flags)),
	};
}

/** @param {ts.TypeNode | undefined} node */
function readUnionValues(node) {
	if (!node || !ts.isUnionTypeNode(node)) return null;
	const vals = [];
	for (const t of node.types) {
		if (ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal)) {
			vals.push({ name: t.literal.text, value: t.literal.text });
		} else {
			return null;
		}
	}
	return vals.length > 0 ? vals : null;
}

/** @param {ts.EnumDeclaration} decl */
function readEnumValues(decl) {
	return decl.members.map((m) => {
		const doc = readJSDocInfo(m);
		return {
			name: m.name.getText(),
			value: m.initializer ? m.initializer.getText() : undefined,
			summary: doc.summary,
			since: doc.since,
			deprecated: doc.deprecated,
		};
	});
}

/**
 * @param {tsc.Checker} checker
 * @param {tsc.Program} program
 * @param {ts.ClassDeclaration} primary
 * @param {ApiSymbol} base
 * @param {string} sourceFilePath
 * @param {string} srcDir
 * @param {{ controls: Set<string>, elements: Set<string> }} manifestSets
 */
function extractClassSymbol(checker, program, primary, base, sourceFilePath, srcDir, manifestSets) {
	const isControl = manifestSets.controls.has(base.fqn);
	const isElement = manifestSets.elements.has(base.fqn);
	const isUi5Control = isControl || isElement;
	const kind = isControl ? "control" : isElement ? "element" : "class";
	const ui5Meta = isUi5Control ? readControlMetadata(primary) : null;
	const genSf = isUi5Control
		? program.getSourceFile(sourceFilePath.replace(/\.ts$/, ".gen.d.ts"))
		: undefined;
	const genInfo = readGeneratedInterfaceInfo(genSf, base.name);
	const generatedSet = new Set(genInfo.generatedAccessors);
	const inheritanceChain = extractInheritanceChain(checker, primary, srcDir);
	const implementsChain = extractImplementsChain(checker, primary, srcDir);
	return {
		...base,
		kind,
		abstract: Boolean(ts.getCombinedModifierFlags(primary) & ts.ModifierFlags.Abstract),
		...readHeritage(checker, primary),
		...(inheritanceChain.length > 0 ? { inheritanceChain } : {}),
		...(implementsChain.length > 0 ? { implementsChain } : {}),
		typeParameters: (primary.typeParameters ?? []).map((tp) => tp.getText()),
		members: extractClassMembers(checker, primary, generatedSet, isUi5Control),
		ui5Metadata: ui5Meta ? { ...ui5Meta, ...genInfo } : null,
	};
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.VariableDeclaration} primary
 * @param {ApiSymbol} base
 * @param {ReturnType<typeof readJSDocInfo>} doc
 */
function extractVariableSymbol(checker, primary, base, doc) {
	const varStmt = primary.parent?.parent;
	const varDoc = varStmt ? readJSDocInfo(varStmt) : doc;
	if (varDoc.internal) return null;
	return {
		...base,
		kind: "const",
		since: doc.since ?? varDoc.since,
		deprecated: doc.deprecated ?? varDoc.deprecated,
		summary: doc.summary || varDoc.summary,
		description: doc.description || varDoc.description,
		typeText: checker.typeToString(
			checker.getTypeAtLocation(primary),
			undefined,
			TypeFormatFlags.NoTruncation,
		),
	};
}

/** @param {ts.Declaration} decl */
function detectKind(decl) {
	if (ts.isClassDeclaration(decl)) return "class";
	if (ts.isInterfaceDeclaration(decl)) return "interface";
	if (ts.isEnumDeclaration(decl)) return "enum";
	if (ts.isTypeAliasDeclaration(decl)) return "type";
	if (ts.isFunctionDeclaration(decl)) return "function";
	return "const";
}

/**
 * @param {tsc.Checker} checker
 * @param {ts.Declaration[]} decls
 * @param {ApiSymbol} base
 * @param {ReturnType<typeof readJSDocInfo>} doc
 * @returns {ApiSymbol}
 */
function extractFunctionSymbol(checker, decls, base, doc) {
	const fnDecls = decls.filter(ts.isFunctionDeclaration);
	const publicDecls = fnDecls.some((d) => !d.body) ? fnDecls.filter((d) => !d.body) : fnDecls;
	const overloads = publicDecls.flatMap((d) => {
		const sig = checker.getSignatureFromDeclaration(d);
		if (!sig) return [];
		const overloadDoc = readJSDocInfo(d);
		return [
			{
				...formatSignature(checker, sig),
				...(overloadDoc.deprecated && { deprecated: overloadDoc.deprecated }),
			},
		];
	});
	const allSameDeprecation =
		overloads.length > 0 && overloads.every((ov) => ov.deprecated === overloads[0].deprecated);
	return {
		...base,
		deprecated: allSameDeprecation ? (overloads[0].deprecated ?? base.deprecated) : null,
		kind: "function",
		overloads,
		paramsDoc: doc.params,
		returns: doc.returns,
		throws: doc.throws,
	};
}

/**
 * @param {tsc.Checker} checker
 * @param {tsc.Program} program
 * @param {ts.Declaration} primary
 * @param {ts.Declaration[]} decls
 * @param {ApiSymbol} base
 * @param {ReturnType<typeof readJSDocInfo>} doc
 * @param {string} sourceFilePath
 * @param {string} srcDir
 * @param {{ controls: Set<string>, elements: Set<string>, types: Set<string> }} manifestSets
 * @returns {ApiSymbol | null}
 */
function extractDeclarationPayload(
	checker,
	program,
	primary,
	decls,
	base,
	doc,
	sourceFilePath,
	srcDir,
	manifestSets,
) {
	const fqn = base.fqn;
	if (ts.isClassDeclaration(primary)) {
		return extractClassSymbol(
			checker,
			program,
			primary,
			base,
			sourceFilePath,
			srcDir,
			manifestSets,
		);
	}
	if (ts.isInterfaceDeclaration(primary)) {
		const inheritanceChain = extractInheritanceChain(checker, primary, srcDir);
		return {
			...base,
			kind: "interface",
			...readHeritage(checker, primary),
			...(inheritanceChain.length > 0 ? { inheritanceChain } : {}),
			typeParameters: (primary.typeParameters ?? []).map((tp) => tp.getText()),
			members: extractInterfaceMembers(checker, primary),
		};
	}
	if (ts.isEnumDeclaration(primary)) {
		return {
			...base,
			kind: "enum",
			isUi5Type: manifestSets.types.has(fqn),
			values: readEnumValues(primary),
		};
	}
	if (ts.isTypeAliasDeclaration(primary)) {
		const { typeText, values } = readAliasType(checker, primary);
		return {
			...base,
			kind: manifestSets.types.has(fqn) && values ? "enum" : "type",
			isUi5Type: manifestSets.types.has(fqn),
			typeParameters: (primary.typeParameters ?? []).map((tp) => tp.getText()),
			typeText,
			values,
		};
	}
	if (ts.isFunctionDeclaration(primary)) {
		return extractFunctionSymbol(checker, decls, base, doc);
	}
	if (ts.isVariableDeclaration(primary)) {
		return extractVariableSymbol(checker, primary, base, doc);
	}
	return base;
}

/** @param {string} primaryFile @param {string} sourceFilePath @param {string} srcDir */
function resolveReExportFrom(primaryFile, sourceFilePath, srcDir) {
	if (primaryFile === toPosix(sourceFilePath)) return null;
	const rel = toPosix(relative(srcDir, primaryFile));
	if (!isPublicLibraryRelPath(rel)) return null;
	return `ui5/misc/util/${rel.replace(/\.ts$/, "")}`;
}

/**
 * @param {ApiSymbol} base
 * @param {ts.Declaration} primary
 * @param {string} originalName
 * @param {tsc.Symbol} exported
 */
function describeReExport(base, primary, originalName, exported) {
	// A re-export can reach consumers after the underlying declaration did.
	const alias = exported.declarations[0]?.resolve();
	const statement = alias && ts.findAncestor(alias, ts.isExportDeclaration);
	if (statement) base.since = readJSDocInfo(statement).since ?? base.since;
	if (base.external && ts.isEnumDeclaration(primary)) {
		// Framework version annotations are independent of this library's releases.
		base.values = readEnumValues(primary).map(({ name, value }) => ({ name, value }));
	}
	if (originalName !== "default" && originalName !== base.name)
		base.reExportedName = originalName;
	return base;
}

/**
 * Extract a single exported symbol from a module.
 *
 * @param {tsc.Checker} checker
 * @param {tsc.Program} program
 * @param {tsc.Symbol} rawSym
 * @param {string} moduleFqn
 * @param {string} sourceFilePath
 * @param {string} srcDir
 * @param {{ controls: Set<string>, elements: Set<string>, types: Set<string> }} manifestSets
 * @returns {ApiSymbol | null}
 */
function extractSymbol(checker, program, rawSym, moduleFqn, sourceFilePath, srcDir, manifestSets) {
	const sym = rawSym.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(rawSym) : rawSym;
	const authoredDecls = sym.declarations
		.map((d) => d.resolve())
		.filter((d) => d !== undefined)
		.filter((d) => !d.getSourceFile().fileName.endsWith(".gen.d.ts"));
	// Skip `.gen.d.ts`-only symbols ($*Settings, *$*Event, *$*EventParameters):
	// they are already surfaced through `ui5Metadata` on the control/element.
	if (authoredDecls.length === 0) return null;
	const primary = authoredDecls[0];

	const doc = readJSDocInfo(primary);
	if (doc.internal) return null;

	const primaryFile = toPosix(primary.getSourceFile().fileName);
	const isExternal = primaryFile.includes("/node_modules/");
	const reExportedFrom = isExternal
		? findAmbientModuleName(primary)
		: resolveReExportFrom(primaryFile, sourceFilePath, srcDir);
	const isDefault = rawSym.name === "default";
	const fallbackName = moduleFqn.slice(moduleFqn.lastIndexOf(".") + 1);
	const name = isDefault ? (sym.name === "default" ? fallbackName : sym.name) : rawSym.name;
	const fqn = isDefault ? moduleFqn : `${moduleFqn}.${name}`;

	/** @type {ApiSymbol} */
	const base = {
		name,
		fqn,
		isDefault,
		kind: detectKind(primary),
		since: isExternal ? null : doc.since,
		deprecated: doc.deprecated,
		summary: doc.summary,
		description: doc.description,
		see: doc.see,
		examples: doc.examples,
		...(reExportedFrom ? { reExportedFrom } : {}),
		...(isExternal ? { external: true } : {}),
	};

	if (ts.isTypeAliasDeclaration(primary) && rawSym.flags & SymbolFlags.Value) {
		base.hasRuntimeValue = true;
	}
	if (isExternal || reExportedFrom) {
		return describeReExport(base, primary, sym.name, rawSym);
	}
	return extractDeclarationPayload(
		checker,
		program,
		primary,
		authoredDecls,
		base,
		doc,
		sourceFilePath,
		srcDir,
		manifestSets,
	);
}

/** @param {string} modNoExt */
function deriveModuleGroup(modNoExt) {
	const parts = modNoExt.split("/");
	if (parts.length <= 1) return "library";
	return parts[0] === "spatial" && parts.length > 2 ? `spatial/${parts[1]}` : parts[0];
}

/**
 * Extract one public module entry.
 *
 * @param {tsc.Checker} checker
 * @param {tsc.Program} program
 * @param {ts.SourceFile} sf
 * @param {string} rootDir
 * @param {string} srcDir
 * @param {{ controls: Set<string>, elements: Set<string>, types: Set<string> }} manifestSets
 * @returns {ApiModule | null}
 */
function extractModule(checker, program, sf, rootDir, srcDir, manifestSets) {
	const modSym = checker.getSymbolAtLocation(sf);
	if (!modSym) return null;

	const relFromSrc = toPosix(relative(srcDir, sf.fileName));
	const modNoExt = relFromSrc.replace(/\.ts$/, "");
	const moduleFqn = `ui5.misc.util.${modNoExt.replaceAll("/", ".")}`;
	const symbols = checker
		.getExportsOfModule(modSym)
		.map((exp) =>
			extractSymbol(checker, program, exp, moduleFqn, sf.fileName, srcDir, manifestSets),
		)
		.filter((value) => value != null)
		.toSorted(
			(a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name),
		);

	if (symbols.length === 0) return null;

	return {
		id: `ui5/misc/util/${modNoExt}`,
		fqn: moduleFqn,
		moduleGroup: deriveModuleGroup(modNoExt),
		sourceFile: toPosix(relative(rootDir, sf.fileName)),
		symbols,
	};
}

/** Derive available runtime constants from the default library export's type.
 * @param {ApiModule[]} modules
 */
function libraryConstants(modules) {
	const library = modules.find((mod) => mod.moduleGroup === "library")?.symbols ?? [];
	const namespace = library.find((s) => s.isDefault)?.typeText;
	const fields = library.find((s) => s.name === namespace)?.members?.properties ?? [];
	return new Set(fields.map((p) => p.name));
}

/**
 * Resolve local aliases after all modules have been read. Keep declarations in
 * their defining modules and carry just the import and signature information.
 * @param {ApiModule[]} modules
 */
function resolveExportMetadata(modules) {
	const byId = new Map(modules.map((mod) => [mod.id, mod.symbols]));
	const constants = libraryConstants(modules);
	for (const { symbols } of modules) {
		for (const sym of symbols) {
			const name = sym.reExportedName ?? sym.name;
			if (sym.reExportedFrom && !sym.external) {
				const origin = byId.get(sym.reExportedFrom)?.find((s) => s.name === name);
				if (!origin) continue;
				sym.kind = origin.kind;
				sym.isUi5Type = origin.isUi5Type;
				sym.hasRuntimeValue = origin.hasRuntimeValue;
				sym.typeParameters = origin.typeParameters;
				sym.abstract = origin.abstract;
			}
			if (sym.isUi5Type && constants.has(name)) sym.runtimeConstant = name;
		}
	}
}

/**
 * Extract the full normalized API model for `packages/lib` alongside the
 * TypeScript `Program` and public source file list so validation scripts can
 * reuse the same compilation pass without building a second program.
 *
 * @param {{ rootDir?: string }} [options]
 */
export function extractApiWithProgram(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	const libDir = resolve(rootDir, "packages/lib");
	const srcDir = resolve(libDir, "src");
	const tsconfigPath = resolve(libDir, "tsconfig.json");
	const libPkg = JSON.parse(readFileSync(resolve(libDir, "package.json"), "utf8"));

	const parsed = api.parseConfigFile(tsconfigPath);
	if (parsed.errors.length) throw new Error(formatDiagnostics(parsed.errors, api));
	const program = api.createProgram(parsed.fileNames, parsed.options);
	const checker = program.getProject().checker;

	const librarySf = program.getSourceFile(resolve(srcDir, "library.ts"));
	const manifest = librarySf
		? readLibraryManifest(librarySf)
		: { name: "ui5.misc.util", controls: [], elements: [], types: [], registeredDataTypes: [] };
	const manifestSets = {
		controls: new Set(manifest.controls),
		elements: new Set(manifest.elements),
		types: new Set(manifest.types),
	};

	const publicFiles = parsed.fileNames
		.filter((file) => isPublicLibraryRelPath(toPosix(relative(srcDir, file))))
		.toSorted((a, b) =>
			toPosix(relative(srcDir, a)).localeCompare(toPosix(relative(srcDir, b))),
		);

	const modules = publicFiles
		.map((filePath) => program.getSourceFile(filePath))
		.filter((value) => value != null)
		.map((sf) => extractModule(checker, program, sf, rootDir, srcDir, manifestSets))
		.filter((value) => value != null);

	resolveExportMetadata(modules);
	const model = {
		schemaVersion: 1,
		library: manifest.name,
		version: libPkg.version,
		manifest,
		modules,
	};

	return { model, program, publicFiles, rootDir, srcDir };
}

/**
 * Extract the full normalized API model for `packages/lib`.
 *
 * @param {{ rootDir?: string }} [options]
 */
export function extractApi(options = {}) {
	const { model, program } = extractApiWithProgram(options);
	program.dispose();
	return model;
}

function main() {
	const { values } = parseArgs({
		options: {
			check: { type: "boolean", default: false },
			out: { type: "string" },
		},
	});
	const checkOnly = values.check;
	const outPath = resolve(DEFAULT_ROOT, values.out || "site/.generated/api-model.json");

	const model = extractApi();
	const symbolCount = model.modules.reduce((sum, m) => sum + m.symbols.length, 0);

	if (checkOnly) {
		console.log(`extract-api: OK (${model.modules.length} modules, ${symbolCount} symbols)`);
		return;
	}

	mkdirSync(dirname(outPath), { recursive: true });
	writeFileSync(outPath, `${JSON.stringify(model, null, 2)}\n`, "utf8");
	console.log(
		`extract-api: wrote ${toPosix(relative(DEFAULT_ROOT, outPath))} (${model.modules.length} modules, ${symbolCount} symbols)`,
	);
}

if (import.meta.main) {
	main();
}
