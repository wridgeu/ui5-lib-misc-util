sap.ui.define(["sap/m/Dialog", "ui5/misc/util/dialog/AbstractDialogController"], function (Dialog, __AbstractDialogController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const AbstractDialogController = _interopRequireDefault(__AbstractDialogController);
  /**
   * @namespace demo.util.app.controller.dialogs
   */
  const StackedDialogOuterController = AbstractDialogController.extend("demo.util.app.controller.dialogs.StackedDialogOuterController", {
    onData: function _onData(_data) {
      // No data handling needed
    },
    onOpenInner: function _onOpenInner() {
      const dialog = this.getRootControl(Dialog);
      if (dialog) {
        this.fireDialogEvent(dialog, {
          eventId: "OPEN_INNER"
        });
      }
    },
    onCloseLatest: function _onCloseLatest() {
      const dialog = this.getRootControl(Dialog);
      if (dialog) {
        this.fireDialogEvent(dialog, {
          eventId: "CLOSE_LATEST"
        });
      }
    },
    onClose: function _onClose() {
      this.getRootControl(Dialog)?.close();
    }
  });
  return StackedDialogOuterController;
});
//# sourceMappingURL=StackedDialogOuterController-dbg.controller.js.map
