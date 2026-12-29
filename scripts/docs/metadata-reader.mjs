// Minimal AST readers for UI5-specific constructs that TypeScript's type checker
// does not model: `Lib.init(...)` in `library.ts`, `static readonly metadata`
// object literals on controls/elements, and companion `*.gen.d.ts` files.

import * as ts from "typescript/ast";

/** @import {ApiSymbol} from "./api-model" */

/** @param {ts.Node | undefined} node */
export function findAmbientModuleName(node) {
	const mod = ts.findAncestor(
		node,
		/** @returns {n is ts.ModuleDeclaration & {name: ts.StringLiteral}} */ (n) =>
			ts.isModuleDeclaration(n) && ts.isStringLiteral(n.name),
	);
	return mod?.name.text;
}

/** @param {ts.Node} node */
function getPropertyNameText(node) {
	if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNumericLiteral(node)) {
		return node.text;
	}
	return null;
}

/** @param {ts.Expression} expr @returns {string | number | boolean | null | undefined} */
function readLiteralValue(expr) {
	if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return expr.text;
	if (ts.isNumericLiteral(expr)) return Number(expr.text);
	if (expr.kind === ts.SyntaxKind.TrueKeyword) return true;
	if (expr.kind === ts.SyntaxKind.FalseKeyword) return false;
	if (expr.kind === ts.SyntaxKind.NullKeyword) return null;
	if (ts.isPrefixUnaryExpression(expr) && expr.operator === ts.SyntaxKind.MinusToken) {
		const inner = readLiteralValue(expr.operand);
		return typeof inner === "number" ? -inner : undefined;
	}
	return undefined;
}

/** @param {ts.ObjectLiteralExpression} obj @param {string} key */
function findObjectProperty(obj, key) {
	for (const prop of obj.properties) {
		if (ts.isPropertyAssignment(prop) && getPropertyNameText(prop.name) === key) {
			return prop;
		}
	}
	return undefined;
}

/** @param {ts.JSDocLink | ts.JSDocLinkCode | ts.JSDocLinkPlain} link */
export function readLinkText(link) {
	// Preserve Class#member and strip comment prefixes from wrapped labels.
	return link.getText().replace(/\r?\n\s*\*\s*/g, " ");
}

/** @param {readonly ts.JSDocComment[]} [parts] */
function commentText(parts = []) {
	return parts
		.map((part) => (ts.isJSDocText(part) ? part.text : readLinkText(part)))
		.join("")
		.trim();
}

/** @param {ReturnType<typeof readJSDocInfo>} info @param {ts.JSDocTag} tag */
function applyJSDocTag(info, tag) {
	const tagName = tag.tagName.text;
	const tagText = commentText(tag.comment);
	if (ts.isJSDocParameterTag(tag)) {
		info.params[tag.name.getText()] = tagText;
		return;
	}
	if (tagName === "see" || tagName === "throws" || tagName === "example") {
		if (tagText) info[tagName === "example" ? "examples" : tagName].push(tagText);
		return;
	}
	if (tagName === "since") info.since = tagText;
	else if (tagName === "deprecated") info.deprecated = tagText || true;
	// @private keeps signature dependencies in .d.ts when stripInternal is enabled.
	else if (tagName === "internal" || tagName === "private") info.internal = true;
	else if (tagName === "returns" || tagName === "return") info.returns = tagText;
}

/** @param {ts.Node} node */
export function readJSDocInfo(node) {
	const docs = ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc);
	const description = docs
		.map((doc) => commentText(doc.comment))
		.filter(Boolean)
		.join("\n\n");
	const summary = description.split(/\r?\n\r?\n/)[0]?.trim() ?? "";
	/** @type {{
	 *   summary: string, description: string, since: string | null, deprecated: string | true | null,
	 *   internal: boolean, see: string[], throws: string[], examples: string[],
	 *   params: Record<string, string>, returns: string | null
	 * }} */
	const info = {
		summary,
		description,
		since: null,
		deprecated: null,
		internal: false,
		see: [],
		throws: [],
		examples: [],
		params: {},
		returns: null,
	};
	for (const tag of ts.getJSDocTags(node)) {
		applyJSDocTag(info, tag);
	}
	return info;
}

/** @param {ts.ObjectLiteralExpression} obj @param {string} key */
function readStringArrayProp(obj, key) {
	const prop = findObjectProperty(obj, key);
	if (!prop || !ts.isArrayLiteralExpression(prop.initializer)) return [];
	return prop.initializer.elements
		.map((el) => readLiteralValue(el))
		.filter((v) => typeof v === "string");
}

/**
 * Parse `Lib.init({ controls, elements, types })` and `DataType.createType` /
 * `DataType.registerEnum` calls from `packages/lib/src/library.ts`.
 *
 * @param {ts.SourceFile} sourceFile
 */
