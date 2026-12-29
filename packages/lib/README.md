<p align="center">
  <a href="https://www.npmjs.com/package/ui5-lib-misc-util"><img src="https://img.shields.io/npm/v/ui5-lib-misc-util.svg" alt="npm"></a>
  <a href="https://npmx.dev/package/ui5-lib-misc-util"><img src="https://img.shields.io/npm/v/ui5-lib-misc-util?label=npmx.dev&color=0a0a0a" alt="npmx"></a>
  <a href="https://wridgeu.github.io/ui5-lib-misc-util/"><img src="https://img.shields.io/badge/docs-SDK%20site-blue.svg" alt="SDK Documentation Site"></a>
  <a href="https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/README.md"><img src="https://img.shields.io/badge/docs-API%20reference-informational.svg" alt="API reference"></a>
  <a href="https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/README.md"><img src="https://img.shields.io/badge/docs-recipes-informational.svg" alt="Recipes"></a>
  <a href="https://github.com/wridgeu/ui5-lib-misc-util/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.127.0-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-misc-util</h1>

> Part of the [ui5-lib-misc-util](https://github.com/wridgeu/ui5-lib-misc-util#readme) monorepo.

Reusable UI5 utility patterns and spatial visualization controls (`spatial/*`) for OpenUI5 1.127+ freestyle applications, packaged as a single UI5 library (`ui5.misc.util`).

Full documentation, per-module API references, working recipes, and architecture deep dives live in the [GitHub Documentation Hub](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/README.md).

> **UI5 compatibility:** Supported package baseline is **OpenUI5 1.127.0**.
> The themed controls (`spatial/*`, `Barcode`, `ConfirmAction`) reference SAP theme CSS custom properties (`var(--sap*)`), which SAP themes ship natively on `:root` starting in 1.127. The library ships theme CSS for both the Horizon (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`) and Quartz (`sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`) families.
> For OpenUI5 1.120-1.126 consumption options, see [Using the library on OpenUI5 1.120-1.126](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/installation.md#using-the-library-on-openui5-1120-1126).

## Installation

```bash
npm install ui5-lib-misc-util
```

Declare the library in your app `manifest.json`:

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

Use Node.js 24 or newer. UI5 loads prebuilt files from `resources/ui5/misc/util/`. TypeScript reads `index.d.ts` and the declarations beside the JavaScript. For editor navigation to `src/`, use modern module resolution (`bundler`, `node16` or `nodenext`).

1. **Installed package + UI5 Tooling (default):** UI5 CLI 4 reads `.ui5/build-manifest.json` at the package root. JavaScript apps need no transpiler for this library. Add `builder.settings.includeDependency: [ui5.misc.util]` to copy it into your build.
2. **Local source checkout:** use the workspace library’s `ui5.yaml` and enable `transpileDependencies: true` in the app’s `ui5-tooling-transpile-middleware`.
3. **Static middleware escape hatch:** serve `ui5-lib-misc-util/resources/ui5/misc/util` directly via `ui5-middleware-servestatic`.

See [Installation & TypeScript Setup](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/installation.md) for `ui5.yaml` and bootstrap examples. If you include the prebuilt library, you can [omit declarations and maps from the deployment archive](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/installation.md#keeping-production-deployments-small) while retaining editor navigation.

## TypeScript

Merge the entries for your UI5 distribution into `compilerOptions.types` in `tsconfig.json`. Keep any other types your app needs. Choose one UI5 distribution.

**OpenUI5**

```json
{
	"compilerOptions": {
		"types": ["@openui5/types", "jquery", "qunit", "ui5-lib-misc-util"]
	}
}
```

**SAPUI5**

```json
{
	"compilerOptions": {
		"types": ["@sapui5/types", "jquery", "qunit", "three", "ui5-lib-misc-util"]
	}
}
```

An explicit `types` list must include the globals that UI5 declarations reference when `skipLibCheck` is false. Both distributions use jQuery and QUnit. SAPUI5 also uses Three.js in `sap.ui.vk`. These entries load types only.

## Quick Start

A scanner field that submits on <kbd>Enter</kbd>, clears itself, and takes focus back after each scan:

```xml
<mvc:View controllerName="my.app.controller.Scan"
	xmlns:mvc="sap.ui.core.mvc" xmlns:scanner="ui5.misc.util.scanner">
	<scanner:ScannerInput id="scanInput" clearOnSubmit="true" submit=".onScan" />
</mvc:View>
```

```ts
import MessageToast from "sap/m/MessageToast";
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";

/** @namespace my.app.controller */
export default class Scan extends Controller {
	private focusHandler!: FocusHandler;

	public onInit(): void {
		this.focusHandler = new FocusHandler(this.getView() as View);
		// Defers until scanInput is rendered and focusable.
		this.focusHandler.set("scanInput");
	}

	public onScan(event: ScannerInput$SubmitEvent): void {
		MessageToast.show(`Scanned ${event.getParameter("value")}`);
		// Queues focus to end-of-tick (handy after async work or from a dialog's afterClose).
		this.focusHandler.set("scanInput");
	}

	public onExit(): void {
		this.focusHandler.destroy();
	}
}
```

The [scanner workflow recipe](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/scanner.md#recipe-scanner-workflow-scan-odata-read-dialog-refocus) extends this into a scan-to-confirm loop: OData read, detail dialog, ETag-guarded write, and error handling.

## Included Modules and Controls

### Utility Modules

Use the library directly or [extract individual utilities](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/extraction-guide.md). When copying `focus`, include `event/addEventDelegateOnce.ts`.

| Module                | API Reference                                                                                       | Recipes                                                                                                 | Summary                                                                                                                          |
| :-------------------- | :-------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------- |
| `dialog`              | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/dialog.md)                | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/dialog.md)                | Component-scoped `Dialog` / `Popover` / `ResponsivePopover` lifecycle, caching, deferred events, inline content mode             |
| `barcode`             | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/barcode.md)               | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/barcode.md)               | Headless `BarcodeGenerator` (SVG, Base64 PNG, Canvas, Blob), pluggable `BarcodeEncoder` / `BwipJsEncoder`, and `Barcode` control |
| `messaging`           | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/messaging.md)             | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/messaging.md)             | `Toast` / `Box` / `Popover` facade, HTTP categorization, OData V2/V4 `MessageProcessor` routing                                  |
| `messageBoxSequencer` | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/message-box-sequencer.md) | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/message-box-sequencer.md) | FIFO queue around `sap.m.MessageBox`                                                                                             |
| `websocket`           | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/websocket.md)             | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/websocket.md)             | Layered WebSocket transport (`WebSocketService`, exponential-backoff reconnection, PCP headers) + opt-in `WebSocketActionRouter` |
| `odata`               | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/odata.md)                 | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/odata.md)                 | Promise-based `ODataV2ModelPromisifier` & `ODataV4ModelHelper` with optional Standard Schema `parse`                             |
| `event`               | [One-shot delegates](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/event.md)  | —                                                                                                       | Cancellable rendering, browser and keyboard delegates                                                                            |
| `focus`               | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/focus.md)                 | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/focus.md)                 | Controller-scoped focus queueing, post-render deferral, and explicit delay                                                       |
| `actions`             | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/actions.md)               | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/actions.md)               | Derived action availability (`ActionState`), optional `StateMachine`, and `ConfirmAction` (Slide/Hold)                           |
| `scanner`             | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/scanner.md)               | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/scanner.md)               | `ScannerInput` (`sap.m.InputBase` subclass) + composable parser utilities                                                        |
| `feedback`            | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/modules/feedback.md)              | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/feedback.md)              | Headless Web Audio API operator feedback (`AudioFeedback`) with synthesized warehouse earcons and `AudioBuffer` playback         |

### `spatial` Controls

Start with [Choosing a `spatial` control](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/README.md) and [Shared Contracts](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md).

| Control           | API Reference                                                                                  | Recipes                                                                                                   | Summary                                                                                                                                                                      |
| :---------------- | :--------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CellGrid`        | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/cellgrid.md)        | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/gridvis-cellgrid.md)        | CSS-Grid with spans, rotation (0/90/180/270), DnD, swap-displacement, `NearestFit`, nesting, resize                                                                          |
| `BasicCellGrid`   | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/basiccellgrid.md)   | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/gridvis-basiccellgrid.md)   | Baseline CSS-Grid + DnD without rotation, nesting, or resize                                                                                                                 |
| `CompartmentGrid` | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/compartmentgrid.md) | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/gridvis-compartmentgrid.md) | Multi-compartment handling units (totes, divided bins) with `startCorner` and click/programmatic selection                                                                   |
| `DynamicGrid`     | [API](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/dynamicgrid.md)     | [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/gridvis-dynamicgrid.md)     | Backend-emitted grid topology with Adaptive Track Redistribution via [`GridEngine`](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/architecture/grid-engine.md) |

