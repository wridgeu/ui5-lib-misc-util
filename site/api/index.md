# API Reference

Browse `ui5.misc.util` modules and `spatial` controls in the sidebar, or jump straight to a primary entry point:

## Utility Modules

| Module                | Primary Entry                                                                                                                                                | Recipes                                          |
| :-------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| `actions`             | [ActionState](/api/actions/ActionState) · [StateMachine](/api/actions/StateMachine) · [ConfirmAction](/api/actions/ConfirmAction)                            | [Recipes](/guides/recipes/actions)               |
| `barcode`             | [Barcode](/api/barcode/Barcode) · [BarcodeGenerator](/api/barcode/BarcodeGenerator) · [BwipJsEncoder](/api/barcode/BwipJsEncoder)                            | [Recipes](/guides/recipes/barcode)               |
| `dialog`              | [DialogManager](/api/dialog/DialogManager) · [DialogProvider](/api/dialog/DialogProvider) · [AbstractDialogController](/api/dialog/AbstractDialogController) | [Recipes](/guides/recipes/dialog)                |
| `focus`               | [FocusHandler](/api/focus/FocusHandler)                                                                                                                      | [Recipes](/guides/recipes/focus)                 |
| `messageBoxSequencer` | [MessageBoxSequencer](/api/messageBoxSequencer/MessageBoxSequencer)                                                                                          | [Recipes](/guides/recipes/message-box-sequencer) |
| `messaging`           | [MessageHandler](/api/messaging/MessageHandler)                                                                                                              | [Recipes](/guides/recipes/messaging)             |
| `odata`               | [ODataV2ModelPromisifier](/api/odata/ODataV2ModelPromisifier) · [ODataV4ModelHelper](/api/odata/ODataV4ModelHelper)                                          | [Recipes](/guides/recipes/odata)                 |
| `scanner`             | [ScannerInput](/api/scanner/ScannerInput) · [parsers](/api/scanner/parsers)                                                                                  | [Recipes](/guides/recipes/scanner)               |
| `websocket`           | [WebSocketService](/api/websocket/WebSocketService) · [WebSocketActionRouter](/api/websocket/WebSocketActionRouter)                                          | [Recipes](/guides/recipes/websocket)             |

## Spatial Controls

Start with [Choosing a `spatial` control](/guides/controls/) and [Shared Contracts](/guides/controls/contracts).

| Control                                                                                                                                                             | Item Element                                                                                                    | Recipes                                                                                       |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| [CellGrid](/api/spatial/cellgrid/CellGrid)                                                                                                                          | [CellGridItem](/api/spatial/cellgrid/CellGridItem)                                                              | [Recipes](/guides/recipes/gridvis-cellgrid)                                                   |
| [BasicCellGrid](/api/spatial/basiccellgrid/BasicCellGrid)                                                                                                           | [BasicCellGridItem](/api/spatial/basiccellgrid/BasicCellGridItem)                                               | [Recipes](/guides/recipes/gridvis-basiccellgrid)                                              |
| [CompartmentGrid](/api/spatial/compartmentgrid/CompartmentGrid)                                                                                                     | [CompartmentGridItem](/api/spatial/compartmentgrid/CompartmentGridItem)                                         | [Recipes](/guides/recipes/gridvis-compartmentgrid)                                            |
| [DynamicGrid](/api/spatial/dynamicgrid/DynamicGrid)                                                                                                                 | [DynamicGridItem](/api/spatial/dynamicgrid/DynamicGridItem) · [GridEngine](/api/spatial/dynamicgrid/GridEngine) | [Recipes](/guides/recipes/gridvis-dynamicgrid)                                                |
| [StackIsoView](/api/spatial/stack/StackIsoView) · [StackElevationView](/api/spatial/stack/StackElevationView) · [StackLayerView](/api/spatial/stack/StackLayerView) | [StackItem](/api/spatial/stack/StackItem)                                                                       | [Recipes](/guides/recipes/stackvis) · [Customization](/guides/recipes/stackvis-customization) |