export function readLibraryManifest(sourceFile) {
	/** @type {{ name: string, controls: string[], elements: string[], types: string[], registeredDataTypes: string[] }} */
	const manifest = {
		name: "ui5.misc.util",
		controls: [],
		elements: [],
		types: [],
		registeredDataTypes: [],
	};

	/** @param {ts.Node} node */
	function visit(node) {
		if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
			const callee = node.expression.name.text;
			if (
				callee === "init" &&
				node.arguments.length > 0 &&
				ts.isObjectLiteralExpression(node.arguments[0])
			) {
				const arg = node.arguments[0];
				const nameProp = findObjectProperty(arg, "name");
				if (nameProp) {
					const nameVal = readLiteralValue(nameProp.initializer);
					if (typeof nameVal === "string") manifest.name = nameVal;
				}
				manifest.controls = readStringArrayProp(arg, "controls");
				manifest.elements = readStringArrayProp(arg, "elements");
				manifest.types = readStringArrayProp(arg, "types");
				return;
			}
			if (
				(callee === "createType" || callee === "registerEnum") &&
				node.arguments.length > 0 &&
				ts.isIdentifier(node.expression.expression) &&
				node.expression.expression.text === "DataType"
			) {
				const typeName = readLiteralValue(node.arguments[0]);
				if (typeof typeName === "string") manifest.registeredDataTypes.push(typeName);
			}
		}
		node.forEachChild(visit);
	}

	visit(sourceFile);
	return manifest;
}

/** @param {ts.PropertyAssignment} prop */
function readMetadataPropertyEntry(prop) {
	const name = getPropertyNameText(prop.name);
	if (!name) return null;
	const doc = readJSDocInfo(prop);
	const entry = {
		name,
		type: "string",
		group: "Misc",
		defaultValue: /** @type {ReturnType<typeof readLiteralValue>} */ (undefined),
		summary: doc.summary,
		description: doc.description,
		since: doc.since,
		deprecated: doc.deprecated,
	};
	if (ts.isStringLiteral(prop.initializer)) {
		entry.type = prop.initializer.text;
		return entry;
	}
	if (!ts.isObjectLiteralExpression(prop.initializer)) return entry;
	const typeProp = findObjectProperty(prop.initializer, "type");
	const groupProp = findObjectProperty(prop.initializer, "group");
	const defProp = findObjectProperty(prop.initializer, "defaultValue");
	if (typeProp) entry.type = String(readLiteralValue(typeProp.initializer) ?? entry.type);
	if (groupProp) entry.group = String(readLiteralValue(groupProp.initializer) ?? entry.group);
	if (defProp) entry.defaultValue = readLiteralValue(defProp.initializer);
	return entry;
}

/** @param {ts.ObjectLiteralExpression} obj @param {string} key */
function readLiteralProperty(obj, key) {
	const value = unwrapExpression(findObjectProperty(obj, key)?.initializer);
	return value && readLiteralValue(value);
}

/**
 * @param {ts.PropertyAssignment} prop
 * @param {"aggregation" | "association"} kind
 * @param {string | null} [defaultAgg]
 */
function readMetadataRelationEntry(prop, kind, defaultAgg) {
	const name = getPropertyNameText(prop.name);
	const init = unwrapExpression(prop.initializer);
	if (!name || !init) return null;
	const options = ts.isObjectLiteralExpression(init) ? init : undefined;
	const type = options ? readLiteralProperty(options, "type") : readLiteralValue(init);
	if (!options && typeof type !== "string") return null;
	const doc = readJSDocInfo(prop);
	const mult = options && readLiteralProperty(options, "multiple");
	const singular = options && readLiteralProperty(options, "singularName");
	// ManagedObjectMetadata defaults aggregations to many and associations to one.
	const multiple = kind === "aggregation" ? mult !== false : Boolean(mult);
	return {
		name,
		type: typeof type === "string" && type ? type : "sap.ui.core.Control",
		multiple,
		cardinality: multiple ? "0..n" : "0..1",
		singularName: multiple && typeof singular === "string" ? singular : null,
		isDefault: defaultAgg === name,
		summary: doc.summary,
		description: doc.description,
		since: doc.since,
		deprecated: doc.deprecated,
	};
}

