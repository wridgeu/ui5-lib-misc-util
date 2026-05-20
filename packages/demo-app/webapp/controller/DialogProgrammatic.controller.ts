import Log from "sap/base/Log";
import type { Button$PressEvent } from "sap/m/Button";
import CheckBox from "sap/m/CheckBox";
import DatePicker from "sap/m/DatePicker";
import type Dialog from "sap/m/Dialog";
import FormattedText from "sap/m/FormattedText";
import Input from "sap/m/Input";
import Label from "sap/m/Label";
import Select from "sap/m/Select";
import Text from "sap/m/Text";
import { ButtonType, PlacementType } from "sap/m/library";
import UI5Element from "sap/ui/core/Element";
import Item from "sap/ui/core/Item";
import { ValueState } from "sap/ui/core/library";
import type View from "sap/ui/core/mvc/View";
import SimpleForm from "sap/ui/layout/form/SimpleForm";
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/**
 * Demonstrates the content-mode flows on `DialogManager.open()`:
 *
 * - Trivial confirm (default `overlayType: "Dialog"`) with `beginButton`
 *   and `endButton` shorthand that close the dialog via the injected
 *   `close` helper.
 * - Reuse-mode form Dialog that holds a single `Input` across opens and
 *   uses `onData` as the explicit per-open reset point.
 * - Popover anchored to its trigger button via `dockingControl`; the
 *   provider defaults `dependentTarget` to `"control"` for popovers with
 *   a docking control, so the button's models propagate without an
 *   explicit setting.
 * - Async (Promise) content: the dialog opens immediately in busy state
 *   and populates when the Promise resolves; auto-busy is wired by the
 *   provider with zero indicator delay.
 * - `configure(overlay)` escape hatch combined with the `onAfterOpen` and
 *   `onDestroy` lifecycle hooks; the shell is made draggable and
 *   resizable from the configure callback.
 * - Severity-styled Dialog via the `state` field (`ValueState.Warning`).
 * - Complex multi-field SimpleForm with required-field validation; the
 *   form is built once and reused across opens via `cacheMode: "reuse"`,
 *   `onData` resets values per open, and `onAfterOpen` focuses the first
 *   field after the open animation.
 *
 * @namespace demo.util.app.controller
 */
export default class DialogProgrammatic extends BaseController {
	private _orderForm?: Input;
	private _complexForm?: SimpleForm;

