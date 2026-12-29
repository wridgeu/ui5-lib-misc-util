# Validation, Typing & Scope

## Validation and typing at boundaries

UI5 covers per-field validation through bindings and types. For runtime schema validation of external payloads and compile-time typing of OData entities from `$metadata`, pair `ui5.misc.util` with the wider TypeScript ecosystem.

### Schema validation at boundaries

UI5 already runs typed validation at the binding and control layer. A binding with a `type` (such as `value="{path: '/qty', type: 'sap.ui.model.type.Integer'}"`) routes values through `parseValue` and `validateValue`. Those methods convert UI values to model values, enforce constraints, and throw `ParseException` or `ValidateException` on failure. `sap.ui.model.SimpleType` defines both hooks, and built-in or custom subclasses override them. When you enable `handleValidation` on the Component, those exceptions flow into `sap.ui.core.Messaging` automatically. Control-property metadata also enforces primitive types on `setX()` calls and binding writes. The framework already covers per-field validation against a known type.

That layer does not cover **structural validation of multi-field payloads at the I/O boundary**. Another system, usually the SAP backend, owns the schema while the frontend maintains its view by hand. The real failure mode is **drift**, not random garbage. The backend interface changes, the frontend TypeScript interfaces lag behind, and application code casts responses to a `<T>` that no longer matches the wire shape. Common examples include WebSocket frames, cast OData responses, multi-AI GS1 scanner payloads, and external JSONModel writes.

