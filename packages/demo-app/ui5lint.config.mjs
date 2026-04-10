/**
 * ui5lint ignores manifest.json because the linter's
 * `no-outdated-manifest-version` and `no-legacy-ui5-version-in-manifest`
 * rules require minUI5Version 1.136.0+ and Manifest Version 2, while this
 * demo app targets the 1.120 LTS baseline that the library itself ships
 * against. The rules are not individually configurable in the current
 * linter release, so the whole file is excluded until ui5lint supports
 * per-rule configuration.
 */
export default {
	ignores: ["webapp/manifest.json"],
};
