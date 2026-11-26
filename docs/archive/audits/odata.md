---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `odata`

**Status:** done
**Module:** `packages/lib/src/odata/ODataV2ModelPromisifier.ts`
**Lenses applied:** 2 (OData V2+V4) · 4 (FLP)
**Lenses skipped:** 1 (JSONModel: module wraps an OData model, does not consume JSONModel data) · 3 (WS-PCP: N/A) · 5 (XML DX: no declarative surface)

## Coverage table

| Lens          | Applied | Findings | Notes                                                                 |
| ------------- | ------- | -------- | --------------------------------------------------------------------- |
| 1 JSONModel   | no      | -        | Module does not consume JSONModel data.                               |
| 2 OData V2+V4 | yes     | 3        | V2-only by intent; V4 needs no promisifier (native Promise API).      |
| 3 WS-PCP      | no      | -        | N/A.                                                                  |
| 4 FLP         | yes     | 1        | Component-scoped instantiation; mutation of wrapped model not undone. |
| 5 XML DX      | no      | -        | No declarative surface.                                               |

## OData entity shape

The module is a thin Promise wrapper around `sap/ui/model/odata/v2/ODataModel`. It does not impose an entity shape; the consumer drives the shape through the path strings they pass to `read` / `create` / `update` / `remove` / `callFunction`.

For the demo-app + this branch's V4 reference work, the relevant V2 entities the wrapper is exercised against are EWM-flavored: `WarehouseOrderSet`, `WarehouseTaskSet`, function imports `LockWarehouseOrder`, `UnlockWarehouseOrder`, `ConfirmWarehouseTaskProduct`. V4 entities (`WarehouseOrder`, `WarehouseTask`, plus the EWM hierarchy this branch adds: `Warehouse` → `StorageType` → `StorageSection` → `StorageBin` → `HandlingUnit` → `HUItem` → `Product`) are consumed by V4 model bindings directly, not through this wrapper.

V4 specifics (draft, `requestSideEffects`, `$apply`, `$count` separation) are not relevant to this module: V4's `ODataModel` already returns Promises and exposes side-effects, draft, and aggregation through dedicated APIs. A V4 promisifier would be redundant.

## Findings

### F1: `callFunction` auto-submit error path can settle silently (rejected on review)

- **Symptom (initial):** When `callFunction` is invoked with `groupId: GROUP_ID_OUT_OF_ORDER_BATCHING`, the wrapper auto-calls `submitChanges`. The submit's `error` callback fires only for batch-level transport errors. If the function's `success` lands first and a submit error subsequently fires, the submit rejection is a silent no-op.
- **Where:** `packages/lib/src/odata/ODataV2ModelPromisifier.ts:303-328`.
- **Lens:** 2.
- **Review:** UI5 V2 `ODataModel` batch semantics make `submitChanges.success` and `submitChanges.error` mutually exclusive at the batch level. If the function-import success callback has already fired, the batch round-tripped, so a subsequent submit error against the same batch is not reachable. The inline source comment correctly identifies the race window as defended by Promise first-wins idempotence; the defense is documentation rather than a real failure path.
- **Status:** rejected (false-positive). No fix.

### F2: Wrapped model's deferred-groups list is never restored

- **Symptom:** Constructor appends `GROUP_ID_OUT_OF_ORDER_BATCHING` to `model.getDeferredGroups()`. There is no `destroy()` override or teardown hook that removes it. The mutation persists on the wrapped model after the promisifier is garbage-collected. Idempotent on multiple instances against the same model (the include-check guards re-add), but state leaks across the wrapper's lifetime.
- **Where:** `packages/lib/src/odata/ODataV2ModelPromisifier.ts:115-128`.
- **Lens:** 4 (FLP) + 2 (OData).
- **Severity:** nice-to-have. The leak is a string in a list, not memory. But under the FLP-restart contract (lens 4), state mutations on component-scoped objects should be reversible.
- **Recommendation:** Override `destroy()`: filter `OUT_OF_ORDER_BATCHING` out of the wrapped model's deferred-groups list, then call `super.destroy()`. Two FLP apps sharing the same model would need refcounting to be fully clean, but that's a `nice-to-have` inside a `nice-to-have`; document the single-promisifier-per-model expectation.
- **Effort:** XS.
- **Status:** shipped (this branch). Two regression tests added in `ODataV2ModelPromisifier.qunit.ts`.

### F3: `as any` casts on every callback-style method

- **Symptom:** Every method (`read`, `create`, `update`, `remove`, `callFunction`) cast the wrapped model to `any` to pass `success`/`error` options. The cast was documented as a workaround for `@openui5/types` not exposing the callback-style overloads.
- **Where:** `packages/lib/src/odata/ODataV2ModelPromisifier.ts:186, 221, 252, 275, 308`.
- **Lens:** 2 (DX of consuming the typed model).
- **Severity:** dx-paper-cut.
- **Recommendation (initial):** Replace `as any` casts with `@ts-expect-error` directives per project memory (`feedback_no_manual_type_shims.md`).
- **Recommendation (on review):** The upstream `@openui5/types` definitions actually accept the callback-style options. Both the `as any` casts and a hypothetical `@ts-expect-error` are unnecessary. Removed entirely; the calls type-check naked. Also dropped the file-level comment block that explained the casts.
- **Effort:** XS.
- **Status:** shipped (this branch).

