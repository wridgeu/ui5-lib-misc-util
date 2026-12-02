---
aside: false
---

<script setup>
import { useData } from "vitepress";
const { params } = useData();
</script>

<ApiSymbolView
	:title="params.title"
	:module-id="params.moduleId"
	:module-fqn="params.moduleFqn"
	:source-file="params.sourceFile"
	:import-snippet-html="params.importSnippetHtml"
	:symbols="params.symbols"
	:demo-samples="params.demoSamples"
	:demo-requires-backend="params.demoRequiresBackend"
	:recipe-link="params.recipeLink"
	:guide-link="params.guideLink"
/>
