import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { posix, resolve } from "node:path";
import { Script } from "node:vm";
import { INTERNAL_SRC_PATHS } from "./internal-modules.mjs";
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
	const files = new Set(paths);
	assert.ok(!paths.some((path) => path.startsWith("dist/")));
	assert.deepEqual(pkg.engines, engines);
	for (const entry of [pkg.main, pkg.types, ".ui5/build-manifest.json", "README.md", "LICENSE"]) {
		assert.ok(files.has(entry), `Missing package entry ${entry}. Build the library first.`);
	}

	// UI5's preload builder can log a parse error and still exit successfully.
	// Compile the shipped UI5 scripts without executing them.
	for (const file of paths) {
		if (file.endsWith(".js")) {
			const code = readFileSync(resolve(stage, file), "utf8");
			assert.doesNotThrow(() => new Script(code, { filename: file }), file);
		}
	}

	// Check the source tree independently of dist so an omitted module cannot
	// disappear from both the package and its declaration index unnoticed.
	const resources = posix.dirname(pkg.main);
	const declarations = new Set([pkg.types]);
	for (const file of globSync("**/*.ts", { cwd: resolve(cwd, "src") })) {
		const source = file.replaceAll("\\", "/");
		if (INTERNAL_SRC_PATHS.has(source)) continue;
		if (source.endsWith(".d.ts")) {
			declarations.add(posix.join("src", source));
			declarations.add(posix.join(resources, source));
			continue;
		}
		const output = posix.join(resources, source.slice(0, -".ts".length) + ".d.ts");
		declarations.add(output);
		declarations.add(output + ".map");
		assert.ok(files.has("src/" + source), "Missing declaration source: " + source);
	}
	const packed = new Set(
		paths.filter((file) => file.endsWith(".d.ts") || file.endsWith(".d.ts.map")),
	);
	assert.deepEqual(declarations.difference(packed), new Set(), "Missing declarations or maps");
	assert.deepEqual(packed.difference(declarations), new Set(), "Unexpected declarations or maps");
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
