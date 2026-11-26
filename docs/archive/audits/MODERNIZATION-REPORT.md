---
status: completed
date: 2026-09-13
note: The gen.d.ts drift cause (serve-time `jsdoc` default) and the wdio test runner gap were both fixed later on this branch in 706f246.
---

# UI5 Modernization Summary

**Branch:** `chore/repo-modernization-review`, baseline HEAD `bb67a9c`.
**Model:** Claude Opus 5 (`claude-opus-5[1m]`).
**Generated:** 2026-09-13.
**Verification mode:** full autonomous. Each phase gate ran `npm run check` and `npm test` on changes and committed on pass.
**Scope:** `packages/lib` (`ui5.misc.util`, OpenUI5 1.127.0, supported baseline 1.127+) and `packages/demo-app` (`demo.util.app`, OpenUI5 1.140.0). Both are TypeScript; skills written for `.js` were applied to `.ts`.

## Statistics

`npx ui5lint` 1.20.18, both packages combined. Before the run, both `ui5lint.config.mjs` files ignored `manifest.json`, so the configured count was 0 at every row. The table counts with those ignores removed.

| Phase                                  | Errors | Warnings | Total | Configured (with ignores) |
| -------------------------------------- | ------ | -------- | ----- | ------------------------- |
| Baseline                               | 4      | 0        | 4     | 0                         |
| After Phase 1 (autofix + test starter) | 4      | 0        | 4     | 0                         |
| After Phase 2 (foundation)             | 2      | 0        | 2     | 0                         |
| After Phase 3 (module system)          | 2      | 0        | 2     | 0                         |
| After Phase 4 (deprecated APIs)        | 2      | 0        | 2     | 0                         |
| After Phase 5 (CSP)                    | 2      | 0        | 2     | 0                         |

Baseline split: 2 in `packages/lib/src/manifest.json`, 2 in `packages/demo-app/webapp/manifest.json` (`no-outdated-manifest-version`, `no-legacy-ui5-version-in-manifest` each).

## Improvement

- **Resolved:** 2 of 4 (50%). The demo-app manifest now passes without an ignore.
- **Remaining:** 2, both in the lib manifest and deferred by design. See [MODERNIZATION-ISSUES.md](./MODERNIZATION-ISSUES.md).

## Phases

### Phase 1: autofix + Test Starter

No changes.

- `ui5lint --fix` changed nothing. `ui5lint "test/**"` in lib also reports 0, and `prefer-test-starter` does not fire.
- Phase 0 detection: no legacy unit-test files, no OPA, launcher `none`, no FLP sandbox test page, 0 bootstrap overrides in either package. The demo app has no tests.
- The lib suite already uses Test Starter in the library layout: `testsuite.qunit.html` loads `createSuite.js`, and tests run on the framework `Test.qunit.html`. All 28 suite entries resolve to real modules. The skill's app-layout templates (local `Test.qunit.html`, `unit/unitTests` delegate) were not applied; they would break the per-module URLs in [wdio-qunit.conf.ts](../../../packages/lib/test/wdio-qunit.conf.ts).

### Phase 2: foundation

Commit `95b815e`.

- **Manifest** ([demo-app manifest.json](../../../packages/demo-app/webapp/manifest.json)): root `_version` `2.0.0`. `minUI5Version` 1.127.0 to 1.140.0 (`TypedJSONModel` is `@since 1.140.0`). Routing config `viewPath` to `path` plus `type: "View"`. All 15 targets `viewName`/`viewLevel` to `name`/`level`. Model `settings.async` kept.
- **Lint config:** deleted `packages/demo-app/ui5lint.config.mjs` (empty once the ignore was gone). Kept the lib ignore and corrected its comment in [packages/lib/ui5lint.config.mjs](../../../packages/lib/ui5lint.config.mjs) (it said "1.120 LTS"; the baseline is 1.127+).
- **Deferred:** lib manifest, logged in [MODERNIZATION-ISSUES.md](./MODERNIZATION-ISSUES.md).
- **Component async:** no changes. [Component.ts](../../../packages/demo-app/webapp/Component.ts) already declares `manifest: "json"` and `interfaces: ["sap.ui.core.IAsyncContentCreation"]` as a string, and neither `rootView` nor `routing/config` carries `async`. `verify-component.js` passed on the Babel-transpiled output.

### Phase 3: module system

No changes.

