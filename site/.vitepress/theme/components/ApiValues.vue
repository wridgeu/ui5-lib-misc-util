<script setup lang="ts">
import type { ApiSymbol } from "../../../../scripts/docs/api-model";

defineProps<{ values: NonNullable<ApiSymbol["values"]> }>();
</script>

<template>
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
				<tr v-for="v in values" :key="v.name">
					<td>
						<code class="sdk-code">{{ v.name || '""' }}</code>
					</td>
					<td>
						<code class="sdk-code">{{ (v.value ?? v.name) || '""' }}</code>
					</td>
					<td v-if="v.summaryHtml" v-html="v.summaryHtml" />
					<td v-else>-</td>
				</tr>
			</tbody>
		</table>
	</div>
</template>
