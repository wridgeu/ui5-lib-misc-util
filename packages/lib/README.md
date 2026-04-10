<p align="center">
  <a href="https://www.npmjs.com/package/ui5-lib-misc-util"><img src="https://img.shields.io/npm/v/ui5-lib-misc-util.svg" alt="npm"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.120.0-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-misc-util</h1>

> Part of the [ui5-lib-misc-util](../../README.md) monorepo.

Reusable UI5 utility patterns for OpenUI5 1.120+ applications, packaged as a single library (`ui5.misc.util`).

> [!IMPORTANT]
> **UI5 compatibility**
> Supported package baseline: OpenUI5 1.120.0.
> Lowest implementation floor: UI5 1.120, because the library uses `DataType.registerEnum()` from 1.120.
> `Lib.init()` is available from 1.118, so it does not raise the floor.

## Table of Contents

- [Installation](#installation)
- [TypeScript](#typescript)
- [Modules](#modules)
- [Extraction Guide](#extraction-guide)
- [API Compatibility Reference](#api-compatibility-reference)
- [License](#license)

## Installation

Install from npm:

```bash
npm install ui5-lib-misc-util
```

The package ships:

- the UI5 source project (`src/`, `ui5.yaml`) for source-first development
- the prebuilt distributable under `dist/resources/ui5/misc/util/`
- build metadata under `dist/.ui5/build-manifest.json`

That gives you 3 supported consumption modes. No project shim is required.

Before choosing a mode, declare the library in your app `manifest.json`:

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

### 1. Installed package + UI5 Tooling (default)

Recommended for published/runtime usage.

Install the package, keep the library in `manifest.json`, and let UI5 Tooling resolve it from `node_modules`.

```bash
npm install ui5-lib-misc-util
```

If your app build should copy the library resources into the app `dist/`, add the UI5 project name to `builder.settings.includeDependency`:

```yaml
builder:
    settings:
        includeDependency:
            - ui5.misc.util
```

Notes:

- Use the UI5 project name `ui5.misc.util` here, not the npm package name `ui5-lib-misc-util`.
- `includeDependency` is a build concern. `ui5 serve` can resolve the installed UI5 dependency without it.
- The packaged build manifest exists so the distributable can be reused as a build result in dist-based setups instead of always rebuilding from source.

If you deploy the built app to a plain static server while bootstrapping UI5 from CDN, also map the library namespace to the copied `resources/` folder:

```html
<script
	id="sap-ui-bootstrap"
	src="https://sdk.openui5.org/resources/sap-ui-core.js"
	data-sap-ui-resource-roots='{
    "my.app": "./",
    "ui5.misc.util": "./resources/ui5/misc/util/"
  }'
	data-sap-ui-on-init="module:sap/ui/core/ComponentSupport"
	data-sap-ui-async="true"
></script>
```

### 2. Source package + UI5 Tooling transpilation

Recommended for monorepos and local development when you want to work against the library source instead of the prebuilt distributable.

Enable dependency transpilation in both the build task and dev server middleware:

```yaml
builder:
    customTasks:
        - name: ui5-tooling-transpile-task
          afterTask: replaceVersion
          configuration:
              transpileDependencies: true
              transformTypeScript:
                  allowDeclareFields: true
server:
    customMiddleware:
        - name: ui5-tooling-transpile-middleware
          afterMiddleware: compression
          configuration:
              transpileDependencies: true
              transformTypeScript:
                  allowDeclareFields: true
```

Notes:

- No `framework.libraries` entry is required for `ui5.misc.util`; this is a custom UI5 dependency, not a framework library.
- Keep using the `manifest.json` dependency shown above.
- If your app build should include the library resources in its own `dist/`, keep `builder.settings.includeDependency: [ui5.misc.util]` in addition to the transpile setup.

### 3. Static middleware escape hatch

Use this when you want explicit runtime serving from the dependency's distributable and do not want the dependency to participate in your app's UI5 dependency resolution.

```bash
npm install -D ui5-middleware-servestatic
```

```yaml
server:
    customMiddleware:
        - name: ui5-middleware-servestatic
          afterMiddleware: compression
          mountPath: /resources/ui5/misc/util/
          configuration:
              npmPackagePath: ui5-lib-misc-util/dist/resources/ui5/misc/util
```

Notes:

- This is mainly a dev-server/runtime option.
- If you need the library resources inside the app build output as well, prefer mode 1 with `includeDependency`, or copy the resources explicitly as part of your deployment process.

## TypeScript

Add the package to your `tsconfig.json` types:

```json
{
	"compilerOptions": {
		"types": ["@openui5/types", "ui5-lib-misc-util"]
	}
}
```

`@sapui5/types` works as well.

## Modules

### dialog

Fragment-based overlay lifecycle management. Handles dynamic loading of fragments and controllers, deferred event attachment, overlay type detection (Dialog, Popover, ResponsivePopover), dependency ownership, and caching.

> **Credit**: The `DialogManager` / `DialogProvider` / `AbstractDialogController` pattern is based on the dialog management approach presented by the UI5 Team at SAP during [UI5ers Live](https://youtu.be/bTzFt96yYzk?t=560). This implementation adapts and extends the original with promise-based lifecycle, explicit cache modes, dependency target selection, and a focus-restoration fix for popovers.

All module classes are component-scoped. Initialize `DialogManager` in your `Component.init()`:

```typescript
import DialogManager from "ui5/misc/util/dialog/DialogManager";

export default class Component extends UIComponent {
	private dialogManager!: DialogManager;

	public init(): void {
		super.init();
		this.dialogManager = new DialogManager(this, {
			fragmentBasePath: "view/dialogs",
			controllerBasePath: "controller/dialogs",
		});
	}

	public getDialogManager(): DialogManager {
		return this.dialogManager;
	}
	public exit(): void {
		this.dialogManager.destroy();
	}
}
```

Define your dialog configurations as plain typed objects:

```typescript
const MY_DIALOGS = {
	CREATE_ITEM: {
		fragmentName: "CreateItem",
		controllerName: "CreateItemController",
		closeEvents: ["CANCEL", "CREATE"],
	},
	DETAILS_POPOVER: {
		fragmentName: "ItemDetails",
		controllerName: "DetailsController",
		closeEvents: ["EDIT", "DELETE"],
		dependentTarget: "control",
	},
} as const;
```

Open a dialog from any controller:

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "createDlg",
		rootView: this.getView(),
		data: someData,
		configuration: MY_DIALOGS.CREATE_ITEM,
	})
	.on("CREATE", (event) => {
		/* handle create */
	})
	.on("CANCEL", () => {
		/* handle cancel */
	});
```

Fragments that ship their own dedicated controller (configured via `controllerName`) must extend `AbstractDialogController`. The abstract base enforces the lifecycle contract the manager invokes (`onData`, `onInit`, `onBeforeRendering`, `onAfterRendering`, `onExit`) and provides fragment-scoped control lookup plus helpers for firing the standard dialog events:

```typescript
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";
import type Dialog from "sap/m/Dialog";

export default class CreateItemController extends AbstractDialogController {
	private formData: { name: string } = { name: "" };

	public onData(data: { name: string }): void {
		this.formData = { ...data };
	}

	public onSavePressed(): void {
		const dialog = this.fragmentById<Dialog>("dialog");
		if (dialog) {
			this.fireSaveEvent(dialog, null, this.formData);
		}
	}

	public onCancelPressed(): void {
		const dialog = this.fragmentById<Dialog>("dialog");
		if (dialog) {
			this.fireCancelEvent(dialog);
		}
	}
}
```

Fragments that do not declare a `controllerName` run against the root view's controller. In that case, do not extend `AbstractDialogController`: the manager will not call its lifecycle hooks, and the owning controller already has access to the dialog via `this.byId(...)`.

### messaging

Centralized, component-scoped message handling with i18n support, display mode control, HTTP error categorization, and integration with UI5's global `MessageModel`.

```typescript
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";

export default class Component extends UIComponent {
	private messageHandler!: MessageHandler;

	public init(): void {
		super.init();
		this.messageHandler = new MessageHandler(this);
		this.setModel(this.messageHandler.getMessageModel(), "message");
	}

	public getMessageHandler(): MessageHandler {
		return this.messageHandler;
	}
	public exit(): void {
		this.messageHandler.destroy();
	}
}
```

Display modes: `TOAST` (transient), `BOX` (modal), `POPOVER` (non-intrusive via MessageModel).

```typescript
// Convenience methods with default display modes
handler.showError("{i18n>error.loadFailed}", { error }); // default: BOX
handler.showSuccess("{i18n>success.saved}"); // default: TOAST
handler.showWarning("{i18n>warning.unsaved}"); // default: BOX
handler.showInfo("{i18n>info.hint}"); // default: TOAST

// HTTP error handling with auto-categorization
handler.handleHttpError(error, "{i18n>error.http}");

// Confirmation dialogs
handler.confirm({
	messageKey: "{i18n>confirm.delete}",
	titleKey: "{i18n>confirm.title}",
	actions: ["{i18n>delete}", "{i18n>cancel}"],
	onClose: (selectedIndex) => {
		if (selectedIndex === 0) performDelete();
	},
});
```

### messageBoxSequencer

Ensures `MessageBox` dialogs are shown one at a time in FIFO order. When a MessageBox is already open, subsequent calls are queued and shown sequentially as each is closed.

```typescript
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

// In Component.init()
this.messageBoxSequencer = new MessageBoxSequencer();

// Usage: calls arriving while a box is open get queued
this.messageBoxSequencer.handleMessage("First message");
this.messageBoxSequencer.handleMessage("Second message"); // shown after first is closed
this.messageBoxSequencer.handleMessage("Third message", { icon: MessageBox.Icon.WARNING });
```

### websocket

WebSocket communication service with EventProvider-based eventing, custom message parsers, dynamic action registry, and automatic reconnection via exponential backoff.

```typescript
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";

// In Component.init()
this.wsService = new WebSocketService();

// Register action handlers before or after connecting
this.wsService.registerAction("NOTIFICATION", (data) => showNotification(data));
this.wsService.registerAction("STATUS_UPDATE", (data) => updateStatus(data));

// Connect
this.wsService.setupConnection("/sap/bc/apc/my_channel");

// Custom message parser (replaces default JSON/pcpFields parser)
this.wsService.setMessageParser((rawData) => {
	const parsed = JSON.parse(rawData);
	return { action: parsed.type, data: parsed.payload };
});

// Events: open, close, error, message, retryScheduled, retryMaxAttemptsReached, retryReset
this.wsService.attachEvent("retryScheduled", (event) => {
	console.log(`Retry #${event.getParameter("attempt")} in ${event.getParameter("delay")}ms`);
});
```

### odata

Promise-based wrapper for the OData V2 model's callback-based API.

```typescript
import ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";

// Declare your entity shape once (TypeScript-only; does not affect runtime).
interface Product {
	ProductId: string;
	Name: string;
	Status: "active" | "inactive";
	Price: number;
}

// In Component.init()
this.odataService = new ODataV2ModelPromisifier(this.getModel() as ODataModel);

// Controller usage. The generic is optional; omit it for unknown payload.
const products = await this.getOwnerComponent()
	.getODataService()
	.read<Product[]>("/Products", {
		filters: [new Filter("Status", FilterOperator.EQ, "active")],
	});

await this.getOwnerComponent().getODataService().create<Product>("/Products", newProduct);
await this.getOwnerComponent().getODataService().update("/Products('P-123')", updatedProduct);
await this.getOwnerComponent().getODataService().remove("/Products('P-123')");

// Function imports with deferred group support
const orderResult = await this.getOwnerComponent()
	.getODataService()
	.callFunction("/ProcessOrder", {
		httpMethod: HTTPMethod.POST,
		urlParameters: { OrderId: "456" },
	});
```

### focus

Focus management for timing gaps where UI5's built-in `FocusHandler` cannot yet target the control. Typical scenarios: async fragment loading (the focus target does not exist at the time `focus()` is called), view navigation with cached views (the previously-focused control is no longer in the DOM), and dialog content that is rendered after the dialog attaches to its parent. The helper queues focus until the end of the current tick (or for a configurable delay), and the last call in a tick wins.

```typescript
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

// Controller-scoped (not component-scoped)
export default class Main extends Controller {
	private focusHandler!: FocusHandler;

	public onInit(): void {
		this.focusHandler = new FocusHandler(this.getView());
	}

	public onNavigateBack(): void {
		// Queue focus: the last set() call wins within the same event loop tick
		this.focusHandler.set("searchField");
	}

	public onDialogOpened(): void {
		// Immediate focus, bypasses queue
		this.focusHandler.force("nameInput");
	}

	public onExit(): void {
		this.focusHandler.destroy();
	}
}
```

UI5 already saves/restores focus across re-renders via its internal `FocusHandler`. This utility addresses timing gaps where the target control's DOM is not yet ready (the same `setTimeout(fn, 0)` pattern UI5's own `Dialog` uses internally for `applyInitialFocus`).

### gridvis/tablar

CSS Grid-based control for visualizing items positioned on a grid. Supports arbitrary dimensions, cell spanning, rotation (0/90/180/270), drag-and-drop with position swapping, and click-to-cell mapping.

```xml
<tablar:Tablar
  columns="4" rows="3"
  cellHeight="5rem" gap="0.25rem"
  rotation="0"
  dragDropEnabled="true"
  dropSwapEnabled="true"
  press=".onCellPress"
  drop=".onCellDrop"
  items="{/items}">
  <tablar:TablarItem
    key="{key}"
    column="{column}" row="{row}"
    columnSpan="{columnSpan}" rowSpan="{rowSpan}"
    title="{title}" subtitle="{subtitle}"
    state="{state}" />
</tablar:Tablar>
```

#### Cell sizing

The default `cellWidth` is `"1fr"`, which distributes available space equally across all columns. This is recommended for grid visualizations. Other valid values include fixed sizes (`"5rem"`, `"100px"`) or `"auto"` (sizes to content).

> **Note on `cellWidth="auto"`:** When using `auto`-sized columns with drag-and-drop, UI5's DnD framework adds `overflow: hidden` to the `<html>` element during drag (via `sapUiDnDNoScrolling`), which hides the scrollbar and causes auto tracks to redistribute. To avoid this, either use `1fr` (default) or place the Tablar in a fixed-width container.

#### Item rotation

Each `TablarItem` has a `rotation` property (0, 90, 180, 270) that swaps its `columnSpan` and `rowSpan` at 90/270 degrees. The item content stays upright; only the grid footprint changes.

Keyboard: press `R` on a focused item to rotate it 90° clockwise. During keyboard drag-and-drop (Space → arrows → Enter), `R` rotates the item tentatively before dropping. Rotation is denied if the rotated footprint doesn't fit at the current position.

> **Note:** Rotation during mouse drag is not supported. The browser's native HTML5 Drag and Drop API does not dispatch keyboard events while a drag operation is active. Use keyboard DnD (Space to pick up) for full rotation support during drag.

The `rotateRequested` event (cancelable) fires before any rotation is applied.

> **Custom content note:** When using custom content via the `content` aggregation, consumers are responsible for ensuring their content renders correctly at any item rotation. The control only swaps the footprint dimensions; it does not transform or reflow the content.

State styling is consumer-defined via CSS classes. The control renders the state value as a CSS class suffix:

```css
/* Consumer's app CSS */
.ui5MiscUtilTablarCell--occupied {
	border-color: var(--sapInformativeColor);
	background: var(--sapInformativeBackground);
}
.ui5MiscUtilTablarCell--full {
	border-color: var(--sapNegativeColor);
	background: var(--sapNegativeBackground);
}
```

Custom cell content via aggregation:

```xml
<tablar:TablarItem key="hu1" column="1" row="1" columnSpan="2" rowSpan="1">
  <tablar:content>
    <m:VBox>
      <m:Text text="Custom content" />
      <m:ProgressIndicator percentValue="75" />
    </m:VBox>
  </tablar:content>
</tablar:TablarItem>
```

### gridvis/binvis

CSS Grid-based control visualizing a container divided into segments in a configurable NxM layout. Segment ordering is determined by the `startCorner` property (which corner segment 0 occupies) and the `fillOrder` property (`"spiral"` for clockwise perimeter walk spiraling inward, or `"row"` for row-by-row fill).

2x2 example (default dimensions):

```xml
<binvis:BinVis
  startCorner="topLeft"
  segmentPress=".onSegmentPress"
  segments="{/segments}">
  <binvis:BinVisSegment
    key="{key}"
    title="{title}"
    subtitle="{subtitle}"
    state="{state}" />
</binvis:BinVis>
```

3x3 example with row fill order:

```xml
<binvis:BinVis
  columns="3" rows="3"
  startCorner="topLeft"
  fillOrder="row"
  segmentPress=".onSegmentPress"
  segments="{/segments}">
  <binvis:BinVisSegment
    key="{key}"
    title="{title}"
    subtitle="{subtitle}"
    state="{state}" />
</binvis:BinVis>
```

State styling is consumer-defined:

```css
.ui5MiscUtilBinVisSegment--active {
	border-color: var(--sapPositiveColor);
	background: var(--sapPositiveBackground);
}
.ui5MiscUtilBinVisSegment--inactive {
	opacity: 0.6;
}
```

Custom segment content:

```xml
<binvis:BinVisSegment key="seg1" state="active">
  <binvis:content>
    <m:VBox>
      <m:Text text="Product: MAT-001" />
      <m:Text text="Qty: 150 EA" />
    </m:VBox>
  </binvis:content>
</binvis:BinVisSegment>
```

## Extraction Guide

Each module is independent and can be extracted from this library for standalone use. Four extraction paths are available:

### 1. Native ES module

UI5 supports `type: module` in `ui5.yaml` for shipping native ECMAScript modules. Copy the module's `.ts` files, compile to `.js`, and configure:

```yaml
specVersion: "4.0"
metadata:
    name: my.util.dialog
type: module
```

See [Custom UI5 Type Module](https://sap.github.io/ui5-tooling/v4/pages/Configuration/#type-module) for details.

### 2. TypeScript consumption

Import the module's TypeScript source files directly into your project. Configure path aliases in your `tsconfig.json` and let `ui5-tooling-transpile` handle compilation.

### 3. UI5 library extraction

Create a new UI5 library with its own `Lib.init()`, `ui5.yaml`, and `manifest.json`. Copy the module files and adjust the namespace.

### 4. Manual integration

Copy the module's compiled `.js` files into your application's `webapp/` folder. Add the namespace to `data-sap-ui-resourceroots` in your `index.html`.

## API Compatibility Reference

When extracting modules for use with UI5 versions below 1.120, the following APIs require replacement:

| 1.120+ API                      | Pre-1.120 equivalent                                                    | Since |
| ------------------------------- | ----------------------------------------------------------------------- | ----- |
| `Element.getElementById(id)`    | `Core.byId(id)` (deprecated 1.119)                                      | 1.119 |
| `Element.getActiveElement()`    | `document.activeElement` + manual lookup                                | 1.119 |
| `Messaging.addMessages()`       | `sap.ui.getCore().getMessageManager().addMessages()` (deprecated 1.118) | 1.118 |
| `Messaging.removeMessages()`    | `sap.ui.getCore().getMessageManager().removeMessages()`                 | 1.118 |
| `Messaging.removeAllMessages()` | `sap.ui.getCore().getMessageManager().removeAllMessages()`              | 1.118 |
| `Messaging.getMessageModel()`   | `sap.ui.getCore().getMessageManager().getMessageModel()`                | 1.118 |
| `Lib.init()`                    | `sap.ui.getCore().initLibrary()` (deprecated 1.118)                     | 1.118 |
| `Log.getLogger()`               | `jQuery.sap.log.getLogger()` (deprecated 1.58)                          | 1.58  |
| `Fragment.load()`               | `sap.ui.xmlfragment()` (deprecated 1.58)                                | 1.58  |
| `Controller.create()`           | `sap.ui.controller()` (deprecated 1.56)                                 | 1.56  |

## Internal API Dependencies

The messaging module uses `BindingParser.simpleParser()` from `sap/ui/base/BindingParser` for i18n binding syntax parsing. This is not a public API. See the [design spec](../../docs/specs/2026-04-09-ui5-lib-misc-util-design.md) for details and fallback options.

## License

[MIT](../../LICENSE)
