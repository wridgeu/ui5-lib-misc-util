# Patches

Applied automatically via [`patch-package`](https://github.com/ds300/patch-package) on `npm install` (see `postinstall` in root `package.json`).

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

## @sap-ux/preview-middleware 1.2.27

The launchpad template forces library preloads on a development server that
serves individual sources. UI5 then retries missing JavaScript and JSON bundles
for every library. The patch removes that one override. UI5's
[default preload mode](https://help.sap.com/docs/SAPUI5/538009aec85e4e99b31f4d2de2443abe/91f1f4536f4d1014b6dd926db0e91070.html)
detects optimized sources, and the template still opts into asynchronous startup.

Remove the patch when the sandbox respects automatic preload detection.
Run `npm run test:e2e:flp -- --grep "ShellUIService title"` to check a cold start.

## @sap-ux/project-access 2.3.1

The launchpad preview probes for CAP even in a UI5-only project. The probe passed
an argument array and `shell: true` together, triggering [Node.js DEP0190](https://nodejs.org/api/deprecations.html#DEP0190).
The patch runs `cds` directly on POSIX. On Windows the `cds.cmd` launcher needs
a shell, so the shell receives a fixed command with no interpolated arguments.

Remove the patch when the probe works without the deprecated invocation. Verify
with `NODE_OPTIONS=--trace-warnings` and `npm run test:e2e:flp`.

## Playwright 1.65.2

The runner forced ANSI colors for both test workers and web servers, even with
`NO_COLOR` set by the caller. Node then warned in every child. The patch sets
color defaults only when the caller allows color and preserves explicit settings.
Remove it when Playwright respects the environment in both paths. Run a demo
test with `NO_COLOR=1` to exercise the worker and its UI5 server together.

## Zod 4.6.7

[Zod issue 6619](https://github.com/colinhacks/zod/issues/6619) describes two
explanatory comments that Rollup reads as misplaced purity annotations.
The patch rewords only those comments. The annotations on the actual calls
stay in place. Remove it when `npm run build --workspace=packages/demo-app`
succeeds without the two annotation warnings on an unpatched release.

## ui5-tooling-modules 3.40.0

A runtime build of the demo imports `@ui5/webcomponents/dist/Input`. The wrapper
generator originally resolved members and serialized class documentation for
every class in the package and its dependencies. This reported unresolved
parameters on unrelated components, including base classes that UI5 supplies.

The registry still indexes each package. For runtime builds, it prepares the
requested wrappers and their ancestors once, in inheritance order. This keeps
inherited properties available while the child is processed. Package metadata,
enum documentation and the full declaration and JSDoc builds stay intact.

Remove this patch when the generator resolves only the required runtime
wrappers. Run `npm run build --workspace=packages/demo-app` and compare the files
in `packages/demo-app/dist/gen` with the unpatched build. Run
`npm run test:demo -- -g Focus` to exercise the real input in Chromium.
