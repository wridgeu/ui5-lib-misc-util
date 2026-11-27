import { parseChangelog } from "../../scripts/docs/parse-changelog.mjs";

export interface ChangelogData {
	exists: boolean;
	releases: Array<{
		version: string;
		date: string | null;
		hasBreakingChanges: boolean;
		breakingChanges: string;
		body: string;
	}>;
}

declare const data: ChangelogData;
export { data };

export default {
	load(): ChangelogData {
		return parseChangelog();
	},
};
