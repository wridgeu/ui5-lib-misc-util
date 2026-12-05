<p align="center">
  <a href="https://www.npmjs.com/package/ui5-lib-misc-util"><img src="https://img.shields.io/npm/v/ui5-lib-misc-util.svg" alt="npm"></a>
  <a href="https://wridgeu.github.io/ui5-lib-misc-util/"><img src="https://img.shields.io/badge/docs-SDK%20site-blue.svg" alt="SDK Documentation Site"></a>
  <a href="docs/README.md"><img src="https://img.shields.io/badge/docs-API%20reference-informational.svg" alt="API reference"></a>
  <a href="docs/recipes/README.md"><img src="https://img.shields.io/badge/docs-recipes-informational.svg" alt="Recipes"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.127.0-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-misc-util</h1>

A collection of reusable UI5 utility patterns for OpenUI5 1.127+ applications, packaged as a single library.

These are solutions to problems commonly encountered in UI5 **freestyle** application development, mostly with a focus on warehousing (EWM). They were developed and refined over the years in production apps before being consolidated here (not in full though, read **note** below). The project is consumable as a library dependency, but it is equally a reference implementation: developers are encouraged to extract individual modules into their own applications or libraries as needed.

> [!NOTE]
> Much of this repository was authored hands-off, through speech-to-text dictation paired with AI coding assistance, during post-surgery recovery with only one hand. That said, the majority of the implementations and ideas are grounded in pre-existing code and designs that were ported, refactored, and hardened. It was partially "vibe-coded". That being said, there can be hallucinations I missed or simple consumption side bugs - no software is perfect. Feel free to report them or open a PR and fix them directly!
>
> Consumption mental model of custom controls and data binding: as this was mostly implemented without an SAP system at the time, some data models, consumption DX, or mental models may not fit cleanly. Likely to be refactored over time. Feel free to open an issue or pull request.
>
> Lastly: It is hard - if not impossible - to make some of these controls truly "universally reusable", as customer requirements and systems differ vastly. In those cases maybe it can at least serve as a starting point for your own custom control.

> [!IMPORTANT]
> **UI5 compatibility**
>
> Supported package baseline: OpenUI5 1.127.0. The baseline was chosen so that SAP theme CSS custom properties (`var(--sap*)`) ship natively in the Horizon and Quartz themes without any bootstrap flag; the experimental `data-sap-ui-xx-css-variables` option was removed in 1.127.
> See [Installation & OpenUI5 1.120-1.126](docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126) for how to consume the library on older OpenUI5 versions (1.120-1.126).

## Documentation

Start at the **[Documentation Hub](docs/README.md)**, or jump directly to the layer you need:

| Document                                                          | Audience                     | What it covers                                                                                                                                                                                                                                                            |
| :---------------------------------------------------------------- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **[Documentation Hub](docs/README.md)**                           | Everyone                     | Full map across Getting Started, Recipes, API Reference, Controls, and Architecture                                                                                                                                                                                       |
| [Installation & TypeScript](docs/getting-started/installation.md) | App developers               | All 3 UI5 consumption modes, TypeScript setup, OpenUI5 1.120-1.126                                                                                                                                                                                                        |
| [Recipes](docs/recipes/README.md)                                 | App developers               | Working snippets lifted from the [demo app](packages/demo-app/README.md), one guide per module/control, plus consumer gotchas                                                                                                                                             |
| [Spatial Controls (`spatial/*`)](docs/controls/README.md)         | App developers & integrators | Choosing between the grid and palletization controls, vocabulary mapping, shared contracts, per-control APIs                                                                                                                                                              |
| [Architecture & Internals](docs/architecture/grid-engine.md)      | Maintainers & integrators    | Deep dives: [`GridEngine` ATR](docs/architecture/grid-engine.md), [`CellGrid` Mechanics](docs/architecture/cellgrid-mechanics.md), [Messaging Pipeline](docs/architecture/messaging-pipeline.md), [UI5 Library Conventions](docs/architecture/ui5-library-conventions.md) |
| [Extraction Guide](docs/getting-started/extraction-guide.md)      | Standalone extractors        | Lifting a single module into your own app or library, and the UI5 API compatibility table                                                                                                                                                                                 |
| [npm Package Page](packages/lib/README.md)                        | npm visitors                 | Concise library landing page published to npmjs.com                                                                                                                                                                                                                       |

