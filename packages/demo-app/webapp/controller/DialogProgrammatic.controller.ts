import Log from "sap/base/Log";
import formatMessage from "sap/base/strings/formatMessage";
import type { Button$PressEvent } from "sap/m/Button";
import type Dialog from "sap/m/Dialog";
import type { Input$LiveChangeEvent } from "sap/m/Input";
import Text from "sap/m/Text";
import CheckBox from "sap/m/CheckBox";
import DatePicker from "sap/m/DatePicker";
import FormattedText from "sap/m/FormattedText";
import Input from "sap/m/Input";
import Label from "sap/m/Label";
import Select from "sap/m/Select";
import { ButtonType, PlacementType } from "sap/m/library";
import type Control from "sap/ui/core/Control";
import Fragment from "sap/ui/core/Fragment";
import Item from "sap/ui/core/Item";
import { ValueState } from "sap/ui/core/library";
import type View from "sap/ui/core/mvc/View";
import SimpleForm from "sap/ui/layout/form/SimpleForm";
// SimpleForm loads its layout lazily; without it loaded, Dialog's initial focus can land on Submit.
import "sap/ui/layout/form/ResponsiveGridLayout";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { DialogHandle } from "ui5/misc/util/dialog/DialogManager";
import BaseController from "./BaseController";

/** Binding string for a `dlgprog.*` i18n key; the overlay inherits the owner view's i18n model. */
const t = (key: string): string => `{i18n>dlgprog.${key}}`;

/**
 * Demonstrates the content-mode flows on `DialogManager.open()`.
 *
 * @namespace demo.util.app.controller
 */
export default class DialogProgrammatic extends BaseController {
	private readonly _orderModel = new JSONModel();
	private readonly _complexFormModel = new JSONModel();
	private readonly _xmlFormModel = new JSONModel({ name: "" });
	private readonly _counterModel = new JSONModel({ opens: 0 });
	private readonly _timers = new Map<number, () => void>();
	private readonly _pendingOpens = new Set<DialogHandle>();
	private _hideEpoch = 0;
	private _exited = false;

	public onInit(): void {
		const view = this.getView()!;
		view.setModel(new JSONModel({ eventLog: "", result: "" }), "playground");
		view.addEventDelegate({
			onBeforeHide: () => this._cancelPendingOpens(),
		});
	}

	private _cancelPendingOpens(): void {
		this._hideEpoch++;
		// Destroy in-flight providers before settling timers so a cancelled
		// cacheMode="reuse" open never caches an empty dialog or runs onData.
		for (const handle of this._pendingOpens) {
			handle.destroy();
		}
		this._pendingOpens.clear();
		for (const [id, settle] of this._timers) {
			window.clearTimeout(id);
			settle();
		}
		this._timers.clear();
	}

	public onExit(): void {
		this._exited = true;
		this._cancelPendingOpens();
		this._orderModel.destroy();
		this._complexFormModel.destroy();
		this._xmlFormModel.destroy();
		this._counterModel.destroy();
		this.findPlaygroundModel()?.destroy();
	}

	/** Settle cancelled factories without creating controls after their owner has gone or hidden. */
	private async _delayedContent(ms: number, create: () => Control): Promise<Control | Control[]> {
		const epoch = this._hideEpoch;
		const { promise, resolve } = Promise.withResolvers<void>();
		const id = window.setTimeout(resolve, ms);
		this._timers.set(id, resolve);
		await promise;
		this._timers.delete(id);
		return this._exited || epoch !== this._hideEpoch ? [] : create();
	}

	/** Console plus the on-page event log. */
	private _log(entry: string): void {
		Log.info(entry, undefined, "DialogProgrammatic");
		this.logEvent(entry);
	}

	public onNavToDialog(): void {
		this.getRouter().navTo("dialog");
	}

