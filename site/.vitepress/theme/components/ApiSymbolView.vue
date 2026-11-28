<script setup lang="ts">
import { withBase } from "vitepress";
import { computed, ref, watch } from "vue";
import SampleEmbed from "./SampleEmbed.vue";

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
}

interface MethodInfo {
	name: string;
	static?: boolean;
	visibility?: string;
	overloads: OverloadInfo[];
	summary?: string;
	description?: string;
	since?: string | null;
	deprecated?: string | boolean | null;
	returns?: string | null;
}

interface Ui5MetaProp {
	name: string;
	type: string;
	group?: string;
	defaultValue?: unknown;
	summary?: string;
	since?: string | null;
}

interface Ui5MetaRelation {
	name: string;
	type: string;
	cardinality: string;
	isDefault?: boolean;
	summary?: string;
}

interface Ui5MetaEvent {
	name: string;
	allowPreventDefault: boolean;
	parameters: Array<{ name: string; type: string; summary?: string }>;
	summary?: string;
}

interface ApiSymbol {
	name: string;
	fqn: string;
	kind: string;
	isDefault: boolean;
	since?: string | null;
	deprecated?: string | boolean | null;
	summary?: string;
	description?: string;
	extends?: string[];
	implements?: string[];
	typeParameters?: string[];
	typeText?: string;
	overloads?: OverloadInfo[];
	reExportedFrom?: string;
	external?: boolean;
	values?: Array<{ name: string; value?: string; summary?: string }>;
	members?: {
		constructors?: Array<OverloadInfo & { summary?: string }>;
		properties?: Array<{ name: string; type: string; optional?: boolean; summary?: string }>;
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

const props = defineProps<{
	title: string;
	moduleId: string;
	moduleFqn: string;
	sourceFile: string;
	symbols: ApiSymbol[];
	demoRoute?: string | null;
	demoRequiresBackend?: boolean;
	recipeLink?: string | null;
}>();

const defaultSymbol = computed(() => props.symbols.find((s) => s.isDefault) ?? null);
const exportedFunctions = computed(() =>
	props.symbols.filter((s) => !s.isDefault && s.kind === "function"),
);
const secondarySymbols = computed(() =>
	props.symbols.filter((s) => s !== defaultSymbol.value && s.kind !== "function"),
);
const meta = computed(() => defaultSymbol.value?.ui5Metadata ?? null);

const headerFqn = computed(() => defaultSymbol.value?.fqn ?? props.moduleFqn);
const headerKind = computed(() => defaultSymbol.value?.kind ?? "module");
const headerSince = computed(
	() => defaultSymbol.value?.since ?? props.symbols.find((s) => s.since)?.since ?? null,
);
const headerSummary = computed(
	() => defaultSymbol.value?.summary ?? props.symbols.find((s) => s.summary)?.summary ?? "",
);

const importSnippet = computed(() => {
	if (defaultSymbol.value) {
		const isTypeOnly =
			defaultSymbol.value.kind === "interface" ||
			defaultSymbol.value.kind === "type" ||
			defaultSymbol.value.kind === "enum";
		return `import ${isTypeOnly ? "type " : ""}${defaultSymbol.value.name} from "${props.moduleId}";`;
	}
	const names = props.symbols
		.slice(0, 6)
		.map((s) => (s.kind === "interface" || s.kind === "type" ? `type ${s.name}` : s.name));
	const suffix = props.symbols.length > 6 ? ", /* ... */" : "";
	return `import { ${names.join(", ")}${suffix} } from "${props.moduleId}";`;
});

const methodCount = computed(
	() => (defaultSymbol.value?.members?.methods?.length ?? 0) + exportedFunctions.value.length,
);

function buildMetadataTabs(
	ui5Meta: ApiSymbol["ui5Metadata"] | null,
): Array<{ id: string; label: string }> {
	if (!ui5Meta) return [];
	const entries: Array<[string, string, number]> = [
		["properties", "Properties", ui5Meta.properties.length],
		["aggregations", "Aggregations", ui5Meta.aggregations.length],
		["associations", "Associations", ui5Meta.associations.length],
		["events", "Events", ui5Meta.events.length],
	];
	return entries
		.filter(([, , count]) => count > 0)
		.map(([id, title, count]) => ({ id, label: `${title} (${count})` }));
}

function buildMethodsTab(
	totalMethods: number,
	functionCount: number,
	hasDefaultSymbol: boolean,
	hasGeneratedAccessors: boolean,
): { id: string; label: string } | null {
	if (totalMethods <= 0 && !hasGeneratedAccessors) return null;
	const isFunctionOnly = functionCount > 0 && !hasDefaultSymbol;
	return {
		id: "methods",
		label: isFunctionOnly ? `Functions (${functionCount})` : `Methods (${totalMethods})`,
	};
}

const hasConstructorTab = computed(() =>
	Boolean(defaultSymbol.value?.members?.constructors?.length || meta.value?.settingsType),
);
const hasTypesTab = computed(() =>
	Boolean(secondarySymbols.value.length || defaultSymbol.value?.values?.length),
);
const hasSamplesTab = computed(() => Boolean(props.demoRoute || props.recipeLink));

const tabs = computed(() => {
	const list: Array<{ id: string; label: string }> = [{ id: "overview", label: "Overview" }];
	if (hasConstructorTab.value) {
		list.push({ id: "constructor", label: "Constructor / Settings" });
	}
	list.push(...buildMetadataTabs(meta.value));
	const methodsTab = buildMethodsTab(
		methodCount.value,
		exportedFunctions.value.length,
		Boolean(defaultSymbol.value),
		Boolean(meta.value?.generatedAccessors?.length),
	);
	if (methodsTab) list.push(methodsTab);
	if (hasTypesTab.value) list.push({ id: "types", label: "Types & Enums" });
	if (hasSamplesTab.value) list.push({ id: "samples", label: "Samples" });
	return list;
});

const activeTab = ref("overview");
const showGenerated = ref(false);

watch(
	() => props.moduleId,
	() => {
		activeTab.value = "overview";
		showGenerated.value = false;
	},
);

const sourceUrl = computed(
	() => `https://github.com/wridgeu/ui5-lib-misc-util/blob/main/${props.sourceFile}`,
);
const resolvedRecipeHref = computed(() => (props.recipeLink ? withBase(props.recipeLink) : null));

function formatDefault(val: unknown): string {
	return val === undefined ? "—" : JSON.stringify(val);
}

function formatJSDoc(text: string | undefined): string {
	if (!text) return "";
	return text.replace(
		/\{@link\s+([^}|\s]+)(?:[\s|]+([^}]+))?\}/g,
		(_m, target: string, label?: string) => (label ?? target).trim(),
	);
}
</script>

