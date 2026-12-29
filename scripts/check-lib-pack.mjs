import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { npm } from "./npm-workspace-env.mjs";

/**
 * Validate exactly the files npm selects for publishing. Without a destination,
 * use a dry run. The consumer suite installs the real tarball it validates.
 * @param {string} [destination]
 */
export function checkLibraryPack(destination) {
	const cwd = resolve(import.meta.dirname, "../packages/lib");
	const { name, version, engines } = JSON.parse(
		readFileSync(resolve(cwd, "package.json"), "utf8"),
	);
	const stage = resolve(cwd, "dist");
	assert.ok(existsSync(resolve(stage, "package.json")), "Run npm run build before packing.");
	const pkg = JSON.parse(readFileSync(resolve(stage, "package.json"), "utf8"));
	assert.equal(pkg.version, version, "Rebuild after changing the library version.");
	assert.ok(
		!pkg.private && !pkg.scripts,
		"The published package must be independently repackable.",
	);
	assert.equal(pkg.main, "resources/ui5/misc/util/library.js");
	assert.equal(pkg.type, undefined, "The UI5 loader owns the published JavaScript modules.");
	assert.equal(pkg.types, "index.d.ts");
	/** @type {{name: string, filename: string, files: {path:string}[]}[]} */
	const packages = JSON.parse(
		npm(
			stage,
			"pack",
			"--json",
			...(destination ? ["--pack-destination", destination] : ["--dry-run"]),
		),
	);
	assert.deepEqual(
		packages.map((entry) => entry.name),
		[name],
		"Expected only the library package",
	);
	const [pack] = packages;
	const paths = pack.files.map((file) => file.path);
	assert.ok(!paths.some((path) => path.startsWith("dist/")));
	assert.deepEqual(pkg.engines, engines);
	for (const entry of [
		pkg.main,
		pkg.types,
		"resources/ui5/misc/util/event/addEventDelegateOnce.d.ts",
		"resources/ui5/misc/util/event/addEventDelegateOnce.d.ts.map",
		".ui5/build-manifest.json",
		"src/library.ts",
		"README.md",
		"LICENSE",
	]) {
		assert.ok(
			paths.includes(entry),
			`Missing package entry ${entry}. Build the library first.`,
		);
	}
	assert.deepEqual(
		paths.filter((path) => /(^|\/)consumer(\/|\.)/.test(path)),
		[],
		"Consumer fixtures must stay out of the npm package",
	);
	return pack;
}

if (import.meta.main) {
	const pack = checkLibraryPack();
	process.stdout.write(
		`Verified ${pack.filename} (${pack.files.length} files, no consumer fixtures).\n`,
	);
}