	public onConfirm(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "confirmDelete",
				owner: this.getView() as View,
				content: new Text({ text: "Delete this row?" }),
				title: "Confirm",
				beginButton: {
					text: "Delete",
					type: ButtonType.Reject,
					press: (_event, close) => {
						close();
					},
				},
				endButton: {
					text: "Cancel",
					press: (_event, close) => {
						close();
					},
				},
			});
	}

	public onReuseOpen(): void {
		// Build the Input once and reuse it across opens. The dialog owns the
		// control's parent (the overlay), but the reuse cache mode keeps the
		// overlay alive between cycles, so the same Input survives.
		this._orderForm ??= new Input({ placeholder: "Order id", value: "{/orderId}" });
		if (!this._orderForm.getModel()) {
			this._orderForm.setModel(new JSONModel({ orderId: "" }));
		}
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "editOrder",
				owner: this.getView() as View,
				data: { orderId: "4711" },
				content: this._orderForm,
				title: "Edit order",
				cacheMode: "reuse",
				onData: (data) => {
					(this._orderForm!.getModel() as JSONModel).setProperty(
						"/orderId",
						(data as { orderId: string }).orderId,
					);
				},
				beginButton: {
					text: "Save",
					press: (_event, close) => {
						close();
					},
				},
				endButton: {
					text: "Cancel",
					press: (_event, close) => {
						close();
					},
				},
			});
	}

	public onPopoverOpen(event: Button$PressEvent): void {
		const anchor = event.getSource();
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "rowDetails",
				owner: this.getView() as View,
				dockingControl: anchor,
				content: new Text({ text: "Quick info." }),
				overlayType: "Popover",
				placement: PlacementType.Bottom,
			});
	}

	public onPromiseOpen(): void {
		// Promise content: dialog opens immediately in busy state and populates
		// when the promise resolves. Auto-busy is wired by the provider.
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "asyncDeepDive",
				owner: this.getView() as View,
				title: "Deep dive (async)",
				content: new Promise<FormattedText>((resolve) => {
					setTimeout(() => {
						resolve(
							new FormattedText({
								htmlText:
									"<h4>Summary</h4><p>Loaded after a simulated delay. " +
									"The lib opened the dialog immediately in busy state " +
									"and populated content on resolve.</p>",
							}),
						);
					}, 800);
				}),
				endButton: { text: "Close", press: (_event, close) => close() },
			});
	}

	public onConfigureOpen(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "configurable",
				owner: this.getView() as View,
				title: "Resizable + draggable",
				content:
					"Use `configure(overlay)` to reach properties the core shell config does not expose.",
				// configure runs after the lib instantiates the shell, before open().
				configure: (overlay) => {
					(overlay as Dialog).setDraggable(true);
					(overlay as Dialog).setResizable(true);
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
		if (!this._complexForm) {
			// Built once and reused across opens; onData resets values per open.
			this._complexForm = new SimpleForm({
				editable: true,
				layout: "ResponsiveGridLayout",
				labelSpanXL: 4,
				labelSpanL: 4,
				labelSpanM: 4,
				content: [
					new Label({ text: "Name", required: true, labelFor: "complexFormName" }),
					new Input({
						id: "complexFormName",
						value: "{/name}",
						valueState: "{/nameState}",
					}),
					new Label({ text: "Email", required: true, labelFor: "complexFormEmail" }),
					new Input({
						id: "complexFormEmail",
						type: "Email",
						value: "{/email}",
						valueState: "{/emailState}",
					}),
					new Label({ text: "Department" }),
					new Select({
						id: "complexFormDept",
						selectedKey: "{/department}",
						items: [
							new Item({ key: "eng", text: "Engineering" }),
							new Item({ key: "sales", text: "Sales" }),
							new Item({ key: "ops", text: "Operations" }),
						],
					}),
					new Label({ text: "Start date" }),
					new DatePicker({ id: "complexFormStart", value: "{/startDate}" }),
					new Label({ text: "Notifications" }),
					new CheckBox({
						id: "complexFormNotify",
						selected: "{/notify}",
						text: "Email me updates",
					}),
				],
			});
			this._complexForm.setModel(new JSONModel({}));
		}

		const form = this._complexForm;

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
				content: form,
				cacheMode: "reuse",
				contentWidth: "30rem",
				onData: (data) => {
					// Per-open reset: write supplied defaults into the form's JSON model and
					// clear leftover validation state from a previous open.
					(form.getModel() as JSONModel).setData({
						...(data as object),
						nameState: ValueState.None,
						emailState: ValueState.None,
					});
				},
				onAfterOpen: () => {
					// Focus the first input once the open animation completes.
					const firstInput = UI5Element.getElementById("complexFormName") as
						| Input
						| undefined;
					firstInput?.focus();
				},
				beginButton: {
					text: "Submit",
					type: ButtonType.Emphasized,
					press: (_event, close) => {
						const model = form.getModel() as JSONModel;
						const name = ((model.getProperty("/name") as string) ?? "").trim();
						const email = ((model.getProperty("/email") as string) ?? "").trim();
						const nameState = name.length === 0 ? ValueState.Error : ValueState.None;
						const emailState = email.length === 0 ? ValueState.Error : ValueState.None;
						model.setProperty("/nameState", nameState);
						model.setProperty("/emailState", emailState);

						if (nameState === ValueState.None && emailState === ValueState.None) {
							Log.info(
								`Submit: name=${name} email=${email}`,
								undefined,
								"DialogProgrammatic",
							);
							close();
						}
						// Otherwise leave dialog open with red-bordered fields.
					},
				},
				endButton: {
					text: "Cancel",
					press: (_event, close) => close(),
				},
			});
	}
}
