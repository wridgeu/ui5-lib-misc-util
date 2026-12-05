sap.ui.define(["sap/m/Dialog", "sap/ui/Device", "ui5/misc/util/dialog/AbstractDialogController"], function (Dialog, Device, __AbstractDialogController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const AbstractDialogController = _interopRequireDefault(__AbstractDialogController);
  /**
   * Controller for the DispatchedMessagesDialog fragment. The dispatcher on
   * the `v2dispatch` model feeds intercepted messages into a JSONModel and
   * hands the model to `DialogManager.open()` via `data`; `onData` binds it
   * to the dialog under the `dispatched` alias the fragment expects.
   *
   * @namespace demo.util.app.controller.dialogs
   */
  // #region doc:dialog-abstract-controller
  const DispatchedMessagesDialogController = AbstractDialogController.extend("demo.util.app.controller.dialogs.DispatchedMessagesDialogController", {
    onData: function _onData(data) {
      const dialog = this.getRootControl(Dialog);
      if (!dialog) return;
      dialog.setModel(data, "dispatched");
      dialog.setStretch(Device.system.phone);
    },
    onClose: function _onClose() {
      this.getRootControl(Dialog)?.close();
    }
  }); // #endregion doc:dialog-abstract-controller
  return DispatchedMessagesDialogController;
});
//# sourceMappingURL=DispatchedMessagesDialogController-dbg.controller.js.map
