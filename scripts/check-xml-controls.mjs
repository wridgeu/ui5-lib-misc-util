#!/usr/bin/env node
// CI gate: validates XML attributes on `ui5.misc.util.*` controls and elements
// in `packages/demo-app/webapp/**/*.xml` and non-archived `docs/**/*.md` XML
// snippets against the control metadata extracted from `packages/lib` and
// `@openui5/types` (`$<Name>Settings`).
//
// Usage: node scripts/check-xml-controls.mjs

import { existsSync, globSync, readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { SAXParser, SaxEventType } from "sax-wasm";
import * as ts from "typescript/ast";
import { extractApiWithProgram } from "./docs/extract-api.mjs";

/** @import * as tsc from "typescript/sync" */

/**
 * @typedef {{name:string}[]} NamedEntries
 * @typedef {{kind:string, fqn:string, ui5Metadata?: {
 *   settingsType?: string | null, properties: NamedEntries, aggregations: NamedEntries,
 *   associations: NamedEntries, events: NamedEntries
 * } | null}} XmlSymbol
 * @typedef {{library:string, modules: {sourceFile:string, symbols:XmlSymbol[]}[]}} XmlModel
 */

const DEFAULT_ROOT = resolve(import.meta.dirname, "..");
const SAX_WASM_BUFFER = readFileSync(new URL(import.meta.resolve("sax-wasm/lib/sax-wasm.wasm")));
const sharedParser = new SAXParser(SaxEventType.OpenTag | SaxEventType.CloseTag);
if (!(await sharedParser.prepareWasm(SAX_WASM_BUFFER))) {
	throw new Error("Failed to initialize sax-wasm WebAssembly module");
}

// UI5 XMLTemplateProcessor-only unprefixed directives that are valid in XMLViews
// but are NOT properties/aggregations/events in `$ManagedObjectSettings` / `$ControlSettings`.
const XMLVIEW_ELEMENT_DIRECTIVES = new Set(["binding", "metadataContexts"]);
const XMLVIEW_CONTROL_DIRECTIVES = new Set([...XMLVIEW_ELEMENT_DIRECTIVES, "class", "stashed"]);

// Fallback inherited attributes used ONLY when `buildControlAttributeMap` is called
// without a TypeScript `Program` (e.g. unit tests with a synthetic model). When a
// `Program` is provided, `@openui5/types` (`$<Name>Settings`) is the single source of truth.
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

const ROOT_NAMESPACES = new Map([
	["xml", "http://www.w3.org/XML/1998/namespace"],
	["xmlns", "http://www.w3.org/2000/xmlns/"],
]);

/** @param {string} qname */
function splitQName(qname) {
	const colonIdx = qname.indexOf(":");
	return colonIdx === -1
		? { prefix: "", local: qname }
		: { prefix: qname.slice(0, colonIdx), local: qname.slice(colonIdx + 1) };
}

/**
 * Build a child XML namespace scope from the parent scope and `xmlns*` attributes.
 *
 * @param {Map<string, string> | undefined} parentScope
 * @param {import("sax-wasm").Attribute[]} attributes
 */
function buildNamespaceScope(parentScope, attributes) {
	const scope = new Map(parentScope);
	for (const attr of attributes) {
		const attrName = attr.name.value;
		if (attrName === "xmlns") {
			scope.set("", attr.value.value);
		} else if (attrName.startsWith("xmlns:")) {
			scope.set(attrName.slice("xmlns:".length), attr.value.value);
		}
	}
	return scope;
}

/**
 * Resolve a `sax-wasm` `OpenTag` into an element record and push its scope.
 *
 * @param {import("sax-wasm").Tag} tag
 * @param {number} baseLine
 * @param {Array<{ name: string, line: number, scope: Map<string, string> }>} stack
 */
function recordOpenTag(tag, baseLine, stack) {
	const scope = buildNamespaceScope(stack.at(-1)?.scope, tag.attributes);
	const { prefix, local } = splitQName(tag.name);
	const tagLine = tag.openStart.line + baseLine;
	const attributes = tag.attributes.map((attr) => {
		const attrName = attr.name.value;
		const parts = splitQName(attrName);
		const uri =
			attrName === "xmlns"
				? "http://www.w3.org/2000/xmlns/"
				: parts.prefix
					? (scope.get(parts.prefix) ?? "")
					: "";
		return {
			name: attrName,
			prefix: parts.prefix,
			local: parts.local,
			uri,
			value: attr.value.value,
			line: attr.name.start.line + baseLine,
		};
	});

	stack.push({ name: tag.name, line: tagLine, scope });
	return {
		tagName: tag.name,
		prefix,
		localName: local,
		namespaceUri: scope.get(prefix) ?? "",
		line: tagLine,
		attributes,
	};
}

/**
 * Validate a `sax-wasm` `CloseTag` against the open-tag stack.
 *
 * @param {import("sax-wasm").Tag} tag
 * @param {number} baseLine
 * @param {Array<{ name: string, line: number, scope: Map<string, string> }>} stack
 * @param {Array<{ message: string, line: number }>} parseErrors
 */
function recordCloseTag(tag, baseLine, stack, parseErrors) {
	const top = stack.length > 1 ? stack.pop() : undefined;
	const isSyntheticClose =
		!tag.selfClosing &&
		tag.closeStart.line === tag.closeEnd.line &&
		tag.closeStart.character === tag.closeEnd.character;
	if (isSyntheticClose) {
		parseErrors.push({
			message: `unclosed tag <${tag.name}>`,
			line: tag.openStart.line + baseLine,
		});
	} else if (!top || top.name !== tag.name) {
		const closeLine = (tag.closeStart?.line ?? tag.openStart.line) + baseLine;
		parseErrors.push({
			message: `mismatched closing tag </${tag.name}>${top ? ` (expected </${top.name}>)` : ""}`,
			line: closeLine,
		});
	}
}

/**
 * Parse XML text using `sax-wasm` (the same Rust/WASM XML parser used by
 * `@ui5/linter`), returning elements with resolved XML namespace URIs and
 * exact 1-based line numbers for tags and attributes.
 *
 * @param {string} xmlText
 * @param {{ baseLine?: number }} [options]
 */
export function parseXmlElements(xmlText, options = {}) {
	const { baseLine = 1 } = options;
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
	/** @type {Array<{ name: string, line: number, scope: Map<string, string> }>} */
	const stack = [{ name: "", line: baseLine, scope: ROOT_NAMESPACES }];

	sharedParser.eventHandler = (event, data) => {
		if (event === SaxEventType.OpenTag) {
			elements.push(
				recordOpenTag(/** @type {import("sax-wasm").Tag} */ (data), baseLine, stack),
			);
		} else if (event === SaxEventType.CloseTag) {
			recordCloseTag(
				/** @type {import("sax-wasm").Tag} */ (data),
				baseLine,
				stack,
				parseErrors,
			);
		}
	};

	sharedParser.write(Buffer.from(xmlText, "utf8"));
	sharedParser.end();

	while (stack.length > 1) {
		const unclosed = stack.pop();
		if (unclosed) {
			parseErrors.push({
				message: `unclosed tag <${unclosed.name}>`,
				line: unclosed.line,
			});
		}
	}

	return { elements, parseErrors };
}

/**
 * Extract all declared and inherited settings property names from a control's
 * generated `$<Name>Settings` interface via the TypeScript checker.
 *
 * @param {tsc.Program} program
 * @param {string} absGenPath
 * @param {string} settingsType
 */
function readSettingsInterfaceProperties(program, absGenPath, settingsType) {
	const genSf = program.getSourceFile(absGenPath);
	if (!genSf) return [];

	const checker = program.getProject().checker;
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
		node.forEachChild(visit);
	}

	visit(genSf);
	return names;
}

