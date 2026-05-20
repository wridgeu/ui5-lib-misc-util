import type { Button$PressEvent } from "sap/m/Button";
import Input from "sap/m/Input";
import { ButtonType, PlacementType } from "sap/m/library";
import Text from "sap/m/Text";
import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/**
 * Demonstrates the three content-mode flows on `DialogManager.open()`:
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
 *
 * @namespace demo.util.app.controller
 */
export default class DialogProgrammatic extends BaseController {
	private _orderForm?: Input;

	public onConfirm(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "confirmDelete",
				owner: this.getView() as View,
				configuration: {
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
				configuration: {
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
				configuration: {
					content: new Text({ text: "Quick info." }),
					overlayType: "Popover",
					placement: PlacementType.Bottom,
				},
			});
	}
}
