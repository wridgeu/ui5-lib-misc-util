import Log from "sap/base/Log";
import type { Button$PressEvent } from "sap/m/Button";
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
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/**
 * Demonstrates the content-mode flows on `DialogManager.open()`.
 *
 * @namespace demo.util.app.controller
 */
export default class DialogProgrammatic extends BaseController {
	private readonly _orderModel = new JSONModel();
	private readonly _complexFormModel = new JSONModel();
	private readonly _xmlFormModel = new JSONModel({ name: "" });

	public onConfirm(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "confirmDelete",
				owner: this.getView() as View,
				content: "Delete this row?",
				title: "Confirm",
				beginButton: {
					text: "Delete",
					type: ButtonType.Reject,
					press: (_event, close) => close(),
				},
				endButton: { text: "Cancel", press: (_event, close) => close() },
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
					const input = new Input({ placeholder: "Order id", value: "{/orderId}" });
					input.setModel(this._orderModel);
					return input;
				},
				title: "Edit order",
				cacheMode: "reuse",
				onData: (data) => {
					this._orderModel.setProperty("/orderId", (data as { orderId: string }).orderId);
				},
				beginButton: { text: "Save", press: (_event, close) => close() },
				endButton: { text: "Cancel", press: (_event, close) => close() },
			});
	}

	public onPopoverOpen(event: Button$PressEvent): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "rowDetails",
				owner: this.getView() as View,
				dockingControl: event.getSource(),
				content: "Quick info.",
				title: "Row details",
				overlayType: "Popover",
				placement: PlacementType.Bottom,
			});
	}

	public onSugarPopoverOpen(event: Button$PressEvent): void {
		// openPopover derives both the owner view (parent chain) and the id
		// (the button's local id + "--popover"), so neither is passed here.
		this.getOwnerComponent()
			.getDialogManager()
			.openPopover(event.getSource(), "Stock is replenished every Monday.", {
				title: "Availability",
				placement: PlacementType.Bottom,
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
				title: "Deep dive (async)",
				content: () =>
					new Promise<FormattedText>((resolve) => {
						setTimeout(() => {
							resolve(
								new FormattedText({
									htmlText:
										"<h4>Summary</h4><p>Loaded after a simulated delay. " +
										"The dialog stayed closed until this text was ready.</p>",
								}),
							);
						}, 800);
					}),
				endButton: { text: "Close", press: (_event, close) => close() },
			});
		// once("afterOpen") settles either way: it rejects when a failed open
		// destroys the provider, so the button never stays busy.
		void provider
			.once("afterOpen")
			.catch(() => undefined)
			.finally(() => button.setBusy(false));
	}

	public onConfigureOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "configurable",
				owner: this.getView() as View,
				title: "Resizable + draggable",
				content: "configure(overlay) made this dialog draggable and resizable.",
				configure: (overlay) => {
					overlay.setDraggable(true);
					overlay.setResizable(true);
				},
				onAfterOpen: (overlay) => {
					Log.info(`Dialog opened: ${overlay.getId()}`, undefined, "DialogProgrammatic");
				},
				onDestroy: () => {
					Log.info("Dialog destroyed", undefined, "DialogProgrammatic");
				},
				endButton: { text: "Close", press: (_event, close) => close() },
			});
	}

	public onStateOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "warningState",
				owner: this.getView() as View,
				title: "Disk usage near limit",
				content: "You are at 92% of your quota. Consider archiving old logs.",
				state: ValueState.Warning,
				endButton: { text: "Acknowledge", press: (_event, close) => close() },
			});
	}

	public onInheritedModelOpen(): void {
		// Shows that configure runs after addDependent: a model set in configure
		// propagates immediately to content controls whose bindings are already
		// pending resolution. No setModel call inside the content factory needed.
		const model = new JSONModel({ label: "Widget A", stock: 42 });
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "inheritedModel",
				owner: this.getView() as View,
				title: "Inherited model via configure",
				content: () =>
					new Text({
						text: "{product>label} — stock: {product>stock}",
					}),
				configure: (overlay) => {
					overlay.setModel(model, "product");
				},
				endButton: { text: "Close", press: (_e, close) => close() },
			});
	}

	public onXmlFragmentOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "xmlFragmentContent",
				owner: this.getView() as View,
				title: "XML fragment as content",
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
						root.setModel(this._xmlFormModel);
						return root;
					}),
				onData: (data) => {
					this._xmlFormModel.setData({ name: (data as { name: string }).name });
				},
				beginButton: {
					text: "Submit",
					type: ButtonType.Emphasized,
					press: (_e, close) => {
						Log.info(
							`Submitted: ${String(this._xmlFormModel.getProperty("/name"))}`,
							undefined,
							"DialogProgrammatic",
						);
						close();
					},
				},
				endButton: { text: "Cancel", press: (_e, close) => close() },
			});
	}

	/** Demonstrates that XML liveChange resolves against scope.controller. */
	public onXmlContentLiveChange(event: Input$LiveChangeEvent): void {
		Log.info(
			`name liveChange: ${event.getParameter("value")}`,
			undefined,
			"DialogProgrammatic",
		);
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
				title: "Onboard new hire",
				content: () => {
					const form = new SimpleForm({
						editable: true,
						labelSpanM: 4,
						content: [
							new Label({ text: "Name", required: true }),
							new Input({ value: "{/name}", valueState: "{/nameState}" }),
							new Label({ text: "Email", required: true }),
							new Input({
								type: "Email",
								value: "{/email}",
								valueState: "{/emailState}",
							}),
							new Label({ text: "Department" }),
							new Select({
								selectedKey: "{/department}",
								items: [
									new Item({ key: "eng", text: "Engineering" }),
									new Item({ key: "sales", text: "Sales" }),
									new Item({ key: "ops", text: "Operations" }),
								],
							}),
							new Label({ text: "Start date" }),
							new DatePicker({ value: "{/startDate}" }),
							new Label({ text: "Notifications" }),
							new CheckBox({
								selected: "{/notify}",
								text: "Email me updates",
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
					text: "Submit",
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
							close();
						}
					},
				},
				endButton: { text: "Cancel", press: (_event, close) => close() },
			});
	}
}
