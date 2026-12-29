import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type { Button$PressEvent } from "sap/m/Button";
import type SapDialog from "sap/m/Dialog";
import { InvisibleMessageMode } from "sap/ui/core/library";
import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { CacheMode, DependentTarget, DialogHandle } from "ui5/misc/util/dialog/DialogProvider";
import BaseController from "./BaseController";

// #region doc:dialog-config
const DIALOGS = {
	SAMPLE: {
		fragmentName: "SampleDialog",
		controllerName: "SampleDialogController",
		closeEvents: ["CANCEL", "SAVE"],
	},
	STACKED_OUTER: {
		fragmentName: "StackedDialogOuter",
		controllerName: "StackedDialogOuterController",
	},
	STACKED_INNER: {
		fragmentName: "StackedDialogInner",
		controllerName: "StackedDialogInnerController",
	},
	// No controllerName: the fragment's handlers run against this view's controller.
	SIMPLE_CONFIRM: { fragmentName: "SimpleConfirm" },
};
// #endregion doc:dialog-config

/**
 * @namespace demo.util.app.controller
 */
export default class Dialog extends BaseController {
	private bundle?: ResourceBundle;
	private sampleProvider?: DialogHandle;
	private openCount = 0;
	private closeTimer?: number;

	public onInit(): void {
		const model = new JSONModel({
			dataToPass: "Hello from playground",
			cacheMode: "destroy",
			popoverTarget: "owner",
			lastEvent: "",
			eventLog: "",
		});
		const view = this.getView()!;
		view.setModel(model, "playground");
		view.addEventDelegate({
			onBeforeHide: () => {
				if (this.cancelTimedClose()) this.sampleProvider?.close();
			},
		});
		void this.getResourceBundle().then((bundle) => {
			this.bundle = bundle;
			this.getView()?.setModel(new JSONModel(this.buildIntro()), "intro");
		});
	}

	private cancelTimedClose(): boolean {
		if (this.closeTimer === undefined) return false;
		window.clearTimeout(this.closeTimer);
		this.closeTimer = undefined;
		return true;
	}

	public onExit(): void {
		this.cancelTimedClose();
		// The component's DialogManager destroys the providers; drop the dead handle.
		this.sampleProvider = undefined;
	}

	/** Falls back to the key until the bundle has loaded. */
	private t(key: string, ...args: string[]): string {
		return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
	}

	private buildIntro(): object {
		return {
			title: this.t("dialog.intro.title"),
			goal: this.t("dialog.intro.goal"),
			steps: [1, 2, 3].map((n) => ({ n, text: this.t(`dialog.intro.step${n}`) })),
			links: [],
		};
	}

	/** Records the outcome as "Last event", in the log and for screen readers. */
	private report(label: string, logText: string): void {
		const model = this.playground();
		model.setProperty("/lastEvent", label);
		this.logEvent(logText);
		this.announce(label, InvisibleMessageMode.Polite);
	}

	public onPreset(cacheMode: CacheMode): void {
		const model = this.playground();
		model.setProperty("/cacheMode", cacheMode);
		model.setProperty("/dataToPass", this.t(`dialog.preset.${cacheMode}`));
	}

	/** `reopenMode` reopens the kept dialog in that mode without passing data. */
	private openSample(reopenMode?: CacheMode): DialogHandle {
		this.cancelTimedClose();
		const model = this.playground();
		const dataToPass = model.getProperty("/dataToPass") as string;
		const cacheMode = reopenMode ?? (model.getProperty("/cacheMode") as CacheMode);
		const id = `sampleDlg-${cacheMode}`;
		this.openCount += 1;

		// #region doc:dialog-open
		const provider: DialogHandle = this.getOwnerComponent()
			.getDialogManager()
			.open({
				id,
				owner: this.getView() as View,
				// Without data, a reuse reopen keeps what provider.updateData() set.
				data: reopenMode
					? undefined
					: { message: dataToPass, cacheMode, openCount: this.openCount },
				...DIALOGS.SAMPLE,
				cacheMode,
			})
			.on("SAVE", () => {
				this.report(
					`SAVE (${cacheMode})`,
					this.t("dialog.log.eventReceived", "SAVE", cacheMode),
				);
			})
			.on("CANCEL", () => {
				this.report(
					`CANCEL (${cacheMode})`,
					this.t("dialog.log.eventReceived", "CANCEL", cacheMode),
				);
			})
			// Escape is not in closeEvents, so afterClose is the only event it reports.
			.on("afterClose", () => {
				this.logEvent(this.t("dialog.log.afterClose", cacheMode));
				if (this.sampleProvider === provider) this.cancelTimedClose();
				// A destroy-mode provider is dead once closed.
				if (cacheMode === "destroy" && this.sampleProvider === provider) {
					this.sampleProvider = undefined;
				}
			});
		// #endregion doc:dialog-open
		this.sampleProvider = provider;
		return provider;
	}

