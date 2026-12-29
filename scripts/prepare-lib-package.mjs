import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, globSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { resolvePackageBin } from "./npm-workspace-env.mjs";
import { discoverDefaultExports, INTERNAL_SRC_PATHS } from "./internal-modules.mjs";

const resources = "resources/ui5/misc/util";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
delete pkg.private;
// Node loads the workspace TypeScript as ESM. Published JavaScript uses sap.ui.define.
delete pkg.type;
delete pkg.scripts;
delete pkg.devDependencies;
pkg.main = resources + "/library.js";
pkg.types = "index.d.ts";
pkg.imports = { "#types/*": { types: "./" + resources + "/*.d.ts" } };
pkg.files = ["resources", "index.d.ts", ".ui5/build-manifest.json", "src", "README.md", "LICENSE"];

for (const path of ["README.md", "LICENSE", "src"]) {
	cpSync(path, "dist/" + path, { recursive: true });
}

// Compile the shipped sources so declaration maps point to the installed files.
const tsc = resolvePackageBin("typescript", "tsc");
execFileSync(process.execPath, [tsc, "-p", "tsconfig.declarations.json"], { stdio: "inherit" });

const dir = "dist/" + resources;
for (const source of INTERNAL_SRC_PATHS) {
	const declaration = dir + "/" + source.replace(/\.ts$/, ".d.ts");
	unlinkSync(declaration);
	unlinkSync(declaration + ".map");
}

// TypeScript doesn't emit input declarations. Include UI5's control augmentations
// before the ambient modules so generated getters, settings and events are visible.
const index = [];
for (const file of globSync("**/*.gen.d.ts", { cwd: "dist/src" }).toSorted()) {
	copyFileSync("dist/src/" + file, dir + "/" + file);
	index.push(`/// <reference path="./${resources}/${file.replaceAll("\\", "/")}"/>`);
}

// Ambient modules require non-relative specifiers. #types is private to this package.
const declarations = globSync("**/*.d.ts", { cwd: dir })
	.map((file) => file.replaceAll("\\", "/"))
	.filter((file) => !file.endsWith(".gen.d.ts"))
	.toSorted();
const defaults = discoverDefaultExports(declarations.map((file) => dir + "/" + file));
for (const file of declarations) {
	const id = file.slice(0, -".d.ts".length);
	index.push(`declare module "ui5/misc/util/${id}" {`, `  export * from "#types/${id}";`);
	if (defaults.has(dir + "/" + file)) {
		index.push(`  export { default } from "#types/${id}";`);
	}
	index.push("}");
}
writeFileSync("dist/index.d.ts", index.join("\n") + "\n");
writeFileSync("dist/package.json", JSON.stringify(pkg, null, 2) + "\n");
