# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 3a. Sharing Has a Cost

Before extracting a helper into a shared module, weigh the size of the shared code against the cost of sharing: a new file, a new import edge, a new line in the extraction guide, a new internal API surface to keep stable.

For one-line helpers used in two places, duplication is usually cheaper than abstraction. Hoist when:

- the shared code is non-trivial (several lines of logic, not a single regex or ternary),
- the duplicates have a real risk of diverging incorrectly (different test coverage, different bug fixes), or
- a third call site appears.

Don't pre-emptively share for the sake of dedup, and don't add cross-reference comments ("intentionally duplicated, keep byte-identical") to compensate. If the duplication is small enough that you considered hoisting and chose not to, the duplication is also small enough that no comment is needed.

## 4. Bug Fixes Come With Tests

**Every bug fix ships with a regression test that would have caught it.**

Write the failing test first. If you can't reproduce the bug in a test, you don't understand it well enough to fix it.

- Helper / pure-logic bugs: unit test in the corresponding `.qunit.ts`.
- Integration bugs: AdvancedTablar-level QUnit test using the internals cast pattern.
- Untestable bugs (e.g. framework rendering timing): state that explicitly and include manual repro steps.

## 5. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## 6. Code Review Methodology

**No scoring. Verify each finding individually. Report in-session.**

When reviewing a PR (locally or via a review skill / slash command):

- Do not score or rank findings on a confidence scale. A finding is either real or it is not.
- Verify each finding one at a time against the actual code and relevant standards (CLAUDE.md, UI5 API docs, existing patterns). Discard anything that does not survive that check.
- Report the surviving findings back to the user in the current conversation. Do not post to GitHub unless the user explicitly asks.

## 7. Looking up UI5 framework references

When you need to verify a UI5 API, runtime contract, or upstream pattern, check sources in this order. Do not cite line numbers from a research summary you did not personally read.

1. **Local UI5 framework cache (`~/.ui5/framework/packages/@openui5/...`).** Authoritative for the exact version installed on this machine. Grep here first when verifying behavior, signatures, deprecation markers, or precedent for a pattern (`window.getSelection()` usage, `isMarked` / `setMarked`, role/aria attributes, etc.). Pin to the project's baseline (1.127) when present; otherwise use the closest available version and note it.
2. **`SAP/openui5` GitHub repository.** Use when the local cache lacks the version or file. Cite a commit-pinned URL for traceable references.
3. **OpenUI5 SDK API reference and the `ui5-mcp` tool.** Use for high-level API contracts, "since" markers, and module-level guidance. The MCP `get_api_reference` tool is the fastest path when available.

## 8. Spec / plan lifecycle

**Specs and plans carry a YAML frontmatter `status`. Implemented specs are historical records, not living documents.**

Every file in `docs/specs/` and `docs/plans/` opens with YAML frontmatter:

```yaml
---
status: implemented # specs: draft | approved | implemented | superseded. plans use `completed` in place of `implemented`.
date: 2026-04-21 # date the spec or plan was authored
shipped_in: <commit-sha or PR#> # optional; encouraged for status: implemented / completed
supersedes: <relative-path> # for status: superseded
related_spec: <relative-path> # plans only: the spec this plan implements
note: <one-line> # optional context, including post-shipping retrospective annotations
---
```

Status semantics:

- **`draft`** / **`approved`**: the spec is the source of truth. Keep it accurate against the work in progress.
- **`implemented`** (specs) / **`completed`** (plans): the document is a historical record of what shipped. **Drift is expected and not a review finding.** Do not edit the body to "catch it up" with later code changes; if requirements change, write a new spec that supersedes it. Frontmatter `note:` is the only place a retrospective annotation belongs.
- **`superseded`**: spec replaced by a newer one. Leave the body intact for traceability; only the frontmatter changes.

This means: when reviewing a PR, do not flag drift between an `implemented` spec and current code as a defect. The spec answers "what did we decide back then?", not "what does the code do today?". That latter question is what the README and the code itself answer.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## Repository layout

npm workspaces monorepo with two packages:

