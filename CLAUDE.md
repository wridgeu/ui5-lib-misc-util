# CLAUDE.md

Project-specific behavioral guidelines. Merge with the harness system prompt; do not duplicate it.

## 1. Before coding

- State assumptions explicitly. If multiple interpretations exist, surface them; don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- Verify real-world domain assumptions (standards, datasheets, real logistics/aviation equipment) before building demos or specs; do not invent domain artifacts to fit a prompt.
- Every changed line must trace to the user's request. Don't "improve" adjacent code, comments, or formatting; match existing style even if you'd do it differently.
- When your changes orphan imports/vars/functions, remove them. Don't delete pre-existing dead code unless asked.

## 2. Sharing has a cost

Before extracting a helper, weigh the shared code against: a new file, a new import edge, a new line in the extraction guide, a new internal API to keep stable.

Hoist when the shared code is non-trivial (several lines, not a regex/ternary), the duplicates risk diverging incorrectly (different test coverage or bug fixes), or a third call site appears. Otherwise duplicate. Never add "keep byte-identical" comments: if the duplication is small enough you considered hoisting and chose not to, no comment is needed.

Avoid single-function or single-type internal micro-files (except UI5 enum/DataType modules, which require one file per FQN). Group small related `@internal` helpers into a cohesive module (e.g. `spatial/GridDomUtils.ts`) and mark internal modules with a leading `/** @file ... @internal */` JSDoc block so `scripts/internal-modules.mjs` auto-discovers them for `prepare-lib-package.mjs` to exclude from `dist/index.d.ts`.

## 3. Bug fixes ship with regression tests

Write the failing test first. If you can't reproduce the bug in a test, you don't understand it well enough to fix it.

- Helper / pure-logic bugs: unit test in the corresponding `.qunit.ts`.
- Integration bugs: CellGrid-level QUnit test using the internals cast pattern.
- Untestable bugs (e.g. framework rendering timing): state that explicitly and include manual repro steps.

## 4. Code review methodology

- No scoring or confidence ranking. A finding is real or it isn't.
- Verify each finding against the actual code and CLAUDE.md / UI5 API docs / existing patterns. Discard anything that doesn't survive that check.
- For CSS/theming changes on SVG or custom controls, check all 5 visual modes: light (`sap_horizon`), dark (`sap_horizon_dark`), `sap_horizon_hcb`, `sap_horizon_hcw`, and `@media (forced-colors: active)` (including selector specificity and backing fills).
- Report surviving findings in the current conversation. Do not post to GitHub unless explicitly asked.

## 5. UI5 framework lookups

Verify UI5 APIs against the pinned version (lib: 1.127, demo-app: 1.140; see each `ui5.yaml`). Many `sap.ui.getCore()` accessors deprecated across 1.118 to 1.120 in favor of `Theming`, `Localization`, `Messaging`, `Element`, `Lib`, etc. Source order:

1. **Local cache** `~/.ui5/framework/packages/@openui5/...`: authoritative for the installed version. Grep here first; pin to 1.127 when present.
2. **`SAP/openui5` GitHub**: when the local cache lacks the version. Cite commit-pinned URLs.
3. **OpenUI5 SDK API reference** and the `ui5-mcp` tool (`get_api_reference`): for high-level contracts and `since` markers.

Don't cite line numbers from a research summary you didn't personally read.

## 6. Spec / plan lifecycle

Files in `docs/archive/specs/`, `docs/archive/plans/` and `docs/archive/audits/` open with YAML frontmatter:

```yaml
status: draft | approved | implemented | superseded # plans use `completed` for `implemented`
date: YYYY-MM-DD
shipped_in: <commit-sha or PR#> # optional; encouraged for implemented/completed
supersedes: <relative-path> # for superseded
related_spec: <relative-path> # plans only
issue: <number> # optional; `issues: [n, m]` for several, `follow_ups: [n]` for spawned issues
note: <one-line> # optional, including post-shipping retrospective
```

