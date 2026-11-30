<script setup lang="ts">
import { useData, withBase } from "vitepress";
import { computed, ref, watch } from "vue";

const props = defineProps<{
	route: string;
	requiresBackend?: boolean;
}>();

const { isDark } = useData();
const iframeRef = ref<HTMLIFrameElement | null>(null);

const ui5Theme = computed(() => (isDark.value ? "sap_horizon_dark" : "sap_horizon"));
const iframeSrc = ref("");
const fullDemoHref = computed(() => withBase(`/demo/index.html#/${props.route}`));
const iframeTitle = computed(() => `Interactive UI5 demo sample: ${props.route}`);

watch(
	() => props.route,
	(route) => {
		iframeSrc.value = withBase(
			`/demo/index.html?embed=true&sap-ui-theme=${ui5Theme.value}#/${route}`,
		);
	},
	{ immediate: true },
);

function syncTheme(): void {
	iframeRef.value?.contentWindow?.postMessage(
		{ type: "ui5-docs-theme", theme: ui5Theme.value },
		window.location.origin,
	);
}

watch(ui5Theme, () => {
	syncTheme();
});
</script>

<template>
	<div>
		<div v-if="requiresBackend" class="custom-block info" style="margin-bottom: 1rem">
			<p class="custom-block-title">Local Mockserver Recommended</p>
			<p>
				This module's live demo uses a Node dev-server mock (OData / WebSocket) that is not
				available on static GitHub Pages. Run <code>npm start</code> locally to exercise live
				backend calls.
			</p>
		</div>
		<template v-else>
			<div
				style="
					display: flex;
					flex-wrap: wrap;
					gap: 0.5rem;
					justify-content: space-between;
					align-items: center;
					margin-bottom: 0.5rem;
				"
			>
				<strong>Interactive Live Sample</strong>
				<a :href="fullDemoHref" target="_blank" rel="noreferrer">Open in new tab</a>
			</div>
			<iframe
				ref="iframeRef"
				:src="iframeSrc"
				:title="iframeTitle"
				class="sdk-sample-frame"
				loading="lazy"
				@load="syncTheme"
			/>
		</template>
	</div>
</template>
