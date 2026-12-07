import Filter from "sap/ui/model/Filter";
import FilterOperator from "sap/ui/model/FilterOperator";
import ODataModel from "sap/ui/model/odata/v2/ODataModel";
import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";

// A real V2 ODataModel against the published $metadata of the OData.org reference services
// (fixtures/*.v2.metadata.xml, fetched unchanged), so key building and function import lookup
// run through UI5's own metadata handling instead of a mock. Requests are answered by a sinon
// fake server; `useBatch: false` keeps every request a plain HTTP call instead of a $batch.

/** The subset of sinon 4's fake server these tests use (not in @types/sinon). */
interface FakeRequest {
	method: string;
	url: string;
	requestBody: string | null;
	requestHeaders: Record<string, string>;
	respond(status: number, headers: Record<string, string>, body: string): void;
}
interface FakeServer {
	respondImmediately: boolean;
	respondWith(handler: (request: FakeRequest) => void): void;
	restore(): void;
	xhr: {
		useFilters: boolean;
		filters: unknown[];
		/** A filter returning true lets the request through to the network. */
		addFilter(filter: (method: string, url: string) => boolean): void;
	};
}
const { fakeServer } = sinon as unknown as { fakeServer: { create(): FakeServer } };

const FIXTURES = "test-resources/ui5/misc/util/qunit/odata/fixtures/";
const JSON_HEADERS = { "Content-Type": "application/json", DataServiceVersion: "2.0" };

interface Service {
	promisifier: ODataV2ModelPromisifier;
	model: ODataModel;
	/** Every request after $metadata, as "METHOD url" plus the body for writes; a tunnelled method is shown as sent in `x-http-method`. */
	sent: string[];
	server: FakeServer;
}

/** V2 shares loaded metadata between models of the same service URL, so each service gets its own. */
let serial = 0;

/** Answers `$metadata` with the fixture and every other request from `answer` (default 204). */
async function service(
	fixture: string,
	answer: (request: FakeRequest) => [number, string] = () => [204, ""],
): Promise<Service> {
	const metadata = await (await fetch(sap.ui.require.toUrl(FIXTURES + fixture))).text();
	const serviceUrl = `/svc/${++serial}/`;
	const server = fakeServer.create();
	server.respondImmediately = true;
	// Only the service is faked; UI5's own loads (CLDR data for V2's date types) go through.
	server.xhr.useFilters = true;
	server.xhr.addFilter((_method, url) => !url.startsWith(serviceUrl));
	const sent: string[] = [];
	server.respondWith((request) => {
		const url = decodeURIComponent(request.url.slice(serviceUrl.length));
		if (url.startsWith("$metadata")) {
			request.respond(
				200,
				{ "Content-Type": "application/xml", DataServiceVersion: "2.0" },
				metadata,
			);
			return;
		}
		const method = request.requestHeaders["x-http-method"] ?? request.method;
		sent.push(`${method} ${url}${request.requestBody ? " " + request.requestBody : ""}`);
		const [status, body] = answer(request);
		request.respond(
			status,
			status === 204 ? { DataServiceVersion: "2.0" } : JSON_HEADERS,
			body,
		);
	});
	const model = new ODataModel(serviceUrl, { useBatch: false, tokenHandling: false });
	return { promisifier: new ODataV2ModelPromisifier(model), model, sent, server };
}

function teardown(s: Service): void {
	s.promisifier.destroy();
	s.model.destroy();
	s.server.restore();
	s.server.xhr.useFilters = false;
	s.server.xhr.filters = [];
}

const messageOf = (call: Promise<unknown>): Promise<string | undefined> =>
	call.then(
		() => undefined,
		(e: unknown) => (e as { message: string }).message,
	);

QUnit.module("ODataV2ModelPromisifier - real $metadata: Northwind");

QUnit.test("a read by a composite key from $metadata", async (assert) => {
	const s = await service("northwind.v2.metadata.xml", () => [200, '{"d":{"ProductID":11}}']);
	try {
		await s.model.metadataLoaded(true);
		const composite = s.promisifier.createKey("Order_Details", {
			OrderID: 10248,
			ProductID: 11,
		});
		const detail = await s.promisifier.read("/" + composite);

		assert.deepEqual(s.sent, ["GET Order_Details(OrderID=10248,ProductID=11)"]);
		assert.strictEqual((detail as { ProductID: number }).ProductID, 11, "entity read");
		assert.strictEqual(s.promisifier.getModel(), s.model, "getModel returns the wrapped model");
	} finally {
		teardown(s);
	}
});

