import { readFileSync } from "node:fs";
import { join } from "node:path";
import { githubSlugify, markdown } from "./markdown.mjs";
import {
	GITHUB_REPO_URL,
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
		if (children?.some((child) => child.type === "text" && child.content.includes("{@link"))) {
			errors.push("llms.txt contains raw JSDoc `{@link` syntax");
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

/** @param {Token[]} tokens */
function collectAnchors(tokens) {
	const anchors = new Set();
	for (const [i, token] of tokens.entries()) {
		if (token.type === "heading_open") {
			const title = tokens[i + 1].children?.map((t) => t.content).join("") ?? "";
			const slug = githubSlugify(title);
			let id = slug;
			for (let n = 1; anchors.has(id); n++) id = `${slug}-${n}`;
			anchors.add(id);
		}
	}
	return anchors;
}

/**
 * @param {string} name
 * @param {string} source
 * @param {string[]} errors
 */
function inspectMarkdown(name, source, errors) {
	const tokens = markdown.parse(source, {});
	if (name === "llms.txt") checkIndex(tokens, errors);
	const hasBody = tokens.some(
		(token) =>
			token.type === "paragraph_open" || (token.type === "fence" && token.content.trim()),
	);
	if (!hasBody) errors.push(`${name}: empty document or missing body`);
	const links = [];
	for (const token of tokens) {
		for (const child of token.children ?? []) {
			if (child.type === "link_open") links.push(child.attrGet("href") ?? "");
			if (child.type === "image") links.push(child.attrGet("src") ?? "");
			if (child.type === "text" && /^<<<\s+/m.test(child.content)) {
				errors.push(`${name}: unexpanded snippet include`);
			}
		}
	}
	return { links, anchors: collectAnchors(tokens) };
}

/**
 * Extract a site-relative path from a public link. External links are allowed,
 * but repository links in a snapshot must point to the matching revision.
 * @param {string} target
 * @param {string} name
 * @param {string} urlBase
 * @param {string} repoRef
 * @param {string[]} errors
 */
function siteTarget(target, name, urlBase, repoRef, errors) {
	const url = target.startsWith("#") ? new URL(name + target, urlBase) : URL.parse(target);
	if (!url) {
		errors.push(`${name}: unresolved relative link ${target}`);
		return undefined;
	}
	if (url.origin !== SITE_ORIGIN) {
		const sources = [
			`${GITHUB_REPO_URL}/blob/`,
			`${GITHUB_REPO_URL}/tree/`,
			"https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/",
		];
		for (const prefix of sources) {
			if (target.startsWith(prefix) && !target.startsWith(`${prefix}${repoRef}/`)) {
				errors.push(
					`${name}: unexpected repository ref in ${target} (expected ${repoRef})`,
				);
			}
		}
		return undefined;
	}
	if (!url.href.startsWith(urlBase)) {
		if (url.pathname.startsWith(PROJECT_BASE))
			errors.push(`${name}: unexpected site base in ${target} (expected ${urlBase})`);
		return undefined;
	}
	try {
		const path = decodeURIComponent(url.pathname.slice(new URL(urlBase).pathname.length));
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
	const repoRef = resolveRepoRefFromBase(base);
	const documents = readArtifacts(distDir, files, errors);
	const indexed = new Set();
	for (const [name, { links }] of documents) {
		for (const link of links) {
			const local = siteTarget(link, name, urlBase, repoRef, errors);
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
