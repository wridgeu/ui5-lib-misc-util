import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { describe, it } from "node:test";
import { pruneIndexDts } from "./prune-index-dts.mjs";

const ROOT = resolve(import.meta.dirname, "..");

/** @param {string} dir @param {string[]} out */
function collectQUnitFiles(dir, out) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = resolve(dir, entry.name);
		if (entry.isDirectory()) {
			collectQUnitFiles(full, out);
		} else if (entry.name.endsWith(".qunit.ts") && entry.name !== "testsuite.qunit.ts") {
			out.push(full);
		}
	}
}

describe("pruneIndexDts", () => {
	it("prunes internal references and allows clean public declarations", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-dts-ok-"));
		try {
			const resDir = join(tmp, "resources/ui5/misc/util/gridvis");
			mkdirSync(resDir, { recursive: true });
			writeFileSync(
				join(tmp, "index.d.ts"),
				[
					'/// <reference path="./resources/ui5/misc/util/gridvis/Public.d.ts" />',
					'/// <reference path="./resources/ui5/misc/util/gridvis/Internal.d.ts" />',
				].join("\n"),
			);
			writeFileSync(join(resDir, "Public.d.ts"), "export const x: number;\n");
			writeFileSync(join(resDir, "Internal.d.ts"), "export const secret: number;\n");

			const result = pruneIndexDts(
				tmp,
				new Set(["./resources/ui5/misc/util/gridvis/Internal.d.ts"]),
			);
			assert.deepEqual(result, { prunedCount: 1, keptCount: 1 });
			const updated = readFileSync(join(tmp, "index.d.ts"), "utf8");
			assert.ok(updated.includes("Public.d.ts"));
			assert.ok(!updated.includes("Internal.d.ts"));
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("rejects both module-ID and relative references to pruned declarations", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-dts-leak-"));
		try {
			const resDir = join(tmp, "resources/ui5/misc/util/gridvis");
			mkdirSync(resDir, { recursive: true });
			writeFileSync(
				join(tmp, "index.d.ts"),
				[
					'/// <reference path="./resources/ui5/misc/util/gridvis/Public.d.ts" />',
					'/// <reference path="./resources/ui5/misc/util/gridvis/Internal.d.ts" />',
				].join("\n"),
			);
			writeFileSync(join(resDir, "Internal.d.ts"), "export type Secret = string;\n");

			writeFileSync(
				join(resDir, "Public.d.ts"),
				'export type { Secret } from "ui5/misc/util/gridvis/Internal";\n',
			);
			assert.throws(
				() => pruneIndexDts(tmp, new Set(["./resources/ui5/misc/util/gridvis/Internal.d.ts"])),
				/references pruned module "ui5\/misc\/util\/gridvis\/Internal"/,
			);

			writeFileSync(join(resDir, "Public.d.ts"), 'export type { Secret } from "./Internal";\n');
			assert.throws(
				() => pruneIndexDts(tmp, new Set(["./resources/ui5/misc/util/gridvis/Internal.d.ts"])),
				/references pruned module via relative path "\.\/Internal"/,
			);

			writeFileSync(join(resDir, "Public.d.ts"), 'import "./Internal";\n');
			assert.throws(
				() => pruneIndexDts(tmp, new Set(["./resources/ui5/misc/util/gridvis/Internal.d.ts"])),
				/references pruned module via relative path "\.\/Internal"/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("fails loudly when INTERNAL_DTS_PATHS contains a stale entry", () => {
		const tmp = mkdtempSync(join(tmpdir(), "prune-dts-stale-"));
		try {
			const resDir = join(tmp, "resources/ui5/misc/util/gridvis");
			mkdirSync(resDir, { recursive: true });
			writeFileSync(
				join(tmp, "index.d.ts"),
				'/// <reference path="./resources/ui5/misc/util/gridvis/Public.d.ts" />\n',
			);
			writeFileSync(join(resDir, "Public.d.ts"), "export const x: number;\n");

			assert.throws(
				() => pruneIndexDts(tmp, new Set(["./resources/ui5/misc/util/gridvis/Removed.d.ts"])),
				/stale INTERNAL_DTS_PATHS/,
			);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("QUnit testsuite registration", () => {
	it("registers every library *.qunit.ts file in packages/lib/test/qunit/testsuite.qunit.ts", async () => {
		const qunitDir = resolve(ROOT, "packages/lib/test/qunit");
		const { default: suite } = await import("../packages/lib/test/qunit/testsuite.qunit.ts");
		const registered = Object.keys(suite.tests).toSorted();

		const files = [];
		collectQUnitFiles(qunitDir, files);
		const onDisk = files
			.map((f) =>
				relative(qunitDir, f)
					.replaceAll("\\", "/")
					.replace(/\.qunit\.ts$/, ""),
			)
			.toSorted();

		assert.deepEqual(registered, onDisk);
	});

	it("registers every demo-app *.qunit.ts file in testsuite.qunit.ts", async () => {
		const unitDir = resolve(ROOT, "packages/demo-app/webapp/test-resources/demo/util/app/unit");
		const { default: suite } =
			await import("../packages/demo-app/webapp/test-resources/demo/util/app/testsuite.qunit.ts");
		const registered = Object.keys(suite.tests).toSorted();

		const files = [];
		collectQUnitFiles(unitDir, files);
		const onDisk = files
			.map((f) =>
				relative(unitDir, f)
					.replaceAll("\\", "/")
					.replace(/\.qunit\.ts$/, ""),
			)
			.toSorted();

		assert.deepEqual(registered, onDisk);
	});
});