QUnit.test("an entity-set read with filters resolves { results }", async (assert) => {
	const s = await service("northwind.v2.metadata.xml", () => [
		200,
		'{"d":{"results":[{"ProductID":1},{"ProductID":2}]}}',
	]);
	try {
		const { results } = await s.promisifier.read("/Products", {
			filters: [new Filter("Discontinued", FilterOperator.EQ, false)],
			urlParameters: { $select: "ProductID" },
			parse: (data) => data as { results: Array<{ ProductID: number }> },
		});

		assert.deepEqual(s.sent, ["GET Products?$select=ProductID&$filter=Discontinued eq false"]);
		assert.deepEqual(
			results.map((row) => row.ProductID),
			[1, 2],
			"rows",
		);
	} finally {
		teardown(s);
	}
});

QUnit.test("a service without function imports rejects callFunction", async (assert) => {
	const s = await service("northwind.v2.metadata.xml");
	try {
		const error = await messageOf(s.promisifier.callFunction("/Discontinue"));

		assert.ok(
			error?.includes("no function import with HTTP method GET"),
			`rejects (got: ${error})`,
		);
		assert.deepEqual(s.sent, [], "nothing sent");
	} finally {
		teardown(s);
	}
});

QUnit.module("ODataV2ModelPromisifier - real $metadata: OData.svc");

const RATED = '{"d":{"results":[{"ID":1,"Rating":3}]}}';

QUnit.test("a GET function import with parameters", async (assert) => {
	const s = await service("odata.v2.metadata.xml", () => [200, RATED]);
	try {
		const result = await s.promisifier.callFunction("/GetProductsByRating", {
			urlParameters: { rating: "3" },
		});

		assert.deepEqual(s.sent, ["GET GetProductsByRating?rating=3"]);
		assert.deepEqual(result, { results: [{ ID: 1, Rating: 3 }] }, "collection result");
	} finally {
		teardown(s);
	}
});

QUnit.test("callFunctionWithContext yields the function import's context", async (assert) => {
	const s = await service("odata.v2.metadata.xml", () => [200, RATED]);
	try {
		const { result, context } = await s.promisifier.callFunctionWithContext(
			"/GetProductsByRating",
			{ urlParameters: { rating: "3" } },
		);

		assert.deepEqual(result, { results: [{ ID: 1, Rating: 3 }] }, "result");
		assert.ok(
			context.getPath().startsWith("/GetProductsByRating"),
			`path ${context.getPath()}`,
		);
		assert.strictEqual(context.getProperty("rating"), "3", "parameters live on the context");
	} finally {
		teardown(s);
	}
});

QUnit.test("the out-of-order group submits the call immediately", async (assert) => {
	const s = await service("odata.v2.metadata.xml", () => [200, RATED]);
	try {
		await s.promisifier.callFunction("/GetProductsByRating", {
			urlParameters: { rating: "3" },
			groupId: ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING,
		});

		assert.deepEqual(
			s.sent,
			["GET GetProductsByRating?rating=3"],
			"sent without a manual submit",
		);
	} finally {
		teardown(s);
	}
});

QUnit.test("an HTTP method that does not match $metadata rejects", async (assert) => {
	const s = await service("odata.v2.metadata.xml");
	try {
		const error = await messageOf(
			s.promisifier.callFunction("/GetProductsByRating", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { rating: "3" },
			}),
		);

		assert.ok(
			error?.includes("no function import with HTTP method POST"),
			`rejects (got: ${error})`,
		);
		assert.deepEqual(s.sent, [], "nothing sent");
	} finally {
		teardown(s);
	}
});

QUnit.test("create, update and remove send V2 requests", async (assert) => {
	const s = await service("odata.v2.metadata.xml", (request) =>
		request.method === "POST" ? [201, '{"d":{"ID":0,"Name":"Bread"}}'] : [204, ""],
	);
	try {
		const created = await s.promisifier.create("/Categories", { ID: 9, Name: "Snacks" });
		await s.promisifier.update("/Categories(9)", { Name: "Sweets" }, { eTag: 'W/"1"' });
		await s.promisifier.remove("/Categories(9)");

		assert.deepEqual(s.sent, [
			'POST Categories {"ID":9,"Name":"Snacks"}',
			'MERGE Categories(9) {"Name":"Sweets"}',
			"DELETE Categories(9)",
		]);
		assert.deepEqual(created, { ID: 0, Name: "Bread" }, "created entity");
	} finally {
		teardown(s);
	}
});

