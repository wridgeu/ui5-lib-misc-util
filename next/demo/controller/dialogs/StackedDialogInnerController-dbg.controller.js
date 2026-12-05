sap.ui.define(["sap/m/Dialog", "ui5/misc/util/dialog/AbstractDialogController"], function (Dialog, __AbstractDialogController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const AbstractDialogController = _interopRequireDefault(__AbstractDialogController);
  /**
   * @namespace demo.util.app.controller.dialogs
   */
  const StackedDialogInnerController = AbstractDialogController.extend("demo.util.app.controller.dialogs.StackedDialogInnerController", {
    onData: function _onData(_data) {
      // No data handling needed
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
  return StackedDialogInnerController;
});
//# sourceMappingURL=StackedDialogInnerController-dbg.controller.js.map
