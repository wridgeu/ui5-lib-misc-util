<script setup lang="ts">
import { inBrowser, useData, useRoute, withBase } from "vitepress";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { DemoSample } from "../../demoRoutes";

interface Ui5IframeWindow extends Window {
	sap?: {
		ui?: {
			require?: (
				deps: string[],
				cb: (Theming: { setTheme: (t: string) => void }) => void,
			) => void;
		};
	};
}

const ROOT_PAGE = ".sapMApp > .sapUiView > .sapMPage";
const EMBED_CHROME_CSS = [
	`${ROOT_PAGE} > .sapMPageHeader .sapMBarLeft [id$="-navButton"] { display: none !important; }`,
	`${ROOT_PAGE} > .sapMPageHeader:not(:has(.sapMBarRight > *)) { display: none !important; }`,
	`${ROOT_PAGE}:not(:has(> .sapMPageSubHeader)) > .sapMPageHeader:not(:has(.sapMBarRight > *)) ~ section { top: 0 !important; }`,
].join("\n");

const FOCUSABLE_SELECTOR =
	'button:not([disabled]), [href], iframe, [tabindex]:not([tabindex="-1"])';

const props = defineProps<{
	samples?: DemoSample[];
	route?: string;
	requiresBackend?: boolean;
}>();

const { isDark } = useData();
const vpRoute = useRoute();
const iframeRef = ref<HTMLIFrameElement | null>(null);
const cardRef = ref<HTMLElement | null>(null);
const expandBtnRef = ref<HTMLButtonElement | null>(null);
const isMounted = ref(false);
const isFullscreen = ref(false);
const isLoading = ref(true);
const bundleMissing = ref(false);
let previousBodyOverflow = "";
let attachedIframeWindow: Window | null = null;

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

function buildDemoUrl(route: string, theme: string): string {
	return route ? withBase(`/demo/index.html?sap-ui-theme=${theme}#/${route}`) : "";
}

function detachIframeKeyListener(): void {
	if (!attachedIframeWindow) return;
	try {
		attachedIframeWindow.removeEventListener("keydown", onKeyDown);
	} catch {
		// Ignore errors if the previous iframe window was already torn down.
	}
	attachedIframeWindow = null;
}

watch(
	activeRoute,
	(route) => {
		detachIframeKeyListener();
		bundleMissing.value = false;
		isLoading.value = Boolean(route);
		if (isMounted.value) {
			iframeSrc.value = buildDemoUrl(route, ui5Theme.value);
		}
	},
	{ immediate: true },
);

const activeLabel = computed(
	() =>
		normalizedSamples.value.find((s) => s.route === activeRoute.value)?.label ??
		"Live Playground",
);
const fullDemoHref = computed(() =>
	activeRoute.value
		? buildDemoUrl(activeRoute.value, isMounted.value ? ui5Theme.value : "sap_horizon")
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
		const targetTheme = ui5Theme.value;
		win?.sap?.ui?.require?.(["sap/ui/core/Theming"], (Theming) => {
			try {
				Theming?.setTheme(targetTheme);
			} catch {
				// Ignore errors if the iframe navigated or tore down before callback ran.
			}
		});
	} catch {
		// Ignore cross-origin access errors if ever hosted separately.
	}
}

function attachIframeKeyListener(win: Window | null): void {
	detachIframeKeyListener();
	if (!win) return;
	try {
		win.addEventListener("keydown", onKeyDown);
		attachedIframeWindow = win;
	} catch {
		// Ignore cross-origin access errors.
	}
}

function onIframeLoad(): void {
	try {
		const doc = iframeRef.value?.contentDocument;
		if (doc?.URL === "about:blank") return;
		if (doc && !doc.getElementById("sap-ui-bootstrap")) {
			isLoading.value = false;
			bundleMissing.value = true;
			return;
		}
		if (doc) {
			injectEmbedChromeStyle(doc);
		}
		attachIframeKeyListener(iframeRef.value?.contentWindow ?? null);
	} catch {
		// Ignore cross-origin access errors if ever hosted separately.
	}
	isLoading.value = false;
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

function trapModalTab(event: KeyboardEvent): void {
	const container = cardRef.value;
	if (!container) return;
	const focusables = [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
	if (focusables.length === 0) return;
	const first = focusables[0];
	const last = focusables[focusables.length - 1];
	const active = document.activeElement;
	if (event.shiftKey && (active === first || !container.contains(active))) {
		event.preventDefault();
		last.focus();
	} else if (!event.shiftKey && (active === last || !container.contains(active))) {
		event.preventDefault();
		first.focus();
	}
}

function onKeyDown(event: KeyboardEvent): void {
	if (!isFullscreen.value) return;
	if (event.key === "Escape") {
		setFullscreen(false);
	} else if (event.key === "Tab" && event.view === window) {
		trapModalTab(event);
	}
}

watch(ui5Theme, (theme) => {
	if (!isMounted.value) return;
	if (isLoading.value) {
		iframeSrc.value = buildDemoUrl(activeRoute.value, theme);
	} else {
		syncTheme();
	}
});

watch([() => props.requiresBackend, bundleMissing, () => vpRoute.path], () => {
	if (isFullscreen.value) {
		setFullscreen(false);
	}
});

onMounted(() => {
	isMounted.value = true;
	iframeSrc.value = buildDemoUrl(activeRoute.value, ui5Theme.value);
	window.addEventListener("keydown", onKeyDown);
});

onUnmounted(() => {
	window.removeEventListener("keydown", onKeyDown);
	detachIframeKeyListener();
	if (isFullscreen.value && inBrowser) {
		document.body.style.overflow = previousBodyOverflow;
	}
});
</script>

<template>
	<div v-if="requiresBackend" class="custom-block info sdk-sample-notice">
		<p class="custom-block-title">Local Mockserver Recommended</p>
		<p>
			This module's live demo uses a Node dev-server mock (OData / WebSocket) that is not
			available on static GitHub Pages. Run <code>npm start</code> locally to exercise live
			backend calls.
		</p>
	</div>
	<div v-else-if="bundleMissing" class="custom-block warning sdk-sample-notice">
		<p class="custom-block-title">Static Demo Bundle Not Built</p>
		<p>
			The embedded UI5 demo bundle (<code>site/public/demo/</code>) is missing. Run
			<code>npm run build:demo-pages</code> (or restart <code>npm run dev:docs</code>) and
			reload this page to interact with the live playground.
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
		<div ref="cardRef" class="sdk-sample-card">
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
						Open in new tab
					</a>
				</div>
			</div>
			<div class="sdk-sample-stage">
				<div v-if="isLoading" class="sdk-sample-loading" role="status" aria-live="polite">
					Loading live playground...
				</div>
				<iframe
					v-if="isMounted && iframeSrc"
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
	</div>
</template>
