<p align="center">
  <a href="https://www.npmjs.com/package/ui5-lib-misc-util"><img src="https://img.shields.io/npm/v/ui5-lib-misc-util.svg" alt="npm"></a>
  <a href="https://npmx.dev/package/ui5-lib-misc-util"><img src="https://img.shields.io/npm/v/ui5-lib-misc-util?label=npmx.dev&color=0a0a0a" alt="npmx"></a>
  <a href="https://wridgeu.github.io/ui5-lib-misc-util/"><img src="https://img.shields.io/badge/docs-SDK%20site-blue.svg" alt="SDK Documentation Site"></a>
  <a href="docs/README.md"><img src="https://img.shields.io/badge/docs-API%20reference-informational.svg" alt="API reference"></a>
  <a href="docs/recipes/README.md"><img src="https://img.shields.io/badge/docs-recipes-informational.svg" alt="Recipes"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.127.0-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-misc-util</h1>

A collection of reusable UI5 utility patterns for OpenUI5 1.127+ applications, packaged as a single library.

These utilities solve common problems in UI5 **freestyle** applications, mostly in warehousing (EWM). Years of production use shaped these patterns before consolidation here (see the note below for caveats). You can consume this project as a library dependency or use it as a reference implementation. Extract individual modules into your own applications or libraries as needed.

> [!NOTE]
> I authored much of this repository hands-off with speech-to-text dictation and AI coding assistance during one-handed post-surgery recovery. Most implementations and ideas come from existing code and designs that I ported, refactored, and hardened. Parts of it were "vibe-coded". Missed hallucinations or consumption-side bugs can still exist because no software is perfect. Report issues or open a pull request to fix them directly.
>
> I built most custom controls and data bindings without an SAP system. Some data models, consumption ergonomics, or mental models may not fit cleanly and may change over time. Open an issue or pull request with feedback.
>
> Finally, customer requirements and SAP systems vary widely, so making every control universally reusable is hard. In those cases, use these controls as a starting point for your own custom control.

> [!IMPORTANT]
> **UI5 compatibility**
>
> Supported package baseline: OpenUI5 1.127.0. Starting in 1.127, the Horizon and Quartz themes ship SAP theme CSS custom properties (`var(--sap*)`) natively without a bootstrap flag. OpenUI5 1.127 also removed the experimental `data-sap-ui-xx-css-variables` option.
> See [Installation & OpenUI5 1.120-1.126](docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126) for how to consume the library on older OpenUI5 versions (1.120-1.126).

## Documentation

Start at the **[Documentation Hub](docs/README.md)**, or jump directly to the layer you need:

| Document                                                          | Audience                     | What it covers                                                                                                                                                                                                                                                                                                                                 |
| :---------------------------------------------------------------- | :--------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **[Documentation Hub](docs/README.md)**                           | Everyone                     | Full map across Getting Started, Recipes, API Reference, Controls, and Architecture                                                                                                                                                                                                                                                            |
| [Installation & TypeScript](docs/getting-started/installation.md) | App developers               | All 3 UI5 consumption modes, TypeScript setup, OpenUI5 1.120-1.126                                                                                                                                                                                                                                                                             |
| [Recipes](docs/recipes/README.md)                                 | App developers               | Working snippets lifted from the [demo app](packages/demo-app/README.md), one guide per module/control, plus consumer gotchas                                                                                                                                                                                                                  |
| [Spatial Controls (`spatial/*`)](docs/controls/README.md)         | App developers & integrators | Choosing between the grid and palletization controls, vocabulary mapping, shared contracts, per-control APIs                                                                                                                                                                                                                                   |
| [Architecture & Internals](docs/architecture/grid-engine.md)      | Maintainers & integrators    | Deep dives: [`GridEngine` ATR](docs/architecture/grid-engine.md), [`CellGrid` Mechanics](docs/architecture/cellgrid-mechanics.md), [`spatial/stack` Projection](docs/architecture/stack-projection.md), [Messaging Pipeline](docs/architecture/messaging-pipeline.md), [UI5 Library Conventions](docs/architecture/ui5-library-conventions.md) |
| [Extraction Guide](docs/getting-started/extraction-guide.md)      | Standalone extractors        | Lifting a single module into your own app or library, and the UI5 API compatibility table                                                                                                                                                                                                                                                      |
| [Changelog](packages/lib/CHANGELOG.md)                            | Everyone                     | Release notes and breaking-change notices for published versions                                                                                                                                                                                                                                                                               |
| [Agent Skill (`SKILL.md`)](skills/ui5-lib-misc-util/SKILL.md)     | Coding agents & LLMs         | Reusable skill for installing, choosing modules/controls, and extracting utilities; pair with [`llms.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms.txt) / [`llms-full.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms-full.txt)                                                                                                |
| [npm Package Page](packages/lib/README.md)                        | npm visitors                 | Concise library landing page published to npmjs.com                                                                                                                                                                                                                                                                                            |

