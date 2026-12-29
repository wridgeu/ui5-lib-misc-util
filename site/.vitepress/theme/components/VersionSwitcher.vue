<script setup lang="ts">
/**
 * Navbar version dropdown that loads `versions.json` from the GitHub Pages root and navigates
 * to the equivalent route in another published docs snapshot (falling back to its root on 404).
 */
import {
	resolveRepoRefFromBase,
	versionsManifestPath,
} from "../../../../scripts/docs/versions.mjs";
import { useData } from "vitepress";
import { computed, onMounted, onUnmounted, ref } from "vue";

interface VersionEntry {
	label: string;
	path: string;
	tag: string;
	prerelease?: boolean;
}

interface VersionsManifest {
	latest: string;
	versions: VersionEntry[];
}

const { site } = useData();
const versions = ref<VersionEntry[]>([]);
const missingCurrent = computed(
	() => !versions.value.some((entry) => entry.path === site.value.base),
);
const currentLabel = computed(() => {
	const refName = resolveRepoRefFromBase(site.value.base);
	return refName === "main" ? "Current build" : refName;
});

/** Guards against protocol-relative (`//`) or backslash open-redirect paths in `versions.json`. */
function isSafeRootRelativePath(path: unknown): path is string {
	if (typeof path !== "string" || !path.startsWith("/")) return false;
	const resolved = URL.parse(path, window.location.origin);
	return resolved !== null && resolved.origin === window.location.origin;
}

const manifestRequest = new AbortController();
let routeProbe: AbortController | undefined;

onUnmounted(() => {
	manifestRequest.abort();
	routeProbe?.abort();
});

onMounted(async () => {
	try {
		const { signal } = manifestRequest;
		const res = await fetch(versionsManifestPath(site.value.base), { signal });
		if (!res.ok) return;
		const manifest = (await res.json()) as VersionsManifest;
		if (signal.aborted || !Array.isArray(manifest.versions)) return;
		versions.value = manifest.versions.filter((v) => isSafeRootRelativePath(v?.path));
	} catch {
		// Local dev or pre-deployment without versions.json: stay silent.
	}
});

/** Probes whether the current route exists under the selected version snapshot before navigating. */
async function onVersionChange(event: Event) {
	routeProbe?.abort();
	const targetBase = (event.target as HTMLSelectElement).value;
	if (!isSafeRootRelativePath(targetBase) || targetBase === site.value.base) return;
	routeProbe = new AbortController();
	const { signal } = routeProbe;
	const start = window.location.href;
	const relativeRoute = window.location.pathname.startsWith(site.value.base)
		? window.location.pathname.slice(site.value.base.length)
		: "";
	const candidate = `${targetBase}${relativeRoute}`;
	let destination = targetBase;
	try {
		let probe = await fetch(candidate, { method: "HEAD", signal });
		if (probe.status === 405 && !signal.aborted) probe = await fetch(candidate, { signal });
		if (probe.ok) destination = `${candidate}${window.location.search}${window.location.hash}`;
	} catch {
		// If route detection fails, the selected version's home page is still usable.
	}
	if (!signal.aborted && window.location.href === start) window.location.href = destination;
}
</script>

<template>
	<select
		v-if="versions.length > 0"
		aria-label="Documentation version"
		class="sdk-version-select"
		:value="site.base"
		@change="onVersionChange"
	>
		<option v-if="missingCurrent" disabled :value="site.base">{{ currentLabel }}</option>
		<option v-for="v in versions" :key="v.path" :value="v.path">
			{{ v.label }}
		</option>
	</select>
</template>
