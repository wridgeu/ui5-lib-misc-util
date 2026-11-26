> [Docs](../README.md) › Getting Started › Validation, Typing & Scope

# Validation, Typing & Scope

## Validation and typing at boundaries

This section covers two concerns scoped to data crossing module boundaries: runtime schema validation of payloads coming from outside the app, and compile-time typing of OData entities from `$metadata`. UI5 covers per-field validation through bindings and types; the wider TypeScript ecosystem covers structural validation and OData codegen better than re-implementing them inside `ui5.misc.util` would.

### Schema validation at boundaries

UI5 already runs typed validation at the binding and control layer. A binding declared with a `type` (for example `value="{path: '/qty', type: 'sap.ui.model.type.Integer'}"`) routes the value through that type's `parseValue` (UI representation to model representation) and `validateValue` (constraint enforcement), raising `ParseException` or `ValidateException` on failure. Both hooks are defined on `sap.ui.model.SimpleType` and overridden by every built-in or custom subclass; with `handleValidation` enabled on the Component, those exceptions flow into `sap.ui.core.Messaging` automatically. Control-property metadata enforces its own primitive types on `setX()` calls and on binding writes. Per-field validation against a known type is well covered by the framework.

What that layer does not cover is **structural validation of multi-field payloads at the I/O boundary**. The schema is owned in another system (almost always the SAP backend) and the frontend's view of it is hand-maintained, so the real failure mode is not "unknown garbage arriving" but **drift**: the backend interface evolves, the frontend's TypeScript interfaces do not, and the application code keeps casting responses to a `<T>` that no longer matches the wire shape. WebSocket frames, OData responses treated as `<T>` for compile-time typing only, structured scanner payloads (e.g. multi-AI GS1 barcodes that decompose into several fields), and JSONModel writes coming from another app all fit this pattern.

