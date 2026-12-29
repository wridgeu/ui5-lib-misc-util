import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { buildLlmsFiles, resolveLlmsUrlBase } from "./build-llms-txt.mjs";
import { checkSiteBuild } from "./check-site-build.mjs";
import { extractApi } from "./extract-api.mjs";
import { updatePagesTree } from "./publish-pages.mjs";

const ROOT = resolve(import.meta.dirname, "../..");

describe("resolveLlmsUrlBase", () => {
	it("defaults to /ui5-lib-misc-util/latest/ when DOCS_BASE is unset or root", () => {
		assert.equal(
			resolveLlmsUrlBase(undefined),
			"https://wridgeu.github.io/ui5-lib-misc-util/latest/",
		);
		assert.equal(
			resolveLlmsUrlBase("/"),
			"https://wridgeu.github.io/ui5-lib-misc-util/latest/",
		);
	});

	it("normalizes versioned and next DOCS_BASE paths", () => {
		assert.equal(
			resolveLlmsUrlBase("/ui5-lib-misc-util/v0.1.2/"),
			"https://wridgeu.github.io/ui5-lib-misc-util/v0.1.2/",
		);
		assert.equal(
			resolveLlmsUrlBase("ui5-lib-misc-util/next"),
			"https://wridgeu.github.io/ui5-lib-misc-util/next/",
		);
	});
});

describe("build-llms-txt", () => {
	it("generates llmstxt.org-compliant llms.txt and llms-full.txt from api-model.json and docs/", () => {
		const tmp = mkdtempSync(join(tmpdir(), "llms-txt-test-"));
		try {
			const model = extractApi();
			const modelPath = join(tmp, "api-model.json");
			writeFileSync(modelPath, JSON.stringify(model), "utf8");

			const distDir = join(tmp, "dist");
			const res = buildLlmsFiles({
				rootDir: ROOT,
				apiModelPath: modelPath,
				distDir,
				base: "/ui5-lib-misc-util/v0.1.2/",
			});

			assert.ok(existsSync(join(distDir, "llms.txt")));
			assert.ok(existsSync(join(distDir, "llms-full.txt")));
			assert.equal(res.moduleCount, model.modules.length);
			assert.ok(res.llmsTxt.startsWith("# ui5-lib-misc-util\n\n> "));
			assert.ok(res.llmsTxt.includes("## Getting Started"));
			assert.ok(res.llmsTxt.includes("## Utility Modules"));
			assert.ok(res.llmsTxt.includes("## Spatial Controls"));
			assert.ok(res.llmsTxt.includes("## API Reference"));
			assert.ok(res.llmsTxt.includes("## Optional"));
			assert.ok(
				res.llmsTxt.includes(
					"https://wridgeu.github.io/ui5-lib-misc-util/v0.1.2/llms-full.txt",
				),
			);
			assert.ok(res.llmsTxt.includes("skills/ui5-lib-misc-util/SKILL.md"));

			// Every public module from api-model.json must be indexed.
			for (const mod of model.modules) {
				assert.ok(res.llmsTxt.includes(mod.id), `llms.txt is missing API module ${mod.id}`);
				assert.ok(
					res.llmsFullTxt.includes(`### \`${mod.id}\``),
					`llms-full.txt is missing API module ${mod.id}`,
				);
			}

			// Snippet includes should be expanded in llms-full.txt.
			assert.ok(
				!/^<<<\s+/m.test(res.llmsFullTxt),
				"llms-full.txt has unexpanded <<< include",
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("flags missing or broken llms.txt links in checkSiteBuild", () => {
		const tmp = mkdtempSync(join(tmpdir(), "llms-check-test-"));
		try {
			mkdirSync(join(tmp, "api/odata"), { recursive: true });
			mkdirSync(join(tmp, "guides"), { recursive: true });
			mkdirSync(join(tmp, "demo/resources/ui5/misc/util"), { recursive: true });
			writeFileSync(
				join(tmp, "guides/ok.html"),
				'<div class="sdk-mermaid pele"><svg viewBox="0 0 10 10"></svg></div>',
			);
			writeFileSync(
				join(tmp, "api/odata/Foo.html"),
				'<div class="sdk-code-block"><button class="copy"></button></div>',
			);
			writeFileSync(
				join(tmp, "demo/index.html"),
				'<script id="sap-ui-bootstrap" src="https://sdk.openui5.org/resources/sap-ui-core.js"></script>',
			);
			writeFileSync(join(tmp, "demo/resources/ui5/misc/util/library.js"), "// stub");

			const missingRes = checkSiteBuild(tmp, "/ui5-lib-misc-util/next/");
			assert.ok(missingRes.errors.some((e) => e.includes("Missing generated llms.txt")));

			writeFileSync(
				join(tmp, "llms.txt"),
				[
					"# ui5-lib-misc-util",
					"",
					"> Summary.",
					"",
					"- [Valid](https://wridgeu.github.io/ui5-lib-misc-util/next/guides/ok)",
					"- [Broken](https://wridgeu.github.io/ui5-lib-misc-util/next/guides/nope)",
				].join("\n"),
			);
			writeFileSync(join(tmp, "llms-full.txt"), "# full\n");

			const brokenRes = checkSiteBuild(tmp, "/ui5-lib-misc-util/next/");
			assert.ok(
				brokenRes.errors.some(
					(e) => e.includes("broken site link") && e.includes("guides/nope"),
				),
			);
			assert.ok(!brokenRes.errors.some((e) => e.includes("guides/ok")));
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("mirrors default version llms.txt and llms-full.txt to the gh-pages root", () => {
		const tmp = mkdtempSync(join(tmpdir(), "pages-llms-test-"));
		try {
			const pagesDir = join(tmp, "pages");
			const nextDist = join(tmp, "next-dist");
			const relDist = join(tmp, "rel-dist");
			mkdirSync(nextDist, { recursive: true });
			mkdirSync(relDist, { recursive: true });
			writeFileSync(join(nextDist, "index.html"), "next", "utf8");
			writeFileSync(join(nextDist, "llms.txt"), "next-llms", "utf8");
			writeFileSync(join(nextDist, "llms-full.txt"), "next-full", "utf8");
			writeFileSync(join(relDist, "index.html"), "v0.1.2", "utf8");
			writeFileSync(join(relDist, "llms.txt"), "v0.1.2-llms", "utf8");
			writeFileSync(join(relDist, "llms-full.txt"), "v0.1.2-full", "utf8");

			updatePagesTree({ pagesDir, distDir: nextDist, version: "next" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "next-llms");
			assert.equal(readFileSync(join(pagesDir, "llms-full.txt"), "utf8"), "next-full");

			updatePagesTree({ pagesDir, distDir: relDist, version: "v0.1.2" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "v0.1.2-llms");
			assert.equal(readFileSync(join(pagesDir, "llms-full.txt"), "utf8"), "v0.1.2-full");

			// Updating next later must keep root llms.txt pinned to latest stable v0.1.2.
			writeFileSync(join(nextDist, "llms.txt"), "next-llms-2", "utf8");
			updatePagesTree({ pagesDir, distDir: nextDist, version: "next" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "v0.1.2-llms");
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});
