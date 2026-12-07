---
status: approved
date: 2026-11-27
issue: 130
note: All design decisions (Q1–Q6) approved; ready for implementation.
---

# GitHub Pages Documentation Site (UI5 SDK Model, Generated from Source)

## Summary

Issue #130 calls for a documentation site published **only** to GitHub Pages, modelled on the [UI5 SDK](https://ui5.sap.com/#/api): a module/control navigation tree with search, per-symbol detail tabs (`Overview`, `Constructor / Settings`, `Properties`, `Aggregations`, `Associations`, `Events`, `Methods`, `Types & Enums`, `Samples`), `` `@since` `` and `` `@deprecated` `` markers, multi-version switching across published releases, live and verbatim demo-app samples, and migration help (pre-1.127 OpenUI5 and inter-version breaking changes).

This spec is grounded in the repository state after:

- **PR #142** (`docs: reorganize documentation by audience`): split the monolithic READMEs into `docs/getting-started/`, `docs/modules/`, `docs/controls/`, `docs/architecture/`, `docs/recipes/`, `docs/patterns/`, and `docs/archive/`. (Issue #130 originally referenced `docs/specs/`; per `CLAUDE.md` §6, specs now live under `docs/archive/specs/`.)
- **PR #154–#156** (pre-1.0 tooling and API normalization): added `scripts/check-md-links.mjs`, typed `library.ts` string enums, `*Options` naming normalization, the `stripInternal: true` patch in `patches/ui5-tooling-transpile+3.13.1.patch`, and `scripts/prune-index-dts.mjs` for pruning internal `.d.ts` files from `dist/index.d.ts`.

### Design Principles (Long-Term Maintainability)

Every choice below is filtered through one rule: **avoid parallel copies, framework workarounds, and fragile parsers**.

1. **Use the TypeScript `TypeChecker`, not hand-rolled AST parsers.** Let `typescript` 6.0 (already in root `devDependencies`) resolve types, generics, overloads, JSDoc, and inheritance via public compiler APIs. Limit custom AST walking strictly to the two UI5-specific constructs TypeScript cannot know about: `static readonly metadata` and `Lib.init(...)`.
2. **Keep `packages/` strictly UI5.** Put the VitePress site in top-level `site/` (registered in `"workspaces": ["packages/*", "site"]`) and the extraction/check CLIs in `scripts/docs/`. This avoids adding `.oxlintrc.json` / `oxlint-tsgolint` / `ui5lint` exemptions or dummy `clean` scripts for a non-UI5 package.
3. **One demo app, not two.** Live interactive samples in Phase 1 embed the real `packages/demo-app` build (`<version>/demo/index.html?embed=true#<route>`) rather than building and maintaining a separate sample harness.
4. **One build per release tag.** `/latest/` and `/` redirect to `/vX.Y.Z/` so VitePress's baked-in `base` path never breaks and each release is built once.
5. **Backtick JSDoc tags everywhere in prose, PRs, issues, and CI logs.** Always write `` `@since` ``, `` `@internal` ``, `` `@deprecated` `` in code spans so GitHub never accidentally pings a user account named `@since`.

---

## Overlap & Coordination with Issue #152

| #152 item                                                                                                         | Relationship to #130                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Integrated EWM packstation demo view & `docs/recipes/scanner.md` snippet**                                   | **Complementary.** Feeds directly into the site's Recipes section and becomes a live embedded sample automatically once built into `packages/demo-app`.                                        |
| **2a. Missing property JSDoc on `BasicCellGrid.ts` and `DynamicGridItem.ts`**                                     | **Direct prerequisite for #130.** Source-generated Properties tables can only be as complete as the JSDoc on `static readonly metadata`. Lands in the Prep PR.                                 |
| **2b. Hand-written API tables in `docs/controls/cellgrid.md`, `docs/modules/dialog.md`, `docs/modules/focus.md`** | **Superseded (confirmed).** Skip adding new hand-written API tables in #152; #130 generates all API tables from source and strips duplicated tables from `docs/modules/` and `docs/controls/`. |
| **3. Compact TS + XML Quick Start in `packages/lib/README.md`**                                                   | **Complementary.** `packages/lib/README.md` stays the concise npmjs.com landing page and links to the GitHub Pages site.                                                                       |
| **4. Centralized `docs/getting-started/troubleshooting.md` & breadcrumbs on `docs/patterns/*.md`**                | **Complementary.** Mounted directly as a guide page in Getting Started.                                                                                                                        |

