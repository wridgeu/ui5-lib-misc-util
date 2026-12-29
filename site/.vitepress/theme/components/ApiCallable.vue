<script setup lang="ts">
import type { ApiSymbol } from "../../../../scripts/docs/api-model";

defineProps<{
	fn: Pick<
		ApiSymbol,
		| "name"
		| "overloads"
		| "deprecated"
		| "descriptionHtml"
		| "summaryHtml"
		| "paramsDocHtml"
		| "returnsHtml"
		| "throwsHtml"
	>;
	overview?: boolean;
}>();
</script>

<template>
	<div v-for="(ov, idx) in fn.overloads ?? []" :key="idx" class="sdk-signature">
		<code class="sdk-code">{{ fn.name }}{{ ov.signature }}</code>
		<span v-if="ov.deprecated && !fn.deprecated" class="sdk-deprecated-note">
			Deprecated<span v-if="typeof ov.deprecated === 'string'">: {{ ov.deprecated }}</span>
		</span>
	</div>
	<div
		v-if="!overview && (fn.descriptionHtml || fn.summaryHtml)"
		class="sdk-mt-sm sdk-md"
		v-html="fn.descriptionHtml || fn.summaryHtml"
	/>
	<div v-if="fn.paramsDocHtml && Object.keys(fn.paramsDocHtml).length" class="sdk-jsdoc-section">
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
</template>
