import { defineLoader } from "vitepress";
import { parseChangelog } from "../../scripts/docs/parse-changelog.mjs";
import { getSiteMarkdownRenderer, withHtmlDisabled } from "../.vitepress/markdown";

export interface ChangelogData {
	exists: boolean;
	releases: Array<{
		version: string;
		date: string | null;
		hasBreakingChanges: boolean;
		breakingChanges: string;
		breakingChangesHtml: string;
		body: string;
		bodyHtml: string;
	}>;
}

declare const data: ChangelogData;
export { data };

export default defineLoader({
	watch: ["../../packages/lib/CHANGELOG.md"],
	async load(): Promise<ChangelogData> {
		const parsed = parseChangelog();
		const md = await getSiteMarkdownRenderer();
		return {
			exists: parsed.exists,
			releases: parsed.releases.map((rel) => ({
				...rel,
				breakingChangesHtml: rel.breakingChanges
					? withHtmlDisabled(md, () => md.render(rel.breakingChanges))
					: "",
				bodyHtml: rel.body ? withHtmlDisabled(md, () => md.render(rel.body)) : "",
			})),
		};
	},
});