---

## 1. API Generation Pipeline & Site Renderer

### 1.1 API Extraction Pipeline Evaluation

The library's public surface (`packages/lib/src/`) has four shapes:

1. **UI5 Controls & Elements (9 classes)**: `CellGrid`, `BasicCellGrid`, `DynamicGrid`, `CompartmentGrid`, `ScannerInput` and their four `*Item` elements, each with `static readonly metadata: MetadataOptions` and a companion `*.gen.d.ts` from `@ui5/ts-interface-generator`.
2. **UI5 Registered Types (9 types)**: 8 string enums (`StartCorner`, `PlacementMode`, `SwapMode`, `FillDirection`, `FillScope`, `Accent`, `CornerShape`, `DropAction`) whose JSDoc and union live in per-enum `.ts` files while runtime `as const` objects live in `library.ts`; plus 1 numeric TS `enum` (`Rotation`).
3. **Plain TypeScript Classes, Interfaces, Generics & Functions**: `DialogManager` / `IDialogManager` / `OpenPopoverOptions`, `ODataV2ModelPromisifier` / `ODataV4ModelHelper` (overloads + Standard Schema `Parser<T>` / `ParserOutput<P>`), `ActionState<S, A>` / `StateMachine`, `WebSocketService` / `WebSocketActionRouter`, `MessageHandler`, `MessageBoxSequencer`, `FocusHandler`, `GridEngine`, `scanner/parsers`.
4. **Explicit Public/Internal Boundary**: `` `@internal` `` declarations stripped by `stripInternal: true` (`packages/lib/tsconfig.json`), plus 5 internal helper modules pruned from `dist/index.d.ts` by `scripts/prune-index-dts.mjs`.

| Candidate                                            | Pros                                                                                                                                                                                                                                                      | Cons / Why Rejected or Chosen                                                                                                                                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`ui5 build jsdoc`** (`@ui5/builder` -> `api.json`) | Native UI5 `api.json` format.                                                                                                                                                                                                                             | **Unsuitable.** Runs JSDoc 3 on Babel-transpiled JS, which strips all TS interfaces, type aliases, generics, overloads, and per-enum `.ts` files. Would require duplicating TS types in JSDoc `@param {type}` tags (drift by design).          |
| **TypeDoc** (`typedoc --json`)                       | Mature TS AST walker, JSON output.                                                                                                                                                                                                                        | **High friction.** Version-lag risk against TS 6.0 / TS 7.0 (`@typescript/native`), blind to UI5 `static readonly metadata`, `library.ts` `Lib.init`, and `*.gen.d.ts` augmentation — still needs a large custom plugin to build UI5 SDK tabs. |
| **Thin TS 6 `TypeChecker` Extractor** (Recommended)  | Uses `typescript` (`@typescript/typescript6@^6.0.2`) already in root `devDependencies`. Public `ts.createProgram` / `TypeChecker` API only (no private internals). Native handling of UI5 metadata, `*.gen.d.ts`, `library.ts`, and `INTERNAL_DTS_PATHS`. | ~350–500 lines of in-repo code in `scripts/docs/`, unit-tested against small fixture modules so refactors are safe.                                                                                                                            |

#### Decision D1: Thin TypeScript `TypeChecker` Extractor (`scripts/docs/extract-api.mjs`) -> `api-model.json`