<template>
	<div class="sdk-api-page">
		<div class="sdk-header">
			<div class="sdk-fqn">{{ headerFqn }}</div>
			<h1>{{ title }}</h1>
			<p v-if="headerSummary">{{ formatJSDoc(headerSummary) }}</p>
			<div class="sdk-badges">
				<span class="sdk-badge sdk-badge--kind">{{ headerKind }}</span>
				<span v-if="headerSince" class="sdk-badge sdk-badge--since">Since {{ headerSince }}</span>
				<span v-if="defaultSymbol?.deprecated" class="sdk-badge sdk-badge--deprecated"
					>Deprecated</span
				>
				<span v-if="defaultSymbol?.extends?.length" class="sdk-badge">
					extends {{ defaultSymbol.extends.join(", ") }}
				</span>
				<a :href="sourceUrl" target="_blank" rel="noreferrer" class="sdk-badge">View source ↗</a>
			</div>
		</div>

		<div class="sdk-tabs" role="tablist">
			<button
				v-for="tab in tabs"
				:key="tab.id"
				type="button"
				role="tab"
				:aria-selected="activeTab === tab.id"
				class="sdk-tab"
				:class="{ 'sdk-tab--active': activeTab === tab.id }"
				@click="activeTab = tab.id"
			>
				{{ tab.label }}
			</button>
		</div>

		<section v-if="activeTab === 'overview'">
			<p v-if="defaultSymbol?.description" class="sdk-prose">
				{{ formatJSDoc(defaultSymbol.description) }}
			</p>
			<h3>Import</h3>
			<pre><code>{{ importSnippet }}</code></pre>
			<p v-if="resolvedRecipeHref">
				Consumer recipes and gotchas: <a :href="resolvedRecipeHref">Open Recipes Guide →</a>
			</p>
		</section>

		<section v-if="activeTab === 'constructor'">
			<p v-if="meta?.settingsType">
				Settings interface: <code class="sdk-code">{{ meta.settingsType }}</code>
			</p>
			<div
				v-for="(ctor, idx) in defaultSymbol?.members?.constructors ?? []"
				:key="idx"
				class="sdk-member-card"
			>
				<code class="sdk-code">new {{ title }}{{ ctor.signature }}</code>
				<p v-if="ctor.summary" class="sdk-mt-sm">{{ formatJSDoc(ctor.summary) }}</p>
			</div>
		</section>

		<section v-if="activeTab === 'properties' && meta">
			<table class="sdk-table">
				<thead>
					<tr>
						<th>Name</th>
						<th>Type</th>
						<th>Default</th>
						<th>Group</th>
						<th>Description</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="prop in meta.properties" :key="prop.name">
						<td>
							<code class="sdk-code">{{ prop.name }}</code>
						</td>
						<td>
							<code class="sdk-code">{{ prop.type }}</code>
						</td>
						<td>
							<code class="sdk-code">{{ formatDefault(prop.defaultValue) }}</code>
						</td>
						<td>{{ prop.group ?? "Misc" }}</td>
						<td>{{ formatJSDoc(prop.summary) || "—" }}</td>
					</tr>
				</tbody>
			</table>
		</section>

		<section v-if="activeTab === 'aggregations' && meta">
			<table class="sdk-table">
				<thead>
					<tr>
						<th>Name</th>
						<th>Type</th>
						<th>Cardinality</th>
						<th>Default</th>
						<th>Description</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="agg in meta.aggregations" :key="agg.name">
						<td>
							<code class="sdk-code">{{ agg.name }}</code>
						</td>
						<td>
							<code class="sdk-code">{{ agg.type }}</code>
						</td>
						<td>{{ agg.cardinality }}</td>
						<td>{{ agg.isDefault ? "Yes" : "No" }}</td>
						<td>{{ formatJSDoc(agg.summary) || "—" }}</td>
					</tr>
				</tbody>
			</table>
		</section>

		<section v-if="activeTab === 'associations' && meta">
			<table class="sdk-table">
				<thead>
					<tr>
						<th>Name</th>
						<th>Type</th>
						<th>Cardinality</th>
						<th>Description</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="assoc in meta.associations" :key="assoc.name">
						<td>
							<code class="sdk-code">{{ assoc.name }}</code>
						</td>
						<td>
							<code class="sdk-code">{{ assoc.type }}</code>
						</td>
						<td>{{ assoc.cardinality }}</td>
						<td>{{ formatJSDoc(assoc.summary) || "—" }}</td>
					</tr>
				</tbody>
			</table>
		</section>

		<section v-if="activeTab === 'events' && meta">
			<div v-for="ev in meta.events" :key="ev.name" class="sdk-member-card">
				<div>
					<strong
						><code class="sdk-code">{{ ev.name }}</code></strong
					>
					<span v-if="ev.allowPreventDefault" class="sdk-badge sdk-ml-sm">cancelable</span>
				</div>
				<p v-if="ev.summary" class="sdk-mt-sm">{{ formatJSDoc(ev.summary) }}</p>
				<table v-if="ev.parameters.length" class="sdk-table">
					<thead>
						<tr>
							<th>Parameter</th>
							<th>Type</th>
							<th>Description</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="p in ev.parameters" :key="p.name">
							<td>
								<code class="sdk-code">{{ p.name }}</code>
							</td>
							<td>
								<code class="sdk-code">{{ p.type }}</code>
							</td>
							<td>{{ formatJSDoc(p.summary) || "—" }}</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

		<section v-if="activeTab === 'methods'">
			<div v-for="m in defaultSymbol?.members?.methods ?? []" :key="m.name" class="sdk-member-card">
				<div>
					<strong
						><code class="sdk-code">{{ m.static ? "static " : "" }}{{ m.name }}</code></strong
					>
					<span v-if="m.visibility === 'protected'" class="sdk-badge sdk-ml-sm">protected</span>
					<span v-if="m.since" class="sdk-badge sdk-badge--since sdk-ml-sm"
						>Since {{ m.since }}</span
					>
				</div>
				<div v-for="(ov, idx) in m.overloads" :key="idx" class="sdk-mt-sm">
					<code class="sdk-code">{{ m.name }}{{ ov.signature }}</code>
				</div>
				<p v-if="m.summary" class="sdk-mt-sm">{{ formatJSDoc(m.summary) }}</p>
			</div>

			<div v-for="fn in exportedFunctions" :key="fn.fqn" class="sdk-member-card">
				<div>
					<strong
						><code class="sdk-code">{{ fn.name }}</code></strong
					>
					<span class="sdk-badge sdk-badge--kind sdk-ml-sm">function</span>
					<span v-if="fn.since" class="sdk-badge sdk-badge--since sdk-ml-sm"
						>Since {{ fn.since }}</span
					>
				</div>
				<div v-for="(ov, idx) in fn.overloads ?? []" :key="idx" class="sdk-mt-sm">
					<code class="sdk-code">{{ fn.name }}{{ ov.signature }}</code>
				</div>
				<p v-if="fn.summary" class="sdk-mt-sm">{{ formatJSDoc(fn.summary) }}</p>
			</div>

			<div v-if="meta?.generatedAccessors?.length" class="sdk-mt-md">
				<button
					type="button"
					class="sdk-badge sdk-clickable"
					@click="showGenerated = !showGenerated"
				>
					{{ showGenerated ? "Hide" : "Show" }} generated UI5 accessors ({{
						meta.generatedAccessors.length
					}})
				</button>
				<p v-if="showGenerated" class="sdk-accessor-list">
					<code v-for="acc in meta.generatedAccessors" :key="acc" class="sdk-code sdk-mr-xs">
						{{ acc }}()
					</code>
				</p>
			</div>
		</section>

		<section v-if="activeTab === 'types'">
			<div v-if="defaultSymbol?.values?.length" class="sdk-member-card">
				<h3>Values</h3>
				<table class="sdk-table">
					<thead>
						<tr>
							<th>Name</th>
							<th>Value</th>
							<th>Description</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="v in defaultSymbol.values" :key="v.name">
							<td>
								<code class="sdk-code">{{ v.name }}</code>
							</td>
							<td>
								<code class="sdk-code">{{ v.value ?? v.name }}</code>
							</td>
							<td>{{ formatJSDoc(v.summary) || "—" }}</td>
						</tr>
					</tbody>
				</table>
			</div>
			<div v-for="sym in secondarySymbols" :key="sym.fqn" class="sdk-member-card">
				<div>
					<strong
						><code class="sdk-code">{{ sym.name }}</code></strong
					>
					<span class="sdk-badge sdk-badge--kind sdk-ml-sm">{{ sym.kind }}</span>
					<span v-if="sym.reExportedFrom" class="sdk-badge sdk-ml-sm">
						re-exported from {{ sym.reExportedFrom }}
					</span>
				</div>
				<p v-if="sym.summary" class="sdk-mt-sm">{{ formatJSDoc(sym.summary) }}</p>
				<pre v-if="sym.typeText"><code>{{ sym.typeText }}</code></pre>
				<table v-if="sym.members?.properties?.length" class="sdk-table">
					<thead>
						<tr>
							<th>Field</th>
							<th>Type</th>
							<th>Description</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="p in sym.members.properties" :key="p.name">
							<td>
								<code class="sdk-code">{{ p.name }}{{ p.optional ? "?" : "" }}</code>
							</td>
							<td>
								<code class="sdk-code">{{ p.type }}</code>
							</td>
							<td>{{ formatJSDoc(p.summary) || "—" }}</td>
						</tr>
					</tbody>
				</table>
				<div v-for="m in sym.members?.methods ?? []" :key="m.name" class="sdk-mt-sm">
					<code class="sdk-code">{{ m.name }}{{ m.overloads[0]?.signature ?? "()" }}</code>
					<span v-if="m.summary" class="sdk-ml-sm">— {{ formatJSDoc(m.summary) }}</span>
				</div>
			</div>
		</section>

		<section v-if="activeTab === 'samples'">
			<SampleEmbed v-if="demoRoute" :route="demoRoute" :requires-backend="demoRequiresBackend" />
			<p v-if="resolvedRecipeHref" class="sdk-mt-md">
				Full recipes & code walkthroughs: <a :href="resolvedRecipeHref">Open Recipes Guide →</a>
			</p>
		</section>
	</div>
</template>
