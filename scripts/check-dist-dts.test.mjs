import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import * as fc from "fast-check";
import { checkDistDts, checkDtsSource } from "./check-dist-dts.mjs";

const CLI_PATH = resolve(import.meta.dirname, "./check-dist-dts.mjs");

/** @satisfies {Record<string, (d: {name: string, type: string}) => string[]>} */
const DECL_EMITTERS = {
	exportConst: (d) => [`export const ${d.name}: ${d.type};`],
	defaultExport: (d) => [`const ${d.name}: ${d.type};`, `export default ${d.name};`],
	namedExport: (d) => [`const ${d.name}: ${d.type};`, `export { ${d.name} };`],
	aliasedExport: (d) => [`const ${d.name}: ${d.type};`, `export { ${d.name} as ${d.name}Pub };`],
	privateLocal: (d) => [`const ${d.name}: ${d.type};`],
	reExport: (d) => [`const ${d.name}: ${d.type};`, `export { ${d.name} } from "./other";`],
	typeOnlyExport: (d) => [`const ${d.name}: ${d.type};`, `export type { ${d.name} };`],
	inlineTypeOnlyExport: (d) => [`const ${d.name}: ${d.type};`, `export { type ${d.name} };`],
};

const EXPORTED_KINDS = new Set(["exportConst", "defaultExport", "namedExport", "aliasedExport"]);

