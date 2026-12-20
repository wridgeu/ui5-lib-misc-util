import * as ts from "typescript/ast";
import { API } from "typescript/sync";

// Share one native compiler process across the scripts imported by each CLI.
export const api = new API();
process.once("beforeExit", () => api.close());

/**
 * Local bindings exposed by export assignments or named export lists.
 * @param {readonly ts.Statement[]} statements
 * @param {{valuesOnly?: boolean}} [options]
 */
export function collectIndirectExportNames(statements, { valuesOnly = false } = {}) {
	/** @type {Set<string>} */
	const exported = new Set();
	for (const stmt of statements) {
		if (ts.isExportAssignment(stmt) && ts.isIdentifier(stmt.expression)) {
			exported.add(stmt.expression.text);
		} else if (
			ts.isExportDeclaration(stmt) &&
			!stmt.moduleSpecifier &&
			stmt.exportClause &&
			ts.isNamedExports(stmt.exportClause)
		) {
			for (const spec of stmt.exportClause.elements) {
				if (!valuesOnly || !ts.isTypeOnlyExportDeclaration(spec)) {
					exported.add((spec.propertyName ?? spec.name).text);
				}
			}
		}
	}
	return exported;
}