- **3.1 globals / pseudo-modules:** 0 runtime `sap.*`, jQuery, `$` or app-namespace globals. Every imported `sap/*` path resolves to a real module. UI5 enums come from `sap/ui/core/library` and `sap/m/library`; repo enums are `import type`. XML handlers all use the `.` prefix; formatters and types go through `core:require`.
- **3.2 linter blind spots:** the skill's script only reads `.js`, so a scratchpad driver ran its detectors over `.ts`. 0 real findings; the 2 `bare_global_assertion` hits are regex matches inside QUnit test titles.
- **3.3 cyclic deps:** Babel-compiled graph of 95 modules, 94 runtime edges, 0 runtime cycles, 0 sync `sap.ui.require`. Control/renderer cycles exist only through type-only imports, which the compiler erases.

### Phase 4: deprecated APIs

No changes.

- **Bootstrap:** [demo-app index.html](../../../packages/demo-app/webapp/index.html) is already modern (async, `compat-version` edge, `sap_horizon`, `ComponentSupport`). The lib test page has no core bootstrap.
- **Library / renderers:** `Lib.init` has `apiVersion: 2`, all 8 types are registered, and every control declares `static readonly renderer` pointing at an imported module (`apiVersion` 4, `ScannerInputRenderer` 2).
- **APIs / controls:** TS deprecation diagnostics, a scan of object-literal settings keys and a parse of 885 XML controls against the pinned type definitions found nothing deprecated. The `ValueState` import flagged in `MessageHandler.ts:9` uses `sap/ui/core/library`, which Phase 3.1 confirmed is the correct form, so no action.

### Phase 5: CSP

No changes. 0 `csp-unsafe-inline-script`. Both tracked HTML files contain only `src` scripts, with no inline handlers or `javascript:` URLs, and there are no eval-like calls in the sources.

## Commits

| Commit    | Phase    | Content                                                                                      |
| --------- | -------- | -------------------------------------------------------------------------------------------- |
| `bb67a9c` | baseline | HEAD before the run.                                                                         |
| `95b815e` | 2        | Demo-app Manifest v2, demo lint config removed, lib lint comment, `MODERNIZATION-ISSUES.md`. |

This report and the final `MODERNIZATION-ISSUES.md` are committed by the documentation gate.

## Verification Results

| Phase | Files changed | `npm run check`                                                                   | `npm test`                    |
| ----- | ------------- | --------------------------------------------------------------------------------- | ----------------------------- |
| 1     | 0             | not run (no changes)                                                              | not run (no changes)          |
| 2     | 4             | pass: fmt, oxlint 0/0, ui5lint 0, typecheck 0, gen-interfaces, links 134 resolved | pass: 1130 passing, 0 failing |
| 3     | 0             | not run (no changes)                                                              | not run (no changes)          |
| 4     | 0             | not run (no changes)                                                              | not run (no changes)          |
| 5     | 0             | not run (no changes)                                                              | not run (no changes)          |

After the Phase 2 commit, 9 lib `*.gen.d.ts` files lost their generator boilerplate in the working tree (the pattern `d8a8df5` fixed). The drift was not committed and was restored with `git checkout`, after which `verify-gen-interfaces` passed. The cause was not identified.

## Next Steps

- **Demo-app runtime:** `npm test` only runs the lib QUnit suite, so the Manifest v2 routing was never loaded. Open the demo app and navigate to all 15 targets.
- **Test runner gap:** the `tests` array in [wdio-qunit.conf.ts](../../../packages/lib/test/wdio-qunit.conf.ts) lacks `gridvis/dynamicgrid/GridEngine.validation` and `gridvis/library`, which are listed in [testsuite.qunit.ts](../../../packages/lib/test/qunit/testsuite.qunit.ts). `npm test` skips them.
- **Async guard:** with Manifest v2, ui5lint no longer reports a missing `IAsyncContentCreation` on the demo Component. Only review catches its removal.
- **FLP sandbox CSP:** `npm run start:flp` ([ui5-flp.yaml](../../../packages/demo-app/ui5-flp.yaml)) serves `@sap-ux/preview-middleware`'s `sandbox.ejs`, which contains an inline `<script>`. It is dev-only and untracked. Address it only if the sandbox must run under `script-src 'self'` (`flp.enhancedHomePage: true` or a patch-package patch).
- **Lib baseline:** raise to 1.136+ to clear the 2 deferred manifest issues.
