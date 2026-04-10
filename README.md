<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.120.0-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-misc-util</h1>

A collection of reusable UI5 utility patterns for OpenUI5 1.120+ applications, packaged as a single library.

These are solutions to problems commonly encountered in UI5 application development. They were individually developed and battle-tested across projects before being consolidated here. While consumable as a library dependency, this project is equally a reference implementation -- developers are encouraged to extract individual modules into their own applications or libraries as needed.

> [!IMPORTANT]
> **UI5 compatibility**
> Supported package baseline: OpenUI5 1.120.0.
> Uses `Lib.init()` (1.118), `Messaging` API (1.118), `Element.getElementById()` (1.119), `Element.getActiveElement()` (1.119), `DataType.registerEnum()` (1.120).

## Modules

| Module                | Description                                                                                                                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dialog`              | Fragment-based overlay lifecycle management (Dialog, Popover, ResponsivePopover) with deferred event handling, controller extension/abstract base class, caching, and namespace resolution                                                                                |
| `messaging`           | Centralized, component-scoped message handling with i18n support, display mode control (Toast/Box/Popover), HTTP error categorization, and global MessageModel integration                                                                                                |
| `messageBoxSequencer` | Sequential MessageBox display with FIFO queue -- ensures one MessageBox at a time. See also [ui5-msg-box-sequencer](https://github.com/wridgeu/ui5-msg-box-sequencer) for the standalone example                                                                          |
| `websocket`           | WebSocket communication service with EventProvider-based eventing, custom message parsers, dynamic action registry, and exponential backoff reconnection. See also [ui5-websocket-demo](https://github.com/wridgeu/ui5-websocket-demo) for a full-stack demo with backend |
| `odata`               | Promise-based wrapper for OData V2 model (read, create, update, remove, callFunction) with deferred group support                                                                                                                                                         |
| `focus`               | Focus management for timing gaps where UI5's built-in FocusHandler cannot yet target the control: async fragment loading, cached view re-navigation, and dialog content rendered after attachment                                                                         |
| `gridvis/tablar`      | CSS Grid control for visualizing items on a grid with cell spanning, rotation, drag-and-drop, and click mapping. Prominently used in EWM scenarios for visualizing handling units on storage trays/shelves                                                                |
| `gridvis/binvis`      | Configurable NxM CSS Grid segment container with start corner, fill order (spiral/row), and consumer-defined state styling. Prominently used in EWM scenarios for visualizing storage bin compartments                                                                    |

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

The built library-preload ships all modules. This is a deliberate choice -- these utilities are often used together, and a single dependency is simpler than six. For consumers who want only a subset, see the [Extraction Guide](packages/lib/README.md#extraction-guide) in the library README.

## Repository Structure

```
ui5-lib-misc-util/
  packages/
    lib/          UI5 library (ui5.misc.util)
    demo-app/     Demo application consuming the library
```

## Development

### Prerequisites

- Node.js >= 22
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

### Quality checks

```bash
npm run typecheck   # TypeScript type checking
npm run lint        # oxlint
npm run fmt:check   # oxfmt format check
npm run check       # all of the above
```

### Build

```bash
npm run build       # build the library
```

## Contributing

Feel free to open issues or pull requests.

## License

[MIT](LICENSE)
