<script setup lang="ts">
import { inBrowser, useData, withBase } from "vitepress";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { DemoSample } from "../../demoRoutes";

interface Ui5IframeWindow extends Window {
	sap?: {
		ui?: {
			require?: (deps: string[], cb: (Theming: { setTheme: (t: string) => void }) => void) => void;
		};
	};
}

const EMBED_CHROME_CSS = [
	'.sapMPageHeader .sapMBarLeft [id$="-navButton"] { display: none !important; }',
	".sapMPageHeader:not(:has(.sapMBarRight > *)) { display: none !important; }",
	".sapMPageHeader:not(:has(.sapMBarRight > *)) ~ section { top: 0 !important; }",
].join("\n");

const props = defineProps<{
	samples?: DemoSample[];
	route?: string;
	requiresBackend?: boolean;
}>();

const { isDark } = useData();
const iframeRef = ref<HTMLIFrameElement | null>(null);
const expandBtnRef = ref<HTMLButtonElement | null>(null);
const isFullscreen = ref(false);
const bundleMissing = ref(false);
let previousBodyOverflow = "";

const normalizedSamples = computed<DemoSample[]>(() => {
	if (props.samples?.length) return props.samples;
	if (props.route) return [{ route: props.route, label: "Live Playground" }];
	return [];
});

const activeRoute = ref("");

watch(
	normalizedSamples,
	(list) => {
		activeRoute.value = list[0]?.route ?? "";
		bundleMissing.value = false;
	},
	{ immediate: true },
);

const ui5Theme = computed(() => (isDark.value ? "sap_horizon_dark" : "sap_horizon"));
const iframeSrc = ref("");

watch(
	activeRoute,
	(route) => {
		bundleMissing.value = false;
		iframeSrc.value = route
			? withBase(`/demo/index.html?sap-ui-theme=${ui5Theme.value}#/${route}`)
			: "";
	},
	{ immediate: true },
);

const activeLabel = computed(
	() =>
		normalizedSamples.value.find((s) => s.route === activeRoute.value)?.label ?? "Live Playground",
);
const fullDemoHref = computed(() =>
	activeRoute.value
		? withBase(`/demo/index.html?sap-ui-theme=${ui5Theme.value}#/${activeRoute.value}`)
		: "",
);
const iframeTitle = computed(() => `Interactive UI5 demo sample: ${activeLabel.value}`);

function injectEmbedChromeStyle(doc: Document): void {
	if (doc.getElementById("sdk-embed-chrome")) return;
	const style = doc.createElement("style");
	style.id = "sdk-embed-chrome";
	style.textContent = EMBED_CHROME_CSS;
	doc.head?.appendChild(style);
}

function syncTheme(): void {
	try {
		const win = iframeRef.value?.contentWindow as Ui5IframeWindow | null;
		win?.sap?.ui?.require?.(["sap/ui/core/Theming"], (Theming) => {
			Theming.setTheme(ui5Theme.value);
		});
	} catch {
		// Ignore cross-origin access errors if ever hosted separately.
	}
}

function onIframeLoad(): void {
	try {
		const doc = iframeRef.value?.contentDocument;
		if (doc && !doc.getElementById("sap-ui-bootstrap")) {
			bundleMissing.value = true;
			return;
		}
		if (doc) {
			injectEmbedChromeStyle(doc);
		}
	} catch {
		// Ignore cross-origin access errors if ever hosted separately.
	}
	syncTheme();
}

function setFullscreen(next: boolean): void {
	if (!inBrowser || isFullscreen.value === next) return;
	isFullscreen.value = next;
	if (next) {
		previousBodyOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
	} else {
		document.body.style.overflow = previousBodyOverflow;
		expandBtnRef.value?.focus();
	}
}

function onKeyDown(event: KeyboardEvent): void {
	if (event.key === "Escape" && isFullscreen.value) {
		setFullscreen(false);
	}
}

watch(ui5Theme, () => {
	syncTheme();
});

onMounted(() => {
	window.addEventListener("keydown", onKeyDown);
});

onUnmounted(() => {
	window.removeEventListener("keydown", onKeyDown);
	if (isFullscreen.value && inBrowser) {
		document.body.style.overflow = previousBodyOverflow;
	}
});
</script>

<template>
	<div v-if="requiresBackend" class="custom-block info sdk-sample-notice">
		<p class="custom-block-title">Local Mockserver Recommended</p>
		<p>
			This module's live demo uses a Node dev-server mock (OData / WebSocket) that is not available
			on static GitHub Pages. Run <code>npm start</code> locally to exercise live backend calls.
		</p>
	</div>
	<div v-else-if="bundleMissing" class="custom-block warning sdk-sample-notice">
		<p class="custom-block-title">Static Demo Bundle Not Built</p>
		<p>
			The embedded UI5 demo bundle (<code>site/public/demo/</code>) is missing. Run
			<code>npm run build:demo-pages</code> (or restart <code>npm run dev:docs</code>) and reload
			this page to interact with the live playground.
		</p>
	</div>
	<div
		v-else-if="activeRoute"
		class="sdk-sample-wrap"
		:class="{ 'sdk-sample-wrap--fullscreen': isFullscreen }"
		:role="isFullscreen ? 'dialog' : undefined"
		:aria-modal="isFullscreen ? 'true' : undefined"
		:aria-label="isFullscreen ? activeLabel : undefined"
		@click.self="isFullscreen && setFullscreen(false)"
	>
		<div class="sdk-sample-card">
			<div class="sdk-sample-toolbar">
				<div class="sdk-sample-switcher">
					<strong v-if="normalizedSamples.length === 1" class="sdk-sample-title">{{
						activeLabel
					}}</strong>
					<template v-else>
						<button
							v-for="sample in normalizedSamples"
							:key="sample.route"
							type="button"
							class="sdk-sample-pill"
							:class="{ 'sdk-sample-pill--active': sample.route === activeRoute }"
							:aria-pressed="sample.route === activeRoute"
							@click="activeRoute = sample.route"
						>
							{{ sample.label }}
						</button>
					</template>
				</div>
				<div class="sdk-sample-actions">
					<button
						ref="expandBtnRef"
						type="button"
						class="sdk-sample-btn"
						:aria-label="isFullscreen ? 'Exit fullscreen' : 'Expand playground'"
						:title="isFullscreen ? 'Exit fullscreen (Esc)' : 'Expand playground'"
						@click="setFullscreen(!isFullscreen)"
					>
						{{ isFullscreen ? "Exit fullscreen" : "Expand" }}
					</button>
					<a :href="fullDemoHref" target="_blank" rel="noreferrer" class="sdk-sample-btn">
						Open in new tab ↗
					</a>
				</div>
			</div>
			<iframe
				:key="activeRoute"
				ref="iframeRef"
				:src="iframeSrc"
				:title="iframeTitle"
				class="sdk-sample-frame"
				loading="lazy"
				@load="onIframeLoad"
			/>
		</div>
	</div>
</template>
