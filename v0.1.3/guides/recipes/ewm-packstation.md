# EWM Pick & Pack Workstation Showcase

**Demo:** [`EwmPackstation.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/EwmPackstation.view.xml) · [`EwmPackstation.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/EwmPackstation.controller.ts) · [`ewmPackstation.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/ewmPackstation.ts) · [`formatter.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/formatter.ts)

**Fragments:** [`EwmPackstationCompartment.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/fragment/EwmPackstationCompartment.fragment.xml) · [`EwmCreateShippingHu.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/dialogs/EwmCreateShippingHu.fragment.xml) · [`EwmReportException.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/dialogs/EwmReportException.fragment.xml) · [`EwmTransferQuantity.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/dialogs/EwmTransferQuantity.fragment.xml)

**Lib references:** [`CompartmentGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md) · [`CellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md) · [`ScannerInput`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/scanner.md) · [`FocusHandler`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/focus.md) · [`ActionState`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/actions.md) · [`DialogManager`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/dialog.md) · [`MessageHandler`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/messaging.md) · [`OData`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/odata.md)

> [!NOTE]
> This showcase runs against the local `sap-fe-mockserver` OData V2 backend (`npm start` → `#/ewm-packstation`). It is not embedded as a static playground on GitHub Pages.

![EWM Pick & Pack Workstation showing subHeader context bar, Source HU CompartmentGrid, Shipping HU CellGrid layout, collapsed Warehouse Tasks & Packed Contents panel, and split icon footer](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/ewm-packstation-layout.png)

![Packed Contents tab showing slot coordinates, footprints, net weights, and row-level Unpack](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/ewm-packstation-packed.png)

## Process model: Goods-to-Person Pick & Pack (`PK01`)

