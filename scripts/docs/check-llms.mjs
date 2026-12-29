import { readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";
import { markdown, markdownTargets } from "./markdown.mjs";
import {
	SOURCE_PREFIXES,
	PROJECT_BASE,
	resolveLlmsUrlBase,
	resolveRepoRefFromBase,
	SITE_ORIGIN,
	SKILL_PATH,
} from "./versions.mjs";

/** Match clean VitePress routes as well as exact, case-sensitive filenames.
 * @param {Set<string>} files
 * @param {string} path
 */
export function hasDistTarget(files, path) {
	if (!path || path.endsWith("/")) return files.has(path + "index.html");
	return files.has(path) || files.has(path + ".html") || files.has(path + "/index.html");
}

/** @import Token from "markdown-it/lib/token.mjs" */

/** @param {Token[]} tokens @param {string[]} errors */
function checkIndex(tokens, errors) {
	if (tokens[0]?.tag !== "h1" || tokens[1]?.content !== "ui5-lib-misc-util") {
		errors.push("llms.txt is missing the top-level `# ui5-lib-misc-util` heading");
	}
	if (!tokens.some((token) => token.type === "blockquote_open")) {
		errors.push("llms.txt is missing the summary blockquote (`> ...`)");
	}
	for (const { children, content } of tokens) {
		if (children?.[0]?.type === "link_open" && content.endsWith(":")) {
			errors.push(`llms.txt: summary ends with dangling colon: ${content.slice(0, 80)}`);
		}
		if (
			children?.some(
				(child) => child.type === "html_inline" && /^<kbd\b/i.test(child.content),
			)
		) {
			errors.push("llms.txt contains raw `<kbd>` HTML tag");
		}
	}
}

/** Check the metadata agents use for discovery separately from the instructions.
 * @param {string} source @param {string[]} errors
 */
function skillBody(source, errors) {
	const lines = source.split(/\r?\n/);
	const end = lines.indexOf("---", 1);
	if (lines[0] !== "---" || end < 0) {
		errors.push(`${SKILL_PATH}: missing YAML frontmatter`);
		return source;
	}
	try {
		const info = load(lines.slice(1, end).join("\n"));
		if (
			!info ||
			typeof info !== "object" ||
			!("name" in info) ||
			info.name !== SKILL_PATH.split("/").at(-2) ||
			!("description" in info) ||
			typeof info.description !== "string" ||
			!info.description.trim()
		) {
			errors.push(`${SKILL_PATH}: expected a name matching the directory and a description`);
		}
	} catch (error) {
		errors.push(`${SKILL_PATH}: invalid YAML frontmatter: ${error}`);
	}
	return lines.slice(end + 1).join("\n");
}

/**
 * @param {string} name
 * @param {string} source
 * @param {string[]} errors
 */
function inspectMarkdown(name, source, errors) {
	const tokens = markdown.parse(name === SKILL_PATH ? skillBody(source, errors) : source, {});
	if (name === "llms.txt") checkIndex(tokens, errors);
	const hasBody = tokens.some(
		(token) =>
			token.type === "paragraph_open" ||
			token.type === "table_open" ||
			((token.type === "fence" || token.type === "code_block") && token.content.trim()),
	);
	if (!hasBody) errors.push(`${name}: empty document or missing body`);
	for (const token of tokens) {
		for (const child of token.children ?? []) {
			if (child.type === "text" && /^<<<\s+/m.test(child.content)) {
				errors.push(`${name}: unexpanded snippet include`);
			}
			if (child.type === "text" && child.content.includes("{@link")) {
				errors.push(`${name}: contains raw JSDoc \`{@link\` syntax`);
			}
		}
	}
	return markdownTargets(tokens);
}

/** Repository links in Markdown and rendered HTML must match the snapshot.
 * @param {string} target @param {string} name @param {string} repoRef @param {string[]} errors
 */
export function checkSourceLink(target, name, repoRef, errors) {
	for (const prefix of SOURCE_PREFIXES) {
		if (target.startsWith(prefix) && !target.startsWith(`${prefix}${repoRef}/`)) {
			errors.push(`${name}: unexpected repository ref in ${target} (expected ${repoRef})`);
		}
	}
}

/**
 * Extract a site-relative path from a public link.
 * @param {string} target
 * @param {string} name
 * @param {string} urlBase
 * @param {string} root
 * @param {string} repoRef
 * @param {string[]} errors
 */
function siteTarget(target, name, urlBase, root, repoRef, errors) {
	const url = target.startsWith("#")
		? new URL(name + target, urlBase)
		: URL.parse(target.startsWith("//") ? "https:" + target : target);
	if (!url) {
		errors.push(`${name}: unresolved relative link ${target}`);
		return undefined;
	}
	if (url.origin !== SITE_ORIGIN) {
		checkSourceLink(url.href, name, repoRef, errors);
		return undefined;
	}
	if (url.pathname === root.slice(0, -1)) url.pathname = root;
	if (!url.pathname.startsWith(root)) {
		if (url.pathname.startsWith(PROJECT_BASE))
			errors.push(`${name}: unexpected site base in ${target} (expected ${urlBase})`);
		return undefined;
	}
	try {
		const path = decodeURIComponent(url.pathname.slice(root.length));
		return { path, anchor: decodeURIComponent(url.hash.slice(1)) };
	} catch {
		errors.push(`${name}: malformed URL escape in ${target}`);
		return undefined;
	}
}

/** @param {string} distDir @param {Set<string>} files @param {string[]} errors */
function readArtifacts(distDir, files, errors) {
	const sources = new Set(["llms.txt", "llms-full.txt", SKILL_PATH]);
	for (const file of files) {
		if (file.endsWith(".md") && !file.startsWith("demo/")) sources.add(file);
		if (
			(file.startsWith("guides/") || file.startsWith("api/")) &&
			file !== "api/index.html" &&
			file.endsWith(".html")
		) {
			sources.add(file.slice(0, -5) + ".md");
		}
	}
	/** @type {Map<string, ReturnType<typeof inspectMarkdown>>} */
	const documents = new Map();
	for (const name of sources) {
		if (!files.has(name)) {
			errors.push(`Missing generated ${name} in built site output`);
			continue;
		}
		documents.set(
			name,
			inspectMarkdown(name, readFileSync(join(distDir, name), "utf8"), errors),
		);
	}
	return documents;
}

/**
 * Validate the compact index, bundle, skill and every standalone guide and API
 * page. Derive expected pages from HTML too, so dropping both a file and its
 * index entry cannot hide a missing Markdown counterpart.
 * @param {string} distDir
 * @param {string} base
 * @param {Set<string>} files
 */
export function checkLlmsArtifacts(distDir, base, files) {
	/** @type {string[]} */
	const errors = [];
	const urlBase = resolveLlmsUrlBase(base);
	const root = new URL(urlBase).pathname;
	const repoRef = resolveRepoRefFromBase(base);
	const documents = readArtifacts(distDir, files, errors);
	const indexed = new Set();
	for (const [name, { links }] of documents) {
		for (const link of links) {
			const local = siteTarget(link, name, urlBase, root, repoRef, errors);
			if (!local) continue;
			const { path, anchor } = local;
			if (name === "llms.txt") indexed.add(path);
			if (!hasDistTarget(files, path)) {
				errors.push(`${name}: broken site link ${link}`);
			} else if (anchor && documents.has(path) && !documents.get(path)?.anchors.has(anchor)) {
				errors.push(`${name}: missing Markdown anchor in ${link}`);
			}
		}
	}
	for (const name of documents.keys()) {
		if (name !== "llms.txt" && !indexed.has(name))
			errors.push(`llms.txt: missing link to ${name}`);
	}
	return errors;
}
