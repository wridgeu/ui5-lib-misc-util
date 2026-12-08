<script setup lang="ts">
/**
 * Navbar version dropdown that loads `versions.json` from the GitHub Pages root and navigates
 * to the equivalent route in another published docs snapshot (falling back to its root on 404).
 */
import { useData } from "vitepress";
import { onMounted, ref } from "vue";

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
const currentPath = ref(site.value.base);

/** Guards against protocol-relative (`//`) or backslash open-redirect paths in `versions.json`. */
function isSafeRootRelativePath(path: unknown): path is string {
	if (typeof path !== "string" || !path.startsWith("/")) return false;
	const resolved = URL.parse(path, window.location.origin);
	return resolved !== null && resolved.origin === window.location.origin;
}

onMounted(async () => {
	try {
		const rootBase = site.value.base.replace(/(?:next|latest|v\d+\.\d+\.\d+[^/]*)\/$/, "");
		const res = await fetch(`${rootBase}versions.json`);
		if (!res.ok) return;
		const manifest = (await res.json()) as VersionsManifest;
		const valid = (manifest.versions ?? []).filter((v) => isSafeRootRelativePath(v?.path));
		versions.value = valid;
		if (valid.length > 0 && !valid.some((v) => v.path === currentPath.value)) {
			currentPath.value = valid[0].path;
		}
	} catch {
		// Local dev or pre-deployment without versions.json: stay silent.
	}
});

/** Probes whether the current route exists under the selected version snapshot before navigating. */
async function onVersionChange(event: Event) {
	const targetBase = (event.target as HTMLSelectElement).value;
	if (!isSafeRootRelativePath(targetBase) || targetBase === site.value.base) return;
	const relativeRoute = window.location.pathname.startsWith(site.value.base)
		? window.location.pathname.slice(site.value.base.length)
		: "";
	const candidate = `${targetBase}${relativeRoute}`;
	const suffix = `${window.location.search}${window.location.hash}`;
	try {
		const probe = await fetch(candidate, { method: "HEAD" });
		window.location.href = probe.ok ? `${candidate}${suffix}` : targetBase;
	} catch {
		window.location.href = targetBase;
	}
}
</script>

<template>
	<select
		v-if="versions.length > 0"
		aria-label="Documentation version"
		class="sdk-version-select"
		:value="currentPath"
		@change="onVersionChange"
	>
		<option v-for="v in versions" :key="v.path" :value="v.path">
			{{ v.label }}
		</option>
	</select>
</template>
