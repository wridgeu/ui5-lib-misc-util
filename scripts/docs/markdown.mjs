import MarkdownIt from "markdown-it";
import { parseFragment } from "parse5";
import { parse, postprocess, preprocess } from "micromark";

// Match the site's block syntax, including HTML, tables, and both kinds of fences.
export const markdown = new MarkdownIt({ html: true });

/** Match the site's heading anchors, preserving a dash for each space.
 * @param {string} heading
 */
export function githubSlugify(heading) {
	return heading
		.toLowerCase()
		.replace(/<[^>]*>/g, "")
		.replace(/[^\w\s-]/g, "")
		.trim()
		.replaceAll(" ", "-");
}

/** @import Token from "markdown-it/lib/token.mjs" */

/** Read actual tags, including quoted attributes and embedded images, in
 * Markdown HTML blocks and in the built pages. Comments have no children.
 * @param {string} html
 */
export function* htmlTargets(html) {
	const pending = parseFragment(html).childNodes.slice();
	for (const node of pending) {
		if (!("tagName" in node)) continue;
		pending.push(...node.childNodes);
		if (node.tagName !== "a" && node.tagName !== "img") continue;
		const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
		const image = node.tagName === "img";
		yield {
			image,
			url: image ? attrs.src : attrs.href,
			id: attrs.id,
			name: attrs.name,
			opensNewTab: attrs.target?.toLowerCase() === "_blank",
		};
	}
}

/** @param {Token} token @param {Set<string>} anchors @param {string[]} links */
function readHtmlLinks(token, anchors, links) {
	for (const { url, id, name, image } of htmlTargets(token.content)) {
		if (url) links.push(url);
		if (id) anchors.add(id);
		if (name && !image) anchors.add(name);
	}
}

/** Collect links and heading targets for both source docs and built Markdown.
 * @param {Token[]} tokens
 */
export function markdownTargets(tokens) {
	/** @type {Set<string>} */
	const anchors = new Set();
	const headings = new Set();
	/** @type {string[]} */
	const links = [];
	for (const [i, token] of tokens.entries()) {
		if (token.type === "heading_open") {
			const title = tokens[i + 1].children?.map((t) => t.content).join("") ?? "";
			const slug = githubSlugify(title);
			let id = slug;
			for (let n = 1; headings.has(id); n++) id = `${slug}-${n}`;
			headings.add(id);
			anchors.add(id);
		}
		if (token.type === "html_block") readHtmlLinks(token, anchors, links);
		for (const child of token.children ?? []) {
			if (child.type === "html_inline") readHtmlLinks(child, anchors, links);
			if (child.type === "link_open") links.push(child.attrGet("href") ?? "");
			if (child.type === "image") links.push(child.attrGet("src") ?? "");
		}
	}
	return { links, anchors };
}

// micromark gives exact source offsets, including nested destinations, code
// spans and reference definitions. Keep markdown-it as the independent reader
// for the generated Markdown, matching the site renderer.
/** @param {string} source */
function parseSource(source) {
	return postprocess(
		parse()
			.document()
			.write(preprocess()(source, undefined, true)),
	);
}

/** @typedef {ReturnType<typeof parseSource>[number][1]} SourceToken */

/** A snippet directive must be plain text at the beginning of a source line.
 * @param {string} source
 * @param {ReturnType<typeof parseSource>} [events]
 */
export function* snippetLines(source, events = parseSource(source)) {
	for (const [phase, { type, start }] of events) {
		if (
			phase !== "enter" ||
			type !== "data" ||
			start.column !== 1 ||
			!source.startsWith("<<<", start.offset)
		)
			continue;
		const end = source.indexOf("\n", start.offset);
		const line = source.slice(start.offset, end === -1 ? source.length : end).trimEnd();
		yield { line, start };
	}
}

/** @typedef {{ node: SourceToken, id: string, labelEnd: number, title: string, destination?: SourceToken, standalone: boolean, inline: boolean }} SourceLink */

/** @param {string} source @param {SourceToken} node */
function isStandaloneImage(source, node) {
	if (node.type !== "image") return false;
	const first = source.lastIndexOf("\n", node.start.offset - 1) + 1;
	const end = source.indexOf("\n", node.end.offset);
	return (
		source.slice(first, end === -1 ? source.length : end).trim() ===
		source.slice(node.start.offset, node.end.offset)
	);
}

