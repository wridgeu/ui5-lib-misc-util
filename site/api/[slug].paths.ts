import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createMarkdownRenderer, type MarkdownRenderer } from "vitepress";

const API_MODEL_PATH = resolve(import.meta.dirname, "../.generated/api-model.json");

interface RawConstructor {
	summary?: string;
	description?: string;
	paramsDoc?: Record<string, string>;
	[key: string]: unknown;
}

interface RawMethod {
	summary?: string;
	description?: string;
	deprecated?: string | boolean | null;
	paramsDoc?: Record<string, string>;
	returns?: string | null;
	throws?: string[];
	[key: string]: unknown;
}

interface RawProperty {
	summary?: string;
	description?: string;
	[key: string]: unknown;
}

interface RawUi5Metadata {
	properties: Array<{ summary?: string; [key: string]: unknown }>;
	aggregations: Array<{ summary?: string; [key: string]: unknown }>;
	associations: Array<{ summary?: string; [key: string]: unknown }>;
	events: Array<{
		summary?: string;
		parameters: Array<{ summary?: string; [key: string]: unknown }>;
		[key: string]: unknown;
	}>;
	[key: string]: unknown;
}

interface RawApiSymbol {
	name: string;
	kind: string;
	isDefault: boolean;
	summary?: string;
	description?: string;
	deprecated?: string | boolean | null;
	paramsDoc?: Record<string, string>;
	returns?: string | null;
	throws?: string[];
	see?: string[];
	typeParameters?: string[];
	typeText?: string;
	examples?: string[];
	values?: Array<{ name: string; value?: string; summary?: string }>;
	members?: {
		constructors?: RawConstructor[];
		properties?: RawProperty[];
		methods?: RawMethod[];
	};
	ui5Metadata?: RawUi5Metadata | null;
	[key: string]: unknown;
}

interface RawApiModule {
	id: string;
	fqn: string;
	moduleGroup: string;
	sourceFile: string;
	symbols: RawApiSymbol[];
}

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
	const maxTicks = Math.max(2, ...(body.match(/`+/g) ?? []).map((m) => m.length));
	const fence = "`".repeat(maxTicks + 1);
	return md.render(`${fence}${lang}\n${body}\n${fence}`);
}

function formatImportSnippet(mod: RawApiModule): string {
	const defaultSym = mod.symbols.find((s) => s.isDefault);
	if (defaultSym) {
		const isTypeOnly =
			defaultSym.kind === "interface" || defaultSym.kind === "type" || defaultSym.kind === "enum";
		return `import ${isTypeOnly ? "type " : ""}${defaultSym.name} from "${mod.id}";`;
	}
	const names = mod.symbols
		.slice(0, 6)
		.map((s) =>
			s.kind === "interface" || s.kind === "type" || s.kind === "enum" ? `type ${s.name}` : s.name,
		);
	const hasMore = mod.symbols.length > 6;
	const suffix = hasMore ? ", /* ... */" : "";
	const singleLine = `import { ${names.join(", ")}${suffix} } from "${mod.id}";`;
	if (singleLine.length <= 80) return singleLine;
	const lines = names.map((n) => `\t${n},`);
	if (hasMore) lines.push("\t/* ... */");
	return `import {\n${lines.join("\n")}\n} from "${mod.id}";`;
}

function formatTypeSnippet(sym: RawApiSymbol): string {
	const text = (sym.typeText ?? "").trim();
	if (sym.kind === "type" || sym.kind === "enum") {
		const typeParams = sym.typeParameters?.length ? `<${sym.typeParameters.join(", ")}>` : "";
		if (text.startsWith("|")) {
			return `type ${sym.name}${typeParams} =\n\t${text};`;
		}
		return `type ${sym.name}${typeParams} = ${text};`;
	}
	if (sym.kind === "const") {
		return `declare const ${sym.name}: ${text};`;
	}
	return text;
}

function preprocessJSDoc(text: string): string {
	return text.replace(
		/\{@link\s+([^}|\s]+)(?:[\s|]+([^}]+))?\}/g,
		(_m, target: string, label?: string) => {
			const cleanLabel = label?.trim();
			if (/^https?:\/\//i.test(target)) {
				return `[${cleanLabel || target}](${target})`;
			}
			return cleanLabel ? cleanLabel : `\`${target}\``;
		},
	);
}