- `packages/lib`: the published UI5 library `ui5.misc.util` (npm: `ui5-lib-misc-util`). All consumer-facing code lives under `packages/lib/src/<module>/` where each module (`dialog`, `messaging`, `messageBoxSequencer`, `websocket`, `odata`, `focus`, `gridvis/advancedtablar`, `gridvis/tablar`, `gridvis/dynamicgrid`, `gridvis/tote`) is independent and individually extractable.
- `packages/demo-app`: UI5 app that consumes the built library; doubles as a manual harness for every module (`dialog`, `messaging`, `messageBoxSequencer`, `websocket`, `odata`, `focus`, and the `gridvis` controls).

The library ships as a single `library-preload` bundle by design (deliberate trade-off: see root README).

## Common commands

Run from repo root unless noted:

```bash
npm install                # installs both workspaces; runs patch-package + husky
npm start                  # demo app dev server
npm run start:lib          # library dev server (also serves the QUnit test runner)
npm run build              # build packages/lib via @ui5/cli
npm test                   # spins up start:lib, waits on :8080, runs WDIO/QUnit
npm run typecheck          # tsc --noEmit across lib, lib test, demo-app
npm run lint               # oxlint
npm run lint:ui5           # ui5lint (per-workspace via --if-present)
npm run fmt                # oxfmt write
npm run fmt:check          # oxfmt check
npm run check              # fmt:check + lint + lint:ui5 + typecheck (run before claiming work done)
```

### Running a single QUnit test

The QUnit suite is driven by `packages/lib/test/wdio-qunit.conf.ts`, which builds one URL per test name. To run a single test, edit the `tests` array in that file (and mirror in `packages/lib/test/qunit/testsuite.qunit.ts`) or hit the test starter directly in a browser at `http://localhost:8080/test-resources/ui5/misc/util/qunit/testsuite.qunit.html` after `npm run start:lib`. There is no CLI flag for filtering tests.

The `npm test` server lifecycle is managed by `scripts/run-with-server.mjs` (cross-platform process-tree cleanup); do not start the server separately when running it.

## Architectural conventions

- **Component-scoped lifecycle.** `DialogManager`, `MessageHandler`, `MessageBoxSequencer`, `WebSocketService`, and `ODataV2ModelPromisifier` are instantiated in `Component.init()`, exposed via `getOwnerComponent().getX()`, and torn down in `Component.exit()`. `FocusHandler` is the one exception: it is controller-scoped (constructed with the view).
- **TypeScript-only UI5 control authoring.** `gridvis` controls (`AdvancedTablar`/`AdvancedTablarItem`, `Tablar`/`TablarItem`, `DynamicGrid`/`DynamicGridItem`, `Tote`/`ToteSegment`) are written in TS with `.gen.d.ts` interface files generated by `@ui5/ts-interface-generator` (`npm run generate-interfaces` from `packages/lib`). Do not hand-edit `*.gen.d.ts`.
- **UI5 string enums: type alias + library-registered object.** For a string enum registered as a UI5 data type (`StartCorner`, `CornerShape`, `PlacementMode`), the per-enum `.ts` file is a string-literal union type alias (`type X = "A" | "B";`), not a TypeScript `enum`. The runtime value is a plain object in `library.ts`, assigned to `thisLib.X` so XML `core:require` can reach it via the library namespace, and registered via `DataType.registerEnum("fully.qualified.Name", X)`. The full name is also listed in `Lib.init({ types: [...] })`. In control TS code, compare with string literals (`=== "A"`); the generated getter returns the union type so literals are typesafe. Never `import X from "./X"` at runtime: UI5 treats it as a pseudo-module and resolves it to `undefined` in the browser. Numeric enums (`Rotation`) are the separate case: `DataType.createType` extending a base type (`int`), TS `enum` declaration, imported as type only.
- **State styling contract.** `gridvis` controls write `state` as a CSS class suffix (`ui5MiscUtilAdvancedTablarCell--{state}`, `ui5MiscUtilToteSegment--{state}`, etc.). Built-in defaults are shipped only for the four lowercase ValueState names (`error`, `warning`, `success`, `information`); pass the lowercase form to hit them. Any other string is a consumer-defined state with no library CSS. Defaults reference `var(--sap*)` tokens: this is why the OpenUI5 1.127 baseline matters (themes ship the variables natively starting there). Pre-1.127 consumption requires the bootstrap flag or override CSS; details in `packages/lib/README.md`.
- **API compatibility table.** `packages/lib/README.md` has a table of post-1.118/1.119/1.120 APIs the library uses internally (`Element.getElementById`, `Messaging.*`, `Lib.init`, etc.). Consult it when extracting modules to older targets.

