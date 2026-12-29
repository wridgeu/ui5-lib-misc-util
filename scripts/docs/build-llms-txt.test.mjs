import assert from "node:assert/strict";
import {
	existsSync,
	globSync,
	mkdtempSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, describe, it } from "node:test";
import { buildLlmsFiles, generateLlmsTexts, summarizeGuide } from "./build-llms-txt.mjs";
import { formatSymbolCompact } from "./api-markdown.mjs";
import { formatImportSnippet, getApiSlug } from "./api-snippets.mjs";
import {
	codeSpan,
	markdown,
	markdownTargets,
	rewriteMarkdown,
	stripInlineMarkdown,
} from "./markdown.mjs";
import { checkLlmsArtifacts } from "./check-llms.mjs";
import { checkSiteBuild } from "./check-site-build.mjs";
import { extractApi } from "./extract-api.mjs";
import {
	collectGuideSidebar,
	expandSnippetInclude,
	GUIDE_GROUPS,
	rewriteGuideMarkdown,
} from "./guide-markdown.mjs";
import {
	resolveLlmsUrlBase,
	resolveRepoRefFromBase,
	SKILL_PATH,
	versionsManifestPath,
} from "./versions.mjs";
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

	it("keeps the manifest at the project root for both development and tagged builds", () => {
		assert.equal(versionsManifestPath("/"), "/versions.json");
		for (const snapshot of ["next", "latest", "v0.1.2"]) {
			assert.equal(
				versionsManifestPath(`/ui5-lib-misc-util/${snapshot}/`),
				"/ui5-lib-misc-util/versions.json",
			);
		}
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
	it("keeps GUIDE_GROUPS curated labels in sync with the files under docs/", () => {
		const discovered = globSync("**/*.md", { cwd: join(ROOT, "docs") })
			.map((file) => file.replaceAll("\\", "/"))
			.filter((file) => file !== "README.md" && !file.startsWith("archive/"))
			.map((file) => file.replace(/\/README\.md$/, "/index.md").slice(0, -".md".length))
			.toSorted();
		const curated = GUIDE_GROUPS.flatMap((group) => Object.keys(group.items)).toSorted();
		assert.deepEqual(curated, discovered);
		const sidebar = collectGuideSidebar(ROOT);
		const sidebarSlugs = [
			...sidebar.guides.flatMap((group) =>
				group.items.map((item) =>
					item.link.replace(/^\/guides\//, "").replace(/\/$/, "/index"),
				),
			),
			...sidebar.recipes.flatMap((group) =>
				group.items.map((item) =>
					item.link.replace(/^\/guides\//, "").replace(/\/$/, "/index"),
				),
			),
		].toSorted();
		assert.deepEqual(sidebarSlugs, discovered);
	});

	it("keeps literal spaces and treats only live HTML attributes as links", () => {
		const tokens = markdown.parse(
			[
				"<!-- <a href='./broken.md'></a> -->",
				"",
				'<a id="dup"></a>',
				"",
				"# Dup",
				"# Dup",
				"",
				`<a href="https://example.com/a'b"><img alt=">" src='sample.svg'></a>`,
			].join("\n"),
			{},
		);
		const targets = markdownTargets(tokens);
		assert.deepEqual(targets.links, ["https://example.com/a'b", "sample.svg"]);
		assert.deepEqual([...targets.anchors], ["dup", "dup-1"]);
		assert.equal(markdown.parseInline(codeSpan(" foo "), {})[0].children?.[0].content, " foo ");
	});

	it("keeps an import sample representative when runtime exports follow six type exports", () => {
		const id = "ui5/misc/util/example";
		const symbols = Array.from({ length: 6 }, (_, index) => ({
			name: "Type" + index,
			kind: "type",
			fqn: "example.Type" + index,
			isDefault: false,
		}));
		const mod = {
			id,
			fqn: "example",
			sourceFile: "example.ts",
			moduleGroup: "example",
			symbols,
		};
		assert.match(formatImportSnippet(mod), /^import type \{/);
		symbols.push({ name: "value", kind: "const", fqn: "example.value", isDefault: false });
		const snippet = formatImportSnippet(mod);
		assert.match(snippet, /^import \{/);
		assert.ok(snippet.includes("type Type0"));
		assert.ok(snippet.includes("value"));
	});

	it("unwraps JSDoc {@link} tags and strips inline HTML like <kbd>", () => {
		assert.equal(stripInlineMarkdown("Line1<br/>Line2"), "Line1 Line2");
		assert.equal(
			stripInlineMarkdown(
				"Press <kbd>Enter</kbd> to trigger {@link ScannerInput#submit submit} via {@link module:ui5/misc/util/scanner/ScannerInput}.",
			),
			"Press Enter to trigger `submit` via `ui5/misc/util/scanner/ScannerInput`.",
		);
	});

	it("keeps literal TypeScript code and extracts task descriptions instead of metadata", () => {
		assert.equal(
			stripInlineMarkdown("`Awaited<O>` via {@link module:Parse|Parser}"),
			"`Awaited<O>` via `Parser`",
		);
		const guide = [
			"# Scanner",
			"",
			"**Demo view:** [Demo](demo.xml)",
			"",
			"**Lib references:** [Input](input.md)",
			"",
			"**Fragments:** dialog.xml",
			"",
			"~~~md",
			"Invisible.",
			"~~~",
			"",
			"Read a scan with `Enter`.",
		].join("\n");
		assert.deepEqual(summarizeGuide(guide, "fallback"), {
			title: "Scanner",
			summary: "Read a scan with `Enter`.",
		});
		assert.equal(
			summarizeGuide("# Recipe\n\n## Read a scan", "fallback").summary,
			"Read a scan",
		);
	});

	it("shares guide traversal without rewriting code, titles, or unrelated links", () => {
		const absFile = join(ROOT, "docs/modules/scanner.md");
		const examples = [
			"~~~md",
			"[tilde](missing.md)",
			"<<< missing.ts#ignored",
			"~~~",
			"",
			"````md",
			"```",
			"[long](missing.md)",
			"````",
			"",
			"    [indented](missing.md)",
			"",
			"``[code](missing.md) ? ``",
			"`[multiple](missing.md)",
			"<<< missing.ts#ignored",
			"[lines](missing.md)`",
		].join("\n");
		const source = [
			examples,
			"",
			'- [`Dialog`](dialog.md#example "title")',
			"    - [Controls](../controls/README.md)",
			"",
			"[external](https://example.com/a(b))",
			"",
			"![Audio](../../site/public/images/feedback/waveforms.svg)",
			"",
			"[![Wave](../../site/public/images/feedback/waveforms.svg)](dialog.md)",
			"",
			'[Example](<a b%23c%3Fd.md> "Title") and [Dialog][ref]',
			"",
			'[ref]: <./dialog.md> "Reference title"',
			"",
			"[Tree](https://github.com/wridgeu/ui5-lib-misc-util/tree/main/docs/)",
			"[Raw](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/main/README.md)",
			"[Index](https://wridgeu.github.io/ui5-lib-misc-util/llms.txt?view=1#api)",
			"",
			"[API](https://wridgeu.github.io/ui5-lib-misc-util/next/api/scanner/ScannerInput)",
		].join("\n");
		const base = resolveLlmsUrlBase("/ui5-lib-misc-util/v0.1.2/");
		const options = { rootDir: ROOT, repoRef: "v0.1.2" };
		const standalone = rewriteGuideMarkdown(source, absFile, {
			...options,
			output: { format: "markdown", base },
		});
		const site = rewriteGuideMarkdown(source, absFile, {
			...options,
			output: {
				format: "vitepress",
				base: "/site/",
				interactiveImages: { "images/feedback/waveforms.svg": "<AudioWaveforms />" },
			},
		});
		for (const text of [site, standalone]) {
			assert.ok(text.startsWith(examples));
			assert.ok(text.includes("[external](https://example.com/a(b))"));
			assert.ok(text.includes("/tree/v0.1.2/docs/"));
			assert.ok(text.includes("/ui5-lib-misc-util/v0.1.2/README.md"));
			assert.ok(text.includes("[![Wave]("));
		}
		assert.ok(standalone.includes(`[Index](${base}llms.txt?view=1#api)`));
		assert.ok(site.includes("[Index](https://wridgeu.github.io/site/llms.txt?view=1#api)"));
		assert.ok(
			standalone.includes(`[Example](<${base}guides/modules/a%20b%23c%3Fd.md> "Title")`),
		);
		assert.ok(
			standalone.includes(`[ref]: <${base}guides/modules/dialog.md> "Reference title"`),
		);
		assert.ok(site.includes('[ref]: </guides/modules/dialog> "Reference title"'));
		assert.ok(
			site.includes("[![Wave](/images/feedback/waveforms.svg)](/guides/modules/dialog)"),
		);
		assert.throws(
			() =>
				rewriteGuideMarkdown("[Bad](bad%ZZ.md)", absFile, {
					...options,
					output: { format: "markdown", base },
				}),
			/bad%ZZ\.md.*scanner\.md/,
		);
		assert.ok(
			standalone.includes(`[\`Dialog\`](${base}guides/modules/dialog.md#example "title")`),
		);
		assert.ok(standalone.includes(base + "guides/controls/index.md"));
		assert.ok(standalone.includes(base + "api/scanner/ScannerInput.md"));
		assert.ok(standalone.includes(base + "images/feedback/waveforms.svg"));
		assert.ok(site.includes('/guides/modules/dialog#example "title"'));
		assert.ok(site.includes("(/guides/controls/)"));
		assert.ok(site.includes("(/api/scanner/ScannerInput)"));
		assert.ok(site.includes("<AudioWaveforms />"));
	});

	it("resolves download links and images by label and preserves escaped filenames", () => {
		const file = join(ROOT, "docs/modules/scanner.md");
		const base = "/ui5-lib-misc-util/v0.1.2/";
		const source = [
			"![Illustration][pic]",
			"[Download][dl]",
			"![Preview][shared] and [Shared][] and [shared]",
			"[File](a\\)b.md)",
			"",
			"[pic]: ../../site/public/images/feedback/waveforms.svg",
			"[dl]: ../../site/public/images/feedback/waveforms.svg",
			'[SHARED]: ../../site/public/images/feedback/waveforms.svg "Wave"',
			"[shared]: ../../site/public/images/feedback/waveforms.svg",
			"[DL]: ../../site/public/images/feedback/waveforms.svg",
		].join("\n");
		const rewritten = rewriteGuideMarkdown(source, file, {
			rootDir: ROOT,
			repoRef: "v0.1.2",
			output: { format: "vitepress", base, interactiveImages: {} },
		});
		const { links } = markdownTargets(markdown.parse(rewritten, {}));
		const asset = "images/feedback/waveforms.svg";
		assert.deepEqual(links, [
			"/" + asset,
			base + asset,
			"/" + asset,
			base + asset,
			base + asset,
			"/guides/modules/a%29b",
		]);
		// Standalone reference-style images upgrade even when not shared with a link,
		// escaped `)` in fragments stay wrapped, and `<`/`>` in shared image destinations are escaped.
		const refStandalone = rewriteGuideMarkdown(
			[
				"![Wave][wave]",
				"",
				"[Fn](./dialog.md#a\\)b)",
				"",
				"![Angle][angle] and [Download][angle]",
				"",
				"[wave]: ../../site/public/images/feedback/waveforms.svg",
				'[angle]: ../../site/public/images/feedback/waveforms.svg#a>b "T"',
			].join("\n"),
			file,
			{
				rootDir: ROOT,
				repoRef: "v0.1.2",
				output: {
					format: "vitepress",
					base,
					interactiveImages: { "images/feedback/waveforms.svg": "<AudioWaveforms />" },
				},
			},
		);
		assert.ok(refStandalone.includes("<AudioWaveforms />"));
		assert.deepEqual(markdownTargets(markdown.parse(refStandalone, {})).links, [
			"/guides/modules/dialog#a)b",
			"/" + asset + "#a%3Eb",
			base + asset + "#a%3Eb",
		]);
		assert.equal(rewritten.match(/\{target="_blank"\}/g)?.length, 3);
		assert.match(markdown.render(rewritten), /<img\b[^>]*title="Wave"/);
		assert.match(markdown.render(refStandalone), /<img\b[^>]*title="T"/);
		const emptyFirst = "[download][ref]\n\n[ref]: <>\n[REF]: ignored.md";
		assert.equal(
			rewriteMarkdown(emptyFirst, () => ({ url: "/wrong" })),
			emptyFirst,
		);
	});

	it("consumes the entire directive before resolving links in the remaining Markdown", () => {
		const code = "```ts\nconst x = 1;\n```";
		const rewritten = rewriteMarkdown(
			"<<< ./a.ts#r [ignored](a.md)\n\n[kept](b.md)",
			(target) => ({ url: "/" + target }),
			() => code,
		);
		assert.equal(rewritten, code + "\n\n[kept](/b.md)");
	});

	it("rejects empty, missing, unclosed or escaping snippet includes", () => {
		const tmp = mkdtempSync(join(tmpdir(), "snippet-err-test-"));
		try {
			writeFileSync(join(tmp, "empty.ts"), "// #region empty\n   \n// #endregion empty\n");
			assert.throws(() => expandSnippetInclude("<<< ./empty.ts#empty", tmp, tmp), /is empty/);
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

	it("formats named methods, all overloads, standalone functions, members, and deprecations", () => {
		const fnText = formatSymbolCompact(
			{
				name: "addEventDelegateOnce",
				fqn: "ui5.misc.util.event.addEventDelegateOnce",
				kind: "function",
				isDefault: true,
				since: "0.1.0",
				summary: "Attach once.",
				overloads: [
					{
						signature: "(el: Element, ev: string): void",
						params: [],
						returnType: "void",
					},
				],
			},
			resolveLlmsUrlBase("/"),
		);
		assert.ok(fnText.includes("`addEventDelegateOnce(el: Element, ev: string): void`"));

		const clsText = formatSymbolCompact(
			{
				name: "DemoHelper",
				fqn: "ui5.misc.util.demo.DemoHelper",
				kind: "class",
				isDefault: true,
				deprecated: "Use NewHelper instead.",
				members: {
					constructors: [
						{ signature: "(id: string)", params: [], returnType: "DemoHelper" },
					],
					properties: [{ name: "ready", type: "boolean", optional: true }],
					methods: [
						{
							name: "getModel",
							since: "0.2.0",
							deprecated: "Use `model`.",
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
			},
			resolveLlmsUrlBase("/"),
		);
		assert.ok(clsText.includes("Deprecated: Use NewHelper instead."));
		assert.ok(clsText.includes("`new DemoHelper(id: string)`"));
		assert.ok(clsText.includes("`ready?: boolean`"));
		assert.ok(clsText.includes("`getModel(): JSONModel`"));
		assert.ok(
			clsText.includes(
				"`getModel(name: string): Model` (@since 0.2.0, Deprecated: Use `model`.)",
			),
		);
	});
});

describe("build-llms-txt", () => {
	describe("generated documentation", () => {
		/** @type {string} */
		let tmp;
		/** @type {ReturnType<typeof extractApi>} */
		let model;
		/** @type {string} */
		let distDir;
		/** @type {ReturnType<typeof buildLlmsFiles>} */
		let res;
		const base = resolveLlmsUrlBase("/");
		/** @param {string} slug */
		const page = (slug) => readFileSync(join(distDir, `api/${slug}.md`), "utf8");

		before(() => {
			tmp = mkdtempSync(join(tmpdir(), "llms-txt-test-"));
			model = extractApi();
			const apiModelPath = join(tmp, "api-model.json");
			writeFileSync(apiModelPath, JSON.stringify(model));
			distDir = join(tmp, "dist");
			res = buildLlmsFiles({ rootDir: ROOT, apiModelPath, distDir, base: "/" });
		});
		after(() => {
			if (tmp) rmSync(tmp, { recursive: true, force: true });
		});

		it("indexes every guide and module and bundles every public API contract", () => {
			assert.ok(res.llmsTxt.startsWith("# ui5-lib-misc-util\n\n> "));
			assert.equal(res.moduleCount, model.modules.length);
			for (const heading of [
				"Getting Started",
				"Utility Modules",
				"Spatial Controls",
				"API Reference",
				"Recipes",
			]) {
				assert.ok(res.llmsTxt.includes("## " + heading));
			}
			assert.ok(existsSync(join(distDir, "guides/getting-started/installation.md")));
			assert.equal(res.markdownFiles.size, res.indexedGuideCount + res.moduleCount + 1);
			for (const name of res.markdownFiles.keys()) {
				assert.ok(existsSync(join(distDir, name)));
				assert.ok(res.llmsTxt.includes(`](${base}${name})`), name);
			}
			for (const mod of model.modules) {
				const slug = getApiSlug(mod.id);
				const file = page(slug);
				assert.ok(res.llmsFullTxt.includes("### `" + mod.id + "`"));
				const start = file.indexOf("```ts");
				assert.ok(start >= 0, mod.id);
				assert.ok(res.llmsFullTxt.includes(file.slice(start)), mod.id);
			}
			assert.doesNotMatch(
				res.llmsTxt,
				/\{@link\b|<kbd\b|: (?:Fragments|Lib references?):|:\s*$/im,
			);
			assert.doesNotMatch(res.llmsFullTxt, /^<<<\s+/m);
			const { links } = markdownTargets(markdown.parse(res.llmsFullTxt, {}));
			assert.ok(links.length > 0, "expected links in llms-full.txt");
			for (const href of links) {
				assert.ok(URL.canParse(href), `expected absolute URL in llms-full.txt: ${href}`);
			}
		});

		it("preserves protected hooks, inheritance, re-exports, and concrete constructors", () => {
			assert.ok(page("dialog/AbstractDialogController").includes("`abstract onData("));
			assert.match(page("scanner/ScannerInput"), /`protected parse\(/);
			assert.match(page("websocket/WebSocketService"), /`protected fireOpen\(/);
			assert.match(page("dialog/AbstractDialogController"), /`protected ownerComponent:/);
			const stack = page("spatial/stack/StackViewBase");
			assert.match(stack, /abstract control/);
			assert.match(stack, /Base constructor \(subclasses only\)/);
			assert.doesNotMatch(res.llmsFullTxt, /`new StackViewBase\(/);
			const iso = page("spatial/stack/StackIsoView");
			assert.match(iso, /`new StackIsoView\(/);
			assert.ok(iso.includes(base + "api/spatial/stack/StackViewBase.md"));
			const dialog = page("dialog/DialogManager");
			assert.match(dialog, /import DialogManager, \{\s+type CacheMode/);
			assert.match(dialog, /`DialogOpenProperties` \(type, named export, type-only import/);
			assert.ok(dialog.includes(base + "api/dialog/DialogProvider.md"));
			assert.ok(res.llmsFullTxt.includes("`getModel(): JSONModel`"));
			assert.ok(res.llmsFullTxt.includes("`addEventDelegateOnce("));
			assert.ok(res.llmsFullTxt.includes("`requestList("));
		});

		it("keeps parameter, cancellation and error contracts with their call signatures", () => {
			const delegate = page("event/addEventDelegateOnce");
			assert.ok(delegate.includes("`callback`: Receives the UI5 event"));
			assert.ok(
				delegate.includes(
					"Returns: A cancel function that is safe to call more than once.",
				),
			);
			assert.ok(delegate.includes("Throws: TypeError for unsupported methods"));
			assert.match(
				page("websocket/WebSocketActionRouter"),
				/`registerAction.*must run synchronously.*TypeError.*onError/,
			);
			const action = page("actions/ActionState");
			assert.ok(action.includes("Throws: When an action id is reserved"));
			assert.ok(action.includes("Throws: When `id` is not an own key"));
		});

		it("distinguishes type imports from runtime values, including the empty string", () => {
			for (const slug of ["barcode/BarcodeEncoder", "websocket/RetryStrategy"]) {
				assert.ok(page(slug).includes("import type {"));
			}
			const errorLevel = markdown.parse(page("barcode/BarcodeErrorCorrectionLevel"), {});
			assert.ok(
				errorLevel.some((t) =>
					t.children?.some(
						(child) => child.type === "code_inline" && child.content === '""',
					),
				),
			);
			const handler = page("messaging/MessageHandler");
			assert.ok(handler.includes("Re-exported from `sap/ui/core/message/MessageType`."));
			assert.doesNotMatch(handler, /api\/sap\//);
			assert.ok(handler.includes('`Warning = "Warning"`'));
			for (const slug of [
				"spatial/stack/StackShape",
				"spatial/stack/StackCarrier",
				"barcode/BarcodeRotation",
				"barcode/BarcodeSymbology",
			]) {
				assert.ok(page(slug).includes("`lib." + slug.split("/").at(-1) + "`"), slug);
			}
			assert.doesNotMatch(page("spatial/CSSGridTrack"), /lib\.CSSGridTrack/);
		});

		it("distinguishes numeric runtime values, default aggregations, and cancelable events", () => {
			const rotation = page("spatial/cellgrid/Rotation");
			assert.ok(
				rotation.includes("`None = 0`, `Quarter = 90`, `Half = 180`, `ThreeQuarter = 270`"),
			);
			assert.ok(
				rotation.includes(
					'import type Rotation from "ui5/misc/util/spatial/cellgrid/Rotation"',
				),
			);
			assert.ok(rotation.includes('import lib from "ui5/misc/util/library"'));
			const stack = page("spatial/stack/StackViewBase");
			assert.ok(
				stack.includes("`items: ui5.misc.util.spatial.stack.StackItem` (0..n, default)"),
			);
			assert.ok(stack.includes("`ariaLabelledBy: sap.ui.core.Control` (0..n)"));
			assert.match(stack, /`itemPress\([^`]+` \(cancelable synchronously/);
			assert.doesNotMatch(
				page("spatial/dynamicgrid/DynamicGrid"),
				/`itemPress\([^`]+` \(cancelable/,
			);
		});

		it("parses a complete generic type declaration as a single TypeScript fence", () => {
			const parse = page("odata/Parse");
			assert.ok(parse.includes("`Awaited<O>`"));
			assert.ok(parse.includes("type ParserOutput<P> ="));
			const fences = markdown
				.parse(page("actions/ActionState"), {})
				.filter(
					(t) => t.type === "fence" && t.content.startsWith("type ActionStateOptions"),
				);
			assert.equal(fences.length, 1);
			assert.equal(fences[0].info, "ts");
			assert.ok(
				fences[0].content.startsWith(
					"type ActionStateOptions<S extends object, A extends string> =",
				),
			);
			assert.ok(fences[0].content.includes("`"));
			assert.ok(fences[0].content.trimEnd().endsWith("};"));
		});

		it("pins the skill and all linked sources to the release and permits upcoming APIs on next", () => {
			const fixture = join(tmp, "snapshot.json");
			const single = {
				...model.modules[0],
				symbols: [{ ...model.modules[0].symbols[0], since: "0.10.0" }],
			};
			writeFileSync(
				fixture,
				JSON.stringify({ ...model, version: "0.10.0", modules: [single] }),
			);
			const release = generateLlmsTexts({
				apiModelPath: fixture,
				base: "/ui5-lib-misc-util/v0.10.0/",
			});
			for (const [result, snapshot, ref] of /** @type {const} */ ([
				[res, "next", "main"],
				[release, "v0.10.0", "v0.10.0"],
			])) {
				const prefix = `https://wridgeu.github.io/ui5-lib-misc-util/${snapshot}/`;
				assert.ok(result.llmsTxt.includes(prefix + SKILL_PATH));
				assert.ok(result.llmsFullTxt.includes(prefix + SKILL_PATH));
				const skill = result.markdownFiles.get(SKILL_PATH);
				assert.ok(skill?.includes(prefix + "llms.txt"));
				assert.ok(skill?.includes(prefix + "llms-full.txt"));
				assert.ok(skill?.includes(`/blob/${ref}/docs/`));
			}
			assert.doesNotMatch(
				[...release.markdownFiles.values(), release.llmsTxt, release.llmsFullTxt].join(
					"\n",
				),
				/\/ui5-lib-misc-util\/(?:next\/|llms(?:-full)?\.txt|blob\/main\/)/,
			);
			assert.throws(
				() =>
					generateLlmsTexts({
						apiModelPath: fixture,
						base: "/ui5-lib-misc-util/v0.9.9/",
					}),
				/is newer than release v0\.9\.9/,
			);
			assert.doesNotThrow(() =>
				generateLlmsTexts({ apiModelPath: fixture, base: "/ui5-lib-misc-util/next/" }),
			);
		});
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

	it("checks the body and live links of standalone pages, the skill, and the bundle", () => {
		const tmp = mkdtempSync(join(tmpdir(), "llms-artifacts-test-"));
		try {
			const base = "/ui5-lib-misc-util/v0.1.2/";
			const prefix = resolveLlmsUrlBase(base);
			const recipe = "guides/scanner.md";
			const files = new Set(["llms.txt", "llms-full.txt", SKILL_PATH, recipe]);
			mkdirSync(join(tmp, "guides"), { recursive: true });
			mkdirSync(join(tmp, "skills/ui5-lib-misc-util"), { recursive: true });
			const index = [
				"# ui5-lib-misc-util",
				"",
				"> Summary.",
				"",
				...[...files].slice(1).map((file) => `- [${file}](${prefix}${file})`),
			].join("\n");
			const valid = [
				"# Scan",
				"",
				`[Valid](${prefix}${recipe}#scan)`,
				"",
				'<a id="manual"></a> <a name="legacy"></a>',
				"",
				`[Explicit](${prefix}${recipe}#manual) [Legacy](#legacy)`,
				"",
				'`<a id="missing"></a>`',
				"",
				"`[example](../missing.md)`",
				"",
				"~~~md",
				"![image](missing.png)",
				"~~~",
			].join("\n");
			const header = "---\nname: ui5-lib-misc-util\ndescription: Help with UI5.\n---\n\n";
			const skillPath = join(tmp, SKILL_PATH);
			for (const file of files)
				writeFileSync(join(tmp, file), file === "llms.txt" ? index : valid);
			const check = () => checkLlmsArtifacts(tmp, base, files);
			assert.ok(check().some((e) => e.includes("missing YAML frontmatter")));
			writeFileSync(skillPath, header.replace("ui5-lib-misc-util", "other") + valid);
			assert.ok(check().some((e) => e.includes("name matching the directory")));
			writeFileSync(skillPath, header);
			assert.ok(check().some((e) => e.includes(`${SKILL_PATH}: empty`)));
			writeFileSync(skillPath, header + valid);
			assert.deepEqual(check(), []);
			files.add("index.html");
			writeFileSync(
				join(tmp, "llms-full.txt"),
				`# Table\n\n| Name |\n| --- |\n| [Root](${prefix.slice(0, -1)}) |`,
			);
			assert.deepEqual(check(), []);
			writeFileSync(join(tmp, "llms-full.txt"), valid);
			for (const file of ["llms-full.txt", recipe, SKILL_PATH]) {
				writeFileSync(join(tmp, file), "   \n");
				assert.ok(check().some((error) => error.includes(`${file}: empty`)));
				writeFileSync(
					join(tmp, file),
					(file === SKILL_PATH ? header : "") +
						[
							valid,
							"",
							`[missing](${prefix}absent.md)`,
							`![missing](${prefix}image.png)`,
							`[anchor](${prefix}${recipe}#missing)`,
							"[ref][bad]",
							"",
							"[bad]: more.md",
							"[base](https://wridgeu.github.io/ui5-lib-misc-util/next/llms.txt)",
							"[source](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/README.md)",
							'<img src="https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/main/a.png">',
							"[wrong](//wridgeu.github.io/ui5-lib-misc-util/next/llms.txt)",
							"See {@link Foo}.",
						].join("\n"),
				);
				const errors = check();
				for (const issue of [
					"absent.md",
					"image.png",
					"missing Markdown anchor",
					"more.md",
					"unexpected site base in https://wridgeu",
					"unexpected repository ref in https://github.com/",
					"unexpected repository ref in https://raw.githubusercontent.com/",
					"unexpected site base in //wridgeu",
					"raw JSDoc `{@link`",
				]) {
					assert.ok(
						errors.some((e) => e.startsWith(file + ":") && e.includes(issue)),
						issue,
					);
				}
				writeFileSync(join(tmp, file), file === SKILL_PATH ? header + valid : valid);
			}
			writeFileSync(join(tmp, "llms.txt"), index.slice(0, index.lastIndexOf("\n")));
			assert.ok(check().some((e) => e.includes("missing link to " + recipe)));
			files.add("api/new.html");
			assert.ok(check().some((e) => e.includes("Missing generated api/new.md")));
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

			// A replacement of the only usable snapshot must not leave stale root links.
			updatePagesTree({ pagesDir, distDir: partialRel, version: "next" });
			assert.equal(existsSync(join(pagesDir, "llms.txt")), false);
			assert.equal(existsSync(join(pagesDir, "llms-full.txt")), false);
			updatePagesTree({ pagesDir, distDir: nextDist, version: "next" });

			// A partial stable pair (llms.txt without llms-full.txt) does not overwrite the complete pair.
			updatePagesTree({ pagesDir, distDir: partialRel, version: "v0.1.3" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "next-llms");
			assert.equal(readFileSync(join(pagesDir, "llms-full.txt"), "utf8"), "next-full");

			// Promoting a stable release with both artifacts pins root to v0.2.0.
			updatePagesTree({ pagesDir, distDir: fullRel, version: "v0.2.0" });
			assert.equal(readFileSync(join(pagesDir, "llms.txt"), "utf8"), "v0.2.0-llms");
			assert.equal(readFileSync(join(pagesDir, "llms-full.txt"), "utf8"), "v0.2.0-full");

			// A whitespace-only bundle cannot displace the most recent complete release.
			writeFileSync(join(partialRel, "llms-full.txt"), " \n");
			updatePagesTree({ pagesDir, distDir: partialRel, version: "v0.3.0" });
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
