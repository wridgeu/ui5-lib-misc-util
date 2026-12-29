import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import {
	buildLlmsFiles,
	formatSymbolCompact,
	resolveLlmsUrlBase,
	stripInlineMarkdown,
} from "./build-llms-txt.mjs";
import { checkSiteBuild } from "./check-site-build.mjs";
import { extractApi } from "./extract-api.mjs";
import { expandSnippetInclude, resolveRepoRefFromBase } from "./guide-markdown.mjs";
import { updatePagesTree } from "./publish-pages.mjs";

const ROOT = resolve(import.meta.dirname, "../..");

describe("resolveLlmsUrlBase and resolveRepoRefFromBase", () => {
	it("defaults to /ui5-lib-misc-util/next/ when DOCS_BASE is unset or root", () => {
		assert.equal(
			resolveLlmsUrlBase(undefined),
			"https://wridgeu.github.io/ui5-lib-misc-util/next/",
		);
		assert.equal(resolveLlmsUrlBase("/"), "https://wridgeu.github.io/ui5-lib-misc-util/next/");
		assert.equal(resolveRepoRefFromBase(undefined), "main");
		assert.equal(resolveRepoRefFromBase("/ui5-lib-misc-util/next/"), "main");
	});

	it("normalizes versioned DOCS_BASE paths and extracts release tag refs", () => {
		assert.equal(
			resolveLlmsUrlBase("/ui5-lib-misc-util/v0.1.2/"),
			"https://wridgeu.github.io/ui5-lib-misc-util/v0.1.2/",
		);
		assert.equal(
			resolveLlmsUrlBase("ui5-lib-misc-util/next"),
			"https://wridgeu.github.io/ui5-lib-misc-util/next/",
		);
		assert.equal(resolveRepoRefFromBase("/ui5-lib-misc-util/v0.1.2/"), "v0.1.2");
	});
});

