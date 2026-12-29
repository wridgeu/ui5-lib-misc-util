import { resolve } from "node:path";
import { collectGuideSections, rewriteGuideMarkdown } from "../../scripts/docs/guide-markdown.mjs";
import { markdown } from "../../scripts/docs/markdown.mjs";
import { resolveRepoRefFromBase } from "../../scripts/docs/versions.mjs";
import { getGuideDemoConfig } from "../.vitepress/demoRoutes";
import { SITE_BASE } from "../.vitepress/markdown";

const ROOT = resolve(import.meta.dirname, "../..");

// Static SVGs in `site/public/` that GitHub renders as images but VitePress upgrades to interactive Vue components.
const INTERACTIVE_IMAGE_COMPONENTS: Record<string, string> = {
	"images/feedback/waveforms.svg": "<AudioWaveforms />",
};

const PLAYGROUND_SECTION = [
	"## Live Playground",
	"",
	'<SampleEmbed :samples="params.demoSamples" :requires-backend="params.demoRequiresBackend" />',
	"",
].join("\n");

const LOCAL_DEMO_SECTION = [
	"## Local Demo",
	"",
	'<SampleEmbed :samples="params.demoSamples" :requires-backend="params.demoRequiresBackend" />',
	"",
].join("\n");

function injectLivePlayground(md: string, section: string): string {
	const heading = markdown
		.parse(md, {})
		.find((token) => token.type === "heading_open" && token.tag === "h2" && token.level === 0);
	if (!heading?.map) return `${md.trimEnd()}\n\n${section}`;
	const lines = md.split(/\r?\n/);
	lines.splice(heading.map[0], 0, section);
	return lines.join("\n");
}

export default {
	paths() {
		const guides = collectGuideSections(ROOT).flatMap((section) => section.guides);
		const repoRef = resolveRepoRefFromBase(SITE_BASE);
		return guides.map(({ slug, cleaned, absFile }) => {
			const demo = getGuideDemoConfig(slug);
			const rewritten = rewriteGuideMarkdown(cleaned, absFile, {
				rootDir: ROOT,
				repoRef,
				output: {
					format: "vitepress",
					base: SITE_BASE,
					interactiveImages: INTERACTIVE_IMAGE_COMPONENTS,
				},
			});
			const demoSection = demo
				? demo.isRecipe
					? demo.requiresBackend
						? LOCAL_DEMO_SECTION
						: PLAYGROUND_SECTION
					: demo.requiresBackend
						? `Demo harness: [Local Demo](${demo.recipe}#local-demo)\n`
						: `Try it live: [Live Playground](${demo.recipe}#live-playground)\n`
				: null;
			const content = demoSection ? injectLivePlayground(rewritten, demoSection) : rewritten;
			return {
				params: {
					slug,
					...(demo?.isRecipe
						? { demoSamples: demo.samples, demoRequiresBackend: demo.requiresBackend }
						: {}),
				},
				content,
			};
		});
	},
};