## UI5 framework notes

Framework-level behaviors that back the architectural conventions above and should guide any new module.

- **Verify API currency against the pinned UI5 version.** The lib targets OpenUI5 1.127 and the demo-app targets 1.140 (see the respective `ui5.yaml`). Before recommending or using any UI5 API, check the OpenUI5 API reference at that version for a `deprecated since` marker and prefer the replacement. Many `sap.ui.getCore()` accessors were deprecated across 1.118 to 1.120 in favor of focused modules (`Theming`, `Localization`, `Messaging`, `Element`, `Lib`, etc.), and similar sweeps happen each release. When the baseline bumps, re-verify. Use the `ui5-mcp get_api_reference` tool when it is available; otherwise read the SDK API reference directly.
- **Modules are loaded once and never unloaded.** SAPUI5 caches module factory results for the lifetime of the page. In a launchpad, clicking home or switching apps destroys the component but leaves module-level state intact; the next tile click reuses it. A `let cache = null` at factory scope survives across app restarts. Keep state on component-scoped instances (the pattern `DialogManager`, `MessageHandler`, `WebSocketService`, and `ODataV2ModelPromisifier` already follow) rather than in module closures.
- **Enable `sap.ui.core.IAsyncContentCreation` on any Component that owns views.** This marker interface (since 1.89) flips the component's `rootView`, router, and nested views to async loading, and tightens error handling so a broken view definition (bad dependency path, broken binding string) rejects the `Component.create` promise instead of degrading silently. The demo-app Component already declares it; any new Component should follow. Caveat: nested components loaded through a `ComponentContainer` are still not async by default.
- **`onInit` / `onExit` fire once; `onBeforeRendering` / `onAfterRendering` fire on every render.** Put one-shot setup / teardown in `onInit` / `onExit`; anything in the rendering hooks must be idempotent and cheap. Lifecycle hooks must not return a value: since 1.120, returning anything (including a Promise from an `async onInit`) logs an error and is scheduled to fail in a future major. Keep the hook synchronous and fire-and-forget any async work from inside it.
- **Always call the parent lifecycle method when overriding.** The official `UIComponent#init` docs are explicit: "When overriding this function make sure to invoke the init function of the UIComponent as well!" The same applies to any overridden base-class lifecycle method: skipping the super call breaks framework wiring (router, default models, base-class event subscriptions) that the base class performs. In TS: `super.init()` before your own logic, mirrored in `exit`.
- **Clean up globals in exit.** `EventBus` is one object shared across every app on the page, and theme / locale change listeners register on page-level modules (`Theming.attachApplied`, `Localization.attachChange`, both since 1.118). Every `subscribe` / `attach*` needs a matching `unsubscribe` / `detach*` in the owner's `exit` / `destroy`, or the callback fires against a torn-down context the next time the event is emitted.
- **Lean on declarative XML and existing control properties before reaching for workarounds.** When a control (standard or project) exposes a property, aggregation, or event that expresses the intent, use it rather than adding controller logic, subclassing a renderer, or pushing override CSS. Ad-hoc DOM manipulation and override CSS are the classic footguns (styles lost on re-render, accessibility regressions, theme drift). Declarative XML is shorter to write, easier to review, and more robust across UI5 version bumps.
- **Bind the UI; do not manipulate it.** Prefer property bindings, expression bindings, and formatters over `setVisible` / `setEnabled` / `setText`. Once a property is bound, write to the model, never to the control: with one-way bindings the next model refresh will snap the control back, and with two-way bindings imperative writes silently propagate into the model.
- **Hoist repeated expression bindings into a viewState flag.** When multiple controls share the same compound expression, compute the derived flag once in the controller, write it to a `viewState` JSON model, and let each binding read the flag. Easier to test, cheaper to change.
- **Formatters run with undefined inputs and are one-way.** A formatter is invoked before its bound model values are available and whenever any dependency changes, so every parameter must tolerate `undefined` / `null`. The framework cannot invert a formatter, so formatted bindings never feed writes back to the model.
- **Close dialogs via the dialog's own close event.** `sap.m.Dialog` can also close via ESC or via the router (`closeOnNavigation`, since 1.72), not only via OK / Cancel buttons. Result propagation and cleanup must hang off the dialog's close event so ESC and routing-triggered closes do not bypass it.
- **`sap.ui.define` exports; `sap.ui.require` does not.** `sap.ui.define(deps, factory)` stores the factory's return as the module export. `sap.ui.require(deps, cb)` runs the callback and discards the return. Use `define` for any file another module imports; `require` is the right tool for a one-shot import inside an event handler when deferring a heavy dependency until first use.