describe("summary and snippet helpers", () => {
	it("unwraps JSDoc {@link} tags and strips inline HTML like <kbd>", () => {
		assert.equal(
			stripInlineMarkdown(
				"Press <kbd>Enter</kbd> to trigger {@link ScannerInput#submit submit} via {@link module:ui5/misc/util/scanner/ScannerInput}.",
			),
			"Press Enter to trigger `submit` via `ui5/misc/util/scanner/ScannerInput`.",
		);
	});

	it("throws loudly on missing, unclosed, or escaping <<< snippet includes", () => {
		const tmp = mkdtempSync(join(tmpdir(), "snippet-err-test-"));
		try {
			writeFileSync(join(tmp, "sample.ts"), "// #region open\nconst x = 1;\n", "utf8");
			assert.throws(
				() => expandSnippetInclude("<<< ../outside.ts#foo", tmp, tmp),
				/escapes repository root/,
			);
			assert.throws(
				() => expandSnippetInclude("<<< ./missing.ts#foo", tmp, tmp),
				/target not found/,
			);
			assert.throws(
				() => expandSnippetInclude("<<< ./sample.ts#open", tmp, tmp),
				/not found or unclosed/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("formats named methods, all overloads, standalone functions, members, types, and UI5 metadata", () => {
		const fnText = formatSymbolCompact({
			name: "addEventDelegateOnce",
			fqn: "ui5.misc.util.event.addEventDelegateOnce",
			kind: "function",
			isDefault: true,
			since: "0.1.0",
			summary: "Attach once.",
			overloads: [
				{ signature: "(el: Element, ev: string): void", params: [], returnType: "void" },
			],
		});
		assert.ok(fnText.includes("`addEventDelegateOnce(el: Element, ev: string): void`"));

		const clsText = formatSymbolCompact({
			name: "DemoHelper",
			fqn: "ui5.misc.util.demo.DemoHelper",
			kind: "class",
			isDefault: true,
			deprecated: "Use NewHelper instead.",
			members: {
				constructors: [{ signature: "(id: string)", params: [], returnType: "DemoHelper" }],
				properties: [{ name: "ready", type: "boolean", optional: true }],
				methods: [
					{
						name: "getModel",
						overloads: [
							{ signature: "(): JSONModel", params: [], returnType: "JSONModel" },
							{
								signature: "(name: string): Model",
								params: [],
								returnType: "Model",
							},
						],
					},
				],
			},
		});
		assert.ok(clsText.includes("Deprecated: Use NewHelper instead."));
		assert.ok(clsText.includes("`new DemoHelper(id: string)`"));
		assert.ok(clsText.includes("`ready?: boolean`"));
		assert.ok(clsText.includes("`getModel(): JSONModel`"));
		assert.ok(clsText.includes("`getModel(name: string): Model`"));
	});
});

describe("build-llms-txt", () => {
	it("generates clean llms.txt, llms-full.txt, and standalone .md files from api-model.json and docs/", () => {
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
			assert.ok(existsSync(join(distDir, "guides/getting-started/installation.md")));
			assert.ok(existsSync(join(distDir, "api/actions/ActionState.md")));
			assert.equal(res.moduleCount, model.modules.length);
			assert.ok(res.llmsTxt.startsWith("# ui5-lib-misc-util\n\n> "));
			assert.ok(res.llmsTxt.includes("## Getting Started"));
			assert.ok(res.llmsTxt.includes("## Utility Modules"));
			assert.ok(res.llmsTxt.includes("## Spatial Controls"));
			assert.ok(res.llmsTxt.includes("## API Reference"));
			assert.ok(res.llmsTxt.includes("## Recipes"));
			assert.ok(
				res.llmsTxt.includes(
					"https://wridgeu.github.io/ui5-lib-misc-util/v0.1.2/llms-full.txt",
				),
			);
			assert.ok(
				res.llmsTxt.includes(
					"https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.2/skills/ui5-lib-misc-util/SKILL.md",
				),
			);

			// Hygiene: no raw JSDoc tags, no <kbd>, no dangling colons, no /next/ leaks in v0.1.2 build.
			assert.ok(!/\{@link\b/.test(res.llmsTxt), "llms.txt leaked {@link}");
			assert.ok(!/<kbd\b/i.test(res.llmsTxt), "llms.txt leaked <kbd>");
			assert.ok(
				!res.llmsTxt.includes("/ui5-lib-misc-util/next/"),
				"v0.1.2 llms.txt leaked /next/ URL",
			);
			for (const line of res.llmsTxt.split(/\r?\n/)) {
				assert.ok(
					!/^-\s+\[[^\]]+\]\([^)]+\):.*:\s*$/.test(line),
					`llms.txt line ends with dangling colon: ${line}`,
				);
			}

			// Every public module is indexed as a standalone .md file and included in llms-full.txt.
			for (const mod of model.modules) {
				const slug = mod.id.replace(/^ui5\/misc\/util\//, "");
				assert.ok(
					res.llmsTxt.includes(`/api/${slug}.md`),
					`llms.txt is missing API module ${mod.id}`,
				);
				assert.ok(
					existsSync(join(distDir, `api/${slug}.md`)),
					`Missing standalone api/${slug}.md`,
				);
				assert.ok(
					res.llmsFullTxt.includes(`### \`${mod.id}\``),
					`llms-full.txt is missing API module ${mod.id}`,
				);
			}

			// Regression assertions for complete named API signatures in llms-full.txt.
			assert.ok(res.llmsFullTxt.includes("`getModel(): JSONModel`"));
			assert.ok(res.llmsFullTxt.includes("`addEventDelegateOnce("));
			assert.ok(res.llmsFullTxt.includes("`requestList("));

			// No unexpanded snippets, no unresolved relative links, no hardcoded /next/api/ links.
			assert.ok(
				!/^<<<\s+/m.test(res.llmsFullTxt),
				"llms-full.txt has unexpanded <<< include",
			);
			assert.ok(
				!res.llmsFullTxt.includes("/ui5-lib-misc-util/next/api/"),
				"v0.1.2 llms-full.txt leaked /next/api/ link",
			);
			let inFence = false;
			for (const line of res.llmsFullTxt.split(/\r?\n/)) {
				if (line.trimStart().startsWith("```")) {
					inFence = !inFence;
					continue;
				}
				if (inFence) continue;
				assert.ok(
					!/\[[^\]]*\]\(\.\.?\/[^)\s]+\)/.test(line),
					`llms-full.txt kept relative link: ${line}`,
				);
			}
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("flags missing files, bad site bases, hygiene defects, and broken links in checkSiteBuild", () => {
		const tmp = mkdtempSync(join(tmpdir(), "llms-check-test-"));
		try {
			mkdirSync(join(tmp, "api/odata"), { recursive: true });
			mkdirSync(join(tmp, "guides"), { recursive: true });
			mkdirSync(join(tmp, "demo/resources/ui5/misc/util"), { recursive: true });
			writeFileSync(
				join(tmp, "guides/ok.html"),
				'<div class="sdk-mermaid pele"><svg viewBox="0 0 10 10"></svg></div>',
			);
			writeFileSync(join(tmp, "guides/ok.md"), "# ok\n");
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
			assert.ok(missingRes.errors.some((e) => e.includes("Missing generated llms-full.txt")));

			writeFileSync(
				join(tmp, "llms.txt"),
				[
					"# ui5-lib-misc-util",
					"",
					"> Summary.",
					"",
					"- [Valid](https://wridgeu.github.io/ui5-lib-misc-util/next/guides/ok.md): Clean summary.",
					"- [Broken](https://wridgeu.github.io/ui5-lib-misc-util/next/guides/nope.md): Dangling:",
					"- [WrongBase](https://wridgeu.github.io/ui5-lib-misc-util/latest/guides/ok.md): Press <kbd>Enter</kbd> {@link Foo}.",
				].join("\n"),
			);
			writeFileSync(join(tmp, "llms-full.txt"), "See [OData](../modules/odata.md).\n");

			const brokenRes = checkSiteBuild(tmp, "/ui5-lib-misc-util/next/");
			assert.ok(
				brokenRes.errors.some(
					(e) => e.includes("broken site link") && e.includes("guides/nope.md"),
				),
			);
			assert.ok(brokenRes.errors.some((e) => e.includes("unexpected site base")));
			assert.ok(brokenRes.errors.some((e) => e.includes("raw JSDoc `{@link`")));
			assert.ok(brokenRes.errors.some((e) => e.includes("raw `<kbd>`")));
			assert.ok(brokenRes.errors.some((e) => e.includes("dangling colon")));
			assert.ok(
				brokenRes.errors.some(
					(e) =>
						e.includes("unresolved relative link") && e.includes("../modules/odata.md"),
				),
			);
			assert.ok(
				!brokenRes.errors.some((e) => e.includes("guides/ok.md") && e.includes("broken")),
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("mirrors root llms.txt/llms-full.txt with legacy release fallback, pair check, and stable promotion", () => {
		const tmp = mkdtempSync(join(tmpdir(), "pages-llms-test-"));
		try {
			const pagesDir = join(tmp, "pages");
			const legacyRel = join(tmp, "v0.1.2-dist");
			const partialRel = join(tmp, "v0.1.3-dist");
			const nextDist = join(tmp, "next-dist");
			const fullRel = join(tmp, "v0.2.0-dist");
			for (const dir of [legacyRel, partialRel, nextDist, fullRel]) {
				mkdirSync(dir, { recursive: true });
				writeFileSync(join(dir, "index.html"), "html", "utf8");
			}
			// v0.1.2 predates llms.txt; v0.1.3 has only a partial pair; next and v0.2.0 have both.
			writeFileSync(join(partialRel, "llms.txt"), "partial-llms", "utf8");
			writeFileSync(join(nextDist, "llms.txt"), "next-llms", "utf8");
			writeFileSync(join(nextDist, "llms-full.txt"), "next-full", "utf8");
			writeFileSync(join(fullRel, "llms.txt"), "v0.2.0-llms", "utf8");
			writeFileSync(join(fullRel, "llms-full.txt"), "v0.2.0-full", "utf8");

			updatePagesTree({ pagesDir, distDir: legacyRel, version: "v0.1.2" });
			assert.equal(existsSync(join(pagesDir, "llms.txt")), false);

			// Publishing next while v0.1.2 lacks llms.txt falls back to next/ as a pair.
			updatePagesTree({ pagesDir, distDir: nextDist, version: "next" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "next-llms");
			assert.equal(readFileSync(join(pagesDir, "llms-full.txt"), "utf8"), "next-full");

			// A partial stable pair (llms.txt without llms-full.txt) does not overwrite the complete pair.
			updatePagesTree({ pagesDir, distDir: partialRel, version: "v0.1.3" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "next-llms");
			assert.equal(readFileSync(join(pagesDir, "llms-full.txt"), "utf8"), "next-full");

			// Promoting a stable release with both artifacts pins root to v0.2.0.
			updatePagesTree({ pagesDir, distDir: fullRel, version: "v0.2.0" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "v0.2.0-llms");
			assert.equal(readFileSync(join(pagesDir, "llms-full.txt"), "utf8"), "v0.2.0-full");

			// Subsequent next deploys keep root pinned to v0.2.0.
			writeFileSync(join(nextDist, "llms.txt"), "next-llms-2", "utf8");
			updatePagesTree({ pagesDir, distDir: nextDist, version: "next" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "v0.2.0-llms");
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});
