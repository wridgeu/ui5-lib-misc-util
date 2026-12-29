import {
	extractODataErrorMessages,
	extractODataErrorText,
} from "ui5/misc/util/odata/ODataErrorParser";

QUnit.module("ODataErrorParser");

QUnit.test("extracts SAP Gateway V2 innererror.errordetails from JSON responseText", (assert) => {
	const v2Error = Object.assign(new Error("HTTP request failed"), {
		statusCode: "400",
		responseText: JSON.stringify({
			error: {
				code: "SY/530",
				message: { lang: "en", value: "An exception was raised." },
				innererror: {
					errordetails: [
						{
							code: "/SCWM/L3/001",
							message: "Storage bin A-01-01 is blocked for putaway",
							severity: "error",
							target: "/WarehouseTask('1')/DestinationBin",
						},
						{
							code: "/SCWM/L3/002",
							message: "Handling unit 1800001234 is locked",
							severity: "warning",
							target: "",
						},
						{
							// Duplicate text should be deduplicated
							code: "/SCWM/L3/001",
							message: "Storage bin A-01-01 is blocked for putaway",
							severity: "error",
						},
					],
				},
			},
		}),
	});

	assert.deepEqual(
		extractODataErrorMessages(v2Error),
		[
			{
				message: "Storage bin A-01-01 is blocked for putaway",
				code: "/SCWM/L3/001",
				severity: "error",
				target: "/WarehouseTask('1')/DestinationBin",
			},
			{
				message: "Handling unit 1800001234 is locked",
				code: "/SCWM/L3/002",
				severity: "warning",
			},
		],
		"extracts and deduplicates V2 errordetails",
	);
	assert.strictEqual(
		extractODataErrorText(v2Error),
		"Storage bin A-01-01 is blocked for putaway\nHandling unit 1800001234 is locked",
		"joins V2 messages with newline by default",
	);
});

QUnit.test(
	"falls back to V2 top-level error.message.value when errordetails is empty",
	(assert) => {
		const v2Error = {
			message: "HTTP request failed",
			responseText: JSON.stringify({
				error: {
					code: "412",
					message: { lang: "en", value: "ETag mismatch" },
					innererror: { errordetails: [] },
				},
			}),
		};

		assert.deepEqual(
			extractODataErrorMessages(v2Error),
			[{ message: "ETag mismatch", code: "412" }],
			"uses top-level V2 message when errordetails is empty",
		);
		assert.strictEqual(extractODataErrorText(v2Error), "ETag mismatch");
	},
);

QUnit.test("parses V2 XML responseText with and without errordetails", (assert) => {
	const xmlWithDetails = {
		message: "HTTP request failed",
		responseText: `<?xml version="1.0" encoding="utf-8"?>
			<error xmlns="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata">
				<code>SY/530</code>
				<message xml:lang="en">Generic error</message>
				<innererror>
					<errordetails>
						<errordetail>
							<code>/SCWM/001</code>
							<message>Bin A &amp; B blocked</message>
							<severity>error</severity>
							<target>/Bin</target>
						</errordetail>
					</errordetails>
				</innererror>
			</error>`,
	};

	assert.deepEqual(
		extractODataErrorMessages(xmlWithDetails),
		[{ message: "Bin A & B blocked", code: "/SCWM/001", severity: "error", target: "/Bin" }],
		"parses XML errordetail and decodes XML entities",
	);

	const xmlSimple = {
		responseText: `<m:error xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata"><m:code>E01</m:code><m:message xml:lang="en"><![CDATA[Order <42> locked]]></m:message></m:error>`,
	};
	assert.deepEqual(
		extractODataErrorMessages(xmlSimple),
		[{ message: "Order <42> locked", code: "E01" }],
		"parses namespaced XML error envelope with CDATA via XMLHelper",
	);

	const malformedXml = Object.assign(new Error("Gateway XML error"), {
		responseText: "<error><message>unclosed",
	});
	assert.strictEqual(
		extractODataErrorText(malformedXml),
		"Gateway XML error",
		"falls back to error.message when XML is malformed",
	);
});