## Modules

For the `spatial` controls (2D grids and 2D/3D palletization), start with [Spatial Controls](docs/controls/README.md).

| Module                                                         | Recipes                                                                                       | Description                                                                                                                                                                                                                                                                                                                                                                                                       |
| :------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`dialog`](docs/modules/dialog.md)                             | [Recipes](docs/recipes/dialog.md)                                                             | Component-scoped lifecycle manager for fragment-loaded `sap.m.Dialog`, `Popover`, and `ResponsivePopover` controls. Supports deferred event wiring, reuse or destroy caching, inline content mode, and an optional base for fragment-owned controllers.                                                                                                                                                           |
| [`messaging`](docs/modules/messaging.md)                       | [Recipes](docs/recipes/messaging.md)                                                          | Component-scoped message handler with `Toast`, `Box`, and `Popover` display modes. Maps HTTP statuses to categories and routes V2 and V4 `MessageProcessor` events into the global `MessageModel`. Accepts strings only. The consumer owns i18n resolution.                                                                                                                                                       |
| [`messageBoxSequencer`](docs/modules/message-box-sequencer.md) | [Recipes](docs/recipes/message-box-sequencer.md)                                              | FIFO queue around `sap.m.MessageBox` so only one box is visible at a time. Companion repo [`ui5-msg-box-sequencer`](https://github.com/wridgeu/ui5-msg-box-sequencer) is the standalone origin sketch of the pattern.                                                                                                                                                                                             |
| [`websocket`](docs/modules/websocket.md)                       | [Recipes](docs/recipes/websocket.md)                                                          | WebSocket transport with typed lifecycle events, exponential-backoff reconnection, optional PCP custom-header sends, and an opt-in action router for name-based dispatch. Companion repo [`ui5-websocket-demo`](https://github.com/wridgeu/ui5-websocket-demo) is a minimal sample, not a mirror of this API.                                                                                                     |
| [`odata`](docs/modules/odata.md)                               | [Recipes](docs/recipes/odata.md)                                                              | Promise-based wrapper around the OData V2 model's callback API (`read`, `create`, `update`, `remove`, `callFunction`) with deferred-group support. Also provides a V4 helper for one-shot reads, bound and unbound operations, and `$batch` submission with per-call failure aggregation. Both accept an optional `parse` step to validate and type results.                                                      |
| [`event`](docs/modules/event.md)                               | —                                                                                             | Run a callback once on a UI5 rendering hook, browser event or keyboard shortcut. Cancel pending callbacks on controller exit.                                                                                                                                                                                                                                                                                     |
| [`focus`](docs/modules/focus.md)                               | [Recipes](docs/recipes/focus.md)                                                              | Controller-scoped focus helper for timing gaps that UI5's built-in `FocusHandler` does not cover. Provides last-call-wins queueing per tick, deferral to the next render when a target is not yet focusable, and an optional explicit delay for virtual keyboards, scanner HID, or CSS transitions.                                                                                                               |
| [`actions`](docs/modules/actions.md)                           | [Recipes](docs/recipes/actions.md)                                                            | Controller-scoped action availability (`ActionState`), optional `StateMachine`, and the `ConfirmAction` Slide/Hold confirmation control for irreversible warehouse actions without modal dialogs. See [Derived Action State](docs/patterns/derived-action-state.md).                                                                                                                                              |
| [`scanner`](docs/modules/scanner.md)                           | [Recipes](docs/recipes/scanner.md)                                                            | `sap.m.InputBase` subclass for barcode-scanner input. Turns the trailing Enter keystroke into a `submit` event and runs values through an optional parser. Disables browser autocomplete by default and optionally clears the field on submit.                                                                                                                                                                    |
| [`barcode`](docs/modules/barcode.md)                           | [Recipes](docs/recipes/barcode.md)                                                            | Headless `BarcodeGenerator` (SVG, PNG Base64, Canvas, Blob) with pluggable `BarcodeEncoder` routing and a default `BwipJsEncoder` via optional `bwip-js` peer dependency. Also includes an atomic `Barcode` UI5 control with scannable light-surface defaults across SAP themes.                                                                                                                                  |
| [`feedback`](docs/modules/feedback.md)                         | [Recipes](docs/recipes/feedback.md)                                                           | Component-scoped, headless Web Audio API operator feedback (`AudioFeedback`). Synthesizes zero-dependency warehouse earcons (`success`, `error`, `warning`, `complete`) and plays custom `ToneStep[]` sequences or pre-decoded `AudioBuffer` assets with monophonic rapid-scan preemption and FLP-safe teardown.                                                                                                  |
| [`spatial/cellgrid`](docs/controls/cellgrid.md)                | [Recipes](docs/recipes/gridvis-cellgrid.md)                                                   | `CellGrid` places items by `column` and `row` with spans and rotation (0, 90, 180, 270). Supports drag-and-drop, two-tap touch move with position swap, `NearestFit` placement, pointer and keyboard nesting, resize, `selectedKey` highlight, and click-to-cell mapping. Models trays, shelf boards, and rack levels.                                                                                            |
| [`spatial/basiccellgrid`](docs/controls/basiccellgrid.md)      | [Recipes](docs/recipes/gridvis-basiccellgrid.md)                                              | `BasicCellGrid` supports placement and drag-and-drop with the same sizing and state classes as `CellGrid`. Use `CellGrid` for rotation, swap animations or `NearestFit` placement.                                                                                                                                                                                                                                |
| [`spatial/compartmentgrid`](docs/controls/compartmentgrid.md)  | [Recipes](docs/recipes/gridvis-compartmentgrid.md)                                            | `CompartmentGrid` displays handling units with several compartments, such as totes and divided bins. Supports configurable `startCorner`, single-select via `selectedKey`, and consumer-defined state styling. Supports click-to-highlight and programmatic selection. Users cannot rearrange compartments.                                                                                                       |
| [`spatial/dynamicgrid`](docs/controls/dynamicgrid.md)          | [Recipes](docs/recipes/gridvis-dynamicgrid.md)                                                | `DynamicGrid` places each item in a row and column chosen by the backend. [`GridEngine`](docs/architecture/grid-engine.md) adaptively redistributes per-row and per-column track space around absent cells using `fillDirection` and `fillScope` hints, with in-place `selectedKey` highlighting. Read-only at the control level. Suits warehouse bins, server racks, parking bays, seating plans, and lab trays. |
| [`spatial/stack`](docs/controls/stackvis.md)                   | [Recipes](docs/recipes/stackvis.md) · [Customization](docs/recipes/stackvis-customization.md) | Composable 2D/3D load-carrier and palletization controls (`StackIsoView`, `StackElevationView`, `StackLayerView`, `StackViewBase`, `StackItem`) synced via two-way bindings (`selectedKey`, `activeLayer`, `orientation`), with height/volume/weight metrics and extensible load carrier & shape registries.                                                                                                      |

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

The built library-preload ships all modules. This choice is deliberate because apps often use these utilities together, and one dependency is simpler than one per module. If you need only a subset, see the [Extraction Guide](docs/getting-started/extraction-guide.md).

## Versioning and releases

[release-please](https://github.com/googleapis/release-please) produces releases on every merge to `main`. The version stays in the `0.x.y` range until the API stabilizes:

- `feat:` commits bump the minor (`0.1.0` → `0.2.0`). **Minor bumps may introduce breaking changes.** Pin a specific minor version until `1.0.0` if your app cannot tolerate breaking changes at minor boundaries.
- `fix:` commits bump the patch (`0.1.0` → `0.1.1`). `refactor:` and `perf:` commits appear in the changelog when another commit triggers a release, but they do not bump the version alone. `docs:`, `chore:`, `test:`, `ci:`, and `style:` commits stay hidden from the changelog.
- Breaking changes flagged with `feat!:` or `fix!:`, or with a `BREAKING CHANGE:` footer, appear under `## ⚠ BREAKING CHANGES` in `packages/lib/CHANGELOG.md` when release-please cuts a release.

## Development

### Repository structure

```text
ui5-lib-misc-util/
  docs/             Structured documentation (getting started, modules, controls, architecture, recipes, patterns, archive)
  packages/
    lib/            UI5 library (ui5.misc.util)
    demo-app/       Demo application consuming the library
  scripts/          Link checker, docs extraction/validation, interface verification, Playwright QUnit & E2E suites
  site/             VitePress documentation site (API reference, guides, live samples, migration)
```

### Prerequisites

- Node.js 24.15 or later in the 24.x line, or Node.js 26 or newer
- npm >= 10 (npm >= 11.12 to enforce `allowScripts` and run `npm install-scripts ls`)

### Install and run

```bash
npm install        # installs all workspaces and configures Git hooks (.githooks via core.hooksPath)
npm start          # standalone demo on port 8080
npm run start:flp  # SAPUI5 launchpad sandbox on port 8081
npm run start:lib  # start library (QUnit test runner)
npm run dev:docs   # extract API model and start VitePress docs site
```

The root `allowScripts` policy pins esbuild’s platform binary checks and the protobufjs version check to the reviewed lockfile versions. UI5 extensions are already registered in the checked-in YAML. The demo uses no Zowe keyring, and the macOS `fsevents` archive ships its native binary prebuilt. Neither needs an install script.

When updating dependencies, run `npm install-scripts ls` (requires npm >= 11.12) and review new scripts before approving them. `npm run check` also checks the lockfile for dependencies that only install on other platforms.

### Tests

```bash
npm test                       # all browser suites
npm test -- --project lib demo # library and demo QUnit
npm test -- --project "e2e*"   # standalone and launchpad E2E
```

Browser tests run in Playwright's pinned headless Chromium. Run `npx playwright install chromium` once on a fresh machine. Filter QUnit modules with `UI5_TEST_FILTER` using comma-separated substrings (for example, `UI5_TEST_FILTER=ScannerInput npm run test:qunit`).

The [mutation targets](packages/lib/stryker.config.json) cover layout, scanner and barcode helpers. Their property and mutation tests run directly under Node.

```bash
npm run test:property  # fast-check property tests for spatial, scanner, and barcode helpers

cd packages/lib
npm run test:engine    # GridEngine, cell grid and stack helpers, and scanner parsers under Node
npm run test:mutation  # Stryker on pure math/helper modules; report in reports/mutation/mutation.html
```

Run `test:mutation` manually. The Node runner resolves UI5 imports through [its preload](packages/lib/test/fuzz/register.mjs). The Node grid helper suites use a [geometry fixture](packages/lib/test/fuzz/grid-item.ts) in place of UI5 items. The same suites also run against real items in Playwright. The sandbox omits `tsconfig.json` because Stryker 10 tries to rewrite it with a compiler API removed in TypeScript 7. The regular `npm run check` still type-checks the library and tests.

### Quality checks

The repository uses TypeScript 7.1 for type checking, declaration emit, and compiler API tooling. The [tooling conventions](docs/architecture/ui5-library-conventions.md#7-typescript-tooling) explain the JavaScript checks and Vue integration. For application requirements, see [Installation & TypeScript](docs/getting-started/installation.md).

```bash
npm run typecheck   # library, demo, tests, mock handlers, all scripts, and Vue site
npm run lint        # oxlint
npm run fmt:check   # oxfmt format check
npm run check:xml-controls # validate ui5.misc.util.* XML control attributes against metadata
npm run check              # run all quality checks, tooling tests and property tests
```

### Build

```bash
npm run build          # build the library and type-check the emitted declarations
npm run test:consumer  # install and type-check the built npm tarball in isolated projects
npm run build:docs     # extract API model, build static demo bundle, and build VitePress docs site
```

Run `npm run test:consumer` after `npm run build`. It checks the library's minimum OpenUI5 typings and a pinned newer release of both OpenUI5 and SAPUI5. For each version, it asks the TypeScript language server for Go to Definition on three calls and verifies the exact source locations against the installed declaration maps. It also builds a JavaScript app without a transpiler and type-checks the demo against the installed package without the workspace source alias. npm needs registry access unless the dependencies are cached.

To create a tarball after building, run `npm pack ./packages/lib/dist`. This directory contains the publishable package, including its UI5 build manifest. The workspace library stays on source files throughout packing.

### Dependency audit

Run `npm audit --omit=dev` to check production dependencies and `npm audit` to include build and test tooling. The library's only production dependency, `@standard-schema/spec`, provides types and loads no runtime code.

## Contributing

Issues and pull requests are welcome. You can submit bug reports, feature ideas, design questions, extraction notes, or usage questions. If something is on your mind, open an issue. For larger changes, open a short issue first to sketch the approach and avoid wasted work.

Git hooks in `.githooks/` are configured automatically by `npm install` via `core.hooksPath` (`pre-commit` runs `lint-staged` and `npm run typecheck`; `commit-msg` enforces [Conventional Commits](https://www.conventionalcommits.org/) via `commitlint`). Before submitting a pull request, run `npm run check` (formatting, linting, types, generated interfaces, XML control attributes, and links) and `npm test` (QUnit and E2E suites).

## License

[MIT](LICENSE)
