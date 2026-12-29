import MarkdownIt from "markdown-it";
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

/** Read explicit HTML anchors and links only from actual HTML tokens.
 * @param {Token} token @param {Set<string>} anchors @param {string[]} links
 */
function readHtmlLinks(token, anchors, links) {
	for (const [tag] of token.content.matchAll(/<a\b[^>]*>/gi)) {
		for (const [, attribute, value] of tag.matchAll(
			/\s(href|name|id)\s*=\s*["']([^"']+)["']/gi,
		)) {
			if (attribute.toLowerCase() === "href") links.push(value);
			else anchors.add(value);
		}
	}
}

/** Collect links and heading targets for both source docs and built Markdown.
 * @param {Token[]} tokens
 */
export function markdownTargets(tokens) {
	/** @type {Set<string>} */
	const anchors = new Set();
	/** @type {string[]} */
	const links = [];
	for (const [i, token] of tokens.entries()) {
		if (token.type === "heading_open") {
			const title = tokens[i + 1].children?.map((t) => t.content).join("") ?? "";
			const slug = githubSlugify(title);
			let id = slug;
			for (let n = 1; anchors.has(id); n++) id = `${slug}-${n}`;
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

/** @param {string} source */
function imageTargets(source) {
	return new Set(
		markdown
			.parse(source, {})
			.flatMap((token) =>
				(token.children ?? []).flatMap((child) =>
					child.type === "image" ? [child.attrGet("src")] : [],
				),
			),
	);
}

/**
 * @param {string} source
 * @param {ReturnType<typeof parseSource>} events
 */
function* destinations(source, events) {
	/** @type {SourceToken[]} */
	const parents = [];
	let images;
	for (const [phase, token] of events) {
		if (["link", "image", "definition"].includes(token.type)) {
			if (phase === "enter") parents.push(token);
			else parents.pop();
			continue;
		}
		if (
			phase !== "enter" ||
			(token.type !== "resourceDestinationString" &&
				token.type !== "definitionDestinationString")
		)
			continue;
		const parent = parents.at(-1);
		if (!parent) continue;
		const target = markdown.utils.unescapeAll(
			source.slice(token.start.offset, token.end.offset),
		);
		let image = parent.type === "image";
		if (parent.type === "definition") {
			images ??= imageTargets(source);
			image = images.has(markdown.normalizeLink(target));
		}
		const first = source.lastIndexOf("\n", parent.start.offset - 1) + 1;
		const end = source.indexOf("\n", parent.end.offset);
		const standalone =
			parents.length === 1 &&
			parent.type === "image" &&
			source.slice(first, end === -1 ? source.length : end).trim() ===
				source.slice(parent.start.offset, parent.end.offset);
		yield { token, parent, target, image, standalone };
	}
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
	const text = source.replaceAll("\r\n", "\n");
	const events = parseSource(text);
	const edits = [];
	for (const { token, parent, target, image, standalone } of destinations(text, events)) {
		const replacement = resolveLink(target, image, standalone);
		if (!replacement) continue;
		if ("component" in replacement) {
			if (standalone)
				edits.push({
					from: parent.start.offset,
					to: parent.end.offset,
					value: replacement.component,
				});
			continue;
		}
		edits.push({ from: token.start.offset, to: token.end.offset, value: replacement.url });
		if (replacement.suffix && parent.type === "link") {
			edits.push({
				from: parent.end.offset,
				to: parent.end.offset,
				value: replacement.suffix,
			});
		}
	}
	if (expandSnippet) {
		for (const { line, start } of snippetLines(text, events)) {
			const value = expandSnippet(line);
			if (value !== null)
				edits.push({ from: start.offset, to: start.offset + line.length, value });
		}
	}
	let result = "";
	let cursor = 0;
	for (const { from, to, value } of edits.toSorted((a, b) => a.from - b.from)) {
		result += text.slice(cursor, from) + value;
		cursor = to;
	}
	return result + text.slice(cursor);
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
	const space = text.startsWith("`") || text.endsWith("`") ? " " : "";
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
