import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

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

/**
 * @param {string} cwd
 * @param {...string} args
 */
export function npm(cwd, ...args) {
	const cli = process.env.npm_execpath;
	assert.ok(cli, "Run the package check through npm.");
	return execFileSync(process.execPath, [cli, ...args], {
		cwd,
		env: withoutWorkspaceSelectors(process.env),
		encoding: "utf8",
		stdio: ["ignore", "pipe", "inherit"],
	});
}
