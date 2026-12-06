sap.ui.define(["sap/m/MessageToast", "sap/ui/core/message/Message", "sap/ui/core/message/MessageType", "sap/ui/model/json/JSONModel", "ui5/misc/util/messaging/MessageHandler", "./BaseController"], function (MessageToast, Message, MessageType, JSONModel, __ui5_misc_util_messaging_MessageHandler, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const ErrorCategory = __ui5_misc_util_messaging_MessageHandler["ErrorCategory"];
  const MessageDisplayMode = __ui5_misc_util_messaging_MessageHandler["MessageDisplayMode"];
  const BaseController = _interopRequireDefault(__BaseController);
  const typeMap = {
    Error: MessageType.Error,
    Warning: MessageType.Warning,
    Success: MessageType.Success,
    Information: MessageType.Information
  };
  const modeMap = {
    Toast: MessageDisplayMode.Toast,
    Box: MessageDisplayMode.Box,
    Popover: MessageDisplayMode.Popover
  };

  /**
   * @namespace demo.util.app.controller
   */
  const Messaging = BaseController.extend("demo.util.app.controller.Messaging", {
    onInit: function _onInit() {
      const model = new JSONModel({
        messageText: "Hello from playground",
        title: "",
        displayMode: "Toast",
        messageType: "Success",
        httpStatus: "404",
        applyOverrides: false,
        customCategorizer: false,
        eventLog: ""
      });
      this.getView().setModel(model, "playground");
      this.getRouter().attachRouteMatched(this.onRouteMatched, this);
    },
    onExit: function _onExit() {
      this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
      this.applyCategorizer(false);
    },
    /** The router keeps views alive, so onExit does not run on navigation: follow the route instead. */onRouteMatched: function _onRouteMatched(event) {
      this.applyCategorizer(event.getParameter("name") === "messaging");
    },
    /** The handler is Component-scoped; the demo categorizer must not leak to other pages. */applyCategorizer: function _applyCategorizer(onThisPage) {
      const custom = onThisPage && this.playground().getProperty("/customCategorizer") === true;
      this.getOwnerComponent().getMessageHandler().setCategorize(custom ? Messaging.customCategorize : undefined);
    },
    text: async function _text(key) {
      return (await this.getResourceBundle()).getText(key) ?? key;
    },
    playground: function _playground() {
      return this.getView().getModel("playground");
    },
    /** Builder title/type/mode as per-call options; the title is omitted when empty. */builderOptions: function _builderOptions() {
      const model = this.playground();
      const title = model.getProperty("/title");
      return {
        type: typeMap[model.getProperty("/messageType")] ?? MessageType.Information,
        displayMode: modeMap[model.getProperty("/displayMode")] ?? MessageDisplayMode.Toast,
        ...(title ? {
          title
        } : {})
      };
    },
    onOpenMessagePopover: function _onOpenMessagePopover(event) {
      this.byId("messagePopover").toggle(event.getSource());
    },
    onShowCustomMessage: function _onShowCustomMessage() {
      const text = this.playground().getProperty("/messageText");
      // #region doc:messaging-show
      const {
        type,
        ...options
      } = this.builderOptions();
      this.getOwnerComponent().getMessageHandler().show({
        type,
        text,
        ...options
      });
      // #endregion doc:messaging-show
      this.logEvent(`show(${JSON.stringify({
        type,
        text,
        ...options
      })})`);
    },
    onShowSuccess: async function _onShowSuccess() {
      const text = await this.text("messaging.textSuccess");
      this.getOwnerComponent().getMessageHandler().showSuccess(text);
      this.logEvent(`showSuccess(${JSON.stringify(text)})`);
    },
    onShowError: async function _onShowError() {
      const text = await this.text("messaging.textError");
      this.getOwnerComponent().getMessageHandler().showError(text, {
        error: new Error("Demo error")
      });
      this.logEvent(`showError(${JSON.stringify(text)}, { error: new Error("Demo error") })`);
    },
    onShowWarning: async function _onShowWarning() {
      const text = await this.text("messaging.textWarning");
      this.getOwnerComponent().getMessageHandler().showWarning(text);
      this.logEvent(`showWarning(${JSON.stringify(text)})`);
    },
    onShowWarningPopover: async function _onShowWarningPopover() {
      const text = await this.text("messaging.textWarning");
      this.getOwnerComponent().getMessageHandler().show({
        type: MessageType.Warning,
        text,
        displayMode: MessageDisplayMode.Popover
      });
      this.logEvent(`show({ type: Warning, text: ${JSON.stringify(text)}, displayMode: Popover })`);
    },
    onShowInfo: async function _onShowInfo() {
      const text = await this.text("messaging.textInfo");
      this.getOwnerComponent().getMessageHandler().showInfo(text);
      this.logEvent(`showInfo(${JSON.stringify(text)})`);
    },
    onAddMessage: async function _onAddMessage() {
      const text = await this.text("messaging.textUnsaved");
      this.getOwnerComponent().getMessageHandler().addMessage({
        type: MessageType.Warning,
        text
      });
      MessageToast.show(await this.text("messaging.toastAdded"));
      this.logEvent(`addMessage({ type: Warning, text: ${JSON.stringify(text)} })`);
    },
    onClearMessages: async function _onClearMessages() {
      this.getOwnerComponent().getMessageHandler().clearMessages();
      MessageToast.show(await this.text("messaging.toastCleared"));
      this.logEvent("clearMessages()");
    },
    onShowMessageView: async function _onShowMessageView() {
      const [title, groupName, error, warning, info] = await Promise.all([this.text("messaging.viewTitle"), this.text("messaging.viewGroup"), this.text("messaging.textError"), this.text("messaging.textWarning"), this.text("messaging.textInfo")]);
      const messages = [new Message({
        type: MessageType.Error,
        message: error
      }), new Message({
        type: MessageType.Warning,
        message: warning
      }), new Message({
        type: MessageType.Information,
        message: info
      })];
      this.getOwnerComponent().getMessageHandler().showMessageView(messages, {
        title,
        groupName,
        onClose: (closedByUser, replaced) => {
          this.logEvent(`showMessageView onClose(closedByUser=${closedByUser}, replaced=${String(replaced)})`);
        }
      });
      this.logEvent(`showMessageView([Error, Warning, Information], { title: ${JSON.stringify(title)}, groupName: ${JSON.stringify(groupName)} })`);
    },
    onConfirm: async function _onConfirm() {
      const [text, title, proceed, cancel] = await Promise.all([this.text("messaging.confirmText"), this.text("messaging.confirmTitle"), this.text("messaging.confirmProceed"), this.text("messaging.confirmCancel")]);
      // #region doc:messaging-confirm
      this.getOwnerComponent().getMessageHandler().confirm({
        text,
        title,
        actions: [proceed, cancel],
        emphasizedAction: 0,
        onClose: async index => {
          const label = await this.text(`messaging.confirm.${Messaging.describeConfirmResult(index)}`);
          MessageToast.show(label);
          this.logEvent(`confirm onClose(index=${index}) - ${label}`);
        }
      });
      // #endregion doc:messaging-confirm
      this.logEvent(`confirm({ text: ${JSON.stringify(text)}, actions: [${JSON.stringify(proceed)}, ${JSON.stringify(cancel)}] })`);
    },
    onHandleHttpError: function _onHandleHttpError() {
      const model = this.playground();
      const text = model.getProperty("/messageText");
      const status = Number(model.getProperty("/httpStatus"));
      const overrides = model.getProperty("/applyOverrides") ? this.builderOptions() : {};
      this.getOwnerComponent().getMessageHandler().handleHttpError(Messaging.buildHttpError(status), text, overrides);
      this.logEvent(`handleHttpError({ status: ${status} }, ${JSON.stringify(text)}, ${JSON.stringify(overrides)})`);
    },
    onCategorizerChange: function _onCategorizerChange(event) {
      const custom = event.getParameter("state") === true;
      this.playground().setProperty("/customCategorizer", custom);
      this.applyCategorizer(true);
      this.logEvent(`setCategorize(${custom ? "customCategorize" : "undefined"})`);
    }
  });
  /** Maps a confirm `onClose` index to a result; the library reports `-1` for Esc / destroy (the box is modal). */
  Messaging.describeConfirmResult = function describeConfirmResult(index) {
    if (index === 0) return "confirmed";
    return index === 1 ? "cancelled" : "dismissed";
  };
  /** A synthetic error carrying `status`, the shape `handleHttpError` reads. */
  Messaging.buildHttpError = function buildHttpError(status) {
    return Object.assign(new Error(`HTTP ${status}`), {
      status
    });
  };
  /**
   * Demo categorizer: 401 stays a blocking error box, 5xx becomes an error in the message
   * popover, and every other status a warning in the message popover. No toasts: Fiori keeps
   * toasts for non-critical confirmations.
   */
  Messaging.customCategorize = function customCategorize(_error, status) {
    if (status === 401) {
      return {
        category: ErrorCategory.Authentication,
        type: MessageType.Error,
        displayMode: MessageDisplayMode.Box
      };
    }
    if (status !== undefined && status >= 500) {
      return {
        category: ErrorCategory.Technical,
        type: MessageType.Error,
        displayMode: MessageDisplayMode.Popover
      };
    }
    return {
      category: ErrorCategory.BusinessLogic,
      type: MessageType.Warning,
      displayMode: MessageDisplayMode.Popover
    };
  };
  return Messaging;
});
//# sourceMappingURL=Messaging-dbg.controller.js.map
