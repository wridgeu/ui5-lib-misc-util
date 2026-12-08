<script setup lang="ts">
/**
 * Renders a UI5 SDK-style API reference page for a single library module, with tabbed sections
 * for Overview, Constructor/Settings, UI5 metadata, Methods/Functions, Types/Enums, and Samples.
 */
import { inBrowser, withBase } from "vitepress";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import type { DemoSample } from "../../demoRoutes";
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

interface ConstructorInfo extends OverloadInfo {
	summary?: string;
	summaryHtml?: string;
	description?: string;
	descriptionHtml?: string;
	paramsDoc?: Record<string, string>;
	paramsDocHtml?: Record<string, string>;
}

interface MethodInfo {
	name: string;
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

interface Ui5MetaProp {
	name: string;
	type: string;
	group?: string;
	defaultValue?: unknown;
	summary?: string;
	summaryHtml?: string;
	since?: string | null;
}

interface Ui5MetaRelation {
	name: string;
	type: string;
	cardinality: string;
	isDefault?: boolean;
	summary?: string;
	summaryHtml?: string;
}

interface Ui5MetaEvent {
	name: string;
	allowPreventDefault: boolean;
	parameters: Array<{ name: string; type: string; summary?: string; summaryHtml?: string }>;
	summary?: string;
	summaryHtml?: string;
}

interface InheritanceEntry {
	name: string;
	fqn: string;
	source: "library" | "ui5" | "builtin" | "external";
	apiSlug?: string;
}

interface ApiSymbol {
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
	external?: boolean;
	values?: Array<{ name: string; value?: string; summary?: string; summaryHtml?: string }>;
	members?: {
		constructors?: ConstructorInfo[];
		properties?: Array<{
			name: string;
			type: string;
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

const props = defineProps<{
	title: string;
	moduleId: string;
	moduleFqn: string;
	sourceFile: string;
	importSnippetHtml: string;
	symbols: ApiSymbol[];
	demoSamples?: DemoSample[];
	demoRequiresBackend?: boolean;
	recipeLink?: string | null;
	guideLink?: string | null;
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
const headerSummaryHtml = computed(
	() =>
		defaultSymbol.value?.summaryHtml ??
		props.symbols.find((s) => s.summaryHtml)?.summaryHtml ??
		"",
);

const methodCount = computed(
	() => (defaultSymbol.value?.members?.methods?.length ?? 0) + exportedFunctions.value.length,
);

/** Builds UI5 control metadata tabs (Properties, Aggregations, Associations, Events) for non-empty sections. */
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

/** Builds the Methods / Functions tab header when the module exposes callables or generated UI5 accessors. */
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
const hasLiveSample = computed(() =>
	Boolean(props.demoSamples?.length && !props.demoRequiresBackend),
);
const hasSamplesTab = computed(() => Boolean(props.demoSamples?.length || props.recipeLink));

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
	if (hasSamplesTab.value) {
		list.push({ id: "samples", label: hasLiveSample.value ? "Live Playground" : "Samples" });
	}
	return list;
});

const activeTab = ref("overview");
const showGenerated = ref(false);
const showInheritance = ref(false);
const tablistRef = ref<HTMLElement | null>(null);
const tabsFadeLeft = ref(false);
const tabsFadeRight = ref(false);
let tablistResizeObserver: ResizeObserver | null = null;

function syncTabsOverflow(): void {
	const el = tablistRef.value;
	if (!el) return;
	tabsFadeLeft.value = el.scrollLeft > 4;
	tabsFadeRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
}

function scrollActiveTabIntoView(): void {
	void nextTick(() => {
		const el = tablistRef.value;
		const tab = el?.querySelector<HTMLElement>(`#sdk-tab-${activeTab.value}`);
		if (el && tab) {
			const tabLeft = tab.offsetLeft;
			const tabRight = tabLeft + tab.offsetWidth;
			if (tabLeft < el.scrollLeft) {
				el.scrollLeft = tabLeft;
			} else if (tabRight > el.scrollLeft + el.clientWidth) {
				el.scrollLeft = tabRight - el.clientWidth;
			}
		}
		syncTabsOverflow();
	});
}

const INHERITANCE_NOTES: Record<string, string> = {
	"sap.ui.core.Control":
		"Inherits standard UI5 control rendering, data binding, visible, busy, busyIndicatorDelay, tooltip, customData, layoutData, fieldGroupIds, and destroy() lifecycle.",
	"sap.m.InputBase":
		"Inherits standard UI5 text-input properties (value, placeholder, editable, enabled, valueState, valueStateText, width), focus and keyboard handling, and form integration.",
	"sap.ui.core.Element":
		"Inherits UI5 element identity (id), tooltip, customData, data binding, and parent-managed destroy() lifecycle.",
	"sap.ui.core.mvc.Controller":
		"Inherits UI5 MVC controller lifecycle hooks (onInit, onBeforeRendering, onAfterRendering, onExit), getView(), byId(), and getOwnerComponent().",
	"sap.ui.core.message.MessageProcessor":
		"Registers with sap.ui.core.Messaging as a UI5 message processor, with EventProvider pub/sub and destroy() teardown.",
	"sap.ui.base.EventProvider":
		"Inherits UI5 attachEvent / detachEvent / fireEvent pub/sub and destroy() lifecycle.",
	"sap.ui.base.Object":
		"Inherits UI5 BaseObject metadata (getMetadata()) and destroy() teardown lifecycle.",
	"ui5.misc.util.spatial.stack.StackViewBase":
		"Inherits shared carrier and limit properties, the items aggregation, getStackSnapshot(), itemPress and layerSelect events, and accessibility support from StackViewBase.",
	Error: "Standard JavaScript Error subclass with message, stack, and instanceof checks.",
};

const inheritanceChain = computed<InheritanceEntry[]>(
	() => defaultSymbol.value?.inheritanceChain ?? [],
);

const implementsChain = computed<InheritanceEntry[]>(
	() => defaultSymbol.value?.implementsChain ?? [],
);

const currentSlug = computed(() => props.moduleId.replace(/^ui5\/misc\/util\//, ""));

const inheritanceNote = computed<string | null>(() => {
	const direct = inheritanceChain.value[0];
	if (!direct) return null;
	return INHERITANCE_NOTES[direct.fqn] ?? null;
});

/** Resolves a documentation link for an entry in the symbol's inheritance chain, if available. */
function inheritanceHref(entry: InheritanceEntry): string | null {
	if (entry.source === "library" && entry.apiSlug) {
		if (entry.apiSlug === currentSlug.value) return null;
		return withBase(`/api/${entry.apiSlug}`);
	}
	if (entry.source === "ui5") {
		return `https://sdk.openui5.org/api/${entry.fqn}`;
	}
	if (entry.source === "builtin" && entry.fqn === "Error") {
		return "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error";
	}
	return null;
}

function isExternalInheritance(entry: InheritanceEntry): boolean {
	return entry.source === "ui5" || entry.source === "builtin";
}

function inheritanceDisplayLabel(entry: InheritanceEntry): string {
	return entry.source === "ui5" ? entry.fqn : entry.name;
}

function reExportHref(moduleId: string): string | null {
	if (!moduleId.startsWith("ui5/misc/util/")) return null;
	return withBase(`/api/${moduleId.slice("ui5/misc/util/".length)}`);
}

/** Reads the initial active tab from `?tab=<id>` (or `#samples` legacy anchor) on the client. */
function resolveUrlTab(): string {
	if (!inBrowser) return "overview";
	const url = new URL(window.location.href);
	const requested =
		url.searchParams.get("tab") ?? (url.hash === "#samples" ? "samples" : undefined);
	if (requested && tabs.value.some((t) => t.id === requested)) {
		return requested;
	}
	return "overview";
}

/** Switches the active tab and syncs `?tab=` (clearing stale `#samples` hashes) via `history.replaceState`. */
function setActiveTab(tabId: string): void {
	activeTab.value = tabId;
	if (!inBrowser) return;
	const url = new URL(window.location.href);
	if (tabId === "overview") {
		url.searchParams.delete("tab");
	} else {
		url.searchParams.set("tab", tabId);
	}
	if (url.hash === "#samples" && tabId !== "samples") {
		url.hash = "";
	}
	window.history.replaceState(window.history.state, "", url.toString());
}

onMounted(() => {
	activeTab.value = resolveUrlTab();
	scrollActiveTabIntoView();
	if (tablistRef.value && typeof ResizeObserver !== "undefined") {
		tablistResizeObserver = new ResizeObserver(syncTabsOverflow);
		tablistResizeObserver.observe(tablistRef.value);
	}
});

onUnmounted(() => {
	tablistResizeObserver?.disconnect();
	tablistResizeObserver = null;
});

watch(
	() => props.moduleId,
	() => {
		activeTab.value = resolveUrlTab();
		showGenerated.value = false;
		showInheritance.value = false;
		scrollActiveTabIntoView();
	},
);

/** Activates and focuses the tab at `index` with wrap-around modulo indexing for roving tabindex. */
function selectTabAt(index: number): void {
	const list = tabs.value;
	if (list.length === 0) return;
	const normalized = ((index % list.length) + list.length) % list.length;
	const nextId = list[normalized].id;
	setActiveTab(nextId);
	tablistRef.value?.querySelector<HTMLButtonElement>(`#sdk-tab-${nextId}`)?.focus();
}

/** Handles WAI-ARIA tablist keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`). */
function onTabKeydown(event: KeyboardEvent, index: number): void {
	const keyMap: Record<string, number> = {
		ArrowRight: index + 1,
		ArrowLeft: index - 1,
		Home: 0,
		End: tabs.value.length - 1,
	};
	if (event.key in keyMap) {
		event.preventDefault();
		selectTabAt(keyMap[event.key]);
	}
}

const sourceUrl = computed(
	() => `https://github.com/wridgeu/ui5-lib-misc-util/blob/main/${props.sourceFile}`,
);
const resolvedRecipeHref = computed(() => (props.recipeLink ? withBase(props.recipeLink) : null));
const resolvedGuideHref = computed(() => (props.guideLink ? withBase(props.guideLink) : null));

/** Formats a UI5 metadata default value for display, returning `"-"` when omitted. */
function formatDefault(val: unknown): string {
	return val === undefined ? "-" : JSON.stringify(val);
}
</script>

<template>
	<div class="sdk-api-page">
		<div class="sdk-header">
			<div class="sdk-fqn">{{ headerFqn }}</div>
			<h1>{{ title }}</h1>
			<div v-if="headerSummaryHtml" class="sdk-md" v-html="headerSummaryHtml" />
			<div class="sdk-badges">
				<div class="sdk-badges-meta">
					<span class="sdk-badge sdk-badge--kind">{{ headerKind }}</span>
					<span v-if="headerSince" class="sdk-badge sdk-badge--since"
						>Since {{ headerSince }}</span
					>
					<span v-if="defaultSymbol?.deprecated" class="sdk-badge sdk-badge--deprecated"
						>Deprecated</span
					>
					<button
						v-if="inheritanceChain.length"
						type="button"
						class="sdk-badge sdk-badge--interactive"
						:aria-expanded="showInheritance"
						:aria-controls="showInheritance ? 'sdk-inheritance-panel' : undefined"
						@click="showInheritance = !showInheritance"
					>
						<span>extends {{ inheritanceChain[0].fqn }}</span>
						<svg
							class="sdk-badge-chevron"
							width="12"
							height="12"
							viewBox="0 0 12 12"
							fill="none"
							stroke="currentColor"
							stroke-width="1.75"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M3 4.5L6 7.5L9 4.5" />
						</svg>
					</button>
					<span v-else-if="defaultSymbol?.extends?.length" class="sdk-badge">
						extends {{ defaultSymbol.extends.join(", ") }}
					</span>
					<template v-for="impl in implementsChain" :key="impl.fqn">
						<a
							v-if="inheritanceHref(impl)"
							:href="inheritanceHref(impl)!"
							:target="isExternalInheritance(impl) ? '_blank' : undefined"
							:rel="isExternalInheritance(impl) ? 'noreferrer' : undefined"
							class="sdk-badge sdk-badge--link"
						>
							implements {{ inheritanceDisplayLabel(impl) }}
						</a>
						<span v-else class="sdk-badge">
							implements {{ inheritanceDisplayLabel(impl) }}
						</span>
					</template>
				</div>
				<div class="sdk-badges-actions">
					<a
						v-if="resolvedGuideHref"
						:href="resolvedGuideHref"
						class="sdk-badge sdk-badge--link"
					>
						Guide
					</a>
					<a
						v-if="resolvedRecipeHref"
						:href="resolvedRecipeHref"
						class="sdk-badge sdk-badge--link"
					>
						Recipes
					</a>
					<a
						:href="sourceUrl"
						target="_blank"
						rel="noreferrer"
						class="sdk-badge sdk-badge--link"
					>
						View source
					</a>
				</div>
			</div>
			<div
				v-if="showInheritance && inheritanceChain.length"
				id="sdk-inheritance-panel"
				class="sdk-inheritance-panel"
			>
				<div class="sdk-inheritance-label">Inheritance hierarchy</div>
				<nav aria-label="Inheritance chain">
					<ol class="sdk-inheritance-chain">
						<li class="sdk-inheritance-item">
							<span class="sdk-inheritance-node sdk-inheritance-node--self">{{
								title
							}}</span>
						</li>
						<li
							v-for="entry in inheritanceChain"
							:key="entry.fqn"
							class="sdk-inheritance-item"
						>
							<svg
								class="sdk-inheritance-sep"
								width="12"
								height="12"
								viewBox="0 0 12 12"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M4.5 2.5L8 6L4.5 9.5" />
							</svg>
							<a
								v-if="inheritanceHref(entry)"
								:href="inheritanceHref(entry)!"
								:target="isExternalInheritance(entry) ? '_blank' : undefined"
								:rel="isExternalInheritance(entry) ? 'noreferrer' : undefined"
								class="sdk-inheritance-node sdk-inheritance-node--link"
							>
								{{ entry.fqn }}
							</a>
							<span v-else class="sdk-inheritance-node">{{ entry.fqn }}</span>
						</li>
					</ol>
				</nav>
				<p v-if="inheritanceNote" class="sdk-inheritance-note">
					{{ inheritanceNote }}
				</p>
			</div>
			<p v-if="defaultSymbol?.deprecatedHtml" class="sdk-deprecated-note">
				<strong>Deprecated:</strong> <span v-html="defaultSymbol.deprecatedHtml" />
			</p>
		</div>

		<div
			class="sdk-tabs-wrap"
			:class="{
				'sdk-tabs-wrap--fade-left': tabsFadeLeft,
				'sdk-tabs-wrap--fade-right': tabsFadeRight,
			}"
		>
			<div
				ref="tablistRef"
				class="sdk-tabs"
				role="tablist"
				aria-label="API sections"
				@scroll.passive="syncTabsOverflow"
			>
				<button
					v-for="(tab, idx) in tabs"
					:id="`sdk-tab-${tab.id}`"
					:key="tab.id"
					type="button"
					role="tab"
					:aria-selected="activeTab === tab.id"
					:aria-controls="activeTab === tab.id ? `sdk-panel-${tab.id}` : undefined"
					:tabindex="activeTab === tab.id ? 0 : -1"
					class="sdk-tab"
					:class="{ 'sdk-tab--active': activeTab === tab.id }"
					@click="setActiveTab(tab.id)"
					@keydown="onTabKeydown($event, idx)"
				>
					{{ tab.label }}
				</button>
			</div>
		</div>

		<section
			v-if="activeTab === 'overview'"
			id="sdk-panel-overview"
			role="tabpanel"
			aria-labelledby="sdk-tab-overview"
			tabindex="0"
		>
			<div
				v-if="defaultSymbol?.descriptionHtml"
				class="sdk-md"
				v-html="defaultSymbol.descriptionHtml"
			/>
			<h2 class="sdk-section-heading">Import</h2>
			<div class="sdk-code-block" v-html="importSnippetHtml" />
			<div v-if="defaultSymbol?.examplesHtml?.length" class="sdk-mt-md">
				<h2 class="sdk-section-heading">Examples</h2>
				<div
					v-for="(exampleHtml, idx) in defaultSymbol.examplesHtml"
					:key="idx"
					class="sdk-code-block"
					v-html="exampleHtml"
				/>
			</div>
			<div v-if="defaultSymbol?.seeHtml?.length" class="sdk-mt-md">
				<h2 class="sdk-section-heading">See Also</h2>
				<ul class="sdk-jsdoc-list">
					<li
						v-for="(itemHtml, idx) in defaultSymbol.seeHtml"
						:key="idx"
						v-html="itemHtml"
					/>
				</ul>
			</div>
		</section>

		<section
			v-if="activeTab === 'constructor'"
			id="sdk-panel-constructor"
			role="tabpanel"
			aria-labelledby="sdk-tab-constructor"
			tabindex="0"
		>
			<p v-if="meta?.settingsType">
				Settings interface: <code class="sdk-code">{{ meta.settingsType }}</code>
			</p>
			<div
				v-for="(ctor, idx) in defaultSymbol?.members?.constructors ?? []"
				:key="idx"
				class="sdk-member-card"
			>
				<div class="sdk-signature">
					<code class="sdk-code">new {{ title }}{{ ctor.signature }}</code>
				</div>
				<div
					v-if="ctor.descriptionHtml || ctor.summaryHtml"
					class="sdk-mt-sm sdk-md"
					v-html="ctor.descriptionHtml || ctor.summaryHtml"
				/>
				<div
					v-if="ctor.paramsDocHtml && Object.keys(ctor.paramsDocHtml).length"
					class="sdk-jsdoc-section"
				>
					<strong>Parameters:</strong>
					<ul class="sdk-jsdoc-list">
						<li v-for="(pDescHtml, pName) in ctor.paramsDocHtml" :key="pName">
							<code class="sdk-code">{{ pName }}</code
							><span v-if="pDescHtml">: <span v-html="pDescHtml" /></span>
						</li>
					</ul>
				</div>
			</div>
		</section>

		<section
			v-if="activeTab === 'properties' && meta"
			id="sdk-panel-properties"
			role="tabpanel"
			aria-labelledby="sdk-tab-properties"
			tabindex="0"
		>
			<div class="sdk-table-wrap">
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
							<td v-if="prop.summaryHtml" v-html="prop.summaryHtml" />
							<td v-else>-</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

		<section
			v-if="activeTab === 'aggregations' && meta"
			id="sdk-panel-aggregations"
			role="tabpanel"
			aria-labelledby="sdk-tab-aggregations"
			tabindex="0"
		>
			<div class="sdk-table-wrap">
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
							<td v-if="agg.summaryHtml" v-html="agg.summaryHtml" />
							<td v-else>-</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

		<section
			v-if="activeTab === 'associations' && meta"
			id="sdk-panel-associations"
			role="tabpanel"
			aria-labelledby="sdk-tab-associations"
			tabindex="0"
		>
			<div class="sdk-table-wrap">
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
							<td v-if="assoc.summaryHtml" v-html="assoc.summaryHtml" />
							<td v-else>-</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

		<section
			v-if="activeTab === 'events' && meta"
			id="sdk-panel-events"
			role="tabpanel"
			aria-labelledby="sdk-tab-events"
			tabindex="0"
		>
			<div v-for="ev in meta.events" :key="ev.name" class="sdk-member-card">
				<div class="sdk-member-head">
					<strong><code class="sdk-code">{{ ev.name }}</code></strong>
					<span v-if="ev.allowPreventDefault" class="sdk-badge">cancelable</span>
				</div>
				<div v-if="ev.summaryHtml" class="sdk-mt-sm sdk-md" v-html="ev.summaryHtml" />
				<div v-if="ev.parameters.length" class="sdk-table-wrap">
					<table class="sdk-table">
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
								<td v-if="p.summaryHtml" v-html="p.summaryHtml" />
								<td v-else>-</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
		</section>

		<section
			v-if="activeTab === 'methods'"
			id="sdk-panel-methods"
			role="tabpanel"
			aria-labelledby="sdk-tab-methods"
			tabindex="0"
		>
			<div
				v-for="m in defaultSymbol?.members?.methods ?? []"
				:key="(m.static ? 'static:' : '') + m.name"
				class="sdk-member-card"
			>
				<div class="sdk-member-head">
					<strong
						><code class="sdk-code"
							>{{ m.static ? "static " : "" }}{{ m.name }}</code
						></strong
					>
					<span v-if="m.visibility === 'protected'" class="sdk-badge">protected</span>
					<span v-if="m.since" class="sdk-badge sdk-badge--since"
						>Since {{ m.since }}</span
					>
					<span v-if="m.deprecated" class="sdk-badge sdk-badge--deprecated"
						>Deprecated</span
					>
				</div>
				<p v-if="m.deprecatedHtml" class="sdk-deprecated-note">
					<strong>Deprecated:</strong> <span v-html="m.deprecatedHtml" />
				</p>
				<div v-for="(ov, idx) in m.overloads" :key="idx" class="sdk-signature">
					<code class="sdk-code">{{ m.name }}{{ ov.signature }}</code>
				</div>
				<div
					v-if="m.descriptionHtml || m.summaryHtml"
					class="sdk-mt-sm sdk-md"
					v-html="m.descriptionHtml || m.summaryHtml"
				/>
				<div
					v-if="m.paramsDocHtml && Object.keys(m.paramsDocHtml).length"
					class="sdk-jsdoc-section"
				>
					<strong>Parameters:</strong>
					<ul class="sdk-jsdoc-list">
						<li v-for="(pDescHtml, pName) in m.paramsDocHtml" :key="pName">
							<code class="sdk-code">{{ pName }}</code
							><span v-if="pDescHtml">: <span v-html="pDescHtml" /></span>
						</li>
					</ul>
				</div>
				<p v-if="m.returnsHtml" class="sdk-jsdoc-section">
					<strong>Returns:</strong> <span v-html="m.returnsHtml" />
				</p>
				<div v-if="m.throwsHtml?.length" class="sdk-jsdoc-section">
					<strong>Throws:</strong>
					<ul class="sdk-jsdoc-list">
						<li v-for="(itemHtml, idx) in m.throwsHtml" :key="idx" v-html="itemHtml" />
					</ul>
				</div>
			</div>

			<div v-for="fn in exportedFunctions" :key="fn.fqn" class="sdk-member-card">
				<div class="sdk-member-head">
					<strong><code class="sdk-code">{{ fn.name }}</code></strong>
					<span class="sdk-badge sdk-badge--kind">function</span>
					<span v-if="fn.since" class="sdk-badge sdk-badge--since"
						>Since {{ fn.since }}</span
					>
					<span v-if="fn.deprecated" class="sdk-badge sdk-badge--deprecated"
						>Deprecated</span
					>
				</div>
				<p v-if="fn.deprecatedHtml" class="sdk-deprecated-note">
					<strong>Deprecated:</strong> <span v-html="fn.deprecatedHtml" />
				</p>
				<div v-for="(ov, idx) in fn.overloads ?? []" :key="idx" class="sdk-signature">
					<code class="sdk-code">{{ fn.name }}{{ ov.signature }}</code>
				</div>
				<div
					v-if="fn.descriptionHtml || fn.summaryHtml"
					class="sdk-mt-sm sdk-md"
					v-html="fn.descriptionHtml || fn.summaryHtml"
				/>
				<div
					v-if="fn.paramsDocHtml && Object.keys(fn.paramsDocHtml).length"
					class="sdk-jsdoc-section"
				>
					<strong>Parameters:</strong>
					<ul class="sdk-jsdoc-list">
						<li v-for="(pDescHtml, pName) in fn.paramsDocHtml" :key="pName">
							<code class="sdk-code">{{ pName }}</code
							><span v-if="pDescHtml">: <span v-html="pDescHtml" /></span>
						</li>
					</ul>
				</div>
				<p v-if="fn.returnsHtml" class="sdk-jsdoc-section">
					<strong>Returns:</strong> <span v-html="fn.returnsHtml" />
				</p>
				<div v-if="fn.throwsHtml?.length" class="sdk-jsdoc-section">
					<strong>Throws:</strong>
					<ul class="sdk-jsdoc-list">
						<li v-for="(itemHtml, idx) in fn.throwsHtml" :key="idx" v-html="itemHtml" />
					</ul>
				</div>
				<div v-if="fn.examplesHtml?.length" class="sdk-jsdoc-section">
					<strong>Examples:</strong>
					<div
						v-for="(exampleHtml, idx) in fn.examplesHtml"
						:key="idx"
						class="sdk-code-block"
						v-html="exampleHtml"
					/>
				</div>
				<div v-if="fn.seeHtml?.length" class="sdk-jsdoc-section">
					<strong>See also:</strong>
					<ul class="sdk-jsdoc-list">
						<li v-for="(itemHtml, idx) in fn.seeHtml" :key="idx" v-html="itemHtml" />
					</ul>
				</div>
			</div>

			<div v-if="meta?.generatedAccessors?.length" class="sdk-mt-md">
				<button
					type="button"
					class="sdk-badge sdk-clickable"
					:aria-expanded="showGenerated"
					:aria-controls="showGenerated ? 'sdk-generated-accessors' : undefined"
					@click="showGenerated = !showGenerated"
				>
					{{ showGenerated ? "Hide" : "Show" }} generated UI5 accessors ({{
						meta.generatedAccessors.length
					}})
				</button>
				<p v-if="showGenerated" id="sdk-generated-accessors" class="sdk-accessor-list">
					<code
						v-for="acc in meta.generatedAccessors"
						:key="acc"
						class="sdk-code sdk-mr-xs"
					>
						{{ acc }}()
					</code>
				</p>
			</div>
		</section>

		<section
			v-if="activeTab === 'types'"
			id="sdk-panel-types"
			role="tabpanel"
			aria-labelledby="sdk-tab-types"
			tabindex="0"
		>
			<div v-if="defaultSymbol?.values?.length" class="sdk-member-card">
				<h2 class="sdk-section-heading">Values</h2>
				<div class="sdk-table-wrap">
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
								<td v-if="v.summaryHtml" v-html="v.summaryHtml" />
								<td v-else>-</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>
			<div v-for="sym in secondarySymbols" :key="sym.fqn" class="sdk-member-card">
				<div class="sdk-member-head">
					<strong><code class="sdk-code">{{ sym.name }}</code></strong>
					<span class="sdk-badge sdk-badge--kind">{{ sym.kind }}</span>
					<span v-if="sym.since" class="sdk-badge sdk-badge--since"
						>Since {{ sym.since }}</span
					>
					<span v-if="sym.deprecated" class="sdk-badge sdk-badge--deprecated"
						>Deprecated</span
					>
					<a
						v-if="sym.reExportedFrom && reExportHref(sym.reExportedFrom)"
						:href="reExportHref(sym.reExportedFrom)!"
						class="sdk-badge sdk-badge--link"
					>
						re-exported from {{ sym.reExportedFrom }}
					</a>
					<span v-else-if="sym.reExportedFrom" class="sdk-badge">
						re-exported from {{ sym.reExportedFrom }}
					</span>
					<a
						v-if="
							sym.inheritanceChain?.length && inheritanceHref(sym.inheritanceChain[0])
						"
						:href="inheritanceHref(sym.inheritanceChain[0])!"
						:target="
							isExternalInheritance(sym.inheritanceChain[0]) ? '_blank' : undefined
						"
						:rel="
							isExternalInheritance(sym.inheritanceChain[0])
								? 'noreferrer'
								: undefined
						"
						class="sdk-badge sdk-badge--link"
					>
						extends {{ inheritanceDisplayLabel(sym.inheritanceChain[0]) }}
					</a>
					<span v-else-if="sym.inheritanceChain?.length" class="sdk-badge">
						extends {{ inheritanceDisplayLabel(sym.inheritanceChain[0]) }}
					</span>
					<span v-else-if="sym.extends?.length" class="sdk-badge">
						extends {{ sym.extends.join(", ") }}
					</span>
				</div>
				<p v-if="sym.deprecatedHtml" class="sdk-deprecated-note">
					<strong>Deprecated:</strong> <span v-html="sym.deprecatedHtml" />
				</p>
				<div
					v-if="sym.descriptionHtml || sym.summaryHtml"
					class="sdk-mt-sm sdk-md"
					v-html="sym.descriptionHtml || sym.summaryHtml"
				/>
				<div v-if="sym.typeTextHtml" class="sdk-code-block" v-html="sym.typeTextHtml" />
				<div v-if="sym.members?.properties?.length" class="sdk-table-wrap">
					<table class="sdk-table">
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
									<code class="sdk-code"
										>{{ p.name }}{{ p.optional ? "?" : "" }}</code
									>
									<span
										v-if="p.deprecated"
										class="sdk-badge sdk-badge--deprecated sdk-ml-sm"
										>Deprecated</span
									>
								</td>
								<td>
									<code class="sdk-code">{{ p.type }}</code>
								</td>
								<td
									v-if="p.descriptionHtml"
									class="sdk-md"
									v-html="p.descriptionHtml"
								/>
								<td v-else-if="p.summaryHtml" v-html="p.summaryHtml" />
								<td v-else>-</td>
							</tr>
						</tbody>
					</table>
				</div>
				<div
					v-for="m in sym.members?.methods ?? []"
					:key="(m.static ? 'static:' : '') + m.name"
					class="sdk-mt-sm"
				>
					<code class="sdk-code"
						>{{ m.name }}{{ m.overloads[0]?.signature ?? "()" }}</code
					>
					<span v-if="m.deprecated" class="sdk-badge sdk-badge--deprecated sdk-ml-sm"
						>Deprecated</span
					>
					<span v-if="m.summaryInlineHtml" class="sdk-ml-sm"
						>- <span v-html="m.summaryInlineHtml"
					/></span>
				</div>
				<div v-if="sym.examplesHtml?.length" class="sdk-jsdoc-section">
					<strong>Examples:</strong>
					<div
						v-for="(exampleHtml, idx) in sym.examplesHtml"
						:key="idx"
						class="sdk-code-block"
						v-html="exampleHtml"
					/>
				</div>
				<div v-if="sym.seeHtml?.length" class="sdk-jsdoc-section">
					<strong>See also:</strong>
					<ul class="sdk-jsdoc-list">
						<li v-for="(itemHtml, idx) in sym.seeHtml" :key="idx" v-html="itemHtml" />
					</ul>
				</div>
			</div>
		</section>

		<section
			v-if="activeTab === 'samples'"
			id="sdk-panel-samples"
			role="tabpanel"
			aria-labelledby="sdk-tab-samples"
			tabindex="0"
		>
			<SampleEmbed
				v-if="demoSamples?.length"
				:samples="demoSamples"
				:requires-backend="demoRequiresBackend"
			/>
			<p v-else-if="resolvedRecipeHref" class="sdk-mt-md">
				<a :href="resolvedRecipeHref">Recipes</a>
			</p>
		</section>
	</div>
</template>
