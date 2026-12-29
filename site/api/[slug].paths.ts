import type { ApiSymbol, ApiModule } from "../../scripts/docs/api-model";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MarkdownRenderer } from "vitepress";
import { getApiDemoConfig } from "../.vitepress/demoRoutes";
import {
	formatImportSnippet,
	formatTypeSnippet,
	getApiSlug,
	getModuleDisplayName,
} from "../../scripts/docs/api-snippets.mjs";
import { fencedCode, preprocessJSDoc } from "../../scripts/docs/markdown.mjs";
import { getSiteMarkdownRenderer, withHtmlDisabled } from "../.vitepress/markdown";

const API_MODEL_PATH = resolve(import.meta.dirname, "../.generated/api-model.json");

function dedentCode(code: string): string {
	const lines = code.trim().split(/\r?\n/);
	if (lines.length <= 1) return lines[0] ?? "";
	// Line 1 is already trimmed by trim(); compute common leading indent across remaining non-empty lines.
	const tailNonEmpty = lines.slice(1).filter((l) => l.trim().length > 0);
	if (tailNonEmpty.length === 0) return lines.join("\n");
	const minIndent = Math.min(
		...tailNonEmpty.map((l) => {
			const match = /^([ \t]+)/.exec(l);
			return match ? match[1].length : 0;
		}),
	);
	if (minIndent === 0) return lines.join("\n");
	return [lines[0], ...lines.slice(1).map((l) => l.slice(minIndent))].join("\n");
}

