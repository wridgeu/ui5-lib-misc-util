import Log from "sap/base/Log";
import type { Button$PressEvent } from "sap/m/Button";
import CheckBox from "sap/m/CheckBox";
import DatePicker from "sap/m/DatePicker";
import FormattedText from "sap/m/FormattedText";
import Input from "sap/m/Input";
import Label from "sap/m/Label";
import Select from "sap/m/Select";
import { ButtonType, PlacementType } from "sap/m/library";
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
