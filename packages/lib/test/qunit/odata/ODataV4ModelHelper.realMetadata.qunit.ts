import ODataModel from "sap/ui/model/odata/v4/ODataModel";
import ODataV4ModelHelper from "ui5/misc/util/odata/ODataV4ModelHelper";

// A real V4 ODataModel against the published $metadata of the OData.org reference services
// (fixtures/*.metadata.xml, fetched unchanged), so operation lookup, key predicates and result
// unwrapping run through UI5's own metamodel instead of a mock. Requests are answered by a sinon
// fake server; `$direct` keeps every request a plain HTTP call instead of a $batch.

/** The subset of sinon 4's fake server these tests use (not in @types/sinon). */
interface FakeRequest {
	method: string;
	url: string;
	requestBody: string | null;
	respond(status: number, headers: Record<string, string>, body: string): void;
}
interface FakeServer {
	respondImmediately: boolean;
	respondWith(handler: (request: FakeRequest) => void): void;
	restore(): void;
}
const { fakeServer } = sinon as unknown as { fakeServer: { create(): FakeServer } };

const FIXTURES = "test-resources/ui5/misc/util/qunit/odata/fixtures/";
const JSON_HEADERS = {
	"Content-Type": "application/json;odata.metadata=minimal",
	"OData-Version": "4.0",
};

interface Service {
	helper: ODataV4ModelHelper;
	model: ODataModel;
	/** Every request after $metadata, as "METHOD url" plus the JSON body for POSTs. */
	sent: string[];
	server: FakeServer;
}