function renderCodeBlock(md: MarkdownRenderer, code: string, defaultLang = "ts"): string {
	const trimmed = code.trim();
	const fenced = /^```([a-zA-Z0-9_-]*)\r?\n((?:(?!```)[\s\S])*)\r?\n```$/.exec(trimmed);
	const lang = fenced ? fenced[1] || defaultLang : defaultLang;
	const body = fenced ? fenced[2] : trimmed;
	return md.render(fencedCode(body, lang));
}

function renderJSDocBlock(
	md: MarkdownRenderer,
	text: string | undefined | null,
): string | undefined {
	if (!text?.trim()) return undefined;
	return withHtmlDisabled(md, () => md.render(preprocessJSDoc(text)));
}

function renderJSDocInline(
	md: MarkdownRenderer,
	text: string | undefined | null,
): string | undefined {
	if (!text?.trim()) return undefined;
	return withHtmlDisabled(md, () => md.renderInline(preprocessJSDoc(text)));
}

function stripLeadingSummary(
	description: string | undefined,
	summary: string | undefined,
): string | undefined {
	if (!description?.trim()) return undefined;
	const trimmedDesc = description.trim();
	const trimmedSummary = summary?.trim();
	if (trimmedSummary && trimmedDesc.startsWith(trimmedSummary)) {
		const remainder = trimmedDesc.slice(trimmedSummary.length).trim();
		return remainder || undefined;
	}
	return trimmedDesc;
}

function renderParamsDoc(
	md: MarkdownRenderer,
	paramsDoc: Record<string, string> | undefined,
): Record<string, string> | undefined {
	if (!paramsDoc) return undefined;
	const entries = Object.entries(paramsDoc);
	if (entries.length === 0) return undefined;
	return Object.fromEntries(entries.map(([k, v]) => [k, renderJSDocInline(md, v) ?? ""]));
}

function renderStringList(md: MarkdownRenderer, items: string[] | undefined): string[] | undefined {
	if (!items?.length) return undefined;
	return items.map((item) => renderJSDocInline(md, item) ?? "");
}

function renderDeprecated(
	md: MarkdownRenderer,
	deprecated: string | boolean | null | undefined,
): string | undefined {
	return typeof deprecated === "string" ? renderJSDocInline(md, deprecated) : undefined;
}

function enrichOverloads(md: MarkdownRenderer, overloads: ApiSymbol["overloads"]) {
	return overloads?.map((ov) => ({
		...ov,
		deprecatedHtml: renderDeprecated(md, ov.deprecated),
	}));
}

function enrichMembers(md: MarkdownRenderer, members: ApiSymbol["members"]) {
	if (!members) return undefined;
	return {
		...members,
		...(members.constructors
			? {
					constructors: members.constructors.map(
						({ summary, description, paramsDoc, throws: throwsList, ...rest }) => ({
							...rest,
							throwsHtml: renderStringList(md, throwsList),
							deprecatedHtml: renderDeprecated(md, rest.deprecated),
							summaryHtml: renderJSDocBlock(md, summary),
							descriptionHtml: renderJSDocBlock(md, description),
							paramsDocHtml: renderParamsDoc(md, paramsDoc),
						}),
					),
				}
			: {}),
		...(members.properties
			? {
					properties: members.properties.map(({ summary, description, ...rest }) => ({
						...rest,
						summaryHtml: renderJSDocInline(md, summary),
						descriptionHtml: renderJSDocBlock(md, description),
					})),
				}
			: {}),
		...(members.methods
			? {
					methods: members.methods.map(
						({
							summary,
							description,
							paramsDoc,
							returns,
							throws: throwsList,
							...rest
						}) => ({
							...rest,
							overloads: enrichOverloads(md, rest.overloads) ?? [],
							summaryHtml: renderJSDocBlock(md, summary),
							summaryInlineHtml: renderJSDocInline(md, summary),
							descriptionHtml: renderJSDocBlock(md, description),
							deprecatedHtml: renderDeprecated(md, rest.deprecated),
							paramsDocHtml: renderParamsDoc(md, paramsDoc),
							returnsHtml: renderJSDocInline(md, returns),
							throwsHtml: renderStringList(md, throwsList),
						}),
					),
				}
			: {}),
	};
}

function enrichUi5Metadata(md: MarkdownRenderer, ui5Meta: ApiSymbol["ui5Metadata"]) {
	if (!ui5Meta) return ui5Meta;
	return {
		...ui5Meta,
		properties: ui5Meta.properties.map(({ summary, ...rest }) => ({
			...rest,
			summaryHtml: renderJSDocInline(md, summary),
		})),
		aggregations: ui5Meta.aggregations.map(({ summary, ...rest }) => ({
			...rest,
			summaryHtml: renderJSDocInline(md, summary),
		})),
		associations: ui5Meta.associations.map(({ summary, ...rest }) => ({
			...rest,
			summaryHtml: renderJSDocInline(md, summary),
		})),
		events: ui5Meta.events.map(({ summary, parameters, ...rest }) => ({
			...rest,
			summaryHtml: renderJSDocBlock(md, summary),
			parameters: parameters.map(({ summary: pSummary, ...pRest }) => ({
				...pRest,
				summaryHtml: renderJSDocInline(md, pSummary),
			})),
		})),
	};
}

function enrichSymbol(md: MarkdownRenderer, sym: ApiSymbol) {
	const {
		summary,
		description,
		paramsDoc,
		returns,
		throws: throwsList,
		see,
		typeText,
		examples,
		values,
		members,
		ui5Metadata,
		...rest
	} = sym;
	const overviewDescription = sym.isDefault
		? stripLeadingSummary(description, summary)
		: description;
	return {
		...rest,
		...(rest.overloads ? { overloads: enrichOverloads(md, rest.overloads) } : {}),
		summaryHtml: renderJSDocBlock(md, summary),
		descriptionHtml: renderJSDocBlock(md, overviewDescription),
		deprecatedHtml: renderDeprecated(md, rest.deprecated),
		paramsDocHtml: renderParamsDoc(md, paramsDoc),
		returnsHtml: renderJSDocInline(md, returns),
		throwsHtml: renderStringList(md, throwsList),
		seeHtml: renderStringList(md, see),
		...(!sym.isDefault && typeText
			? { typeTextHtml: renderCodeBlock(md, formatTypeSnippet(sym), "ts") }
			: {}),
		...(examples?.length
			? { examplesHtml: examples.map((ex) => renderCodeBlock(md, dedentCode(ex), "ts")) }
			: {}),
		...(values
			? {
					values: values.map(({ summary: vSummary, ...vRest }) => ({
						...vRest,
						summaryHtml: renderJSDocInline(md, vSummary),
					})),
				}
			: {}),
		...(members ? { members: enrichMembers(md, members) } : {}),
		...(ui5Metadata ? { ui5Metadata: enrichUi5Metadata(md, ui5Metadata) } : {}),
	};
}

export default {
	async paths() {
		if (!existsSync(API_MODEL_PATH)) {
			throw new Error(
				`Missing ${API_MODEL_PATH}. Run "npm run docs:extract" before building or serving the docs site.`,
			);
		}
		const model = JSON.parse(readFileSync(API_MODEL_PATH, "utf8")) as {
			modules: ApiModule[];
		};
		const md = await getSiteMarkdownRenderer();

		return model.modules.map((mod) => {
			const slug = getApiSlug(mod.id);
			const moduleName = getModuleDisplayName(mod, slug);
			const sample = getApiDemoConfig(mod.moduleGroup, slug);
			const importSnippetHtml = renderCodeBlock(md, formatImportSnippet(mod), "ts");
			const symbols = mod.symbols.map((sym) => enrichSymbol(md, sym));

			return {
				params: {
					slug,
					title: moduleName,
					moduleId: mod.id,
					moduleFqn: mod.fqn,
					sourceFile: mod.sourceFile,
					importSnippetHtml,
					symbols,
					demoSamples: sample?.samples ?? [],
					demoRequiresBackend: Boolean(sample?.requiresBackend),
					recipeLink: sample?.recipe ?? null,
					guideLink: sample?.guide ?? null,
				},
			};
		});
	},
};
