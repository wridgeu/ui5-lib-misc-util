<script setup lang="ts">
import { computed, ref } from "vue";

interface ReleaseEntry {
	version: string;
	date: string | null;
	hasBreakingChanges: boolean;
	breakingChanges: string;
	body: string;
}

const props = defineProps<{
	releases: ReleaseEntry[];
}>();

const fromVersion = ref("");
const toVersion = ref("");

const filteredReleases = computed(() => {
	if (!fromVersion.value && !toVersion.value) return props.releases;
	const versions = props.releases.map((r) => r.version);
	const toIdx = toVersion.value ? versions.indexOf(toVersion.value) : 0;
	const fromIdx = fromVersion.value ? versions.indexOf(fromVersion.value) : versions.length;
	const start = Math.max(0, Math.min(toIdx, fromIdx));
	const end = Math.max(toIdx, fromIdx);
	return props.releases.slice(start, end);
});
</script>

<template>
	<div>
		<div v-if="releases.length === 0" class="custom-block info">
			<p class="custom-block-title">Pre-release (next)</p>
			<p>
				No tagged releases have been published yet. Breaking changes and release notes will appear
				here automatically once <code>release-please</code> cuts the first release and writes
				<code>packages/lib/CHANGELOG.md</code>.
			</p>
		</div>
		<template v-else>
			<div
				style="
					display: flex;
					gap: 0.75rem;
					align-items: center;
					margin-bottom: 1.25rem;
					flex-wrap: wrap;
				"
			>
				<label>
					From:
					<select v-model="fromVersion" class="sdk-version-select">
						<option value="">Oldest</option>
						<option v-for="r in releases" :key="r.version" :value="r.version">
							v{{ r.version }}
						</option>
					</select>
				</label>
				<label>
					To:
					<select v-model="toVersion" class="sdk-version-select">
						<option value="">Latest</option>
						<option v-for="r in releases" :key="r.version" :value="r.version">
							v{{ r.version }}
						</option>
					</select>
				</label>
			</div>

			<div v-for="rel in filteredReleases" :key="rel.version" class="sdk-member-card">
				<h2 style="margin-top: 0">
					v{{ rel.version }}
					<span v-if="rel.date" style="font-size: 0.85rem; color: var(--vp-c-text-2)"
						>({{ rel.date }})</span
					>
				</h2>
				<div v-if="rel.hasBreakingChanges" class="custom-block warning">
					<p class="custom-block-title">Breaking Changes</p>
					<pre style="white-space: pre-wrap">{{ rel.breakingChanges }}</pre>
				</div>
				<details>
					<summary style="cursor: pointer">Full release notes</summary>
					<pre style="white-space: pre-wrap; margin-top: 0.5rem">{{ rel.body }}</pre>
				</details>
			</div>
		</template>
	</div>
</template>