## Documentation split

Two READMEs, two audiences:

- `packages/lib/README.md` is the API reference: installation modes, design rationale, enum tables, module-level architecture. Integrators and contributors read this first.
- `packages/demo-app/README.md` is the consumer-notes hub: named recipes, snippets lifted verbatim from the demo views, wrapping / sizing / responsive gotchas, links to the files the snippets came from. App consumers read this first.

Each section in the demo-app README pairs with a module in the lib README, and both READMEs cross-link in both directions (the lib README callout at the top of every `### {module}` points to demo-app `§ {module}`, and each demo-app section links back to the demo view it documents).

Keep them in sync when you change things:

- **Adding a new library module.** Add a `## Modules > ### {module}` section to `packages/lib/README.md` AND a `## {module}` section to `packages/demo-app/README.md` with the cross-linked callout in both directions. If there is no demo view yet, stub the demo-app section (blurb + pointer to the tracking issue) the same way `websocket` is stubbed.
- **Changing a public API that a demo-app recipe snippet references.** Update the snippet. Every snippet in the demo-app README must match current code; drift is a review blocker.
- **Adding a new demo view or fragment.** Add a recipe to the matching demo-app README section, and update the "Demo view:" link if the filename changed.
- **Adding consumer-tips prose** (wrapping, sizing, responsive, styling-contract gotchas). It goes in the demo-app README only. Do not add it to the lib README; the module's lib-README callout already points readers at the right section.

Snippets in the demo-app README are expected to trace back to a real file in `packages/demo-app/webapp/`, trimmed only for focus (drop imports, class boilerplate, tangential `logEvent` / console calls; keep `try/catch` blocks and any field that changes runtime behavior). Do not invent snippets. If an API is worth documenting but the demo does not exercise it, leave it out of the demo-app README and rely on the lib README's reference.

## Toolchain notes

- **Node ≥ 22**, npm ≥ 10. TypeScript `~6.0.0` (strict, ES2023, Bundler resolution, composite).
- **Linter/formatter is oxlint + oxfmt**, not ESLint/Prettier. Lint-staged runs both via husky on commit; `commitlint` enforces conventional commits.
- **`patch-package`** runs on `postinstall`; patches live in `patches/`. Investigate before regenerating.
- **`docs/superpowers/` and `.superpowers/` are gitignored**: design specs and skill scaffolding are local-only and must not be committed.
- The repo is developed on Windows (paths in tooling reflect that), but `scripts/run-with-server.mjs` is platform-aware. Use Unix shell syntax in commands you run via Bash (forward slashes, `/dev/null`).

## Where to look first

- `packages/lib/README.md`: full module API docs, consumption modes, extraction guide, compatibility table.
- `packages/demo-app/README.md`: consumer-notes hub with recipes and snippets lifted from the demo views.
- `docs/specs/`: design specs (e.g. `2026-04-09-gridvis-design.md`) explain non-obvious decisions.
- `packages/demo-app/webapp`: runnable usage examples for every module.
