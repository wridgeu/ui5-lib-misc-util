import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
	buildControlAttributeMap,
	checkXmlControls,
	extractMarkdownXmlBlocks,
	parseXmlElements,
	validateXmlContent,
} from "./check-xml-controls.mjs";

const SYNTHETIC_MODEL = {
	schemaVersion: 1,
	library: "ui5.misc.util",
	version: "0.0.0",
	manifest: {
		name: "ui5.misc.util",
		controls: ["ui5.misc.util.gridvis.cellgrid.CellGrid"],
		elements: ["ui5.misc.util.gridvis.cellgrid.CellGridItem"],
		types: [],
		registeredDataTypes: [],
	},
	modules: [
		{
			id: "ui5/misc/util/gridvis/cellgrid/CellGrid",
			fqn: "ui5.misc.util.gridvis.cellgrid.CellGrid",
			moduleGroup: "gridvis/cellgrid",
			sourceFile: "packages/lib/src/gridvis/cellgrid/CellGrid.ts",
			symbols: [
				{
					name: "CellGrid",
					fqn: "ui5.misc.util.gridvis.cellgrid.CellGrid",
					kind: "control",
					ui5Metadata: {
						properties: [{ name: "columns" }, { name: "rows" }, { name: "dragDropEnabled" }],
						aggregations: [{ name: "items" }],
						associations: [{ name: "ariaLabelledBy" }],
						events: [{ name: "drop" }],
					},
				},
			],
		},
		{
			id: "ui5/misc/util/gridvis/cellgrid/CellGridItem",
			fqn: "ui5.misc.util.gridvis.cellgrid.CellGridItem",
			moduleGroup: "gridvis/cellgrid",
			sourceFile: "packages/lib/src/gridvis/cellgrid/CellGridItem.ts",
			symbols: [
				{
					name: "CellGridItem",
					fqn: "ui5.misc.util.gridvis.cellgrid.CellGridItem",
					kind: "element",
					ui5Metadata: {
						properties: [{ name: "key" }, { name: "column" }, { name: "row" }],
						aggregations: [{ name: "content" }],
						associations: [],
						events: [],
					},
				},
			],
		},
	],
};