- **draft / approved**: source of truth. Keep accurate.
- **implemented / completed**: historical record. **Drift from current code is expected, not a review finding.** Don't edit the body to "catch it up"; if requirements change, write a new spec that supersedes it. Frontmatter `note:` is the only place a retrospective annotation belongs.
- **superseded**: body intact for traceability; only frontmatter changes.

## Repository layout

npm workspaces monorepo:

- `packages/lib`: published library `ui5.misc.util` (npm: `ui5-lib-misc-util`). See the [extraction guide](docs/getting-started/extraction-guide.md) for module dependencies. Copy `event` with `focus` and include the shared files for `spatial` controls.
- `packages/demo-app`: UI5 app consuming the workspace source library; manual harness for every module.
- `site`: VitePress documentation site (`npm run dev:docs` / `npm run build:docs`, typechecked via `tsc` with the Vue content mapper).

Ships as a single `library-preload` bundle by design (see root README).

## Common commands

```bash
npm install                # all workspaces; runs patch-package + git core.hooksPath (.githooks)
npx playwright install chromium # once on a fresh machine before running browser tests
npm start                  # demo app dev server
npm run start:lib          # library dev server (also QUnit test runner)
npm run build              # @ui5/cli build of packages/lib
npm test                   # all browser suites: test:qunit, test:demo, test:e2e, and test:e2e:flp
npm run test:qunit         # spins up packages/lib on :8083 via scripts/run-server.mjs, runs Playwright/QUnit for the library
npm run test:demo          # spins up the demo app on :8082, runs its controller/formatter QUnit
npm run test:e2e           # spins up the demo app on :8082, runs Playwright E2E specs against the standalone app & mockservers
npm run test:e2e:flp       # spins up the FLP sandbox on a checkout-specific port (ui5-flp.yaml), runs Playwright E2E + FLP compliance specs inside sap.ushell
npm run typecheck          # library, demo, tests, mock handlers, all scripts, and Vue site
npm run lint               # oxlint
npm run lint:generics      # type-aware oxlint pass: typescript/no-unnecessary-type-parameters only
npm run lint:ui5           # ui5lint per-workspace
npm run fmt / fmt:check    # oxfmt
npm run test:engine -w packages/lib    # GridEngine, cell grid and stack helpers, and scanner parsers under Node
npm run test:mutation -w packages/lib  # Stryker on spatial helpers, scanner/parsers, and barcode/*; manual, outside npm test / check
npm run check:xml-controls # validates ui5.misc.util.* XML control/element attributes in demo-app XML and docs snippets via sax-wasm + @openui5/types $*Settings
npm run check              # fmt:check + lint + lint:generics + lint:ui5 + lint:css + typecheck + verify:gen-interfaces + check:links + check:xml-controls + check:api (--with-docs) + test:docs-scripts + test:property (run before claiming done)
```

**Single QUnit test:** Set `UI5_TEST_FILTER` (comma-separated, case-insensitive substring match, e.g. `UI5_TEST_FILTER=ScannerInput npm run test:qunit`), or open `http://localhost:8080/test-resources/ui5/misc/util/qunit/testsuite.qunit.html` after `npm run start:lib`.

**Playwright servers.** [The configuration](scripts/playwright/playwright.config.mjs) starts servers through [run-server.mjs](scripts/run-server.mjs), which disables live reload, watches the parent process and cleans up the process tree on Windows. Do not start a server manually unless you set `UI5_TEST_BASE_URL`, `DEMO_TEST_BASE_URL`, or `DEMO_FLP_TEST_BASE_URL`. Playwright isolates FLP ports by default. In linked Git worktrees or with `PLAYWRIGHT_ISOLATED=1`, it isolates all suites. Isolated servers use checkout-specific ports in `10000`–`31999` and disable reuse. Set `PLAYWRIGHT_ISOLATED=0` to opt out. An explicit `PLAYWRIGHT_PORT_BASE` takes precedence and forces isolation.

