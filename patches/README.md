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

Remove this patch when `@ui5/ts-interface-generator` ships a fix for nested namespace type resolution. Track upstream at https://github.com/UI5/typescript.
