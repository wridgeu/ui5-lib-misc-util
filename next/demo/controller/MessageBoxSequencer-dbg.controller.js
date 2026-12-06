sap.ui.define(["sap/ui/model/json/JSONModel", "sap/m/MessageBox", "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer", "./BaseController"], function (JSONModel, MessageBox, __LibMessageBoxSequencer, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const LibMessageBoxSequencer = _interopRequireDefault(__LibMessageBoxSequencer);
  const BaseController = _interopRequireDefault(__BaseController); // Same limits as the StepInput in the view, which keeps an out-of-range typed value.
  const MIN_COUNT = 1;
  const MAX_COUNT = 10;
  const DELAY_MS = 2000;

  /**
   * @namespace demo.util.app.controller
   */
  const MessageBoxSequencer = BaseController.extend("demo.util.app.controller.MessageBoxSequencer", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this._timers = [];
      /** Set while clear()/destroy() settle the dropped entries, which were never shown. */
      this._dropping = false;
      /** Set in onExit() so component-sequencer onClose callbacks fired during Component.exit() are ignored. */
      this._exited = false;
    },
    onInit: function _onInit() {
      const model = new JSONModel({
        messageCount: 3,
        messageTemplate: "Message #index",
        canQueue: true,
        boxIcon: "NONE",
        boxTitle: "",
        queueDepth: 0,
        eventLog: ""
      });
      this.getView().setModel(model, "playground");
      void this.getResourceBundle().then(bundle => this._bundle = bundle);
    },
    onExit: function _onExit() {
      this._exited = true;
      this._timers.forEach(clearTimeout);
      this._timers = [];
      this.dropping(() => this._privateSequencer?.destroy());
      this._privateSequencer = undefined;
    },
    onTemplateChange: function _onTemplateChange(event) {
      const value = event.getParameter("value") ?? "";
      this.getView().getModel("playground").setProperty("/canQueue", value.trim() !== "");
    },
    later: function _later(callback, delay) {
      this._timers.push(setTimeout(callback, delay));
    },
    playground: function _playground() {
      return this.getView().getModel("playground");
    },
    /** The template with its blank check, or undefined when nothing may be queued. */getTemplate: function _getTemplate() {
      const template = this.playground().getProperty("/messageTemplate");
      return template?.trim() ? template : undefined;
    },
    getCount: function _getCount() {
      const raw = Math.trunc(Number(this.playground().getProperty("/messageCount")));
      return Math.min(MAX_COUNT, Math.max(MIN_COUNT, raw || MIN_COUNT));
    },
    refreshQueueDepth: function _refreshQueueDepth() {
      const seq = this.getOwnerComponent().getMessageBoxSequencer();
      this.playground().setProperty("/queueDepth", seq.getQueueDepth());
    },
    // MessageBox runs onClose before the sequencer's afterClose listener
    // dequeues the next message, so the depth is re-read on the next tick.
    // #region doc:sequencer-options
    buildOptions: function _buildOptions() {
      const model = this.playground();
      const icon = model.getProperty("/boxIcon") || "NONE";
      const title = (model.getProperty("/boxTitle") ?? "").trim();
      return {
        ...(icon !== "NONE" ? {
          icon: icon
        } : {}),
        // A blank title falls back to the type ("Warning"), so the header is never empty.
        title: title || this.text(`sequencerTitle.${icon}`),
        // A question needs a choice; MessageBox.show defaults to OK only.
        ...(icon === "QUESTION" ? {
          actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
          emphasizedAction: MessageBox.Action.OK
        } : {}),
        onClose: action => {
          if (this._dropping || this._exited) return;
          this.later(() => {
            this.refreshQueueDepth();
            const depth = this.playground().getProperty("/queueDepth");
            this.logEvent(`Closed (action ${String(action)}), depth now ${depth}`);
          }, 0);
        }
      };
    },
    // #endregion doc:sequencer-options
    /** Falls back to the key until the bundle has loaded. */
    text: function _text(key) {
      return this._bundle?.getText(key) ?? key;
    },
    // #region doc:sequencer-batch
    queueBatch: function _queueBatch(seq, count, template) {
      for (let i = 1; i <= count; i++) {
        seq.handleMessage(template.replaceAll("#index", String(i)), this.buildOptions());
      }
    },
    // #endregion doc:sequencer-batch
    onQueueBatch: function _onQueueBatch() {
      const template = this.getTemplate();
      if (template === undefined) return;
      const count = this.getCount();
      this.queueBatch(this.getOwnerComponent().getMessageBoxSequencer(), count, template);
      this.refreshQueueDepth();
      this.logEvent(`Queued ${count} messages using template "${template}"`);
    },
    onQueueSingle: function _onQueueSingle() {
      const template = this.getTemplate();
      if (template === undefined) return;
      // #region doc:sequencer-single
      const message = template.replaceAll("#index", "1");
      const seq = this.getOwnerComponent().getMessageBoxSequencer();
      seq.handleMessage(message, this.buildOptions());
      this.refreshQueueDepth();
      // #endregion doc:sequencer-single
      this.logEvent(`Queued single message: "${message}"`);
    },
    onQueue: function _onQueue() {
      const seq = this.getOwnerComponent().getMessageBoxSequencer();
      seq.handleMessage("First message in the queue.", this.buildOptions());
      seq.handleMessage("Second message - shown after the first is closed.", this.buildOptions());
      seq.handleMessage("Third and final message.", this.buildOptions());
      this.refreshQueueDepth();
      this.logEvent("Queued 3 hardcoded messages");
    },
    /** Enqueues while the first box is open, which the modal overlay makes impossible by hand. */onQueueThenLate: function _onQueueThenLate() {
      const seq = this.getOwnerComponent().getMessageBoxSequencer();
      this.queueBatch(seq, 3, "Message #index");
      this.refreshQueueDepth();
      this.logEvent(`Queued 3 messages, one more follows in ${DELAY_MS / 1000} s`);
      this.later(() => {
        seq.handleMessage("Late arrival, queued behind the others.", this.buildOptions());
        this.refreshQueueDepth();
        this.logEvent("Late arrival queued while a box was open");
      }, DELAY_MS);
    },
    onQueueThenClear: function _onQueueThenClear() {
      const seq = this.getOwnerComponent().getMessageBoxSequencer();
      this.queueBatch(seq, 5, "Message #index");
      this.refreshQueueDepth();
      this.logEvent(`Queued 5 messages, clear() follows in ${DELAY_MS / 1000} s`);
      this.later(() => {
        // #region doc:sequencer-clear
        const dropped = seq.getQueueDepth();
        this.dropping(() => seq.clear());
        this.refreshQueueDepth();
        // #endregion doc:sequencer-clear
        this.logEvent(`clear() dropped ${dropped} waiting messages; the open box stays`);
      }, DELAY_MS);
    },
    /** Runs clear()/destroy() so the onClose of each dropped entry is not logged as a close. */dropping: function _dropping(drop) {
      this._dropping = true;
      try {
        drop();
      } finally {
        this._dropping = false;
      }
    },
    /** destroy() runs on a private instance only; destroying the component's would break the app. */onQueueThenDestroy: function _onQueueThenDestroy() {
      this.dropping(() => this._privateSequencer?.destroy());
      const seq = this.createPrivateSequencer();
      this._privateSequencer = seq;
      this.queueBatch(seq, 3, "Message #index");
      this.logEvent(`Queued 3 messages on a private sequencer, destroy() follows in ${DELAY_MS / 1000} s`);
      this.later(() => {
        // #region doc:sequencer-destroy
        const dropped = seq.getQueueDepth();
        this.dropping(() => seq.destroy());
        // #endregion doc:sequencer-destroy
        this._privateSequencer = undefined;
        this.logEvent(`destroy() closed the open box and dropped ${dropped} waiting messages`);
      }, DELAY_MS);
    },
    createPrivateSequencer: function _createPrivateSequencer() {
      return new LibMessageBoxSequencer();
    }
  });
  return MessageBoxSequencer;
});
//# sourceMappingURL=MessageBoxSequencer-dbg.controller.js.map
