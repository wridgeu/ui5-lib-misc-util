import {
	declarationName,
	formatImportSnippet,
	formatTypeSnippet,
	getApiSlug,
	isTypeImport,
} from "./api-snippets.mjs";
import { codeSpan, fencedCode, stripInlineMarkdown } from "./markdown.mjs";
import { GITHUB_REPO_URL } from "./versions.mjs";

/** @import {ApiModule, ApiSymbol, InheritanceEntry} from "./api-model.ts" */

/** @param {NonNullable<ApiSymbol["ui5Metadata"]>} meta */
function formatUi5MetadataLines(meta) {
	const lines = [];
	if (meta.properties.length) {
		const props = meta.properties.map((p) => {
			const def = p.defaultValue !== undefined ? ` = ${JSON.stringify(p.defaultValue)}` : "";
			return codeSpan(`${p.name}: ${p.type}${def}`);
		});
		lines.push(`Properties: ${props.join(", ")}`);
	}
	for (const [label, relations] of Object.entries({
		Aggregations: meta.aggregations,
		Associations: meta.associations,
	})) {
		if (!relations.length) continue;
		const items = relations.map((r) => {
			const isDefault =
				r.isDefault || (label === "Aggregations" && r.name === meta.defaultAggregation);
			return `${codeSpan(`${r.name}: ${r.type}`)} (${r.cardinality}${isDefault ? ", default" : ""})`;
		});
		lines.push(`${label}: ${items.join(", ")}`);
	}
	if (meta.events.length) {
		const events = meta.events.map((event) => {
			const params = event.parameters.map((p) => `${p.name}: ${p.type}`).join(", ");
			const signature = params ? `${event.name}({ ${params} })` : event.name;
			const cancel = event.allowPreventDefault
				? " (cancelable synchronously with `preventDefault()`)"
				: "";
			return codeSpan(signature) + cancel;
		});
		lines.push(`Events: ${events.join(", ")}`);
	}
	return lines;
}

/** @param {{name: string, visibility?: string, static?: boolean, optional?: boolean}} member */
function memberName(member) {
	const visibility = member.visibility === "protected" ? "protected " : "";
	return `${visibility}${member.static ? "static " : ""}${member.name}${member.optional ? "?" : ""}`;
}

/** @param {ApiSymbol} sym */
function formatMemberLines(sym) {
	const lines = [];
	const constructors = sym.members?.constructors ?? [];
	for (const ctor of constructors) {
		if (sym.abstract || ctor.visibility === "protected") {
			lines.push(
				`Base constructor (subclasses only): ${codeSpan(sym.name + ctor.signature)}`,
			);
		} else {
			lines.push(`Constructor: ${codeSpan(`new ${sym.name}${ctor.signature}`)}`);
		}
	}
	const props = sym.members?.properties ?? [];
	if (props.length) {
		const members = props.map((p) => codeSpan(`${memberName(p)}: ${p.type}`));
		lines.push(`Members: ${members.join(", ")}`);
	}
	const methods = sym.members?.methods ?? [];
	if (methods.length) {
		const sigs = methods.flatMap((m) =>
			m.overloads.map((ov) => codeSpan(memberName(m) + ov.signature)),
		);
		lines.push(`Methods: ${sigs.join(", ")}`);
	}
	return lines;
}

/**
 * Link local declarations to the module that defines their inherited members.
 * @param {InheritanceEntry} entry
 * @param {string} urlBase
 */
function formatBase(entry, urlBase) {
	return entry.apiSlug
		? `[${codeSpan(entry.name)}](${urlBase}api/${entry.apiSlug}.md)`
		: codeSpan(entry.fqn);
}

/** @param {ApiSymbol} sym @param {string} urlBase */
function formatTypeLines(sym, urlBase) {
	const lines = [];
	if (sym.values?.length) {
		const values = sym.values.map(({ name, value }) =>
			codeSpan(value !== undefined && value !== name ? `${name} = ${value}` : name),
		);
		lines.push(`Values: ${values.join(", ")}`);
	} else if (sym.typeText) {
		lines.push(fencedCode(formatTypeSnippet(sym)));
	}
	if (sym.isUi5Type && sym.kind === "enum") {
		const runtime = `Use ${codeSpan(`lib.${sym.name}`)} at runtime with ${codeSpan('import lib from "ui5/misc/util/library";')}`;
		lines.push(
			sym.fqn.includes(".spatial.")
				? `${runtime}. See [spatial enums in XML views](${urlBase}guides/controls/contracts.md#using-spatial-enums-in-xml-views).`
				: `${runtime}.`,
		);
	}
	return lines;
}

/** @param {ApiSymbol} sym */
function symbolHeading(sym) {
	const kind = sym.abstract ? `abstract ${sym.kind}` : sym.kind;
	const binding = sym.isDefault ? "default export" : "named export";
	const labels = [kind, binding];
	if (isTypeImport(sym)) labels.push("type-only import");
	if (sym.since) labels.push(`@since ${sym.since}`);
	return `#### ${codeSpan(declarationName(sym))} (${labels.join(", ")})`;
}

/**
 * Render one symbol for both the standalone Markdown page and full reference.
 * @param {ApiSymbol} sym
 * @param {string} urlBase
 */
export function formatSymbolCompact(sym, urlBase) {
	const lines = [symbolHeading(sym)];
	if (sym.deprecated) {
		const note =
			typeof sym.deprecated === "string" ? stripInlineMarkdown(sym.deprecated) : "yes";
		lines.push(`Deprecated: ${note}`);
	}
	if (sym.summary) lines.push(stripInlineMarkdown(sym.summary));
	if (sym.reExportedFrom) {
		const href = `${urlBase}api/${getApiSlug(sym.reExportedFrom)}.md`;
		lines.push(`Re-exported from [${codeSpan(sym.reExportedFrom)}](${href}).`);
	}
	if (sym.inheritanceChain?.length) {
		lines.push(
			`Extends: ${sym.inheritanceChain.map((entry) => formatBase(entry, urlBase)).join(" → ")}`,
		);
	}
	if (sym.implementsChain?.length) {
		lines.push(
			`Implements: ${sym.implementsChain.map((entry) => formatBase(entry, urlBase)).join(", ")}`,
		);
	}
	lines.push(...formatTypeLines(sym, urlBase));
	if (sym.overloads?.length) {
		const sigs = sym.overloads.map((ov) => codeSpan(sym.name + ov.signature));
		lines.push(`Signature: ${sigs.join("; ")}`);
	}
	if (sym.ui5Metadata) lines.push(...formatUi5MetadataLines(sym.ui5Metadata));
	lines.push(...formatMemberLines(sym));
	return lines.join("\n\n");
}

/**
 * Generate the same import and declarations for both views of the module.
 * @param {ApiModule} mod
 * @param {string} urlBase
 * @param {string} repoRef
 */
export function renderApiModule(mod, urlBase, repoRef) {
	const slug = getApiSlug(mod.id);
	const url = `${urlBase}api/${slug}`;
	const source = `[${codeSpan(mod.sourceFile)}](${GITHUB_REPO_URL}/blob/${repoRef}/${mod.sourceFile})`;
	const content = [
		fencedCode(formatImportSnippet(mod)),
		...mod.symbols.map((sym) => formatSymbolCompact(sym, urlBase)),
	].join("\n\n");
	return {
		slug,
		standalone: `# ${codeSpan(mod.id)}\n\nSource: ${source} | [HTML docs](${url})\n\n${content}\n`,
		bundled: `### ${codeSpan(mod.id)}\n\nSource: ${source} | [Markdown](${url}.md)\n\n${content}\n`,
	};
}
