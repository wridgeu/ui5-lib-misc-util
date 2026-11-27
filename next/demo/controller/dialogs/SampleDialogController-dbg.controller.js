sap.ui.define(["sap/m/Dialog", "sap/ui/model/json/JSONModel", "ui5/misc/util/dialog/AbstractDialogController"], function (Dialog, JSONModel, __AbstractDialogController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const AbstractDialogController = _interopRequireDefault(__AbstractDialogController);
  /**
   * @namespace demo.util.app.controller.dialogs
   */
  const SampleDialogController = AbstractDialogController.extend("demo.util.app.controller.dialogs.SampleDialogController", {
    onData: function _onData(data) {
      this.getRootControl(Dialog)?.setModel(new JSONModel(data ?? {}), "sample");
    },
    onSave: function _onSave() {
      const dialog = this.getRootControl(Dialog);
      if (dialog) this.fireDialogEvent(dialog, {
        eventId: "SAVE"
      });
      // Explicitly close the dialog for reuse-mode compatibility.
      // In destroy mode the DialogProvider already destroyed it above,
      // so getRootControl returns undefined and this is a no-op.
      this.getRootControl(Dialog)?.close();
    },
    onCancel: function _onCancel() {
      const dialog = this.getRootControl(Dialog);
      if (dialog) this.fireDialogEvent(dialog, {
        eventId: "CANCEL"
      });
      this.getRootControl(Dialog)?.close();
    }
  });
  return SampleDialogController;
});
//# sourceMappingURL=SampleDialogController-dbg.controller.js.map