function withHtmlDisabled<T>(md: MarkdownRenderer, fn: () => T): T {
	// Temporarily disable raw HTML parsing while rendering JSDoc markdown, then restore the
	// shared VitePress renderer's original `html` setting so Vue components in `.md` pages work.
	const prevHtml = md.options.html;
	md.options.html = false;
	try {
		return fn();
	} finally {
		md.options.html = prevHtml;
	}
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

function enrichMembers(md: MarkdownRenderer, members: RawApiSymbol["members"]) {
	if (!members) return undefined;
	return {
		...members,
		...(members.constructors
			? {
					constructors: members.constructors.map(
						({ summary, description, paramsDoc, ...rest }) => ({
							...rest,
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
						({ summary, description, paramsDoc, returns, throws: throwsList, ...rest }) => ({
							...rest,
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

function enrichUi5Metadata(md: MarkdownRenderer, ui5Meta: RawApiSymbol["ui5Metadata"]) {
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

function enrichSymbol(md: MarkdownRenderer, sym: RawApiSymbol) {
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

const DEMO_ROUTES: Record<
	string,
	{ route: string; requiresBackend?: boolean; recipe: string; guide: string }
> = {
	actions: {
		route: "actions",
		recipe: "/guides/recipes/actions",
		guide: "/guides/modules/actions",
	},
	dialog: { route: "dialog", recipe: "/guides/recipes/dialog", guide: "/guides/modules/dialog" },
	focus: { route: "focus", recipe: "/guides/recipes/focus", guide: "/guides/modules/focus" },
	messageBoxSequencer: {
		route: "message-box-sequencer",
		recipe: "/guides/recipes/message-box-sequencer",
		guide: "/guides/modules/message-box-sequencer",
	},
	messaging: {
		route: "messaging",
		recipe: "/guides/recipes/messaging",
		guide: "/guides/modules/messaging",
	},
	odata: {
		route: "odata-promisifier",
		requiresBackend: true,
		recipe: "/guides/recipes/odata",
		guide: "/guides/modules/odata",
	},
	scanner: {
		route: "scanner",
		recipe: "/guides/recipes/scanner",
		guide: "/guides/modules/scanner",
	},
	websocket: {
		route: "websocket",
		requiresBackend: true,
		recipe: "/guides/recipes/websocket",
		guide: "/guides/modules/websocket",
	},
	"gridvis/cellgrid": {
		route: "gridvis-cellgrid",
		recipe: "/guides/recipes/gridvis-cellgrid",
		guide: "/guides/controls/cellgrid",
	},
	"gridvis/basiccellgrid": {
		route: "gridvis-basiccellgrid",
		recipe: "/guides/recipes/gridvis-basiccellgrid",
		guide: "/guides/controls/basiccellgrid",
	},
	"gridvis/compartmentgrid": {
		route: "gridvis-compartmentgrid",
		recipe: "/guides/recipes/gridvis-compartmentgrid",
		guide: "/guides/controls/compartmentgrid",
	},
	"gridvis/dynamicgrid": {
		route: "gridvis-dynamicgrid",
		recipe: "/guides/recipes/gridvis-dynamicgrid",
		guide: "/guides/controls/dynamicgrid",
	},
};

export default {
	async paths() {
		if (!existsSync(API_MODEL_PATH)) {
			throw new Error(
				`Missing ${API_MODEL_PATH}. Run "npm run docs:extract" before building or serving the docs site.`,
			);
		}
		const model = JSON.parse(readFileSync(API_MODEL_PATH, "utf8")) as {
			modules: RawApiModule[];
		};
		// Keep default options (do not pass `{ html: false }`): VitePress shares renderer state during
		// build, and disabling HTML here breaks Vue component parsing in `[slug].md`. Fenced code blocks
		// are always HTML-escaped by markdown-it/Shiki regardless of the `html` option.
		const md = await createMarkdownRenderer(resolve(import.meta.dirname, ".."));

		return model.modules.map((mod) => {
			const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
			const defaultSym = mod.symbols.find((s) => s.isDefault);
			const moduleName =
				slug === "library" ? "ui5.misc.util" : (defaultSym?.name ?? slug.split("/").at(-1) ?? slug);
			const sample = DEMO_ROUTES[mod.moduleGroup];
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
					demoRoute: sample?.route ?? null,
					demoRequiresBackend: Boolean(sample?.requiresBackend),
					recipeLink: sample?.recipe ?? null,
					guideLink: sample?.guide ?? null,
				},
			};
		});
	},
};
