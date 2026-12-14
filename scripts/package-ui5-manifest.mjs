import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";

// UI5 CLI looks for the build manifest at the npm package root. Keep it there
// only while packing, since it takes precedence over the workspace ui5.yaml.
const path = ".ui5/build-manifest.json";
if (process.env.npm_lifecycle_event === "prepack") {
	const manifest = JSON.parse(readFileSync("dist/" + path, "utf8"));
	manifest.project.resources.configuration.paths = {
		src: "dist/resources",
		test: "dist/test-resources",
	};
	mkdirSync(".ui5", { recursive: true });
	writeFileSync(path, JSON.stringify(manifest), { flag: "wx" });
} else if (process.env.npm_lifecycle_event === "postpack") {
	unlinkSync(path);
}