#### `spatial/stack` (2D/3D Palletization)

See the [`spatial/stack` API Guide](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/stackvis.md), [Recipes](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/stackvis.md), [Customization](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/recipes/stackvis-customization.md), and [Shared Contracts](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md).

| Control              | Summary                                                                                                        |
| :------------------- | :------------------------------------------------------------------------------------------------------------- |
| `StackViewBase`      | Abstract base control for composable 2D/3D stacking views with synced selection, layer focus, and a11y         |
| `StackIsoView`       | Isometric 3D stack view with 90° rotation, pallet deck chrome, max-height envelope, and extensible shape hooks |
| `StackElevationView` | Orthographic 2D side elevation and keyboard/pointer-accessible layer stepper                                   |
| `StackLayerView`     | Orthographic 2D top-down layer slice with dashed lower-layer support underlay                                  |

## Further Documentation

- [Documentation Hub](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/README.md)
- [Changelog](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/packages/lib/CHANGELOG.md)
- [Agent Skill (`SKILL.md`)](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/skills/ui5-lib-misc-util/SKILL.md) · [`llms.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms.txt) · [`llms-full.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms-full.txt)
- [Troubleshooting](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/troubleshooting.md)
- [Validation, Typing & Out-of-Scope Features](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/boundaries-and-scope.md)
- [Extraction Guide & UI5 API Compatibility](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/getting-started/extraction-guide.md)
- [Architecture & Engine Internals](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/architecture/grid-engine.md)
- [Derived Action State Pattern](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/patterns/derived-action-state.md)

## License

[MIT](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/LICENSE)
