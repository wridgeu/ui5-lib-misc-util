import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import { InvisibleMessageMode } from "sap/ui/core/library";
import JSONModel from "sap/ui/model/json/JSONModel";
import ActionState from "ui5/misc/util/actions/ActionState";
import {
	applyPackingAction,
	explainWhenDisabled,
	initialPackingState,
	packingRules,
	type PackingAction,
	type PackingState,
} from "../model/packingActions";
import BaseController from "./BaseController";

/** Simulated back-end round trip: long enough to press twice and watch the queue decide. */
const LATENCY_MS = 600;

/**
 * Packing station on ActionState: the `packing` model is the domain data, `actions` is
 * the derived view model. Handlers only change domain data; availability follows.
 *
 * @namespace demo.util.app.controller
 */
export default class Actions extends BaseController {
	private actions!: ActionState<PackingState, PackingAction>;
	private packing!: JSONModel;
	private demo!: JSONModel;
	private bundle?: ResourceBundle;
	private readonly timers = new Map<number, () => void>();
	private _hidden = false;
	private _routeEpoch = 0;

	// #region doc:actions-lifecycle
	public onInit(): void {
		this.packing = new JSONModel({ ...initialPackingState });
		this.demo = new JSONModel({ simulateFailure: false });
		this.actions = new ActionState({
			state: this.state(),
			rules: packingRules,
			explainWhenDisabled,
			handlers: {
				openHu: () => this.run("openHu"),
				packItem: () => this.run("packItem"),
				weighHu: () => this.run("weighHu"),
				closeHu: () => this.run("closeHu"),
				printLabel: () => this.run("printLabel"),
			},
			getText: (key) => this.text(key),
		});
		const view = this.getView()!;
		view.setModel(this.packing, "packing");
		view.setModel(this.demo, "demo");
		view.setModel(this.actions.getModel(), "actions");
		view.addEventDelegate({
			onBeforeShow: () => {
				this._hidden = false;
			},
			onBeforeHide: () => {
				this._hidden = true;
				this._cancelTimers();
			},
		});
		void this.getResourceBundle().then((bundle) => {
			if (this.actions.isDestroyed()) return;
			this.bundle = bundle;
			this.actions.refresh();
		});
	}

	public onExit(): void {
		this.actions.destroy();
		this._cancelTimers();
		this.packing.destroy();
		this.demo.destroy();
	}

	/**
	 * Every button and shortcut calls this; `execute` decides, queues and explains. The
	 * MessageStrip is no live region, so a screen reader hears `/message` only through `announce`.
	 */
	public async onAction(action: PackingAction): Promise<void> {
		const result = await this.actions.execute(action);
		if (this.actions.isDestroyed() || this._hidden) return;
		// Read right after the await: the next queued action starts only after this line.
		const message = this.actions.getModel().getProperty("/message") as string;
		if (!message) return;
		this.announce(
			message,
			result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
		);
	}
	// #endregion doc:actions-lifecycle

	/**
	 * The scenario controls write the `packing` model two-way; pass the new state on. They bypass
	 * `execute()`, so the view makes them read-only while an action runs (`actions>/busy`):
	 * read-only keeps focus, disabled would drop it out of the view. A new scenario makes an
	 * old message stale, so it is cleared.
	 */
	public onScenarioChange(): void {
		this.sync();
		this.actions.setMessage("", "Information");
	}

	public onNewDelivery(): void {
		const { packagingType, deliveryType, stationHasPrinter } = this.state();
		this.packing.setData({
			...initialPackingState,
			packagingType,
			deliveryType,
			stationHasPrinter,
		});
		this.sync();
		this.actions.setMessage("", "Information");
	}

	// #region doc:actions-run
	private async run(action: PackingAction): Promise<void> {
		if (this.actions.isDestroyed() || this._hidden) return;
		const epoch = this._routeEpoch;
		await this.wait(LATENCY_MS);
		if (this.actions.isDestroyed() || epoch !== this._routeEpoch) return;
		if (this.demo.getProperty("/simulateFailure")) {
			this.demo.setProperty("/simulateFailure", false);
			throw new Error(this.text("actions.simulatedError"));
		}
		const state = this.state();
		this.packing.setData({ ...state, ...applyPackingAction(action, state) });
		this.sync();
		if (action === "printLabel")
			this.actions.setMessage(this.text("actions.labelPrinted"), "Success");
	}

	/** Here the state is simply the `packing` model's data, passed on unchanged. */
	private sync(): void {
		this.actions.setState(this.state());
	}
	// #endregion doc:actions-run

	private state(): PackingState {
		return this.packing.getData() as PackingState;
	}

	private _cancelTimers(): void {
		this._routeEpoch++;
		for (const [id, resolve] of this.timers) {
			window.clearTimeout(id);
			resolve();
		}
		this.timers.clear();
	}

	private wait(ms: number): Promise<void> {
		return new Promise((resolve) => {
			const id = window.setTimeout(() => {
				this.timers.delete(id);
				resolve();
			}, ms);
			this.timers.set(id, resolve);
		});
	}

	private text(key: string): string {
		return this.bundle?.getText(key) ?? key;
	}
}