## Modules

For the `spatial` controls (2D grids and 2D/3D palletization), start with [Spatial Controls](docs/controls/README.md).

| Module                                                         | Recipes                                            | Description                                                                                                                                                                                                                                                                                                                                                                                                         |
| :------------------------------------------------------------- | :------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`dialog`](docs/modules/dialog.md)                             | [Recipes](docs/recipes/dialog.md)                  | Component-scoped lifecycle manager for fragment-loaded `sap.m.Dialog` / `Popover` / `ResponsivePopover` with deferred event wiring, reuse vs destroy caching, inline content mode, and an optional abstract base for fragment-owned controllers.                                                                                                                                                                    |
| [`messaging`](docs/modules/messaging.md)                       | [Recipes](docs/recipes/messaging.md)               | Component-scoped message handler with `Toast` / `Box` / `Popover` display modes, HTTP status-to-category mapping, and routing of V2 and V4 `MessageProcessor` events into the global `MessageModel`. Strings only; the consumer owns i18n resolution.                                                                                                                                                               |
| [`messageBoxSequencer`](docs/modules/message-box-sequencer.md) | [Recipes](docs/recipes/message-box-sequencer.md)   | FIFO queue around `sap.m.MessageBox` so only one box is visible at a time. Companion repo [`ui5-msg-box-sequencer`](https://github.com/wridgeu/ui5-msg-box-sequencer) is the standalone origin sketch of the pattern.                                                                                                                                                                                               |
| [`websocket`](docs/modules/websocket.md)                       | [Recipes](docs/recipes/websocket.md)               | WebSocket transport with typed lifecycle events, exponential-backoff reconnection, optional PCP custom-header sends, and an opt-in action router for name-based dispatch. Companion repo [`ui5-websocket-demo`](https://github.com/wridgeu/ui5-websocket-demo) is a minimal getting-started sample, not a mirror of the library's API.                                                                              |
| [`odata`](docs/modules/odata.md)                               | [Recipes](docs/recipes/odata.md)                   | Promise-based wrapper around the OData V2 model's callback-based API (`read`, `create`, `update`, `remove`, `callFunction`) with deferred-group support, and a V4 helper for one-shot reads, bound and unbound operations, and `$batch` submission with per-call failure aggregation. Both take an optional `parse` step that validates and types the result.                                                       |
| [`focus`](docs/modules/focus.md)                               | [Recipes](docs/recipes/focus.md)                   | Controller-scoped focus helper for timing gaps UI5's built-in `FocusHandler` does not cover: last-call-wins queueing per tick, automatic deferral to the next render when the target is not yet focusable, and an optional explicit delay for environment timing (virtual keyboard, scanner HID, CSS transitions).                                                                                                  |
| [`actions`](docs/modules/actions.md)                           | [Recipes](docs/recipes/actions.md)                 | Controller-scoped action availability: app state in, one pure rule per action, a derived read-only `actions` view model out (`enabled` / `visible` / `reason`), and `execute()` as the single entry point that queues, re-checks and explains every trigger. Optional state machine (`StateMachine`) for process steps. Pattern write-up: [Derived Action State](docs/patterns/derived-action-state.md).            |
| [`scanner`](docs/modules/scanner.md)                           | [Recipes](docs/recipes/scanner.md)                 | `sap.m.InputBase` subclass for barcode-scanner input. Turns the trailing Enter keystroke into a `submit` event, runs values through an optional parser, disables browser autocomplete by default, and optionally clears the field on submit.                                                                                                                                                                        |
| [`barcode`](docs/modules/barcode.md)                           | [Recipes](docs/recipes/barcode.md)                 | Headless `BarcodeGenerator` (SVG, PNG Base64, Canvas, Blob) with pluggable `BarcodeEncoder` routing (default `BwipJsEncoder` via optional `bwip-js` peer dependency) and an atomic `Barcode` UI5 control with scannable light-surface defaults across SAP themes.                                                                                                                                                   |
| [`spatial/cellgrid`](docs/controls/cellgrid.md)                | [Recipes](docs/recipes/gridvis-cellgrid.md)        | CSS-Grid control for items placed by `column` / `row` with spans, rotation (0 / 90 / 180 / 270), drag-and-drop + two-tap touch move with position swap, `NearestFit` placement, nesting (pointer + keyboard), resize, `selectedKey` highlight, and click-to-cell mapping. Models trays, shelf boards and rack levels.                                                                                               |
| [`spatial/basiccellgrid`](docs/controls/basiccellgrid.md)      | [Recipes](docs/recipes/gridvis-basiccellgrid.md)   | Baseline sibling of `cellgrid` covering the CSS-Grid + drag-and-drop subset without rotation, swap-displacement animation, or `NearestFit` placement. Shares the sizing, DnD, and state-class contracts with `cellgrid`.                                                                                                                                                                                            |
| [`spatial/compartmentgrid`](docs/controls/compartmentgrid.md)  | [Recipes](docs/recipes/gridvis-compartmentgrid.md) | Compartment grid for visualizing multi-compartment handling units such as totes and divided bins. Configurable `startCorner`, single-select via `selectedKey`, consumer-defined state styling. Click-to-highlight plus programmatic selection; compartments are not rearranged by the user.                                                                                                                         |
| [`spatial/dynamicgrid`](docs/controls/dynamicgrid.md)          | [Recipes](docs/recipes/gridvis-dynamicgrid.md)     | Row/column-positioned grid where the backend emits the topology verbatim and [`GridEngine`](docs/architecture/grid-engine.md) adaptively redistributes per-row and per-column track space around absent cells, scoped by `fillDirection` / `fillScope` hints, with in-place `selectedKey` highlighting. Read-only at the control level; suits warehouse bins, server racks, parking bays, seating plans, lab trays. |
| [`spatial/stack`](docs/controls/stackvis.md)                   | [Recipes](docs/recipes/stackvis.md)                | Composable 2D/3D load-carrier & palletization controls (`StackIsoView`, `StackElevationView`, `StackLayerView`, `StackViewBase`, `StackItem`) synced via two-way bindings (`selectedKey`, `activeLayer`, `orientation`), with an extensible shape registry (`Box`, `OpenCrate`, `Cylinder`, `Sheet`, plus custom shapes).                                                                                           |

## Quick Start

Install:

```bash
npm install ui5-lib-misc-util
```

Add to your app `manifest.json`:

```json
{
	"sap.ui5": {
		"dependencies": {
			"libs": {
				"ui5.misc.util": {}
			}
		}
	}
}
```

Use in your component:

```ts
import DialogManager from "ui5/misc/util/dialog/DialogManager";

export default class Component extends UIComponent {
	private dialogManager!: DialogManager;

	public init(): void {
		super.init();
		this.dialogManager = new DialogManager(this);
	}

	/** Expose the dialog manager to controllers via `getOwnerComponent()`. */
	public getDialogManager(): DialogManager {
		return this.dialogManager;
	}

	public exit(): void {
		this.dialogManager.destroy();
	}
}
```

See [Installation & TypeScript](docs/getting-started/installation.md) for all three UI5 consumption modes, TypeScript configuration, and pre-1.127 setup.

## Library Preload

The built library-preload ships all modules. This is a deliberate choice: these utilities are often used together, and a single dependency is simpler than one per module. For consumers who want only a subset, see the [Extraction Guide](docs/getting-started/extraction-guide.md).

## Versioning and releases

Releases are produced by [release-please](https://github.com/googleapis/release-please) on every merge to `main`. The version stays in the `0.x.y` range until the API stabilizes:

- `feat:` commits bump the minor (`0.1.0` → `0.2.0`). **Minor bumps may introduce breaking changes**; consumers who cannot tolerate breakage at minor boundaries should pin a specific minor in their dependency range until `1.0.0`.
- `fix:` commits bump the patch (`0.1.0` → `0.1.1`). `refactor:` and `perf:` commits show up in the changelog when another commit triggers a release, but do not bump the version on their own (`docs:`, `chore:`, `test:`, `ci:`, and `style:` are hidden from the changelog).
- Breaking changes flagged with `feat!:` / `fix!:` or a `BREAKING CHANGE:` footer surface as the `## ⚠ BREAKING CHANGES` block in `packages/lib/CHANGELOG.md` (created by release-please on release).

## Development

### Repository structure

```text
ui5-lib-misc-util/
  docs/             Structured documentation (getting started, modules, controls, architecture, recipes, patterns, archive)
  packages/
    lib/            UI5 library (ui5.misc.util)
    demo-app/       Demo application consuming the library
  scripts/          Link checker, docs extraction/validation, interface verification, test server runner, shared WDIO config
  site/             VitePress documentation site (API reference, guides, live samples, migration)
```

### Prerequisites

- Node.js >= 24
- npm >= 10

### Install and run

```bash
npm install        # installs all workspaces and configures Git hooks (.githooks via core.hooksPath)
npm start          # start demo app
npm run start:lib  # start library (QUnit test runner)
npm run dev:docs   # extract API model and start VitePress docs site
```

### Tests

```bash
npm test           # library and demo-app QUnit suites via WDIO
```

The test runner pins a fixed Chrome-for-Testing version (`CHROME_VERSION` in `scripts/wdio-qunit-shared.ts`), so tests do not depend on the locally installed Chrome. On first run, WDIO downloads the matching browser + driver (~150 MB) into its cache; subsequent runs reuse it. Filter to specific test suites with `UI5_TEST_FILTER` (comma-separated substring match, e.g. `UI5_TEST_FILTER=ScannerInput npm run test:qunit`).

Pure math and layout helpers (`StackHelper.ts`, `GridEngine.ts`, `CellGridHelper.ts`, `BasicCellGridHelper.ts`, `scanner/parsers.ts`) also run under plain Node without a browser, supporting fast property-based and mutation testing:

```bash
npm run test:property  # fast-check property tests for spatial and scanner helpers

cd packages/lib
npm run test:engine    # GridEngine QUnit files under Node (no browser)
npm run test:mutation  # Stryker on pure math/helper modules; report in reports/mutation/mutation.html
```

`test:mutation` takes minutes, so it is a manual check, not part of `npm test` or `npm run check`.

### Quality checks

```bash
npm run typecheck   # TypeScript type checking (including site/ via vue-tsc)
npm run lint        # oxlint
npm run fmt:check   # oxfmt format check
npm run check:xml-controls # validate ui5.misc.util.* XML control attributes against metadata
npm run check              # fmt:check + lint + lint:generics + lint:ui5 + lint:css + typecheck + verify:gen-interfaces + check:links + check:xml-controls + check:api (--with-docs) + test:docs-scripts + test:property
```

### Build

```bash
npm run build       # build the library
npm run build:docs  # extract API model, build static demo bundle, and build VitePress docs site
```

### Dependency audit

`npm audit --omit=dev` is clean: the published library's only dependency is the types-only `@standard-schema/spec`, which loads nothing at runtime. Everything plain `npm audit` reports sits in build and test tooling, and `npm audit fix` would only clear it by downgrading `@ui5/cli`, `@wdio/*` or `@sap-ux/preview-middleware` across a major version, so those findings wait for upstream releases.

## Contributing

Issues and pull requests are welcome. Anything goes: bug reports, feature ideas, questions about the design, notes from extracting a module into another project, or "is this the right way to use X" kinds of questions. If it's on your mind, open an issue. For larger changes, a quick issue first to sketch the approach avoids wasted work.

Git hooks live in `.githooks/` and are configured automatically via `core.hooksPath` during `npm install` (`pre-commit` runs `lint-staged` + `npm run typecheck`; `commit-msg` enforces [Conventional Commits](https://www.conventionalcommits.org/) via `commitlint`). Before submitting a PR, run `npm run check` to cover formatting, linting, type-checks, generated-interface drift, XML control attributes, and links, and `npm test` for the QUnit suite.

## License

[MIT](LICENSE)
