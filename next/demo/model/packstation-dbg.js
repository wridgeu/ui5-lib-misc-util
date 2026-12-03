sap.ui.define(["ui5/misc/util/actions/ActionState"], function (__ui5_misc_util_actions_ActionState) {
  "use strict";

  const all = __ui5_misc_util_actions_ActionState["all"];
  const disabled = __ui5_misc_util_actions_ActionState["disabled"];
  const enabled = __ui5_misc_util_actions_ActionState["enabled"];
  /**
   * Packstation: pure order parsing and action rules for the integrated scanner workflow
   * demo. No UI5 controls, no models; the controller wires these to the view and the unit
   * test checks them as decision tables.
   */
  const WAREHOUSE = "1710";

  /** The order fields the packstation shows and writes back, plus the ETag it read. */

  const initialPackstationState = {
    order: null,
    stale: false
  };

  /** Scanned order numbers are digits only, so the key needs no quote escaping. */
  function orderPath(orderId) {
    return `/WarehouseOrderSet(Warehouse='${WAREHOUSE}',WarehouseOrder='${orderId}')`;
  }

  // #region doc:packstation-parse
  /**
   * A function parser for `ODataV2ModelPromisifier.read`: returns the order or throws. The
   * ETag comes from the V2 entity's `__metadata`; without it the write could not be guarded.
   */
  function parseOrder(data) {
    if (typeof data !== "object" || data === null) {
      throw new Error("Expected a warehouse order with an ETag");
    }
    const entry = data;
    const etag = entry.__metadata?.etag;
    if (typeof entry.WarehouseOrder !== "string" || !entry.WarehouseOrder.trim() || typeof etag !== "string" || !etag.trim()) {
      throw new Error("Expected a warehouse order with an ETag");
    }
    return {
      warehouse: String(entry.Warehouse ?? ""),
      orderId: entry.WarehouseOrder,
      status: String(entry.WarehouseOrderStatus ?? ""),
      statusName: String(entry.WarehouseOrderStatusName ?? ""),
      resource: String(entry.ExecutingResource ?? ""),
      weight: String(entry.TotalWeight ?? ""),
      unit: String(entry.WeightUnit ?? ""),
      etag
    };
  }
  // #endregion doc:packstation-parse

  /**
   * The i18n key for a failed request. V2 batch errors carry `statusCode` as a string, so
   * compare as a number. `handleHttpError` picks the severity and display; this picks the words.
   */
  function errorKey(error) {
    switch (Number(error?.statusCode)) {
      case 404:
        return "packstation.error.notFound";
      case 412:
        return "packstation.error.conflict";
      case 400:
        return "packstation.error.rejected";
      default:
        return "packstation.error.failed";
    }
  }
  const orderLoaded = s => s.order ? enabled() : disabled("packstation.reason.scanFirst");
  const packstationRules = {
    lookup: () => enabled(),
    complete: all(orderLoaded, s => s.stale ? disabled("packstation.reason.reloadFirst") : enabled(), s => s.order?.status === "LOCK" ? disabled("packstation.reason.locked") : enabled(), s => s.order?.status === "CONF" ? disabled("packstation.reason.completed") : enabled()),
    reload: orderLoaded,
    simulateChange: orderLoaded
  };
  var __exports = {
    __esModule: true
  };
  __exports.WAREHOUSE = WAREHOUSE;
  __exports.initialPackstationState = initialPackstationState;
  __exports.orderPath = orderPath;
  __exports.parseOrder = parseOrder;
  __exports.errorKey = errorKey;
  __exports.packstationRules = packstationRules;
  return __exports;
});
//# sourceMappingURL=packstation-dbg.js.map
