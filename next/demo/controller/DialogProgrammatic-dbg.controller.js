sap.ui.define(["sap/base/Log", "sap/base/strings/formatMessage", "sap/m/Text", "sap/m/CheckBox", "sap/m/DatePicker", "sap/m/FormattedText", "sap/m/Input", "sap/m/Label", "sap/m/Select", "sap/m/library", "sap/ui/core/Fragment", "sap/ui/core/Item", "sap/ui/core/library", "sap/ui/layout/form/SimpleForm", "sap/ui/layout/form/ResponsiveGridLayout", "sap/ui/model/json/JSONModel", "./BaseController"], function (Log, formatMessage, Text, CheckBox, DatePicker, FormattedText, Input, Label, Select, sap_m_library, Fragment, Item, sap_ui_core_library, SimpleForm, sap_ui_layout_form_ResponsiveGridLayout, JSONModel, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const ButtonType = sap_m_library["ButtonType"];
  const PlacementType = sap_m_library["PlacementType"];
  const ValueState = sap_ui_core_library["ValueState"];
  const BaseController = _interopRequireDefault(__BaseController);
  /** Binding string for a `dlgprog.*` i18n key; the overlay inherits the owner view's i18n model. */
  const t = key => `{i18n>dlgprog.${key}}`;

  /**
   * Demonstrates the content-mode flows on `DialogManager.open()`.
   *
   * @namespace demo.util.app.controller
   */
  const DialogProgrammatic = BaseController.extend("demo.util.app.controller.DialogProgrammatic", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this._orderModel = new JSONModel();
      this._complexFormModel = new JSONModel();
      this._xmlFormModel = new JSONModel({
        name: ""
      });
      this._counterModel = new JSONModel({
        opens: 0
      });
      this._timers = new Set();
    },
    onInit: function _onInit() {
      this.getView().setModel(new JSONModel({
        eventLog: "",
        result: ""
      }), "playground");
    },
    onExit: function _onExit() {
      for (const id of this._timers) {
        clearTimeout(id);
      }
      this._timers.clear();
    },
    _schedule: function _schedule(fn, ms) {
      const id = setTimeout(() => {
        this._timers.delete(id);
        fn();
      }, ms);
      this._timers.add(id);
    },
    /** Console plus the on-page event log. */_log: function _log(entry) {
      Log.info(entry, undefined, "DialogProgrammatic");
      this.logEvent(entry);
    },
    onNavToDialog: function _onNavToDialog() {
      this.getRouter().navTo("dialog");
    },
    onConfirm: function _onConfirm() {
      this.getOwnerComponent().getDialogManager().open({
        id: "confirmDelete",
        owner: this.getView(),
        content: t("confirm.content"),
        title: t("confirm.title"),
        beginButton: {
          text: t("delete"),
          type: ButtonType.Reject,
          press: (_event, close) => close()
        },
        endButton: {
          text: t("cancel"),
          press: (_event, close) => close()
        },
        // Focus the safe action, so Enter does not delete.
        configure: overlay => {
          const cancel = overlay.getEndButton();
          if (cancel) overlay.setInitialFocus(cancel);
        }
      });
    },
    onReuseOpen: function _onReuseOpen() {
      this.getOwnerComponent().getDialogManager().open({
        id: "editOrder",
        owner: this.getView(),
        data: {
          orderId: "4711"
        },
        // Runs on the first open only: reuse mode keeps the overlay, and
        // with it this Input, alive between cycles.
        content: () => {
          const input = new Input({
            value: "{/orderId}"
          });
          const label = new Label({
            text: t("reuse.orderId"),
            labelFor: input
          });
          input.setModel(this._orderModel);
          return [label, input];
        },
        title: t("reuse.title"),
        cacheMode: "reuse",
        onData: data => {
          this._orderModel.setProperty("/orderId", data.orderId);
        },
        beginButton: {
          text: t("save"),
          type: ButtonType.Emphasized,
          press: (_event, close) => {
            this._log(`Saved order: ${String(this._orderModel.getProperty("/orderId"))}`);
            close();
          }
        },
        endButton: {
          text: t("cancel"),
          press: (_event, close) => close()
        }
      });
    },
    onPopoverOpen: function _onPopoverOpen(event) {
      this.getOwnerComponent().getDialogManager().open({
        id: "rowDetails",
        owner: this.getView(),
        dockingControl: event.getSource(),
        content: t("popover.content"),
        title: t("popover.title"),
        overlayType: "Popover",
        placement: PlacementType.VerticalPreferredBottom
      });
    },
    onSugarPopoverOpen: function _onSugarPopoverOpen(event) {
      // openPopover derives both the owner view (parent chain) and the id
      // (the button's local id + "--popover"), so neither is passed here.
      this.getOwnerComponent().getDialogManager().openPopover(event.getSource(), t("sugar.content"), {
        title: t("sugar.title"),
        placement: PlacementType.VerticalPreferredBottom
      });
    },
    onResponsivePopoverOpen: function _onResponsivePopoverOpen(event) {
      this.getOwnerComponent().getDialogManager().open({
        id: "responsiveDetails",
        owner: this.getView(),
        dockingControl: event.getSource(),
        content: t("rp.content"),
        title: t("rp.title"),
        overlayType: "ResponsivePopover",
        placement: PlacementType.VerticalPreferredBottom,
        beginButton: {
          text: t("apply"),
          type: ButtonType.Emphasized,
          press: (_e, close) => close()
        },
        endButton: {
          text: t("close"),
          press: (_e, close) => close()
        }
      });
    },
    onPromiseOpen: function _onPromiseOpen(event) {
      // open() awaits the content Promise, so nothing is on screen for the
      // first 800ms: the trigger carries the progress. The button needs
      // busyIndicatorDelay="0" in the view, or its 1s default outlives the load.
      const button = event.getSource();
      button.setBusy(true);
      const provider = this.getOwnerComponent().getDialogManager().open({
        id: "asyncDeepDive",
        owner: this.getView(),
        title: t("promise.title"),
        content: () => new Promise(resolve => {
          this._schedule(() => {
            resolve(new FormattedText({
              htmlText: t("promise.content")
            }));
          }, 800);
        }),
        endButton: {
          text: t("close"),
          press: (_event, close) => close()
        }
      });
      // once("afterOpen") settles either way: it rejects when a failed open
      // destroys the provider, so the button never stays busy.
      void provider.once("afterOpen").catch(() => undefined).finally(() => button.setBusy(false));
    },
    onPromiseReuseOpen: function _onPromiseReuseOpen() {
      this.getOwnerComponent().getDialogManager().open({
        id: "promiseReuse",
        owner: this.getView(),
        title: t("counter.title"),
        cacheMode: "reuse",
        // Runs on the first open only; the Promise is awaited before the shell exists.
        content: () => new Promise(resolve => {
          this._schedule(() => {
            const text = new Text({
              text: `${t("counter.content")} {/opens}`
            });
            text.setModel(this._counterModel);
            resolve(text);
          }, 300);
        }),
        // Runs on every open: the refresh point of a reused dialog.
        onData: () => {
          const opens = this._counterModel.getProperty("/opens");
          this._counterModel.setProperty("/opens", opens + 1);
        },
        endButton: {
          text: t("close"),
          press: (_event, close) => close()
        }
      });
    },
    onConfigureOpen: function _onConfigureOpen() {
      this.getOwnerComponent().getDialogManager().open({
        id: "configurable",
        owner: this.getView(),
        title: t("configure.title"),
        content: t("configure.content"),
        contentWidth: "30rem",
        configure: overlay => {
          overlay.setDraggable(true);
          overlay.setResizable(true);
        },
        onAfterOpen: overlay => {
          this._log(`Dialog opened: ${overlay.getId()}`);
        },
        onDestroy: () => {
          this._log("Dialog destroyed");
        },
        endButton: {
          text: t("close"),
          press: (_event, close) => close()
        }
      });
    },
    onInitialFocusOpen: function _onInitialFocusOpen() {
      let second;
      this.getOwnerComponent().getDialogManager().open({
        id: "initialFocus",
        owner: this.getView(),
        title: t("focus.title"),
        content: () => {
          const first = new Input();
          second = new Input();
          return [new Label({
            text: t("focus.first"),
            labelFor: first
          }), first, new Label({
            text: t("focus.second"),
            labelFor: second
          }), second];
        },
        configure: overlay => {
          if (second) overlay.setInitialFocus(second);
        },
        endButton: {
          text: t("close"),
          press: (_event, close) => close()
        }
      });
    },
    onStateOpen: function _onStateOpen() {
      this.getOwnerComponent().getDialogManager().open({
        id: "warningState",
        owner: this.getView(),
        title: t("state.title"),
        content: t("state.content"),
        state: ValueState.Warning,
        endButton: {
          text: t("acknowledge"),
          press: (_event, close) => close()
        }
      });
    },
    onInheritedModelOpen: function _onInheritedModelOpen() {
      // Shows that configure runs after addDependent: a model set in configure
      // propagates immediately to content controls whose bindings are already
      // pending resolution. No setModel call inside the content factory needed.
      const model = new JSONModel({
        label: "Widget A",
        stock: 42
      });
      this.getOwnerComponent().getDialogManager().open({
        id: "inheritedModel",
        owner: this.getView(),
        title: t("model.title"),
        content: () => new Text({
          text: {
            parts: ["i18n>dlgprog.model.content", "product>/label", "product>/stock"],
            formatter: (pattern, label, stock) => pattern ? formatMessage(pattern, [label, stock]) : ""
          }
        }),
        configure: overlay => {
          overlay.setModel(model, "product");
        },
        endButton: {
          text: t("close"),
          press: (_e, close) => close()
        }
      });
    },
    onXmlFragmentOpen: function _onXmlFragmentOpen() {
      this.getOwnerComponent().getDialogManager().open({
        id: "xmlFragmentContent",
        owner: this.getView(),
        title: t("xml.title"),
        cacheMode: "reuse",
        data: {
          name: "Ada Lovelace"
        },
        // Fragment.load returns a Promise<Control>; the provider awaits it
        // before building the shell, exactly like a top-level fragment load.
        // scope.createId scopes the fragment's control IDs to the owner view;
        // scope.controller wires XML event-handler expressions (liveChange
        // below) to this controller without a closure.
        content: ({
          createId,
          controller
        }) => Fragment.load({
          id: createId("xmlForm"),
          name: "demo.util.app.view.dialogs.XmlContentForm",
          controller
        }).then(root => {
          root.setModel(this._xmlFormModel);
          return root;
        }),
        onData: data => {
          this._xmlFormModel.setData({
            name: data.name
          });
        },
        beginButton: {
          text: t("submit"),
          type: ButtonType.Emphasized,
          press: (_e, close) => {
            this._log(`Submitted: ${String(this._xmlFormModel.getProperty("/name"))}`);
            close();
          }
        },
        endButton: {
          text: t("cancel"),
          press: (_e, close) => close()
        }
      });
    },
    /** Demonstrates that XML liveChange resolves against scope.controller. */onXmlContentLiveChange: function _onXmlContentLiveChange(event) {
      this._log(`name liveChange: ${event.getParameter("value")}`);
    },
    onComplexFormOpen: function _onComplexFormOpen() {
      this.getOwnerComponent().getDialogManager().open({
        id: "complexForm",
        owner: this.getView(),
        data: {
          name: "Ada Lovelace",
          email: "ada@example.com",
          department: "eng",
          startDate: "",
          notify: true
        },
        title: t("complex.title"),
        content: () => {
          const form = new SimpleForm({
            editable: true,
            labelSpanM: 4,
            content: [new Label({
              text: t("form.name"),
              required: true
            }), new Input({
              value: "{/name}",
              valueState: "{/nameState}",
              valueStateText: t("valueState.nameRequired")
            }), new Label({
              text: t("form.email"),
              required: true
            }), new Input({
              type: "Email",
              value: "{/email}",
              valueState: "{/emailState}",
              valueStateText: t("valueState.emailRequired")
            }), new Label({
              text: t("form.department")
            }), new Select({
              selectedKey: "{/department}",
              items: [new Item({
                key: "eng",
                text: t("form.engineering")
              }), new Item({
                key: "sales",
                text: t("form.sales")
              }), new Item({
                key: "ops",
                text: t("form.operations")
              })]
            }), new Label({
              text: t("form.startDate")
            }), new DatePicker({
              value: "{/startDate}"
            }), new Label({
              text: t("form.notifications")
            }), new CheckBox({
              selected: "{/notify}",
              text: t("form.notifyMe")
            })]
          });
          form.setModel(this._complexFormModel);
          return form;
        },
        cacheMode: "reuse",
        contentWidth: "30rem",
        onData: data => {
          this._complexFormModel.setData({
            ...data,
            nameState: ValueState.None,
            emailState: ValueState.None
          });
        },
        beginButton: {
          text: t("submit"),
          type: ButtonType.Emphasized,
          press: (_event, close) => {
            const model = this._complexFormModel;
            const name = model.getProperty("/name").trim();
            const email = model.getProperty("/email").trim();
            const nameState = name ? ValueState.None : ValueState.Error;
            const emailState = email ? ValueState.None : ValueState.Error;
            model.setProperty("/nameState", nameState);
            model.setProperty("/emailState", emailState);
            if (name && email) {
              this._log(`Submitted: ${name} <${email}>`);
              close();
            }
          }
        },
        endButton: {
          text: t("cancel"),
          press: (_event, close) => close()
        }
      });
    },
    onAwaitConfirmOpen: function _onAwaitConfirmOpen() {
      // once() listens on the overlay, so CONFIRM is fired on the overlay captured in configure.
      let overlay;
      const provider = this.getOwnerComponent().getDialogManager().open({
        id: "awaitConfirm",
        owner: this.getView(),
        title: t("await.title"),
        content: t("await.content"),
        configure: shell => {
          overlay = shell;
        },
        beginButton: {
          text: t("await.ok"),
          type: ButtonType.Emphasized,
          press: (_event, close) => {
            overlay?.fireEvent("CONFIRM");
            close();
          }
        },
        endButton: {
          text: t("cancel"),
          press: (_event, close) => close()
        }
      });
      // once() rejects when the dialog closes without CONFIRM (Cancel, Escape).
      void provider.once("CONFIRM").then(() => "confirmed", () => "dismissed").then(result => {
        const model = this.getView()?.getModel("playground");
        if (!model) return;
        model.setProperty("/result", result);
        this._log(`once("CONFIRM"): ${result}`);
      });
    }
  });
  return DialogProgrammatic;
});
//# sourceMappingURL=DialogProgrammatic-dbg.controller.js.map
