// Shared by the extractor, VitePress page loader and Vue renderer.
// HTML fields are populated by the page loader.
interface ParamInfo {
	name: string;
	type: string;
	optional?: boolean;
	rest?: boolean;
}

interface OverloadInfo {
	signature: string;
	params: ParamInfo[];
	returnType: string;
	deprecated?: string | boolean | null;
	deprecatedHtml?: string;
}

interface ConstructorInfo extends OverloadInfo {
	visibility?: string;
	throws?: string[];
	throwsHtml?: string[];
	since?: string | null;
	summary?: string;
	summaryHtml?: string;
	description?: string;
	descriptionHtml?: string;
	paramsDoc?: Record<string, string>;
	paramsDocHtml?: Record<string, string>;
}

export interface MethodInfo {
	name: string;
	abstract?: boolean;
	optional?: boolean;
	static?: boolean;
	visibility?: string;
	overloads: OverloadInfo[];
	summary?: string;
	summaryHtml?: string;
	summaryInlineHtml?: string;
	description?: string;
	descriptionHtml?: string;
	since?: string | null;
	deprecated?: string | boolean | null;
	deprecatedHtml?: string;
	paramsDoc?: Record<string, string>;
	paramsDocHtml?: Record<string, string>;
	returns?: string | null;
	returnsHtml?: string;
	throws?: string[];
	throwsHtml?: string[];
}

export interface Ui5MetaProp {
	name: string;
	type: string;
	group?: string;
	defaultValue?: unknown;
	summary?: string;
	summaryHtml?: string;
	since?: string | null;
}

export interface Ui5MetaRelation {
	since?: string | null;
	name: string;
	type: string;
	cardinality: string;
	isDefault?: boolean;
	summary?: string;
	summaryHtml?: string;
}

export interface Ui5MetaEvent {
	since?: string | null;
	name: string;
	allowPreventDefault: boolean;
	parameters: Array<{ name: string; type: string; summary?: string; summaryHtml?: string }>;
	summary?: string;
	summaryHtml?: string;
}

export interface InheritanceEntry {
	name: string;
	fqn: string;
	source: "library" | "ui5" | "builtin" | "external";
	apiSlug?: string;
}

export interface ApiSymbol {
	isUi5Type?: boolean;
	/** The module exports a value under the same name as this type alias. */
	hasRuntimeValue?: boolean;
	/** Corresponding constant object on the initialized UI5 library namespace. */
	runtimeConstant?: string;
	abstract?: boolean;
	name: string;
	fqn: string;
	kind: string;
	isDefault: boolean;
	since?: string | null;
	deprecated?: string | boolean | null;
	deprecatedHtml?: string;
	summary?: string;
	summaryHtml?: string;
	description?: string;
	descriptionHtml?: string;
	see?: string[];
	seeHtml?: string[];
	examples?: string[];
	examplesHtml?: string[];
	paramsDoc?: Record<string, string>;
	paramsDocHtml?: Record<string, string>;
	returns?: string | null;
	returnsHtml?: string;
	throws?: string[];
	throwsHtml?: string[];
	extends?: string[];
	inheritanceChain?: InheritanceEntry[];
	implements?: string[];
	implementsChain?: InheritanceEntry[];
	typeParameters?: string[];
	typeText?: string;
	typeTextHtml?: string;
	overloads?: OverloadInfo[];
	reExportedFrom?: string;
	reExportedName?: string;
	external?: boolean;
	values?: Array<{
		name: string;
		since?: string | null;
		value?: string;
		summary?: string;
		summaryHtml?: string;
	}> | null;
	members?: {
		constructors?: ConstructorInfo[];
		properties?: Array<{
			since?: string | null;
			name: string;
			type: string;
			visibility?: string;
			static?: boolean;
			optional?: boolean;
			summary?: string;
			summaryHtml?: string;
			description?: string;
			descriptionHtml?: string;
			deprecated?: string | boolean | null;
		}>;
		methods?: MethodInfo[];
	};
	ui5Metadata?: {
		settingsType?: string | null;
		defaultAggregation?: string | null;
		properties: Ui5MetaProp[];
		aggregations: Ui5MetaRelation[];
		associations: Ui5MetaRelation[];
		events: Ui5MetaEvent[];
		generatedAccessors: string[];
	} | null;
}

export interface ApiModule {
	id: string;
	fqn: string;
	moduleGroup: string;
	sourceFile: string;
	symbols: ApiSymbol[];
}

export interface ApiModel {
	library: string;
	version: string;
	modules: ApiModule[];
}
