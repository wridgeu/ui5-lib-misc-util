#!/usr/bin/env node
// Regenerate the `expected` arrays in the engine-snapshots fixture module
// from the current GridEngine output. Deterministic; running the script
// twice produces no diff.
//
// Invoke via `npm run test:regen-snapshots` (from packages/lib). The runner
// chain mirrors the fuzz harness:
//   node --import ./test/fuzz/register.mjs
//        --experimental-strip-types
//        ./test/fuzz/regen-snapshots.mjs
//
// The `register.mjs` preload aliases `sap/base/Log` and `ui5/misc/util/*`
// specifiers so the engine module loads under plain Node.
//
// Strategy: surgical replacement:
//   1. Import the current fixtures module; compute new `expected` arrays.
//   2. Read the fixture file as text, locate each fixture's `expected: [...]`
//      block via brace-balanced scanning, and splice in a freshly serialised
//      array that matches the existing tab-indent / trailing-comma style.
//   3. `input` sections are never touched, which keeps unrelated style details
//      (property order, label presence, omitted spanX/spanY, ...) exactly.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

import { calculateLayout } from "ui5/misc/util/gridvis/dynamicgrid/GridEngine";
import fixtures from "../qunit/gridvis/dynamicgrid/fixtures/engine-snapshots.ts";

const here = dirname(fileURLToPath(import.meta.url));
const fixturesPath = resolve(
	here,
	"..",
	"qunit",
	"gridvis",
	"dynamicgrid",
	"fixtures",
	"engine-snapshots.ts",
);

const TAB = "\t";

// Serialise a single expected entry. Indentation `depth` counts tabs; the
// opening `{` is written at `depth` tabs, inner keys at `depth + 1`, etc.
// Property order matches the snapshot module's existing style exactly.
function formatExpectedEntry(entry, depth) {
	const pad = TAB.repeat(depth);
	const inner = TAB.repeat(depth + 1);
	const innerLayout = TAB.repeat(depth + 2);
	const lines = [`${pad}{`];
	lines.push(`${inner}gridX: ${entry.gridX === null ? "null" : entry.gridX},`);
	lines.push(`${inner}gridY: ${entry.gridY === null ? "null" : entry.gridY},`);
	lines.push(`${inner}spanX: ${entry.spanX === null ? "null" : entry.spanX},`);
	lines.push(`${inner}spanY: ${entry.spanY === null ? "null" : entry.spanY},`);
	if (entry.layout === null) {
		lines.push(`${inner}layout: null,`);
	} else {
		lines.push(`${inner}layout: {`);
		lines.push(`${innerLayout}left: ${entry.layout.left},`);
		lines.push(`${innerLayout}top: ${entry.layout.top},`);
		lines.push(`${innerLayout}width: ${entry.layout.width},`);
		lines.push(`${innerLayout}height: ${entry.layout.height},`);
		lines.push(`${inner}},`);
	}
	lines.push(`${inner}redistributed: ${entry.redistributed},`);
	lines.push(`${pad}},`);
	return lines.join("\n");
}

// Render the full `expected: [ ... ],` block (keyword + array + trailing
// comma) at a given tab depth. `depth` is the tab count for the `expected:`
// line itself (the fixture-object level, typically 2 tabs inside `fixtures`).
function formatExpectedBlock(entries, depth) {
	const pad = TAB.repeat(depth);
	if (entries.length === 0) {
		return `${pad}expected: [],`;
	}
	const body = entries.map((e) => formatExpectedEntry(e, depth + 1)).join("\n");
	return `${pad}expected: [\n${body}\n${pad}],`;
}

// Locate `expected:` occurrences inside a named fixture block and rewrite
// them. Each fixture in the source is `\tNAME: {\n\t\tinput: {...},\n\t\texpected: [...],\n\t},`.
// For safety we scan for the fixture-key line `\tNAME: {`, then find the
// first `\n\t\texpected: [` inside that block, walk balanced brackets to
// the closing `],`, and splice.
function rewriteFixtureExpected(text, fixtureName, newExpectedBlock) {
	const keyPattern = new RegExp(`\\n\\t${fixtureName}:\\s*\\{\\n`);
	const keyMatch = keyPattern.exec(text);
	if (!keyMatch) {
		throw new Error(`fixture key not found: ${fixtureName}`);
	}
	const blockStart = keyMatch.index + keyMatch[0].length;
	const expectedTag = "\n\t\texpected: [";
	const expectedStart = text.indexOf(expectedTag, blockStart);
	if (expectedStart < 0) {
		throw new Error(`"expected: [" not found in fixture ${fixtureName}`);
	}
	// Walk balanced brackets from the `[` to its matching `]`.
	const openBracket = expectedStart + expectedTag.length - 1; // index of `[`
	let depth = 0;
	let i = openBracket;
	for (; i < text.length; i++) {
		const ch = text[i];
		if (ch === "[") depth++;
		else if (ch === "]") {
			depth--;
			if (depth === 0) break;
		}
	}
	if (depth !== 0) {
		throw new Error(`unbalanced brackets in fixture ${fixtureName}`);
	}
	// Consume the trailing `,` after `]` so we replace `expected: [...],` as
	// a unit; the replacement block emits its own trailing comma.
	let endExcl = i + 1;
	if (text[endExcl] === ",") endExcl++;
	// Replacement starts at the leading `\n` (to preserve indent),
	// so subtract the leading `\n` from expectedTag and keep the `\t\t`
	// indentation inline via newExpectedBlock.
	const replaceFrom = expectedStart + 1; // skip the leading `\n`
	return text.slice(0, replaceFrom) + newExpectedBlock + text.slice(endExcl);
}

let regenerated = 0;
let fileText = readFileSync(fixturesPath, "utf8");

for (const [name, fixture] of Object.entries(fixtures)) {
	const rects = calculateLayout(
		fixture.input.items,
		fixture.input.maxCols,
		fixture.input.maxRows,
	);
	const expected = rects.map((r) => {
		const it = r.item;
		return {
			gridX: it.gridX ?? null,
			gridY: it.gridY ?? null,
			spanX: it.spanX ?? null,
			spanY: it.spanY ?? null,
			layout: r.layout,
			redistributed: r.redistributed,
		};
	});
	const block = formatExpectedBlock(expected, 2);
	fileText = rewriteFixtureExpected(fileText, name, block);
	regenerated++;
}

writeFileSync(fixturesPath, fileText, "utf8");
process.stdout.write(`regenerated ${regenerated} snapshots\n`);
