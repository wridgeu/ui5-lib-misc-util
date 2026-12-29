// The site and standalone Markdown mount the same guides and expand the same source snippets.
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { readSnippet } from "./check-snippets.mjs";
import { fencedCode, rewriteMarkdown } from "./markdown.mjs";
import { GITHUB_RAW_URL, GITHUB_REPO_URL, resolveLlmsUrlBase, snapshotLink } from "./versions.mjs";

const SITE_API_NEXT_PREFIX = `${resolveLlmsUrlBase(undefined)}api/`;

/**
 * Single source of truth for mounted guide groups, reading order, and sidebar
 * labels. Filesystem discovery (`globSync`) drives which guides exist; `items`
 * curates order and concise labels and is verified for parity in tests.
 *
 * @type {readonly {
 *   dir: string,
 *   sidebarTitle: string,
 *   llmsTitle: string,
 *   separate?: boolean,
 *   items: Record<string, string>,
 * }[]}
 */
export const GUIDE_GROUPS = [
	{
		dir: "getting-started",
		sidebarTitle: "Getting Started",
		llmsTitle: "Getting Started",
		items: {
			"getting-started/installation": "Installation & TypeScript",
			"getting-started/boundaries-and-scope": "Validation, Typing & Scope",
			"getting-started/extraction-guide": "Extraction Guide",
			"getting-started/troubleshooting": "Troubleshooting",
			"getting-started/ai-agents": "Using with AI Agents",
		},
	},
	{
		dir: "modules",
		sidebarTitle: "Modules",
		llmsTitle: "Utility Modules",
		items: {
			"modules/actions": "Actions & ConfirmAction",
			"modules/barcode": "Barcode",
			"modules/dialog": "Dialog",
			"modules/event": "Event delegates",
			"modules/feedback": "Feedback",
			"modules/focus": "Focus",
			"modules/message-box-sequencer": "MessageBox Sequencer",
			"modules/messaging": "Messaging",
			"modules/odata": "OData",
			"modules/scanner": "Scanner",
			"modules/websocket": "WebSocket",
		},
	},
	{
		dir: "controls",
		sidebarTitle: "Spatial Controls",
		llmsTitle: "Spatial Controls",
		items: {
			"controls/index": "Choosing a Control",
			"controls/contracts": "Shared Contracts",
			"controls/cellgrid": "CellGrid",
			"controls/basiccellgrid": "BasicCellGrid",
			"controls/compartmentgrid": "CompartmentGrid",
			"controls/dynamicgrid": "DynamicGrid",
			"controls/stackvis": "Stack Views (2D/3D Palletization)",
		},
	},
	{
		dir: "patterns",
		sidebarTitle: "Patterns",
		llmsTitle: "Patterns & Architecture",
		items: {
			"patterns/derived-action-state": "Derived Action State",
			"patterns/state-libraries-comparison": "State Libraries Comparison",
		},
	},
	{
		dir: "architecture",
		sidebarTitle: "Architecture",
		llmsTitle: "Patterns & Architecture",
		items: {
			"architecture/grid-engine": "GridEngine (ATR)",
			"architecture/cellgrid-mechanics": "CellGrid Mechanics",
			"architecture/stack-projection": "Stack Projection & Painter's Order",
			"architecture/messaging-pipeline": "Messaging Pipeline",
			"architecture/ui5-library-conventions": "UI5 Library Conventions",
		},
	},
	{
		dir: "recipes",
		sidebarTitle: "Recipes & Playgrounds",
		llmsTitle: "Recipes",
		separate: true,
		items: {
			"recipes/index": "Overview",
			"recipes/actions": "Actions & ConfirmAction",
			"recipes/barcode": "Barcode",
			"recipes/dialog": "Dialog",
			"recipes/feedback": "Feedback",
			"recipes/focus": "Focus",
			"recipes/message-box-sequencer": "MessageBox Sequencer",
			"recipes/messaging": "Messaging",
			"recipes/odata": "OData",
			"recipes/scanner": "Scanner",
			"recipes/websocket": "WebSocket",
			"recipes/gridvis-cellgrid": "CellGrid",
			"recipes/gridvis-basiccellgrid": "BasicCellGrid",
			"recipes/gridvis-compartmentgrid": "CompartmentGrid",
			"recipes/gridvis-dynamicgrid": "DynamicGrid",
			"recipes/stackvis": "Stack Views",
			"recipes/stackvis-customization": "Stack Views: Customization",
			"recipes/ewm-packstation": "EWM Pick & Pack Showcase",
		},
	},
];
const mountedDirs = new Set(GUIDE_GROUPS.map((group) => group.dir));

/** @param {string} rel */
function guideSlug(rel) {
	return rel.replace(/\/README\.md$/, "/index.md").slice(0, -".md".length);
}

/** @param {string} slug */
function guideRoute(slug) {
	return `/guides/${slug.replace(/\/index$/, "/")}`;
}

