import MarkdownIt from "markdown-it";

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

/**
 * Use the parser's source ranges to preserve code blocks verbatim. Table cells
 * have no individual line ranges, so use the row's range once for all cells.
 * @param {string} source
 */
export function* inlineBlocks(source) {
	for (const { type, map } of markdown.parse(source, {})) {
		if (map && (type === "inline" || type === "tr_open")) yield map;
	}
}

/**
 * The inline parser has advanced to the end of a link. Locate the destination
 * without guessing where a label, nested parentheses or title ends.
 * @param {import("markdown-it/lib/rules_inline/state_inline.mjs").default} state
 * @param {number} start
 * @param {boolean} image
 */
function inlineDestination(state, start, image) {
	const { src: block, pos: end } = state;
	const labelEnd = markdown.helpers.parseLinkLabel(state, start + Number(image), !image);
	if (labelEnd < 0 || block[labelEnd + 1] !== "(") return undefined;
	let destStart = labelEnd + 2;
	while (destStart < end && /\s/.test(block[destStart])) destStart++;
	const dest = markdown.helpers.parseLinkDestination(block, destStart, end);
	if (!dest.ok) return undefined;
	return { labelEnd, destStart, dest };
}

/**
 * Rewrite only the destinations of live inline links and images. Token offsets
 * preserve the original Markdown (including title, emphasis and Vue syntax).
 * @typedef {(target: string, image: boolean, standalone: boolean) =>
 *   {url: string, suffix?: string} | {component: string} | undefined} LinkResolver
 * @param {string} block
 * @param {LinkResolver} resolveLink
 * @returns {string}
 */
function rewriteInlineLinks(block, resolveLink) {
	if (!block.includes("](")) return block;
	const state = new markdown.inline.State(block, markdown, {}, []);
	let result = "";
	let cursor = 0;
	while (state.pos < state.posMax) {
		const start = state.pos;
		markdown.inline.skipToken(state);
		const end = state.pos;
		const image = block.startsWith("![", start);
		if (end === start + 1 || (!image && block[start] !== "[")) continue;
		const destination = inlineDestination(state, start, image);
		if (!destination) continue;
		const { labelEnd, destStart, dest } = destination;
		const replacement = resolveLink(dest.str, image, block.trim() === block.slice(start, end));
		result += block.slice(cursor, start);
		if (replacement && "component" in replacement) {
			result += replacement.component;
		} else {
			const label = block.slice(start + 1, labelEnd);
			// A clickable image has two independent destinations.
			const content =
				!image && label.includes("![") ? rewriteInlineLinks(label, resolveLink) : label;
			result += block[start] + content + block.slice(labelEnd, destStart);
			result += replacement?.url ?? block.slice(destStart, dest.pos);
			result += block.slice(dest.pos, end) + (replacement?.suffix ?? "");
		}
		cursor = end;
	}
	return result + block.slice(cursor);
}

/**
 * Preserve original block markup while rewriting links and expanding optional
 * VitePress snippet includes outside fenced and indented code blocks.
 * @param {string} source
 * @param {LinkResolver} resolveLink
 * @param {(line: string) => string | null} [expandSnippet]
 */
export function rewriteMarkdown(source, resolveLink, expandSnippet) {
	const lines = source.split(/\r?\n/);
	const output = [];
	let cursor = 0;
	for (const [first, end] of inlineBlocks(source)) {
		output.push(...lines.slice(cursor, first));
		const block = lines.slice(first, end).join("\n");
		const rewritten = rewriteInlineLinks(block, resolveLink);
		if (expandSnippet && rewritten.includes("<<<")) {
			output.push(...rewritten.split("\n").map((line) => expandSnippet(line) ?? line));
		} else {
			output.push(rewritten);
		}
		cursor = end;
	}
	return [...output, ...lines.slice(cursor)].join("\n");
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