/** @param {ts.PropertyAssignment} prop */
function readMetadataEventEntry(prop) {
	const name = getPropertyNameText(prop.name);
	if (!name || !ts.isObjectLiteralExpression(prop.initializer)) return null;
	const doc = readJSDocInfo(prop);
	const preventProp = findObjectProperty(prop.initializer, "allowPreventDefault");
	const paramsProp = findObjectProperty(prop.initializer, "parameters");
	const parameters = [];

	if (paramsProp && ts.isObjectLiteralExpression(paramsProp.initializer)) {
		for (const p of paramsProp.initializer.properties) {
			if (!ts.isPropertyAssignment(p)) continue;
			const pName = getPropertyNameText(p.name);
			if (!pName) continue;
			const pDoc = readJSDocInfo(p);
			let pType = "any";
			if (ts.isObjectLiteralExpression(p.initializer)) {
				const tProp = findObjectProperty(p.initializer, "type");
				if (tProp) pType = String(readLiteralValue(tProp.initializer) ?? "any");
			}
			parameters.push({
				name: pName,
				type: pType,
				summary: pDoc.summary,
				description: pDoc.description,
			});
		}
	}

	return {
		name,
		allowPreventDefault: preventProp
			? Boolean(readLiteralValue(preventProp.initializer))
			: false,
		parameters,
		summary: doc.summary,
		description: doc.description,
		since: doc.since,
		deprecated: doc.deprecated,
	};
}

/** @param {ts.Expression | undefined} expr */
export function unwrapExpression(expr) {
	let current = expr;
	while (
		current &&
		(ts.isAsExpression(current) ||
			ts.isSatisfiesExpression(current) ||
			ts.isParenthesizedExpression(current))
	) {
		current = current.expression;
	}
	return current;
}

/**
 * Parse `static readonly metadata: MetadataOptions = { ... }` on a UI5 class.
 *
 * @param {ts.ClassDeclaration} classDecl
 */
export function readControlMetadata(classDecl) {
	const metaMember = classDecl.members.find(
		(m) =>
			ts.isPropertyDeclaration(m) &&
			Boolean(ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static) &&
			getPropertyNameText(m.name) === "metadata",
	);
	const initializer =
		metaMember && ts.isPropertyDeclaration(metaMember)
			? unwrapExpression(metaMember.initializer)
			: undefined;
	if (!initializer || !ts.isObjectLiteralExpression(initializer)) {
		return null;
	}
	const obj = initializer;
	const defaultAggProp = findObjectProperty(obj, "defaultAggregation");
	const defaultAggregation = defaultAggProp
		? String(readLiteralValue(defaultAggProp.initializer) ?? "") || null
		: null;

	const properties = readObjectEntries(obj, "properties", (p) => readMetadataPropertyEntry(p));
	const aggregations = readObjectEntries(obj, "aggregations", (p) =>
		readMetadataRelationEntry(p, "aggregation", defaultAggregation),
	);
	const associations = readObjectEntries(obj, "associations", (p) =>
		readMetadataRelationEntry(p, "association"),
	);
	const events = readObjectEntries(obj, "events", (p) => readMetadataEventEntry(p));

	return { defaultAggregation, properties, aggregations, associations, events };
}

/**
 * @template T
 * @param {ts.ObjectLiteralExpression} obj
 * @param {string} section
 * @param {(p: ts.PropertyAssignment) => T | null} mapper
 * @returns {T[]}
 */
function readObjectEntries(obj, section, mapper) {
	const prop = findObjectProperty(obj, section);
	if (!prop || !ts.isObjectLiteralExpression(prop.initializer)) return [];
	const items = [];
	for (const entry of prop.initializer.properties) {
		if (!ts.isPropertyAssignment(entry)) continue;
		const parsed = mapper(entry);
		if (parsed) items.push(parsed);
	}
	return items;
}

/**
 * Read generated `$<Name>Settings` and generated method names from a sibling `*.gen.d.ts`
 * already loaded in the TypeScript `Program`.
 *
 * @param {ts.SourceFile | undefined} genSourceFile
 * @param {string} className
 * @returns {{ settingsType: string | null, generatedAccessors: string[] }}
 */
export function readGeneratedInterfaceInfo(genSourceFile, className) {
	if (!genSourceFile) {
		return { settingsType: null, generatedAccessors: [] };
	}
	let settingsType = null;
	/** @type {Set<string>} */
	const accessors = new Set();

	/** @param {ts.Node} node */
	function visit(node) {
		if (ts.isInterfaceDeclaration(node)) {
			if (node.name.text === `$${className}Settings`) {
				settingsType = node.name.text;
			} else if (node.name.text === className) {
				for (const member of node.members) {
					if (ts.isMethodSignatureDeclaration(member)) {
						const name = getPropertyNameText(member.name);
						if (name) accessors.add(name);
					}
				}
			}
		}
		node.forEachChild(visit);
	}

	visit(genSourceFile);
	return { settingsType, generatedAccessors: [...accessors].toSorted() };
}

/**
 * Members with their own documentation, shared by link and version checks.
 * @param {Pick<ApiSymbol, "members" | "ui5Metadata" | "values">} sym
 */
export function* documentedMembers(sym) {
	yield* sym.members?.properties ?? [];
	yield* sym.members?.methods ?? [];
	yield* sym.ui5Metadata?.properties ?? [];
	yield* sym.ui5Metadata?.aggregations ?? [];
	yield* sym.ui5Metadata?.associations ?? [];
	yield* sym.ui5Metadata?.events ?? [];
	yield* sym.values ?? [];
}