Unlike the single-scanner loop in [`Packstation.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Packstation.view.xml) (see [scanner recipe](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/scanner.md#recipe-scanner-workflow-scan-odata-read-dialog-refocus)), this showcase models an end-to-end **SAP EWM Goods-to-Person (G2P) Pick & Pack Workstation**. It runs at `Work Center PK01` in `Warehouse 1710`, with inbound bin `PK01-IN-01` and staging bin `GI-ZONE-01`:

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

```xml
<scanner:ScannerInput id="workstationScanInput"
	width="100%"
	placeholder="{i18n>ewmPackstation.scanPlaceholder}"
	parser="parsers.normalizeBarcode"
	clearOnSubmit="true"
	debounceMs="300"
	debounceMode="{:= lib.DebounceMode.Dedupe }"
	submit=".onScan"
	class="sapUiSmallMarginEnd">
	<scanner:layoutData>
		<FlexItemData growFactor="1" baseSize="18rem" maxWidth="24rem" />
	</scanner:layoutData>
</scanner:ScannerInput>
```

A pure prefix classifier routes each scan to the right workflow branch:

```ts
/**
 * Classifies a unified workstation barcode scan by prefix so operators never
 * switch input fields between Source HU totes, Shipping HUs, and product EANs.
 */
export function classifyScan(raw: string): ScanIntent | null {
	const code = raw.trim().toUpperCase();
	if (!code) return null;
	if (code.startsWith("HU-TOTE-")) return { kind: "sourceHu", code };
	if (code.startsWith("HU-SHP-")) return { kind: "shippingHu", code };
	return { kind: "product", code };
}
```

`FocusHandler` returns focus to `workstationScanInput` on route match and on every `DialogManager` modal `afterClose` event. It also restores focus in `MessageHandler` `onClose` callbacks (`showWarning` and `handleHttpError`).

## Visual packing: `CompartmentGrid` (source) + `CellGrid` (shipping HU)

`CompartmentGrid` renders the divided source tote. It projects each compartment's 2-digit SAP EWM logical position (`logPos`, e.g., `11` to `23`) and semantic state (`information` for active pick target, `warning` for pending pick, `success` for confirmed, and `error` for quality-blocked or exception):

```ts
/**
 * Projects raw tote compartments + open Pick & Pack tasks into `CompartmentGrid`
 * items with shopfloor visual states:
 * - `error`: quality-blocked compartment or recorded exception
 * - `information`: active pick target (selected task's compartment)
 * - `warning`: open or partially picked compartment waiting for pick
 * - `success`: pick task confirmed
 * - `""`: empty or belongs to another warehouse order
 */
export function projectCompartments(
	compartments: readonly SourceCompartment[],
	tasks: readonly PickPackTask[],
	selectedTaskId: string,
): CompartmentViewItem[] {
	const taskByPos = new Map(tasks.map((t) => [t.sourceLogPos, t]));
	return compartments.map((comp) => {
		const task = taskByPos.get(comp.logPos);
		const remaining = task ? Math.max(0, task.targetQuantity - task.packedQuantity) : 0;
		return {
			...comp,
			key: String(comp.logPos),
			taskId: task?.warehouseTask ?? "",
			taskStatus: task?.status ?? "",
			targetQuantity: task?.targetQuantity ?? 0,
			packedQuantity: task?.packedQuantity ?? 0,
			remainingQuantity: remaining,
			state: deriveCompartmentState(comp, task, selectedTaskId),
		};
	});
}

function deriveCompartmentState(
	comp: SourceCompartment,
	task: PickPackTask | undefined,
	selectedTaskId: string,
): string {
	if (comp.stockBlocked || task?.status === "EXCP") return "error";
	if (!task) return "";
	if (task.status === "CONF") return "success";
	if (task.warehouseTask === selectedTaskId) return "information";
	return "warning";
}
```

```xml
<compartmentgrid:CompartmentGrid id="sourceHuCompartmentGrid"
	class="demoCenterSafe"
	ariaLabelledBy="sourceHuPanelTitle"
	columns="{ws>/sourceHu/columns}"
	rows="{ws>/sourceHu/rows}"
	startCorner="{:= lib.StartCorner.TopLeft }"
	cornerShape="{:= lib.CornerShape.Rounded }"
	selectedKey="{ws>/selectedCompartmentKey}"
	itemPress=".onCompartmentPress"
	items="{ws>/compartments}"
	width="100%"
	height="16rem">
	<compartmentgrid:customData>
		<core:CustomData
			key="dnd-ready"
			value="{parts: ['ws>/activeShipHu', 'ws>/activeShipHu/isClosed', 'ws>/destViewMode'], formatter: 'formatter.ewmPackstation.dragReadyAttr'}"
			writeToDom="true" />
	</compartmentgrid:customData>
	<compartmentgrid:dragDropConfig>
		<dnd:DragInfo
			groupName="ewmPackstationTransfer"
			sourceAggregation="items"
			dragStart=".onSourceCompartmentDragStart" />
	</compartmentgrid:dragDropConfig>
	<compartmentgrid:CompartmentGridItem
		key="{ws>key}"
		logPos="{ws>logPos}"
		columnSpan="{ws>columnSpan}"
		rowSpan="{ws>rowSpan}"
		state="{ws>state}">
		<compartmentgrid:content>
			<core:Fragment fragmentName="demo.util.app.fragment.EwmPackstationCompartment" type="XML" />
		</compartmentgrid:content>
	</compartmentgrid:CompartmentGridItem>
</compartmentgrid:CompartmentGrid>
```

On the Shipping HU side, a `SegmentedButton` toggles between **Layout** and **Summary**. **Layout** renders a `CellGrid` where packed items occupy footprints derived from product dimensions. Operators can drag or tap-move items via `MovePackedItem`, or drag an open source compartment onto the Shipping HU `CellGrid` (`sap.ui.core.dnd.DragInfo` / `DropInfo` sharing `groupName="ewmPackstationTransfer"`) to open [`EwmTransferQuantity.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/dialogs/EwmTransferQuantity.fragment.xml) and confirm a full or partial removal via `ConfirmPickPackTask`. **Summary** shows packaging material, weight breakdown, label status, ETag, and staging task. A pinned `subHeader` `OverflowToolbar` keeps work center, bins, WO/ODO, delivery type, customer, and progress visible at the top. **Warehouse Tasks** and **Packed Contents** sit inside a collapsed-by-default expandable `Panel` (`workstationDetailsPanel`) with live counts in its header. Keeping the panel collapsed lets both grids fit on screen without scrolling until opened:

