/**
 * Shared WebdriverIO QUnit runner helpers used by both `packages/lib` and
 * `packages/demo-app`.
 */

/**
 * Fixed Chrome-for-Testing version pin.
 *
 * The string `"stable"` is intentionally avoided so the test runners never
 * float onto a newer Chrome or chromedriver bundle without a deliberate bump
 * here.
 */
export const CHROME_VERSION = "147.0.7727.56";

/**
 * Filter QUnit test names using `UI5_TEST_FILTER` (comma-separated,
 * case-insensitive substring match). Throws when a non-empty filter matches
 * nothing so typos fail loudly instead of silently passing 0 tests.
 */
export function filterQUnitTests(
	tests: readonly string[],
	rawFilter: string | undefined = process.env.UI5_TEST_FILTER,
): string[] {
	const tokens = (rawFilter ?? "")
		.split(",")
		.map((token) => token.trim().toLowerCase())
		.filter(Boolean);
	if (tokens.length === 0) {
		return [...tests];
	}
	const matched = tests.filter((name) => {
		const lower = name.toLowerCase();
		return tokens.some((token) => lower.includes(token));
	});
	if (matched.length === 0) {
		throw new Error(
			`UI5_TEST_FILTER="${rawFilter}" matched no QUnit tests (${tests.length} available).`,
		);
	}
	return matched;
}
