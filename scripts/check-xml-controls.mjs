#!/usr/bin/env node
// CI gate: validates XML attributes on `ui5.misc.util.*` controls and elements
// in `packages/demo-app/webapp/**/*.xml` and non-archived `docs/**/*.md` XML
// snippets against the control metadata extracted from `packages/lib`.
//
// Usage: node scripts/check-xml-controls.mjs

import { existsSync, globSync, readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import ts from "typescript";
import { extractApiWithProgram } from "./docs/extract-api.mjs";

const DEFAULT_ROOT = resolve(import.meta.dirname, "..");

// Baseline inherited attributes from `sap.ui.base.ManagedObject` and
// `sap.ui.core.Element` valid in XML views even when a TypeScript Program
// (with `.gen.d.ts` settings interfaces) is not passed to the validator.
const STANDARD_ELEMENT_ATTRS = new Set([
	"id",
	"tooltip",
	"customData",
	"layoutData",
	"dependents",
	"dragDropConfig",
	"fieldHelpDisplay",
	"models",
	"bindingContexts",
	"objectBindings",
	"metadataContexts",
	"validationSuccess",
	"validationError",
	"parseError",
	"formatError",
	"modelContextChange",
]);

// Additional baseline inherited attributes from `sap.ui.core.Control` (plus
// `class`, which UI5's XMLTemplateProcessor maps to `addStyleClass`).
const STANDARD_CONTROL_ATTRS = new Set([
	...STANDARD_ELEMENT_ATTRS,
	"class",
	"visible",
	"busy",
	"busyIndicatorDelay",
	"busyIndicatorSize",
	"blocked",
	"fieldGroupIds",
	"validateFieldGroup",
	"ariaLabelledBy",
	"ariaDescribedBy",
]);

const ALLOWED_EXTENSION_NAMESPACES = new Set(["sap.ui.core", "sap.ui.dt"]);
const ALLOWED_EXTENSION_PREFIX = "http://schemas.sap.com/sapui5/extension/";

/** @param {string} text @param {number} from @param {number} to */
function countNewlines(text, from, to) {
	let count = 0;
	for (let i = from; i < to; i += 1) {
		if (text.charCodeAt(i) === 10) count += 1;
	}
	return count;
}

/** @param {string} ch */
function isWhitespace(ch) {
	return ch === " " || ch === "\t" || ch === "\n" || ch === "\r";
}

/** @param {string} ch */
function isNameChar(ch) {
	return (
		(ch >= "a" && ch <= "z") ||
		(ch >= "A" && ch <= "Z") ||
		(ch >= "0" && ch <= "9") ||
		ch === "_" ||
		ch === "-" ||
		ch === "." ||
		ch === ":"
	);
}

/** @param {{ text: string, i: number, line: number }} cur @param {string} delimiter */
function skipUntil(cur, delimiter) {
	const idx = cur.text.indexOf(delimiter, cur.i);
	const end = idx === -1 ? cur.text.length : idx + delimiter.length;
	cur.line += countNewlines(cur.text, cur.i, end);
	cur.i = end;
}

/** @param {{ text: string, i: number, line: number }} cur */
function skipWhitespace(cur) {
	const len = cur.text.length;
	while (cur.i < len && isWhitespace(cur.text[cur.i])) {
		if (cur.text[cur.i] === "\n") cur.line += 1;
		cur.i += 1;
	}
}

/** @param {{ text: string, i: number, line: number }} cur */
function readName(cur) {
	const start = cur.i;
	const len = cur.text.length;
	while (cur.i < len && isNameChar(cur.text[cur.i])) cur.i += 1;
	return cur.text.slice(start, cur.i);
}

/** @param {{ text: string, i: number, line: number }} cur */
function readQuotedValue(cur) {
	const quote = cur.text[cur.i];
	if (quote !== '"' && quote !== "'") return "";
	cur.i += 1;
	const start = cur.i;
	const len = cur.text.length;
	while (cur.i < len && cur.text[cur.i] !== quote) {
		if (cur.text[cur.i] === "\n") cur.line += 1;
		cur.i += 1;
	}
	const val = cur.text.slice(start, cur.i);
	if (cur.i < len) cur.i += 1;
	return val;
}

const SPECIAL_OPENERS = [
	["<!--", "-->"],
	["<![CDATA[", "]]>"],
	["<?", "?>"],
	["<!", ">"],
];

/**
 * Skip comments, CDATA sections, processing instructions, declarations, or
 * closing tags starting at `cur.i`. Returns `true` if handled.
 *
 * @param {{ text: string, i: number, line: number }} cur
 * @param {Array<Map<string, string>>} nsStack
 */
function skipNonOpeningTag(cur, nsStack) {
	for (const [opener, closer] of SPECIAL_OPENERS) {
		if (cur.text.startsWith(opener, cur.i)) {
			cur.i += opener.length;
			skipUntil(cur, closer);
			return true;
		}
	}
	if (cur.text.startsWith("</", cur.i)) {
		cur.i += 2;
		skipUntil(cur, ">");
		if (nsStack.length > 1) nsStack.pop();
		return true;
	}
	return false;
}

/**
 * Read attributes until `>` or `/>` for an opening tag.
 *
 * @param {{ text: string, i: number, line: number }} cur
 */
function readTagAttributes(cur) {
	/** @type {Array<{ name: string, value: string, line: number }>} */
	const attributes = [];
	const len = cur.text.length;
	let selfClosing = false;

	while (cur.i < len) {
		skipWhitespace(cur);
		if (cur.i >= len) break;
		if (cur.text.startsWith("/>", cur.i)) {
			selfClosing = true;
			cur.i += 2;
			break;
		}
		if (cur.text[cur.i] === ">") {
			cur.i += 1;
			break;
		}
		const attrLine = cur.line;
		const attrName = readName(cur);
		if (!attrName) {
			if (cur.text[cur.i] === "\n") cur.line += 1;
			cur.i += 1;
			continue;
		}
		skipWhitespace(cur);
		let attrValue = "";
		if (cur.text[cur.i] === "=") {
			cur.i += 1;
			skipWhitespace(cur);
			attrValue = readQuotedValue(cur);
		}
		attributes.push({ name: attrName, value: attrValue, line: attrLine });
	}

	return { attributes, selfClosing };
}

/**
 * Derive a child XML namespace scope from the parent scope and `xmlns*` attributes.
 *
 * @param {Map<string, string> | undefined} parentScope
 * @param {Array<{ name: string, value: string }>} attributes
 */
function buildNamespaceScope(parentScope, attributes) {
	const scope = new Map(parentScope);
	for (const attr of attributes) {
		if (attr.name === "xmlns") {
			scope.set("", attr.value);
		} else if (attr.name.startsWith("xmlns:")) {
			scope.set(attr.name.slice("xmlns:".length), attr.value);
		}
	}
	return scope;
}

/**
 * Scan XML text for elements, their namespace bindings, and their attributes
 * with accurate 1-based line numbers. Handles comments, CDATA, processing
 * instructions, multi-line tags, and quoted values containing `>` or `/`.
 *
 * @param {string} xmlText
 * @param {number} [baseLine]
 */
export function parseXmlElements(xmlText, baseLine = 1) {
	/**
	 * @type {Array<{
	 *   tagName: string,
	 *   prefix: string,
	 *   localName: string,
	 *   namespaceUri: string,
	 *   line: number,
	 *   attributes: Array<{ name: string, value: string, line: number }>,
	 *   namespaces: Map<string, string>,
	 * }>}
	 */
	const elements = [];
	/** @type {Array<Map<string, string>>} */
	const nsStack = [new Map()];
	const cur = { text: xmlText, i: 0, line: baseLine };
	const len = xmlText.length;

	while (cur.i < len) {
		const lt = xmlText.indexOf("<", cur.i);
		if (lt === -1) break;
		cur.line += countNewlines(xmlText, cur.i, lt);
		cur.i = lt;

		if (skipNonOpeningTag(cur, nsStack)) continue;

		const tagLine = cur.line;
		cur.i += 1; // consume '<'
		const tagName = readName(cur);
		if (!tagName) continue;

		const { attributes, selfClosing } = readTagAttributes(cur);
		const scope = buildNamespaceScope(nsStack.at(-1), attributes);
		const colonIdx = tagName.indexOf(":");
		const prefix = colonIdx === -1 ? "" : tagName.slice(0, colonIdx);
		const localName = colonIdx === -1 ? tagName : tagName.slice(colonIdx + 1);

		elements.push({
			tagName,
			prefix,
			localName,
			namespaceUri: scope.get(prefix) ?? "",
			line: tagLine,
			attributes,
			namespaces: scope,
		});

		if (!selfClosing) {
			nsStack.push(scope);
		}
	}

	return elements;
}

/**
 * Extract all declared and inherited settings property names from a control's
 * generated `$<Name>Settings` interface via the TypeScript `TypeChecker`.
 *
 * @param {ts.Program} program
 * @param {string} sourceFileRel
 * @param {string} settingsType
 */
function readSettingsInterfaceProperties(program, sourceFileRel, settingsType) {
	const genSuffix = sourceFileRel.replaceAll("\\", "/").replace(/\.ts$/, ".gen.d.ts");
	const genSf = program
		.getSourceFiles()
		.find((sf) => sf.fileName.replaceAll("\\", "/").endsWith(genSuffix));
	if (!genSf) return [];

	const checker = program.getTypeChecker();
	/** @type {string[]} */
	const names = [];

	/** @param {ts.Node} node */
	function visit(node) {
		if (ts.isInterfaceDeclaration(node) && node.name.text === settingsType) {
			for (const prop of checker.getTypeAtLocation(node).getProperties()) {
				names.push(prop.name);
			}
			return;
		}
		ts.forEachChild(node, visit);
	}

	visit(genSf);
	return names;
}

/**
 * Build a lookup map from control/element FQN (e.g.
 * `ui5.misc.util.gridvis.cellgrid.CellGrid`) to its allowed XML attribute set.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {ts.Program} [program]
 */
export function buildControlAttributeMap(model, program) {
	/** @type {Map<string, { kind: "control" | "element", fqn: string, allowedAttrs: Set<string> }>} */
	const map = new Map();

	for (const mod of model.modules) {
		for (const sym of mod.symbols) {
			if (sym.kind !== "control" && sym.kind !== "element") continue;

			const allowedAttrs = new Set(
				sym.kind === "control" ? STANDARD_CONTROL_ATTRS : STANDARD_ELEMENT_ATTRS,
			);
			const meta = sym.ui5Metadata;
			if (meta) {
				for (const group of [meta.properties, meta.aggregations, meta.associations, meta.events]) {
					for (const entry of group ?? []) {
						allowedAttrs.add(entry.name);
					}
				}
				if (program && meta.settingsType && mod.sourceFile) {
					for (const name of readSettingsInterfaceProperties(
						program,
						mod.sourceFile,
						meta.settingsType,
					)) {
						allowedAttrs.add(name);
					}
				}
			}

			map.set(sym.fqn, { kind: sym.kind, fqn: sym.fqn, allowedAttrs });
		}
	}

	return map;
}

/** @param {string} attrName @param {Map<string, string>} namespaces */
function isAllowedPrefixedAttribute(attrName, namespaces) {
	if (attrName === "xmlns" || attrName.startsWith("xmlns:")) return true;
	const colonIdx = attrName.indexOf(":");
	if (colonIdx === -1) return false;
	const prefix = attrName.slice(0, colonIdx);
	if (prefix === "xml") return true;
	const uri = namespaces.get(prefix) ?? "";
	return ALLOWED_EXTENSION_NAMESPACES.has(uri) || uri.startsWith(ALLOWED_EXTENSION_PREFIX);
}

/**
 * Validate a single XML document (or snippet) against `controlMap`.
 *
 * @param {string} xmlText
 * @param {ReturnType<typeof buildControlAttributeMap>} controlMap
 * @param {{ filePath: string, baseLine?: number, libraryPrefix?: string }} options
 */
export function validateXmlContent(xmlText, controlMap, options) {
	const { filePath, baseLine = 1, libraryPrefix = "ui5.misc.util" } = options;
	/** @type {string[]} */
	const errors = [];
	let elementsChecked = 0;
	let attributesChecked = 0;

	for (const el of parseXmlElements(xmlText, baseLine)) {
		if (el.namespaceUri !== libraryPrefix && !el.namespaceUri.startsWith(`${libraryPrefix}.`)) {
			continue;
		}
		// Lowercase local names in a UI5 namespace are aggregation tags (e.g.
		// `<cellgrid:customData>`, `<scanner:layoutData>`), not control classes.
		if (/^[a-z]/.test(el.localName)) continue;

		elementsChecked += 1;
		const fqn = `${el.namespaceUri}.${el.localName}`;
		const control = controlMap.get(fqn);
		if (!control) {
			errors.push(`${filePath}:${el.line}: unknown control/element <${el.tagName}> (${fqn})`);
			continue;
		}

		for (const attr of el.attributes) {
			if (attr.name === "xmlns" || attr.name.startsWith("xmlns:")) continue;
			attributesChecked += 1;
			if (attr.name.includes(":")) {
				if (!isAllowedPrefixedAttribute(attr.name, el.namespaces)) {
					errors.push(
						`${filePath}:${attr.line}: unknown namespaced attribute "${attr.name}" on <${el.tagName}> (${fqn})`,
					);
				}
				continue;
			}
			if (!control.allowedAttrs.has(attr.name)) {
				errors.push(
					`${filePath}:${attr.line}: unknown attribute "${attr.name}" on <${el.tagName}> (${fqn})`,
				);
			}
		}
	}

	return { ok: errors.length === 0, errors, elementsChecked, attributesChecked };
}

/**
 * Extract fenced ` ```xml ` code blocks from a Markdown file with their exact
 * 1-based starting line numbers.
 *
 * @param {string} markdown
 */
export function extractMarkdownXmlBlocks(markdown) {
	const lines = markdown.split(/\r?\n/);
	/** @type {Array<{ content: string, startLine: number }>} */
	const blocks = [];
	let inXmlFence = false;
	let inOtherFence = false;
	let fenceStartLine = 0;
	/** @type {string[]} */
	let buf = [];

	for (let idx = 0; idx < lines.length; idx += 1) {
		const trimmed = lines[idx].trimStart();
		if (trimmed.startsWith("```")) {
			if (inXmlFence) {
				blocks.push({ content: buf.join("\n"), startLine: fenceStartLine });
				buf = [];
				inXmlFence = false;
			} else if (inOtherFence) {
				inOtherFence = false;
			} else {
				const lang = trimmed.slice(3).trim().split(/\s+/)[0]?.toLowerCase() ?? "";
				if (lang === "xml") {
					inXmlFence = true;
					fenceStartLine = idx + 2; // 1-based line number of first line inside fence
				} else {
					inOtherFence = true;
				}
			}
			continue;
		}
		if (inXmlFence) buf.push(lines[idx]);
	}

	return blocks;
}

/**
 * Validate `ui5.misc.util.*` XML control/element attributes across
 * `packages/demo-app/webapp/**\/*.xml` and non-archived `docs/**\/*.md` XML
 * snippets.
 *
 * @param {{
 *   rootDir?: string,
 *   model?: ReturnType<typeof extractApiWithProgram>["model"],
 *   program?: ts.Program,
 *   xmlDir?: string,
 *   docsDir?: string,
 *   includeDocsSnippets?: boolean,
 * }} [options]
 */
export function checkXmlControls(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	const extracted =
		options.model !== undefined
			? { model: options.model, program: options.program }
			: extractApiWithProgram({ rootDir });

	const controlMap = buildControlAttributeMap(extracted.model, extracted.program);
	const libraryPrefix = extracted.model.library || "ui5.misc.util";

	const xmlDir = resolve(options.xmlDir ?? resolve(rootDir, "packages/demo-app/webapp"));
	const xmlFiles = existsSync(xmlDir)
		? globSync("**/*.xml", { cwd: xmlDir })
				.toSorted()
				.map((rel) => resolve(xmlDir, rel))
		: [];

	/** @type {string[]} */
	const errors = [];
	let elementsChecked = 0;
	let attributesChecked = 0;
	let filesScanned = 0;

	for (const xmlFile of xmlFiles) {
		filesScanned += 1;
		const relPath = relative(rootDir, xmlFile).replaceAll(sep, "/");
		const res = validateXmlContent(readFileSync(xmlFile, "utf8"), controlMap, {
			filePath: relPath,
			libraryPrefix,
		});
		errors.push(...res.errors);
		elementsChecked += res.elementsChecked;
		attributesChecked += res.attributesChecked;
	}

	if (options.includeDocsSnippets ?? true) {
		const docsDir = resolve(options.docsDir ?? resolve(rootDir, "docs"));
		const mdFiles = existsSync(docsDir)
			? globSync("**/*.md", {
					cwd: docsDir,
					exclude: ["**/archive/**", "**/node_modules/**"],
				})
					.toSorted()
					.map((rel) => resolve(docsDir, rel))
			: [];

		for (const mdFile of mdFiles) {
			const blocks = extractMarkdownXmlBlocks(readFileSync(mdFile, "utf8"));
			if (blocks.length === 0) continue;
			filesScanned += 1;
			const relPath = relative(rootDir, mdFile).replaceAll(sep, "/");
			for (const block of blocks) {
				const res = validateXmlContent(block.content, controlMap, {
					filePath: relPath,
					baseLine: block.startLine,
					libraryPrefix,
				});
				errors.push(...res.errors);
				elementsChecked += res.elementsChecked;
				attributesChecked += res.attributesChecked;
			}
		}
	}

	return {
		ok: errors.length === 0,
		errors,
		filesScanned,
		elementsChecked,
		attributesChecked,
	};
}

function main() {
	const result = checkXmlControls();
	if (!result.ok) {
		for (const err of result.errors) {
			console.error(`INVALID XML CONTROL: ${err}`);
		}
		process.exit(1);
	}
	console.log(
		`check-xml-controls: OK (${result.elementsChecked} elements, ${result.attributesChecked} attributes across ${result.filesScanned} files)`,
	);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
	main();
}
