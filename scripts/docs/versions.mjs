// Shared by the site, static artifact builders, and deployment checks.
export const SITE_ORIGIN = "https://wridgeu.github.io";
export const PROJECT_BASE = "/ui5-lib-misc-util/";
export const GITHUB_REPO_URL = "https://github.com/wridgeu/ui5-lib-misc-util";
export const SKILL_PATH = "skills/ui5-lib-misc-util/SKILL.md";

/** Use one leading and trailing slash, including for a local root build.
 * @param {string | undefined} raw
 */
export function normalizeBase(raw) {
	return `/${raw?.trim() ?? ""}/`.replace(/\/+/g, "/");
}

/** Release snapshots share a single version manifest at the project root.
 * @param {string} base
 */
export function versionsManifestPath(base) {
	return (
		normalizeBase(base).replace(/(?:next|latest|v\d+\.\d+\.\d+[^/]*)\/$/, "") + "versions.json"
	);
}

/** Local builds link to the public development docs. The latest alias only contains a redirect.
 * @param {string | undefined} rawBase
 */
export function resolveLlmsUrlBase(rawBase) {
	const base = normalizeBase(rawBase);
	return SITE_ORIGIN + (base === "/" ? `${PROJECT_BASE}next/` : base);
}

/** @param {string} tag */
export function isReleaseTag(tag) {
	return /^v\d+\.\d+\.\d+$/.test(tag);
}

/** Sort stable release tags newest first, comparing each component numerically.
 * @param {string} a @param {string} b
 */
export function compareSemverDesc(a, b) {
	if (!isReleaseTag(a) || !isReleaseTag(b)) return a.localeCompare(b);
	return b.localeCompare(a, "en", { numeric: true });
}

/** Return the immutable git tag for a release snapshot, or main for development.
 * @param {string | undefined} rawBase
 */
export function resolveRepoRefFromBase(rawBase) {
	const last = normalizeBase(rawBase).split("/").at(-2) ?? "";
	return isReleaseTag(last) ? last : "main";
}
