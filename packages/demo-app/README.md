# `ui5.misc.util` Demo App

Interactive UI5 application consuming [`ui5.misc.util`](../lib/README.md). Each module and `spatial` control has a live demo view backed by local OData V2/V4 mockservers and a WebSocket mock middleware (no external SAP backend required).

All consumer recipes and gotchas lifted from this app live in **[`docs/recipes/`](../../docs/recipes/README.md)**.

## Running the Demo

Two run modes from the repository root:

```bash
npm install                                      # once, from repo root
npm start                                        # standalone:  http://localhost:8080/index.html                (OpenUI5)
npm run start:flp                                # FLP sandbox: http://localhost:8081/test/flp.html#app-preview (SAPUI5)
```

- **Standalone** (`npm start`) uses [`ui5.yaml`](ui5.yaml) on OpenUI5 1.140 and bootstraps the demo Component directly via `index.html`. Fast feedback loop, no shell chrome.
- **FLP sandbox** (`start:flp`) uses [`ui5-flp.yaml`](ui5-flp.yaml) on SAPUI5 1.140 (`sap.ushell`) via [`@sap-ux/preview-middleware`](https://www.npmjs.com/package/@sap-ux/preview-middleware) under the intent `#app-preview`. Validates that npm-bundled dependencies (`gs1-barcode-parser-mod2`, `zod`), OData mock services, and controls compose correctly under the FLP routing model. In the shell, the optional `ShellUIService` (declared in `manifest.json`) sets the shell title from each routing target's `title`, and [`App.controller.ts`](webapp/controller/App.controller.ts) hides the pages' own back buttons (`app>/inShell`) and routes the shell back button to `onNavBack`.

The FLP preview middleware serves [the companion app](flp-companion/webapp/Component.js) as static files at `/apps/companion`. It bypasses the demo's TypeScript transpiler, so UI5 needs a browser-ready `Component.js`. Strict JavaScript checking uses UI5's own types through JSDoc for the modules passed to `sap.ui.define`.

On the first FLP launch, `ui5-middleware-serveframework` fetches version metadata from `ui5.sap.com` and builds the configured SAPUI5 libraries and their dependencies. Allow a few minutes for this step. Later launches reuse the preload bundles in `packages/demo-app/.ui5/serveframework`. The app, companion and mock handlers still load from the workspace. If you need a fresh framework build, stop the FLP server and remove that cache directory.

When the cache is empty, let the first FLP server finish starting before launching another in the same checkout. Running `npm run start:flp` and `npm run test:e2e:flp` at the same time can cause both servers to rebuild the same cache.

Both modes run `ui5 serve` directly. Their `mockFolder` entries point to [the shared OData configuration](webapp/mockdata/config.js). It calls `register()` from `tsx/cjs/api` and sets `CDS_TYPESCRIPT=tsx` before SAP FE loads the TypeScript handlers. Add services there and resolve metadata paths relative to `webapp/mockdata/`. Run `npm run typecheck` from the repository root to check the handlers against [the mockserver configuration](tsconfig-mockserver.json).

Demo views, controllers and Playwright label assertions share [`webapp/i18n/i18n.properties`](webapp/i18n/i18n.properties). The six OData views (`MessagingOData`, `ODataPromisifier`, `Packstation`, `EwmPackstation`, `GridvisCellGridV4`, `GridvisCellGridNesting`) are backed by `sap-fe-mockserver` datasets under `webapp/mockdata/{v2,v2-hu,v2-packstation,v4,v4-hu}/`, and `WebSocketDemo` is backed by `ui5-middleware-ws-mock` handlers under `wsmock/wsdata/`.

Pages show the native busy indicator after a 200 ms delay during route transitions ([`App.controller.ts`](webapp/controller/App.controller.ts)), and asynchronous status updates outside user focus are announced to screen readers via `InvisibleMessage` (`BaseController.announce`). The console warning `sap.m.App ... page stack is empty but should have been initialized` (logged up to three times on a fresh load) is expected: the root `<App>` renders once before the async router delivers its first page.

## Embedded Docs Playgrounds

The VitePress documentation site embeds this demo app directly instead of maintaining a second sample harness, keeping `packages/demo-app` completely free of docs-specific code:

1. **Static bundle (`npm run build:demo-pages`):** [`scripts/docs/build-demo-pages.mjs`](../../scripts/docs/build-demo-pages.mjs) runs `ui5 build --include-dependency ui5.misc.util`, copies the build into `site/public/demo/`, and rewrites `index.html` to bootstrap OpenUI5 from the evergreen CDN (`https://sdk.openui5.org/resources/sap-ui-core.js`). `npm run dev:docs` runs this with `--if-missing` so fresh checkouts work automatically.
2. **Same-origin embed wrapper ([`SampleEmbed.vue`](../../site/.vitepress/theme/components/SampleEmbed.vue)):** passes `?sap-ui-theme=` on load, calls `sap/ui/core/Theming#setTheme` directly when the docs light/dark toggle changes, and injects a tiny same-origin stylesheet to hide the redundant `<Page>` back button (and header bar when `<headerContent>` is empty). "Open in new tab" opens the unmodified full demo app with the active theme.
3. **Resilient routing:** [`webapp/manifest.json`](webapp/manifest.json) configures `routing.config.bypassed.target = "overview"` so unknown or stale hashes fall back to the Overview view instead of staying blank; `App.controller.ts` then replaces the hash with the Overview's.
4. **Single route registry ([`site/.vitepress/demoRoutes.ts`](../../site/.vitepress/demoRoutes.ts)):** maps each `moduleGroup` to its demo route(s), guide page, and recipe page. One entry automatically mounts [`SampleEmbed.vue`](../../site/.vitepress/theme/components/SampleEmbed.vue) on the recipe page and API `Live Playground` tab, and adds a link from the control/module guide.
5. **Adding a new control/module playground:** add the view/controller + route in [`webapp/manifest.json`](webapp/manifest.json), then register one entry in [`site/.vitepress/demoRoutes.ts`](../../site/.vitepress/demoRoutes.ts). `npm run check` (`test:docs-scripts`) verifies that every route exists in `manifest.json`, every guide/recipe path exists in `docs/`, and every public module group is registered.

## Tests

```bash
npm run test:demo     # from repo root; serves on :8082 and runs the QUnit suite via Playwright
npm run test:e2e      # from repo root; serves on :8082 and runs Playwright E2E specs against the standalone app
npm run test:e2e:flp  # from repo root; uses a checkout-specific port via ui5-flp.yaml and runs all E2E + FLP compliance specs inside sap.ushell
```

- **QUnit suite (`npm run test:demo`):** lives in [`webapp/test-resources/demo/util/app/`](webapp/test-resources/demo/util/app) and uses the UI5 Test Starter (browse at `http://localhost:8082/test-resources/demo/util/app/testsuite.qunit.html` while `npm run start:test --workspace=packages/demo-app` is running). Covers controller and formatter unit logic (no OPA5, no component launch). To add a test, create `<name>.qunit.ts` in `unit/` and register it in `testsuite.qunit.ts` ([`scripts/playwright/demo.spec.mjs`](../../scripts/playwright/demo.spec.mjs) derives its test list automatically).
- **Playwright E2E suite (`npm run test:e2e` / `npm run test:e2e:flp`):** lives in [`scripts/playwright/e2e/`](../../scripts/playwright/e2e). Boots `index.html` (standalone) or `/test/flp.html#app-preview` (FLP sandbox with companion app [`flp-companion/`](flp-companion/webapp/manifest.json)) against the live OData V2/V4 mockservers and WebSocket mock middleware to exercise all routes, process scenarios (`EwmPackstation`, `Packstation`, `Actions`), rendered `spatial` controls, utility modules, FLP shell integration, app restarts, and cross-app navigation end-to-end.

The [Playwright configuration](../../scripts/playwright/playwright.config.mjs) runs up to two FLP workers with a fresh browser context per test. The six-minute server startup allowance covers cold framework builds. Test timeouts are unchanged. FLP tests launch their own server on a port derived from the checkout path. Set `PLAYWRIGHT_ISOLATED=0` to use port 8084 or `DEMO_FLP_TEST_BASE_URL` to target a running server.

## Recipes by Module

Every demo page has a matching recipe guide in `docs/recipes/` and an API reference in `docs/modules/` or `docs/controls/`:

| Area                                        | Recipes                                                                                                   | API Reference                                      |
| :------------------------------------------ | :-------------------------------------------------------------------------------------------------------- | :------------------------------------------------- |
| `dialog` (fragment & content mode)          | [Recipes](../../docs/recipes/dialog.md)                                                                   | [API](../../docs/modules/dialog.md)                |
| `messaging`                                 | [Recipes](../../docs/recipes/messaging.md)                                                                | [API](../../docs/modules/messaging.md)             |
| `messageBoxSequencer`                       | [Recipes](../../docs/recipes/message-box-sequencer.md)                                                    | [API](../../docs/modules/message-box-sequencer.md) |
| `websocket`                                 | [Recipes](../../docs/recipes/websocket.md)                                                                | [API](../../docs/modules/websocket.md)             |
| `odata` (V2 & V4)                           | [Recipes](../../docs/recipes/odata.md)                                                                    | [API](../../docs/modules/odata.md)                 |
| `focus`                                     | [Recipes](../../docs/recipes/focus.md)                                                                    | [API](../../docs/modules/focus.md)                 |
| `actions` (& `ConfirmAction`)               | [Recipes](../../docs/recipes/actions.md)                                                                  | [API](../../docs/modules/actions.md)               |
| `scanner` (& GS1, packstation)              | [Recipes](../../docs/recipes/scanner.md)                                                                  | [API](../../docs/modules/scanner.md)               |
| `barcode`                                   | [Recipes](../../docs/recipes/barcode.md)                                                                  | [API](../../docs/modules/barcode.md)               |
| `feedback`                                  | [Recipes](../../docs/recipes/feedback.md)                                                                 | [API](../../docs/modules/feedback.md)              |
| `spatial/cellgrid` (incl. EWM V4 & nesting) | [Recipes](../../docs/recipes/gridvis-cellgrid.md)                                                         | [API](../../docs/controls/cellgrid.md)             |
| `spatial/basiccellgrid`                     | [Recipes](../../docs/recipes/gridvis-basiccellgrid.md)                                                    | [API](../../docs/controls/basiccellgrid.md)        |
| `spatial/compartmentgrid`                   | [Recipes](../../docs/recipes/gridvis-compartmentgrid.md)                                                  | [API](../../docs/controls/compartmentgrid.md)      |
| `spatial/dynamicgrid`                       | [Recipes](../../docs/recipes/gridvis-dynamicgrid.md)                                                      | [API](../../docs/controls/dynamicgrid.md)          |
| `spatial/stack` (2D/3D palletization)       | [Recipes](../../docs/recipes/stackvis.md) · [Customization](../../docs/recipes/stackvis-customization.md) | [API](../../docs/controls/stackvis.md)             |
| EWM Pick & Pack Workstation (`PK01`)        | [Walkthrough](../../docs/recipes/ewm-packstation.md)                                                      | End-to-end showcase                                |
