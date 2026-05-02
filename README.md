<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.127.0-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-misc-util</h1>

A collection of reusable UI5 utility patterns for OpenUI5 1.127+ applications, packaged as a single library.

These are solutions to problems commonly encountered in UI5 **freestyle** application development. Most of the time with a focus on warehousing (EWM). They were individually developed and battle-tested across projects before being consolidated here. The project is consumable as a library dependency, but it is equally a reference implementation: developers are encouraged to extract individual modules into their own applications or libraries as needed.

> [!NOTE]
> Much of this repository was authored hands-off, through speech-to-text dictation paired with AI coding assistance, during post-surgery recovery with only one hand. That said, the majority of the implementations and ideas are grounded in pre-existing, code and designs that was ported, refactored, and hardened. It was partially "vibe-coded". That being said, there can be hallucinations I missed or simple consumption side bugs - no software is perfect. Feel free reporting them or opening up a PR and fix them directly!
>
> Consumption mental model of custom controls and data binding: as this was mostly implemented without an SAP system at the time, it could very well be that some data models, consumption DX or mental models do not properly fit. At best it'll be refactored over time. But feel free to open up an issue or pull request yourself.
>
> Lastly: It is hard - if not impossible - to make some of these controls truly "universally reusable". As customer requirements and system differ vastly. In those cases maybe it can at least serve as starting point for your own custom control.

> [!IMPORTANT]
> **UI5 compatibility**
>
> Supported package baseline: OpenUI5 1.127.0. The baseline was chosen so that SAP theme CSS custom properties (`var(--sap*)`) ship natively in the Horizon and Quartz themes without any bootstrap flag; the experimental `data-sap-ui-xx-css-variables` option was removed in 1.127.
> See [packages/lib/README.md](packages/lib/README.md#state-styling) for how to consume the library on older OpenUI5 versions (1.120-1.126).

## Modules

| Module                   | Description                                                                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dialog`                 | Fragment-based overlay lifecycle management (Dialog, Popover, ResponsivePopover) with deferred event handling, controller extension/abstract base class, caching, and namespace resolution                                                                                      |
| `messaging`              | Centralized, component-scoped message handling with i18n support, display mode control (Toast/Box/Popover), HTTP error categorization, and global MessageModel integration                                                                                                      |
| `messageBoxSequencer`    | Sequential MessageBox display with a FIFO queue, ensuring only one MessageBox is visible at a time. See also [ui5-msg-box-sequencer](https://github.com/wridgeu/ui5-msg-box-sequencer) for the standalone example                                                               |
| `websocket`              | WebSocket communication service with EventProvider-based eventing, custom message parsers, dynamic action registry, and exponential backoff reconnection. See also [ui5-websocket-demo](https://github.com/wridgeu/ui5-websocket-demo) for a full-stack demo with backend       |
| `odata`                  | Promise-based wrapper for OData V2 model (read, create, update, remove, callFunction) with deferred group support                                                                                                                                                               |
| `focus`                  | Focus management for timing gaps where UI5's built-in FocusHandler cannot yet target the control: async fragment loading, cached view re-navigation, and dialog content rendered after attachment                                                                               |
| `scanner`                | Generic `sap.m.InputBase` subclass for barcode-scanner-driven input. Pluggable parser callback for domain normalization, optional clear-on-submit, browser autocomplete toggle, `submit` event with pre- and post-parse values.                                                 |
| `gridvis/advancedtablar` | CSS Grid control for visualizing items on a grid with cell spanning, rotation, drag-and-drop, and click mapping. Prominently used in EWM scenarios for visualizing handling units on storage trays/shelves                                                                      |
| `gridvis/tablar`         | Simplified sibling of `advancedtablar` for consumers who want CSS Grid + drag-and-drop without rotation, swap-displacement animation, or `NearestFit` placement. Shares the drag-and-drop semantics, container sizing contract, and state-class contract with `advancedtablar`. |
| `gridvis/tote`           | NxM CSS Grid segment container with configurable start corner for visualizing compartmentalized handling units. Consumer-defined state styling; single-select via `selectedKey`. Prominently used in EWM scenarios for visualizing multi-compartment tote contents              |
| `gridvis/dynamicgrid`    | Row/column grid with adaptive per-row/per-column track redistribution when cells are absent. Items carry `fillDirection` / `fillScope` hints; backend emits the grid shape verbatim. Fits warehouse bins, server racks, parking bays, seating plans, lab trays                  |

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
}
```

See [packages/lib/README.md](packages/lib/README.md) for full installation options, API documentation, and usage examples.

## Library Preload

The built library-preload ships all modules. This is a deliberate choice: these utilities are often used together, and a single dependency is simpler than six. For consumers who want only a subset, see the [Extraction Guide](docs/extraction-guide.md).

## Repository Structure

```text
ui5-lib-misc-util/
  packages/
    lib/          UI5 library (ui5.misc.util)
    demo-app/     Demo application consuming the library
```

## Development

### Prerequisites

- Node.js >= 22 (the demo app requires >= 22.18 for Node's native TypeScript stripping used by `wsmock/`)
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

The test runner pins Chrome to the `stable` channel via Chrome-for-Testing, so tests do not depend on the locally installed Chrome. On first run, WDIO downloads the matching browser + driver (~150 MB) into its cache; subsequent runs reuse it.

### Quality checks

```bash
npm run typecheck   # TypeScript type checking
npm run lint        # oxlint
npm run fmt:check   # oxfmt format check
npm run check       # fmt:check + lint + lint:ui5 + typecheck + check:links
```

### Build

```bash
npm run build       # build the library
```

## Contributing

Issues and pull requests are welcome. Anything goes: bug reports, feature ideas, questions about the design, notes from extracting a module into another project, or "is this the right way to use X" kinds of questions. If it's on your mind, open an issue. For larger changes, a quick issue first to sketch the approach avoids wasted work.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (enforced via `commitlint`). Before submitting a PR, run `npm run check` to cover formatting, linting, and type-checks, and `npm test` for the QUnit suite.

## License

[MIT](LICENSE)
