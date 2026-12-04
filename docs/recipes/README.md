> [Docs](../README.md) › Recipes

# Consumer Recipes

Working code snippets lifted from [`packages/demo-app`](../../packages/demo-app/README.md), paired with consumer gotchas (wrapping, sizing, binding, and OData V4 patterns). Every recipe links back to its live demo view and controller.

To run the demo app locally (standalone OpenUI5 or SAPUI5 FLP sandbox), see [`packages/demo-app/README.md`](../../packages/demo-app/README.md).

## Utility Modules

| Module                | Recipes                                                 | API Reference                              |
| :-------------------- | :------------------------------------------------------ | :----------------------------------------- |
| `dialog`              | [Dialog & Content Mode Recipes](dialog.md)              | [API](../modules/dialog.md)                |
| `messaging`           | [Messaging Recipes](messaging.md)                       | [API](../modules/messaging.md)             |
| `messageBoxSequencer` | [MessageBoxSequencer Recipes](message-box-sequencer.md) | [API](../modules/message-box-sequencer.md) |
| `websocket`           | [WebSocket Recipes](websocket.md)                       | [API](../modules/websocket.md)             |
| `odata`               | [OData V2 & V4 Recipes](odata.md)                       | [API](../modules/odata.md)                 |
| `focus`               | [Focus Recipes](focus.md)                               | [API](../modules/focus.md)                 |
| `actions`             | [Actions Recipes](actions.md)                           | [API](../modules/actions.md)               |
| `scanner`             | [Scanner & GS1 Recipes](scanner.md)                     | [API](../modules/scanner.md)               |

## `gridvis` Controls

| Control                   | Recipes                                                   | API Reference                         |
| :------------------------ | :-------------------------------------------------------- | :------------------------------------ |
| `gridvis/cellgrid`        | [CellGrid, EWM V4 & Nesting Recipes](gridvis-cellgrid.md) | [API](../controls/cellgrid.md)        |
| `gridvis/basiccellgrid`   | [BasicCellGrid Recipes](gridvis-basiccellgrid.md)         | [API](../controls/basiccellgrid.md)   |
| `gridvis/compartmentgrid` | [CompartmentGrid Recipes](gridvis-compartmentgrid.md)     | [API](../controls/compartmentgrid.md) |
| `gridvis/dynamicgrid`     | [DynamicGrid Recipes](gridvis-dynamicgrid.md)             | [API](../controls/dynamicgrid.md)     |

## `stackvis` Controls

| Control    | Recipes                                       | API Reference                  |
| :--------- | :-------------------------------------------- | :----------------------------- |
| `stackvis` | [Stackvis (2D/3D Palletization)](stackvis.md) | [API](../controls/stackvis.md) |

## End-to-End Showcases

| Showcase                                                 | Walkthrough                                                    | Combines                                                                                                                   |
| :------------------------------------------------------- | :------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| EWM Pick & Pack Workstation (`PK01`, `/ewm-packstation`) | [EWM Pick & Pack Workstation Architecture](ewm-packstation.md) | `CompartmentGrid`, `CellGrid`, `ScannerInput`, `FocusHandler`, `ActionState`, `DialogManager`, `MessageHandler`, `ODataV2` |
