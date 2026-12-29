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

/** @param {{name: string, visibility?: string, abstract?: boolean, static?: boolean, optional?: boolean}} member */
function memberName(member) {
	const visibility = member.visibility === "protected" ? "protected " : "";
	const modifier = member.abstract ? "abstract " : member.static ? "static " : "";
	return `${visibility}${modifier}${member.name}${member.optional ? "?" : ""}`;
}

/**
 * @param {Pick<ApiSymbol, "since" | "deprecated">} member
 * @param {ApiSymbol} owner
 */
function memberStatus(member, owner) {
	const labels = [];
	if (member.since && member.since !== owner.since) labels.push(`@since ${member.since}`);
	if (member.deprecated) {
		labels.push(
			typeof member.deprecated === "string"
				? `Deprecated: ${stripInlineMarkdown(member.deprecated)}`
				: "Deprecated",
		);
	}
	return labels.length ? ` (${labels.join(", ")})` : "";
}

/** Format the behavioral contract once for all overloads.
 * @param {Pick<ApiSymbol, "paramsDoc" | "returns" | "throws">} doc
 */
function callableDetails(doc) {
	const details = Object.entries(doc.paramsDoc ?? {}).map(
		([name, description]) => `${codeSpan(name)}: ${stripInlineMarkdown(description)}`,
	);
	if (doc.returns) details.push(`Returns: ${stripInlineMarkdown(doc.returns)}`);
	for (const text of doc.throws ?? []) details.push(`Throws: ${stripInlineMarkdown(text)}`);
	return details;
}

/** @param {ApiSymbol} sym */
function formatMemberLines(sym) {
	const lines = [];
	for (const ctor of sym.members?.constructors ?? []) {
		const restricted = sym.abstract || ctor.visibility === "protected";
		const label = restricted ? "Base constructor (subclasses only)" : "Constructor";
		const signature = codeSpan((restricted ? "" : "new ") + sym.name + ctor.signature);
		lines.push(`${label}: ${signature}${memberStatus(ctor, sym)}`);
		if (ctor.summary) lines.push(stripInlineMarkdown(ctor.summary));
		const details = callableDetails(ctor);
		if (details.length) lines.push(details.map((detail) => "- " + detail).join("\n"));
	}
	const props = sym.members?.properties ?? [];
	if (props.length) {
		const members = props.map(
			(p) => codeSpan(`${memberName(p)}: ${p.type}`) + memberStatus(p, sym),
		);
		lines.push(`Members: ${members.join(", ")}`);
	}
	const methods = sym.members?.methods ?? [];
	if (methods.length) {
		const entries = methods.map((method) => {
			const signatures = method.overloads.map(
				(ov) =>
					codeSpan(memberName(method) + ov.signature) +
					(method.deprecated ? "" : memberStatus(ov, sym)),
			);
			const summary = method.summary ? " — " + stripInlineMarkdown(method.summary) : "";
			return [
				`- ${signatures.join(" · ")}${memberStatus(method, sym)}${summary}`,
				...callableDetails(method).map((detail) => "  - " + detail),
			].join("\n");
		});
		lines.push("Methods:\n\n" + entries.join("\n"));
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
			codeSpan(value !== undefined && value !== name ? `${name} = ${value}` : name || '""'),
		);
		lines.push(`Values: ${values.join(", ")}`);
	} else if (sym.typeText) {
		lines.push(fencedCode(formatTypeSnippet(sym)));
	}
	if (sym.runtimeConstant) {
		const runtime = `Use ${codeSpan(`lib.${sym.runtimeConstant}`)} at runtime with ${codeSpan('import lib from "ui5/misc/util/library";')}`;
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
		const source = codeSpan(sym.reExportedFrom);
		const reference = sym.external
			? source
			: `[${source}](${urlBase}api/${getApiSlug(sym.reExportedFrom)}.md)`;
		lines.push(`Re-exported from ${reference}.`);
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
		const sigs = sym.overloads.map(
			(ov) =>
				codeSpan(sym.name + ov.signature) + (sym.deprecated ? "" : memberStatus(ov, sym)),
		);
		lines.push(`Signature: ${sigs.join("; ")}`);
		const details = callableDetails(sym);
		if (details.length) lines.push(details.map((detail) => "- " + detail).join("\n"));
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
