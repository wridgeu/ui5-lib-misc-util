import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Button, { type Button$PressEvent } from "sap/m/Button";
import type Dialog from "sap/m/Dialog";
import Element from "sap/ui/core/Element";
import type View from "sap/ui/core/mvc/View";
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
	private bundle?: ResourceBundle;
	private readonly timers = new Set<number>();

	/** Maps a focused control to a readable name: `input1`-`input4` become "Input N", buttons use their text. */
	public static describeFocus(id: string, text: string | undefined, fallback: string): string {
		const shortId = id.split("--").pop() ?? id;
		const input = /^input([1-4])$/.exec(shortId);
		if (input) return `Input ${input[1]}`;
		if (shortId === "busyInput") return "Busy input";
		if (shortId === "dialogInput") return "Dialog input";
		if (shortId === "wcInput") return "Web Component input";
		if (shortId.endsWith("-navButton")) return "Back button";
		return text || fallback;
	}

	/** Button focus lines are noise next to FocusHandler results when "Hide button focus" is on. */
	public static shouldLogFocus(isInput: boolean, hideButtonFocus: boolean): boolean {
		return isInput || !hideButtonFocus;
	}

	public onInit(): void {
		this.focusHandler = new FocusHandler(this.getView() as View);
		void this.getResourceBundle().then((bundle) => {
			this.bundle = bundle;
		});

		const model = new JSONModel({
			targetInput: "input1",
			delayMs: 0,
			currentlyFocused: "(none)",
			pendingText: "",
			hideButtonFocus: true,
			input4Visible: false,
			busy: false,
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");

		// #region doc:focus-observe-delegate
		const focusDelegate = {
			onfocusin: () => {
				this.onFocusChange();
			},
		};
		this.getView()!.addEventDelegate(focusDelegate);
		// A Dialog renders in the static UI area, outside the view DOM, so it needs its own delegate.
		this.byId("focusDialog")?.addEventDelegate(focusDelegate);
		// #endregion doc:focus-observe-delegate
		this.getView()!.addEventDelegate({
			onBeforeHide: () => {
				this.cancelTimers();
				this.focusHandler.cancel();
				model.setProperty("/busy", false);
				model.setProperty("/pendingText", "");
			},
		});
	}

	private text(key: string, ...args: (string | number)[]): string {
		return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
	}

	/** Runs `fn` after `ms` unless the user leaves the page. */
	private later(fn: () => void, ms: number): void {
		const id = window.setTimeout(() => {
			this.timers.delete(id);
			fn();
		}, ms);
		this.timers.add(id);
	}

	/** Shows the user which delayed focus is on its way; FocusHandler has no pending state by design. */
	private showPending(target: string, delayMs: number): void {
		const label = Focus.describeFocus(target, undefined, target);
		this.playground().setProperty(
			"/pendingText",
			delayMs > 0 ? this.text("focus.pending", label, (delayMs / 1000).toFixed(1)) : "",
		);
	}

	/**
	 * Reports the currently focused control using {@link Element.getActiveElement}
	 * (available since UI5 1.119). At the moment the `onfocusin` delegate fires,
	 * focus has already moved to the new element, so the active element is the
	 * one we want to report. This avoids touching the delegate event object at
	 * all, since UI5 1.120 delivers DOM pseudo-events as `jQuery.Event` whose
	 * `srcControl` augmentation is runtime-only and not modeled in the types.
	 */
	// #region doc:focus-observe-handler
	private onFocusChange(): void {
		const model = this.findPlaygroundModel();
		if (!model) return;
		const active = Element.getActiveElement();
		if (active) {
			const label = Focus.describeFocus(
				active.getId(),
				active instanceof Button ? active.getText() : undefined,
				this.text("focus.otherControl"),
			);
			const isInput = active.isA(["sap.m.InputBase", "sap.ui.core.webc.WebComponent"]);
			model.setProperty("/currentlyFocused", label);
			if (isInput) model.setProperty("/pendingText", "");
			if (Focus.shouldLogFocus(isInput, model.getProperty("/hideButtonFocus") as boolean)) {
				this.logEvent(`Focus changed to: ${label}`);
			}
		}
	}
	// #endregion doc:focus-observe-handler

	// #region doc:focus-set
	public onSetFocus(): void {
		const model = this.playground();
		const target = model.getProperty("/targetInput") as string;
		const delayMs = Number(model.getProperty("/delayMs") ?? 0);
		// `delay: 0` equals `set(target)`: both flush at the end of the current tick.
		this.focusHandler.set(target, { delay: delayMs });
		this.showPending(target, delayMs);
		this.logEvent(
			this.text(delayMs > 0 ? "focus.logSetDelay" : "focus.logSet", target, delayMs),
		);
	}
	// #endregion doc:focus-set

	public onForceToTarget(): void {
		const target = this.playground().getProperty("/targetInput") as string;
		this.focusHandler.force(target);
		this.playground().setProperty("/pendingText", "");
		this.logEvent(this.text("focus.logForce", target));
	}

	public onQueueFocus(): void {
		this.focusHandler.set("input1");
		this.focusHandler.set("input3");
		this.logEvent(this.text("focus.logQueue"));
	}

	// #region doc:focus-force
	public onForceFocus(): void {
		this.focusHandler.set("input1", { delay: 1000 });
		this.focusHandler.force("input2");
		this.playground().setProperty("/pendingText", "");
		this.logEvent(this.text("focus.logForcePreempt"));
	}
	// #endregion doc:focus-force

	public onQueueThenClear(): void {
		this.focusHandler.set("input1", { delay: 2000 });
		this.focusHandler.clear();
		this.playground().setProperty("/pendingText", "");
		this.playground().setProperty("/currentlyFocused", "(none)");
		this.logEvent(this.text("focus.logQueueClear"));
	}

	/** Input 4 is not rendered when `set()` runs; the render delegate focuses it once the binding flips. */
	public onCreateInput4(event: Button$PressEvent): void {
		const withDelay = String(event.getSource().data("withDelay")) === "true";
		this.playground().setProperty("/input4Visible", false);
		this.focusHandler.set("input4", withDelay ? { delay: 1500 } : undefined);
		this.later(() => {
			this.playground().setProperty("/input4Visible", true);
		}, 1000);
		this.logEvent(
			this.text(withDelay ? "focus.logCreateInput4Delay" : "focus.logCreateInput4"),
		);
	}

	/** Unbusy does not re-render, so `set()` must be called after the busy flag flips. */
	public onBusyThenSet(): void {
		this.playground().setProperty("/busy", true);
		this.later(() => {
			this.playground().setProperty("/busy", false);
			this.focusHandler.set("busyInput");
			this.logEvent(this.text("focus.logBusy"));
		}, 1000);
	}

	public onOpenDialog(): void {
		(this.byId("focusDialog") as Dialog).open();
	}

	public onDialogAfterOpen(): void {
		this.focusHandler.set("dialogInput");
		this.logEvent(this.text("focus.logDialog"));
	}

	public onDialogClosePress(): void {
		(this.byId("focusDialog") as Dialog).close();
	}

	public onFocusButton(): void {
		this.focusHandler.set(this.byId("clearLogBtn") as Control);
		this.logEvent(this.text("focus.logFocusButton"));
	}

	public onSetWcFocus(): void {
		this.focusHandler.set("wcInput");
		this.playground().setProperty("/pendingText", "");
		this.logEvent(this.text("focus.logSet", "wcInput"));
	}

	public onForceWcFocus(): void {
		this.focusHandler.force("wcInput");
		this.playground().setProperty("/pendingText", "");
		this.logEvent(this.text("focus.logForce", "wcInput"));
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
		this.playground().setProperty("/currentlyFocused", "(none)");
		this.playground().setProperty("/pendingText", "");
		this.logEvent(this.text("focus.toastCleared"));
	}

	// #region doc:focus-exit
	private cancelTimers(): void {
		for (const id of this.timers) window.clearTimeout(id);
		this.timers.clear();
	}

	public onExit(): void {
		this.cancelTimers();
		this.focusHandler.destroy();
	}
	// #endregion doc:focus-exit
}
