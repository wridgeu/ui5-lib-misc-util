sap.ui.define(["ui5/misc/util/actions/ActionState"], function (__ui5_misc_util_actions_ActionState) {
  "use strict";

  const all = __ui5_misc_util_actions_ActionState["all"];
  const disabled = __ui5_misc_util_actions_ActionState["disabled"];
  const enabled = __ui5_misc_util_actions_ActionState["enabled"];
  /**
   * Pure domain types, OData V2 response parsers, barcode classifier, compartment
   * projection, and `ActionState` rules for the EWM Pick & Pack Workstation (PK01).
   * No UI5 controls or models; unit-tested directly as decision tables.
   */
  const WAREHOUSE = "1710";
  const WORK_CENTER = "PK01";
  const DEFAULT_SOURCE_BIN = "PK01-IN-01";
  const DEFAULT_STAGING_BIN = "GI-ZONE-01";
  const initialEwmPackstationState = {
    sourceHuLoaded: false,
    deliveryType: "STANDARD",
    selectedTaskOpen: false,
    activeShipHuExists: false,
    activeShipHuClosed: false,
    activeShipHuHasItems: false,
    activeShipHuWeighed: false,
    activeShipHuLabelPrinted: false,
    stale: false
  };
  // #region doc:ewm-packstation-scan-classify
  /**
   * Classifies a unified workstation barcode scan by prefix so operators never
   * switch input fields between Source HU totes, Shipping HUs, and product EANs.
   */
  function classifyScan(raw) {
    const code = raw.trim().toUpperCase();
    if (!code) return null;
    if (code.startsWith("HU-TOTE-")) return {
      kind: "sourceHu",
      code
    };
    if (code.startsWith("HU-SHP-")) return {
      kind: "shippingHu",
      code
    };
    return {
      kind: "product",
      code
    };
  }
  // #endregion doc:ewm-packstation-scan-classify

  function quoteOData(value) {
    return `'${encodeURIComponent(value.replace(/'/g, "''"))}'`;
  }
  function sourceHuPath(huId) {
    return `/SourceHandlingUnitSet(Warehouse=${quoteOData(WAREHOUSE)},HandlingUnitExternalID=${quoteOData(huId)})`;
  }
  function shippingHuPath(huId) {
    return `/ShippingHandlingUnitSet(Warehouse=${quoteOData(WAREHOUSE)},ShippingHU=${quoteOData(huId)})`;
  }
  function unwrapResults(nav) {
    if (Array.isArray(nav)) return nav;
    if (typeof nav === "object" && nav !== null && Array.isArray(nav.results)) {
      return nav.results;
    }
    return [];
  }
  function asRecord(data, message) {
    if (typeof data !== "object" || data === null) {
      throw new Error(message);
    }
    return data;
  }
  function str(value, fallback = "") {
    return value === undefined || value === null ? fallback : String(value);
  }
  function num(value, fallback = 0) {
    return value === undefined || value === null ? fallback : Number(value);
  }
  function parseCompartment(raw) {
    return {
      logPos: num(raw.LogPos),
      columnSpan: Math.max(1, num(raw.ColumnSpan, 1)),
      rowSpan: Math.max(1, num(raw.RowSpan, 1)),
      product: str(raw.Product),
      batch: str(raw.Batch),
      availableQuantity: num(raw.AvailableQuantity),
      unitOfMeasure: str(raw.UnitOfMeasure),
      stockBlocked: Boolean(raw.StockBlocked)
    };
  }
  function parseTask(raw) {
    return {
      warehouseTask: str(raw.WarehouseTask),
      sourceLogPos: num(raw.SourceLogPos),
      product: str(raw.Product),
      productDescription: str(raw.ProductDescription),
      ean: str(raw.EAN),
      batch: str(raw.Batch),
      targetQuantity: num(raw.TargetQuantity),
      packedQuantity: num(raw.PackedQuantity),
      unitOfMeasure: str(raw.UnitOfMeasure, "EA"),
      unitWeight: num(raw.UnitWeight),
      weightUnit: str(raw.WeightUnit, "KG"),
      footprintX: Math.max(1, num(raw.FootprintX, 1)),
      footprintY: Math.max(1, num(raw.FootprintY, 1)),
      status: str(raw.Status, "OPEN")
    };
  }
  function parseSourceHu(data) {
    const raw = asRecord(data, "Expected a SourceHandlingUnit entity");
    const huId = str(raw.HandlingUnitExternalID).trim();
    if (!huId) throw new Error("Expected HandlingUnitExternalID on SourceHandlingUnit");
    return {
      warehouse: str(raw.Warehouse, WAREHOUSE),
      huId,
      workCenter: str(raw.WorkCenter, WORK_CENTER),
      sourceStorageBin: str(raw.SourceStorageBin),
      stagingBin: str(raw.StagingBin),
      columns: Math.max(1, num(raw.Columns, 1)),
      rows: Math.max(1, num(raw.Rows, 1)),
      warehouseOrder: str(raw.WarehouseOrder),
      outboundDeliveryOrder: str(raw.OutboundDeliveryOrder),
      customerName: str(raw.CustomerName),
      deliveryType: raw.DeliveryType === "EXPRESS" ? "EXPRESS" : "STANDARD",
      compartments: unwrapResults(raw.to_Compartment).map(parseCompartment),
      tasks: unwrapResults(raw.to_Task).map(parseTask)
    };
  }
  function parseShippingItem(raw) {
    return {
      itemNumber: str(raw.ItemNumber),
      sourceLogPos: num(raw.SourceLogPos),
      product: str(raw.Product),
      productDescription: str(raw.ProductDescription),
      batch: str(raw.Batch),
      quantity: num(raw.Quantity),
      unitOfMeasure: str(raw.UnitOfMeasure, "EA"),
      netWeight: num(raw.NetWeight),
      weightUnit: str(raw.WeightUnit, "KG"),
      gridColumn: Math.max(1, num(raw.GridColumn, 1)),
      gridRow: Math.max(1, num(raw.GridRow, 1)),
      columnSpan: Math.max(1, num(raw.ColumnSpan, 1)),
      rowSpan: Math.max(1, num(raw.RowSpan, 1))
    };
  }
  function parseShippingHu(data) {
    const raw = asRecord(data, "Expected a ShippingHandlingUnit entity");
    const shippingHu = str(raw.ShippingHU).trim();
    const etag = str(raw.__metadata?.etag).trim();
    if (!shippingHu || !etag) {
      throw new Error("Expected a ShippingHandlingUnit with an ETag");
    }
    return {
      shippingHu,
      packagingMaterial: str(raw.PackagingMaterial),
      packagingMaterialDesc: str(raw.PackagingMaterialDesc),
      tareWeight: num(raw.TareWeight),
      netWeight: num(raw.NetWeight),
      grossWeight: num(raw.GrossWeight),
      maxWeight: num(raw.MaxWeight),
      weightUnit: str(raw.WeightUnit, "KG"),
      gridCols: Math.max(1, num(raw.GridCols, 4)),
      gridRows: Math.max(1, num(raw.GridRows, 3)),
      weighed: Boolean(raw.Weighed),
      labelPrinted: Boolean(raw.LabelPrinted),
      isClosed: Boolean(raw.IsClosed),
      stagingTask: str(raw.StagingTask),
      stagingBin: str(raw.StagingBin),
      etag,
      items: unwrapResults(raw.to_Item).map(parseShippingItem)
    };
  }
  function parseShippingHuList(data) {
    return unwrapResults(data).map(parseShippingHu);
  }

  // #region doc:ewm-packstation-compartment-projection
  /**
   * Projects raw tote compartments + open Pick & Pack tasks into `CompartmentGrid`
   * items with shopfloor visual states:
   * - `error`: quality-blocked compartment or recorded exception
   * - `information`: active pick target (selected task's compartment)
   * - `warning`: open or partially picked compartment waiting for pick
   * - `success`: pick task confirmed
   * - `""`: empty or belongs to another warehouse order
   */
  function projectCompartments(compartments, tasks, selectedTaskId) {
    const taskByPos = new Map(tasks.map(t => [t.sourceLogPos, t]));
    return compartments.map(comp => {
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
        state: deriveCompartmentState(comp, task, selectedTaskId)
      };
    });
  }
  function deriveCompartmentState(comp, task, selectedTaskId) {
    if (comp.stockBlocked || task?.status === "EXCP") return "error";
    if (!task) return "";
    if (task.status === "CONF") return "success";
    if (task.warehouseTask === selectedTaskId) return "information";
    return "warning";
  }
  // #endregion doc:ewm-packstation-compartment-projection

  function isTaskOpen(task) {
    return Boolean(task && (task.status === "OPEN" || task.status === "PART"));
  }
  function findOpenTaskByScan(tasks, code) {
    const upper = code.trim().toUpperCase();
    return tasks.find(t => isTaskOpen(t) && (t.ean.toUpperCase() === upper || t.product.toUpperCase() === upper));
  }
  function computeWeightGauge(hu) {
    if (!hu || hu.maxWeight <= 0) return {
      percent: 0,
      state: "None"
    };
    const percent = Math.min(100, Math.round(hu.grossWeight / hu.maxWeight * 100));
    if (percent >= 95) return {
      percent,
      state: "Error"
    };
    if (percent >= 80) return {
      percent,
      state: "Warning"
    };
    return {
      percent,
      state: "Success"
    };
  }
  function computeSpaceGauge(hu) {
    if (!hu) return {
      usedCells: 0,
      totalCells: 0
    };
    const totalCells = Math.max(1, hu.gridCols * hu.gridRows);
    const usedCells = hu.items.reduce((sum, item) => sum + item.columnSpan * item.rowSpan, 0);
    return {
      usedCells,
      totalCells
    };
  }
  function derivePackstationState(sourceHu, selectedTask, activeShipHu, stale) {
    return {
      sourceHuLoaded: Boolean(sourceHu),
      deliveryType: sourceHu?.deliveryType ?? "STANDARD",
      selectedTaskOpen: isTaskOpen(selectedTask),
      activeShipHuExists: Boolean(activeShipHu),
      activeShipHuClosed: Boolean(activeShipHu?.isClosed),
      activeShipHuHasItems: Boolean(activeShipHu && activeShipHu.netWeight > 0),
      activeShipHuWeighed: Boolean(activeShipHu?.weighed),
      activeShipHuLabelPrinted: Boolean(activeShipHu?.labelPrinted),
      stale
    };
  }
  function packstationErrorKey(error) {
    switch (Number(error?.statusCode)) {
      case 404:
        return "ewmPackstation.error.notFound";
      case 412:
        return "ewmPackstation.error.conflict";
      case 400:
        return "ewmPackstation.error.rejected";
      default:
        return "ewmPackstation.error.failed";
    }
  }

  // #region doc:ewm-packstation-rules
  const hasSourceHu = s => s.sourceHuLoaded ? enabled() : disabled("ewmPackstation.reason.loadSourceFirst");
  const hasShipHu = all(hasSourceHu, s => s.activeShipHuExists ? enabled() : disabled("ewmPackstation.reason.createShipHuFirst"));
  const hasOpenShipHu = all(hasShipHu, s => s.activeShipHuClosed ? disabled("ewmPackstation.reason.shipHuClosed") : enabled());
  const hasOpenTask = all(hasSourceHu, s => s.selectedTaskOpen ? enabled() : disabled("ewmPackstation.reason.selectOpenTask"));
  const canPickPack = all(hasOpenShipHu, hasOpenTask);
  const hasPackedItems = all(hasOpenShipHu, s => s.activeShipHuHasItems ? enabled() : disabled("ewmPackstation.reason.packItemFirst"));
  const ewmPackstationRules = {
    scan: () => enabled(),
    createShippingHu: hasSourceHu,
    pickOne: canPickPack,
    pickAll: canPickPack,
    moveItem: hasOpenShipHu,
    unpackItem: hasPackedItems,
    reportException: hasOpenTask,
    weighHu: hasPackedItems,
    printLabel: hasShipHu,
    closeHu: all(hasPackedItems, s => s.stale ? disabled("ewmPackstation.reason.reloadFirst") : enabled(), s => s.activeShipHuWeighed ? enabled() : disabled("ewmPackstation.reason.weighFirst"), s => s.deliveryType === "EXPRESS" && !s.activeShipHuLabelPrinted ? disabled("ewmPackstation.reason.printLabelFirst") : enabled()),
    reloadHu: s => s.activeShipHuExists && s.stale ? enabled() : disabled("ewmPackstation.reason.notStale"),
    simulateConflict: hasOpenShipHu
  };
  // #endregion doc:ewm-packstation-rules
  var __exports = {
    __esModule: true
  };
  __exports.WAREHOUSE = WAREHOUSE;
  __exports.WORK_CENTER = WORK_CENTER;
  __exports.DEFAULT_SOURCE_BIN = DEFAULT_SOURCE_BIN;
  __exports.DEFAULT_STAGING_BIN = DEFAULT_STAGING_BIN;
  __exports.initialEwmPackstationState = initialEwmPackstationState;
  __exports.classifyScan = classifyScan;
  __exports.sourceHuPath = sourceHuPath;
  __exports.shippingHuPath = shippingHuPath;
  __exports.parseSourceHu = parseSourceHu;
  __exports.parseShippingHu = parseShippingHu;
  __exports.parseShippingHuList = parseShippingHuList;
  __exports.projectCompartments = projectCompartments;
  __exports.isTaskOpen = isTaskOpen;
  __exports.findOpenTaskByScan = findOpenTaskByScan;
  __exports.computeWeightGauge = computeWeightGauge;
  __exports.computeSpaceGauge = computeSpaceGauge;
  __exports.derivePackstationState = derivePackstationState;
  __exports.packstationErrorKey = packstationErrorKey;
  __exports.ewmPackstationRules = ewmPackstationRules;
  return __exports;
});
//# sourceMappingURL=ewmPackstation-dbg.js.map
