import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import * as ts from "typescript/ast";
import { api, collectIndirectExportNames } from "./typescript.mjs";

/** @typedef {{ file: string, line: number, name: string, message: string }} Violation */

const DEFAULT_DIST_DIR = resolve(
	import.meta.dirname,
	"../packages/lib/dist/resources/ui5/misc/util",
);

/**
 * @param {ts.SourceFile} sf
 * @param {string} filePath
 * @param {ts.VariableStatement} stmt
 * @param {ReadonlySet<string>} exportedNames
 * @param {Violation[]} violations
 */
function checkVariableStatement(sf, filePath, stmt, exportedNames, violations) {
	const isExported = stmt.modifiers?.some(ts.isExportKeyword);
	const documented = ts
		.getJSDocCommentsAndTags(stmt)
		.some((doc) => ts.isJSDoc(doc) && doc.comment?.length);
	for (const decl of stmt.declarationList.declarations) {
		if (!ts.isIdentifier(decl.name)) continue;
		const name = decl.name.text;
		if (!isExported && !exportedNames.has(name)) continue;
		const collapsed = decl.type?.kind === ts.SyntaxKind.AnyKeyword;
		if (documented && !collapsed) continue;
		violations.push({
			file: filePath,
			line: sf.getLineAndCharacterOfPosition(decl.getStart(sf)).line + 1,
			name,
			message: collapsed
				? `Exported declaration "${name}" collapsed to "any" in emitted .d.ts.`
				: `Exported variable "${name}" has no JSDoc description in emitted .d.ts.`,
		});
	}
}

/**
 * @param {ts.ClassElement} member
 */
function isPublicStaticAnyRenderer(member) {
	return (
		ts.isPropertyDeclaration(member) &&
		ts.isIdentifier(member.name) &&
		member.name.text === "renderer" &&
		member.modifiers?.some(ts.isStaticKeyword) &&
		!(
			ts.getCombinedModifierFlags(member) &
			(ts.ModifierFlags.Private | ts.ModifierFlags.Protected)
		) &&
		member.type?.kind === ts.SyntaxKind.AnyKeyword
	);
}

/**
 * @param {ts.SourceFile} sf
 * @param {string} filePath
 * @param {ts.ClassDeclaration} stmt
 * @param {ReadonlySet<string>} exportedNames
 * @param {Violation[]} violations
 */
function checkClassDeclaration(sf, filePath, stmt, exportedNames, violations) {
	if (!stmt.name) return;
	const className = stmt.name.text;
	if (!stmt.modifiers?.some(ts.isExportKeyword) && !exportedNames.has(className)) return;
	for (const member of stmt.members) {
		if (isPublicStaticAnyRenderer(member)) {
			violations.push({
				file: filePath,
				line: sf.getLineAndCharacterOfPosition(member.getStart(sf)).line + 1,
				name: `${className}.renderer`,
				message: `Exported "${className}.renderer" collapsed to "any" in emitted .d.ts.`,
			});
		}
	}
}

/**
 * @param {ts.SourceFile} sf
 * @param {string} filePath
 * @param {readonly ts.Statement[]} statements
 * @param {Violation[]} violations
 */
function checkStatements(sf, filePath, statements, violations) {
	const exportedNames = collectIndirectExportNames(statements, { valuesOnly: true });
	for (const stmt of statements) {
		if (ts.isModuleDeclaration(stmt) && stmt.body && ts.isModuleBlock(stmt.body)) {
			checkStatements(sf, filePath, stmt.body.statements, violations);
		} else if (ts.isVariableStatement(stmt)) {
			checkVariableStatement(sf, filePath, stmt, exportedNames, violations);
		} else if (ts.isClassDeclaration(stmt)) {
			checkClassDeclaration(sf, filePath, stmt, exportedNames, violations);
		}
	}
}

/**
 * Checks exported variables for missing descriptions and type loss in the
 * emitted declarations. Also checks public static renderers for `any`.
 * @param {string} filePath
 * @param {string} content
 */
export function checkDtsSource(filePath, content) {
	// TS 7.1.2's AST encoder can read before offset zero when a leading
	// numeric literal expands (e.g. 1e20). Padding keeps line numbers intact.
	using lease = api.createSourceFile(filePath, " ".repeat(32) + content);
	const sf = lease.sourceFile;
	/** @type {Violation[]} */
	const violations = [];
	checkStatements(sf, filePath, sf.statements, violations);
	return violations;
}

/**
 * Checks all non-generated emitted `.d.ts` files under `distDir`.
 */
export function checkDistDts(distDir = DEFAULT_DIST_DIR) {
	const entries = readdirSync(distDir, { recursive: true, withFileTypes: true });
	/** @type {Violation[]} */
	const violations = [];
	let filesChecked = 0;
	for (const entry of entries) {
		if (!entry.isFile() || !entry.name.endsWith(".d.ts") || entry.name.endsWith(".gen.d.ts")) {
			continue;
		}
		filesChecked++;
		const full = join(entry.parentPath, entry.name);
		const rel = relative(distDir, full).replaceAll("\\", "/");
		violations.push(...checkDtsSource(rel, readFileSync(full, "utf8")));
	}
	return { filesChecked, violations };
}

if (import.meta.main) {
	const distDir = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_DIST_DIR;
	const { filesChecked, violations } = checkDistDts(distDir);
	if (violations.length > 0) {
		console.error(`check-dist-dts: found ${violations.length} declaration issue(s):`);
		for (const v of violations) {
			console.error(`  ${v.file}:${v.line} — ${v.message}`);
		}
		process.exit(1);
	}
	console.log(`check-dist-dts: OK (${filesChecked} emitted .d.ts files checked)`);
}