**Ad-hoc preview servers & worktree cleanup:** For temporary servers outside Playwright, run `node scripts/run-server.mjs ui5 --workspace packages/demo-app --port <n> --no-livereload --watch-parent --ttl 900` (or `vitepress --workspace site --port <n> --watch-parent --ttl 900`). The watchdog, IPC disconnect guard, and TTL prevent orphaned servers and Windows directory locks. Before removing a linked worktree on Windows, verify no `node.exe` process still references that worktree path.

**Demo-app tests.** `packages/demo-app` has two test layers managed by `scripts/playwright/playwright.config.mjs` (standalone QUnit + E2E on `:8082`, FLP E2E on a checkout-specific port, and the library runner on `:8083`, leaving `:8080` free for `npm start` and `:8081` free for `npm run start:flp`):

- **QUnit Test Starter (`npm run test:demo`):** lives in `packages/demo-app/webapp/test-resources/demo/util/app/` (browse at `http://localhost:8082/test-resources/demo/util/app/testsuite.qunit.html`). The path is not cosmetic: the Test Starter rejects any suite whose resource name does not begin with `test-resources/`, and an application project serves `webapp/` at the root, so the folder has to spell the namespace out. Scope is controller and formatter unit logic (no OPA5, no component launch). A demo-app bug fix ships with a test here; browser-only verification is the exception, and the commit says so.
- **Playwright E2E (`npm run test:e2e` / `npm run test:e2e:flp`):** lives in `scripts/playwright/e2e/` (`ui5-fixtures.mjs` wraps `sap/ui/test/RecordReplay.waitForUI5()` and `i18n.properties` lookup). Boots `/index.html` (standalone) or `/test/flp.html#app-preview` (SAPUI5 FLP sandbox via `ui5-flp.yaml`, with companion app `packages/demo-app/flp-companion/` for `#companion-display`) against the live OData V2/V4 mockservers and WebSocket mock middleware to verify all routes, process scenarios (`EwmPackstation`, `Packstation`, `Actions`), rendered `spatial` controls, utility modules, FLP shell integration, app restarts, and cross-app navigation end-to-end.

## Architectural conventions

- **Component-scoped lifecycle.** `AudioFeedback`, `BarcodeGenerator`, `DialogManager`, `MessageHandler`, `MessageBoxSequencer`, `WebSocketService`, `WebSocketActionRouter`, `ODataV2ModelPromisifier`, `ODataV4ModelHelper` are instantiated in `Component.init()`, exposed via `getOwnerComponent().getX()`, torn down in `Component.exit()`. Exceptions: `FocusHandler` (constructed with the view) and `ActionState` are controller-scoped.
- **TypeScript-only control authoring.** `spatial` controls (`CellGrid`/`CellGridItem`, `BasicCellGrid`/`BasicCellGridItem`, `DynamicGrid`/`DynamicGridItem`, `CompartmentGrid`/`CompartmentGridItem`, `StackViewBase`/`StackIsoView`/`StackElevationView`/`StackLayerView`/`StackItem`), `ScannerInput`, `Barcode`, and `ConfirmAction` are written in TS with `.gen.d.ts` interfaces from `@ui5/ts-interface-generator` (`npm run generate-interfaces` in `packages/lib`). Do not hand-edit `*.gen.d.ts`.
- **UI5 string enums = type alias + library-registered object.** For string enums registered as UI5 data types (e.g. `StartCorner`, `PlacementMode`, `FillScope`; all listed in `library.ts`), the per-enum `.ts` is a string-literal union (`type X = "A" | "B"`), not a TS `enum`. The runtime value is a plain object in `library.ts`, assigned to `thisLib.X` so XML `core:require` reaches it via the library namespace, registered via `DataType.registerEnum("fully.qualified.Name", X)` and listed in `Lib.init({ types: [...] })`. Compare with string literals (`=== "A"`); the generated getter returns the union. Never `import X from "./X"` at runtime: UI5 treats it as a pseudo-module and resolves it to `undefined`. Numeric enums (`Rotation`) are different: `DataType.createType` extending `int`, TS `enum`, type-only import.
    - Diverges from SAP's official ui5-typescript-conversion skill, which puts `export enum X { ... }` directly in `library.ts`. We can't: the `@ui5/ts-interface-generator` derives module paths from each property's FQN, so `*.gen.d.ts` files emit `import X from "ui5/misc/util/.../X"`. Per-enum modules must exist for those imports to resolve. Keeping them as type-only files avoids the "pseudo-module resolves to `undefined`" runtime hazard while satisfying the generator.
    - SAP skill's namespace-attachment requirement (an XSS-tier risk if missed) is satisfied. `Lib.init()` returns the global library namespace (`Lib.js:1397, 1513` in 1.127: `oLibNamespace = ObjectPath.create(name); ... return oLibNamespace`); `library.ts` casts that as `LibraryNamespace` and writes `thisLib.X = X`, which is byte-identical to the skill's `ObjectPath.get(...)` form.
