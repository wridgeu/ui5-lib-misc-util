import assert from "node:assert/strict";
import { globSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import manifest from "../package.json" with { type: "json" };

const ROOT = resolve(import.meta.dirname, "..");

/** @param {string} rel */
function readJson(rel) {
	return JSON.parse(readFileSync(resolve(ROOT, rel), "utf8"));
}

test("install scripts are reviewed across platforms, including optional dependencies", () => {
	/** @type {Record<string, boolean>} */
	const policy = manifest.allowScripts;
	/** @type {{packages: Record<string, { hasInstallScript?: boolean, version?: string }>}} */
	const lockfile = readJson("package-lock.json");
	const lockedSpecs = new Set();
	// npm only checks dependencies that can run on the installing platform.
	for (const [location, entry] of Object.entries(lockfile.packages)) {
		if (!location.includes("node_modules/")) continue;
		const name = location.split("node_modules/").at(-1);
		if (name && entry.version) lockedSpecs.add(`${name}@${entry.version}`);
		if (!entry.hasInstallScript) continue;
		assert.ok(name && entry.version, location);
		const spec = `${name}@${entry.version}`;
		assert.ok(
			typeof policy[spec] === "boolean" || policy[name] === false,
			`Review ${spec} before installing. Only exact versions may run scripts.`,
		);
	}
	for (const [spec, allowed] of Object.entries(policy)) {
		if (!allowed) continue;
		assert.ok(
			lockedSpecs.has(spec),
			`allowScripts entry "${spec}: true" must match an exact locked package@version.`,
		);
	}
});

test("patch-package patches target exact-pinned dependencies", () => {
	const workspaceFiles = manifest.workspaces.flatMap((pattern) =>
		globSync(`${pattern}/package.json`, { cwd: ROOT }),
	);
	const manifests = [manifest, ...workspaceFiles.map((file) => readJson(file))];
	/** @type {Map<string, string[]>} */
	const declared = new Map();
	for (const pkg of manifests) {
		for (const section of [pkg.dependencies, pkg.devDependencies]) {
			if (!section) continue;
			for (const [name, range] of Object.entries(section)) {
				const list = declared.get(name) ?? [];
				list.push(range);
				declared.set(name, list);
			}
		}
	}
	const patchesDir = new URL("../patches/", import.meta.url);
	for (const file of readdirSync(patchesDir)) {
		if (!file.endsWith(".patch")) continue;
		const stem = file.slice(0, -".patch".length);
		const plus = stem.lastIndexOf("+");
		assert.ok(plus > 0, `Unexpected patch filename: ${file}`);
		const pkgName = stem.slice(0, plus).replaceAll("+", "/");
		const version = stem.slice(plus + 1);
		const ranges = declared.get(pkgName);
		assert.ok(
			ranges && ranges.every((range) => range === version),
			`Patch ${file} requires "${pkgName}" to be pinned to exact "${version}" in workspace manifests (found: ${ranges?.join(", ") ?? "none"}).`,
		);
	}
});