```xml
<cellgrid:CellGrid id="shippingHuCellGrid"
	class="demoCenterSafe"
	ariaLabelledBy="shippingHuPanelTitle"
	visible="{= ${ws>/destViewMode} === 'layout' }"
	columns="{ws>/activeShipHu/gridCols}"
	rows="{ws>/activeShipHu/gridRows}"
	dragDropEnabled="{= !${ws>/activeShipHu/isClosed} }"
	tapMoveEnabled="{= !${ws>/activeShipHu/isClosed} }"
	autoUpdate="false"
	swapMode="{:= lib.SwapMode.None }"
	cornerShape="{:= lib.CornerShape.Rounded }"
	drop=".onPackedItemDrop"
	items="{ws>/activeShipHu/items}"
	width="100%"
	height="13.5rem">
	<cellgrid:dragDropConfig>
		<dnd:DropInfo
			groupName="ewmPackstationTransfer"
			dragEnter=".onShippingHuExternalDragEnter"
			drop=".onShippingHuExternalDrop" />
	</cellgrid:dragDropConfig>
	<cellgrid:CellGridItem
		key="{ws>itemNumber}"
		column="{ws>gridColumn}"
		row="{ws>gridRow}"
		columnSpan="{ws>columnSpan}"
		rowSpan="{ws>rowSpan}"
		title="{ws>product}"
		subtitle="{parts: [
			'i18n>ewmPackstation.cellItemSubtitle',
			'ws>quantity',
			'ws>unitOfMeasure',
			{path: 'ws>netWeight', type: 'FloatType', formatOptions: {minFractionDigits: 2, maxFractionDigits: 2}},
			'ws>weightUnit'
		], formatter: 'formatMessage'}"
		state="information" />
</cellgrid:CellGrid>
```

Selecting a compartment selects its task row in the queue table. Empty or other-WO taps are vetoed via `event.preventDefault()` so the active pick target never drops. Selecting a task row highlights its compartment:

```ts
public onCompartmentPress(event: CompartmentGrid$ItemPressEvent): void {
	const logPos = Number(event.getParameter("key"));
	const task = this.sourceHu?.tasks.find((t) => t.sourceLogPos === logPos);
	if (!task || !event.getParameter("selected")) {
		// Veto empty/other-WO taps and accidental toggle-off so the active pick target stays locked.
		event.preventDefault();
		return;
	}
	this.selectedTaskId = task.warehouseTask;
	this.syncViewModel();
}

public onTaskSelectionChange(event: ListBase$SelectionChangeEvent): void {
	const item = event.getParameter("listItem");
	const ctx = item?.getBindingContext("ws");
	const taskId = ctx?.getProperty("warehouseTask");
	if (typeof taskId === "string") {
		this.selectedTaskId = taskId;
		this.syncViewModel();
	}
}
```

## Derived action availability & keyboard shortcuts

