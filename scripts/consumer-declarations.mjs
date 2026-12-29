/** @file Checks installed UI5 module exports and derives editor expectations from the consumer. */
import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import * as ts from "typescript/ast";
import { SymbolFlags, TypeFlags, isStringLiteralType, isUnionType } from "typescript/sync";

/** @import { Position } from "vscode-languageserver-protocol/node" */
/** @import { API, Checker, Program, Symbol as TypeScriptSymbol } from "typescript/sync" */
/**
 * @typedef {{ file: string, map?: SourceMap }} Source
 * @typedef {{ file: string, start?: Position }} Definition
 * @typedef {{
 *   name: string, position: Position, description: string,
 *   argumentsStart?: Position, definition: Definition
 * }} Usage
 */

/**
 * Use the selected overload for functions and class methods. UI5's generated
 * accessors live directly in the shipped augmentation files. Inferred members
 * can lack a name mapping, so the editor must identify the enclosing member.
 * @param {ts.Declaration} declaration
 * @param {Source} source
 * @returns {Definition}
 */
function expectedDefinition(declaration, { file, map }) {
	const name = ts.getNameOfDeclaration(declaration);
	assert.ok(name, "Missing declaration name in " + file);
	const start = declaration.getSourceFile().getLineAndCharacterOfPosition(name.getStart());
	if (!map) return { file, start };
	const entry = map.findEntry(start.line, start.character);
	assert.ok("originalSource" in entry && entry.originalSource, "Missing mapping in " + file);
	if (
		entry.generatedLine !== start.line &&
		(ts.isMethodSignatureDeclaration(declaration) ||
			ts.isPropertySignatureDeclaration(declaration))
	) {
		return { file };
	}
	const original = readFileSync(file, "utf8").split("\n")[entry.originalLine];
	assert.ok(
		original.startsWith(name.getText(), entry.originalColumn),
		"Bad mapping for " + name.getText(),
	);
	return { file, start: { line: entry.originalLine, character: entry.originalColumn } };
}

/**
 * Use the consumer's actual member accesses and function calls as editor
 * examples. Only declarations from the installed library belong to this check.
 * @param {ts.SourceFile} consumer
 * @param {Checker} checker
 * @param {ReadonlyMap<string, Source>} declarations
 */
function collectUsages(consumer, checker, declarations) {
	/** @type {Map<TypeScriptSymbol, Usage>} */
	const usages = new Map();
	/** @type {{position: Position, values: Set<string>}[]} */
	const literals = [];

	/** @param {ts.Identifier | ts.PropertyAccessExpression} reference */
	function record(reference) {
		const name = ts.isIdentifier(reference) ? reference : reference.name;
		const local = checker.getSymbolAtLocation(name);
		if (!local) return;
		const symbol = local.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(local) : local;
		if (usages.has(symbol)) return;
		const declared = symbol.declarations?.[0]?.resolve();
		if (!declared || !declarations.has(resolve(declared.getSourceFile().fileName))) return;
		const parent = reference.parent;
		const call =
			ts.isCallExpression(parent) && parent.expression === reference ? parent : undefined;
		const declaration = call
			? checker.getResolvedSignature(call).declaration?.resolve()
			: declared;
		assert.ok(declaration, "No declaration for " + name.text);
		const source = declarations.get(resolve(declaration.getSourceFile().fileName));
		if (!source) return;

		assert.equal(
			checker.getTypeAtLocation(name).flags & TypeFlags.Any,
			0,
			`Untyped usage of ${name.text} in ${source.file}`,
		);
		const description = checker
			.getDocumentationCommentOfSymbol(symbol)
			.split("\n", 1)[0]
			.trim();
		assert.ok(description, `Missing JSDoc for ${name.text} in ${source.file}`);
		usages.set(symbol, {
			name: name.text,
			position: consumer.getLineAndCharacterOfPosition(name.getStart()),
			description,
			argumentsStart: call && consumer.getLineAndCharacterOfPosition(call.arguments.pos),
			definition: expectedDefinition(declaration, source),
		});
	}

	/** @param {ts.Node} node */
	function visit(node) {
		if (ts.isPropertyAccessExpression(node)) {
			record(node);
		} else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
			record(node.expression);
		} else if (ts.isStringLiteral(node)) {
			const type = checker.getContextualType(node);
			if (type && isUnionType(type)) {
				const values = type
					.getTypes()
					.filter(isStringLiteralType)
					.map((part) => part.value);
				if (values.length) {
					literals.push({
						position: consumer.getLineAndCharacterOfPosition(node.getStart() + 1),
						values: new Set(values),
					});
				}
			}
		}
		node.forEachChild(visit);
	}
	visit(consumer);
	assert.ok(usages.size, "No library usages found in the consumer fixture");
	assert.ok(literals.length, "No string choices found in the consumer fixture");
	return { members: [...usages.values()], literals };
}

/**
 * Inspect each union branch so the editor can explain options specific to a
 * particular mode. Only check public members declared by this package.
 * @param {Checker} checker
 * @param {TypeScriptSymbol} symbol
 * @param {string} name
 * @param {ReadonlyMap<string, Source>} declarations
 */
