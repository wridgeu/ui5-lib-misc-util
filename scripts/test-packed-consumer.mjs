import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const lib = resolve(import.meta.dirname, "../packages/lib");
const fixture = join(lib, "consumer");
const manifest = JSON.parse(readFileSync(join(lib, "package.json"), "utf8"));
const config = JSON.parse(readFileSync(join(fixture, "consumer.json"), "utf8"));
const cli = process.env.npm_execpath;
assert.ok(cli, "Run npm run test:consumer from the repository root.");
const env = { ...process.env };
for (const key of Object.keys(env)) {
	if (/^npm_config_workspaces?$/i.test(key)) delete env[key];
}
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

// Each install has its own node_modules outside the monorepo. Only the compiler is shared.
const temp = mkdtempSync(join(tmpdir(), "ui5-packed-consumer-"));
try {
	const packs = JSON.parse(
		npm(lib, "pack", "--json", "--ignore-scripts", "--pack-destination", temp),
	);
	assert.deepEqual(
		packs.map((pkg) => pkg.name),
		[manifest.name],
	);
	const [pack] = packs;
	for (const entry of [manifest.main, manifest.types]) {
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
		mkdirSync(cwd);
		writeFileSync(join(cwd, "package.json"), JSON.stringify({ private: true }));
		npm(
			cwd,
			"install",
			"--ignore-scripts",
			"--no-audit",
			"--no-fund",
			"--prefer-offline",
			"--no-save",
			"--workspaces=false",
			join(temp, pack.filename),
			spec,
		);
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
	}
} finally {
	rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