describe("check-dist-dts", () => {
	it("reports JSDoc attached to a private type instead of the exported value", () => {
		const dts = [
			"/** Draws items. */",
			"type Hooks = { render(): void };",
			"declare const ViewRenderer: Hooks;",
			"export default ViewRenderer;",
			"/** @since 0.1.0 */",
			"export declare const tagsOnly: string;",
			"/** Draws the overlay. */",
			"declare const Overlay: Hooks;",
			"export { Overlay as OverlayRenderer };",
			"declare const privateHook: Hooks;",
		].join("\n");
		const violations = checkDtsSource("ViewRenderer.d.ts", dts);
		assert.deepEqual(
			violations.map(({ name, line }) => [name, line]),
			[
				["ViewRenderer", 3],
				["tagsOnly", 6],
			],
		);
		assert.ok(violations.every(({ message }) => message.includes("JSDoc")));
	});

	it("catches default-exported, named-exported, aliased, and multi-declarator any collapses with exact lines", () => {
		const dts = [
			'declare module "ui5/misc/util/example/ExampleRenderer" {',
			"    const logger: any;",
			"    const ExampleRenderer: any;",
			"    const Aliased: any;",
			"    /** Status flags. */ export const ok: string, bad: any;",
			"    export { Aliased as PublicAlias };",
			"    export default ExampleRenderer;",
			"}",
		].join("\n");

		const violations = checkDtsSource("example/ExampleRenderer.d.ts", dts);
		assert.deepEqual(
			violations.map((v) => ({ name: v.name, line: v.line, file: v.file })),
			[
				{ name: "ExampleRenderer", line: 3, file: "example/ExampleRenderer.d.ts" },
				{ name: "Aliased", line: 4, file: "example/ExampleRenderer.d.ts" },
				{ name: "bad", line: 5, file: "example/ExampleRenderer.d.ts" },
			],
		);
		for (const v of violations) {
			assert.ok(v.message.includes(v.name));
		}
	});

	it("catches public static renderer: any on exported classes and ignores non-static, private, protected, or typed renderers", () => {
		const dts = `
declare module "ui5/misc/util/example/Controls" {
    import type GoodRenderer from "./GoodRenderer";
    export default class DefaultBad {
        static readonly renderer: any;
    }
    class NamedBad {
        static renderer: any;
    }
    export { NamedBad };
    export class GoodControl {
        static readonly renderer: typeof GoodRenderer;
        static readonly other: any;
        static renderer(): any;
        static readonly untypedRenderer;
        renderer: any;
        private static readonly renderer: any;
        protected static readonly renderer: any;
    }
    export default class {
        static readonly renderer: any;
    }
    class UnexportedBad {
        static readonly renderer: any;
    }
}
`;
		const violations = checkDtsSource("example/Controls.d.ts", dts);
		assert.deepEqual(
			violations.map((v) => v.name),
			["DefaultBad.renderer", "NamedBad.renderer"],
		);
		assert.ok(violations[0].message.includes("DefaultBad.renderer"));
	});

	it("avoids false positives on re-exports, type-only exports, comments, ambient modules, destructuring, and non-any types", () => {
		const dts = `
declare module "ambient-no-body";
declare module "ui5/misc/util/example/Clean" {
    // export const FakeComment: any;
    /**
     * const FakeJsDoc: any;
     * static readonly renderer: any;
     */
    export interface IgnoredInterface { renderer: any; }
    const logger: any;
    const typeOnlyVal: any;
    const inlineTypeOnly: any;
    /** Initial value. */
    export const untyped = 1;
    export const { destructured } = { destructured: 1 };
    export { logger } from "./other";
    export type { typeOnlyVal };
    export { type inlineTypeOnly };
    /** A literal. */
    export const literalAny: "any";
    /** A union. */
    export const unionType: string | number;
    /** A record. */
    export const recordType: Record<string, unknown>;
    /** A callback. */
    export const callback: (...args: any[]) => void;
    export default { apiVersion: 4 };
}
`;
		assert.deepEqual(checkDtsSource("example/Clean.d.ts", dts), []);
	});

	it("walks nested directories in checkDistDts, skips *.gen.d.ts and non-.d.ts files, and exercises the CLI entrypoint", () => {
		const root = mkdtempSync(join(tmpdir(), "check-dist-dts-"));
		try {
			mkdirSync(join(root, "sub"), { recursive: true });
			writeFileSync(
				join(root, "sub", "Good.d.ts"),
				"/** Visible to consumers. */\nexport const good: string;\n",
			);
			writeFileSync(join(root, "sub", "Generated.gen.d.ts"), "export const ignored: any;\n");
			writeFileSync(join(root, "sub", "ignored.js"), "export const ignored = 1;\n");

			const cleanOut = execFileSync(process.execPath, [CLI_PATH, root], { encoding: "utf8" });
			assert.ok(cleanOut.includes("check-dist-dts: OK (1 emitted .d.ts files checked"));

			writeFileSync(join(root, "sub", "Bad.d.ts"), "export const leaked: any;\n");
			const result = checkDistDts(root);
			assert.strictEqual(result.filesChecked, 2);
			assert.deepEqual(
				result.violations.map((v) => ({ file: v.file, name: v.name, line: v.line })),
				[{ file: "sub/Bad.d.ts", name: "leaked", line: 1 }],
			);

			assert.throws(
				() =>
					execFileSync(process.execPath, [CLI_PATH, root], {
						stdio: "pipe",
						encoding: "utf8",
					}),
				(err) => {
					assert.ok(err instanceof Error && "stderr" in err && "status" in err);
					const stderr = String(err.stderr ?? "");
					return (
						err.status === 1 &&
						stderr.includes('Exported declaration "leaked" collapsed to "any"') &&
						stderr.includes("sub/Bad.d.ts:1")
					);
				},
			);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});

	it("property: matches exact oracle over arbitrary combinations of exports, re-exports, type-only exports, and types", () => {
		const arbIdent = fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{2,10}$/);
		/** @type {fc.Arbitrary<keyof typeof DECL_EMITTERS>} */
		const arbKind = fc.constantFrom(
			"exportConst",
			"defaultExport",
			"namedExport",
			"aliasedExport",
			"privateLocal",
			"reExport",
			"typeOnlyExport",
			"inlineTypeOnlyExport",
		);
		const arbType = fc.constantFrom(
			"any",
			"string",
			"number",
			'"any"',
			"Record<string, unknown>",
			"{ apiVersion: number }",
		);
		const arbWrapped = fc.boolean();

		fc.assert(
			fc.property(
				fc.uniqueArray(
					fc.record({
						name: arbIdent,
						kind: arbKind,
						type: arbType,
						documented: fc.boolean(),
					}),
					{
						selector: (d) => d.name,
						minLength: 1,
						maxLength: 10,
					},
				),
				arbWrapped,
				(decls, wrapInDeclareModule) => {
					// At most one default export per module
					let seenDefault = false;
					const normalized = decls.map((d) => {
						if (d.kind === "defaultExport") {
							if (seenDefault)
								return { ...d, kind: /** @type {const} */ ("namedExport") };
							seenDefault = true;
						}
						return d;
					});

					const lines = [];
					const expected = new Set();
					if (wrapInDeclareModule)
						lines.push('declare module "ui5/misc/util/fuzz/Mod" {');

					for (const d of normalized) {
						if (EXPORTED_KINDS.has(d.kind) && (d.type === "any" || !d.documented))
							expected.add(d.name);
						if (d.documented) lines.push("/** Public value. */");
						lines.push(...DECL_EMITTERS[d.kind](d));
					}

					if (wrapInDeclareModule) lines.push("}");
					const violations = checkDtsSource("fuzz/Mod.d.ts", lines.join("\n"));
					assert.deepEqual(new Set(violations.map((v) => v.name)), expected);
				},
			),
			{ numRuns: 150 },
		);
	});

	it("keeps declaration lines after malformed leading numeric literals", () => {
		for (const literal of [".1", "1e20"]) {
			const violations = checkDtsSource("numbers.d.ts", literal + ";\nexport const x: any;");
			assert.deepEqual(
				violations.map((v) => v.line),
				[2],
			);
		}
	});

	it("fuzz: never throws on arbitrary malformed or random Unicode inputs", () => {
		fc.assert(
			fc.property(fc.string({ minLength: 0, maxLength: 200 }), (raw) => {
				const violations = checkDtsSource("fuzz/random.d.ts", raw);
				assert.ok(Array.isArray(violations));
				for (const v of violations) {
					assert.ok(Number.isInteger(v.line) && v.line >= 1);
					assert.strictEqual(typeof v.name, "string");
					assert.strictEqual(typeof v.message, "string");
				}
			}),
			{ numRuns: 200 },
		);
	});
});
