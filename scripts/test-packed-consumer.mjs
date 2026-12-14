import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolvePackageBin } from "./run-server.mjs";
import { withoutWorkspaceSelectors } from "./npm-workspace-env.mjs";

const lib = resolve(import.meta.dirname, "../packages/lib");
const fixture = join(lib, "test", "consumer");
const manifest = JSON.parse(readFileSync(join(lib, "package.json"), "utf8"));
const config = JSON.parse(readFileSync(join(fixture, "consumer.json"), "utf8"));
const cli = process.env.npm_execpath;
assert.ok(cli, "Run npm run test:consumer from the repository root.");
const env = withoutWorkspaceSelectors(process.env);
const tsc = fileURLToPath(
	new URL("./bin/tsc", import.meta.resolve("@typescript/native/package.json")),
);
// Pin the current release so upstream updates do not silently change the CI matrix.
const current = "1.154.0";
const matrix = [
	["@openui5/types", manifest.devDependencies["@openui5/types"]],
	["@openui5/types", current],
	["@sapui5/types", current],
];

function npm(cwd, ...args) {
	return execFileSync(process.execPath, [cli, ...args], {
		cwd,
		env,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "inherit"],
	});
}

function install(cwd, tarball, dependencies) {
	mkdirSync(cwd);
	writeFileSync(
		join(cwd, "package.json"),
		JSON.stringify({
			name: "consumer",
			version: "1.0.0",
			private: true,
			dependencies: { ...dependencies, [manifest.name]: "file:../" + tarball },
		}),
	);
	npm(
		cwd,
		"install",
		"--ignore-scripts",
		"--no-audit",
		"--no-fund",
		"--prefer-offline",
		"--workspaces=false",
	);
}

function checkAppBuild(cwd) {
	// A JavaScript app should be able to bundle the prebuilt library without a transpiler.
	mkdirSync(join(cwd, "webapp"));
	writeFileSync(
		join(cwd, "webapp/manifest.json"),
		JSON.stringify({
			"sap.app": {
				id: "consumer",
				type: "application",
				applicationVersion: { version: "1.0.0" },
			},
			"sap.ui5": { dependencies: { libs: { "ui5.misc.util": {} } } },
		}),
	);
	writeFileSync(
		join(cwd, "ui5.yaml"),
		[
			'specVersion: "4.0"',
			"metadata:",
			"  name: consumer",
			"type: application",
			"builder:",
			"  settings:",
			"    includeDependency: [ui5.misc.util]",
		].join("\n"),
	);
	const cliPath = resolvePackageBin("@ui5/cli", "ui5", lib);
	execFileSync(process.execPath, [cliPath, "build"], { cwd, stdio: "inherit" });
	for (const resource of [
		"library.js",
		"event/addEventDelegateOnce.js",
		"themes/sap_horizon/library.css",
	]) {
		const path = join("dist/resources/ui5/misc/util", resource);
		assert.deepEqual(readFileSync(join(cwd, path)), readFileSync(join(lib, path)), resource);
	}
}

function checkDemo(cwd, tarball) {
	process.stdout.write("Checking the demo against the installed package\n");
	const demo = resolve(lib, "../demo-app");
	const { dependencies, devDependencies } = JSON.parse(
		readFileSync(join(demo, "package.json"), "utf8"),
	);
	install(cwd, tarball, { ...dependencies, "@openui5/types": devDependencies["@openui5/types"] });
	cpSync(join(demo, "webapp"), join(cwd, "webapp"), {
		recursive: true,
		filter: (path) => !["mockdata", "test-resources"].includes(basename(path)),
	});
	writeFileSync(
		join(cwd, "tsconfig.json"),
		JSON.stringify({
			compilerOptions: {
				...config.compilerOptions,
				types: [...config.compilerOptions.types, manifest.name],
				paths: { "demo/util/app/*": ["./webapp/*"] },
			},
			include: ["webapp/**/*.ts"],
		}),
	);
	execFileSync(process.execPath, [tsc, "-p", "tsconfig.json"], { cwd, stdio: "inherit" });
}

// Each install has its own node_modules outside the monorepo. Only the compiler and UI5 CLI are shared.
const temp = mkdtempSync(join(tmpdir(), "ui5-packed-consumer-"));
try {
	const stage = join(lib, "dist");
	assert.ok(existsSync(join(stage, "package.json")), "Run npm run build before packing.");
	const packs = JSON.parse(npm(stage, "pack", "--json", "--pack-destination", temp));
	assert.deepEqual(
		packs.map((pkg) => pkg.name),
		[manifest.name],
	);
	const [pack] = packs;
	for (const entry of [
		"resources/ui5/misc/util/library.js",
		"index.d.ts",
		".ui5/build-manifest.json",
	]) {
		assert.ok(
			pack.files.some((file) => file.path === entry),
			"Missing " + entry + ". Run npm run build first.",
		);
	}
	for (const [index, [framework, version]] of matrix.entries()) {
		assert.match(version, /^\d+\.\d+\.\d+$/, "Pin each tested UI5 version exactly.");
		const spec = framework + "@" + version;
		process.stdout.write("Checking " + pack.filename + " with " + spec + "\n");
		const cwd = join(temp, "project-" + index);
		install(cwd, pack.filename, { [framework]: version });
		copyFileSync(join(fixture, "consumer.ts"), join(cwd, "consumer.ts"));
		// Resolve the ambient modules through the installed package's types entry.
		const types = config.compilerOptions.types.map((name) =>
			name === "@openui5/types" ? framework : name,
		);
		// SAPUI5's sap.ui.vk declarations reference the global THREE namespace.
		if (framework === "@sapui5/types") types.push("three");
		writeFileSync(
			join(cwd, "consumer.json"),
			JSON.stringify({
				compilerOptions: { ...config.compilerOptions, types: [...types, manifest.name] },
				files: ["consumer.ts"],
			}),
		);
		execFileSync(process.execPath, [tsc, "-p", "consumer.json"], { cwd, stdio: "inherit" });
		if (index === 0) checkAppBuild(cwd);
	}
	checkDemo(join(temp, "demo"), pack.filename);
} finally {
	rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
