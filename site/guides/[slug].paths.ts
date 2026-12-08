import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, extname, isAbsolute, posix, relative, resolve } from "node:path";
import { getGuideDemoConfig } from "../.vitepress/demoRoutes";
import { SITE_BASE } from "../.vitepress/markdown";

const ROOT = resolve(import.meta.dirname, "../..");
const DOCS_DIR = resolve(ROOT, "docs");
const SITE_PUBLIC_DIR = resolve(ROOT, "site/public");
const GITHUB_BLOB = "https://github.com/wridgeu/ui5-lib-misc-util/blob/main/";
const SITE_API_PREFIX = "https://wridgeu.github.io/ui5-lib-misc-util/next/api/";
const SNIPPET_INCLUDE_RE = /^<<<\s+([^\s#]+)#([A-Za-z0-9:_-]+)(?:\s|$)/;

const EXT_LANG: Record<string, string> = {
	".ts": "ts",
	".js": "js",
	".mjs": "js",
	".xml": "xml",
	".json": "json",
	".css": "css",
	".less": "less",
	".properties": "properties",
};

function extractRegion(
	text: string,
	regionId: string,
): { found: boolean; closed: boolean; content: string } {
	const escaped = RegExp.escape(regionId);
	const startRe = new RegExp(
		`^(?:\\s*//\\s*#region\\s+${escaped}\\s*|\\s*<!--\\s*#region\\s+${escaped}\\s*-->\\s*)$`,
	);
	const endRe = new RegExp(
		`^(?:\\s*//\\s*#endregion\\s+${escaped}\\s*|\\s*<!--\\s*#endregion\\s+${escaped}\\s*-->\\s*)$`,
	);
	const lines = text.split(/\r?\n/);
	let startLine = -1;
	for (let i = 0; i < lines.length; i += 1) {
		if (startLine === -1) {
			if (startRe.test(lines[i])) startLine = i;
		} else if (endRe.test(lines[i])) {
			return { found: true, closed: true, content: lines.slice(startLine + 1, i).join("\n") };
		}
	}
	return startLine !== -1
		? { found: true, closed: false, content: "" }
		: { found: false, closed: false, content: "" };
}

const REGION_MARKER_RE =
	/^\s*(?:\/\/\s*#(?:end)?region\s+\S+\s*|<!--\s*#(?:end)?region\s+\S+\s*-->\s*)$/;

function dedent(block: string): string {
	const lines = block
		.replace(/^\r?\n/, "")
		.replace(/\r?\n\s*$/, "")
		.split(/\r?\n/)
		.filter((l) => !REGION_MARKER_RE.test(l));
	const indents = lines
		.filter((l) => l.trim().length > 0)
		.map((l) => /^[\t ]*/.exec(l)?.[0].length ?? 0);
	const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
	return lines.map((l) => l.slice(minIndent)).join("\n");
}

const MOUNTED_DIRS = [
	"getting-started",
	"recipes",
	"patterns",
	"architecture",
	"controls",
	"modules",
];

function toPosix(p: string): string {
	return p.replaceAll("\\", "/");
}

// Static SVGs in `site/public/` that GitHub renders as images but VitePress upgrades to interactive Vue components.
const INTERACTIVE_IMAGE_COMPONENTS: Record<string, string> = {
	"images/feedback/waveforms.svg": "<AudioWaveforms />",
};

/** Returns `true` when a POSIX `path.relative()` result stays strictly inside its base directory. */
function isInsideDir(relPosixPath: string): boolean {
	return relPosixPath !== ".." && !relPosixPath.startsWith("../") && !isAbsolute(relPosixPath);
}

/** Decodes percent-encoded URI segments, falling back to `rawPath` on malformed escapes. */
function safeDecodeUriPath(rawPath: string): string {
	try {
		return decodeURIComponent(rawPath);
	} catch {
		return rawPath;
	}
}

/**
 * Rewrites relative Markdown images and links in a single non-fenced line for VitePress:
 * validates local image existence, upgrades configured `site/public/` SVGs to Vue components,
 * and maps repo-relative links to VitePress routes or GitHub blob URLs.
 */
function rewriteLineLinks(line: string, fileDir: string): string {
	// Skip 4-space / tab indented CommonMark code blocks, while still rewriting 4-space-indented nested list items.
	if (/^(?:\t| {4})/.test(line) && !/^\s*(?:[-*+]|\d+\.)\s/.test(line)) {
		return line;
	}
	// Mask inline backtick code spans while rewriting Markdown images so literal examples like
	// `` `![alt](./example.svg)` `` are never rewritten or treated as missing assets.
	const codeSpans: string[] = [];
	const masked = line.replace(/`+[^`]*`+/g, (span) => {
		const idx = codeSpans.push(span) - 1;
		return `@@SDK_CODE_SPAN_${idx}@@`;
	});
	// Rewrite relative Markdown image paths: files inside `site/public/` map to root-relative
	// `/...` URLs, while `docs/`-local assets resolve from the virtual `site/guides/<subpath>` dir.
	const withImages = masked.replace(
		/!\[([^\]]*)\]\(([^)\s]+)(\s+(?:"[^"]*"|'[^']*'))?\)/g,
		(full, alt: string, target: string, title: string | undefined) => {
			if (URL.canParse(target) || target.startsWith("/")) {
				return full;
			}
			const cleanPath = target.split(/[?#]/, 1)[0];
			const suffix = target.slice(cleanPath.length);
			const absTarget = resolve(fileDir, safeDecodeUriPath(cleanPath));
			if (!existsSync(absTarget)) {
				throw new Error(`Markdown image target not found: ${target} (from ${fileDir})`);
			}
			const relFromPublic = toPosix(relative(SITE_PUBLIC_DIR, absTarget));
			if (isInsideDir(relFromPublic)) {
				if (
					Object.hasOwn(INTERACTIVE_IMAGE_COMPONENTS, relFromPublic) &&
					masked.trim() === full
				) {
					return INTERACTIVE_IMAGE_COMPONENTS[relFromPublic];
				}
				return `![${alt}](/${relFromPublic}${suffix}${title ?? ""})`;
			}
			const virtualDir = resolve(ROOT, "site/guides", relative(DOCS_DIR, fileDir));
			const relFromVirtual = toPosix(relative(virtualDir, absTarget));
			return `![${alt}](${relFromVirtual}${suffix}${title ?? ""})`;
		},
	);
	const withLinks = withImages.replace(
		/(?<!!)\[([^\]]+)\]\(([^)\s]+)(\s+(?:"[^"]*"|'[^']*'))?\)/g,
		(full, label: string, target: string, title: string | undefined) => {
			const titleSuffix = title ?? "";
			if (target.startsWith(SITE_API_PREFIX)) {
				const apiSlug = target.slice(SITE_API_PREFIX.length);
				return `[${label}](/api/${apiSlug}${titleSuffix})`;
			}
			if (URL.canParse(target) || target.startsWith("/") || target.startsWith("#")) {
				return full;
			}
			const [rawPath, anchor] = target.split("#");
			const hash = anchor ? `#${anchor}` : "";
			const absTarget = resolve(fileDir, rawPath);
			const relFromPublic = toPosix(relative(SITE_PUBLIC_DIR, absTarget));
			if (isInsideDir(relFromPublic)) {
				// New-tab links bypass the router, which would otherwise prepend the base.
				return `[${label}](${SITE_BASE}${relFromPublic}${hash}${titleSuffix}){target="_blank"}`;
			}
			const relFromDocs = toPosix(relative(DOCS_DIR, absTarget));

			// Link outside `docs/` (e.g. packages/demo-app/webapp/..., packages/lib/...) -> GitHub blob URL
			if (relFromDocs.startsWith("..") || relFromDocs.startsWith("archive/")) {
				const relFromRoot = toPosix(relative(ROOT, absTarget));
				return `[${label}](${GITHUB_BLOB}${relFromRoot}${hash}${titleSuffix})`;
			}
			if (relFromDocs === "README.md") {
				return `[${label}](/guides/getting-started/installation${hash}${titleSuffix})`;
			}
			if (relFromDocs.endsWith("/README.md")) {
				const folder = relFromDocs.slice(0, -"/README.md".length);
				return `[${label}](/guides/${folder}/${hash}${titleSuffix})`;
			}
			if (relFromDocs.endsWith(".md")) {
				const route = relFromDocs.slice(0, -".md".length);
				return `[${label}](/guides/${route}${hash}${titleSuffix})`;
			}
			const relFromRoot = toPosix(relative(ROOT, absTarget));
			return `[${label}](${GITHUB_BLOB}${relFromRoot}${hash}${titleSuffix})`;
		},
	);
	return withLinks.replace(
		/@@SDK_CODE_SPAN_(\d+)@@/g,
		(_, idx: string) => codeSpans[Number(idx)] ?? "",
	);
}

function expandSnippetInclude(line: string, fileDir: string): string | null {
	const match = SNIPPET_INCLUDE_RE.exec(line);
	if (!match) return null;
	const [, relTarget, regionId] = match;
	const absTarget = resolve(fileDir, relTarget);
	const relFromRoot = toPosix(relative(ROOT, absTarget));
	if (!isInsideDir(relFromRoot)) {
		throw new Error(`Snippet target escapes repository root: ${relTarget} (from ${fileDir})`);
	}
	if (!existsSync(absTarget)) {
		throw new Error(`Snippet target not found: ${relTarget} (from ${fileDir})`);
	}
	const region = extractRegion(readFileSync(absTarget, "utf8"), regionId);
	if (!region.found || !region.closed) {
		throw new Error(`Snippet region "${regionId}" not found or unclosed in ${relTarget}`);
	}
	const lang = EXT_LANG[extname(absTarget).toLowerCase()] ?? "";
	return `\`\`\`${lang}\n${dedent(region.content)}\n\`\`\``;
}

function rewriteMarkdownLinks(md: string, absFile: string): string {
	const fileDir = dirname(absFile);
	let inFence = false;
	return md
		.split(/\r?\n/)
		.map((line) => {
			if (line.trimStart().startsWith("```")) {
				inFence = !inFence;
				return line;
			}
			if (inFence) return line;
			const expanded = expandSnippetInclude(line, fileDir);
			if (expanded !== null) return expanded;
			return rewriteLineLinks(line, fileDir);
		})
		.join("\n");
}

const PLAYGROUND_SECTION = [
	"## Live Playground",
	"",
	'<SampleEmbed :samples="params.demoSamples" :requires-backend="params.demoRequiresBackend" />',
	"",
].join("\n");

const LOCAL_DEMO_SECTION = [
	"## Local Demo",
	"",
	'<SampleEmbed :samples="params.demoSamples" :requires-backend="params.demoRequiresBackend" />',
	"",
].join("\n");

function injectLivePlayground(md: string, section: string): string {
	const lines = md.split(/\r?\n/);
	let inFence = false;
	for (let i = 0; i < lines.length; i += 1) {
		if (lines[i].trimStart().startsWith("```")) {
			inFence = !inFence;
			continue;
		}
		if (!inFence && lines[i].startsWith("## ")) {
			return [...lines.slice(0, i), section, ...lines.slice(i)].join("\n");
		}
	}
	return `${md.trimEnd()}\n\n${section}`;
}

export default {
	paths() {
		const files = globSync(
			MOUNTED_DIRS.map((d) => `${d}/**/*.md`),
			{ cwd: DOCS_DIR },
		)
			.toSorted()
			.map((rel) => resolve(DOCS_DIR, rel));

		return files.map((absFile) => {
			const rel = toPosix(relative(DOCS_DIR, absFile));
			const slug = rel.endsWith("/README.md")
				? posix.join(rel.slice(0, -"/README.md".length), "index")
				: rel.slice(0, -".md".length);
			const raw = readFileSync(absFile, "utf8");
			// Drop leading GitHub breadcrumb blockquote line (`> [Docs](...) › ...`) since VitePress provides sidebar nav.
			const cleaned = raw.replace(/^>\s+\[Docs\]\([^\n]+\n+/, "");
			const demo = getGuideDemoConfig(slug);
			const rewritten = rewriteMarkdownLinks(cleaned, absFile);
			const demoSection = demo
				? demo.isRecipe
					? demo.requiresBackend
						? LOCAL_DEMO_SECTION
						: PLAYGROUND_SECTION
					: demo.requiresBackend
						? `Demo harness: [Local Demo](${demo.recipe}#local-demo)\n`
						: `Try it live: [Live Playground](${demo.recipe}#live-playground)\n`
				: null;
			const content = demoSection ? injectLivePlayground(rewritten, demoSection) : rewritten;
			return {
				params: {
					slug,
					...(demo?.isRecipe
						? { demoSamples: demo.samples, demoRequiresBackend: demo.requiresBackend }
						: {}),
				},
				content,
			};
		});
	},
};
