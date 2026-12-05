sap.ui.define(["sap/m/MessageToast", "sap/ui/core/library", "sap/ui/model/Filter", "sap/ui/model/FilterOperator", "sap/ui/model/Sorter", "sap/ui/model/json/TypedJSONModel", "ui5/misc/util/odata/ODataV2ModelPromisifier", "demo/util/app/thirdparty/zod", "./BaseController"], function (MessageToast, sap_ui_core_library, Filter, FilterOperator, Sorter, TypedJSONModel, __ui5_misc_util_odata_ODataV2ModelPromisifier, __zod, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const HTTPMethod = __ui5_misc_util_odata_ODataV2ModelPromisifier["HTTPMethod"];
  const z = __zod["z"];
  const BaseController = _interopRequireDefault(__BaseController);
  const DEMO_ORDER = "1000001";
  const DEMO_CREATED_ORDER = "9999999";

  // #region doc:odata-v4-constants
  /** Schema namespace of the V4 service, for the qualified name in _confirmTask. */
  const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";
  const V4_ORDER = {
    entitySet: "WarehouseOrder",
    key: {
      Warehouse: "1710",
      WarehouseOrder: "1000001"
    }
  };
  const V4_ORDER_SELECT = {
    $select: "Warehouse,WarehouseOrder,WarehouseOrderStatus"
  };
  // #endregion doc:odata-v4-constants

  // #region doc:odata-zod-schema
  /** The V2 and V4 order fields the demo relies on; other properties pass through. */
  const WarehouseOrder = z.looseObject({
    Warehouse: z.string(),
    WarehouseOrder: z.string(),
    WarehouseOrderStatus: z.string()
  });
  // #endregion doc:odata-zod-schema

  // #region doc:odata-v4-task-schema
  /** The V4 `WarehouseTask` fields the demo relies on; other properties pass through. */
  const V4Task = z.looseObject({
    Warehouse: z.string(),
    WarehouseTask: z.string(),
    WarehouseOrder: z.string(),
    WarehouseTaskStatus: z.string()
  });
  // #endregion doc:odata-v4-task-schema

  // #region doc:odata-require-array
  /** A function parser: returns the value or throws, here to demand a collection. */
  function requireArray(value) {
    if (!Array.isArray(value)) throw new Error("Expected a list of tasks");
    return value;
  }
  // #endregion doc:odata-require-array
  /**
   * @namespace demo.util.app.controller
   */
  const ODataPromisifier = BaseController.extend("demo.util.app.controller.ODataPromisifier", {
    onInit: function _onInit() {
      const view = this.getView();
      this._odata = this.getOwnerComponent().getODataService();
      this._odataV4 = this.getOwnerComponent().getODataV4Helper();
      const resultState = {
        operation: "",
        status: "",
        elapsedMs: 0,
        payload: ""
      };
      view.setModel(new TypedJSONModel(resultState), "result");
    },
    onV2Read: async function _onV2Read() {
      await this._run("odataPromisifier.read", () => this._odata.read(this._orderKey(DEMO_ORDER), {
        parse: WarehouseOrder
      }));
    },
    onV2ReadFiltered: async function _onV2ReadFiltered() {
      await this._run("odataPromisifier.readFiltered", () => this._odata.read("/WarehouseTaskSet", {
        filters: [new Filter("WarehouseOrder", FilterOperator.EQ, "1000002")],
        sorters: [new Sorter("WarehouseTask", true)]
      }));
    },
    onV2ReadExpand: async function _onV2ReadExpand() {
      await this._run("odataPromisifier.readExpand", () => this._odata.read(this._orderKey(DEMO_ORDER), {
        urlParameters: {
          $expand: "to_WarehouseTask"
        }
      }));
    },
    onV2Create: async function _onV2Create() {
      await this._run("odataPromisifier.create", () => this._odata.create("/WarehouseOrderSet", {
        Warehouse: "1710",
        WarehouseOrder: "9999999",
        WarehouseOrderStatus: "OPEN",
        WarehouseOrderStatusName: "Open",
        CreationDateTime: `/Date(${Date.now()})/`,
        ExecutingResource: null,
        TotalWeight: "1.000",
        WeightUnit: "KG"
      }));
    },
    onV2Update: async function _onV2Update() {
      await this._run("odataPromisifier.update", () => this._odata.update(this._orderKey(DEMO_CREATED_ORDER), {
        TotalWeight: "2.000"
      }));
    },
    onV2UpdateIfMatch: async function _onV2UpdateIfMatch() {
      await this._run("odataPromisifier.updateIfMatch", () => this._odata.update(this._orderKey(DEMO_CREATED_ORDER), {
        TotalWeight: "2.000"
      }, {
        eTag: "*"
      }));
    },
    onV2Remove: async function _onV2Remove() {
      await this._run("odataPromisifier.remove", () => this._odata.remove(this._orderKey(DEMO_CREATED_ORDER)));
    },
    onV2ReadCreated: async function _onV2ReadCreated() {
      await this._run("odataPromisifier.readCreated", () => this._odata.read(this._orderKey(DEMO_CREATED_ORDER), {
        parse: WarehouseOrder
      }));
    },
    // #region doc:odata-v2-lock
    onV2Lock: async function _onV2Lock() {
      await this._run("odataPromisifier.lock", () => this._odata.callFunction("/LockWarehouseOrder", {
        httpMethod: HTTPMethod.POST,
        urlParameters: {
          Warehouse: "1710",
          WarehouseOrder: "1000001"
        }
      }));
    },
    // #endregion doc:odata-v2-lock
    onV2Unlock: async function _onV2Unlock() {
      await this._run("odataPromisifier.unlock", () => this._odata.callFunction("/UnlockWarehouseOrder", {
        httpMethod: HTTPMethod.POST,
        urlParameters: {
          Warehouse: "1710",
          WarehouseOrder: "1000001"
        }
      }));
    },
    onV2Confirm: async function _onV2Confirm() {
      await this._run("odataPromisifier.confirm", () => this._odata.callFunction("/ConfirmWarehouseTaskProduct", {
        httpMethod: HTTPMethod.POST,
        urlParameters: {
          Warehouse: "1710",
          WarehouseTask: "2000002",
          ActualQuantity: "1.000",
          UnitOfMeasure: "PC"
        }
      }));
    },
    // #region doc:odata-v2-confirm-locked
    onV2ConfirmLocked: async function _onV2ConfirmLocked() {
      await this._run("odataPromisifier.confirmLocked", () => this._odata.callFunction("/ConfirmWarehouseTaskProduct", {
        httpMethod: HTTPMethod.POST,
        urlParameters: {
          Warehouse: "1710",
          WarehouseTask: "2000010",
          ActualQuantity: "1.000",
          UnitOfMeasure: "PC"
        }
      }));
    },
    // #endregion doc:odata-v2-confirm-locked
    // #region doc:odata-v4-reads
    onV4Read: async function _onV4Read() {
      await this._run("odataPromisifier.v4Read", () => this._odataV4.requestObject(V4_ORDER, {
        parameters: V4_ORDER_SELECT,
        parse: WarehouseOrder
      }));
    },
    onV4ReadMissing: async function _onV4ReadMissing() {
      await this._run("odataPromisifier.v4ReadMissing", () => this._odataV4.requestObject({
        entitySet: "WarehouseOrder",
        key: {
          Warehouse: "1710",
          WarehouseOrder: "1000999"
        }
      }, {
        parameters: V4_ORDER_SELECT,
        parse: WarehouseOrder
      }));
    },
    onV4ParseFailure: async function _onV4ParseFailure() {
      await this._run("odataPromisifier.v4ParseFailure", () => this._odataV4.requestObject(V4_ORDER, {
        parameters: V4_ORDER_SELECT,
        parse: WarehouseOrder.extend({
          WarehouseOrderStatus: z.literal("LOCK")
        })
      }));
    },
    // #endregion doc:odata-v4-reads
    onV4ReadIncompleteKey: async function _onV4ReadIncompleteKey() {
      await this._run("odataPromisifier.v4ReadIncompleteKey", () => this._odataV4.requestObject({
        entitySet: "WarehouseOrder",
        key: {
          Warehouse: "1710"
        }
      }));
    },
    onV4InvokeUnknown: async function _onV4InvokeUnknown() {
      await this._run("odataPromisifier.v4InvokeUnknown", () => this._odataV4.invoke("NoSuchOperation"));
    },
    // #region doc:odata-v4-list
    onV4ListTasks: async function _onV4ListTasks() {
      await this._run("odataPromisifier.v4ListTasks", () => this._odataV4.requestList("/WarehouseTask", {
        filters: new Filter("WarehouseOrder", FilterOperator.EQ, "1000002"),
        sorters: new Sorter("WarehouseTask", true),
        length: 2,
        parameters: {
          $select: "Warehouse,WarehouseTask,WarehouseOrder,WarehouseTaskStatus"
        },
        parse: requireArray
      }));
    },
    // #endregion doc:odata-v4-list
    onCopyResult: async function _onCopyResult() {
      const model = this.getView().getModel("result");
      const bundle = await this.getResourceBundle();
      let key = "odataPromisifier.copied";
      try {
        await navigator.clipboard.writeText(model.getProperty("/payload"));
      } catch {
        key = "odataPromisifier.copyFailed";
      }
      const text = bundle.getText(key) ?? "";
      MessageToast.show(text);
      this.announce(text, InvisibleMessageMode.Polite);
    },
    // #region doc:odata-v4-lock-unlock
    onV4Lock: async function _onV4Lock() {
      await this._run("odataPromisifier.v4Lock", () => this._odataV4.invoke("LockWarehouseOrder", {
        entity: V4_ORDER,
        parse: WarehouseOrder
      }));
    },
    onV4Unlock: async function _onV4Unlock() {
      await this._run("odataPromisifier.v4Unlock", () => this._odataV4.invoke("UnlockWarehouseOrder", {
        entity: V4_ORDER,
        parse: WarehouseOrder
      }));
    },
    // #endregion doc:odata-v4-lock-unlock
    // #region doc:odata-v4-confirm
    onV4Confirm: async function _onV4Confirm() {
      await this._run("odataPromisifier.v4Confirm", () => this._confirmTask("2000001"));
    },
    // #endregion doc:odata-v4-confirm
    // #region doc:odata-v4-batch
    onV4ConfirmBatch: async function _onV4ConfirmBatch() {
      await this._run("odataPromisifier.v4ConfirmBatch", async () => {
        // 2000011 belongs to the locked order 1000091, so the changeset fails.
        const calls = [this._confirmTask("2000003", "confirmBatch"), this._confirmTask("2000011", "confirmBatch")];
        await this._odataV4.submitBatch("confirmBatch");
        return Promise.all(calls);
      });
    },
    // #endregion doc:odata-v4-batch
    // #region doc:odata-v4-confirm-helper
    _confirmTask: function _confirmTask(task, groupId) {
      return this._odataV4.invoke(NS + ".ConfirmWarehouseTaskProduct", {
        entity: {
          entitySet: "WarehouseTask",
          key: {
            Warehouse: "1710",
            WarehouseTask: task
          }
        },
        parameters: {
          ActualQuantity: "1.000",
          UnitOfMeasure: "PC"
        },
        groupId,
        parse: V4Task
      });
    },
    // #endregion doc:odata-v4-confirm-helper
    /** The V2 key path of a demo order, built by the model's `createKey`. */
    _orderKey: function _orderKey(order) {
      return this._odata.createKey("/WarehouseOrderSet", {
        Warehouse: "1710",
        WarehouseOrder: order
      });
    },
    _publish: async function _publish(label, status, t0, payload) {
      const resultModel = this.getView().getModel("result");
      resultModel.setData({
        operation: label,
        status,
        elapsedMs: Math.round(performance.now() - t0),
        payload
      });
      const bundle = await this.getResourceBundle();
      this.announce(bundle.getText(`odataPromisifier.announce.${status}`, [label]) ?? "", InvisibleMessageMode.Polite);
    },
    /** Runs one call and publishes its outcome under the pressed button's text (`labelKey`). */_run: async function _run(labelKey, invoke) {
      const bundle = await this.getResourceBundle();
      const protocol = labelKey.startsWith("odataPromisifier.v4") ? "V4" : "V2";
      const label = `${protocol}: ${bundle.getText(labelKey) ?? labelKey}`;
      const t0 = performance.now();
      try {
        const payload = await invoke();
        // `remove` resolves with `undefined`; JSON.stringify(undefined) returns
        // undefined, which would blank the pane.
        const serialized = payload === undefined ? "(no response body)" : JSON.stringify(payload, null, 2);
        await this._publish(label, "resolved", t0, serialized);
      } catch (err) {
        const message = err?.message ?? String(err);
        await this._publish(label, "rejected", t0, describeRejection(err));
        if (reportedToMessaging(err)) return;
        this.getOwnerComponent().getMessageHandler().showError(bundle.getText("odataPromisifier.callFailed", [label, message]) ?? "", {
          error: err
        });
      }
    }
  });
  /**
   * The rejection as pane text: its message, then the HTTP status and the
   * response body a backend failure carries (V2: `statusCode` and
   * `responseText`; V4: `status` and the parsed `error`).
   */
  function describeRejection(error) {
    const e = error;
    const lines = [e?.message ?? String(error)];
    const status = e?.status ?? e?.statusCode;
    if (status !== undefined) lines.push(`HTTP ${String(status)} ${e?.statusText ?? ""}`.trim());
    if (e?.responseText) lines.push(prettyJson(e.responseText));else if (e?.error !== undefined) lines.push(JSON.stringify(e.error, null, 2));
    return lines.join("\n\n");
  }

  /** `text` re-indented when it is JSON, else unchanged. */
  function prettyJson(text) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }

  /**
   * A backend failure is already in Messaging, where the component's
   * MessageHandler shows it; a second dialog would repeat it. V4 errors carry an
   * HTTP `status`; V2 errors carry `statusCode`, which is 0 for an aborted
   * request that never reached Messaging. A batch counts when every failed call
   * is one.
   */
  function reportedToMessaging(error) {
    if (error instanceof AggregateError) return error.errors.every(reportedToMessaging);
    const e = error;
    if (typeof e?.status === "number") return !e.canceled;
    return e?.statusCode !== undefined && Number(e.statusCode) !== 0;
  }
  return ODataPromisifier;
});
//# sourceMappingURL=ODataPromisifier-dbg.controller.js.map