	public onOpenDialog(): void {
		this.openSample();
	}

	public onOpenAwaitSave(): void {
		void this.awaitSave(this.openSample());
	}

	private async awaitSave(provider: DialogHandle): Promise<void> {
		try {
			await provider.once("SAVE");
			if (!this.getView()) return;
			this.logEvent(this.t("dialog.log.onceResolved"));
		} catch {
			if (!this.getView()) return;
			this.logEvent(this.t("dialog.log.onceRejected"));
		}
	}

	/** Runs a provider call on the kept handle; the handle may be dead or missing. */
	private withProvider(action: string, call: (provider: DialogHandle) => void): void {
		const provider = this.sampleProvider;
		if (!provider) {
			this.logEvent(this.t("dialog.log.noProvider"));
			return;
		}
		try {
			call(provider);
			this.logEvent(this.t("dialog.log.providerCalled", action));
		} catch (error) {
			this.logEvent(this.t("dialog.log.providerFailed", action, String(error)));
		}
	}

	public onProviderClose(): void {
		this.withProvider("close", (provider) => provider.close());
	}

	public onTimedProviderClose(): void {
		const provider = this.openSample();
		this.closeTimer = window.setTimeout(() => {
			this.closeTimer = undefined;
			if (this.sampleProvider === provider) {
				provider.close();
				this.logEvent(this.t("dialog.log.providerCalled", "close"));
			}
		}, 2000);
	}

	public onProviderDestroy(): void {
		this.withProvider("destroy", (provider) => {
			provider.destroy();
			this.sampleProvider = undefined;
		});
	}

	public onProviderUpdateData(): void {
		this.withProvider("updateData", (provider) =>
			provider.updateData({
				message: this.t("dialog.advanced.updatedMessage"),
				cacheMode: provider.getCacheMode(),
				openCount: this.openCount,
			}),
		);
	}

	/** Reopens the kept dialog without data, so an earlier updateData() shows. */
	public onProviderReopen(): void {
		const provider = this.sampleProvider;
		if (!provider) {
			this.logEvent(this.t("dialog.log.noProvider"));
			return;
		}
		this.openSample(provider.getCacheMode());
	}

	public onProviderInfo(): void {
		this.withProvider("getId", (provider) => {
			this.logEvent(
				this.t(
					"dialog.log.providerInfo",
					provider.getId(),
					provider.getCacheMode(),
					String(provider.getController() !== undefined),
				),
			);
		});
	}

	public onOpenStackedDialogs(): void {
		// #region doc:dialog-stacked
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "stackedOuter",
				owner: this.getView() as View,
				...DIALOGS.STACKED_OUTER,
			})
			.onPersistent("OPEN_INNER", () => {
				this.getOwnerComponent()
					.getDialogManager()
					.open({
						id: "stackedInner",
						owner: this.getView() as View,
						...DIALOGS.STACKED_INNER,
					})
					.on("CLOSE_LATEST", () => this.closeLatest())
					.on("afterClose", () => this.logEvent(this.t("dialog.log.innerClosed")));
				this.logEvent(this.t("dialog.log.innerOpened"));
			})
			.on("afterClose", () => this.logEvent(this.t("dialog.log.outerClosed")));
		// #endregion doc:dialog-stacked
		this.logEvent(this.t("dialog.log.outerOpened"));
	}

	private closeLatest(): void {
		try {
			const closed = this.getOwnerComponent().getDialogManager().closeLatest();
			this.logEvent(
				this.t(closed ? "dialog.log.closeLatestDone" : "dialog.log.closeLatestNone"),
			);
		} catch (error) {
			this.logEvent(this.t("dialog.log.closeLatestFailed", String(error)));
		}
	}

	public onOpenPopover(event: Button$PressEvent): void {
		const model = this.playground();
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "samplePopover",
				owner: this.getView() as View,
				fragmentName: "SamplePopover",
				dockingControl: event.getSource(),
				dependentTarget: model.getProperty("/popoverTarget") as DependentTarget,
			});
	}

	public onOpenConfirm(): void {
		this.getOwnerComponent()
			.getDialogManager()
			.open({ id: "simpleConfirm", owner: this.getView() as View, ...DIALOGS.SIMPLE_CONFIRM })
			.on("afterClose", () => this.logEvent(this.t("dialog.log.afterClose", "confirm")));
	}

	public onConfirmPress(event: Button$PressEvent): void {
		this.finishConfirm(event, "CONFIRM");
	}

	public onDeclinePress(event: Button$PressEvent): void {
		this.finishConfirm(event, "DECLINE");
	}

	private finishConfirm(event: Button$PressEvent, result: string): void {
		this.report(result, this.t("dialog.log.fragmentPressed", result));
		(event.getSource().getParent() as SapDialog).close();
	}

	public onOpenProgrammatic(): void {
		this.getRouter().navTo("dialogProgrammatic");
	}
}