/** Answers `$metadata` with the fixture and every other request from `answer` (default 204). */
async function service(
	fixture: string,
	answer: (request: FakeRequest) => [number, string] = () => [204, ""],
): Promise<Service> {
	const metadata = await (await fetch(sap.ui.require.toUrl(FIXTURES + fixture))).text();
	const server = fakeServer.create();
	server.respondImmediately = true;
	const sent: string[] = [];
	server.respondWith((request) => {
		const url = request.url.replace(/^\/svc\//, "");
		if (url.startsWith("$metadata")) {
			request.respond(
				200,
				{ "Content-Type": "application/xml", "OData-Version": "4.0" },
				metadata,
			);
			return;
		}
		sent.push(
			`${request.method} ${url}${request.requestBody ? " " + request.requestBody : ""}`,
		);
		const [status, body] = answer(request);
		request.respond(status, status === 204 ? { "OData-Version": "4.0" } : JSON_HEADERS, body);
	});
	const model = new ODataModel({ serviceUrl: "/svc/", groupId: "$direct" });
	return { helper: new ODataV4ModelHelper(model), model, sent, server };
}

function teardown(s: Service): void {
	s.helper.destroy();
	s.model.destroy();
	s.server.restore();
}

const RUSSELL = { entitySet: "People", key: { UserName: "russellwhyte" } };

QUnit.module("ODataV4ModelHelper - real $metadata: TripPin");

QUnit.test("bound action by plain name, no return value", async (assert) => {
	const s = await service("trippin.metadata.xml");
	try {
		const result = await s.helper.invoke("ShareTrip", {
			entity: RUSSELL,
			ignoreETag: true, // An absolute target has no binding context to override.
			parameters: { userName: "scottketchum", tripId: 0 },
		});

		assert.deepEqual(s.sent, [
			`POST People('russellwhyte')/Trippin.ShareTrip {"userName":"scottketchum","tripId":0}`,
		]);
		assert.deepEqual(result, {}, "204");
	} finally {
		teardown(s);
	}
});

QUnit.test("bound action with a primitive return type is unwrapped", async (assert) => {
	const s = await service("trippin.metadata.xml", () => [200, '{"value":true}']);
	try {
		const result = await s.helper.invoke("UpdateLastName", {
			entity: RUSSELL,
			parameters: { lastName: "White" },
		});

		assert.deepEqual(s.sent, [
			`POST People('russellwhyte')/Trippin.UpdateLastName {"lastName":"White"}`,
		]);
		assert.strictEqual(result, true, "Edm.Boolean, not { value }");
	} finally {
		teardown(s);
	}
});

QUnit.test("bound function returning an entity, by qualified name", async (assert) => {
	const s = await service("trippin.metadata.xml", () => [
		200,
		'{"AirlineCode":"AA","Name":"American Airlines"}',
	]);
	try {
		const result = await s.helper.invoke("Trippin.GetFavoriteAirline", { entity: RUSSELL });

		assert.deepEqual(s.sent, ["GET People('russellwhyte')/Trippin.GetFavoriteAirline()"]);
		assert.deepEqual(result, { AirlineCode: "AA", Name: "American Airlines" }, "entity as is");
	} finally {
		teardown(s);
	}
});

QUnit.test("bound function returning a collection is unwrapped", async (assert) => {
	const s = await service("trippin.metadata.xml", () => [
		200,
		'{"value":[{"TripId":1},{"TripId":2}]}',
	]);
	try {
		const result = await s.helper.invoke("GetFriendsTrips", {
			entity: RUSSELL,
			parameters: { userName: "ronaldmundy" },
		});

		assert.deepEqual(s.sent, [
			"GET People('russellwhyte')/Trippin.GetFriendsTrips(userName='ronaldmundy')",
		]);
		assert.deepEqual(result, [{ TripId: 1 }, { TripId: 2 }], "Collection(Trip) as the array");
	} finally {
		teardown(s);
	}
});

QUnit.test("an operation bound to a navigation target, through a Context", async (assert) => {
	const s = await service("trippin.metadata.xml", (request) =>
		request.url.includes("GetInvolvedPeople")
			? [200, '{"value":[{"UserName":"russellwhyte"}]}']
			: [200, '{"TripId":0,"Name":"Trip in US"}'],
	);
	try {
		const binding = s.model.bindContext("/People('russellwhyte')/Trips(0)");
		const trip = binding.getBoundContext()!;
		await trip.requestObject();

		const result = await s.helper.invoke("GetInvolvedPeople", { entity: trip });

		assert.deepEqual(s.sent, [
			"GET People('russellwhyte')/Trips(0)",
			"GET People('russellwhyte')/Trips(0)/Trippin.GetInvolvedPeople()",
		]);
		assert.deepEqual(
			result,
			[{ UserName: "russellwhyte" }],
			"type Trip from the Context's meta path",
		);
		binding.destroy();
	} finally {
		teardown(s);
	}
});

QUnit.test("an operation bound to another type rejects before any request", async (assert) => {
	const s = await service("trippin.metadata.xml");
	try {
		const error = await s.helper.invoke("GetInvolvedPeople", { entity: RUSSELL }).then(
			() => undefined,
			(e: unknown) => (e as Error).message,
		);

		assert.ok(error?.includes("bound to Trippin.Person"), `rejects (got: ${error})`);
		assert.deepEqual(s.sent, [], "nothing sent");
	} finally {
		teardown(s);
	}
});

QUnit.test("unbound function and action imports", async (assert) => {
	const s = await service("trippin.metadata.xml", (request) =>
		request.method === "GET"
			? [200, '{"IcaoCode":"KLAX","Name":"Los Angeles International Airport"}']
			: [204, ""],
	);
	try {
		const airport = await s.helper.invoke("GetNearestAirport", {
			parameters: { lat: 33, lon: -118 },
		});
		const reset = await s.helper.invoke("ResetDataSource", { ignoreETag: true });

		assert.deepEqual(s.sent, [
			"GET GetNearestAirport(lat=33,lon=-118)",
			"POST ResetDataSource {}",
		]);
		assert.deepEqual(
			airport,
			{ IcaoCode: "KLAX", Name: "Los Angeles International Airport" },
			"entity",
		);
		assert.deepEqual(reset, {}, "204");
	} finally {
		teardown(s);
	}
});

QUnit.module("ODataV4ModelHelper - real $metadata: Northwind");

QUnit.test("typed and composite keys from $metadata", async (assert) => {
	const s = await service("northwind.metadata.xml", () => [200, '{"ProductID":1}']);
	try {
		await s.helper.requestObject({ entitySet: "Products", key: { ProductID: 1 } });
		await s.helper.requestObject({
			entitySet: "Order_Details",
			key: { OrderID: 10248, ProductID: 11 },
		});

		assert.deepEqual(s.sent, [
			"GET Products(1)",
			"GET Order_Details(OrderID=10248,ProductID=11)",
		]);
	} finally {
		teardown(s);
	}
});

QUnit.test("a service without operations rejects a plain name", async (assert) => {
	const s = await service("northwind.metadata.xml");
	try {
		const error = await s.helper
			.invoke("Discontinue", { entity: { entitySet: "Products", key: { ProductID: 1 } } })
			.then(
				() => undefined,
				(e: unknown) => (e as Error).message,
			);

		assert.ok(
			error?.includes("no operation 'Discontinue' bound to NorthwindModel.Product"),
			`got: ${error}`,
		);
		assert.deepEqual(s.sent, [], "nothing sent");
	} finally {
		teardown(s);
	}
});

QUnit.module("ODataV4ModelHelper - real $metadata: OData.svc");

QUnit.test(
	"a counted page with a next link cannot masquerade as the full collection",
	async (assert) => {
		const s = await service("odata.metadata.xml", () => [
			200,
			'{"@odata.count":5,"@odata.nextLink":"Products?$skiptoken=2","value":[{"ID":0},{"ID":1}]}',
		]);
		try {
			const error = await s.helper
				.requestList("/Products", { parameters: { $count: true } })
				.then(
					() => undefined,
					(e: Error) => e.message,
				);
			assert.ok(error?.includes("truncated"), error ?? "accepted a partial list");
		} finally {
			teardown(s);
		}
	},
);

QUnit.test(
	"requestList forwards query options and returns expanded rows without the total",
	async (assert) => {
		const s = await service("odata.metadata.xml", () => [
			200,
			'{"@odata.count":2,"value":[{"ID":1,"Supplier":{"ID":3}}]}',
		]);
		try {
			const parameters = {
				$expand: "Supplier",
				$search: "Milk",
				$count: true,
				$$sharedRequest: true,
				language: "en",
			};
			const rows = await s.helper.requestList("/Products", { parameters, length: 1 });
			const query = new URLSearchParams(s.sent[0].split("?")[1]);
			assert.strictEqual(query.get("$expand"), "Supplier");
			assert.strictEqual(query.get("$search"), "Milk");
			assert.strictEqual(query.get("$count"), "true");
			assert.strictEqual(query.get("language"), "en");
			assert.deepEqual(rows, [{ ID: 1, Supplier: { ID: 3 } }]);
		} finally {
			teardown(s);
		}
	},
);

QUnit.test("an Edm.Int32 key and a paged list read", async (assert) => {
	const s = await service("odata.metadata.xml", (request) =>
		request.url.includes("Products(1)")
			? [200, '{"ID":1,"Name":"Milk"}']
			: [200, '{"value":[{"ID":0,"Name":"Bread"},{"ID":1,"Name":"Milk"}]}'],
	);
	try {
		const product = await s.helper.requestObject({ entitySet: "Products", key: { ID: 1 } });
		const rows = await s.helper.requestList("/Products", {
			parameters: { $select: "ID,Name" },
			start: 0,
			length: 2,
		});

		assert.deepEqual(s.sent, [
			"GET Products(1)",
			"GET Products?$select=ID,Name&$skip=0&$top=2",
		]);
		assert.deepEqual(product, { ID: 1, Name: "Milk" }, "entity");
		assert.deepEqual(
			rows,
			[
				{ ID: 0, Name: "Bread" },
				{ ID: 1, Name: "Milk" },
			],
			"rows",
		);
	} finally {
		teardown(s);
	}
});

QUnit.test("an unknown entity set or import rejects before any request", async (assert) => {
	const s = await service("odata.metadata.xml");
	try {
		const unknownSet = await s.helper
			.invoke("Discontinue", { entity: { entitySet: "Nope", key: { ID: 1 } } })
			.then(
				() => undefined,
				(e: unknown) => (e as Error).message,
			);
		const unknownImport = await s.helper.invoke("GetProductsByRating").then(
			() => undefined,
			(e: unknown) => (e as Error).message,
		);

		assert.ok(
			unknownSet?.includes("no entity type at /Nope"),
			`entity set (got: ${unknownSet})`,
		);
		assert.ok(
			unknownImport?.includes("no ActionImport or FunctionImport 'GetProductsByRating'"),
			`import (got: ${unknownImport})`,
		);
		assert.deepEqual(s.sent, [], "nothing sent");
	} finally {
		teardown(s);
	}
});

QUnit.module("ODataV4ModelHelper - real $batch");

QUnit.test(
	"onStrictHandlingFailed confirmation on an API group auto-submits the follow-up $batch without stalling",
	async (assert) => {
		const metadata = await (
			await fetch(sap.ui.require.toUrl(FIXTURES + "trippin.metadata.xml"))
		).text();
		const server = fakeServer.create();
		server.respondImmediately = true;
		let batchCount = 0;
		const seenStrictHeaders: boolean[] = [];

		server.respondWith((request) => {
			const url = request.url.replace(/^\/svc-batch\//, "");
			if (request.method === "HEAD") {
				request.respond(200, { "X-CSRF-Token": "test-token", "OData-Version": "4.0" }, "");
				return;
			}
			if (url.startsWith("$metadata")) {
				request.respond(
					200,
					{ "Content-Type": "application/xml", "OData-Version": "4.0" },
					metadata,
				);
				return;
			}
			if (url.startsWith("$batch")) {
				batchCount++;
				const body = request.requestBody ?? "";
				seenStrictHeaders.push(/Prefer:\s*handling=strict/i.test(body));
				const boundary = "batch_resp";
				if (batchCount === 1) {
					const payload = JSON.stringify({
						error: {
							code: "STRICT_WARN",
							message: "Confirm warning",
							details: [{ code: "W01", message: "Quantity exceeds threshold" }],
						},
					});
					const resp =
						`--${boundary}\r\n` +
						"Content-Type: application/http\r\n" +
						"Content-Transfer-Encoding: binary\r\n\r\n" +
						"HTTP/1.1 412 Precondition Failed\r\n" +
						"Content-Type: application/json\r\n" +
						"Preference-Applied: handling=strict\r\n" +
						"OData-Version: 4.0\r\n\r\n" +
						`${payload}\r\n` +
						`--${boundary}--\r\n`;
					request.respond(
						200,
						{
							"Content-Type": `multipart/mixed; boundary=${boundary}`,
							"OData-Version": "4.0",
						},
						resp,
					);
					return;
				}
				const resp =
					`--${boundary}\r\n` +
					"Content-Type: application/http\r\n" +
					"Content-Transfer-Encoding: binary\r\n\r\n" +
					"HTTP/1.1 200 OK\r\n" +
					"Content-Type: application/json\r\n" +
					"OData-Version: 4.0\r\n\r\n" +
					'{"value":true}\r\n' +
					`--${boundary}--\r\n`;
				request.respond(
					200,
					{
						"Content-Type": `multipart/mixed; boundary=${boundary}`,
						"OData-Version": "4.0",
					},
					resp,
				);
			}
		});

		const model = new ODataModel({ serviceUrl: "/svc-batch/" });
		const helper = new ODataV4ModelHelper(model);
		try {
			const confirmedMessages: string[] = [];
			const call = helper.invoke("UpdateLastName", {
				entity: RUSSELL,
				parameters: { lastName: "White" },
				groupId: "save",
				onStrictHandlingFailed: async (messages) => {
					confirmedMessages.push(...messages.map((m) => m.getMessage()));
					await new Promise((resolve) => setTimeout(resolve, 10));
					return true;
				},
			});

			await helper.submitBatch("save");
			const result = await call;

			assert.strictEqual(result, true, "confirmed retry resolved with unwrapped boolean");
			assert.strictEqual(batchCount, 2, "initial strict $batch plus confirmed retry $batch");
			assert.deepEqual(
				seenStrictHeaders,
				[true, false],
				"first batch sent Prefer: handling=strict, retry omitted it",
			);
			assert.ok(confirmedMessages.length > 0, "strict-handling messages passed to callback");
		} finally {
			helper.destroy();
			model.destroy();
			server.restore();
		}
	},
);

QUnit.test(
	"ignoreETag overrides the bound Context's @odata.etag with If-Match: * over $batch",
	async (assert) => {
		const metadata = await (
			await fetch(sap.ui.require.toUrl(FIXTURES + "trippin.metadata.xml"))
		).text();
		const server = fakeServer.create();
		server.respondImmediately = true;
		const batchBodies: string[] = [];

		server.respondWith((request) => {
			const url = request.url.replace(/^\/svc-etag\//, "");
			if (request.method === "HEAD") {
				request.respond(200, { "X-CSRF-Token": "test-token", "OData-Version": "4.0" }, "");
				return;
			}
			if (url.startsWith("$metadata")) {
				request.respond(
					200,
					{ "Content-Type": "application/xml", "OData-Version": "4.0" },
					metadata,
				);
				return;
			}
			if (url.startsWith("$batch")) {
				const body = request.requestBody ?? "";
				const boundary = "batch_etag";
				if (body.includes("GET People('russellwhyte')")) {
					const person = JSON.stringify({
						"@odata.etag": 'W/"1"',
						UserName: "russellwhyte",
					});
					const resp =
						`--${boundary}\r\n` +
						"Content-Type: application/http\r\n" +
						"Content-Transfer-Encoding: binary\r\n\r\n" +
						"HTTP/1.1 200 OK\r\n" +
						"Content-Type: application/json\r\n" +
						"OData-Version: 4.0\r\n\r\n" +
						`${person}\r\n` +
						`--${boundary}--\r\n`;
					request.respond(
						200,
						{
							"Content-Type": `multipart/mixed; boundary=${boundary}`,
							"OData-Version": "4.0",
						},
						resp,
					);
					return;
				}
				batchBodies.push(body);
				const resp =
					`--${boundary}\r\n` +
					"Content-Type: application/http\r\n" +
					"Content-Transfer-Encoding: binary\r\n\r\n" +
					"HTTP/1.1 204 No Content\r\n" +
					"OData-Version: 4.0\r\n\r\n" +
					`\r\n--${boundary}--\r\n`;
				request.respond(
					200,
					{
						"Content-Type": `multipart/mixed; boundary=${boundary}`,
						"OData-Version": "4.0",
					},
					resp,
				);
			}
		});

		const model = new ODataModel({ serviceUrl: "/svc-etag/" });
		const helper = new ODataV4ModelHelper(model);
		const binding = model.bindContext("/People('russellwhyte')");
		try {
			const person = binding.getBoundContext()!;
			await person.requestObject();

			await helper.invoke("ShareTrip", {
				entity: person,
				parameters: { userName: "scottketchum", tripId: 0 },
			});
			const result = await helper.invoke("ShareTrip", {
				entity: person,
				parameters: { userName: "scottketchum", tripId: 0 },
				ignoreETag: true,
			});

			assert.deepEqual(result, {}, "204 resolves to empty object");
			assert.ok(
				/If-Match:\s*W\/"1"/i.test(batchBodies[0] ?? ""),
				"default invoke sends the entity's @odata.etag in If-Match",
			);
			assert.ok(
				/If-Match:\s*\*/i.test(batchBodies[1] ?? ""),
				"ignoreETag: true overrides If-Match to * inside the $batch request",
			);
		} finally {
			binding.destroy();
			helper.destroy();
			model.destroy();
			server.restore();
		}
	},
);
