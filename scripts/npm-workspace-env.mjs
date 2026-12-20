import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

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

/**
 * Resolve a package's CLI entrypoint from its `package.json` `bin` field
 * (works even when the package's `"exports"` map does not export `./bin/*`).
 *
 * @param {string} pkgName
 * @param {string} binName
 * @param {string} [cwd]
 * @returns {string}
 */
export function resolvePackageBin(pkgName, binName, cwd = import.meta.dirname) {
	const pkgJsonPath = createRequire(import.meta.url).resolve(`${pkgName}/package.json`, {
		paths: [cwd, import.meta.dirname],
	});
	const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
	const relBin = typeof pkg.bin === "string" ? pkg.bin : pkg.bin?.[binName];
	if (typeof relBin !== "string" || relBin.trim() === "") {
		throw new Error(`Package "${pkgName}" has no "${binName}" entry in package.json#bin.`);
	}
	return resolve(dirname(pkgJsonPath), relBin);
}