### F4: `read<T>` does not signal entity-vs-set response shape

- **Symptom:** V2 entity-set reads resolve with `{ results: TItem[] }`; single-entity reads resolve with `TItem` directly. The signature `read<T>(path, params): Promise<T>` puts that distinction on the caller, with no JSDoc note pointing it out. Consumers reading an entity set today either pass `T = { results: TItem[] }` (correct but noisy) or pass `T = TItem[]` (wrong, fails at runtime when accessing the array).
- **Where:** `packages/lib/src/odata/ODataV2ModelPromisifier.ts:184-194`.
- **Lens:** 2.
- **Severity:** dx-paper-cut.
- **Recommendation:** Add a JSDoc `@example` and `@remarks` note on `read` showing both forms (single-entity path → `read<Order>("/Orders('1')")`; entity-set path → `read<{ results: Order[] }>("/Orders")`). Cheaper than splitting the API. A separate `readSet<TItem>(path)` helper that unwraps `.results` is tempting but not yet warranted (one consumer call site so far; project rule "Sharing has a cost").
- **Effort:** XS.
- **Status:** shipped (this branch). JSDoc on `read<T>` updated; README example fixed (it previously read `read<Product[]>("/Products")`, which is wrong: V2 wraps entity-set responses in `.results`).

### F5: V4-consumer guidance missing

- **Symptom:** A V4 consumer who finds this module on npm reasonably wonders whether they need a V4 equivalent. They don't (V4's `ODataModel` returns Promises natively and exposes `requestSideEffects` / `$apply` / draft directly), but the JSDoc and the README don't say so. A V4 consumer ends up reading the source to confirm.
- **Where:** `packages/lib/src/odata/ODataV2ModelPromisifier.ts:88-99` (class JSDoc); `packages/lib/README.md` (odata module section).
- **Lens:** 2.
- **Severity:** dx-paper-cut.
- **Recommendation:** Add a one-line note to the class JSDoc and the README's `odata` section: V2-specific helper; V4 consumers do not need a wrapper because the V4 `ODataModel` API is Promise-native.
- **Effort:** XS.
- **Status:** shipped (this branch). Class JSDoc and `packages/lib/README.md` § odata both note V4 consumers do not need this wrapper.

### F6: Class name versions the API but the namespace does not

- **Symptom:** `ODataV2ModelPromisifier` encodes V2 in the class name. The module path (`ui5/misc/util/odata/...`) does not. If a future module adds V4-specific helpers (e.g. for typed action-import composition), the path namespace `odata/` is shared. That's fine, but consumers of TypeScript imports today see `from "ui5/misc/util/odata/ODataV2ModelPromisifier"`, which is explicit. No real finding here.
- **Where:** N/A.
- **Lens:** 2.
- **Severity:** false-positive on review. Not a finding.
- **Status:** rejected (false-positive).

### F7: Static GROUP_ID is shared across instances against the same model

- **Symptom:** Two FLP apps consuming this module against the same OData model share the deferred-group string. Because the group is keyed by name and any caller using the same name targets the same batch, two unrelated apps doing OOOB function imports could end up in the same submit. In practice, two FLP apps don't share an `ODataModel` instance (each app's Component creates its own), so this is theoretical.
- **Where:** `packages/lib/src/odata/ODataV2ModelPromisifier.ts:102`.
- **Lens:** 4.
- **Severity:** false-positive on review. FLP apps don't share `ODataModel` instances; each Component owns its own. Not a finding.
- **Status:** rejected (false-positive).

## Punch list (ordered)

1. ~~**F2**: Deferred-group list mutation not restored on destroy. Fix: override `destroy()` to remove the group.~~ **shipped**
2. ~~**F3**: Remove `as any` casts (turned out to be unnecessary; types accept callback options as-is).~~ **shipped**
3. ~~**F4**: Add JSDoc note on `read<T>` covering entity-set vs single-entity response shape; fix README example.~~ **shipped**
4. ~~**F5**: Add V4-consumer guidance to class JSDoc and README.~~ **shipped**

All findings shipped. F1, F6, F7 rejected as false-positives on review.

## Verification

- [x] `npm run check` clean (run on the F2-F5 commit).
- [x] Promisifier destroyed mid-use restores the model's deferred-groups list (regression tests added in `ODataV2ModelPromisifier.qunit.ts`).
- [ ] Manual smoke: demo `odata` view renders without console noise (deferred to branch-level verification gate before merge; V2 mockserver stack reused unchanged on this commit).