The recommended approach is to validate at that boundary using a schema-validator library written for TypeScript. The [Standard Schema interop spec](https://github.com/standard-schema/standard-schema) is a TypeScript interface that the major modern validators implement, so consumer code that types against `StandardSchemaV1` can accept any conformant implementation. A non-exhaustive set of suggestions:

| Validator | Homepage                            | npm                                                | Repository                                                        | Notes                                                          |
| --------- | ----------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| Zod       | [zod.dev](https://zod.dev/)         | [`zod`](https://www.npmjs.com/package/zod)         | [colinhacks/zod](https://github.com/colinhacks/zod)               | Mature, broad ecosystem, larger bundle.                        |
| Valibot   | [valibot.dev](https://valibot.dev/) | [`valibot`](https://www.npmjs.com/package/valibot) | [fabian-hiller/valibot](https://github.com/fabian-hiller/valibot) | Modular pipelines, lean bundle.                                |
| ArkType   | [arktype.io](https://arktype.io/)   | [`arktype`](https://www.npmjs.com/package/arktype) | [arktypeio/arktype](https://github.com/arktypeio/arktype)         | Schema-as-TypeScript-syntax, optimised for editor and runtime. |

Other Standard Schema-conformant validators exist (the spec's repository keeps a current list); pick whichever your project already uses, or that fits your bundle and ergonomic budget. The call-site shape is similar across them. This library does not depend on any of them; `ODataV2ModelPromisifier`, `ODataV4ModelHelper` and `WebSocketActionRouter.registerAction` accept any conformant schema as their `parse` step (see [odata](../modules/odata.md) and [websocket](../modules/websocket.md)).

#### Pattern: validate at the boundary

A schema is defined once; payloads coming through the boundary are parsed against it, returning a typed value or throwing a structured error. A representative call site against `WebSocketService` using Zod:

```typescript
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

```typescript
import * as v from "valibot";

const OrderUpdate = v.object({
	orderId: v.string(),
	status: v.picklist(["pending", "confirmed", "shipped"]),
});

const update = v.parse(OrderUpdate, raw); // throws v.ValiError on invalid input
```

Boundaries inside this library where the pattern fits naturally (each is a place where the SAP-side schema is the source of truth and the frontend's view of it can drift):

- `WebSocketService` inbound frames. Validate the parsed JSON against the agreed payload shape before dispatching to application code; PCP channels do not carry a `$metadata` equivalent, so structural drift is silent until the frontend mis-binds it.
- `ODataV2ModelPromisifier` and `ODataV4ModelHelper` responses, when the consumer wants runtime confirmation of the response shape rather than only a TypeScript cast against a hand-maintained interface. Pass the schema as `parse` (see [odata](../modules/odata.md)).
- `ScannerInput` `submit` handlers for structured scanner payloads. Per-field type validation on a single scanned string belongs on the `value` binding through a `SimpleType` (custom or built-in); a schema validator earns its place when one scan decomposes into multiple fields (e.g. GS1 application identifiers) and the structural contract lives in the backend.
- JSONModel writes coming from external sources (other apps, deep links) where binding-level type validation cannot see the multi-field shape until it has already been written into the model.

#### Forwarding validation issues into Messaging

`z.ZodError` (Zod) and `v.ValiError` (Valibot) carry a structured `issues` array. Forwarding them into the library's [`messaging`](../modules/messaging.md) module is a short consumer-side helper, not library code:

```typescript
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

Adapt the type of `error` to match the validator in use; each validator's issue carries `path` and `message` fields, so the iteration shape is similar across them.

### OData typing

The library wraps OData V2 and V4 model interactions as Promises (`ODataV2ModelPromisifier` and `ODataV4ModelHelper` in [`odata`](../modules/odata.md)) but does not generate types from `$metadata`. For projects that want compile-time-typed OData entities, query objects, and a typed CRUD client, [odata2ts](https://github.com/odata2ts/odata2ts) (docs: [odata2ts.github.io](https://odata2ts.github.io/)) is the recommended tool. It is build-time codegen that consumes the EDMX document and emits TypeScript artefacts; both V2 and V4 are supported and auto-detected.

Notes on combining odata2ts with this library:

- odata2ts ships its own runtime client. It does not wrap `sap.ui.model.odata.v2.ODataModel`, so its client is not the one that drives UI5 control bindings.
- A practical split: use odata2ts-generated TypeScript interfaces as the target of an explicit `parse: (data) => data as T` cast on `ODataV2ModelPromisifier.read(...)`, while letting `sap.ui.model.odata.v2.ODataModel` drive UI bindings as usual. When pairing the two this way, enable the [`@odata2ts/converter-ui5-v2`](https://github.com/odata2ts/converter/tree/main/packages/converter-ui5-v2) converter at codegen time so the generated types match the runtime shapes the V2 model hands back (e.g. `Edm.DateTime` and `Edm.DateTimeOffset` as `Date`, `Edm.Time` as the V2 model's `{ ms }` object, `Edm.Int64` and `Edm.Decimal` kept as `string` for precision). The same split works with the `parse` step of `ODataV4ModelHelper` and the V4 model; the converter above applies to the V2 model only.
- For runtime validation of OData responses (rather than only compile-time typing), combine an odata2ts-generated interface with a hand-written or codegen'd schema in one of the validators above.

## Out-of-scope features

A short list of features the library does not ship, and the consumer-side patterns that cover them.

### GS1 application-identifier parsing

The [GS1 General Specification](https://www.gs1.org/standards/barcodes/application-identifiers) defines application identifiers (AIs) that frame multiple fields inside a single barcode (e.g. `(01)` GTIN, `(10)` batch, `(17)` use-by date). The library does not ship a GS1 parser. The right plug-in slot depends on your goal: for normalising the displayed value, assign a function with signature `(rawValue: string) => string` (the canonical `ScannerInputParser` type) to [`ScannerInput.parser`](../modules/scanner.md), or compose with the [parser utilities](../modules/scanner.md#parser-utilities). For multi-field decompositions where you want the structured object directly, decode in the `submit` handler and validate at the boundary as in [Validation and typing at boundaries](./boundaries-and-scope.md).

The demo-app ships a worked example wiring [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2) into `ScannerInput.submit` via the canonical UI5 npm-consumption pattern, with a comparison of available parser packages (TypeScript-native, AIDC-toolkit-family, plain JS), why the official GS1 reference impl ([gs1encoder](https://github.com/gs1/gs1-syntax-engine)) doesn't compose with `ui5-tooling-modules` cleanly, and the canonical pitfalls (FNC1 emission, `<input>` sanitisation, parser permissiveness on length / date validity / check digits). See the demo-app's [GS1 application-identifier parsing recipe](../recipes/scanner.md#recipe-gs1-application-identifier-parsing).

### 409 lock conflicts

V2 `ODataModel` surfaces the HTTP status through `ODataV2ModelPromisifier`'s rejection envelope (`V2ODataError.statusCode`) and writes the canonical error message to UI5's `Messaging` stream. The wrapper does not synthesize a domain-specific lock-conflict event: 409 is just one status among many. Consumers branch on the status code and subscribe to the message model where they need the parsed details:

```typescript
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

`Number(e.statusCode) === 409` covers both the string and number shapes V2 emits (batched responses arrive as a string; non-batched responses and aborts arrive as a number).
