# Patches

Applied automatically via [`patch-package`](https://github.com/ds300/patch-package) on `npm install` (see `postinstall` in root `package.json`).

## @ui5/ts-interface-generator+0.12.0

### Problem

The `@ui5/ts-interface-generator` cannot resolve UI5 DataTypes that are nested inside `export namespace` blocks within library modules. When a control metadata property references `sap.ui.layout.cssgrid.CSSGridTrack`, the generator falls back to a naive dot-to-slash conversion and produces:

```ts
import CSSGridTrack from "sap/ui/layout/cssgrid/CSSGridTrack"; // wrong: module does not exist
```

The correct output is:

```ts
import { cssgrid } from "sap/ui/layout/library";
// referenced as: cssgrid.CSSGridTrack
```

The root cause is in `getAllKnownGlobals()` (`typeScriptEnvironment.js`), which iterates only direct exports of each ambient module. Types nested inside an `export namespace` (like `cssgrid.CSSGridTrack` inside `sap/ui/layout/library`) are never indexed in the `knownGlobals` map.

### What the patch does

Two files are modified:

**`typeScriptEnvironment.js`**: `getAllKnownGlobals()` now recursively traverses exported namespaces, indexing nested types with their parent namespace as the import target.

**`astGenerationHelper.js`**: two changes.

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

**`collectClassInfo.js`**: Reads `pSettings.doc`, `pSettings.since`, `pSettings.deprecation`, `pSettings.experimental` instead of `settings.*`.

**`interfaceGenerationHelper.js`**: Adds `enrichEventParameterDocs()`, which walks the AST for the `parameters` object literal within each event and extracts JSDoc from each parameter property assignment. Uses the same `extractJSDoc()` + `Object.assign()` pattern that `getMemberFromPropertyAssignment()` already uses for top-level members. Called from `getMemberFromPropertyAssignment()` when `memberKind === "events"`, gated by the existing `jsdoc !== "none"` preference check. This populates `pSettings.doc` (and `since`, `deprecation`, `experimental`) before `collectClassInfo()` consumes them.

**`astGenerationHelper.js`**: Enables the previously commented-out `addJSDocCommentToNode()` call in `generateEventParameterInterfaces()`. The original TODO read: "comments for event parameters are not supported yet. Once they are available, this can be enabled." The AST enrichment above makes them available.

### When to remove

Remove this part of the patch when `@ui5/ts-interface-generator` ships a fix for event parameter JSDoc. Track upstream at https://github.com/SAP/ui5-typescript.

---

## ui5-tooling-transpile+3.13.1

### Problem

Setting `"stripInternal": true` in `packages/lib/tsconfig.json` has no effect during `ui5 build`: `@internal`-tagged methods, helpers, and types (such as `AbstractDialogController.setOwnerComponent`, `DialogProvider.isContentProps`, and `CompartmentGridHelper` functions) are still emitted into `packages/lib/dist/resources/**/*.d.ts`.

### Root cause

In `lib/task.js` (line 210), `ui5-tooling-transpile` reads `tsconfig.json` as raw JSON into `tsOptions` and merges the **root** JSON object (`{ extends, compilerOptions, include }`) into the options passed to `ts.createProgram()`, instead of reading from `tsOptions.compilerOptions`. TypeScript ignores the nested `compilerOptions` key, so `stripInternal: true` never reaches the declaration emitter.

### What the patch does

**`lib/task.js`**: Forwards `stripInternal: true` into the `ts.createProgram()` options object when `tsOptions.compilerOptions?.stripInternal` is truthy. Only `stripInternal` is forwarded (rather than raw `tsOptions.compilerOptions`) so path/rootDir settings in `tsconfig.json` do not interfere with the task's virtual `/resources/` compiler host.

The patch walks the TypeScript syntax tree to qualify relative imports, import types and re-exports. The lightweight module scanner misses namespace re-exports such as `export * as values from "./values"`. Relative module names are invalid inside the generated ambient modules.

An explicit `export {};` keeps file-local declarations private in ordinary ambient modules. Generated settings interfaces rely on implicit exports, so the patch leaves their wrappers alone.

### When to remove

Remove each hunk when upstream handles the corresponding case. Run the library build to compile the consumer fixture with library checking enabled. Track upstream at https://github.com/ui5-community/ui5-ecosystem-showcase.
