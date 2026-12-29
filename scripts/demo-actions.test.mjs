import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { require as requireTs } from "tsx/cjs/api";
import { parseXmlElements } from "./check-xml-controls.mjs";

/** @type {typeof import("../packages/demo-app/webapp/mockdata/v2-packstation/EntityContainer.ts")} */
const packstation = requireTs(
	"../packages/demo-app/webapp/mockdata/v2-packstation/EntityContainer.ts",
	import.meta.url,
);

test("V2 function parameters preserve apostrophes and unwrap typed GUIDs", () => {
	/** @type {typeof import("../packages/demo-app/webapp/mockdata/v2Request.ts")} */
	const { readParam, matchesETag } = requireTs(
		"../packages/demo-app/webapp/mockdata/v2Request.ts",
		import.meta.url,
	);
	const request = { url: "/PackOnTray?Name='D''Angelo%20%26%20Co'&Id=guid'parent'&N=123" };
	assert.equal(readParam(request, "Name"), "D'Angelo & Co");
	assert.equal(readParam(request, "Id"), "parent");
	assert.equal(readParam(request, "N"), "123");
	assert.equal(readParam(request, "Other"), undefined);
	assert.ok(matchesETag('"x", W/"v2"', '"v2"'));
	assert.ok(!matchesETag('"v1"', 'W/"v2"'));
});

const dispatched = new Error("Reached an entity set");

/** Dispatch up to the first data access, without running a mock server or changing stock.
 * @param {string} name
 * @param {string} [query]
 */
function dispatch(name, query = "") {
	return packstation.executeAction.call(
		{
			base: {
				getEntityInterface: async () => {
					throw dispatched;
				},
			},
			throwError(message, statusCode) {
				throw Object.assign(new Error(message), { statusCode });
			},
		},
		{ name },
		{},
		{},
		{ url: "/" + name + query },
	);
}

test("all declared packstation actions reach a handler", async () => {
	const url = new URL(
		"../packages/demo-app/webapp/mockdata/v2-packstation/metadata.xml",
		import.meta.url,
	);
	const { elements, parseErrors } = parseXmlElements(readFileSync(url, "utf8"));
	assert.deepEqual(parseErrors, []);
	const actions = elements.filter((el) => el.localName === "FunctionImport");
	assert.ok(actions.length);
	await Promise.all(
		actions.map(async ({ attributes }) => {
			const name = attributes.find((a) => a.name === "Name")?.value;
			assert.ok(name);
			await assert.rejects(
				dispatch(name),
				(error) =>
					error === dispatched ||
					(error instanceof Error && "statusCode" in error && error.statusCode === 400),
				name,
			);
		}),
	);
});

test("unknown action names never invoke an inherited method", async () => {
	await assert.rejects(dispatch("Unknown"), { statusCode: 501 });
	await assert.rejects(dispatch("toString"), { statusCode: 501 });
});

test("only configured packaging materials can create a shipping unit", async () => {
	await assert.rejects(dispatch("CreateShippingHU", "?PackagingMaterial='constructor'"), {
		statusCode: 400,
	});
});
