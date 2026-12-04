#!/usr/bin/env node
// CI gate: validates XML attributes on `ui5.misc.util.*` controls and elements
// in `packages/demo-app/webapp/**/*.xml` and non-archived `docs/**/*.md` XML
// snippets against the control metadata extracted from `packages/lib` and
// `@sapui5/types` (`$<Name>Settings`).
//
// Usage: node scripts/check-xml-controls.mjs

import { existsSync, globSync, readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { SaxesParser } from "saxes";
import ts from "typescript";
import { extractApiWithProgram } from "./docs/extract-api.mjs";

const DEFAULT_ROOT = resolve(import.meta.dirname, "..");

// UI5 XMLTemplateProcessor-only unprefixed directives that are valid in XMLViews
// but are NOT properties/aggregations/events in `$ManagedObjectSettings` / `$ControlSettings`.
const XMLVIEW_ELEMENT_DIRECTIVES = new Set(["binding", "metadataContexts"]);
const XMLVIEW_CONTROL_DIRECTIVES = new Set([...XMLVIEW_ELEMENT_DIRECTIVES, "class", "stashed"]);

// Fallback inherited attributes used ONLY when `buildControlAttributeMap` is called
// without a TypeScript `Program` (e.g. unit tests with a synthetic model). When a
// `Program` is provided, `@sapui5/types` (`$<Name>Settings`) is the single source of truth.
const FALLBACK_ELEMENT_ATTRS = new Set([
	...XMLVIEW_ELEMENT_DIRECTIVES,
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
	"validationSuccess",
	"validationError",
	"parseError",
	"formatError",
	"modelContextChange",
]);

const FALLBACK_CONTROL_ATTRS = new Set([
	...FALLBACK_ELEMENT_ATTRS,
	...XMLVIEW_CONTROL_DIRECTIVES,
	"visible",
	"busy",
	"busyIndicatorDelay",
	"busyIndicatorSize",
	"blocked",
	"fieldGroupIds",
	"validateFieldGroup",
]);

// Standard W3C XML and UI5 XMLView extension / preprocessor attribute namespaces.
const ALLOWED_ATTR_NAMESPACES = new Set([
	"http://www.w3.org/2000/xmlns/",
	"http://www.w3.org/XML/1998/namespace",
	"http://www.w3.org/2001/XMLSchema-instance",
	"http://www.w3.org/1999/xlink",
	"sap.ui.core",
	"sap.ui.dt",
	"sap.ui.fl",
]);

const ALLOWED_ATTR_NAMESPACE_PREFIXES = [
	"http://schemas.sap.com/sapui5/extension/",
	"http://schemas.sap.com/sapui5/preprocessorextension/",
];

const FENCE_RE = /^(`{3,}|~{3,})(.*)$/;

/**
 * Parse XML text using W3C XML 1.0 + Namespaces in XML 1.0 compliant `saxes`,
 * returning elements with resolved namespace URIs and 1-based line numbers.
 *
 * @param {string} xmlText
 * @param {{ baseLine?: number, fragment?: boolean }} [options]
 */
export function parseXmlElements(xmlText, options = {}) {
	const { baseLine = 1, fragment = false } = options;
	const lineOffset = baseLine - 1;
	/**
	 * @type {Array<{
	 *   tagName: string,
	 *   prefix: string,
	 *   localName: string,
	 *   namespaceUri: string,
	 *   line: number,
	 *   attributes: Array<{ name: string, prefix: string, local: string, uri: string, value: string, line: number }>,
	 * }>}
	 */
	const elements = [];
	/** @type {Array<{ message: string, line: number }>} */
	const parseErrors = [];

	const parser = new SaxesParser({ xmlns: true, position: true, fragment });
	/** @type {Map<string, number>} */
	let attrLines = new Map();
	let openTagLine = baseLine;

	parser.on("error", (err) => {
		parseErrors.push({
			message: err.message,
			line: parser.line + lineOffset,
		});
	});

	parser.on("opentagstart", () => {
		attrLines = new Map();
		// When a newline immediately follows `<TagName`, saxes has already advanced
		// `parser.line` past that newline by the time `opentagstart` fires.
		const prevChar = parser.position > 0 ? xmlText[parser.position - 1] : "";
		openTagLine = (prevChar === "\n" ? parser.line - 1 : parser.line) + lineOffset;
	});

	parser.on("attribute", (attr) => {
		attrLines.set(attr.name, parser.line + lineOffset);
	});

	parser.on("opentag", (tag) => {
		const attributes = Object.values(tag.attributes).map((attr) => ({
			name: attr.name,
			prefix: attr.prefix,
			local: attr.local,
			uri: attr.uri,
			value: attr.value,
			line: attrLines.get(attr.name) ?? openTagLine,
		}));

		elements.push({
			tagName: tag.name,
			prefix: tag.prefix,
			localName: tag.local,
			namespaceUri: tag.uri,
			line: openTagLine,
			attributes,
		});
	});

	parser.write(xmlText).close();
	return { elements, parseErrors };
}

/**
 * Extract all declared and inherited settings property names from a control's
 * generated `$<Name>Settings` interface via the TypeScript `TypeChecker`.
 *
 * @param {ts.Program} program
 * @param {string} absGenPath
 * @param {string} settingsType
 */
function readSettingsInterfaceProperties(program, absGenPath, settingsType) {
	const genSf = program.getSourceFile(absGenPath);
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
 * Collect all allowed XML attributes for a single control or element symbol.
 *
 * @param {any} sym
 * @param {any} mod
 * @param {ts.Program | undefined} program
 * @param {string} rootDir
 */
function collectAllowedControlAttrs(sym, mod, program, rootDir) {
	const meta = sym.ui5Metadata;
	const settingsProps =
		program && meta?.settingsType && mod.sourceFile
			? readSettingsInterfaceProperties(
					program,
					resolve(rootDir, mod.sourceFile).replace(/\.ts$/, ".gen.d.ts"),
					meta.settingsType,
				)
			: [];

	// When `$*Settings` was resolved from `@sapui5/types` + `.gen.d.ts`, use it
	// as the authoritative source of inherited UI5 metadata and add only the
	// XMLView-processor-only directives (`binding`, `class`, `stashed`).
	const baseAttrs =
		settingsProps.length > 0
			? sym.kind === "control"
				? XMLVIEW_CONTROL_DIRECTIVES
				: XMLVIEW_ELEMENT_DIRECTIVES
			: sym.kind === "control"
				? FALLBACK_CONTROL_ATTRS
				: FALLBACK_ELEMENT_ATTRS;

	const allowedAttrs = new Set([...baseAttrs, ...settingsProps]);
	for (const group of [meta?.properties, meta?.aggregations, meta?.associations, meta?.events]) {
		for (const entry of group ?? []) {
			allowedAttrs.add(entry.name);
		}
	}
	return allowedAttrs;
}

/**
 * Build a lookup map from control/element FQN (e.g.
 * `ui5.misc.util.gridvis.cellgrid.CellGrid`) to its allowed XML attribute set.
 *
 * @param {ReturnType<typeof extractApiWithProgram>["model"]} model
 * @param {ts.Program} [program]
 * @param {string} [rootDir]
 */
export function buildControlAttributeMap(model, program, rootDir = DEFAULT_ROOT) {
	/** @type {Map<string, { kind: "control" | "element", fqn: string, allowedAttrs: Set<string> }>} */
	const map = new Map();

	for (const mod of model.modules) {
		for (const sym of mod.symbols) {
			if (sym.kind !== "control" && sym.kind !== "element") continue;
			map.set(sym.fqn, {
				kind: sym.kind,
				fqn: sym.fqn,
				allowedAttrs: collectAllowedControlAttrs(sym, mod, program, rootDir),
			});
		}
	}

	return map;
}

/** @param {{ name: string, prefix: string, uri: string }} attr */
function isNamespaceDeclaration(attr) {
	return (
		attr.name === "xmlns" || attr.prefix === "xmlns" || attr.uri === "http://www.w3.org/2000/xmlns/"
	);
}

/** @param {{ uri: string }} attr */
function isAllowedNamespacedAttribute(attr) {
	if (ALLOWED_ATTR_NAMESPACES.has(attr.uri)) return true;
	return ALLOWED_ATTR_NAMESPACE_PREFIXES.some((prefix) => attr.uri.startsWith(prefix));
}

/**
 * Validate all non-xmlns attributes on a single control/element tag.
 *
 * @param {ReturnType<typeof parseXmlElements>["elements"][number]} el
 * @param {{ fqn: string, allowedAttrs: Set<string> }} control
 * @param {string} filePath
 * @param {string[]} errors
 */
function validateElementAttributes(el, control, filePath, errors) {
	let checked = 0;
	for (const attr of el.attributes) {
		if (isNamespaceDeclaration(attr)) continue;
		checked += 1;
		if (attr.prefix) {
			if (!isAllowedNamespacedAttribute(attr)) {
				errors.push(
					`${filePath}:${attr.line}: unknown namespaced attribute "${attr.name}" on <${el.tagName}> (${control.fqn})`,
				);
			}
			continue;
		}
		if (!control.allowedAttrs.has(attr.name)) {
			errors.push(
				`${filePath}:${attr.line}: unknown attribute "${attr.name}" on <${el.tagName}> (${control.fqn})`,
			);
		}
	}
	return checked;
}

/**
 * Validate a single XML document (or snippet) against `controlMap`.
 *
 * @param {string} xmlText
 * @param {ReturnType<typeof buildControlAttributeMap>} controlMap
 * @param {{ filePath: string, baseLine?: number, libraryPrefix?: string, strict?: boolean }} options
 */
export function validateXmlContent(xmlText, controlMap, options) {
	const { filePath, baseLine = 1, libraryPrefix = "ui5.misc.util", strict = true } = options;
	const { elements, parseErrors } = parseXmlElements(xmlText, {
		baseLine,
		fragment: !strict,
	});

	/** @type {string[]} */
	const errors = [];
	if (strict) {
		for (const err of parseErrors) {
			errors.push(`${filePath}:${err.line}: XML parse error: ${err.message}`);
		}
	}

	let elementsChecked = 0;
	let attributesChecked = 0;

	for (const el of elements) {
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
		attributesChecked += validateElementAttributes(el, control, filePath, errors);
	}

	return { ok: errors.length === 0, errors, elementsChecked, attributesChecked };
}

/**
 * Extract fenced `xml` code blocks from a Markdown file with their exact
 * 1-based starting line numbers, respecting CommonMark fence markers
 * (backticks or tildes of length >= 3).
 *
 * @param {string} markdown
 */
export function extractMarkdownXmlBlocks(markdown) {
	const lines = markdown.split(/\r?\n/);
	/** @type {Array<{ content: string, startLine: number }>} */
	const blocks = [];
	/** @type {{ char: string, len: number, isXml: boolean, startLine: number } | null} */
	let activeFence = null;
	/** @type {string[]} */
	let buf = [];

	for (let idx = 0; idx < lines.length; idx += 1) {
		const trimmed = lines[idx].trimStart();
		const match = FENCE_RE.exec(trimmed);
		if (match) {
			const [, marker, rest] = match;
			if (activeFence) {
				if (
					marker[0] === activeFence.char &&
					marker.length >= activeFence.len &&
					rest.trim() === ""
				) {
					if (activeFence.isXml) {
						blocks.push({ content: buf.join("\n"), startLine: activeFence.startLine });
					}
					buf = [];
					activeFence = null;
					continue;
				}
			} else {
				const lang = rest.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
				activeFence = {
					char: marker[0],
					len: marker.length,
					isXml: lang === "xml",
					startLine: idx + 2,
				};
				continue;
			}
		}
		if (activeFence?.isXml) buf.push(lines[idx]);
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

	const controlMap = buildControlAttributeMap(extracted.model, extracted.program, rootDir);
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
			strict: true,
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
					strict: false,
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
