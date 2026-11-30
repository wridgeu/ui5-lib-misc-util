sap.ui.define(["sap/ui/core/UIComponent", "sap/ui/Device", "ui5/misc/util/dialog/DialogManager", "ui5/misc/util/messaging/MessageHandler", "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer", "ui5/misc/util/odata/ODataV2ModelPromisifier", "ui5/misc/util/odata/ODataV4ModelHelper", "ui5/misc/util/websocket/WebSocketService", "ui5/misc/util/websocket/WebSocketActionRouter"], function (UIComponent, Device, __DialogManager, __MessageHandler, __MessageBoxSequencer, __ODataV2ModelPromisifier, __ODataV4ModelHelper, __WebSocketService, __WebSocketActionRouter) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const DialogManager = _interopRequireDefault(__DialogManager);
  const MessageHandler = _interopRequireDefault(__MessageHandler);
  const MessageBoxSequencer = _interopRequireDefault(__MessageBoxSequencer);
  const ODataV2ModelPromisifier = _interopRequireDefault(__ODataV2ModelPromisifier);
  const ODataV4ModelHelper = _interopRequireDefault(__ODataV4ModelHelper);
  const WebSocketService = _interopRequireDefault(__WebSocketService);
  const WebSocketActionRouter = _interopRequireDefault(__WebSocketActionRouter);
  /**
   * @namespace demo.util.app
   */
  const Component = UIComponent.extend("demo.util.app.Component", {
    metadata: {
      manifest: "json",
      interfaces: ["sap.ui.core.IAsyncContentCreation"]
    },
    init: function _init() {
      UIComponent.prototype.init.call(this);
      this.dialogManager = new DialogManager(this, {
        fragmentBasePath: "view/dialogs",
        controllerBasePath: "controller/dialogs"
      });
      this.messageHandler = new MessageHandler();
      this.messageBoxSequencer = new MessageBoxSequencer();
      // Short demo retries so the failing endpoint exhausts in seconds; real apps
      // pass no arguments and get the production defaults.
      this.webSocketService = new WebSocketService({
        initialDelay: 300,
        maxDelay: 1500,
        maxAttempts: 3,
        maxJitter: 200
      });
      this.webSocketActionRouter = new WebSocketActionRouter(this.webSocketService);
      this.odataService = new ODataV2ModelPromisifier(this.getModel("v2"));
      this.huTrayService = new ODataV2ModelPromisifier(this.getModel("v2hu"));
      this.odataV4Helper = new ODataV4ModelHelper(this.getModel("v4"));
      this.setModel(this.messageHandler.getMessageModel(), "message");
      const params = new URLSearchParams(window.location.search);
      const isStaticEmbed = params.get("embed") === "true" || params.get("static") === "true";
      if (!isStaticEmbed) {
        this.messageHandler.attachToModel(this.getModel("v2"));
        this.messageHandler.attachToModel(this.getModel("v4"));
      }
      this.getRouter().initialize();
    },
    /**
     * Returns the UI5 content density class to apply on the root view, or `""`
     * when the host shell (e.g. Fiori Launchpad) already set a density class on
     * `document.body`. Never mutates `document.body.classList`.
     */
    getContentDensityClass: function _getContentDensityClass() {
      if (this.contentDensityClass === undefined) {
        if (document.body.classList.contains("sapUiSizeCozy") || document.body.classList.contains("sapUiSizeCompact")) {
          this.contentDensityClass = "";
        } else {
          this.contentDensityClass = Device.support.touch ? "sapUiSizeCozy" : "sapUiSizeCompact";
        }
      }
      return this.contentDensityClass;
    },
    getDialogManager: function _getDialogManager() {
      return this.dialogManager;
    },
    getMessageHandler: function _getMessageHandler() {
      return this.messageHandler;
    },
    getMessageBoxSequencer: function _getMessageBoxSequencer() {
      return this.messageBoxSequencer;
    },
    getWebSocketService: function _getWebSocketService() {
      return this.webSocketService;
    },
    getWebSocketActionRouter: function _getWebSocketActionRouter() {
      return this.webSocketActionRouter;
    },
    getODataService: function _getODataService() {
      return this.odataService;
    },
    getODataV4Helper: function _getODataV4Helper() {
      return this.odataV4Helper;
    },
    /**
     * Promisifier over the read-only handling-unit tray service, whose only
     * write is the `PackOnTray` function import.
     */
    getHuTrayService: function _getHuTrayService() {
      return this.huTrayService;
    },
    exit: function _exit() {
      this.dialogManager.destroy();
      this.messageHandler.destroy();
      this.messageBoxSequencer.destroy();
      this.odataService.destroy();
      this.huTrayService.destroy();
      this.odataV4Helper.destroy();
      // The router detaches from the service, so it goes first.
      this.webSocketActionRouter.destroy();
      this.webSocketService.destroy();
    }
  });
  return Component;
});
//# sourceMappingURL=Component-dbg.js.map
