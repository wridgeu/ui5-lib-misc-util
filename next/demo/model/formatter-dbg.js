sap.ui.define(["sap/ui/core/format/DateFormat", "sap/ui/core/format/NumberFormat"], function (DateFormat, NumberFormat) {
  "use strict";

  // UTC: false reads local fields, matching the GS1 symbol's local-time
  // semantics. toISOString() would convert to UTC and shift the displayed
  // day at boundaries.
  const GS1_DATE_FORMAT = DateFormat.getDateInstance({
    pattern: "yyyy-MM-dd",
    UTC: false
  });

  /** Strips non-digit characters from scanned order/identifier inputs. */
  function digitsOnly(raw) {
    return raw.replace(/\D/g, "");
  }

  /** Canonicalizes workstation barcodes (trim + uppercase) before dedupe/routing. */
  function normalizeBarcode(raw) {
    return raw.trim().toUpperCase();
  }

  /** Formats a decimal weight/measurement with 2 locale-aware fraction digits. */
  function decimal2(amount) {
    if (amount === null || amount === undefined || amount === "") return "";
    const numeric = typeof amount === "string" ? Number.parseFloat(amount) : amount;
    if (!Number.isFinite(numeric)) return "";
    return NumberFormat.getFloatInstance({
      minFractionDigits: 2,
      maxFractionDigits: 2
    }).format(numeric);
  }

  /**
   * View formatter for the GS1 parser's `parsedCodeItems[i].data` field.
   * The parser yields `string | number | Date` on a single binding path,
   * which rules out `sap.ui.model.type.Date` as a binding type; the `Date`
   * branch routes through `DateFormat` to keep the symbol's calendar day
   * intact.
   */
  function gs1FieldValue(value) {
    if (value === null || value === undefined) return "";
    if (value instanceof Date) return GS1_DATE_FORMAT.format(value);
    return String(value);
  }

  /**
   * Locale-aware number-with-unit formatter for the EWM HU demo.
   *
   * Real EWM consumers in non-English locales expect locale-correct grouping
   * and decimal separators (e.g. "1.234,500 KG" in de-DE), so the demo binds
   * weight and quantity through NumberFormat instead of literal string
   * concatenation. NumberFormat picks up the current Localization locale
   * implicitly when no explicit locale argument is passed.
   */
  function quantityWithUnit(amount, unit) {
    if (amount === null || amount === undefined || amount === "") return "";
    const numeric = typeof amount === "string" ? Number.parseFloat(amount) : amount;
    if (!Number.isFinite(numeric)) return "";
    const fmt = NumberFormat.getFloatInstance({
      decimals: 3
    });
    const cleanUnit = (unit ?? "").trim();
    const formatted = fmt.format(numeric);
    return cleanUnit ? `${formatted} ${cleanUnit}` : formatted;
  }

  /**
   * Maps an HU header's EWM lock flags onto the demo's EWM-status state
   * classes (see webapp/css/gridvis-ewm-status.css). Movement-blocked is
   * the strongest signal, then content-blocked, then closed, with the
   * default in-stock case last. Material (HandlingUnitTypeOfContent="1")
   * items short-circuit to "Material" before the lock flags are read.
   */
  function huState(typeOfContent, movementBlocked, contentBlocked, isClosed, inStock) {
    if (typeOfContent === "1") return "Material";
    if (movementBlocked) return "MovementBlocked";
    if (contentBlocked) return "ContentBlocked";
    if (isClosed) return "Closed";
    if (inStock) return "InStock";
    return "";
  }

  /**
   * HU-item tile formatters. Title, subtitle, and the movable-flag map all
   * branch on `HandlingUnitTypeOfContent` ("1" = material item, "2" = nested
   * HU) and the subtitle flows through `quantityWithUnit` for locale-aware
   * numbers. Grouped so a view can bind through a single `.formatter.huItem.*`
   * namespace and the related JSDoc stays adjacent.
   */
  const huItem = {
    /**
     * Tile title. Nested-HU items show the nested HU's external ID; material
     * items show the material number. Real EWM tiles often show the material
     * description as well; the demo keeps the tile compact and surfaces the
     * description elsewhere (tooltip, side pane).
     */
    title(typeOfContent, nestedExternalID, material) {
      if (typeOfContent === "2") return nestedExternalID ?? "";
      if (typeOfContent === "1") return material ?? "";
      return "";
    },
    /**
     * Tile subtitle. Nested-HU items show their gross weight (read through
     * the `_NestedHandlingUnit` navigation); material items show
     * Quantity + UoM. Both flow through the locale-aware
     * {@link quantityWithUnit}.
     */
    subtitle(typeOfContent, nestedGrossWeight, nestedWeightUnit, quantity, quantityUnit) {
      if (typeOfContent === "2") return quantityWithUnit(nestedGrossWeight, nestedWeightUnit);
      if (typeOfContent === "1") return quantityWithUnit(quantity, quantityUnit);
      return "";
    },
    /**
     * Tile-level movability, bound to both `movable` and `displaceable`:
     * an EWM movement block pins the HU, so it neither moves nor is moved.
     * Only nested-HU items can be blocked in this demo, mirroring real EWM
     * where movement-block / content-block are header-level flags on the
     * contained HU. Material items stay movable: the parent's content-block
     * flag, if any, governs the collection's mutability at a higher level
     * than the per-item drag.
     */
    movable(typeOfContent, nestedMovementBlocked) {
      return !(typeOfContent === "2" && Boolean(nestedMovementBlocked));
    }
  };

  /**
   * The handling-unit tray service's `HandlingUnitOrientation` values, mapped
   * onto `CellGrid.rotation`.
   *
   * The field is `Edm.String(40)` whose `sap:label` reads "HU Identification"
   * and whose `sap:quickinfo` reads "Alternative Handling Unit
   * Identification", neither of which describes an orientation, so the field
   * looks overloaded and its real value domain is unconfirmed. The mock uses
   * the explicit set below; pointing it at the real one is a one-line change.
   */
  const TRAY_ORIENTATIONS = {
    ROT000: 0,
    ROT090: 90,
    ROT180: 180,
    ROT270: 270
  };

  /**
   * Maps a tray orientation string to the degrees `CellGrid.rotation`
   * expects. An unknown or absent value reads as unrotated rather than
   * throwing, because a formatter runs with undefined inputs during binding
   * setup and a bad orientation should not cost the whole grid.
   */
  function trayRotation(orientation) {
    // Own keys only. The field is backend-supplied `Edm.String(40)`, so a
    // value like "toString" would otherwise resolve to the inherited
    // prototype member and reach a numeric property as a function.
    const key = orientation ?? "";
    return Object.hasOwn(TRAY_ORIENTATIONS, key) ? TRAY_ORIENTATIONS[key] : 0;
  }
  const TASK_STATUS_STATES = {
    CONF: "Success",
    PART: "Warning",
    EXCP: "Error",
    OPEN: "Information"
  };

  /**
   * Pure XML formatters for the EWM Pick & Pack Workstation (`EwmPackstation.view.xml`
   * and `EwmPackstationCompartment.fragment.xml`), keeping multi-branch state/label
   * logic out of nested XML expression bindings.
   */
  const ewmPackstation = {
    /** Semantic ValueState for a Pick & Pack task status badge. */
    taskStatusState(status) {
      const key = status ?? "";
      return Object.hasOwn(TASK_STATUS_STATES, key) ? TASK_STATUS_STATES[key] : "Information";
    },
    /** Semantic ValueState for a Pick & Pack task quantity indicator. */
    taskNumberState(status) {
      if (status === "CONF") return "Success";
      if (status === "EXCP") return "Error";
      return "None";
    },
    /** Compact status text inside a Source HU `CompartmentGrid` tile. */
    compartmentStatusText(stockBlocked, product, taskId, packedQty, targetQty, uom, blockedText, emptyText, otherWoText) {
      if (stockBlocked) return blockedText ?? "";
      if (!product) return emptyText ?? "";
      if (!taskId) return otherWoText ?? "";
      return `${packedQty ?? 0}/${targetQty ?? 0} ${uom ?? ""}`.trim();
    },
    /** Semantic ValueState for a Source HU `CompartmentGrid` tile badge. */
    compartmentStatusState(stockBlocked, taskStatus, taskId) {
      if (stockBlocked || taskStatus === "EXCP") return "Error";
      if (taskStatus === "CONF") return "Success";
      if (taskId) return "Information";
      return "None";
    }
  };

  /** Message types by descending severity, with the Fiori message button type and icon for each. */
  const MESSAGE_SEVERITY = [["Error", "Negative", "sap-icon://error"], ["Warning", "Critical", "sap-icon://alert"], ["Success", "Success", "sap-icon://sys-enter-2"]];
  function highestSeverity(messages) {
    return MESSAGE_SEVERITY.find(([type]) => messages?.some(m => m.getType() === type));
  }

  /** Fiori message button: the most severe message picks the button type. */
  function messageButtonType(messages) {
    return highestSeverity(messages)?.[1] ?? "Neutral";
  }

  /** Fiori message button: the most severe message picks the icon. */
  function messageButtonIcon(messages) {
    return highestSeverity(messages)?.[2] ?? "sap-icon://information";
  }
  var __exports = {
    __esModule: true
  };
  __exports.digitsOnly = digitsOnly;
  __exports.normalizeBarcode = normalizeBarcode;
  __exports.decimal2 = decimal2;
  __exports.gs1FieldValue = gs1FieldValue;
  __exports.quantityWithUnit = quantityWithUnit;
  __exports.huState = huState;
  __exports.huItem = huItem;
  __exports.trayRotation = trayRotation;
  __exports.ewmPackstation = ewmPackstation;
  __exports.messageButtonType = messageButtonType;
  __exports.messageButtonIcon = messageButtonIcon;
  return __exports;
});
//# sourceMappingURL=formatter-dbg.js.map