/** Resolve a guide slug back to its Markdown source file under `docs/`.
 * @param {string} rootDir @param {string} slug
 */
export function resolveGuideFile(rootDir, slug) {
	const docsDir = resolve(rootDir, "docs");
	const direct = resolve(docsDir, `${slug}.md`);
	if (existsSync(direct)) return direct;
	if (slug.endsWith("/index")) {
		const readme = resolve(docsDir, slug.slice(0, -"/index".length), "README.md");
		if (existsSync(readme)) return readme;
	}
	return null;
}

/** @param {string} docsDir @param {(typeof GUIDE_GROUPS)[number]} group */
function listGroupGuides(docsDir, group) {
	const order = new Map(Object.keys(group.items).map((slug, idx) => [slug, idx]));
	return globSync(`${group.dir}/**/*.md`, { cwd: docsDir })
		.map((raw) => {
			const rel = toPosix(raw);
			const slug = guideSlug(rel);
			const absFile = resolve(docsDir, rel);
			const label = group.items[slug] ?? slug.split("/").at(-1) ?? slug;
			return { rel, absFile, slug, label, link: guideRoute(slug) };
		})
		.toSorted((a, b) => {
			const ai = order.get(a.slug);
			const bi = order.get(b.slug);
			if (ai !== undefined && bi !== undefined) return ai - bi;
			if (ai !== undefined) return -1;
			if (bi !== undefined) return 1;
			return (
				Number(b.rel.endsWith("/README.md")) - Number(a.rel.endsWith("/README.md")) ||
				a.rel.localeCompare(b.rel)
			);
		});
}

/** @param {string} docsDir @param {(typeof GUIDE_GROUPS)[number]} group */
function readGroupGuides(docsDir, group) {
	return listGroupGuides(docsDir, group).map((guide) => ({
		...guide,
		cleaned: stripDocsBreadcrumb(readFileSync(guide.absFile, "utf8")),
	}));
}

/** Load the mounted guide sources grouped for `llms.txt` in curated reading order.
 * @param {string} rootDir
 */
export function collectGuideSections(rootDir) {
	const docsDir = resolve(rootDir, "docs");
	/** @type {{ title: string, separate?: boolean, guides: ReturnType<typeof readGroupGuides> }[]} */
	const sections = [];
	for (const group of GUIDE_GROUPS) {
		const guides = readGroupGuides(docsDir, group);
		const existing = sections.find((section) => section.title === group.llmsTitle);
		if (existing) {
			existing.guides.push(...guides);
		} else {
			sections.push({ title: group.llmsTitle, separate: group.separate, guides });
		}
	}
	return sections;
}

/** Build the VitePress guide/recipe sidebars and nav menus from `docs/`.
 * @param {string} rootDir
 */
export function collectGuideSidebar(rootDir) {
	const docsDir = resolve(rootDir, "docs");
	const entries = GUIDE_GROUPS.map((group) => ({
		dir: group.dir,
		separate: Boolean(group.separate),
		section: {
			text: group.sidebarTitle,
			items: listGroupGuides(docsDir, group).map(({ label, link }) => ({
				text: label,
				link,
			})),
		},
	}));
	const itemsFor = (/** @type {string} */ dir) => {
		const entry = entries.find((item) => item.dir === dir);
		if (!entry) throw new Error(`Unknown guide group: ${dir}`);
		return entry.section.items;
	};
	return {
		guides: entries.filter((entry) => !entry.separate).map((entry) => entry.section),
		recipes: entries.filter((entry) => entry.separate).map((entry) => entry.section),
		patterns: itemsFor("patterns"),
		architecture: itemsFor("architecture"),
	};
}

/** @type {Record<string, string>} */
const EXT_LANG = {
	".ts": "ts",
	".js": "js",
	".mjs": "js",
	".xml": "xml",
	".json": "json",
	".css": "css",
	".less": "less",
	".properties": "properties",
};

/** @param {string} p */
export function toPosix(p) {
	return p.replaceAll("\\", "/");
}

/**
 * Returns `true` when a POSIX `path.relative()` result stays strictly inside its base directory.
 * @param {string} relPosixPath
 */
function isInsideDir(relPosixPath) {
	return relPosixPath !== ".." && !relPosixPath.startsWith("../") && !isAbsolute(relPosixPath);
}

/**
 * Drop the leading GitHub breadcrumb blockquote (`> [Docs](...) › ...`).
 *
 * @param {string} md
 */
