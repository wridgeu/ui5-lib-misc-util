import Element from "sap/ui/core/Element";
import type View from "sap/ui/core/mvc/View";
import MessageToast from "sap/m/MessageToast";
import type Popover from "sap/m/Popover";
import type Control from "sap/ui/core/Control";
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
			onfocusin: () => {
				this.onFocusChange();
			},
		});
	}

	/**
	 * Reports the currently focused control using {@link Element.getActiveElement}
	 * (available since UI5 1.119). At the moment the `onfocusin` delegate fires,
	 * focus has already moved to the new element, so the active element is the
	 * one we want to report. This avoids touching the delegate event object at
	 * all, since UI5 1.120 delivers DOM pseudo-events as `jQuery.Event` whose
	 * `srcControl` augmentation is runtime-only and not modeled in the types.
	 */
	private onFocusChange(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const active = Element.getActiveElement();
		if (active) {
			const id = active.getId();
			const shortId = id.split("--").pop() ?? id;
			model.setProperty("/currentlyFocused", shortId);
			this.logEvent(`Focus changed to: ${shortId}`);
		}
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
		const model = this.getView()!.getModel("playground") as JSONModel;
		const addDelay = model.getProperty("/addDelay") as boolean;
		this.focusHandler.set("input1", addDelay);
		this.focusHandler.set("input3", addDelay);
		const suffix = addDelay
			? " with delay (final focus after ~1 s)"
			: " (instant; input1 hidden by same-frame collapse)";
		MessageToast.show(`Queued focus to Input 1, then Input 3${suffix}`);
		this.logEvent(`Queue focus: input1, then input3 (last wins)${suffix}`);
	}

	public onForceFocus(): void {
		this.focusHandler.set("input1", true);
		this.focusHandler.force("input2");
		MessageToast.show("Queued delayed focus to Input 1, then forced Input 2 (force wins)");
		this.logEvent("set(input1, delay=1s) then force(input2) - force preempts pending timer");
	}

	public onQueueFocusInfoPress(): void {
		const popover = this.byId("queueFocusInfoPopover") as Popover;
		const button = this.byId("queueFocusInfoBtn") as Control;
		popover.openBy(button);
	}

	public onForceInfoPress(): void {
		const popover = this.byId("forceInfoPopover") as Popover;
		const button = this.byId("forceInfoBtn") as Control;
		popover.openBy(button);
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
