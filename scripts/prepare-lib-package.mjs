import { cpSync, globSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import ts from "typescript";

// Publish the UI5 build directory so its native manifest stays at the package root.
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
delete pkg.private;
delete pkg.scripts;
delete pkg.devDependencies;
pkg.main = "resources/ui5/misc/util/library.js";
pkg.types = "index.d.ts";
pkg.files = ["resources", "index.d.ts", ".ui5/build-manifest.json", "src", "README.md", "LICENSE"];

for (const path of ["README.md", "LICENSE", "src"]) {
	cpSync(path, "dist/" + path, { recursive: true });
}

// ui5-tooling-transpile maps against the workspace and prepends a synthetic
// "declare module" line. Editors need positions in the unwrapped, shipped source.
const host = ts.createCompilerHost({});
for (const path of globSync("dist/resources/**/*.d.ts.map")) {
	const map = JSON.parse(readFileSync(path, "utf8"));
	if (!map.sourceRoot) continue;
	const output = ts.createSourceMapGenerator(host, map.file, "", resolve(dirname(path)), {});
	const source = output.addSource(resolve("dist", map.sources[0]));
	for (const point of ts.decodeMappings(map.mappings)) {
		if (point.sourceLine > 0) {
			output.addMapping(
				point.generatedLine,
				point.generatedCharacter,
				source,
				point.sourceLine - 1,
				point.sourceCharacter,
			);
		}
	}
	writeFileSync(path, output.toString());
}
writeFileSync("dist/package.json", JSON.stringify(pkg, null, 2) + "\n");
