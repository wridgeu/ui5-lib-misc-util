import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const DEFAULT_DIST_DIR = resolve(
	import.meta.dirname,
	"../packages/lib/dist/resources/ui5/misc/util",
);

function hasExportModifier(node) {
	return Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
}

function getLine(sf, pos) {
	return sf.getLineAndCharacterOfPosition(pos).line + 1;
}

function collectExportedNames(statements) {
	const exported = new Set();
	for (const stmt of statements) {
		if (ts.isExportAssignment(stmt) && ts.isIdentifier(stmt.expression)) {
			exported.add(stmt.expression.text);
		} else if (
			ts.isExportDeclaration(stmt) &&
			stmt.exportClause &&
			ts.isNamedExports(stmt.exportClause)
		) {
			for (const spec of stmt.exportClause.elements) {
				exported.add((spec.propertyName ?? spec.name).text);
			}
		}
	}
	return exported;
}

function checkVariableStatement(sf, filePath, stmt, exportedNames, violations) {
	const isExported = hasExportModifier(stmt);
	for (const decl of stmt.declarationList.declarations) {
		if (!ts.isIdentifier(decl.name)) continue;
		const name = decl.name.text;
		if (!isExported && !exportedNames.has(name)) continue;
		if (decl.type?.kind === ts.SyntaxKind.AnyKeyword) {
			violations.push({
				file: filePath,
				line: getLine(sf, decl.getStart(sf)),
				name,
				message: `Exported declaration "${name}" collapsed to "any" in emitted .d.ts.`,
			});
		}
	}
}

function checkClassDeclaration(sf, filePath, stmt, exportedNames, violations) {
	if (!stmt.name) return;
	const className = stmt.name.text;
	if (!hasExportModifier(stmt) && !exportedNames.has(className)) return;
	for (const member of stmt.members) {
		if (
			ts.isPropertyDeclaration(member) &&
			ts.isIdentifier(member.name) &&
			member.name.text === "renderer" &&
			member.type?.kind === ts.SyntaxKind.AnyKeyword
		) {
			violations.push({
				file: filePath,
				line: getLine(sf, member.getStart(sf)),
				name: `${className}.renderer`,
				message: `Exported "${className}.renderer" collapsed to "any" in emitted .d.ts.`,
			});
		}
	}
}

function checkStatements(sf, filePath, statements, violations) {
	const exportedNames = collectExportedNames(statements);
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
 * Inspects a single emitted `.d.ts` source string for exported declarations or
 * `static renderer` properties that collapsed to `any` during declaration emit.
 */
export function checkDtsSource(filePath, content) {
	const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);
	const violations = [];
	checkStatements(sf, filePath, sf.statements, violations);
	return violations;
}

function walkDtsFiles(dir, out = []) {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		const st = statSync(full);
		if (st.isDirectory()) {
			walkDtsFiles(full, out);
		} else if (entry.endsWith(".d.ts") && !entry.endsWith(".gen.d.ts")) {
			out.push(full);
		}
	}
	return out;
}

/**
 * Checks all non-generated emitted `.d.ts` files under `distDir`.
 */
export function checkDistDts(distDir = DEFAULT_DIST_DIR) {
	const files = walkDtsFiles(distDir);
	const violations = [];
	for (const file of files) {
		const rel = relative(distDir, file).replaceAll("\\", "/");
		violations.push(...checkDtsSource(rel, readFileSync(file, "utf8")));
	}
	return { filesChecked: files.length, violations };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const distDir = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_DIST_DIR;
	const { filesChecked, violations } = checkDistDts(distDir);
	if (violations.length > 0) {
		console.error(`check-dist-dts: found ${violations.length} exported "any" collapse(s):`);
		for (const v of violations) {
			console.error(`  ${v.file}:${v.line} — ${v.message}`);
		}
		process.exit(1);
	}
	console.log(
		`check-dist-dts: OK (${filesChecked} emitted .d.ts files checked, 0 "any" collapses)`,
	);
}