Validate payloads at that boundary with a TypeScript schema-validator library. Major modern validators implement the [Standard Schema interop spec](https://github.com/standard-schema/standard-schema) (`StandardSchemaV1`). Consumer code typed against `StandardSchemaV1` accepts any conformant validator. Common choices include:

| Validator | Homepage                            | npm                                                | Repository                                                        | Notes                                                          |
| --------- | ----------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| Zod       | [zod.dev](https://zod.dev/)         | [`zod`](https://www.npmjs.com/package/zod)         | [colinhacks/zod](https://github.com/colinhacks/zod)               | Mature, broad ecosystem, larger bundle.                        |
| Valibot   | [valibot.dev](https://valibot.dev/) | [`valibot`](https://www.npmjs.com/package/valibot) | [fabian-hiller/valibot](https://github.com/fabian-hiller/valibot) | Modular pipelines, lean bundle.                                |
| ArkType   | [arktype.io](https://arktype.io/)   | [`arktype`](https://www.npmjs.com/package/arktype) | [arktypeio/arktype](https://github.com/arktypeio/arktype)         | Schema-as-TypeScript-syntax, optimized for editor and runtime. |

Other Standard Schema-conformant validators exist. Check the spec repository for a current list, and pick one that fits your project and bundle budget. Their call-site shapes are similar. This library does not depend on any validator. `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, and `WebSocketActionRouter.registerAction` accept any conformant schema as their `parse` step (see [odata](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/odata.md) and [websocket](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/websocket.md)).

#### Pattern: validate at the boundary

Define a schema once, then parse incoming payloads against it. Parsing returns a typed value or throws a structured error. Here is a representative `WebSocketService` call site with Zod:

```ts
import { z } from "zod";

const OrderUpdate = z.object({
	orderId: z.string(),
	status: z.enum(["pending", "confirmed", "shipped"]),
});

webSocketService.attachMessage((event) => {
	const raw: unknown = JSON.parse(event.getParameter("data"));
	const update = OrderUpdate.parse(raw); // throws z.ZodError on invalid input
	// `update` is typed as { orderId: string; status: "pending" | "confirmed" | "shipped" }
	handleOrderUpdate(update);
});
```

The same pattern with Valibot:

```ts
import * as v from "valibot";

const OrderUpdate = v.object({
	orderId: v.string(),
	status: v.picklist(["pending", "confirmed", "shipped"]),
});

const update = v.parse(OrderUpdate, raw); // throws v.ValiError on invalid input
```

Boundaries inside this library where this pattern fits (each has an SAP-side schema that can drift from the frontend):

- `WebSocketService` inbound frames. Validate parsed JSON against the agreed payload shape before you dispatch to application code. PCP channels carry no `$metadata` equivalent, so structural drift stays silent until the frontend mis-binds it.
- `ODataV2ModelPromisifier` and `ODataV4ModelHelper` responses. Use this when you want runtime confirmation of the response shape instead of only a compile-time TypeScript cast. Pass the schema as `parse` (see [odata](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/odata.md)).
- `ScannerInput` `submit` handlers for structured scanner payloads. Use a `SimpleType` on the `value` binding for single-field validation. Use a schema validator when one scan decomposes into multiple fields (such as GS1 application identifiers) owned by the backend.
- JSONModel writes from external sources (other apps, deep links). Binding-level type validation cannot inspect the multi-field shape before the data enters the model.

#### Forwarding validation issues into Messaging

`z.ZodError` (Zod) and `v.ValiError` (Valibot) carry a structured `issues` array. Forwarding them into the library's [`messaging`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/messaging.md) module takes a short consumer-side helper, not library code:

```ts
import { z } from "zod";
import MessageType from "sap/ui/core/message/MessageType";
import type MessageHandler from "ui5/misc/util/messaging/MessageHandler";

function reportValidationIssues(handler: MessageHandler, error: z.ZodError, target?: string): void {
	for (const issue of error.issues) {
		handler.addMessage({
			type: MessageType.Error,
			text: `${issue.path.join(".") || "(root)"}: ${issue.message}`,
			target,
		});
	}
}
```

Adapt the type of `error` to match your validator. Each validator's issue carries `path` and `message` fields, so the loop stays similar.

### OData typing

The library wraps OData V2 and V4 model interactions as Promises (`ODataV2ModelPromisifier` and `ODataV4ModelHelper` in [`odata`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/odata.md)), but it does not generate types from `$metadata`. For compile-time-typed OData entities, query objects, and a typed CRUD client, use [odata2ts](https://github.com/odata2ts/odata2ts) (docs: [odata2ts.github.io](https://odata2ts.github.io/)). This build-time codegen tool reads the EDMX document and emits TypeScript artifacts. It supports and auto-detects both V2 and V4.

Notes on combining odata2ts with this library:

- odata2ts ships its own runtime client. It does not wrap `sap.ui.model.odata.v2.ODataModel`, so it does not drive UI5 control bindings.
- A practical split: use odata2ts-generated TypeScript interfaces in an explicit `parse: (data) => data as T` cast on `ODataV2ModelPromisifier.read(...)`, while `sap.ui.model.odata.v2.ODataModel` drives UI bindings. Enable [`@odata2ts/converter-ui5-v2`](https://github.com/odata2ts/converter/tree/main/packages/converter-ui5-v2) at codegen time so generated types match V2 runtime shapes. That converter maps `Edm.DateTime` and `Edm.DateTimeOffset` to `Date`, `Edm.Time` to `{ ms }`, and keeps `Edm.Int64` and `Edm.Decimal` as `string` for precision. The same split works with `ODataV4ModelHelper`'s `parse` step and the V4 model. That converter applies to the V2 model only.
- For runtime validation of OData responses, pair an odata2ts-generated interface with a hand-written or generated schema in one of the validators above.

## Out-of-scope features

A short list of features the library does not ship, and the consumer-side patterns that cover them.

### GS1 application-identifier parsing

The [GS1 General Specification](https://www.gs1.org/standards/barcodes/application-identifiers) defines application identifiers (AIs) that frame multiple fields inside one barcode (for example, `(01)` GTIN, `(10)` batch, `(17)` use-by date). This library does not ship a GS1 parser. Choose the plug-in slot based on your goal. To normalize the displayed value, assign a `(rawValue: string) => string` function (`ScannerInputParser`) to [`ScannerInput.parser`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/scanner.md), or compose it with the [parser utilities](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/scanner.md#parser-utilities). To obtain a structured multi-field object, decode in the `submit` handler and validate at the boundary as in [Validation and typing at boundaries](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/boundaries-and-scope.md).

The demo-app includes a worked example that wires [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2) into `ScannerInput.submit` via the standard UI5 npm-consumption pattern. That recipe compares available parser packages (TypeScript-native, AIDC-toolkit-family, plain JS) and explains why the official GS1 reference implementation ([gs1encoder](https://github.com/gs1/gs1-syntax-engine)) does not compose cleanly with `ui5-tooling-modules`. It also covers common pitfalls: FNC1 emission, `<input>` sanitization, and parser permissiveness on length, date validity, and check digits. See the [GS1 application-identifier parsing recipe](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/scanner.md#recipe-gs1-application-identifier-parsing).

### 409 lock conflicts

V2 `ODataModel` surfaces the HTTP status through `ODataV2ModelPromisifier`'s rejection envelope (`V2ODataError.statusCode`) and writes the server error message to UI5's `Messaging` stream. The wrapper does not synthesize a domain-specific lock-conflict event because 409 is just one HTTP status among many. Branch on the status code and read the message model when you need parsed conflict details:

```ts
try {
	await odataService.update(path, payload);
} catch (err) {
	const e = err as V2ODataError;
	if (Number(e.statusCode) === 409) {
		// Inspect the message model for the parsed conflict details.
		const messages = handler.getMessageModel().getProperty("/") as Message[];
		showLockConflict(messages);
	} else {
		handler.handleHttpError(e, "Update failed");
	}
}
```

`Number(e.statusCode) === 409` handles both string and number shapes emitted by V2. Batched responses arrive as a string, while non-batched responses and aborts arrive as a number.
