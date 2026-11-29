import { resolve } from "node:path";
import { createMarkdownRenderer } from "vitepress";
import { parseChangelog } from "../../scripts/docs/parse-changelog.mjs";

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

export default {
	async load(): Promise<ChangelogData> {
		const parsed = parseChangelog();
		const md = await createMarkdownRenderer(resolve(import.meta.dirname, ".."), { html: false });
		return {
			exists: parsed.exists,
			releases: parsed.releases.map((rel) => ({
				...rel,
				breakingChangesHtml: rel.breakingChanges ? md.render(rel.breakingChanges) : "",
				bodyHtml: rel.body ? md.render(rel.body) : "",
			})),
		};
	},
};
