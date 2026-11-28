export interface ParsedChangelogRelease {
	version: string;
	date: string | null;
	hasBreakingChanges: boolean;
	breakingChanges: string;
	body: string;
}

export function parseChangelogText(text: string): ParsedChangelogRelease[];

export function parseChangelog(changelogPath?: string): {
	exists: boolean;
	releases: ParsedChangelogRelease[];
};