/**
 * Collect all allowed XML attributes for a single control or element symbol.
 *
 * @param {XmlSymbol} sym
 * @param {{sourceFile:string}} mod
 * @param {tsc.Program | undefined} program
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

	// When `$*Settings` was resolved from `@openui5/types` + `.gen.d.ts`, use it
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
 * `ui5.misc.util.spatial.cellgrid.CellGrid`) to its allowed XML attribute set.
 *
 * @param {XmlModel} model
 * @param {tsc.Program} [program]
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
		attr.name === "xmlns" ||
		attr.prefix === "xmlns" ||
		attr.uri === "http://www.w3.org/2000/xmlns/"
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
	const { elements, parseErrors } = parseXmlElements(xmlText, { baseLine });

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
 *   model?: XmlModel,
 *   program?: tsc.Program,
 *   xmlDir?: string,
 *   docsDir?: string,
 *   includeDocsSnippets?: boolean,
 * }} [options]
 */
export function checkXmlControls(options = {}) {
	const rootDir = resolve(options.rootDir ?? DEFAULT_ROOT);
	const extracted =
		options.model !== undefined
			? { model: options.model, program: options.program, ownedProgram: undefined }
			: (() => {
					const fresh = extractApiWithProgram({ rootDir });
					return {
						model: fresh.model,
						program: fresh.program,
						ownedProgram: fresh.program,
					};
				})();
	using _ownedProgram = extracted.ownedProgram;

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

if (import.meta.main) {
	main();
}
