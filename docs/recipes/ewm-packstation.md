> [Docs](../README.md) › [Recipes](README.md) › `ewm-packstation`

# EWM Pick & Pack Workstation Showcase

**Demo:** [`EwmPackstation.view.xml`](../../packages/demo-app/webapp/view/EwmPackstation.view.xml) · [`EwmPackstation.controller.ts`](../../packages/demo-app/webapp/controller/EwmPackstation.controller.ts) · [`ewmPackstation.ts`](../../packages/demo-app/webapp/model/ewmPackstation.ts) · [`formatter.ts`](../../packages/demo-app/webapp/model/formatter.ts)

**Fragments:** [`EwmPackstationCompartment.fragment.xml`](../../packages/demo-app/webapp/fragment/EwmPackstationCompartment.fragment.xml) · [`EwmCreateShippingHu.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/EwmCreateShippingHu.fragment.xml) · [`EwmReportException.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/EwmReportException.fragment.xml) · [`EwmTransferQuantity.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/EwmTransferQuantity.fragment.xml)

**Lib references:** [`CompartmentGrid`](../controls/compartmentgrid.md) · [`CellGrid`](../controls/cellgrid.md) · [`ScannerInput`](../modules/scanner.md) · [`FocusHandler`](../modules/focus.md) · [`ActionState`](../modules/actions.md) · [`DialogManager`](../modules/dialog.md) · [`MessageHandler`](../modules/messaging.md) · [`OData`](../modules/odata.md)

> [!NOTE]
> This showcase runs against the local `sap-fe-mockserver` OData V2 backend (`npm start` → `#/ewm-packstation`). It is not embedded as a static playground on GitHub Pages.

![EWM Pick & Pack Workstation showing subHeader context bar, Source HU CompartmentGrid, Shipping HU CellGrid layout, collapsed Warehouse Tasks & Packed Contents panel, and split icon footer](assets/ewm-packstation-layout.png)

![Packed Contents tab showing slot coordinates, footprints, net weights, and row-level Unpack](assets/ewm-packstation-packed.png)

## Process model: Goods-to-Person Pick & Pack (`PK01`)

Unlike the single-scanner loop in [`Packstation.view.xml`](../../packages/demo-app/webapp/view/Packstation.view.xml) (see [scanner recipe](scanner.md#recipe-scanner-workflow-scan-odata-read-dialog-refocus)), this showcase models an end-to-end **SAP EWM Goods-to-Person (G2P) Pick & Pack Workstation**. It runs at `Work Center PK01` in `Warehouse 1710`, with inbound bin `PK01-IN-01` and staging bin `GI-ZONE-01`:

1. A divided **Source HU** (storage tote, e.g., `HU-TOTE-1710-01`) arrives at `PK01-IN-01`. It carries open **Pick Warehouse Tasks** (`ActivityType = PICK`) for an Outbound Delivery Order (ODO).
2. The operator scans the Source HU and opens a **Shipping HU** (carton or pallet). The operator picks items from the highlighted compartment (`logPos`) and packs them into the active Shipping HU.
3. Heavy orders can exceed a carton's max weight or slot capacity and split across multiple Shipping HUs. Operators can unpack items back to the source compartment (`UnpackShippingItem`). They record outbound shortages (`BIDP`, Pick Denial) and damaged stock (`DIFW`, Difference to Warehouse) with standard SAP EWM exception codes.
4. Before closing, the operator weighs the Shipping HU (and prints the shipping label for Express deliveries). Closing sends `If-Match` with the HU's ETag and creates a follow-on staging Warehouse Task to `GI-ZONE-01`.

```mermaid
flowchart LR
  Scan["Unified ScannerInput<br/>(Source HU / EAN / Shipping HU)"] --> Load["OData V2 Read<br/>SourceHU + Compartments + Tasks"]
  Load --> Grid["CompartmentGrid / Table<br/>(Bidirectional Pick Target Sync)"]
  Grid --> CreateHU["DialogManager<br/>Create Shipping HU"]
  CreateHU --> PickPack["ConfirmPickPackTask<br/>(Pick &amp; Pack into Shipping HU)"]
  PickPack --> Weigh["Weigh HU &amp; Print Label"]
  Weigh --> Close["CloseShippingHU (If-Match ETag)"]
  Close -- "200 OK" --> Staged["Staging WT to GI-ZONE-01"]
  Close -- "412 Conflict" --> Reload["ActionState blocks Close<br/>until Reload HU fetches fresh ETag"]
```

## Unified scanner & focus discipline

Operators keep one scanner active at all times instead of switching input fields. `ScannerInput` runs with `clearOnSubmit="true"` and `debounceMode="Dedupe"` to absorb accidental double-scans:

<<< ../../packages/demo-app/webapp/view/EwmPackstation.view.xml#doc:ewm-packstation-scanner

A pure prefix classifier routes each scan to the right workflow branch:

<<< ../../packages/demo-app/webapp/model/ewmPackstation.ts#doc:ewm-packstation-scan-classify

`FocusHandler` returns focus to `workstationScanInput` on route match and on every `DialogManager` modal `afterClose` event. It also restores focus in `MessageHandler` `onClose` callbacks (`showWarning` and `handleHttpError`).

## Visual packing: `CompartmentGrid` (source) + `CellGrid` (shipping HU)

`CompartmentGrid` renders the divided source tote. It projects each compartment's 2-digit SAP EWM logical position (`logPos`, e.g., `11` to `23`) and semantic state (`information` for active pick target, `warning` for pending pick, `success` for confirmed, and `error` for quality-blocked or exception):

<<< ../../packages/demo-app/webapp/model/ewmPackstation.ts#doc:ewm-packstation-compartment-projection

<<< ../../packages/demo-app/webapp/view/EwmPackstation.view.xml#doc:ewm-packstation-grid

On the Shipping HU side, a `SegmentedButton` toggles between **Layout** and **Summary**. **Layout** renders a `CellGrid` where packed items occupy footprints derived from product dimensions. Operators can drag or tap-move items via `MovePackedItem`, or drag an open source compartment onto the Shipping HU `CellGrid` (`sap.ui.core.dnd.DragInfo` / `DropInfo` sharing `groupName="ewmPackstationTransfer"`) to open [`EwmTransferQuantity.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/EwmTransferQuantity.fragment.xml) and confirm a full or partial removal via `ConfirmPickPackTask`. **Summary** shows packaging material, weight breakdown, label status, ETag, and staging task. A pinned `subHeader` `OverflowToolbar` keeps work center, bins, WO/ODO, delivery type, customer, and progress visible at the top. **Warehouse Tasks** and **Packed Contents** sit inside a collapsed-by-default expandable `Panel` (`workstationDetailsPanel`) with live counts in its header. Keeping the panel collapsed lets both grids fit on screen without scrolling until opened:

<<< ../../packages/demo-app/webapp/view/EwmPackstation.view.xml#doc:ewm-packstation-dest-grid

Selecting a compartment selects its task row in the queue table. Empty or other-WO taps are vetoed via `event.preventDefault()` so the active pick target never drops. Selecting a task row highlights its compartment:

<<< ../../packages/demo-app/webapp/controller/EwmPackstation.controller.ts#doc:ewm-packstation-bidirectional-sync

## Derived action availability & keyboard shortcuts

All shopfloor preconditions live in pure `ActionState` rules, tested as decision tables in [`ewmPackstationRules.qunit.ts`](../../packages/demo-app/webapp/test-resources/demo/util/app/unit/ewmPackstationRules.qunit.ts). These rules drive the footer toolbar and its `CommandExecution` shortcuts (`Shift+F7`, `F8`, `F9`, `Ctrl+P`, `Ctrl+Enter`):

<<< ../../packages/demo-app/webapp/model/ewmPackstation.ts#doc:ewm-packstation-rules

The page uses both of `ActionState`'s unavailable-action modes on purpose. **Create Shipping HU**, **Report Exception**, and **Print Label** are plainly disabled because the operator can see what enables them. **Pack 1 Unit**, **Pack Remaining**, **Weigh HU**, and **Close & Stage HU** are listed in `explainWhenDisabled`, so they stay pressable. Pressing one shows the blocking reason (for example, "Weigh the Shipping HU before closing.") in the message strip under the scanner. Use `explainWhenDisabled` for actions whose precondition is not visible on screen, typically finalizing steps.

A `ToolbarSpacer` splits picking and packing actions on the left from Shipping HU completion (**Weigh HU**, **Print Label**, **Reload HU**, **Close & Stage HU**) on the right. Icons speed up shopfloor scanning. `OverflowToolbarLayoutData` (`NeverOverflow`) keeps **Close & Stage HU** out of the overflow menu on phones. **Close & Stage HU** uses the `Emphasized` type while an open Shipping HU is active:

<<< ../../packages/demo-app/webapp/view/EwmPackstation.view.xml#doc:ewm-packstation-footer

## Optimistic concurrency (`If-Match` / 412 recovery)

`CloseShippingHU` sends the Shipping HU's `__metadata.etag` as `If-Match`. If another operator modified the HU (reproducible via **Simulate 412**), the server returns `412 Precondition Failed`. `ActionState` then blocks closing with a clear reason, and **Reload HU** appears so the operator can fetch the fresh ETag:

<<< ../../packages/demo-app/webapp/controller/EwmPackstation.controller.ts#doc:ewm-packstation-close-etag

## Mapping to SAP Business Accelerator Hub APIs

In SAP S/4HANA EWM, these operations span standard A2X OData V4 services plus a work-center BFF:

| Showcase operation                                             | Standard SAP S/4HANA EWM API / backend object                                                                                                            |
| :------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read WO / Open Pick WTs & confirm pick                         | `API_WAREHOUSE_ORDER_TASK_2` (`WarehouseOrder`, `WarehouseTask`, `ConfirmWarehouseTaskProduct`)                                                          |
| Create, pack, unpack, close Shipping HU                        | `API_HANDLINGUNIT` / `OP_HANDLINGUNIT_0001` (`HandlingUnit`, `HandlingUnitItem`, `HandlingUnitIsClosed`, `RepackHandlingUnitHeader`, SAP Note `3216941`) |
| Work-center weighing, label printing, `LogPos` / carton layout | Custom RAP or SEGW work-center service wrapping `/SCWM/CL_WM_PACKING` (`/SCWM/PACK`)                                                                     |