export function stripDocsBreadcrumb(md) {
	return md.replace(/^>\s+\[Docs\]\([^\n]+\n+/, "");
}

/**
 * Expand a single `<<< relative/path#region` line into a fenced code block.
 * Throws on path escape, missing target file, or missing, unclosed or empty region.
 *
 * @param {string} line
 * @param {string} fileDir
 * @param {string} rootDir
 */
export function expandSnippetInclude(line, fileDir, rootDir) {
	const snippet = readSnippet(line, fileDir, rootDir);
	if (!snippet) return null;
	if ("error" in snippet) throw new Error(snippet.error);
	const lang = EXT_LANG[extname(snippet.file).toLowerCase()] ?? "";
	return fencedCode(snippet.content, lang);
}

/** Preserve encoded filename delimiters such as %23 and %3F.
 * @param {string} path
 */
function encodePath(path) {
	return path
		.split("/")
		.map(encodeURIComponent)
		.join("/")
		.replaceAll("(", "%28")
		.replaceAll(")", "%29");
}

/** @param {string} path @param {string} absFile */
function decodePath(path, absFile) {
	try {
		return decodeURIComponent(path);
	} catch (cause) {
		throw new Error(`Malformed percent escape in ${path} (from ${absFile})`, { cause });
	}
}

/**
 * @typedef {{ format:"vitepress", base:string, interactiveImages:Record<string,string> } |
 *  { format:"markdown", base:string }} GuideOutput
 * @param {string} md
 * @param {string} absFile
 * @param {{ rootDir: string, repoRef: string, output: GuideOutput }} options
 */
export function rewriteGuideMarkdown(md, absFile, { rootDir, repoRef, output }) {
	const docsDir = resolve(rootDir, "docs");
	const sitePublicDir = resolve(rootDir, "site/public");
	const fileDir = dirname(absFile);
	const blobBase = `${GITHUB_REPO_URL}/blob/${repoRef}/`;
	const rawBase = `${GITHUB_RAW_URL}${repoRef}/`;

	/** @param {string} fromPublic @param {string} suffix @param {boolean} image @param {boolean} standalone */
	function publicLink(fromPublic, suffix, image, standalone) {
		const asset = encodePath(fromPublic) + suffix;
		if (output.format === "markdown") return { url: output.base + asset };
		if (!image) {
			// A new tab bypasses VitePress's router, so it needs the site base.
			return { url: output.base + asset, suffix: '{target="_blank"}' };
		}
		if (standalone && Object.hasOwn(output.interactiveImages, fromPublic)) {
			return { component: output.interactiveImages[fromPublic] };
		}
		return { url: "/" + asset };
	}

	/** @param {string} absTarget @param {string} fromRoot @param {string} suffix */
	function documentLink(absTarget, fromRoot, suffix) {
		const fromDocs = toPosix(relative(docsDir, absTarget));
		if (fromDocs === "README.md" && output.format === "vitepress") {
			return { url: "/guides/getting-started/installation" + suffix };
		}
		if (fromDocs.endsWith(".md") && mountedDirs.has(fromDocs.split("/")[0])) {
			const slug = encodePath(guideSlug(fromDocs));
			const route =
				output.format === "markdown"
					? `${output.base}guides/${slug}.md`
					: `/guides/${slug.replace(/\/index$/, "/")}`;
			return { url: route + suffix };
		}
		return { url: blobBase + encodePath(fromRoot) + suffix };
	}

	/** @type {import("./markdown.mjs").LinkResolver} */
	const resolveLink = (target, image, standalone) => {
		const path = target.split(/[?#]/, 1)[0];
		const suffix = target.slice(path.length);
		if (path.startsWith(SITE_API_NEXT_PREFIX)) {
			const slug = path.slice(SITE_API_NEXT_PREFIX.length).replace(/\/$/, "");
			if (output.format === "vitepress") return { url: `/api/${slug}${suffix}` };
			return { url: `${output.base}api/${slug ? slug + ".md" : ""}${suffix}` };
		}
		if (URL.canParse(target) || !path || path.startsWith("/")) {
			const urlBase =
				output.format === "vitepress" ? resolveLlmsUrlBase(output.base) : output.base;
			return snapshotLink(target, urlBase, repoRef);
		}

		const absTarget = resolve(fileDir, decodePath(path, absFile));
		const fromRoot = toPosix(relative(rootDir, absTarget));
		if (!isInsideDir(fromRoot))
			throw new Error(`Guide link escapes repository root: ${target} (from ${fileDir})`);
		if (image && !existsSync(absTarget)) {
			throw new Error(`Markdown image target not found: ${target} (from ${fileDir})`);
		}
		const fromPublic = toPosix(relative(sitePublicDir, absTarget));
		if (isInsideDir(fromPublic)) {
			return publicLink(fromPublic, suffix, image, standalone);
		}
		if (image) {
			if (output.format === "markdown")
				return { url: rawBase + encodePath(fromRoot) + suffix };
			const virtualDir = resolve(rootDir, "site/guides", relative(docsDir, fileDir));
			return { url: encodePath(toPosix(relative(virtualDir, absTarget))) + suffix };
		}

		return documentLink(absTarget, fromRoot, suffix);
	};
	return rewriteMarkdown(md, resolveLink, (line) => expandSnippetInclude(line, fileDir, rootDir));
}
