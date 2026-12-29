import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { tsImport } from "tsx/esm/api";

/** @type {typeof import("../../site/.vitepress/searchIndex.ts")} */
const { createDynamicSearchSplitter, splitGuideTokens } = await tsImport(
	"../../site/.vitepress/searchIndex.ts",
	import.meta.url,
);
/** @type {typeof import("../../site/.vitepress/markdown.ts")} */
const { getSiteMarkdownRenderer } = await tsImport(
	"../../site/.vitepress/markdown.ts",
	import.meta.url,
);

const site = resolve(import.meta.dirname, "../../site");

test("guide results retain their parent headings without inheriting a sibling", async () => {
	const md = await getSiteMarkdownRenderer();
	const fixture = [
		"# Extraction Guide",
		"",
		"Intro paragraph.",
		"",
		"## Compatibility",
		"",
		"### Node",
		"",
		"Node details.",
		"",
		"### OpenUI5",
		"",
		"UI5 details.",
		"",
		"## Summary",
		"",
		"Wrap up.",
	].join("\n");
	const sections = splitGuideTokens("getting-started/extraction-guide", md.parse(fixture, {}));
	assert.deepEqual(
		sections.map((section) => section.titles),
		[
			["Extraction Guide"],
			["Extraction Guide", "Compatibility", "Node"],
			["Extraction Guide", "Compatibility", "OpenUI5"],
			["Extraction Guide", "Summary"],
		],
	);
});

test("API results include enum values, constructor docs and event parameters", async () => {
	const split = createDynamicSearchSplitter([
		{
			id: "ui5/misc/util/example/Widget",
			fqn: "ui5.misc.util.example.Widget",
			sourceFile: "example/Widget.ts",
			moduleGroup: "example",
			symbols: [
				{
					name: "Widget",
					isDefault: true,
					fqn: "ui5.misc.util.example.Widget",
					kind: "control",
					members: {
						constructors: [
							{
								signature: "(seed: string)",
								returnType: "Widget",
								params: [{ name: "seed", type: "string" }],
								summary: "Initialize",
								description: "Setup options",
								paramsDoc: { seed: "Starting value" },
							},
						],
					},
					ui5Metadata: {
						properties: [],
						aggregations: [],
						associations: [],
						generatedAccessors: [],
						events: [
							{
								name: "change",
								allowPreventDefault: false,
								parameters: [
									{ name: "selection", type: "string", summary: "chosen row" },
								],
							},
						],
					},
				},
				{
					name: "Mode",
					isDefault: false,
					fqn: "ui5.misc.util.example.Widget.Mode",
					kind: "enum",
					values: [{ name: "First", value: "preferred", summary: "Priority" }],
				},
			],
		},
	]);
	const [section] = await split(resolve(site, "api/example/Widget.md"), "");
	for (const term of [
		"First",
		"preferred",
		"Priority",
		"selection",
		"chosen row",
		"Initialize",
		"Setup options",
		"seed",
		"Starting value",
	]) {
		assert.ok(section.text.includes(term), term);
	}
});
