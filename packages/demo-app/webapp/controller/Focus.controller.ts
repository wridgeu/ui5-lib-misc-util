import type View from "sap/ui/core/mvc/View";
import MessageToast from "sap/m/MessageToast";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class Focus extends BaseController {
	private focusHandler!: FocusHandler;

	public onInit(): void {
		this.focusHandler = new FocusHandler(this.getView() as View);

		const model = new JSONModel({
			targetInput: "input1",
			addDelay: false,
			currentlyFocused: "(none)",
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");

		this.getView()!.addEventDelegate({
			onfocusin: (event: any) => {
				this.onFocusChange(event);
			},
		});
	}

	private onFocusChange(event: any): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const srcControl = event.srcControl;
		if (srcControl) {
			const id = srcControl.getId() as string;
			const shortId = id.split("--").pop() ?? id;
			model.setProperty("/currentlyFocused", shortId);
			this.logEvent(`Focus changed to: ${shortId}`);
		}
	}

	private logEvent(entry: string): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const current = (model.getProperty("/eventLog") as string) || "";
		const timestamp = new Date().toLocaleTimeString();
		model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
	}

	public onSetFocus(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const target = model.getProperty("/targetInput") as string;
		const addDelay = model.getProperty("/addDelay") as boolean;
		this.focusHandler.set(target, addDelay);
		this.logEvent(`Set focus (queued) to ${target}${addDelay ? " with delay" : ""}`);
	}

	public onForceToTarget(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const target = model.getProperty("/targetInput") as string;
		this.focusHandler.force(target);
		this.logEvent(`Force focus to ${target}`);
	}

	public onQueueFocus(): void {
		this.focusHandler.set("input1");
		this.focusHandler.set("input3"); // last one wins
		MessageToast.show("Queued focus to Input 1, then Input 3 (last wins)");
		this.logEvent("Queue focus: input1, then input3 (last wins)");
	}

	public onForceFocus(): void {
		this.focusHandler.force("input2");
		MessageToast.show("Forced focus to Input 2");
		this.logEvent("Force focus to input2");
	}

	public onClearFocus(): void {
		this.focusHandler.clear();
		MessageToast.show("Focus cleared");
		this.logEvent("Focus cleared");
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}

	public onExit(): void {
		this.focusHandler.destroy();
	}
}