QUnit.test(
	"recognizes the Common severity alias and prefers the first valid severity",
	(assert) => {
		const error = {
			message: "Order locked",
			"@Common.numericSeverity": 4,
			details: [
				{ message: "Warning", "@Common.numericSeverity": 3 },
				{
					message: "Gateway wins",
					"@SAP__common.numericSeverity": 2,
					"@Common.numericSeverity": 3,
				},
				{
					message: "Fallback",
					"@SAP__common.numericSeverity": 0,
					"@Common.numericSeverity": 1,
				},
				{ message: "Text wins", severity: "warning", "@Common.numericSeverity": 4 },
			],
		};
		assert.deepEqual(
			extractODataErrorMessages({ error }).map((entry) => entry.severity),
			["error", "warning", "info", "success", "warning"],
		);
	},
);

QUnit.test(
	"extracts SAP Gateway V4 error.error and error.details with numericSeverity",
	(assert) => {
		const v4Error = Object.assign(new Error("Warehouse task cannot be confirmed"), {
			error: {
				code: "/SCWM/L3/010",
				message: "Warehouse task cannot be confirmed",
				target: "ActualQuantity",
				"@SAP__common.numericSeverity": 4,
				details: [
					{
						code: "/SCWM/L3/011",
						message: "Actual quantity exceeds open quantity",
						target: "ActualQuantity",
						"@SAP__common.numericSeverity": 4,
					},
					{
						code: "/SCWM/L3/012",
						message: "Check HU weight",
						"@SAP__common.numericSeverity": 3,
					},
					{
						code: "/SCWM/L3/013",
						message: "Informational note",
						"@SAP__common.numericSeverity": 2,
					},
					{
						code: "/SCWM/L3/014",
						message: "Partial step succeeded",
						"@SAP__common.numericSeverity": 1,
					},
				],
			},
		});

		assert.deepEqual(
			extractODataErrorMessages(v4Error),
			[
				{
					message: "Warehouse task cannot be confirmed",
					code: "/SCWM/L3/010",
					severity: "error",
					target: "ActualQuantity",
				},
				{
					message: "Actual quantity exceeds open quantity",
					code: "/SCWM/L3/011",
					severity: "error",
					target: "ActualQuantity",
				},
				{
					message: "Check HU weight",
					code: "/SCWM/L3/012",
					severity: "warning",
				},
				{
					message: "Informational note",
					code: "/SCWM/L3/013",
					severity: "info",
				},
				{
					message: "Partial step succeeded",
					code: "/SCWM/L3/014",
					severity: "success",
				},
			],
			"extracts V4 top-level message and all details with mapped severities",
		);
	},
);

QUnit.test("deduplicates V4 details that repeat the top-level message", (assert) => {
	const v4Error = {
		error: {
			message: "Order already confirmed",
			details: [
				{
					code: "/SCWM/999",
					message: "Order already confirmed",
					severity: "error",
					target: "Status",
				},
			],
		},
	};

	assert.deepEqual(
		extractODataErrorMessages(v4Error),
		[
			{
				message: "Order already confirmed",
				code: "/SCWM/999",
				severity: "error",
				target: "Status",
			},
		],
		"merges duplicate top-level and detail entries while preserving metadata",
	);
});

QUnit.test("flattens AggregateError from ODataV4ModelHelper#submitBatch", (assert) => {
	const err1 = Object.assign(new Error("Task 1 failed"), {
		error: { code: "E1", message: "Task 1 failed", "@SAP__common.numericSeverity": 4 },
	});
	const err2 = Object.assign(new Error("Task 2 failed"), {
		error: { code: "E2", message: "Task 2 failed", "@SAP__common.numericSeverity": 4 },
	});
	const batchError = new AggregateError([err1, err2], "2 of 2 calls failed");

	assert.strictEqual(
		extractODataErrorText(batchError, { separator: "; " }),
		"Task 1 failed; Task 2 failed",
		"flattens AggregateError entries and respects custom separator",
	);
});

QUnit.test("handles malformed responseText, plain errors, strings, and empty values", (assert) => {
	const malformed = Object.assign(new Error("Gateway timeout"), {
		responseText: "{not valid json",
	});
	assert.strictEqual(
		extractODataErrorText(malformed),
		"Gateway timeout",
		"falls back to error.message when responseText is invalid JSON",
	);

	assert.strictEqual(extractODataErrorText("Direct failure"), "Direct failure");
	assert.strictEqual(extractODataErrorText(new Error("Plain error")), "Plain error");
	assert.strictEqual(extractODataErrorText(null), undefined, "returns undefined for null");
	assert.strictEqual(
		extractODataErrorText(undefined),
		undefined,
		"returns undefined for undefined",
	);
	assert.strictEqual(
		extractODataErrorText({}, { fallback: "Unknown error" }),
		"Unknown error",
		"returns explicit fallback when no message found",
	);
});

