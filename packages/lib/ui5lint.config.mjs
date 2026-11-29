/**
 * ui5lint ignores manifest.json because the linter's
 * `no-outdated-manifest-version` and `no-legacy-ui5-version-in-manifest`
 * rules require Manifest Version 2, which needs minUI5Version 1.136.0+,
 * while this library supports OpenUI5 1.127+ as documented in the
 * repository README. The rules are not individually configurable in the
 * current linter release, so the whole file is excluded until the baseline
 * is raised to 1.136+. Tracked in docs/archive/audits/MODERNIZATION-ISSUES.md.
 */
export default {
	ignores: ["src/manifest.json"],
};