function checkExportDocumentation(checker, symbol, name, declarations) {
	assert.ok(checker.getDocumentationCommentOfSymbol(symbol).trim(), "Missing JSDoc for " + name);
	if (!(symbol.flags & (SymbolFlags.Variable | SymbolFlags.Type))) return;

	const variable = symbol.flags & SymbolFlags.Variable;
	const type = variable
		? checker.getTypeOfSymbol(symbol)
		: checker.getDeclaredTypeOfSymbol(symbol);
	const members = (isUnionType(type) ? type.getTypes() : [type])
		.filter((part) => part.flags & (TypeFlags.Object | TypeFlags.Intersection))
		.flatMap((part) => part.getProperties());
	for (const member of members) {
		const node = member.declarations?.[0]?.resolve();
		if (!node || !declarations.has(resolve(node.getSourceFile().fileName))) continue;
		const flags = ts.getCombinedModifierFlags(node);
		if (flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) continue;
		// Optional never properties rule out incompatible settings in a union branch.
		if (
			ts.isPropertySignatureDeclaration(node) &&
			node.type?.kind === ts.SyntaxKind.NeverKeyword
		)
			continue;

		assert.ok(
			checker.getDocumentationCommentOfSymbol(member).trim(),
			`Missing JSDoc for ${name}.${member.name}`,
		);
		if (variable) {
			assert.equal(
				checker.getTypeOfSymbol(member).flags & TypeFlags.Any,
				0,
				`Untyped member ${name}.${member.name}`,
			);
		}
	}
}

/**
 * A declaration can be reachable through another module while its UI5 import
 * points to the wrong type. Check each public name against its defining symbol.
 * @param {Program} program
 * @param {ts.SourceFile} index
 * @param {ReadonlyMap<string, Source>} declarations
 */
function checkModuleExports(program, index, declarations) {
	const { checker } = program.getProject();
	const resources = resolve(dirname(index.fileName), "resources");
	/** @type {Map<string, TypeScriptSymbol>} */
	const modules = new Map();
	for (const statement of index.statements) {
		if (!ts.isModuleDeclaration(statement)) continue;
		const symbol = checker.getSymbolAtLocation(statement.name);
		assert.ok(symbol, "Unresolved UI5 module: " + statement.name.text);
		modules.set(statement.name.text, symbol);
	}

	/** @param {TypeScriptSymbol} module */
	function exportsOf(module) {
		return new Map(
			checker
				.getExportsOfModule(module)
				.map((symbol) => [
					symbol.name,
					symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol,
				]),
		);
	}

	for (const [path, { map }] of declarations) {
		const file = program.getSourceFile(path);
		assert.ok(file, "Unreachable declaration: " + path);
		if (!map) continue; // UI5 augmentations add members to existing modules.
		const id = relative(resources, path).replaceAll("\\", "/").slice(0, -".d.ts".length);
		const declaration = checker.getSymbolAtLocation(file);
		const published = modules.get(id);
		assert.ok(declaration && published, "Missing UI5 module: " + id);
		const expected = exportsOf(declaration);
		const actual = exportsOf(published);
		assert.equal(actual.size, expected.size, "Wrong export count for " + id);
		for (const [name, symbol] of expected) {
			assert.ok(actual.get(name) === symbol, `Wrong target for ${id}#${name}`);
			checkExportDocumentation(checker, symbol, `${id}#${name}`, declarations);
		}
		modules.delete(id);
	}
	assert.deepEqual([...modules.keys()], [], "Unexpected UI5 modules in the types entry");
}

/**
 * Verify every shipped module independently of the editor and locate the
 * consumer's references in the original sources or generated declarations.
 * @param {string} cwd
 * @param {string} packageName
 * @param {API} api
 */
export function inspectConsumer(cwd, packageName, api) {
	const root = join(cwd, "node_modules", packageName);
	const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
	const types = dirname(resolve(root, manifest.main));
	/** @type {Map<string, Source>} */
	const declarations = new Map();
	for (const declaration of globSync("**/*.d.ts", { cwd: types })) {
		const path = resolve(types, declaration);
		if (declaration.endsWith(".gen.d.ts")) {
			declarations.set(path, { file: path });
			continue;
		}
		const map = JSON.parse(readFileSync(path + ".map", "utf8"));
		const source = resolve(dirname(path), map.sourceRoot ?? "", map.sources[0]);
		assert.equal(map.sources.length, 1, declaration);
		assert.equal(source, resolve(root, "src", declaration.slice(0, -".d.ts".length) + ".ts"));
		assert.ok(existsSync(source), source);
		declarations.set(path, { file: source, map: new SourceMap(map) });
	}

	const file = join(cwd, "consumer.ts");
	const text = readFileSync(file, "utf8");
	const parsed = api.parseConfigFile(join(cwd, "tsconfig.json"));
	using program = api.createProgram(parsed.fileNames, parsed.options);
	const consumer = program.getSourceFile(file);
	assert.ok(consumer, "Missing consumer source file");
	const index = program.getSourceFile(resolve(root, manifest.types));
	assert.ok(index, "Missing package types entry");
	checkModuleExports(program, index, declarations);
	const usages = collectUsages(consumer, program.getProject().checker, declarations);
	return { file, text, usages };
}