describe("check-xml-controls", () => {
	const controlMap = buildControlAttributeMap(SYNTHETIC_MODEL);

	it("accepts declared properties, aggregations, associations, events, and standard inherited UI5 control attributes", () => {
		const xml = `
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns="sap.m"
	xmlns:core="sap.ui.core"
	xmlns:app="http://schemas.sap.com/sapui5/extension/sap.ui.core.CustomData/1"
	xmlns:cellgrid="ui5.misc.util.gridvis.cellgrid">
	<cellgrid:CellGrid
		id="grid1"
		class="sapUiSmallMargin"
		visible="{= \${/count} > 0 }"
		busy="false"
		busyIndicatorDelay="0"
		tooltip="Grid tooltip"
		ariaLabelledBy="titleId"
		customData="{/custom}"
		layoutData="{/layout}"
		core:require="{ lib: 'ui5/misc/util/library' }"
		app:trackingId="packstation"
		columns="4"
		rows="3"
		dragDropEnabled="true"
		drop=".onDrop"
		items="{/items}">
		<cellgrid:customData>
			<core:CustomData key="mute" value="true" />
		</cellgrid:customData>
		<cellgrid:CellGridItem id="item1" tooltip="Item" key="{key}" column="{col}" row="{row}">
			<cellgrid:content>
				<Text text="ok" />
			</cellgrid:content>
		</cellgrid:CellGridItem>
	</cellgrid:CellGrid>
</mvc:View>
`.trim();

		const res = validateXmlContent(xml, controlMap, { filePath: "Test.view.xml" });
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.equal(res.elementsChecked, 2);
		assert.ok(res.attributesChecked >= 18);
	});

	it("rejects unknown or misspelled attributes with accurate line numbers", () => {
		const xml = [
			'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:cellgrid="ui5.misc.util.gridvis.cellgrid">',
			"  <cellgrid:CellGrid",
			'    columns="4"',
			'    allowDragAndDrop="true"',
			'    dragDropEnabled="true">',
			'    <cellgrid:CellGridItem key="a" bogusProp="1" />',
			"  </cellgrid:CellGrid>",
			"</mvc:View>",
		].join("\n");

		const res = validateXmlContent(xml, controlMap, { filePath: "Bad.view.xml" });
		assert.equal(res.ok, false);
		assert.equal(res.errors.length, 2);
		assert.match(
			res.errors[0],
			/Bad\.view\.xml:4: unknown attribute "allowDragAndDrop" on <cellgrid:CellGrid>/,
		);
		assert.match(
			res.errors[1],
			/Bad\.view\.xml:6: unknown attribute "bogusProp" on <cellgrid:CellGridItem>/,
		);
	});

	it("handles comments, default namespaces, unknown control tags, and bogus prefixed attributes", () => {
		const xml = [
			'<mvc:View xmlns:mvc="sap.ui.core.mvc">',
			'  <!-- <CellGrid xmlns="ui5.misc.util.gridvis.cellgrid" allowDragAndDrop="true" /> -->',
			'  <CellGrid xmlns="ui5.misc.util.gridvis.cellgrid" columns="2" />',
			'  <cg:DoesNotExist xmlns:cg="ui5.misc.util.gridvis.cellgrid" />',
			'  <cg:CellGrid xmlns:cg="ui5.misc.util.gridvis.cellgrid" cg:bogus="1" />',
			"</mvc:View>",
		].join("\n");

		const res = validateXmlContent(xml, controlMap, { filePath: "Edge.view.xml" });
		assert.equal(res.ok, false);
		assert.equal(res.errors.length, 2);
		assert.match(res.errors[0], /Edge\.view\.xml:4: unknown control\/element <cg:DoesNotExist>/);
		assert.match(
			res.errors[1],
			/Edge\.view\.xml:5: unknown namespaced attribute "cg:bogus" on <cg:CellGrid>/,
		);
	});

	it("parses multi-line attributes containing '>' and '/' inside quotes without breaking tags", () => {
		const xml = `<cg:CellGrid xmlns:cg="ui5.misc.util.gridvis.cellgrid"
			visible="{= \${/a} > 0 &amp;&amp; \${/b} >= 1 }"
			columns="3" />`;
		const elements = parseXmlElements(xml);
		assert.equal(elements.length, 1);
		assert.deepEqual(
			elements[0].attributes.map((a) => a.name),
			["xmlns:cg", "visible", "columns"],
		);
	});

	it("extracts and validates fenced xml snippets in Markdown files with accurate line numbers", () => {
		const tmp = mkdtempSync(join(tmpdir(), "xml-controls-"));
		try {
			const xmlDir = join(tmp, "packages/demo-app/webapp/view");
			const docsDir = join(tmp, "docs/controls");
			mkdirSync(xmlDir, { recursive: true });
			mkdirSync(docsDir, { recursive: true });

			writeFileSync(
				join(xmlDir, "Ok.view.xml"),
				'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:cg="ui5.misc.util.gridvis.cellgrid"><cg:CellGrid columns="2" /></mvc:View>\n',
			);
			writeFileSync(
				join(docsDir, "cellgrid.md"),
				[
					"# CellGrid",
					"",
					"```xml",
					'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:cg="ui5.misc.util.gridvis.cellgrid">',
					'  <cg:CellGrid badAttr="1" />',
					"</mvc:View>",
					"```",
				].join("\n"),
			);

			const blocks = extractMarkdownXmlBlocks(
				"line1\n```xml\n<a/>\n```\n```ts\nconst x = 1;\n```\n",
			);
			assert.equal(blocks.length, 1);
			assert.equal(blocks[0].startLine, 3);

			const res = checkXmlControls({ rootDir: tmp, model: SYNTHETIC_MODEL });
			assert.equal(res.ok, false);
			assert.equal(res.errors.length, 1);
			assert.match(res.errors[0], /docs\/controls\/cellgrid\.md:5: unknown attribute "badAttr"/);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("passes on the real repository including inherited superclass attributes (e.g. ScannerInput -> InputBase)", () => {
		const res = checkXmlControls();
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.ok(res.elementsChecked > 0, "expected demo-app XML elements to be checked");
		assert.ok(res.attributesChecked > 0, "expected demo-app XML attributes to be checked");
	});
});
