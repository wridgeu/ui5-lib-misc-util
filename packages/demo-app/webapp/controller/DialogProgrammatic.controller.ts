import Log from "sap/base/Log";
import type { Button$PressEvent } from "sap/m/Button";
import type Dialog from "sap/m/Dialog";
import FormattedText from "sap/m/FormattedText";
import Input from "sap/m/Input";
import { ButtonType, PlacementType } from "sap/m/library";
import Text from "sap/m/Text";
import { ValueState } from "sap/ui/core/library";
import type View from "sap/ui/core/mvc/View";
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
}