QUnit.test("preserves identical messages on distinct targets and reads response.body", (assert) => {
	const v4MultiTarget = {
		error: {
			message: "Validation failed",
			details: [
				{ message: "Required", target: "Warehouse" },
				{ message: "Required", target: "StorageBin" },
			],
		},
	};
	assert.deepEqual(
		extractODataErrorMessages(v4MultiTarget),
		[
			{ message: "Validation failed" },
			{ message: "Required", target: "Warehouse" },
			{ message: "Required", target: "StorageBin" },
		],
		"keeps identical messages when their targets differ",
	);

	const datajsStyle = {
		response: {
			body: JSON.stringify({
				error: { code: "E42", message: { value: "From response.body" } },
			}),
		},
	};
	assert.deepEqual(
		extractODataErrorMessages(datajsStyle),
		[{ message: "From response.body", code: "E42" }],
		"parses error envelope from response.body when responseText is absent",
	);
});

QUnit.test("ignores Object.prototype keys in severity strings", (assert) => {
	const protoPayload = {
		error: {
			message: "Untrusted severity",
			severity: "__proto__",
			details: [
				{ message: "Constructor key", severity: "constructor" },
				{
					message: "Proto with numeric fallback",
					severity: "__proto__",
					"@SAP__common.numericSeverity": 3,
				},
			],
		},
	};

	const parsed = extractODataErrorMessages(protoPayload);
	assert.strictEqual(
		parsed[0]?.severity,
		undefined,
		"__proto__ does not resolve to Object.prototype",
	);
	assert.strictEqual(
		parsed[1]?.severity,
		undefined,
		"constructor does not resolve to Object.prototype.constructor",
	);
	assert.strictEqual(
		parsed[2]?.severity,
		"warning",
		"falls back to numericSeverity when string severity is not a known value",
	);
});

QUnit.test(
	"extracts V4 details and V2 innererror.errordetails from unwrapped error envelopes",
	(assert) => {
		const unwrappedV4 = {
			code: "/SCWM/L3/010",
			message: "Top-level V4 message",
			"@SAP__common.numericSeverity": 4,
			details: [
				{
					code: "/SCWM/L3/011",
					message: "Detail V4 message",
					target: "Quantity",
					"@SAP__common.numericSeverity": 3,
				},
			],
		};

		assert.deepEqual(
			extractODataErrorMessages(unwrappedV4),
			[
				{ message: "Top-level V4 message", code: "/SCWM/L3/010", severity: "error" },
				{
					message: "Detail V4 message",
					code: "/SCWM/L3/011",
					severity: "warning",
					target: "Quantity",
				},
			],
			"unwrapped V4 envelope preserves details",
		);

		const unwrappedV2 = {
			code: "SY/530",
			message: { lang: "en", value: "Generic V2 message" },
			innererror: {
				errordetails: [
					{
						code: "/SCWM/001",
						message: "Bin A-01-01 blocked",
						severity: "error",
						target: "/Bin",
					},
				],
			},
		};

		assert.deepEqual(
			extractODataErrorMessages(unwrappedV2),
			[
				{
					message: "Bin A-01-01 blocked",
					code: "/SCWM/001",
					severity: "error",
					target: "/Bin",
				},
			],
			"unwrapped V2 envelope preserves innererror.errordetails",
		);
	},
);

QUnit.test(
	"extractODataErrorText overloads narrow return type when fallback is provided",
	(assert) => {
		const withFallback: string = extractODataErrorText({}, { fallback: "Fallback text" });
		assert.strictEqual(
			withFallback,
			"Fallback text",
			"returns guaranteed string when fallback is set",
		);

		const withMessageAndFallback: string = extractODataErrorText(new Error("Boom"), {
			fallback: "Fallback text",
		});
		assert.strictEqual(
			withMessageAndFallback,
			"Boom",
			"returns extracted message when present even with fallback",
		);

		const withoutFallback: string | undefined = extractODataErrorText({});
		assert.strictEqual(
			withoutFallback,
			undefined,
			"returns undefined when fallback is omitted",
		);
	},
);
