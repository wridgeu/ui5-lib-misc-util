<script setup lang="ts">
/**
 * Interactive release-notes and breaking-changes range filter for the Migration / Compatibility page.
 */
import { computed, ref } from "vue";

interface ReleaseEntry {
	version: string;
	date: string | null;
	hasBreakingChanges: boolean;
	breakingChanges: string;
	breakingChangesHtml?: string;
	body: string;
	bodyHtml?: string;
}

const props = defineProps<{
	/** Releases ordered newest-first (index 0 is latest). */
	releases: ReleaseEntry[];
}>();

const fromVersion = ref("");
const toVersion = ref("");

/**
 * Resolves `[toIdx, fromIdx)` slice bounds against the newest-first `releases` array:
 * `toIdx` is the newer release (smaller index) and `fromIdx` is the older release (larger index),
 * so `fromIdx < toIdx` indicates an inverted range.
 */
const rangeBounds = computed(() => {
	const toIdx = toVersion.value
		? props.releases.findIndex((r) => r.version === toVersion.value)
		: 0;
	const fromIdx = fromVersion.value
		? props.releases.findIndex((r) => r.version === fromVersion.value)
		: props.releases.length;
	return { toIdx, fromIdx };
});

const isInvertedRange = computed(() => {
	const { toIdx, fromIdx } = rangeBounds.value;
	return toIdx !== -1 && fromIdx !== -1 && fromIdx < toIdx;
});

const filteredReleases = computed(() => {
	if (!fromVersion.value && !toVersion.value) return props.releases;
	const { toIdx, fromIdx } = rangeBounds.value;
	if (toIdx === -1 || fromIdx === -1 || fromIdx <= toIdx) return [];
	return props.releases.slice(toIdx, fromIdx);
});
</script>

<template>
	<div>
		<div v-if="releases.length === 0" class="custom-block info">
			<p class="custom-block-title">Pre-release (next)</p>
			<p>
				No tagged releases have been published yet. Breaking changes and release notes will
				appear here automatically once <code>release-please</code> cuts the first release
				and writes <code>packages/lib/CHANGELOG.md</code>.
			</p>
		</div>
		<template v-else>
			<div class="sdk-migration-controls">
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

			<div
				v-if="isInvertedRange"
				class="custom-block warning"
				role="status"
				aria-live="polite"
			>
				<p class="custom-block-title">Inverted version range</p>
				<p>
					The selected <strong>From</strong> version (<code>v{{ fromVersion }}</code>) is
					newer than the <strong>To</strong> version (<code>v{{ toVersion }}</code>).
					Choose an older <strong>From</strong> version or a newer
					<strong>To</strong> version to inspect upgrade notes.
				</p>
			</div>

			<div
				v-else-if="filteredReleases.length === 0"
				class="custom-block info"
				role="status"
				aria-live="polite"
			>
				<p class="custom-block-title">No releases in range</p>
				<p>
					The selected <strong>From</strong> and <strong>To</strong> versions resolve to
					the same release, so there are no intervening changes to display.
				</p>
			</div>

			<div v-for="rel in filteredReleases" :key="rel.version" class="sdk-member-card">
				<h3 class="sdk-release-heading">
					v{{ rel.version }}
					<span v-if="rel.date" class="sdk-release-date">({{ rel.date }})</span>
				</h3>
				<div v-if="rel.hasBreakingChanges" class="custom-block warning">
					<p class="custom-block-title">Breaking Changes</p>
					<div
						v-if="rel.breakingChangesHtml"
						class="sdk-release-markdown"
						v-html="rel.breakingChangesHtml"
					/>
					<pre v-else class="sdk-release-pre">{{ rel.breakingChanges }}</pre>
				</div>
				<details>
					<summary class="sdk-clickable">Full release notes</summary>
					<div
						v-if="rel.bodyHtml"
						class="sdk-release-markdown sdk-mt-sm"
						v-html="rel.bodyHtml"
					/>
					<pre v-else class="sdk-release-pre sdk-mt-sm">{{ rel.body }}</pre>
				</details>
			</div>
		</template>
	</div>
</template>

<style scoped>
.sdk-migration-controls {
	display: flex;
	gap: 1rem;
	align-items: center;
	margin-bottom: 1.25rem;
	flex-wrap: wrap;
}

.sdk-migration-controls label {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
}

.sdk-migration-controls .sdk-version-select {
	margin-left: 0;
}

.sdk-release-heading {
	margin-top: 0;
}

.sdk-release-date {
	font-size: 0.85rem;
	color: var(--vp-c-text-2);
}

.sdk-release-pre {
	white-space: pre-wrap;
}
</style>