- **State styling contract.** `spatial` controls write trimmed `state` as a CSS class suffix (`ui5MiscUtilCellGridCell--{state}`, `ui5MiscUtilCompartmentGridItem--{state}`). Built-in defaults exist for the four ValueState names (`error`, `warning`, `success`, `information`), matched case-insensitively so both lowercase and PascalCase `sap.ui.core.ValueState` bindings hit them; `"None"` (case-insensitive) normalizes to `""` (omitting the modifier class and screen-reader state text). Any other trimmed string matching `[A-Za-z0-9_-]+` is a consumer-defined state emitted verbatim with no library CSS; values outside `[A-Za-z0-9_-]` log a warning and omit the modifier class. Defaults reference `var(--sap*)` tokens, which themes ship natively starting in 1.127 (hence the baseline). Pre-1.127 consumption requires the bootstrap flag or override CSS (see `docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126`).
- **No return-only generics.** A type parameter that appears once (only in a return type or a callback's parameter) is a hidden `as T` (#122). Infer the type from an argument instead: a `parse` step for untyped data (a Standard Schema, or a function that returns the value or throws), a UI5 class for control lookups (`getRootControl(Dialog)`). Without one, return `unknown` / the base type. `npm run lint:generics` enforces this, except a lone `T` inside `Promise<T>`, which the rule cannot see; reviewers catch that case. The Standard Schema types come from the `@standard-schema/spec` dependency (types only, `import type`, nothing loads at runtime); do not copy them into the source. Each module that accepts a `parse` step (`odata`, `websocket`) defines its own `Parser`, `ParserOutput` and `SchemaValidationError`, so modules stay free of cross-module imports. Within a module the files share them through one internal file, never through each other: `ODataV2ModelPromisifier` and `ODataV4ModelHelper` both import them from `odata/Parse.ts`, so the `odata` module has a single `SchemaValidationError` class and neither helper loads the other.
- **API compatibility table.** `docs/getting-started/extraction-guide.md` lists the post-1.118/1.119/1.120 APIs the library uses internally. Consult when extracting modules to older targets.

## UI5 framework notes (project-specific)

- **Modules load once and never unload.** SAPUI5 caches factory results for the page lifetime. In a launchpad, switching apps destroys the component but leaves module-level state intact. A `let cache = null` at factory scope survives across app restarts. Keep state on component-scoped instances, never module closures.
- **`sap.ui.core.IAsyncContentCreation` on every Component owning views.** Flips `rootView`, router, and nested views to async, and rejects `Component.create` on broken view definitions instead of degrading silently. Demo-app Component already declares it. Caveat: nested components loaded via `ComponentContainer` are still not async by default.
- **Lifecycle hooks must not return a value.** Since 1.120, returning anything (including a Promise from `async onInit`) logs an error and is scheduled to fail. Keep hooks synchronous; fire-and-forget async work from inside.
- **Clean up globals in exit.** `EventBus`, `Theming.attachApplied`, `Localization.attachChange` (since 1.118) are page-level. Every `subscribe`/`attach*` needs a matching `unsubscribe`/`detach*` in `exit`/`destroy`, or the callback fires against a torn-down context.
- **Declarative XML before workarounds.** When a control exposes a property/aggregation/event for the intent, use it rather than controller logic, renderer subclassing, or override CSS. DOM manipulation and override CSS are footguns: lost on re-render, accessibility regressions, theme drift.
- **Bind, don't manipulate.** Prefer property/expression bindings and formatters over `setVisible`/`setEnabled`/`setText`. With one-way bindings, imperative writes are reverted on the next refresh; with two-way, they silently propagate into the model. Hoist repeated compound expressions into a `viewState` JSON-model flag. Formatters run with undefined inputs (every parameter must tolerate `undefined`/`null`) and are one-way.
- **Close dialogs via the dialog's close event.** `sap.m.Dialog` also closes via ESC and via the router (`closeOnNavigation`, since 1.72), not only buttons. Hang result propagation and cleanup off the close event.
- **`sap.ui.define` exports; `sap.ui.require` does not.** Use `define` for any file another module imports; `require` for one-shot deferred imports inside event handlers.
- **Prefer native UI5 `BaseObject` event delegates for control collaborators.** When decomposing a control's DOM/gesture logic (e.g. `FlipAnimator`, `CellGridDropIndicator`, `CellGridResizeController`), extend `sap/ui/base/Object` and attach via `this.addEventDelegate(delegate, delegate)` rather than manually forwarding `onBeforeRendering` / `onAfterRendering` calls from the control; detach and `destroy()` in `exit()`. Remember UI5's delegate order: `delegate.onBeforeRendering` runs _before_ `control.onBeforeRendering`, and `delegate.onAfterRendering` runs _after_ `control.onAfterRendering`.
- **Never define ES `get`/`set` accessors on `Control` subclasses.** `babel-plugin-transform-modules-ui5` passes prototype accessors in `oClassInfo`, where `Control.extend` evaluates them at class-definition time (`this === oClassInfo`), causing runtime failures. Use plain fields or methods instead.
- **Invalidate DOM and geometry caches on render, theme change, resize, and exit.** Matches OpenUI5's native control patterns (`sap.m.OverflowToolbar`, `sap.ui.core.delegate.ItemNavigation`): never retain `HTMLElement` refs across renders; clear DOM/geometry caches (rect maps, track/hover caches) in `onBeforeRendering()` and `exit()` (or gate with a monotonic `_renderEpoch` bumped per render) so mid-gesture OData/WebSocket re-renders never read stale state; also invalidate computed-style/metric caches in `onThemeChanged()` (theme switches change CSS variables/borders/padding without re-rendering). For persistent control-level resize listeners use `sap/ui/core/ResizeHandler` (`deregister` in `exit()`, note it polls via `IntervalTrigger` in 1.127); for short-lived gesture sessions (e.g. cached CSS Grid tracks during a drag) use native `ResizeObserver` for immediate zero-polling invalidation and `disconnect()` on gesture end / `destroy()`.
- **Browser globals convention.** Match OpenUI5 1.127: qualify Window/CSSOM APIs on `window` (`window.getComputedStyle`, `window.matchMedia`, `window.getSelection`, `window.addEventListener`), DOM Document APIs on `document` (`document.activeElement`, `document.createElement`, `document.visibilityState`), and JS runtime globals on `globalThis`. Don't add SSR/jsdom `typeof window`/`typeof document`/`typeof ResizeObserver` guards in browser-only UI5 controls or services.

## Documentation layout

Docs are organized by audience under `docs/` (entry hub: `docs/README.md`), with concise entry READMEs per surface:

- `README.md`: GitHub repository entry (discovery, quick start, module directory, dev/contributing; keep badges and pre-existing cautions/disclaimers intact).
- `packages/lib/README.md`: npm-visible landing page (concise install + module/control index). **Must use absolute GitHub URLs** for links to `docs/` and `LICENSE` (enforced by `scripts/check-md-links.mjs`).
- `packages/demo-app/README.md`: Demo-app harness entry (running standalone/FLP, mockservers, demo QUnit suite, links to `docs/recipes/`).
- `docs/getting-started/`: Installation modes, extraction guide, troubleshooting, boundary validation & out-of-scope features.
- `docs/modules/<module>.md` & `docs/controls/<control>.md`: Technical API references (`controls/README.md` for chooser/vocabulary, `controls/contracts.md` for shared contracts).
- `docs/architecture/`: Deep technical/engine internals (`grid-engine.md`, `cellgrid-mechanics.md`, `stack-projection.md`, `messaging-pipeline.md`, `ui5-library-conventions.md`).
- `docs/recipes/<module>.md`: Consumer recipes & gotchas lifted from `packages/demo-app/webapp/`, cross-linked in both directions with the corresponding API reference.
- `docs/patterns/`: Cross-cutting pattern write-ups.
- `docs/archive/{specs,plans,audits}/`: Historical records (bodies intact per §6).

Sync rules:

- **New library module/control.** Add `docs/modules/<module>.md` (or `docs/controls/<control>.md`), add `docs/recipes/<module>.md` (or stub it if no demo view ships yet), and register it in `docs/README.md`, `docs/recipes/README.md`, `README.md`, `packages/lib/README.md`, `packages/demo-app/README.md`, `site/.vitepress/config.mts`, and `site/.vitepress/demoRoutes.ts` (enforced by `test:docs-scripts`).
- **Public API change referenced by a recipe snippet.** Update the snippet in `docs/recipes/`. Drift is a review blocker.
- **Behavior / event / gesture change (contradiction audit).** Before claiming done, run a dedicated pass over the `git diff`: for every new behavior, gesture path, or `fire*` caller, grep existing JSDoc (`metadata.properties`, `metadata.events`, setters) and `docs/` for the old behavior and fix contradictions. Prefer one canonical JSDoc/doc location referenced via `@see` over copy-pasting the same contract across multiple events or pages.
- **New demo view/fragment.** Add a recipe to the matching `docs/recipes/` file; update the "Demo view:" link if filename changed.
- **Documentation screenshots (`docs/recipes/assets/`).** Whenever a change alters control rendering, styling/theming, custom carriers/shapes, or demo-app layout/scenarios pictured in `docs/recipes/assets/*.png`, re-capture the affected screenshots against the live demo app (Playwright) and visually inspect them before claiming done. Screenshot drift is a review blocker.
- **Consumer-tips prose** (wrapping, sizing, responsive, styling-contract gotchas) goes in `docs/recipes/` only.
- **XML control attribute validation (`scripts/check-xml-controls.mjs`).** Runs as part of `npm run check` (`npm run check:xml-controls`). Uses `sax-wasm` (the same parser as `@ui5/linter`) and the TypeScript checker over each control/element's generated `$*Settings` interface (`@openui5/types` + `*.gen.d.ts`) to validate all `ui5.misc.util.*` XML attributes in `packages/demo-app/webapp/**/*.xml` (strict mode, also catching unclosed/mismatched tags) and fenced `xml` snippets in non-archived `docs/**/*.md` (fragment mode). Allows UI5 XMLView directives (`binding`, `metadataContexts`, `class`, `stashed`), W3C XML namespaces, UI5 extension/preprocessor namespaces (`sap.ui.core`, `sap.ui.dt`, `sap.ui.fl`, `http://schemas.sap.com/sapui5/extension/*`, `http://schemas.sap.com/sapui5/preprocessorextension/*`), and native XHTML/SVG nesting.
- **Built-site integrity (`scripts/docs/check-site-build.mjs`).** Runs as part of `npm run build:docs` (`npm run check:site`) and checks every built HTML page outside `demo/` for:
    - _Unrendered GFM alert tokens (`[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`)_: a finding means a blockquote alert was malformed or duplicated (for example, two stacked `> [!NOTE]` / `> [!TIP]` lines where the second leaked into paragraph text) and must be fixed in the source Markdown.
    - _Escaped `&lt;kbd&gt;` tags_: a finding means `<kbd>` was written where raw HTML is disabled (typically TypeScript JSDoc, which `site/api/[slug].paths.ts` renders via `withHtmlDisabled` so generics like `<T>` stay safe). Keep native `<kbd>` elements in `docs/` Markdown guides and keep JSDoc plain and IDE-friendly.
    - _Unrendered Mermaid blocks, leaked Vue tags, broken API pages, or missing static demo assets_: indicates a VitePress renderer/build regression.

Snippets in `docs/recipes/` must trace to a real file in `packages/demo-app/webapp/`, trimmed only for focus (drop imports, class boilerplate, tangential `logEvent`/console; keep `try/catch` and any field that changes runtime behavior). Don't invent snippets.

- **Writing style (Pragmatic ASD-STE100):** Apply ASD-STE100 structure rules where they improve clarity (procedural ≤20 words, descriptive ≤25 words, active voice, front-loaded conditions, bold `Known gotchas` lead-ins, one term/unit per concept, no contractions) while keeping UI5/library identifiers as Technical Names. Do **not** flatten dogmatically: preserve rule-to-rationale colons (`:`), symmetric A-vs-B contrasts (`;` / `while`), compact telegraphic table cells, and cohesive 3-verb flows. After prose rewrites, audit the `git diff` for pronoun antecedent bugs, causal inversions, and dropped qualifiers (`integers`, `rejects`, timing boundaries, `and/or`, base types, or parent vs. child property scope).

## Toolchain

- Use Node.js 24.15+ within 24.x or Node.js 26+, and npm ≥ 10 (npm ≥ 11.12 to enforce root `allowScripts` / `npm install-scripts`). Use TypeScript 7.1 for type checking and declaration emit (strict, ES2024, Bundler resolution). UI5 uses `ui5-tooling-transpile` for JavaScript.
- In compiler scripts, use `import * as ts from "typescript/ast"` for syntax and `/** @import * as tsc from "typescript/sync" */` for JSDoc types such as `tsc.Symbol` and `tsc.Checker`. Keep runtime imports explicit. The strict tooling check picks up new files under `scripts/` automatically. Check the include patterns in `scripts/tsconfig.tooling.json` when adding JavaScript elsewhere. See [TypeScript tooling](docs/architecture/ui5-library-conventions.md#7-typescript-tooling).
- Only the site check enables `--runExternalCode` for the pinned Vue content mapper. Both demo launch modes use `packages/demo-app/webapp/mockdata/config.js` to register `tsx` and configure the SAP FE services.
- Linter/formatter is **oxlint + oxfmt**, not ESLint/Prettier. lint-staged runs both via native git hooks (`.githooks/`, configured via `core.hooksPath` in `prepare`); commitlint enforces conventional commits.
- Lint rules live in `.oxlintrc.json` (JSONC; every rule that is off or relaxed carries the reason inline). `complexity` caps every function at 15 and is enforced everywhere with no exemptions; the whole repo was brought under the cap when the rule went in. The `overrides` at the bottom relax other rules for `packages/lib/test/**` and `scripts/**` only. Split the function rather than adding a `complexity` entry there, and prefer fixing a finding over adding an exemption.
- `patch-package` runs on `postinstall`; patches in `patches/`. Investigate before regenerating.
- `docs/superpowers/` and `.superpowers/` are gitignored: local-only, never commit.
- Developed on Windows; Playwright's `webServer` manages cross-platform test server teardown. Use Unix shell syntax in Bash commands (forward slashes, `/dev/null`).
