/** @import {ApiModule, ApiSymbol} from "./api-model.ts" */

/** @param {string} moduleId */
export function getApiSlug(moduleId) {
	return moduleId.replace(/^ui5\/misc\/util\//, "");
}

/**
 * @param {{symbols: ReadonlyArray<Pick<ApiSymbol, "isDefault" | "name">>}} mod
 * @param {string} slug
 */
export function getModuleDisplayName(mod, slug) {
	if (slug === "library") return "ui5.misc.util";
	return mod.symbols.find((s) => s.isDefault)?.name ?? slug.split("/").at(-1) ?? slug;
}

/** Registered UI5 enums are accessed at runtime via the library namespace.
 * @param {ApiSymbol} sym
 */
export function isTypeImport(sym) {
	return (
		sym.kind === "type" ||
		sym.kind === "interface" ||
		(sym.kind === "enum" && Boolean(sym.isUi5Type))
	);
}

/** Show both export forms without reproducing a large module's entire inventory.
 * @param {ApiModule} mod
 */
export function formatImportSnippet(mod) {
	const primary = mod.symbols.find((s) => s.isDefault);
	const named = mod.symbols.filter((s) => !s.isDefault);
	const from = `from "${mod.id}";`;
	const lines = [];
	// TypeScript disallows combining a type-only default with named bindings.
	if (primary && isTypeImport(primary)) lines.push(`import type ${primary.name} ${from}`);
	const defaultName = primary && !isTypeImport(primary) ? primary.name : "";
	if (!named.length) {
		if (defaultName) lines.push(`import ${defaultName} ${from}`);
		return lines.join("\n");
	}
	const prefix = defaultName ? `${defaultName}, ` : "";
	const names = named.slice(0, 6).map((s) => (isTypeImport(s) ? `type ${s.name}` : s.name));
	if (named.length > names.length) names.push("/* ... */");
	const single = `import ${prefix}{ ${names.join(", ")} } ${from}`;
	lines.push(
		single.length <= 80 ? single : `import ${prefix}{\n\t${names.join(",\n\t")}\n} ${from}`,
	);
	return lines.join("\n");
}

/** @param {ApiSymbol} sym */
export function declarationName(sym) {
	const parameters = sym.typeParameters?.length ? `<${sym.typeParameters.join(", ")}>` : "";
	return sym.name + parameters;
}

/** @param {ApiSymbol} sym */
export function formatTypeSnippet(sym) {
	const text = (sym.typeText ?? "").trim();
	if (sym.kind === "type" || sym.kind === "enum") {
		const separator = text.startsWith("|") ? "\n\t" : " ";
		return `type ${declarationName(sym)} =${separator}${text};`;
	}
	if (sym.kind === "const") return `declare const ${sym.name}: ${text};`;
	return text;
}
