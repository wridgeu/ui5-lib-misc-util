<p align="center">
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
> Supported package baseline: OpenUI5 1.127.0. The baseline was chosen so that SAP theme CSS custom properties (`var(--sap*)`) ship natively in the Horizon themes without any bootstrap flag; the experimental `data-sap-ui-xx-css-variables` option was removed in 1.127.
> See [packages/lib/README.md](packages/lib/README.md#using-the-library-on-openui5-1120-1126) for how to consume the library on older OpenUI5 versions (1.120-1.126).

## Modules

| Module                    | Description                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dialog`                  | Component-scoped lifecycle manager for fragment-loaded `sap.m.Dialog` / `Popover` / `ResponsivePopover` with deferred event wiring, reuse vs destroy caching, and an optional abstract base for fragment-owned controllers.                                                                                                                                                                               |
| `messaging`               | Component-scoped message handler with `Toast` / `Box` / `Popover` display modes, HTTP status-to-category mapping, and routing of V2 and V4 `MessageProcessor` events into the global `MessageModel`. Strings only; the consumer owns i18n resolution.                                                                                                                                                     |
| `messageBoxSequencer`     | FIFO queue around `sap.m.MessageBox` so only one box is visible at a time. Companion repo [`ui5-msg-box-sequencer`](https://github.com/wridgeu/ui5-msg-box-sequencer) is the standalone origin sketch of the pattern.                                                                                                                                                                                     |
| `websocket`               | WebSocket transport with typed lifecycle events, exponential-backoff reconnection, optional PCP custom-header sends, and an opt-in action router for name-based dispatch. Companion repo [`ui5-websocket-demo`](https://github.com/wridgeu/ui5-websocket-demo) is a minimal getting-started sample (a rudimentary client with retry and PCP plus a tiny Node backend), not a mirror of the library's API. |
| `odata`                   | Promise-based wrapper around the OData V2 model's callback-based API (`read`, `create`, `update`, `remove`, `callFunction`) with deferred-group support. V2 only; V4's `ODataModel` is already promise-native.                                                                                                                                                                                            |
| `focus`                   | Controller-scoped focus helper for timing gaps UI5's built-in `FocusHandler` does not cover: last-call-wins queueing per tick, automatic deferral to the next render when the target is not yet focusable, and an optional explicit delay for environment timing (virtual keyboard, scanner HID, CSS transitions).                                                                                        |
| `scanner`                 | `sap.m.InputBase` subclass for barcode-scanner input. Turns the trailing Enter keystroke into a `submit` event, runs values through an optional parser, disables browser autocomplete by default, and optionally clears the field on submit.                                                                                                                                                              |
| `gridvis/cellgrid`        | CSS-Grid control for items placed by `column` / `row` with spans, rotation (0 / 90 / 180 / 270), drag-and-drop with position swap, `NearestFit` placement, and click-to-cell mapping.                                                                                                                                                                                                                     |
| `gridvis/basiccellgrid`   | Baseline sibling of `cellgrid` covering the CSS-Grid + drag-and-drop subset without rotation, swap-displacement animation, or `NearestFit` placement. Shares the sizing, DnD, and state-class contracts with `cellgrid`.                                                                                                                                                                                  |
| `gridvis/compartmentgrid` | Compartment-segmented grid for visualizing multi-compartment handling units. Configurable `startCorner`, single-select via `selectedKey`, consumer-defined state styling. Click-to-highlight plus programmatic selection; segments are not rearranged by the user.                                                                                                                                        |
| `gridvis/dynamicgrid`     | Row/column-positioned grid where the backend emits the topology verbatim and the engine adaptively redistributes per-row and per-column track space around absent cells, scoped by `fillDirection` / `fillScope` hints. Read-only at the control level; suits warehouse bins, server racks, parking bays, seating plans, lab trays.                                                                       |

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

```typescript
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

See [packages/lib/README.md](packages/lib/README.md) for full installation options, API documentation, and usage examples.

## Versioning and releases

Releases are produced by [release-please](https://github.com/googleapis/release-please) on every merge to `main`. The version stays in the `0.x.y` range until the API stabilizes:

- `feat:` commits bump the minor (`0.1.0` → `0.2.0`). **Minor bumps may introduce breaking changes**; consumers who cannot tolerate breakage at minor boundaries should pin a specific minor in their dependency range until `1.0.0`.
- `fix:` commits bump the patch (`0.1.0` → `0.1.1`). `refactor:`, `perf:`, and `docs:` commits show up in the changelog when another commit triggers a release, but do not bump the version on their own.
- Breaking changes flagged with `feat!:` / `fix!:` or a `BREAKING CHANGE:` footer surface as the `## ⚠ BREAKING CHANGES` block in `packages/lib/CHANGELOG.md`.

## Library Preload

The built library-preload ships all modules. This is a deliberate choice: these utilities are often used together, and a single dependency is simpler than one per module. For consumers who want only a subset, see the [Extraction Guide](docs/extraction-guide.md).

## Repository Structure

```text
ui5-lib-misc-util/
  packages/
    lib/          UI5 library (ui5.misc.util)
    demo-app/     Demo application consuming the library
```

## Development

### Prerequisites

- Node.js >= 22.18 (the demo app's `ui5-middleware-ws-mock` handlers under `wsmock/wsdata/` use native TypeScript stripping; the library's `test:fuzz` / `test:regen-snapshots` need >= 22.10)
- npm >= 10

### Install and run

```bash
npm install
npm start          # start demo app
npm run start:lib  # start library (QUnit test runner)
```

### Tests

```bash
npm test           # run QUnit tests via WDIO
```

The test runner pins a fixed Chrome-for-Testing version (`browserVersion` in `packages/lib/test/wdio-qunit.conf.ts`), so tests do not depend on the locally installed Chrome. On first run, WDIO downloads the matching browser + driver (~150 MB) into its cache; subsequent runs reuse it.

### Quality checks

```bash
npm run typecheck   # TypeScript type checking
npm run lint        # oxlint
npm run fmt:check   # oxfmt format check
npm run check       # fmt:check + lint + lint:ui5 + typecheck + verify:gen-interfaces + check:links
```

### Build

```bash
npm run build       # build the library
```

### Dependency audit

`npm audit` reports findings; `npm audit --omit=dev` reports none. The published library declares no runtime dependencies at all, so nothing in that report reaches a consumer: every finding sits in build and test tooling.

`npm audit fix` does not close them, and its suggestions are worth reading before acting on. For each direct dependency that carries a finding, the "fix" npm proposes is a **downgrade across a major**: `@sap-ux/preview-middleware` back to `0.23.9`, `@ui5/cli` to `2.14.20`, `@wdio/local-runner` to `8.14.6`. Taking any of those trades a dev-only advisory for years of missing fixes, and the preview-middleware one reintroduces the `ETARGET` resolution failure that the `1.x` bump was made to escape. npm marks them `isSemVerMajor`, so a plain `npm audit fix` correctly leaves them alone.

The rest are pinned out of reach rather than unfixed: `@ui5/cli` bundles its own `pacote` / `sigstore` / `@ui5/project` copies, which npm reports as "cannot be fixed automatically, check for updates to the @ui5/cli package", and `@wdio/utils` pins the `@puppeteer/browsers` that pulls `extract-zip`. Both clear when the upstream package ships, not from here.

Running `npm update` to refresh everything inside the declared ranges was measured and rejected: it rewrites roughly 3,400 lines of `package-lock.json` and closes one low-severity finding. Revisit when a direct dependency publishes a release that actually moves the count.

## Contributing

Issues and pull requests are welcome. Anything goes: bug reports, feature ideas, questions about the design, notes from extracting a module into another project, or "is this the right way to use X" kinds of questions. If it's on your mind, open an issue. For larger changes, a quick issue first to sketch the approach avoids wasted work.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (enforced via `commitlint`). Before submitting a PR, run `npm run check` to cover formatting, linting, type-checks, generated-interface drift, and links, and `npm test` for the QUnit suite.

## License

[MIT](LICENSE)
