import { cpSync, readFileSync, writeFileSync } from "node:fs";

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
writeFileSync("dist/package.json", JSON.stringify(pkg, null, 2) + "\n");