	public onConfirm(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "confirmDelete",
				owner: this.getView() as View,
				content: t("confirm.content"),
				title: t("confirm.title"),
				beginButton: {
					text: t("delete"),
					type: ButtonType.Reject,
					press: (_event, close) => close(),
				},
				endButton: { text: t("cancel"), press: (_event, close) => close() },
				// Focus the safe action, so Enter does not delete.
				configure: (overlay) => {
					const cancel = overlay.getEndButton();
					if (cancel) overlay.setInitialFocus(cancel);
				},
			});
	}

	public onReuseOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "editOrder",
				owner: this.getView() as View,
				data: { orderId: "4711" },
				// Runs on the first open only: reuse mode keeps the overlay, and
				// with it this Input, alive between cycles.
				content: () => {
					const input = new Input({ value: "{/orderId}" });
					const label = new Label({ text: t("reuse.orderId"), labelFor: input });
					input.setModel(this._orderModel);
					return [label, input];
				},
				title: t("reuse.title"),
				cacheMode: "reuse",
				onData: (data) => {
					this._orderModel.setProperty("/orderId", (data as { orderId: string }).orderId);
				},
				beginButton: {
					text: t("save"),
					type: ButtonType.Emphasized,
					press: (_event, close) => {
						this._log(
							`Saved order: ${String(this._orderModel.getProperty("/orderId"))}`,
						);
						close();
					},
				},
				endButton: { text: t("cancel"), press: (_event, close) => close() },
			});
	}

	public onPopoverOpen(event: Button$PressEvent): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "rowDetails",
				owner: this.getView() as View,
				dockingControl: event.getSource(),
				content: t("popover.content"),
				title: t("popover.title"),
				overlayType: "Popover",
				placement: PlacementType.VerticalPreferredBottom,
			});
	}

	public onSugarPopoverOpen(event: Button$PressEvent): void {
		// openPopover derives both the owner view (parent chain) and the id
		// (the button's local id + "--popover"), so neither is passed here.
		this.getOwnerComponent()
			.getDialogManager()
			.openPopover(event.getSource(), t("sugar.content"), {
				title: t("sugar.title"),
				placement: PlacementType.VerticalPreferredBottom,
			});
	}

	public onResponsivePopoverOpen(event: Button$PressEvent): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "responsiveDetails",
				owner: this.getView() as View,
				dockingControl: event.getSource(),
				content: t("rp.content"),
				title: t("rp.title"),
				overlayType: "ResponsivePopover",
				placement: PlacementType.VerticalPreferredBottom,
				beginButton: {
					text: t("apply"),
					type: ButtonType.Emphasized,
					press: (_e, close) => close(),
				},
				endButton: { text: t("close"), press: (_e, close) => close() },
			});
	}

	public onPromiseOpen(event: Button$PressEvent): void {
		// open() awaits the content Promise, so nothing is on screen for the
		// first 800ms: the trigger carries the progress. The button needs
		// busyIndicatorDelay="0" in the view, or its 1s default outlives the load.
		const button = event.getSource();
		button.setBusy(true);
		const provider = this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "asyncDeepDive",
				owner: this.getView() as View,
				title: t("promise.title"),
				content: () =>
					this._delayedContent(
						800,
						() => new FormattedText({ htmlText: t("promise.content") }),
					),
				endButton: { text: t("close"), press: (_event, close) => close() },
			});
		this._pendingOpens.add(provider);
		// once("afterOpen") settles either way: it rejects when a failed open
		// destroys the provider, so the button never stays busy.
		void provider
			.once("afterOpen")
			.catch(() => undefined)
			.finally(() => {
				this._pendingOpens.delete(provider);
				if (!button.isDestroyed()) button.setBusy(false);
			});
	}

	public onPromiseReuseOpen(): void {
		const provider = this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "promiseReuse",
				owner: this.getView() as View,
				title: t("counter.title"),
				cacheMode: "reuse",
				// Runs on the first open only; the Promise is awaited before the shell exists.
				content: () =>
					this._delayedContent(300, () => {
						const text = new Text({ text: `${t("counter.content")} {/opens}` });
						text.setModel(this._counterModel);
						return text;
					}),
				// Runs on every open: the refresh point of a reused dialog.
				onData: () => {
					const opens = this._counterModel.getProperty("/opens") as number;
					this._counterModel.setProperty("/opens", opens + 1);
				},
				endButton: { text: t("close"), press: (_event, close) => close() },
			});
		this._pendingOpens.add(provider);
		void provider
			.once("afterOpen")
			.catch(() => undefined)
			.finally(() => {
				this._pendingOpens.delete(provider);
			});
	}

	public onConfigureOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "configurable",
				owner: this.getView() as View,
				title: t("configure.title"),
				content: t("configure.content"),
				contentWidth: "30rem",
				configure: (overlay) => {
					overlay.setDraggable(true);
					overlay.setResizable(true);
				},
				onAfterOpen: (overlay) => {
					this._log(`Dialog opened: ${overlay.getId()}`);
				},
				onDestroy: () => {
					this._log("Dialog destroyed");
				},
				endButton: { text: t("close"), press: (_event, close) => close() },
			});
	}

	public onInitialFocusOpen(): void {
		let second: Input | undefined;
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "initialFocus",
				owner: this.getView() as View,
				title: t("focus.title"),
				content: () => {
					const first = new Input();
					second = new Input();
					return [
						new Label({ text: t("focus.first"), labelFor: first }),
						first,
						new Label({ text: t("focus.second"), labelFor: second }),
						second,
					];
				},
				configure: (overlay) => {
					if (second) overlay.setInitialFocus(second);
				},
				endButton: { text: t("close"), press: (_event, close) => close() },
			});
	}

	public onStateOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "warningState",
				owner: this.getView() as View,
				title: t("state.title"),
				content: t("state.content"),
				state: ValueState.Warning,
				endButton: { text: t("acknowledge"), press: (_event, close) => close() },
			});
	}

	public onInheritedModelOpen(): void {
		// Shows that configure runs after addDependent: a model set in configure
		// propagates immediately to content controls whose bindings are already
		// pending resolution. No setModel call inside the content factory needed.
		let model: JSONModel | undefined;
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "inheritedModel",
				owner: this.getView() as View,
				title: t("model.title"),
				content: () =>
					new Text({
						text: {
							parts: [
								"i18n>dlgprog.model.content",
								"product>/label",
								"product>/stock",
							],
							formatter: (pattern?: string, label?: string, stock?: number) =>
								pattern ? formatMessage(pattern, [label, stock]) : "",
						},
					}),
				configure: (overlay) => {
					model = new JSONModel({ label: "Widget A", stock: 42 });
					overlay.setModel(model, "product");
				},
				onDestroy: () => model?.destroy(),
				endButton: { text: t("close"), press: (_e, close) => close() },
			});
	}

	public onXmlFragmentOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "xmlFragmentContent",
				owner: this.getView() as View,
				title: t("xml.title"),
				cacheMode: "reuse",
				data: { name: "Ada Lovelace" },
				// Fragment.load returns a Promise<Control>; the provider awaits it
				// before building the shell, exactly like a top-level fragment load.
				// scope.createId scopes the fragment's control IDs to the owner view;
				// scope.controller wires XML event-handler expressions (liveChange
				// below) to this controller without a closure.
				content: ({ createId, controller }) =>
					(
						Fragment.load({
							id: createId("xmlForm"),
							name: "demo.util.app.view.dialogs.XmlContentForm",
							controller,
						}) as Promise<Control>
					).then((root) => {
						if (!this._exited) root.setModel(this._xmlFormModel);
						return root;
					}),
				onData: (data) => {
					this._xmlFormModel.setData({ name: (data as { name: string }).name });
				},
				beginButton: {
					text: t("submit"),
					type: ButtonType.Emphasized,
					press: (_e, close) => {
						this._log(`Submitted: ${String(this._xmlFormModel.getProperty("/name"))}`);
						close();
					},
				},
				endButton: { text: t("cancel"), press: (_e, close) => close() },
			});
	}

	/** Demonstrates that XML liveChange resolves against scope.controller. */
	public onXmlContentLiveChange(event: Input$LiveChangeEvent): void {
		this._log(`name liveChange: ${event.getParameter("value")}`);
	}

	public onComplexFormOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "complexForm",
				owner: this.getView() as View,
				data: {
					name: "Ada Lovelace",
					email: "ada@example.com",
					department: "eng",
					startDate: "",
					notify: true,
				},
				title: t("complex.title"),
				content: () => {
					const form = new SimpleForm({
						editable: true,
						labelSpanM: 4,
						content: [
							new Label({ text: t("form.name"), required: true }),
							new Input({
								value: "{/name}",
								valueState: "{/nameState}",
								valueStateText: t("valueState.nameRequired"),
							}),
							new Label({ text: t("form.email"), required: true }),
							new Input({
								type: "Email",
								value: "{/email}",
								valueState: "{/emailState}",
								valueStateText: t("valueState.emailRequired"),
							}),
							new Label({ text: t("form.department") }),
							new Select({
								selectedKey: "{/department}",
								items: [
									new Item({ key: "eng", text: t("form.engineering") }),
									new Item({ key: "sales", text: t("form.sales") }),
									new Item({ key: "ops", text: t("form.operations") }),
								],
							}),
							new Label({ text: t("form.startDate") }),
							new DatePicker({ value: "{/startDate}" }),
							new Label({ text: t("form.notifications") }),
							new CheckBox({
								selected: "{/notify}",
								text: t("form.notifyMe"),
							}),
						],
					});
					form.setModel(this._complexFormModel);
					return form;
				},
				cacheMode: "reuse",
				contentWidth: "30rem",
				onData: (data) => {
					this._complexFormModel.setData({
						...data,
						nameState: ValueState.None,
						emailState: ValueState.None,
					});
				},
				beginButton: {
					text: t("submit"),
					type: ButtonType.Emphasized,
					press: (_event, close) => {
						const model = this._complexFormModel;
						const name = (model.getProperty("/name") as string).trim();
						const email = (model.getProperty("/email") as string).trim();
						const nameState = name ? ValueState.None : ValueState.Error;
						const emailState = email ? ValueState.None : ValueState.Error;
						model.setProperty("/nameState", nameState);
						model.setProperty("/emailState", emailState);

						if (name && email) {
							this._log(`Submitted: ${name} <${email}>`);
							close();
						}
					},
				},
				endButton: { text: t("cancel"), press: (_event, close) => close() },
			});
	}

	public onAwaitConfirmOpen(): void {
		// once() listens on the overlay, so CONFIRM is fired on the overlay captured in configure.
		let overlay: Dialog | undefined;
		const provider = this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "awaitConfirm",
				owner: this.getView() as View,
				title: t("await.title"),
				content: t("await.content"),
				configure: (shell) => {
					overlay = shell;
				},
				beginButton: {
					text: t("await.ok"),
					type: ButtonType.Emphasized,
					press: (_event, close) => {
						overlay?.fireEvent("CONFIRM");
						close();
					},
				},
				endButton: { text: t("cancel"), press: (_event, close) => close() },
			});
		// once() rejects when the dialog closes without CONFIRM (Cancel, Escape).
		void provider
			.once("CONFIRM")
			.then(
				() => "confirmed",
				() => "dismissed",
			)
			.then((result) => {
				const model = this.findPlaygroundModel();
				if (!model || this._exited) return;
				model.setProperty("/result", result);
				this._log(`once("CONFIRM"): ${result}`);
			});
	}
}