QUnit.module("ODataV2ModelPromisifier - real $batch");

QUnit.test(
	"submitChanges resolves on HTTP 202 partial failure while the 412 sub-request rejects with If-Match forwarded",
	async (assert) => {
		const metadata = await (
			await fetch(sap.ui.require.toUrl(FIXTURES + "odata.v2.metadata.xml"))
		).text();
		const serviceUrl = `/svc/${++serial}/`;
		const server = fakeServer.create();
		server.respondImmediately = true;
		server.xhr.useFilters = true;
		server.xhr.addFilter((_method, url) => !url.startsWith(serviceUrl));

		let capturedBatchBody = "";
		server.respondWith((request) => {
			const url = decodeURIComponent(request.url.slice(serviceUrl.length));
			if (url.startsWith("$metadata")) {
				request.respond(
					200,
					{ "Content-Type": "application/xml", DataServiceVersion: "2.0" },
					metadata,
				);
				return;
			}
			if (url.startsWith("$batch")) {
				capturedBatchBody = request.requestBody ?? "";
				const batchBoundary = "batch_resp";
				const csBoundary = "changeset_ok";
				const errBody = JSON.stringify({
					error: {
						code: "ETAG_MISMATCH",
						message: { lang: "en", value: "Precondition failed" },
					},
				});
				const resp =
					`--${batchBoundary}\r\n` +
					`Content-Type: multipart/mixed; boundary=${csBoundary}\r\n\r\n` +
					`--${csBoundary}\r\n` +
					"Content-Type: application/http\r\n" +
					"Content-Transfer-Encoding: binary\r\n\r\n" +
					"HTTP/1.1 204 No Content\r\n" +
					"DataServiceVersion: 2.0\r\n\r\n" +
					`\r\n--${csBoundary}--\r\n` +
					`--${batchBoundary}\r\n` +
					"Content-Type: application/http\r\n" +
					"Content-Transfer-Encoding: binary\r\n\r\n" +
					"HTTP/1.1 412 Precondition Failed\r\n" +
					"Content-Type: application/json\r\n" +
					"DataServiceVersion: 2.0\r\n\r\n" +
					`${errBody}\r\n` +
					`--${batchBoundary}--\r\n`;
				request.respond(
					202,
					{
						"Content-Type": `multipart/mixed; boundary=${batchBoundary}`,
						DataServiceVersion: "2.0",
					},
					resp,
				);
			}
		});

		const model = new ODataModel(serviceUrl, { useBatch: true, tokenHandling: false });
		model.setDeferredGroups(["save"]);
		const promisifier = new ODataV2ModelPromisifier(model);
		try {
			const okOp = promisifier.update(
				"/Categories(1)",
				{ Name: "Fresh" },
				{ groupId: "save", changeSetId: "cs1", eTag: 'W/"1"' },
			);
			const conflictOp = promisifier.update(
				"/Categories(2)",
				{ Name: "Stale" },
				{ groupId: "save", changeSetId: "cs2", eTag: 'W/"stale"' },
			);

			const batchResult = (await promisifier.submitChanges("save")) as {
				__batchResponses?: unknown[];
			};
			const [first, second] = await Promise.allSettled([okOp, conflictOp]);

			assert.ok(
				capturedBatchBody.includes('If-Match: W/"1"') &&
					capturedBatchBody.includes('If-Match: W/"stale"'),
				"both eTag values sent as If-Match headers inside $batch",
			);
			assert.strictEqual(
				batchResult.__batchResponses?.length,
				2,
				"submitChanges resolves with both batch responses on HTTP 202",
			);
			assert.strictEqual(first.status, "fulfilled", "first changeset resolved");
			assert.strictEqual(second.status, "rejected", "second changeset rejected on 412");
			if (second.status === "rejected") {
				const err = second.reason as Error & { statusCode?: number | string };
				assert.ok(err instanceof Error, "rejection reason is an Error instance");
				assert.strictEqual(Number(err.statusCode), 412, "412 status preserved from $batch");
			}
		} finally {
			promisifier.destroy();
			model.destroy();
			server.restore();
			server.xhr.useFilters = false;
			server.xhr.filters = [];
		}
	},
);
