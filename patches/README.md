# Patches

Applied automatically via [`patch-package`](https://github.com/ds300/patch-package) on `npm install` (see `postinstall` in root `package.json`).

## ui5-middleware-serveframework+3.8.2

The middleware fetches `sap-ui-version.json` before checking the local library list. The OpenUI5 CDN returns HTTP 404 for the pinned 1.127.0 and 1.140.0 metadata URLs. Parsing that HTML response as JSON prevents both servers from starting.

With `saveLibsLocal: true` and explicit framework libraries, the patch skips the unused CDN lookup. The UI5 CLI resolves the pinned packages and builds their dependencies. Full-framework builds still use the CDN catalog. Remove the patch once upstream supports this behavior and verify all three servers with empty preload caches.

## @ui5/ts-interface-generator+0.12.0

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

Remove this patch when `@ui5/ts-interface-generator` ships a fix for event parameter JSDoc. Track upstream at https://github.com/UI5/typescript.