All shopfloor preconditions live in pure `ActionState` rules, tested as decision tables in [`ewmPackstationRules.qunit.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/test-resources/demo/util/app/unit/ewmPackstationRules.qunit.ts). These rules drive the footer toolbar and its `CommandExecution` shortcuts (`Shift+F7`, `F8`, `F9`, `Ctrl+P`, `Ctrl+Enter`):

```ts
const hasSourceHu: Rule<EwmPackstationState> = (s) =>
	s.sourceHuLoaded ? enabled() : disabled("ewmPackstation.reason.loadSourceFirst");

const hasShipHu: Rule<EwmPackstationState> = all(hasSourceHu, (s) =>
	s.activeShipHuExists ? enabled() : disabled("ewmPackstation.reason.createShipHuFirst"),
);

const hasOpenShipHu: Rule<EwmPackstationState> = all(hasShipHu, (s) =>
	s.activeShipHuClosed ? disabled("ewmPackstation.reason.shipHuClosed") : enabled(),
);

const hasOpenTask: Rule<EwmPackstationState> = all(hasSourceHu, (s) =>
	s.selectedTaskOpen ? enabled() : disabled("ewmPackstation.reason.selectOpenTask"),
);

const canPickPack: Rule<EwmPackstationState> = all(hasOpenShipHu, hasOpenTask);

const hasPackedItems: Rule<EwmPackstationState> = all(hasOpenShipHu, (s) =>
	s.activeShipHuHasItems ? enabled() : disabled("ewmPackstation.reason.packItemFirst"),
);

export const ewmPackstationRules: Record<EwmPackAction, Rule<EwmPackstationState>> = {
	scan: () => enabled(),
	createShippingHu: hasSourceHu,
	pickOne: canPickPack,
	pickAll: canPickPack,
	pickQty: canPickPack,
	moveItem: hasOpenShipHu,
	unpackItem: hasPackedItems,
	reportException: hasOpenTask,
	weighHu: hasPackedItems,
	printLabel: hasShipHu,
	closeHu: all(
		hasPackedItems,
		(s) => (s.stale ? disabled("ewmPackstation.reason.reloadFirst") : enabled()),
		(s) => (s.activeShipHuWeighed ? enabled() : disabled("ewmPackstation.reason.weighFirst")),
		(s) =>
			s.deliveryType === "EXPRESS" && !s.activeShipHuLabelPrinted
				? disabled("ewmPackstation.reason.printLabelFirst")
				: enabled(),
	),
	reloadHu: (s) =>
		s.activeShipHuExists && s.stale ? enabled() : disabled("ewmPackstation.reason.notStale"),
	simulateConflict: hasOpenShipHu,
};
```

The page uses both of `ActionState`'s unavailable-action modes on purpose. **Create Shipping HU**, **Report Exception**, and **Print Label** are plainly disabled because the operator can see what enables them. **Pack 1 Unit**, **Pack Remaining**, **Weigh HU**, and **Close & Stage HU** are listed in `explainWhenDisabled`, so they stay pressable. Pressing one shows the blocking reason (for example, "Weigh the Shipping HU before closing.") in the message strip under the scanner. Use `explainWhenDisabled` for actions whose precondition is not visible on screen, typically finalizing steps.

A `ToolbarSpacer` splits picking and packing actions on the left from Shipping HU completion (**Weigh HU**, **Print Label**, **Reload HU**, **Close & Stage HU**) on the right. Icons speed up shopfloor scanning. `OverflowToolbarLayoutData` (`NeverOverflow`) keeps **Close & Stage HU** out of the overflow menu on phones. **Close & Stage HU** uses the `Emphasized` type while an open Shipping HU is active:

```xml
<OverflowToolbar>
	<Button text="{i18n>ewmPackstation.btnCreateHu}"
		icon="sap-icon://add-product"
		press="cmd:OpenHu"
		enabled="{actions>/createShippingHu/enabled}"
		tooltip="{= ${actions>/createShippingHu/reason} || ${i18n>ewmPackstation.tipCreateHu} }">
		<layoutData><OverflowToolbarLayoutData priority="High" /></layoutData>
	</Button>
	<Button text="{i18n>ewmPackstation.btnPickOne}"
		icon="sap-icon://shipping-status"
		press="cmd:PackItem"
		enabled="{actions>/pickOne/enabled}"
		tooltip="{= ${actions>/pickOne/reason} || ${i18n>ewmPackstation.tipPickOne} }"
		busy="{= ${actions>/running} === 'pickOne' }" busyIndicatorDelay="0">
		<layoutData><OverflowToolbarLayoutData priority="High" /></layoutData>
	</Button>
	<Button text="{i18n>ewmPackstation.btnPickAll}"
		press=".onAction('pickAll')"
		enabled="{actions>/pickAll/enabled}"
		tooltip="{= ${actions>/pickAll/reason} || ${i18n>ewmPackstation.tipPickAll} }"
		busy="{= ${actions>/running} === 'pickAll' }" busyIndicatorDelay="0" />
	<Button text="{i18n>ewmPackstation.btnException}"
		icon="sap-icon://alert"
		press=".onOpenReportException"
		enabled="{= ${actions>/reportException/enabled} &amp;&amp; !${actions>/busy} }"
		tooltip="{actions>/reportException/reason}">
		<layoutData><OverflowToolbarLayoutData priority="Low" /></layoutData>
	</Button>
	<ToolbarSpacer />
	<Button text="{i18n>ewmPackstation.btnWeigh}"
		icon="sap-icon://measure"
		press="cmd:WeighHu"
		enabled="{actions>/weighHu/enabled}"
		tooltip="{= ${actions>/weighHu/reason} || ${i18n>ewmPackstation.tipWeigh} }"
		busy="{= ${actions>/running} === 'weighHu' }" busyIndicatorDelay="0" />
	<Button text="{i18n>ewmPackstation.btnPrintLabel}"
		icon="sap-icon://print"
		press="cmd:PrintLabel"
		enabled="{actions>/printLabel/enabled}"
		tooltip="{= ${actions>/printLabel/reason} || ${i18n>ewmPackstation.tipPrintLabel} }"
		busy="{= ${actions>/running} === 'printLabel' }" busyIndicatorDelay="0" />
	<Button text="{i18n>ewmPackstation.btnReloadHu}"
		icon="sap-icon://refresh"
		press=".onAction('reloadHu')"
		visible="{ws>/stale}"
		enabled="{actions>/reloadHu/enabled}"
		tooltip="{actions>/reloadHu/reason}"
		busy="{= ${actions>/running} === 'reloadHu' }" busyIndicatorDelay="0">
		<layoutData><OverflowToolbarLayoutData priority="High" /></layoutData>
	</Button>
	<Button text="{i18n>ewmPackstation.btnCloseHu}"
		icon="sap-icon://accept"
		type="{= ${ws>/activeShipHu} &amp;&amp; !${ws>/activeShipHu/isClosed} ? 'Emphasized' : 'Default' }"
		press="cmd:CloseHu"
		enabled="{actions>/closeHu/enabled}"
		tooltip="{= ${actions>/closeHu/reason} || ${i18n>ewmPackstation.tipCloseHu} }"
		busy="{= ${actions>/running} === 'closeHu' }" busyIndicatorDelay="0">
		<layoutData><OverflowToolbarLayoutData priority="NeverOverflow" /></layoutData>
	</Button>
</OverflowToolbar>
```

## Optimistic concurrency (`If-Match` / 412 recovery)

`CloseShippingHU` sends the Shipping HU's `__metadata.etag` as `If-Match`. If another operator modified the HU (reproducible via **Simulate 412**), the server returns `412 Precondition Failed`. `ActionState` then blocks closing with a clear reason, and **Reload HU** appears so the operator can fetch the fresh ETag:

```ts
private async closeActiveHu(): Promise<void> {
	const shipHu = this.getActiveShipHu();
	if (!shipHu) return;
	await this.runAsync(
		shipHu.shippingHu,
		async (epoch) => {
			const closed = await this.odata.callFunction("/CloseShippingHU", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: WAREHOUSE, ShippingHU: shipHu.shippingHu },
				eTag: shipHu.etag,
				parse: parseShippingHu,
			});
			if (this.isStaleVisit(epoch)) return;
			this.staleHuIds.delete(closed.shippingHu);
			this.replaceShippingHu(closed, true);
			this.messages.showSuccess(
				this.text(
					"ewmPackstation.msgClosed",
					closed.shippingHu,
					closed.stagingTask,
					closed.stagingBin,
				),
			);
		},
		{
			onError: (error) => {
				if (packstationErrorKey(error) === "ewmPackstation.error.conflict") {
					this.staleHuIds.add(shipHu.shippingHu);
					this.syncViewModel();
				}
			},
		},
	);
}
```

## Mapping to SAP Business Accelerator Hub APIs

In SAP S/4HANA EWM, these operations span standard A2X OData V4 services plus a work-center BFF:

| Showcase operation                                             | Standard SAP S/4HANA EWM API / backend object                                                                                                            |
| :------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read WO / Open Pick WTs & confirm pick                         | `API_WAREHOUSE_ORDER_TASK_2` (`WarehouseOrder`, `WarehouseTask`, `ConfirmWarehouseTaskProduct`)                                                          |
| Create, pack, unpack, close Shipping HU                        | `API_HANDLINGUNIT` / `OP_HANDLINGUNIT_0001` (`HandlingUnit`, `HandlingUnitItem`, `HandlingUnitIsClosed`, `RepackHandlingUnitHeader`, SAP Note `3216941`) |
| Work-center weighing, label printing, `LogPos` / carton layout | Custom RAP or SEGW work-center service wrapping `/SCWM/CL_WM_PACKING` (`/SCWM/PACK`)                                                                     |
