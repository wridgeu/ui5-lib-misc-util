import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, posix, relative, resolve } from "node:path";

const ROOT = resolve(process.cwd(), "..");
const DOCS_DIR = resolve(ROOT, "docs");
const GITHUB_BLOB = "https://github.com/wridgeu/ui5-lib-misc-util/blob/main/";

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

function collectDocs(dir: string, out: string[]): void {
	if (!existsSync(dir)) return;
	for (const entry of readdirSync(dir)) {
		const full = resolve(dir, entry);
		const st = statSync(full);
		if (st.isDirectory()) {
			collectDocs(full, out);
		} else if (entry.endsWith(".md")) {
			out.push(full);
		}
	}
}

function rewriteLineLinks(line: string, fileDir: string): string {
	return line.replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g, (full, label: string, target: string) => {
		if (
			/^[a-z][a-z0-9+.-]*:\/\//i.test(target) ||
			target.startsWith("#") ||
			target.startsWith("mailto:")
		) {
			return full;
		}
		const [rawPath, anchor] = target.split("#");
		const hash = anchor ? `#${anchor}` : "";
		const absTarget = resolve(fileDir, rawPath);
		const relFromDocs = toPosix(relative(DOCS_DIR, absTarget));

		// Link outside `docs/` (e.g. packages/demo-app/webapp/..., packages/lib/...) -> GitHub blob URL
		if (relFromDocs.startsWith("..") || relFromDocs.startsWith("archive/")) {
			const relFromRoot = toPosix(relative(ROOT, absTarget));
			return `[${label}](${GITHUB_BLOB}${relFromRoot}${hash})`;
		}
		if (relFromDocs === "README.md") {
			return `[${label}](/guides/getting-started/installation)`;
		}
		if (relFromDocs.endsWith("/README.md")) {
			const folder = relFromDocs.slice(0, -"/README.md".length);
			return `[${label}](/guides/${folder}/${hash})`;
		}
		if (relFromDocs.endsWith(".md")) {
			const route = relFromDocs.slice(0, -".md".length);
			return `[${label}](/guides/${route}${hash})`;
		}
		const relFromRoot = toPosix(relative(ROOT, absTarget));
		return `[${label}](${GITHUB_BLOB}${relFromRoot}${hash})`;
	});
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
			return inFence ? line : rewriteLineLinks(line, fileDir);
		})
		.join("\n");
}

export default {
	paths() {
		const files: string[] = [];
		for (const sub of MOUNTED_DIRS) {
			collectDocs(resolve(DOCS_DIR, sub), files);
		}

		return files.map((absFile) => {
			const rel = toPosix(relative(DOCS_DIR, absFile));
			const slug = rel.endsWith("/README.md")
				? posix.join(rel.slice(0, -"/README.md".length), "index")
				: rel.slice(0, -".md".length);
			const raw = readFileSync(absFile, "utf8");
			// Drop leading GitHub breadcrumb blockquote line (`> [Docs](...) › ...`) since VitePress provides sidebar nav.
			const cleaned = raw.replace(/^>\s+\[Docs\]\([^\n]+\n+/, "");
			return {
				params: { slug },
				content: rewriteMarkdownLinks(cleaned, absFile),
			};
		});
	},
};
