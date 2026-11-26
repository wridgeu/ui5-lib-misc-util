---
status: implemented
date: 2026-05-02
issues: [82]
shipped_in: PR#89
---

# Schema validation at module boundaries: scope decision

## Summary

Issue #82 proposed a new library module for dynamic, type-safe DTO construction with pluggable schema validators. The investigation in this spec concludes that the value the issue describes already lives in the wider TypeScript ecosystem (the Standard Schema interop spec plus the conformant validator implementations), and that a thin wrapper inside `packages/lib/` would duplicate API surface those validators already ship natively. The decision is to add a `Validation and typing at boundaries` section to `packages/lib/README.md` covering schema validation and OData typing, and to close issue #82 without shipping a new module.

## Background

Issue #82 framed three recurring pain points in UI5 / Fiori freestyle apps:

1. **Drift.** Hand-coded TypeScript interfaces drift from the actual service contract; runtime data shape is trusted by cast.
2. **Construction ergonomics.** Constructing payloads (request bodies, JSONModel updates) is verbose and loses type information at the boundary.
3. **No shared idiom for validation.** When data crosses a boundary, each consumer reinvents the validation pattern.

The proposal in #82 sketched a runtime DTO factory layer that would address all three through a single API, with optional schema-driven validation pluggable across multiple schema-validator libraries.

## Investigation

### Where odata2ts already sits

[odata2ts](https://github.com/odata2ts/odata2ts) is a build-time codegen tool that turns OData V2 or V4 EDMX metadata into TypeScript model interfaces, query objects, and a full CRUD client. Mapped against the three pain points:

1. Drift: not covered. odata2ts provides compile-time types only; runtime payloads are not validated against the EDMX-derived schema.
2. Construction ergonomics: covered well. Generated query builders, edit DTOs, and CRUD methods are the canonical answer to "construct OData payloads from a source of truth without hand-typing field names."
3. No shared idiom for validation: partially covered, but only when the source of truth is OData metadata. Non-OData payloads (websocket frames, scanner inputs, internal view-model shapes) are out of scope.

odata2ts ships its own client rather than wrapping `sap.ui.model.odata.v2.ODataModel`, so it does not integrate with UI5 control bindings. A practical split (use odata2ts-generated interfaces as the type parameter for `ODataV2ModelPromisifier.read<T>()` while leaving control bindings on the UI5 model) is a documentation pattern, not a library feature.

### Standard Schema and the conformant validators

The [Standard Schema interop spec](https://github.com/standard-schema/standard-schema) is a TypeScript interface that any schema validator can implement. Consumer code that types against `StandardSchemaV1` can accept any conformant validator without per-validator adapter code. A non-exhaustive set of suggestions for UI5 freestyle apps (the spec's repository tracks the current list of conformant implementations):

- [Zod](https://zod.dev/) (npm `zod`, [GitHub](https://github.com/colinhacks/zod))
- [Valibot](https://valibot.dev/) (npm `valibot`, [GitHub](https://github.com/fabian-hiller/valibot))
- [ArkType](https://arktype.io/) (npm `arktype`, [GitHub](https://github.com/arktypeio/arktype))

Each solves pain points 1 and 3 natively: the schema is the single source of truth, parsing it returns a fully typed value, and validation failure is an explicit branch in consumer code. (Effect Schema also conforms but pulls in the wider Effect ecosystem; appropriate only when the rest of the app already runs on Effect, which is uncommon in UI5 freestyle settings.)

### A hypothetical wrapper module

The remaining question was whether `packages/lib/` should ship a thin wrapper around Standard Schema, exporting `parse`, `assert`, `safeParse`, and a `SchemaValidationError` type. Side-by-side comparison against native validator APIs (Zod, Valibot, ArkType) showed:

- `parse(schema, value)` matches the validator's native `schema.parse(value)` line-for-line: same line count, same error-handling structure, same throw semantics.
- `safeParse(schema, value)` matches the validator's native `schema.safeParse(value)` with the same `{ success: true, data } | { success: false, error }` discriminated union shape.
- `assert(schema, value)` with an `asserts value is InferOutput<S>` type predicate is the only surface the wrapper would add that is not natively present in every validator (Valibot ships `v.assert`; Zod does not).

The wrapper's portability promise (consumer can swap validators by changing one import) is hypothetical for this library's audience: app teams pin one validator and write call sites against it directly. The wrapper's costs are concrete: an extra mental hop on every call site, a hidden API surface in `ui5.misc.util.*` to keep stable across releases, and validator-specific features (Zod `errorMap`, Valibot pipelines, custom refinements with rich error access) sit behind a generic interface that power users have to drop through.

The Messaging-integration angle (push validation issues into `MessageHandler`) is short consumer-side code, not library code. The new module would either need to import the `messaging` module (which would conflict with the per-module extractability noted in CLAUDE.md's Repository layout) or duplicate its logic.

## Decision

Do not ship a `validate/` module. Do not ship a `dto/` module.

Instead, add a `Validation and typing at boundaries` section to `packages/lib/README.md` that explains:

- The schema-validation pattern at module boundaries (`WebSocketService` inbound frames, `ODataV2ModelPromisifier` responses, `ScannerInput` parsed payloads, JSONModel writes coming from external sources).
- Standard Schema as the interop spec consumers can write call sites against if they want validator agnosticism.
- Zod, Valibot, and ArkType as a non-exhaustive set of recommended conformant implementations, with a note that other Standard Schema-conformant validators exist.
- odata2ts as the recommended approach for OData typing specifically, with notes on its scope relative to UI5's `sap.ui.model.odata.v2.ODataModel`.

Close issue #82 with a link to the new section and to this spec.

## Rationale

The library's working principle "sharing has a cost" (CLAUDE.md §2) governs whether shared code earns its place. A wrapper whose entire body restates the validator's native API does not pass that bar: every call site duplicates the validator's idiom while paying the indirection cost of going through the library.

The library's audience is UI5 freestyle app developers, not library authors. The interop primitive that the wrapper would offer (a stable interface across validator implementations) matters only when a consumer is itself building reusable framework code. Documentation that surfaces the existing ecosystem solutions reaches the same audience without adding a public API surface to this library.

## Documentation deltas

- `packages/lib/README.md`: new top-level section `Validation and typing at boundaries`, placed before `Extraction and compatibility`. Two subsections: `Schema validation at boundaries` and `OData typing`. Table of contents updated.

No changes to `packages/demo-app/README.md` recipe sections: per the project's snippet-tracing rule (CLAUDE.md, "Documentation split"), recipes there must come from a real demo view in `packages/demo-app/webapp/`. There is no validation-related demo view today; if one ships later, recipes can be added then with snippets traced to that view.

## Out of scope

- Building a `validate/` or `dto/` module under `packages/lib/src/`.
- Picking one validator as a hard recommendation over the others. The README presents a non-exhaustive set of suggestions; the choice is per-project.
- Wrapping odata2ts inside this library, or building a competing OData-typing layer.
- Adding a runtime dependency or peer dependency on any validator.
- Demo-app validation recipes. Deferred until a demo view that uses validation lands.
