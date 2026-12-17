// Each nested npm command selects its package by cwd. Inherited selectors
// can also include the monorepo root or redirect pack to another workspace.
/**
 * @param {NodeJS.ProcessEnv} env
 */
export function withoutWorkspaceSelectors(env) {
	return Object.fromEntries(
		Object.entries(env).filter(
			([key]) => !/^npm_config_(workspaces?|include[_-]workspace[_-]root)$/i.test(key),
		),
	);
}
