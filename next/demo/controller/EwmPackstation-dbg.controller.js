sap.ui.define(["sap/ui/core/library", "sap/ui/core/message/MessageType", "sap/ui/model/Filter", "sap/ui/model/FilterOperator", "sap/ui/model/json/JSONModel", "ui5/misc/util/actions/ActionState", "ui5/misc/util/focus/FocusHandler", "ui5/misc/util/odata/ODataErrorParser", "ui5/misc/util/odata/ODataV2ModelPromisifier", "../model/ewmPackstation", "../model/formatter", "./BaseController"], function (sap_ui_core_library, MessageType, Filter, FilterOperator, JSONModel, __ActionState, __FocusHandler, __ui5_misc_util_odata_ODataErrorParser, __ui5_misc_util_odata_ODataV2ModelPromisifier, ___model_ewmPackstation, ___model_formatter, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const ActionState = _interopRequireDefault(__ActionState);
  const FocusHandler = _interopRequireDefault(__FocusHandler);
  const extractODataErrorText = __ui5_misc_util_odata_ODataErrorParser["extractODataErrorText"];
  const HTTPMethod = __ui5_misc_util_odata_ODataV2ModelPromisifier["HTTPMethod"];
  const classifyScan = ___model_ewmPackstation["classifyScan"];
  const computeSpaceGauge = ___model_ewmPackstation["computeSpaceGauge"];
  const computeWeightGauge = ___model_ewmPackstation["computeWeightGauge"];
  const DEFAULT_SOURCE_BIN = ___model_ewmPackstation["DEFAULT_SOURCE_BIN"];
  const DEFAULT_STAGING_BIN = ___model_ewmPackstation["DEFAULT_STAGING_BIN"];
  const derivePackstationState = ___model_ewmPackstation["derivePackstationState"];
  const ewmPackstationRules = ___model_ewmPackstation["ewmPackstationRules"];
  const findOpenTaskByScan = ___model_ewmPackstation["findOpenTaskByScan"];
  const initialEwmPackstationState = ___model_ewmPackstation["initialEwmPackstationState"];
  const isTaskOpen = ___model_ewmPackstation["isTaskOpen"];
  const packstationErrorKey = ___model_ewmPackstation["packstationErrorKey"];
  const parseShippingHu = ___model_ewmPackstation["parseShippingHu"];
  const parseShippingHuList = ___model_ewmPackstation["parseShippingHuList"];
  const parseSourceHu = ___model_ewmPackstation["parseSourceHu"];
  const projectCompartments = ___model_ewmPackstation["projectCompartments"];
  const shippingHuPath = ___model_ewmPackstation["shippingHuPath"];
  const sourceHuPath = ___model_ewmPackstation["sourceHuPath"];
  const WAREHOUSE = ___model_ewmPackstation["WAREHOUSE"];
  const WORK_CENTER = ___model_ewmPackstation["WORK_CENTER"];
  const decimal2 = ___model_formatter["decimal2"];
  const BaseController = _interopRequireDefault(__BaseController);
  function emptyViewData() {
    return {
      warehouse: WAREHOUSE,
      workCenter: WORK_CENTER,
      defaultSourceBin: DEFAULT_SOURCE_BIN,
      defaultStagingBin: DEFAULT_STAGING_BIN,
      sourceHu: null,
      compartments: [],
      selectedTaskId: "",
      selectedTask: null,
      selectedTaskRemaining: 0,
      selectedCompartmentKey: "",
      shippingHus: [],
      activeShipHuId: "",
      activeShipHu: null,
      weightGauge: {
        percent: 0,
        state: "None"
      },
      spaceGauge: {
        usedCells: 0,
        totalCells: 0
      },
      destViewMode: "layout",
      dialogOpen: false,
      stale: false,
      deliveryProgressText: "",
      deliveryComplete: false,
      dialog: {
        packagingMaterial: "CART-M",
        exceptionCode: "BIDP",
        exceptionNote: ""
      }
    };
  }

  /**
   * Goods-to-Person Pick & Pack Workstation (PK01) showcase controller.
   *
   * @namespace demo.util.app.controller
   */
  const EwmPackstation = BaseController.extend("demo.util.app.controller.EwmPackstation", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.destroyed = false;
      this.active = true;
      this.visitEpoch = 0;
      this.sourceHu = null;
      this.shippingHus = [];
      this.selectedTaskId = "";
      this.activeShipHuId = "";
      this.staleHuIds = new Set();
    },
    onInit: function _onInit() {
      const view = this.getView();
      const owner = this.getOwnerComponent();
      this.odata = owner.getEwmPackstationService();
      this.messages = owner.getMessageHandler();
      this.focusHandler = new FocusHandler(view);
      this.wsModel = new JSONModel(emptyViewData());
      this.actions = new ActionState({
        state: {
          ...initialEwmPackstationState
        },
        rules: ewmPackstationRules,
        explainWhenDisabled: ["pickOne", "pickAll", "weighHu", "closeHu"],
        dropWhileBusy: true,
        i18n: owner.getModel("i18n"),
        handlers: {
          scan: code => typeof code === "string" ? this.handleScan(code) : undefined,
          createShippingHu: () => this.createShippingHu(),
          pickOne: () => this.confirmSelectedTask(1),
          pickAll: () => this.confirmSelectedTask("all"),
          moveItem: payload => typeof payload === "object" && payload !== null ? this.movePackedItem(payload) : undefined,
          unpackItem: item => typeof item === "object" && item !== null ? this.unpackShippingItem(item) : undefined,
          reportException: () => this.submitException(),
          weighHu: () => this.weighActiveHu(),
          printLabel: () => this.printActiveLabel(),
          closeHu: () => this.closeActiveHu(),
          reloadHu: () => this.reloadActiveHu(),
          simulateConflict: () => this.simulateExternalConflict()
        }
      });
      view.setModel(this.wsModel, "ws");
      view.setModel(this.actions.getModel(), "actions");
      this.getRouter()?.attachRouteMatched(this.onRouteMatched, this);
      void this.getResourceBundle().then(bundle => {
        if (!this.destroyed) {
          this.bundle = bundle;
        }
      });
    },
    onExit: function _onExit() {
      this.destroyed = true;
      this.active = false;
      this.visitEpoch += 1;
      this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
      this.activeDialog?.destroy();
      this.activeDialog = undefined;
      this.actions.destroy();
      this.focusHandler.destroy();
      this.wsModel.destroy();
    },
    onRouteMatched: function _onRouteMatched(event) {
      if (event.getParameter("name") === "ewmPackstation") {
        this.active = true;
        this.focusHandler.set("workstationScanInput");
        return;
      }
      if (!this.active) return;
      this.active = false;
      this.visitEpoch += 1;
      this.activeDialog?.destroy();
      this.activeDialog = undefined;
      this.focusHandler.clear();
      this.resetLocalState();
    },
    resetLocalState: function _resetLocalState() {
      this.sourceHu = null;
      this.shippingHus = [];
      this.selectedTaskId = "";
      this.activeShipHuId = "";
      this.staleHuIds.clear();
      this.wsModel.setData(emptyViewData());
      this.actions.setState({
        ...initialEwmPackstationState
      });
      this.actions.setMessage("", "Information");
    },
    isStaleVisit: function _isStaleVisit(epoch) {
      return this.destroyed || !this.active || epoch !== this.visitEpoch;
    },
    onScan: function _onScan(event) {
      this.submitScan(event.getParameter("value"));
    },
    onQuickScan: function _onQuickScan(barcode) {
      this.submitScan(barcode);
    },
    onQuickScanActiveEan: function _onQuickScanActiveEan() {
      this.submitScan(this.getSelectedTask()?.ean);
    },
    submitScan: function _submitScan(code) {
      if (typeof code === "string" && code && !this.activeDialog) {
        void this.onAction("scan", code);
      }
    },
    onAction: async function _onAction(action, arg) {
      const result = await this.actions.execute(action, arg);
      if (this.destroyed) return;
      const message = String(this.actions.getModel().getProperty("/message") ?? "");
      if (message) {
        this.announce(message, result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite);
      }
    },
    // #region doc:ewm-packstation-bidirectional-sync
    onCompartmentPress: function _onCompartmentPress(event) {
      const logPos = Number(event.getParameter("key"));
      const task = this.sourceHu?.tasks.find(t => t.sourceLogPos === logPos);
      if (!task || !event.getParameter("selected")) {
        // Veto empty/other-WO taps and accidental toggle-off so the active pick target stays locked.
        event.preventDefault();
        return;
      }
      this.selectedTaskId = task.warehouseTask;
      this.syncViewModel();
    },
    onTaskSelectionChange: function _onTaskSelectionChange(event) {
      const item = event.getParameter("listItem");
      const ctx = item?.getBindingContext("ws");
      const taskId = ctx?.getProperty("warehouseTask");
      if (typeof taskId === "string") {
        this.selectedTaskId = taskId;
        this.syncViewModel();
      }
    },
    // #endregion doc:ewm-packstation-bidirectional-sync
    onShippingHuChange: function _onShippingHuChange(event) {
      const key = event.getParameter("selectedItem")?.getKey();
      if (key) {
        this.activeShipHuId = key;
        this.syncViewModel();
      }
    },
    onPackedItemDrop: function _onPackedItemDrop(event) {
      if (!event.getParameter("result")?.success) return;
      const itemKey = event.getParameter("draggedItem")?.getKey();
      const col = event.getParameter("targetColumn");
      const row = event.getParameter("targetRow");
      if (itemKey && col && row && (col !== event.getParameter("sourceColumn") || row !== event.getParameter("sourceRow"))) {
        void this.onAction("moveItem", {
          itemKey,
          col,
          row
        });
      }
    },
    onUnpackItem: function _onUnpackItem(event) {
      const item = event.getSource().getBindingContext("ws")?.getObject();
      if (item) {
        void this.onAction("unpackItem", item);
      }
    },
    onOpenCreateShippingHu: function _onOpenCreateShippingHu() {
      if (!this.sourceHu || this.activeDialog || this.actions.getModel().getProperty("/busy")) return;
      this.wsModel.setProperty("/dialog/packagingMaterial", "CART-M");
      this.openModal("ewmCreateShippingHu", "EwmCreateShippingHu");
    },
    onOpenReportException: function _onOpenReportException() {
      if (!isTaskOpen(this.getSelectedTask()) || this.activeDialog || this.actions.getModel().getProperty("/busy")) {
        return;
      }
      this.wsModel.setProperty("/dialog/exceptionCode", "BIDP");
      this.wsModel.setProperty("/dialog/exceptionNote", "");
      this.openModal("ewmReportException", "EwmReportException");
    },
    onCloseActiveDialog: function _onCloseActiveDialog() {
      this.activeDialog?.close();
    },
    onEscapeDialog: function _onEscapeDialog(promise) {
      if (this.actions.getModel().getProperty("/busy")) {
        promise.reject();
      } else {
        promise.resolve();
      }
    },
    openModal: function _openModal(id, fragmentName) {
      const provider = this.getOwnerComponent().getDialogManager().open({
        id,
        owner: this.getView(),
        fragmentName
      });
      this.activeDialog = provider;
      this.wsModel.setProperty("/dialogOpen", true);
      void provider.once("afterClose").catch(() => undefined).finally(() => {
        if (this.activeDialog !== provider) return;
        this.activeDialog = undefined;
        if (!this.destroyed) {
          this.wsModel.setProperty("/dialogOpen", false);
        }
        this.refocusScanner();
      });
    },
    runAsync: async function _runAsync(subject, work, opts = {}) {
      const {
        refocus = true,
        onError
      } = opts;
      const epoch = this.visitEpoch;
      try {
        await work(epoch);
        if (this.isStaleVisit(epoch)) return;
        if (refocus) this.refocusScanner();
      } catch (error) {
        if (this.isStaleVisit(epoch)) return;
        onError?.(error);
        this.showHttpError(error, subject, refocus ? () => this.refocusScanner() : undefined);
      }
    },
    handleScan: async function _handleScan(raw) {
      const intent = classifyScan(raw);
      if (!intent) return;
      if (intent.kind === "sourceHu") {
        await this.loadSourceHu(intent.code);
        return;
      }
      if (intent.kind === "shippingHu") {
        this.selectScannedShippingHu(intent.code);
        return;
      }
      await this.handleProductScan(intent.code);
    },
    fetchWorkstation: async function _fetchWorkstation(huId, knownOdo) {
      const readSource = () => this.odata.read(sourceHuPath(huId), {
        urlParameters: {
          $expand: "to_Compartment,to_Task"
        },
        parse: parseSourceHu
      });
      const readShipping = odo => this.odata.read("/ShippingHandlingUnitSet", {
        filters: [new Filter("OutboundDeliveryOrder", FilterOperator.EQ, odo)],
        urlParameters: {
          $expand: "to_Item"
        },
        parse: parseShippingHuList
      });
      if (knownOdo) {
        const [loaded, shipHus] = await Promise.all([readSource(), readShipping(knownOdo)]);
        return {
          loaded,
          shipHus
        };
      }
      const loaded = await readSource();
      const shipHus = await readShipping(loaded.outboundDeliveryOrder);
      return {
        loaded,
        shipHus
      };
    },
    loadSourceHu: async function _loadSourceHu(huId) {
      await this.runAsync(huId, async epoch => {
        const {
          loaded,
          shipHus
        } = await this.fetchWorkstation(huId);
        if (this.isStaleVisit(epoch)) return;
        this.sourceHu = loaded;
        this.shippingHus = shipHus;
        this.staleHuIds.clear();
        this.selectedTaskId = loaded.tasks.find(isTaskOpen)?.warehouseTask ?? loaded.tasks[0]?.warehouseTask ?? "";
        this.activeShipHuId = shipHus.find(h => !h.isClosed)?.shippingHu ?? shipHus[0]?.shippingHu ?? "";
        this.syncViewModel();
        this.messages.showInfo(this.text("ewmPackstation.msgSourceLoaded", loaded.huId, loaded.outboundDeliveryOrder));
      });
    },
    selectScannedShippingHu: function _selectScannedShippingHu(huId) {
      const match = this.shippingHus.find(h => h.shippingHu.toUpperCase() === huId);
      if (!match) {
        this.warnAndRefocus(this.text("ewmPackstation.error.notFound", huId));
        return;
      }
      this.activeShipHuId = match.shippingHu;
      this.syncViewModel();
      this.messages.showInfo(this.text("ewmPackstation.msgShipHuSelected", match.shippingHu));
      this.refocusScanner();
    },
    handleProductScan: async function _handleProductScan(code) {
      if (!this.sourceHu) {
        this.warnAndRefocus(this.text("ewmPackstation.reason.loadSourceFirst"));
        return;
      }
      const task = findOpenTaskByScan(this.sourceHu.tasks, code);
      if (!task) {
        this.warnAndRefocus(this.text("ewmPackstation.msgNoTaskForScan", code));
        return;
      }
      this.selectedTaskId = task.warehouseTask;
      this.syncViewModel();
      const availability = this.actions.getAvailability("pickOne");
      if (availability !== "enabled") {
        const reason = String(this.actions.getModel().getProperty("/pickOne/reason") ?? "");
        if (reason) {
          this.warnAndRefocus(reason);
        } else {
          this.refocusScanner();
        }
        return;
      }
      await this.confirmSelectedTask(1);
    },
    createShippingHu: async function _createShippingHu() {
      if (!this.sourceHu) return;
      const odo = this.sourceHu.outboundDeliveryOrder;
      const pkgMat = String(this.wsModel.getProperty("/dialog/packagingMaterial") ?? "CART-M");
      await this.runAsync(pkgMat, async epoch => {
        const created = await this.odata.callFunction("/CreateShippingHU", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            OutboundDeliveryOrder: odo,
            PackagingMaterial: pkgMat
          },
          parse: parseShippingHu
        });
        if (this.isStaleVisit(epoch)) return;
        this.shippingHus = [...this.shippingHus, created];
        this.activeShipHuId = created.shippingHu;
        this.staleHuIds.delete(created.shippingHu);
        this.syncViewModel();
        this.messages.showSuccess(this.text("ewmPackstation.msgShipHuCreated", created.shippingHu));
        this.activeDialog?.close();
      }, {
        refocus: false
      });
    },
    confirmSelectedTask: async function _confirmSelectedTask(mode) {
      const task = this.getSelectedTask();
      const shipHu = this.getActiveShipHu();
      if (!this.sourceHu || !task || !shipHu) return;
      const remaining = Math.max(0, task.targetQuantity - task.packedQuantity);
      const qty = mode === "all" ? remaining : Math.min(1, remaining);
      if (qty <= 0) return;
      await this.runAsync(task.warehouseTask, async epoch => {
        await this.odata.callFunction("/ConfirmPickPackTask", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            WarehouseTask: task.warehouseTask,
            ShippingHU: shipHu.shippingHu,
            Quantity: qty.toFixed(3)
          }
        });
        if (this.isStaleVisit(epoch)) return;
        await this.refreshWorkstation(epoch);
        if (this.isStaleVisit(epoch)) return;
        this.messages.showSuccess(this.text("ewmPackstation.msgPacked", String(qty), task.unitOfMeasure, task.product, shipHu.shippingHu));
      });
    },
    movePackedItem: async function _movePackedItem(payload) {
      const shipHu = this.getActiveShipHu();
      if (!shipHu) return;
      await this.runAsync(payload.itemKey, async epoch => {
        await this.odata.callFunction("/MovePackedItem", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            ShippingHU: shipHu.shippingHu,
            ItemNumber: payload.itemKey,
            GridColumn: String(payload.col),
            GridRow: String(payload.row)
          }
        });
        if (this.isStaleVisit(epoch)) return;
        await this.refreshWorkstation(epoch);
      });
    },
    unpackShippingItem: async function _unpackShippingItem(item) {
      const shipHu = this.getActiveShipHu();
      if (!this.sourceHu || !shipHu) return;
      await this.runAsync(item.itemNumber, async epoch => {
        await this.odata.callFunction("/UnpackShippingItem", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            ShippingHU: shipHu.shippingHu,
            ItemNumber: item.itemNumber
          }
        });
        if (this.isStaleVisit(epoch)) return;
        await this.refreshWorkstation(epoch);
        if (this.isStaleVisit(epoch)) return;
        this.messages.showInfo(this.text("ewmPackstation.msgUnpacked", String(item.quantity), item.unitOfMeasure, item.product, String(item.sourceLogPos)));
      });
    },
    submitException: async function _submitException() {
      const task = this.getSelectedTask();
      if (!this.sourceHu || !task) return;
      const code = String(this.wsModel.getProperty("/dialog/exceptionCode") ?? "BIDP");
      const note = String(this.wsModel.getProperty("/dialog/exceptionNote") ?? "").trim();
      await this.runAsync(task.warehouseTask, async epoch => {
        await this.odata.callFunction("/ReportPackException", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            WarehouseTask: task.warehouseTask,
            ExceptionCode: code,
            Note: note
          }
        });
        if (this.isStaleVisit(epoch)) return;
        await this.refreshWorkstation(epoch);
        if (this.isStaleVisit(epoch)) return;
        this.activeDialog?.close();
        this.messages.showSuccess(this.text("ewmPackstation.msgException", code, task.warehouseTask));
      }, {
        refocus: false
      });
    },
    weighActiveHu: async function _weighActiveHu() {
      const shipHu = this.getActiveShipHu();
      if (!shipHu) return;
      await this.runAsync(shipHu.shippingHu, async epoch => {
        const updated = await this.odata.callFunction("/WeighShippingHU", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            ShippingHU: shipHu.shippingHu
          },
          parse: parseShippingHu
        });
        if (this.isStaleVisit(epoch)) return;
        this.replaceShippingHu(updated, true);
        this.messages.showSuccess(this.text("ewmPackstation.msgWeighed", updated.shippingHu, decimal2(updated.grossWeight), updated.weightUnit));
      });
    },
    printActiveLabel: async function _printActiveLabel() {
      const shipHu = this.getActiveShipHu();
      if (!shipHu) return;
      await this.runAsync(shipHu.shippingHu, async epoch => {
        const updated = await this.odata.callFunction("/PrintShippingLabel", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            ShippingHU: shipHu.shippingHu
          },
          parse: parseShippingHu
        });
        if (this.isStaleVisit(epoch)) return;
        this.replaceShippingHu(updated, true);
        this.messages.showSuccess(this.text("ewmPackstation.msgLabelPrinted", updated.shippingHu));
      });
    },
    // #region doc:ewm-packstation-close-etag
    closeActiveHu: async function _closeActiveHu() {
      const shipHu = this.getActiveShipHu();
      if (!shipHu) return;
      await this.runAsync(shipHu.shippingHu, async epoch => {
        const closed = await this.odata.callFunction("/CloseShippingHU", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            ShippingHU: shipHu.shippingHu
          },
          eTag: shipHu.etag,
          parse: parseShippingHu
        });
        if (this.isStaleVisit(epoch)) return;
        this.staleHuIds.delete(closed.shippingHu);
        this.replaceShippingHu(closed, true);
        this.messages.showSuccess(this.text("ewmPackstation.msgClosed", closed.shippingHu, closed.stagingTask, closed.stagingBin));
      }, {
        onError: error => {
          if (packstationErrorKey(error) === "ewmPackstation.error.conflict") {
            this.staleHuIds.add(shipHu.shippingHu);
            this.syncViewModel();
          }
        }
      });
    },
    // #endregion doc:ewm-packstation-close-etag
    reloadActiveHu: async function _reloadActiveHu() {
      const shipHu = this.getActiveShipHu();
      if (!shipHu) return;
      await this.runAsync(shipHu.shippingHu, async epoch => {
        const fresh = await this.odata.read(shippingHuPath(shipHu.shippingHu), {
          urlParameters: {
            $expand: "to_Item"
          },
          parse: parseShippingHu
        });
        if (this.isStaleVisit(epoch)) return;
        this.staleHuIds.delete(fresh.shippingHu);
        this.replaceShippingHu(fresh, false);
        this.messages.showInfo(this.text("ewmPackstation.msgReloaded", fresh.shippingHu));
      });
    },
    simulateExternalConflict: async function _simulateExternalConflict() {
      const shipHu = this.getActiveShipHu();
      if (!shipHu) return;
      await this.runAsync(shipHu.shippingHu, async epoch => {
        await this.odata.callFunction("/SimulateExternalHUChange", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: WAREHOUSE,
            ShippingHU: shipHu.shippingHu
          }
        });
        if (this.isStaleVisit(epoch)) return;
        this.messages.showInfo(this.text("ewmPackstation.msgSimulated", shipHu.shippingHu));
      });
    },
    refreshWorkstation: async function _refreshWorkstation(epoch) {
      if (!this.sourceHu) return;
      const {
        loaded,
        shipHus
      } = await this.fetchWorkstation(this.sourceHu.huId, this.sourceHu.outboundDeliveryOrder);
      if (this.isStaleVisit(epoch)) return;
      this.sourceHu = loaded;
      this.shippingHus = shipHus;
      for (const hu of shipHus) {
        this.staleHuIds.delete(hu.shippingHu);
      }
      const currentTask = loaded.tasks.find(t => t.warehouseTask === this.selectedTaskId);
      if (!isTaskOpen(currentTask)) {
        this.selectedTaskId = loaded.tasks.find(isTaskOpen)?.warehouseTask ?? currentTask?.warehouseTask ?? "";
      }
      this.syncViewModel();
    },
    replaceShippingHu: function _replaceShippingHu(updated, preserveItems) {
      const prev = preserveItems ? this.shippingHus.find(h => h.shippingHu === updated.shippingHu) : undefined;
      const merged = prev ? {
        ...updated,
        items: prev.items
      } : updated;
      this.staleHuIds.delete(merged.shippingHu);
      this.shippingHus = this.shippingHus.map(h => h.shippingHu === merged.shippingHu ? merged : h);
      this.syncViewModel();
    },
    getSelectedTask: function _getSelectedTask() {
      return this.sourceHu?.tasks.find(t => t.warehouseTask === this.selectedTaskId) ?? null;
    },
    getActiveShipHu: function _getActiveShipHu() {
      return this.shippingHus.find(h => h.shippingHu === this.activeShipHuId) ?? null;
    },
    syncViewModel: function _syncViewModel() {
      const selectedTask = this.getSelectedTask();
      const activeShipHu = this.getActiveShipHu();
      const isStale = Boolean(activeShipHu && this.staleHuIds.has(activeShipHu.shippingHu));
      const tasks = this.sourceHu?.tasks ?? [];
      const compartments = this.sourceHu ? projectCompartments(this.sourceHu.compartments, tasks, this.selectedTaskId) : [];
      const doneCount = tasks.filter(t => t.status === "CONF" || t.status === "EXCP").length;
      const current = this.wsModel.getData();
      this.wsModel.setData({
        ...current,
        sourceHu: this.sourceHu,
        compartments,
        selectedTaskId: this.selectedTaskId,
        selectedTask,
        selectedTaskRemaining: selectedTask ? Math.max(0, selectedTask.targetQuantity - selectedTask.packedQuantity) : 0,
        selectedCompartmentKey: selectedTask ? String(selectedTask.sourceLogPos) : "",
        shippingHus: this.shippingHus,
        activeShipHuId: this.activeShipHuId,
        activeShipHu,
        weightGauge: computeWeightGauge(activeShipHu),
        spaceGauge: computeSpaceGauge(activeShipHu),
        stale: isStale,
        deliveryProgressText: `${doneCount} / ${tasks.length}`,
        deliveryComplete: tasks.length > 0 && doneCount === tasks.length
      });
      this.actions.setState(derivePackstationState(this.sourceHu, selectedTask, activeShipHu, isStale));
    },
    showHttpError: function _showHttpError(error, subject, onClose) {
      const key = packstationErrorKey(error);
      const fallback = this.text(key, subject);
      const text = key === "ewmPackstation.error.rejected" ? extractODataErrorText(error, {
        fallback
      }) ?? fallback : fallback;
      this.messages.handleHttpError(error, text, {
        type: key === "ewmPackstation.error.conflict" ? MessageType.Warning : undefined,
        onClose
      });
    },
    warnAndRefocus: function _warnAndRefocus(message) {
      this.messages.showWarning(message, {
        onClose: () => this.refocusScanner()
      });
    },
    refocusScanner: function _refocusScanner() {
      if (!this.destroyed && this.active) {
        this.focusHandler.set("workstationScanInput");
      }
    },
    text: function _text(key, ...args) {
      return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
    }
  });
  return EwmPackstation;
});
//# sourceMappingURL=EwmPackstation-dbg.controller.js.map
