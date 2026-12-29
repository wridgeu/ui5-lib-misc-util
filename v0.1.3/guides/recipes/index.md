# Consumer Recipes & Live Playgrounds

These recipes lift working code snippets from [`packages/demo-app`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/README.md). Each recipe highlights consumer gotchas such as wrapping, sizing, binding, and OData V4 patterns.

Every client-side recipe embeds an interactive **Live Playground** in the docs site so you can test controls and modules in the browser. Recipes that require a local backend (`odata`, `websocket`, and the EWM Pick & Pack showcase) run locally via `npm start`. See [`packages/demo-app/README.md`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/README.md) for standalone OpenUI5 and SAPUI5 FLP sandbox setup.

## Utility Modules

| Module                | Recipes                                                 | API Reference                              |
| :-------------------- | :------------------------------------------------------ | :----------------------------------------- |
| `dialog`              | [Dialog & Content Mode Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/dialog.md)              | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/dialog.md)                |
| `messaging`           | [Messaging Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/messaging.md)                       | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/messaging.md)             |
| `messageBoxSequencer` | [MessageBoxSequencer Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/message-box-sequencer.md) | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/message-box-sequencer.md) |
| `websocket`           | [WebSocket Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/websocket.md)                       | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/websocket.md)             |
| `odata`               | [OData V2 & V4 Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md)                       | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/odata.md)                 |
| `focus`               | [Focus Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/focus.md)                               | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/focus.md)                 |
| `actions`             | [Actions & ConfirmAction Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/actions.md)           | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/actions.md)               |
| `scanner`             | [Scanner & GS1 Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/scanner.md)                     | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/scanner.md)               |
| `barcode`             | [Barcode & SSCC Label Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/barcode.md)              | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/barcode.md)               |
| `feedback`            | [AudioFeedback Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/feedback.md)                    | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/feedback.md)              |

## `spatial` Controls

| Control                   | Recipes                                                                                           | API Reference                         |
| :------------------------ | :------------------------------------------------------------------------------------------------ | :------------------------------------ |
| `spatial/cellgrid`        | [CellGrid, EWM V4 & Nesting Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md)                                         | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md)        |
| `spatial/basiccellgrid`   | [BasicCellGrid Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-basiccellgrid.md)                                                 | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/basiccellgrid.md)   |
| `spatial/compartmentgrid` | [CompartmentGrid & 1×N Light Bar Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-compartmentgrid.md)                             | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md) |
| `spatial/dynamicgrid`     | [DynamicGrid Recipes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-dynamicgrid.md)                                                     | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/dynamicgrid.md)     |
| `spatial/stack`           | [`spatial/stack` (2D/3D Palletization)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis.md) · [Customization](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md) | [API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md)        |

## End-to-End Showcases

| Showcase                                                 | Walkthrough                                                    | Combines                                                                                                                   |
| :------------------------------------------------------- | :------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| EWM Pick & Pack Workstation (`PK01`, `/ewm-packstation`) | [EWM Pick & Pack Workstation Architecture](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/ewm-packstation.md) | `CompartmentGrid`, `CellGrid`, `ScannerInput`, `FocusHandler`, `ActionState`, `DialogManager`, `MessageHandler`, `ODataV2` |
