> [Docs](../README.md) › Recipes

# Consumer Recipes & Live Playgrounds

These recipes lift working code snippets from [`packages/demo-app`](../../packages/demo-app/README.md). Each recipe highlights consumer gotchas such as wrapping, sizing, binding, and OData V4 patterns.

Every client-side recipe embeds an interactive **Live Playground** in the docs site so you can test controls and modules in the browser. Recipes that require a local backend (`odata`, `websocket`, and the EWM Pick & Pack showcase) run locally via `npm start`. See [`packages/demo-app/README.md`](../../packages/demo-app/README.md) for standalone OpenUI5 and SAPUI5 FLP sandbox setup.

## Utility Modules

| Module                | Recipes                                                 | API Reference                              |
| :-------------------- | :------------------------------------------------------ | :----------------------------------------- |
| `dialog`              | [Dialog & Content Mode Recipes](dialog.md)              | [API](../modules/dialog.md)                |
| `messaging`           | [Messaging Recipes](messaging.md)                       | [API](../modules/messaging.md)             |
| `messageBoxSequencer` | [MessageBoxSequencer Recipes](message-box-sequencer.md) | [API](../modules/message-box-sequencer.md) |
| `websocket`           | [WebSocket Recipes](websocket.md)                       | [API](../modules/websocket.md)             |
| `odata`               | [OData V2 & V4 Recipes](odata.md)                       | [API](../modules/odata.md)                 |
| `focus`               | [Focus Recipes](focus.md)                               | [API](../modules/focus.md)                 |
| `actions`             | [Actions & ConfirmAction Recipes](actions.md)           | [API](../modules/actions.md)               |
| `scanner`             | [Scanner & GS1 Recipes](scanner.md)                     | [API](../modules/scanner.md)               |
| `barcode`             | [Barcode & SSCC Label Recipes](barcode.md)              | [API](../modules/barcode.md)               |
| `feedback`            | [AudioFeedback Recipes](feedback.md)                    | [API](../modules/feedback.md)              |

## `spatial` Controls

| Control                   | Recipes                                                                                           | API Reference                         |
| :------------------------ | :------------------------------------------------------------------------------------------------ | :------------------------------------ |
| `spatial/cellgrid`        | [CellGrid, EWM V4 & Nesting Recipes](gridvis-cellgrid.md)                                         | [API](../controls/cellgrid.md)        |
| `spatial/basiccellgrid`   | [BasicCellGrid Recipes](gridvis-basiccellgrid.md)                                                 | [API](../controls/basiccellgrid.md)   |
| `spatial/compartmentgrid` | [CompartmentGrid & 1×N Light Bar Recipes](gridvis-compartmentgrid.md)                             | [API](../controls/compartmentgrid.md) |
| `spatial/dynamicgrid`     | [DynamicGrid Recipes](gridvis-dynamicgrid.md)                                                     | [API](../controls/dynamicgrid.md)     |
| `spatial/stack`           | [`spatial/stack` (2D/3D Palletization)](stackvis.md) · [Customization](stackvis-customization.md) | [API](../controls/stackvis.md)        |

## End-to-End Showcases

| Showcase                                                 | Walkthrough                                                    | Combines                                                                                                                   |
| :------------------------------------------------------- | :------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| EWM Pick & Pack Workstation (`PK01`, `/ewm-packstation`) | [EWM Pick & Pack Workstation Architecture](ewm-packstation.md) | `CompartmentGrid`, `CellGrid`, `ScannerInput`, `FocusHandler`, `ActionState`, `DialogManager`, `MessageHandler`, `ODataV2` |