/** @param {SourceLink} link @param {SourceToken} node
 * @param {ReturnType<typeof parseSource>[number][2]} context
 */
function recordLinkPart(link, node, context) {
	switch (node.type) {
		case "resource":
			link.inline = true;
			break;
		case "label":
			link.labelEnd = node.end.offset;
			break;
		case "labelText":
		case "referenceString":
		case "definitionLabelString":
			link.id = markdown.utils.normalizeReference(context.sliceSerialize(node));
			break;
		case "definitionTitle":
			link.title = " " + context.sliceSerialize(node);
			break;
		case "resourceDestinationString":
		case "definitionDestinationString":
			link.destination = node;
			break;
	}
}

/** Match a reference by its label, including collapsed and shortcut uses.
 * Separate definitions may share a URL while serving different roles.
 * @param {string} source
 * @param {ReturnType<typeof parseSource>} events
 */
function sourceLinks(source, events) {
	/** @type {SourceLink[]} */
	const stack = [];
	const targets = [];
	const references = [];
	for (const [phase, node, context] of events) {
		if (["link", "image", "definition"].includes(node.type)) {
			if (phase === "enter") {
				stack.push({
					node,
					id: "",
					labelEnd: node.end.offset,
					title: "",
					inline: false,
					standalone: stack.length === 0 && isStandaloneImage(source, node),
				});
			} else {
				const link = stack.pop();
				if (!link) continue;
				if (link.destination || node.type === "definition") targets.push(link);
				else if (!link.inline && link.id) references.push(link);
			}
			continue;
		}
		const link = stack.at(-1);
		if (!link || phase !== "enter") continue;
		recordLinkPart(link, node, context);
	}
	return { targets, references: Map.groupBy(references, (link) => link.id) };
}

/** @typedef {{from: number, to: number, value: string}} Edit */

/** @param {string} url */
function hasUnbalancedParens(url) {
	let depth = 0;
	for (const ch of url) {
		if (ch === "(") depth++;
		else if (ch === ")" && --depth < 0) return true;
	}
	return depth !== 0;
}

/** Escape angle brackets that would prematurely terminate a `<...>` destination.
 * @param {string} url
 */
function escapeAngleBrackets(url) {
	return url.replaceAll("<", "%3C").replaceAll(">", "%3E");
}

/** Keep rewritten raw destinations valid CommonMark when fragments contain `)` or spaces.
 * @param {string} url @param {string} source @param {number} from
 */
function formatDestination(url, source, from) {
	const safe = escapeAngleBrackets(url);
	if (source[from - 1] === "<") return safe;
	if (/[\s<>]/.test(url) || hasUnbalancedParens(url)) return `<${safe}>`;
	return url;
}

/**
 * @param {string} source
 * @param {ReturnType<typeof parseSource>} events
 * @param {LinkResolver} resolveLink
 * @returns {Generator<Edit>}
 */
function* linkEdits(source, events, resolveLink) {
	const { targets, references } = sourceLinks(source, events);
	for (const link of targets) {
		const { node, destination, id, standalone, title } = link;
		const isDefinition = node.type === "definition";
		const uses = isDefinition ? (references.get(id) ?? []) : [link];
		// CommonMark uses the first definition of a label, even if its URL is empty.
		if (isDefinition) references.delete(id);
		if (!uses.length || !destination) continue;
		const from = destination.start.offset;
		const to = destination.end.offset;
		const target = markdown.utils.unescapeAll(source.slice(from, to));
		const image = uses.every((use) => use.node.type === "image");
		const replacement = resolveLink(target, image, standalone);
		if (!replacement) continue;
		if ("component" in replacement) {
			if (standalone)
				yield {
					from: node.start.offset,
					to: node.end.offset,
					value: replacement.component,
				};
			continue;
		}
		yield { from, to, value: formatDestination(replacement.url, source, from) };
		yield* usageEdits(uses, target, replacement, resolveLink, title, image, isDefinition);
	}
}

/**
 * @param {SourceLink[]} uses @param {string} target
 * @param {{url: string, suffix?: string}} replacement
 * @param {LinkResolver} resolveLink @param {string} title @param {boolean} image
 * @param {boolean} isDefinition
 * @returns {Generator<Edit>}
 */
