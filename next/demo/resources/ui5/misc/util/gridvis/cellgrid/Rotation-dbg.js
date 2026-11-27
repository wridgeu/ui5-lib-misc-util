sap.ui.define([], function () {
  "use strict";

  /**
   * Valid rotation values for the CellGrid grid (degrees).
   *
   * Registered as a UI5 DataType extending int in library.ts via DataType.createType().
   *
   * @namespace ui5.misc.util.gridvis.cellgrid
   * @since 0.1.0
   */
  var Rotation = /*#__PURE__*/function (Rotation) {
    Rotation[Rotation["None"] = 0] = "None";
    Rotation[Rotation["Quarter"] = 90] = "Quarter";
    Rotation[Rotation["Half"] = 180] = "Half";
    Rotation[Rotation["ThreeQuarter"] = 270] = "ThreeQuarter";
    return Rotation;
  }(Rotation || {});
  return Rotation;
});
//# sourceMappingURL=Rotation-dbg.js.map
