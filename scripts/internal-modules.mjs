// Auto-derived list of internal helper modules excluded from the library's public
// TypeScript surface (packages/lib/dist/index.d.ts) and generated API docs.
// Any source file under packages/lib/src/ whose leading JSDoc AST node contains both
// `@file` and `@internal` tags is automatically discovered here — no manual path list.

import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

const LIB_SRC_DIR = resolve(import.meta.dirname, "../packages/lib/src");

// Only inspect each module's own exports. export * cannot forward a default.
export function discoverDefaultExports(files) {
	const program = ts.createProgram(files, { noLib: true, noResolve: true, types: [] });
	const checker = program.getTypeChecker();
	return new Set(
		files.filter((file) => {
			const symbol = checker.getSymbolAtLocation(program.getSourceFile(file));
			return (
				symbol && checker.getExportsOfModule(symbol).some((item) => item.name === "default")
			);
		}),
	);
}

/**
 * Inspect the leading JSDoc AST node of a TypeScript file using the TypeScript compiler API.
 *
 * @param {string} fileName
 * @param {string} sourceText
 * @returns {boolean}
 */
function hasLeadingInternalFileJsDoc(fileName, sourceText) {
	const sf = ts.createSourceFile(
		fileName,
		sourceText,
		ts.ScriptTarget.Latest,
		true,
		ts.ScriptKind.TS,
	);
	const firstStmt = sf.statements[0];
	if (!firstStmt) {
		return false;
	}
	// TypeScript attaches leading JSDoc nodes to statements via the internal `jsDoc` property.
	const jsDocs = /** @type {{ jsDoc?: readonly ts.JSDoc[] }} */ (firstStmt).jsDoc;
	const firstJsDoc = jsDocs?.[0];
	if (!firstJsDoc?.tags) {
		return false;
	}
	const tagNames = new Set(firstJsDoc.tags.map((t) => t.tagName.text));
	return tagNames.has("file") && tagNames.has("internal");
}

/**
 * Scan `srcDir` for internal modules marked with a leading `@file` + `@internal` JSDoc block.
 *
 * @param {string} [srcDir]
 * @returns {ReadonlySet<string>} Source-relative POSIX paths (e.g. `"spatial/StateText.ts"`).
 */
export function discoverInternalSrcPaths(srcDir = LIB_SRC_DIR) {
	const found = [];
	for (const rel of globSync("**/*.ts", { cwd: srcDir })) {
		const posixRel = rel.replaceAll("\\", "/");
		if (posixRel.endsWith(".d.ts") || posixRel.endsWith("Renderer.ts")) {
			continue;
		}
		const sourceText = readFileSync(resolve(srcDir, rel), "utf8");
		if (hasLeadingInternalFileJsDoc(posixRel, sourceText)) {
			found.push(posixRel);
		}
	}
	found.sort();
	return new Set(found);
}

/**
 * Source-relative paths under `packages/lib/src/` marked with `@file` + `@internal`
 * (e.g. `"spatial/StateText.ts"`).
 *
 * @type {ReadonlySet<string>}
 */
export const INTERNAL_SRC_PATHS = discoverInternalSrcPaths();
