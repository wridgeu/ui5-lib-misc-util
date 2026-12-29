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
import { extractApiWithProgram } from "./docs/extract-api.mjs";

const SYNTHETIC_MODEL = {
	schemaVersion: 1,
	library: "ui5.misc.util",
	version: "0.0.0",
	manifest: {
		name: "ui5.misc.util",
		controls: ["ui5.misc.util.spatial.cellgrid.CellGrid"],
		elements: ["ui5.misc.util.spatial.cellgrid.CellGridItem"],
		types: [],
		registeredDataTypes: [],
	},
	modules: [
		{
			id: "ui5/misc/util/spatial/cellgrid/CellGrid",
			fqn: "ui5.misc.util.spatial.cellgrid.CellGrid",
			moduleGroup: "spatial/cellgrid",
			sourceFile: "packages/lib/src/spatial/cellgrid/CellGrid.ts",
			symbols: [
				{
					name: "CellGrid",
					fqn: "ui5.misc.util.spatial.cellgrid.CellGrid",
					kind: "control",
					ui5Metadata: {
						properties: [
							{ name: "columns" },
							{ name: "rows" },
							{ name: "dragDropEnabled" },
						],
						aggregations: [{ name: "items" }],
						associations: [{ name: "ariaLabelledBy" }],
						events: [{ name: "drop" }],
					},
				},
			],
		},
		{
			id: "ui5/misc/util/spatial/cellgrid/CellGridItem",
			fqn: "ui5.misc.util.spatial.cellgrid.CellGridItem",
			moduleGroup: "spatial/cellgrid",
			sourceFile: "packages/lib/src/spatial/cellgrid/CellGridItem.ts",
			symbols: [
				{
					name: "CellGridItem",
					fqn: "ui5.misc.util.spatial.cellgrid.CellGridItem",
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

	it("accepts declared metadata, inherited UI5 attributes, XMLView directives, and UI5/W3C extension namespaces", () => {
		const xml = `<?xml version="1.0" encoding="UTF-8"?>
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns="sap.m"
	xmlns:core="sap.ui.core"
	xmlns:dt="sap.ui.dt"
	xmlns:fl="sap.ui.fl"
	xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
	xmlns:app="http://schemas.sap.com/sapui5/extension/sap.ui.core.CustomData/1"
	xmlns:template="http://schemas.sap.com/sapui5/extension/sap.ui.core.template/1"
	xmlns:cellgrid="ui5.misc.util.spatial.cellgrid">
	<cellgrid:CellGrid
		id="grid1"
		class="sapUiSmallMargin"
		binding="{ws>/activeShipHu}"
		stashed="false"
		visible="{= \${/count} > 0 }"
		busy="false"
		busyIndicatorDelay="0"
		tooltip="Grid tooltip"
		ariaLabelledBy="titleId"
		customData="{/custom}"
		layoutData="{/layout}"
		core:require="{ lib: 'ui5/misc/util/library' }"
		dt:designtime="not-adaptable"
		fl:flexibility="sap/ui/fl/flexibility"
		app:trackingId="packstation"
		template:alias="grid"
		xml:space="preserve"
		xsi:noNamespaceSchemaLocation="view.xsd"
		columns="4"
		rows="3"
		dragDropEnabled="true"
		drop=".onDrop"
		items="{/items}">
		<cellgrid:customData>
			<core:CustomData key="mute" value="true" />
		</cellgrid:customData>
		<cellgrid:CellGridItem id="item1" binding="{ws>}" tooltip="Item" key="{key}" column="{col}" row="{row}">
			<cellgrid:content>
				<Text text="ok" />
			</cellgrid:content>
		</cellgrid:CellGridItem>
	</cellgrid:CellGrid>
</mvc:View>`;

		const res = validateXmlContent(xml, controlMap, { filePath: "Test.view.xml" });
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.equal(res.elementsChecked, 2);
		assert.ok(res.attributesChecked >= 24);
	});

	it("handles native XHTML/SVG integration, CDATA, and DOCTYPE internal subsets cleanly", () => {
		const xml = `<!DOCTYPE root [
	<!ELEMENT root ANY>
]>
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns:html="http://www.w3.org/1999/xhtml"
	xmlns:svg="http://www.w3.org/2000/svg"
	xmlns:cellgrid="ui5.misc.util.spatial.cellgrid">
	<html:div class="wrapper" data-custom="1" aria-label="Grid container">
		<cellgrid:CellGrid columns="2" rows="2">
			<cellgrid:CellGridItem key="k1" column="1" row="1">
				<cellgrid:content>
					<html:section data-slot="true">
						<svg:svg viewBox="0 0 10 10"><svg:rect width="10" height="10" /></svg:svg>
						<![CDATA[<cellgrid:CellGrid allowDragAndDrop="true" />]]>
					</html:section>
				</cellgrid:content>
			</cellgrid:CellGridItem>
		</cellgrid:CellGrid>
	</html:div>
</mvc:View>`;

		const res = validateXmlContent(xml, controlMap, { filePath: "HtmlInXml.view.xml" });
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.equal(res.elementsChecked, 2);
	});

	it("rejects unknown or misspelled attributes with accurate line numbers", () => {
		const xml = [
			'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:cellgrid="ui5.misc.util.spatial.cellgrid">',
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
			'  <!-- <CellGrid xmlns="ui5.misc.util.spatial.cellgrid" allowDragAndDrop="true" /> -->',
			'  <CellGrid xmlns="ui5.misc.util.spatial.cellgrid" columns="2" />',
			'  <cg:DoesNotExist xmlns:cg="ui5.misc.util.spatial.cellgrid" />',
			'  <cg:CellGrid xmlns:cg="ui5.misc.util.spatial.cellgrid" cg:bogus="1" />',
			"</mvc:View>",
		].join("\n");

		const res = validateXmlContent(xml, controlMap, { filePath: "Edge.view.xml" });
		assert.equal(res.ok, false);
		assert.equal(res.errors.length, 2);
		assert.match(
			res.errors[0],
			/Edge\.view\.xml:4: unknown control\/element <cg:DoesNotExist>/,
		);
		assert.match(
			res.errors[1],
			/Edge\.view\.xml:5: unknown namespaced attribute "cg:bogus" on <cg:CellGrid>/,
		);
	});

	it("reports malformed XML syntax errors in strict mode", () => {
		const broken =
			'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:cg="ui5.misc.util.spatial.cellgrid"><cg:CellGrid columns="2"></mvc:View>';
		const res = validateXmlContent(broken, controlMap, {
			filePath: "Broken.view.xml",
			strict: true,
		});
		assert.equal(res.ok, false);
		assert.match(res.errors[0], /Broken\.view\.xml:1: XML parse error:/);
	});

	it("parses multi-line attributes containing '>' and '/' inside quotes without breaking tags", () => {
		const xml = `<cg:CellGrid xmlns:cg="ui5.misc.util.spatial.cellgrid"
			visible="{= \${/a} > 0 &amp;&amp; \${/b} >= 1 }"
			columns="3" />`;
		const { elements, parseErrors } = parseXmlElements(xml);
		assert.deepEqual(parseErrors, []);
		assert.equal(elements.length, 1);
		assert.deepEqual(
			elements[0].attributes.map((a) => a.name),
			["xmlns:cg", "visible", "columns"],
		);
	});

	it("uses Markdown fence semantics for indentation and quoted examples", () => {
		const md = [
			"    ```xml",
			"    <Indented/>",
			"    ```",
			"",
			"   ~~~xml",
			"   <Plain/>",
			"   ~~~",
			"",
			"> ```xml",
			"> <Quoted/>",
			"> ```",
		].join("\n");
		assert.deepEqual(extractMarkdownXmlBlocks(md), [
			{ content: "<Plain/>", startLine: 6 },
			{ content: "<Quoted/>", startLine: 10 },
		]);
	});

	it("extracts and validates fenced xml snippets (including 4-backtick and tilde fences) in Markdown files", () => {
		const tmp = mkdtempSync(join(tmpdir(), "xml-controls-"));
		try {
			const xmlDir = join(tmp, "packages/demo-app/webapp/view");
			const docsDir = join(tmp, "docs/controls");
			mkdirSync(xmlDir, { recursive: true });
			mkdirSync(docsDir, { recursive: true });

			writeFileSync(
				join(xmlDir, "Ok.view.xml"),
				'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:cg="ui5.misc.util.spatial.cellgrid"><cg:CellGrid columns="2" /></mvc:View>\n',
			);
			writeFileSync(
				join(docsDir, "cellgrid.md"),
				[
					"# CellGrid",
					"",
					"````markdown",
					"```xml",
					'<cg:CellGrid xmlns:cg="ui5.misc.util.spatial.cellgrid" ignoredInsideMdFence="1" />',
					"```",
					"````",
					"",
					"~~~xml",
					'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:cg="ui5.misc.util.spatial.cellgrid">',
					'  <cg:CellGrid badAttr="1" />',
					"</mvc:View>",
					"~~~",
				].join("\n"),
			);

			const blocks = extractMarkdownXmlBlocks(
				"line1\n````xml\n<a/>\n````\n```ts\nconst x = 1;\n```\n~~~xml\n<b/>\n~~~\n",
			);
			assert.equal(blocks.length, 2);
			assert.equal(blocks[0].startLine, 3);
			assert.equal(blocks[1].startLine, 9);

			const res = checkXmlControls({ rootDir: tmp, model: SYNTHETIC_MODEL });
			assert.equal(res.ok, false);
			assert.equal(res.errors.length, 1);
			assert.match(
				res.errors[0],
				/docs\/controls\/cellgrid\.md:11: unknown attribute "badAttr"/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("uses @openui5/types $*Settings as source of truth and passes on the real repository", () => {
		const extracted = extractApiWithProgram();
		using _program = extracted.program;
		const realMap = buildControlAttributeMap(
			extracted.model,
			extracted.program,
			extracted.rootDir,
		);

		// ScannerInput inherits sap.m.InputBase attributes via $ScannerInputSettings
		const scanner = realMap.get("ui5.misc.util.scanner.ScannerInput");
		assert.ok(scanner?.allowedAttrs.has("placeholder"));
		assert.ok(scanner?.allowedAttrs.has("valueState"));
		assert.ok(scanner?.allowedAttrs.has("class"));
		assert.ok(scanner?.allowedAttrs.has("binding"));

		// CompartmentGridItem is an Element without ariaLabelledBy or class
		const item = realMap.get("ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem");
		assert.equal(item?.allowedAttrs.has("ariaLabelledBy"), false);
		assert.equal(item?.allowedAttrs.has("class"), false);
		assert.equal(item?.allowedAttrs.has("binding"), true);

		const res = checkXmlControls({
			rootDir: extracted.rootDir,
			model: extracted.model,
			program: extracted.program,
		});
		assert.equal(res.ok, true, res.errors.join("\n"));
		assert.ok(res.elementsChecked > 0, "expected demo-app XML elements to be checked");
		assert.ok(res.attributesChecked > 0, "expected demo-app XML attributes to be checked");
	});
});
