import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { tsImport } from "tsx/esm/api";

/** @type {typeof import("../../site/.vitepress/searchIndex.ts")} */
const { createDynamicSearchSplitter } = await tsImport(
	"../../site/.vitepress/searchIndex.ts",
	import.meta.url,
);

const site = resolve(import.meta.dirname, "../../site");

test("guide results retain their parent headings without inheriting a sibling", async () => {
	const sections = await createDynamicSearchSplitter([])(
		resolve(site, "guides/getting-started/extraction-guide.md"),
		"",
	);
	const nested = sections.filter((section) => section.titles.length === 3);
	assert.ok(nested.length >= 2);
	const [first, second] = nested;
	assert.deepEqual(first.titles.slice(0, 2), second.titles.slice(0, 2));
	assert.ok(
		sections.some(
			(section) => section.titles.at(-1) === first.titles[1] && section.titles.length === 2,
		),
	);
	assert.notEqual(first.titles[2], second.titles[2]);
	assert.equal(sections.at(-1)?.titles.length, 2);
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
