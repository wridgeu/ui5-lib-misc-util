# Patches

Applied automatically via [`patch-package`](https://github.com/ds300/patch-package) on `npm install` (see `postinstall` in root `package.json`).

## @ui5/ts-interface-generator+0.10.5

### Problem

The `@ui5/ts-interface-generator` cannot resolve UI5 DataTypes that are nested inside `export namespace` blocks within library modules. When a control metadata property references `sap.ui.layout.cssgrid.CSSGridTrack`, the generator falls back to a naive dot-to-slash conversion and produces:

```ts
import CSSGridTrack from "sap/ui/layout/cssgrid/CSSGridTrack"; // wrong — module does not exist
```

The correct output is:

```ts
import { cssgrid } from "sap/ui/layout/library";
// referenced as: cssgrid.CSSGridTrack
```

The root cause is in `getAllKnownGlobals()` (`typeScriptEnvironment.js`), which iterates only direct exports of each ambient module. Types nested inside an `export namespace` (like `cssgrid.CSSGridTrack` inside `sap/ui/layout/library`) are never indexed in the `knownGlobals` map.

### What the patch does

Two files are modified:

**`typeScriptEnvironment.js`** — `getAllKnownGlobals()` now recursively traverses exported namespaces, indexing nested types with their parent namespace as the import target.

**`astGenerationHelper.js`** — Two changes:

- `uniqueImport()` detects nested types (via `nestedName` on the `knownGlobals` entry), registers the namespace as a named import, and returns a qualified reference (e.g. `cssgrid.CSSGridTrack`).
- New `createTypeRefNode()` helper builds `QualifiedName` AST nodes when the type reference contains a dot, so the emitted `.gen.d.ts` uses `cssgrid.CSSGridTrack` instead of a bare identifier.

### When to remove

Remove this patch when `@ui5/ts-interface-generator` ships a fix for nested namespace type resolution. Track upstream at https://github.com/SAP/ui5-typescript.

---

### Problem: Event parameter JSDoc not propagated

Per-parameter JSDoc comments defined in event metadata are not propagated to the generated `.gen.d.ts`. Two symptoms:

1. `fire*` method `@param` tags repeat the event-level description for every parameter:

    ```ts
    // Generated (wrong):
    /** @param [mParameters.column] Fired when a grid cell is clicked/tapped. */
    /** @param [mParameters.row] Fired when a grid cell is clicked/tapped. */

    // Expected:
    /** @param [mParameters.column] 1-based logical column */
    /** @param [mParameters.row] 1-based logical row */
    ```

2. Event parameter interface properties have no JSDoc at all. The generator source contained a TODO acknowledging this.

#### Root cause

Two independent bugs:

**`collectClassInfo.js`** (line 230): The inner `each()` loop over `settings.parameters` builds parameter info objects using `settings.doc` (the event description) instead of `pSettings.doc` (the parameter description). The same applies to `since`, `deprecation`, and `experimental`. Every other `each()` callback in this file correctly reads from the item being iterated. The inner loop's `pSettings` variable was available but unused for these fields.

**`interfaceGenerationHelper.js`**: `getMemberFromPropertyAssignment()` parses event metadata via `Hjson.parse()`, which strips all comments. The generator recovers JSDoc from AST nodes via `ts.getJSDocCommentsAndTags()` for top-level members (properties, aggregations, events), but not for the nested parameter property assignments within events. So even with the `collectClassInfo.js` fix, `pSettings.doc` would remain `undefined` without AST-level enrichment.

### What the patch does

**`collectClassInfo.js`**: Reads `pSettings.doc`, `pSettings.since`, `pSettings.deprecation`, `pSettings.experimental` instead of `settings.*`. Consistent with how all other `each()` callbacks in the file work.

**`interfaceGenerationHelper.js`**: Adds `enrichEventParameterDocs()`, which walks the AST for the `parameters` object literal within each event and extracts JSDoc from each parameter property assignment. Uses the same `extractJSDoc()` + `Object.assign()` pattern that `getMemberFromPropertyAssignment()` already uses for top-level members. Called from `getMemberFromPropertyAssignment()` when `memberKind === "events"`, gated by the existing `jsdoc !== "none"` preference check. This populates `pSettings.doc` (and `since`, `deprecation`, `experimental`) before `collectClassInfo()` consumes them.

**`astGenerationHelper.js`**: Enables the previously commented-out `addJSDocCommentToNode()` call in `generateEventParameterInterfaces()`. The original TODO read: "comments for event parameters are not supported yet. Once they are available, this can be enabled." The AST enrichment above makes them available.

### When to remove

Remove this part of the patch when `@ui5/ts-interface-generator` ships a fix for event parameter JSDoc. Track upstream at https://github.com/SAP/ui5-typescript.

---

### Problem: `type: "function"` generates non-nullable TypeScript type

Properties declared with `type: "function"` generate `Function` as the TypeScript type. The getter and setter signatures do not include `null`, even though UI5's `function` DataType explicitly accepts `null` (`vValue == null || typeof vValue === 'function'`) and every UI5 control using this type sets `defaultValue: null` (e.g. `sap.m.Dialog.escapeHandler`, `sap.m.Input.textFormatter`).

This means `getDropFilter()` returns `Function` but actually returns `null` when no filter is set, and `setDropFilter(null)` to clear the filter does not compile.

### What the patch does

**`astGenerationHelper.js`**: The `createTSTypeNode()` switch case for `"function"` now emits `Function | null` instead of `Function`. This matches the runtime behavior of UI5's function DataType.

### When to remove

Remove when `@ui5/ts-interface-generator` generates nullable types for function properties. Track upstream at https://github.com/SAP/ui5-typescript.