1. **Single shared internal-module list**: Hoist `INTERNAL_DTS_PATHS` from `scripts/prune-index-dts.mjs` into `scripts/internal-modules.mjs` so both `prune-index-dts.mjs` and the extractor exclude the exact same internal modules (plus `*Renderer.ts`).
2. **Public compiler API only**: Create a `ts.Program` from `packages/lib/tsconfig.json`. For every public source file, ask `checker.getExportsOfModule(moduleSymbol)` for its exports, skip anything with a `` `@internal` `` JSDoc tag or `private` modifier, and format signatures with `checker.typeToString(...)` / `checker.signatureToString(...)`. Surface `protected` members on base classes meant for subclassing (e.g. `AbstractDialogController`) with a `protected` badge.
3. **Minimal UI5-specific AST readers (~60 lines total)**:
    - Parse `Lib.init({ controls, elements, types })` in `packages/lib/src/library.ts` to classify controls, elements, and registered data types (joining each string enum's registration with its per-enum `.ts` file).
    - For each control/element, read its `static readonly metadata` object literal (`properties`, `aggregations`, `associations`, `events`, `defaultAggregation`) and pair it with the matching `*.gen.d.ts` (already verified fresh in CI by `verify:gen-interfaces`) to attach `$<Control>Settings`, event payload types, and the set of generated accessor names (`get*`/`set*`/`add*`/`remove*`/`destroy*`/`attach*`/`detach*`/`fire*`). Generated accessors are separated from custom methods so the **Methods** tab stays uncluttered.
4. **Deterministic IR**: Sort modules, symbols, and members; strip absolute paths; emit `api-model.json`. Both the site renderer and CI validation gates consume this single JSON file.

### 1.2 Site Renderer & Workspace Placement

| Candidate                                            | Pros                                                                                                                                                                                                                                                                                                                                                                                                           | Cons                                                                                                                                                                                      |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Reuse OpenUI5 SDK (`sap.ui.documentation`) shell** | Pixel-identical to `ui5.sap.com`.                                                                                                                                                                                                                                                                                                                                                                              | Coupled to SAP's internal `api.json` schema (no native TS generics/overloads), heavy client SPA, poor GFM Markdown integration, relies on private SDK APIs and SAP CDN version switching. |
| **Docusaurus**                                       | Built-in versioning.                                                                                                                                                                                                                                                                                                                                                                                           | Copies Markdown snapshots into `versioned_docs/` in git on every release (conflicts with tag-built Pages). Heavier React + bundler footprint.                                             |
| **Astro + Starlight**                                | Fast static HTML, Pagefind search.                                                                                                                                                                                                                                                                                                                                                                             | Slightly more custom wiring for dynamic JSON-driven tabbed API pages compared to VitePress's `[symbol].paths.ts`.                                                                         |
| **VitePress** (Recommended)                          | First-class GFM Markdown (tables, GitHub `[!NOTE]`/`[!IMPORTANT]`/`[!WARNING]` alerts already used in `docs/`, Shiki, GitHub heading slugs). Dynamic routes (`[symbol].paths.ts`) build static HTML pages directly from `api-model.json`. Built-in local search (MiniSearch — zero external service). Clean `base` path for `/vX.Y.Z/` hosting. Easy SAP Horizon theming (`sap_horizon` / `sap_horizon_dark`). | Requires ~4–5 small Vue SFCs for the UI5 SDK detail tabs, version switcher, and sample iframe wrapper.                                                                                    |

#### Decision D2: VitePress in Top-Level `site/` + CLIs in `scripts/docs/`

- **Why `site/` instead of `packages/docs/`**:
    - Root `package.json` runs `oxlint packages/ scripts/ --tsconfig tsconfig.base.json --deny-warnings` and `lint:generics` (`oxlint-tsgolint`) across `packages/`. `.oxlintrc.json` enforces `no-console: "error"` and `complexity <= 15` with overrides only for `packages/lib/test/**` and `scripts/**`.
    - Keeping `packages/` strictly for UI5 packages (`lib`, `demo-app`), placing the extractor/check CLIs in `scripts/docs/` (automatically covered by `oxlint` and the existing `scripts/**` override), and placing VitePress in top-level `site/` (added to `"workspaces": ["packages/*", "site"]` so `npm ci` manages one lockfile) eliminates every linter/tooling workaround.
    - Root scripts added: `docs:extract`, `check:since`, `check:snippets`, `dev:docs`, `build:docs`.
- **UI5 SDK-inspired Layout**:
    - **Top bar**: Library title (`ui5.misc.util`), runtime **Version Switcher** (from `/versions.json`), local full-text search (MiniSearch), Horizon light/dark toggle, GitHub & npm links.
    - **Left tree**: Getting Started · API Reference (by module + `gridvis/*`) · Recipes · Patterns · Architecture · Migration & Releases.
    - **Per-symbol API tabs** (only non-empty tabs rendered): `Overview` (JSDoc + linked narrative prose from `docs/modules/` or `docs/controls/`), `Constructor / Settings`, `Properties`, `Aggregations`, `Associations`, `Events`, `Methods` (custom methods + collapsible generated accessors), `Types & Enums`, `Samples` (live embedded demo + verbatim code). OpenUI5 base classes (`sap.ui.core.Control`, etc.) link directly to `https://sdk.openui5.org/#/api/<fqn>`.

---

## 2. Integrating Hand-Written Prose, Snippets & Live Samples

### 2.1 Single Source of Truth per Topic (Q1 Confirmed)

| Content Kind                                              | Canonical Source                                                                                                                      | Rendered Where                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| API signatures, defaults, metadata, `` `@since` ``, types | `packages/lib/src/**/*.ts` + `*.gen.d.ts` + `library.ts`                                                                              | Generated API pages on GitHub Pages (`api-model.json`)                   |
| Getting Started, Architecture, Patterns, Shared Contracts | `docs/getting-started/`, `docs/architecture/`, `docs/patterns/`, `docs/controls/README.md`, `docs/controls/contracts.md`              | Mounted directly into VitePress (zero copies) + readable on GitHub       |
| Module & control narrative prose                          | `docs/modules/<m>.md`, `docs/controls/<c>.md` (API tables removed once site ships; narrative prose + link to generated API page kept) | Embedded into each module/control's `Overview` tab + readable on GitHub  |
| Consumer recipes & gotchas                                | `docs/recipes/*.md`                                                                                                                   | Mounted directly into VitePress Recipes + linked from API `Samples` tab  |
| Live interactive samples                                  | `packages/demo-app/` (built once with CDN bootstrap + `?embed=true` chrome toggle)                                                    | Embedded iframe in API `Samples` tab + standalone `<version>/demo/` link |
| Release breaking changes                                  | `packages/lib/CHANGELOG.md` (written by `release-please`)                                                                             | Parsed at build time into `/migration/versions`                          |
| Repo & package entry points                               | `README.md` (GitHub), `packages/lib/README.md` (npm), `packages/demo-app/README.md` (harness)                                         | Concise landing pages linking to GitHub Pages + `docs/`                  |

### 2.2 Demo-App Snippets Without Drift (Decision D3 — Q3 Confirmed)

Today, `docs/recipes/*.md` has 47 manual line-range links (`Dialog.controller.ts#L14-L26`) paired with hand-pasted code blocks. Any edit above line 14 breaks the line numbers, and API changes can leave pasted code stale.

1. Mark extractable snippets in `packages/demo-app/webapp/` with standard named region comments (editor-foldable, stripped during UI5 builds):
    - TypeScript: `// #region doc:<snippet-id>` ... `// #endregion doc:<snippet-id>`
    - XML views: `<!-- #region doc:<snippet-id> -->` ... `<!-- #endregion doc:<snippet-id> -->`
2. Include them in `docs/recipes/*.md` using VitePress's native build-time region include:
    ```markdown
    <<< ../../packages/demo-app/webapp/controller/Dialog.controller.ts#doc:dialog-open
    ```
3. Result: **zero duplicated code in git**, **zero sync scripts to maintain**, and **zero drift by construction**. CI (`check:snippets`) simply validates that every `<<< ...#doc:<id>` directive points to an existing file with a matching `#region` / `#endregion` pair.

### 2.3 Live Interactive Samples in Phase 1 (Q4 Confirmed)

Instead of creating and maintaining a second sample app for the docs site, **Phase 1 builds and embeds the real `packages/demo-app`**:

1. **Static Pages build of `packages/demo-app`**:
    - Add a `build:pages` script in `packages/demo-app` that runs `ui5 build --include-dependency ui5.misc.util` and emits a static bundle into `site/.vitepress/dist/demo/` (using an OpenUI5 1.140.0 CDN bootstrap URL `https://sdk.openui5.org/1.140.0/resources/sap-ui-core.js` instead of local `resources/sap-ui-core.js`).
    - Result: every client-side demo view (`CellGrid`, `BasicCellGrid`, `CompartmentGrid`, `DynamicGrid`, `Scanner`, `ScannerGs1`, `Dialog`, `Messaging`, `MessageBoxSequencer`, `Focus`, `Actions`, plus future views like #152's packstation) runs live in the browser with **zero duplicated sample code**.
2. **Embed mode (`?embed=true`, ~15 lines in `demo-app`)**:
    - When `?embed=true` is present in the URL, `App.view.xml` / `App.controller.ts` hides the demo app's top navigation shell/sidebar so only the routed view renders inside the API page's `Samples` tab iframe (e.g. `<iframe src="<base>demo/index.html?embed=true#/cellgrid">`).
    - Sync the iframe's UI5 theme (`sap_horizon` / `sap_horizon_dark`) via `?theme=sap_horizon_dark` (or `postMessage` on theme toggle) so it matches the docs site.
3. **Graceful handling of Node-middleware-only views (OData & WebSocket)**:
    - `packages/demo-app/ui5.yaml` runs OData V2/V4 via `sap-fe-mockserver` and WebSocket via `ui5-middleware-ws-mock` (Node dev-server middlewares that do not exist on static GitHub Pages).
    - Guard `Component.ts` static-mode initialization so missing mockserver endpoints never throw an unhandled error dialog on load (e.g. skip eager OData `$metadata` failure popups when running in static mode), and show a clean `MessageStrip` on OData/WebSocket routes in static mode explaining that live backend simulation runs locally via `npm start`, while still showing the full verbatim snippets on the docs page.

---

## 3. Multi-Version Hosting on GitHub Pages & Migration Surfacing

### 3.1 Release Baseline

- `.release-please-manifest.json` is `0.0.0`, `packages/lib/package.json` is `0.1.0`, and `release-please-config.json` uses `"include-component-in-tag": false` (tags will be `v0.1.0`, `v0.2.0`, `v1.0.0`, …) and writes `packages/lib/CHANGELOG.md` with `### ⚠ BREAKING CHANGES` blocks.

### 3.2 GitHub Pages Multi-Version Layout

#### Decision D4: Orphan `gh-pages` Branch + Single-Build Redirects + Runtime `versions.json`

Configure GitHub Pages to **Deploy from branch `gh-pages` (root `/`)**:

```text
gh-pages/
├── index.html          # Lightweight redirect -> ./vX.Y.Z/ (or ./next/ before first release)
├── latest/index.html   # Lightweight redirect -> ../vX.Y.Z/ (avoids rebuilding or broken base paths)
├── .nojekyll           # Disables Jekyll processing of VitePress assets
├── versions.json       # Runtime manifest read by the Version Switcher on all snapshots
├── next/               # Built from `main` on push (with "Unreleased / main" banner)
├── v0.1.0/             # Immutable snapshot built once with base="/ui5-lib-misc-util/v0.1.0/"
└── v0.2.0/             # Immutable snapshot built once with base="/ui5-lib-misc-util/v0.2.0/"
```

- **Why `/latest/index.html` redirects instead of copying files**: VitePress bakes `base` into asset URLs and router links. Copying `/v0.2.0/` into `/latest/` would either require building every release twice or produce mismatched URLs. A 10-line redirect page means each tag is built **exactly once** and bookmarks to `/latest/` always land on the current stable release.
- **Runtime `versions.json`**: Every snapshot fetches `/ui5-lib-misc-util/versions.json` at runtime, so publishing `v0.2.0` automatically updates the Version Switcher and "You are viewing an older version" banner on `v0.1.0` without rebuilding old snapshots. Switching versions checks whether the same API path exists in the target version (`HEAD` request) and falls back to `/api/` if renamed/removed.
- **Workflow integration (`.github/workflows/release.yml`)**:
    - New `deploy-docs` job with `concurrency: { group: pages-deploy, cancel-in-progress: false }` and minimal `permissions: { contents: write }`.
    - Push to `main` (after `ci`): build with `DOCS_BASE=/ui5-lib-misc-util/next/` and update `gh-pages/next/`.
    - When `release-please` creates a release (`release_created == 'true'`): checkout `tag_name`, build once with `DOCS_BASE=/ui5-lib-misc-util/<tag>/`, write `gh-pages/<tag>/`, update `index.html`, `latest/index.html`, and `versions.json`.
    - Support `workflow_dispatch` with an optional `rebuild-tag` input for backfills.

### 3.3 Migration & Breaking-Change Surfacing

1. **Between library versions (`/migration/versions`)**:
    - A small, resilient parser (`scripts/docs/parse-changelog.mjs`) splits `packages/lib/CHANGELOG.md` on `^## ` version headers and extracts each version's `### ⚠ BREAKING CHANGES` block as raw Markdown (rendered natively by VitePress), exact-matching backticked symbol names against `api-model.json` for deep links.
    - Provides a `From -> To` version range filter on the page. Before the first release (no `CHANGELOG.md` yet), renders a clean "Pre-release (`next`)" state without failing.
2. **Consuming on OpenUI5 before 1.127 (`/migration/pre-1-127`)**:
    - Surfaces the existing canonical sections in `docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126` (CSS custom-property fallbacks) and `docs/getting-started/extraction-guide.md` (post-1.118/1.119/1.120 API compatibility table) directly — zero duplicated tables.

---

## 4. CI Validation Gates

All gates run deterministically without a browser or network:

| Gate                                       | Command / Script                 | Where It Runs              | What It Enforces                                                                                                                                                                                                                                         |
| ------------------------------------------ | -------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **API extraction & links**                 | `npm run docs:extract`           | `npm run check` & CI       | Extractor succeeds on `packages/lib/tsconfig.json`; zero `` `@internal` `` or `INTERNAL_DTS_PATHS` leakage; every `{@link ...}` resolves to a known library or UI5 symbol.                                                                               |
| **`` `@since` `` coverage (Q2 confirmed)** | `npm run check:since`            | `npm run check` & CI       | Every public top-level export carries a valid `` `@since X.Y.Z` `` tag. Initial-release members inherit from their enclosing symbol; members added in later releases carry an explicit `` `@since` `` tag. Error output always backticks `` `@since` ``. |
| **Snippet verification**                   | `npm run check:snippets`         | `npm run check` & CI       | Verifies every `<<< ...#doc:<id>` include in `docs/recipes/*.md` resolves to an existing file and matching `#region` / `#endregion` pair in `packages/demo-app/webapp/`.                                                                                 |
| **Markdown link check**                    | `npm run check:links` (existing) | `npm run check` & CI       | Existing `scripts/check-md-links.mjs` validates all repo Markdown links, anchors, npm README absolute URLs, and demo-app XML/i18n links.                                                                                                                 |
| **Static site + demo build**               | `npm run build:docs`             | `.github/workflows/ci.yml` | Builds `packages/demo-app` static Pages bundle + VitePress site with `ignoreDeadLinks: false`, verifying all generated API routes and cross-links.                                                                                                       |

### Current `` `@since` `` Baseline

An audit of `packages/lib/src/` shows 23 files already carry `` `@since 0.1.0` `` on their top-level export, while 5 public files (`actions/StateMachine.ts`, `gridvis/dynamicgrid/GridEngine.ts`, `gridvis/A11yHints.ts`, `odata/Parse.ts`, `library.ts`) need a top-level `` `@since 0.1.0` `` tag alongside #152 item 2a's missing property JSDoc on `BasicCellGrid.ts` and `DynamicGridItem.ts`.

---

## 5. Confirmed Decisions (Q1–Q6)

| #   | Decision                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Strip duplicated hand-written API tables from `docs/modules/*.md` and `docs/controls/*.md` once the generated site ships (and skip #152 item 2b), keeping only narrative prose + a link to the generated API page.                                                                 |
| Q2  | Enforce `` `@since` `` on every public top-level export with inheritance for initial-release members; require explicit `` `@since` `` on members added in later releases. Always wrap JSDoc tags in backticks in PRs, issues, and CI output to avoid accidental GitHub user pings. |
| Q3  | Use named `#region doc:<id>` markers in `packages/demo-app/webapp/` with VitePress build-time `<<<` includes in `docs/recipes/*.md` (zero sync script, zero git duplication, validated by `check:snippets`).                                                                       |
| Q4  | Include live interactive samples in **Phase 1** by building and embedding the real `packages/demo-app` (`?embed=true` + OpenUI5 CDN bootstrap), with a graceful static-mode notice on OData/WebSocket views.                                                                       |
| Q5  | Stand up multi-version hosting on an orphan `gh-pages` branch (`/next/`, `/latest/` redirect, `/vX.Y.Z/`, runtime `versions.json`) starting from `v0.1.0`.                                                                                                                         |
| Q6  | Build the static site with **VitePress** in top-level `site/` (added to npm workspaces) and place the extraction/check CLIs in `scripts/docs/` (keeping `packages/` strictly UI5).                                                                                                 |

---

## Implementation Phasing (After Spec Approval)

1. **Prep PR (shared with #152 item 2a)**: Backfill missing property JSDoc on `BasicCellGrid.ts` and `DynamicGridItem.ts`, add the 5 missing top-level `` `@since 0.1.0` `` tags, and hoist `INTERNAL_DTS_PATHS` to `scripts/internal-modules.mjs`.
2. **Extractor + CI gates PR**: Implement `scripts/docs/extract-api.mjs` (`TypeChecker` -> `api-model.json`) with unit tests, `scripts/docs/check-since.mjs`, and `#region doc:<id>` snippet checking in `npm run check`.
3. **Demo-app static embed + VitePress site PR**: Add `?embed=true`, CDN `build:pages`, and static-mode OData/WS guard in `packages/demo-app`; create `site/` with Horizon theme, UI5 SDK detail-tab components, live sample iframe tab, search, changelog parser, and `npm run build:docs` in `.github/workflows/ci.yml`.
4. **GitHub Pages & release workflow PR**: Wire `deploy-docs` into `.github/workflows/release.yml`, initialize orphan `gh-pages` with `/next/` + `versions.json`, remove duplicated hand-written API tables from `docs/modules/*.md` and `docs/controls/*.md`, and link the live site from `README.md` and `packages/lib/README.md`.