function* usageEdits(uses, target, replacement, resolveLink, title, image, isDefinition) {
	for (const use of uses) {
		const end = use.node.end.offset;
		if (use.node.type === "link" && replacement.suffix) {
			yield { from: end, to: end, value: replacement.suffix };
		}
		// A shared label may need two URLs (e.g. a raw image and a download),
		// and a standalone reference image may upgrade to an interactive component.
		if (isDefinition && use.node.type === "image" && (!image || use.standalone)) {
			const img = resolveLink(target, true, use.standalone);
			if (!img) continue;
			if ("component" in img) {
				if (use.standalone) {
					yield { from: use.node.start.offset, to: end, value: img.component };
				}
			} else if (img.url !== replacement.url) {
				yield {
					from: use.labelEnd,
					to: end,
					value: `(<${escapeAngleBrackets(img.url)}>${title})`,
				};
			}
		}
	}
}

/** @param {string} text @param {Edit[]} edits */
function applyEdits(text, edits) {
	let result = "";
	let cursor = 0;
	for (const { from, to, value } of edits.toSorted((a, b) => a.from - b.from)) {
		if (from < cursor) throw new Error(`Overlapping Markdown edits at offset ${from}`);
		result += text.slice(cursor, from) + value;
		cursor = to;
	}
	return result + text.slice(cursor);
}

/**
 * Rewrite destinations while preserving labels, angle brackets, titles, and
 * the original block markup. Only standalone images can become Vue components.
 * @typedef {(target: string, image: boolean, standalone: boolean) =>
 *   {url: string, suffix?: string} | {component: string} | undefined} LinkResolver
 * @param {string} source
 * @param {LinkResolver} resolveLink
 * @param {(line: string) => string | null} [expandSnippet]
 */
export function rewriteMarkdown(source, resolveLink, expandSnippet) {
	let text = source.replaceAll("\r\n", "\n");
	let events = parseSource(text);
	if (expandSnippet) {
		const edits = [];
		for (const { line, start } of snippetLines(text, events)) {
			const value = expandSnippet(line);
			if (value !== null)
				edits.push({ from: start.offset, to: start.offset + line.length, value });
		}
		if (edits.length) {
			// A directive consumes its line, including anything that looks like a link.
			text = applyEdits(text, edits);
			events = parseSource(text);
		}
	}
	return applyEdits(text, [...linkEdits(text, events, resolveLink)]);
}

/** @param {string} text @param {number} minimum */
function ticks(text, minimum) {
	return "`".repeat(Math.max(minimum, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)));
}

/** Preserve backticks in TypeScript template literals and Markdown examples.
 * @param {string} text
 */
export function codeSpan(text) {
	const delimiter = ticks(text, 1);
	const padded = text.startsWith(" ") && text.endsWith(" ") && text.trim().length > 0;
	const space = padded || text.startsWith("`") || text.endsWith("`") ? " " : "";
	return delimiter + space + text + space + delimiter;
}

/** @param {string} code @param {string} [language] */
export function fencedCode(code, language = "ts") {
	const fence = ticks(code, 3);
	return `${fence}${language}\n${code}\n${fence}`;
}

/** Convert JSDoc links into Markdown before rendering the site or extracting a summary.
 * @param {string} text
 */
export function preprocessJSDoc(text) {
	return text.replace(
		/\{@link(?:code|plain)?\s+([^}|\s]+)(?:[\s|]+([^}]+))?\}/g,
		(_match, target, label) => {
			const display = label?.trim();
			if (/^https?:\/\//i.test(target)) return `[${display || target}](${target})`;
			return codeSpan(display || target.replace(/^module:/, ""));
		},
	);
}

/** Keep code spans intact, even when their content looks like an HTML tag.
 * @param {string} text
 */
export function stripInlineMarkdown(text) {
	const tokens = markdown.parseInline(preprocessJSDoc(text), {})[0].children ?? [];
	return tokens
		.map((token) => {
			switch (token.type) {
				case "code_inline":
					return codeSpan(token.content);
				case "html_inline":
					return /^<br\s*\/?>$/i.test(token.content) ? " " : "";
				case "softbreak":
				case "hardbreak":
					return " ";
				case "image":
				case "text":
					return token.content;
				default:
					return "";
			}
		})
		.join("")
		.replace(/\s+/g, " ")
		.trim();
}
