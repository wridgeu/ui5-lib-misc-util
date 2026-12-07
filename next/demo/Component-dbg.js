sap.ui.define(["sap/ui/core/UIComponent", "sap/ui/Device", "ui5/misc/util/dialog/DialogManager", "ui5/misc/util/feedback/AudioFeedback", "ui5/misc/util/messaging/MessageHandler", "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer", "ui5/misc/util/odata/ODataV2ModelPromisifier", "ui5/misc/util/odata/ODataV4ModelHelper", "ui5/misc/util/websocket/WebSocketService", "ui5/misc/util/websocket/WebSocketActionRouter"], function (UIComponent, Device, __DialogManager, __AudioFeedback, __MessageHandler, __MessageBoxSequencer, __ODataV2ModelPromisifier, __ODataV4ModelHelper, __WebSocketService, __WebSocketActionRouter) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const DialogManager = _interopRequireDefault(__DialogManager);
  const AudioFeedback = _interopRequireDefault(__AudioFeedback);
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
      this.audioFeedback = new AudioFeedback();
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
      // Separate manifest model not attached to MessageHandler, so the scan-to-confirm
      // flow shows its own scanner-oriented handleHttpError texts without duplicate boxes.
      this.packstationService = new ODataV2ModelPromisifier(this.getModel("v2Packstation"));
      this.ewmPackstationService = new ODataV2ModelPromisifier(this.getModel("v2EwmPackstation"));
      this.huTrayService = new ODataV2ModelPromisifier(this.getModel("v2hu"));
      this.odataV4Helper = new ODataV4ModelHelper(this.getModel("v4"));
      this.setModel(this.messageHandler.getMessageModel(), "message");
      this.messageHandler.attachToModel(this.getModel("v2"));
      this.messageHandler.attachToModel(this.getModel("v4"));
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
    getAudioFeedback: function _getAudioFeedback() {
      return this.audioFeedback;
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
    /**
     * Promisifier over the dedicated `v2Packstation` manifest model (unattached to
     * `MessageHandler` so scanner workflows can handle HTTP errors explicitly).
     */
    getPackstationService: function _getPackstationService() {
      return this.packstationService;
    },
    /**
     * Promisifier over the dedicated `v2EwmPackstation` manifest model (unattached to
     * `MessageHandler` so the G2P Pick & Pack workstation handles HTTP errors explicitly).
     */
    getEwmPackstationService: function _getEwmPackstationService() {
      return this.ewmPackstationService;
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
      this.audioFeedback.destroy();
      this.dialogManager.destroy();
      this.messageHandler.destroy();
      this.messageBoxSequencer.destroy();
      this.odataService.destroy();
      this.packstationService.destroy();
      this.ewmPackstationService.destroy();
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
