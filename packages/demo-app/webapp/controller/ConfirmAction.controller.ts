import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import JSONModel from "sap/ui/model/json/JSONModel";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import ActionState, { disabled, enabled } from "ui5/misc/util/actions/ActionState";
import type {
	ConfirmAction$BlockedPressEvent,
	ConfirmAction$ConfirmEvent,
} from "ui5/misc/util/actions/ConfirmAction";
import BaseController from "./BaseController";

interface ConfirmScenarioState {
	huWeighed: boolean;
	binVerified: boolean;
	huClosed: boolean;
	wtOpen: boolean;
}

type ConfirmActionId = "closeHu" | "zeroStock" | "postGi" | "cancelWt";

const INITIAL_SCENARIO: ConfirmScenarioState = {
	huWeighed: false,
	binVerified: true,
	huClosed: false,
	wtOpen: true,
};

/**
 * @namespace demo.util.app.controller
 */
export default class ConfirmActionController extends BaseController {
	private _actionState: ActionState<ConfirmScenarioState, ConfirmActionId> | null = null;
	private _delayTimer: number | undefined;
	private _delayResolve: (() => void) | null = null;
	private _delayEpoch = 0;
	private _routeActive = true;

	public override onInit(): void {
		const scenarioModel = new JSONModel({ ...INITIAL_SCENARIO });
		const playgroundModel = new JSONModel({
			holdDurationMs: 800,
			holdVariant: "Bar",
			asyncDelay: false,
			repeatable: false,
			eventLog: "",
		});
		const view = this.getView()!;
		view.setModel(scenarioModel, "scenario");
		view.setModel(playgroundModel, "playground");

		const i18n = this.getOwnerComponent().getModel("i18n") as ResourceModel;
		this._actionState = new ActionState<ConfirmScenarioState, ConfirmActionId>({
			state: { ...INITIAL_SCENARIO },
			i18n,
			explainWhenDisabled: ["closeHu"],
			rules: {
				closeHu: (s) => {
					if (s.huClosed) return disabled("confirmAction.reason.huAlreadyClosed");
					if (!s.huWeighed) return disabled("confirmAction.reason.weighHuFirst");
					return enabled();
				},
				zeroStock: (s) =>
					s.binVerified ? enabled() : disabled("confirmAction.reason.verifyBinFirst"),
				postGi: (s) =>
					s.huClosed ? enabled() : disabled("confirmAction.reason.closeHuFirst"),
				cancelWt: (s) =>
					s.wtOpen ? enabled() : disabled("confirmAction.reason.wtAlreadyCancelled"),
			},
			handlers: {
				closeHu: () => this._runSimulatedAction("closeHu", { huClosed: true }),
				zeroStock: () => this._runSimulatedAction("zeroStock", {}),
				postGi: () => this._runSimulatedAction("postGi", {}),
				cancelWt: () => this._runSimulatedAction("cancelWt", { wtOpen: false }),
			},
		});
		view.setModel(this._actionState.getModel(), "actions");
		this.getRouter()?.attachRouteMatched(this._onRouteMatched, this);
	}

	public override onExit(): void {
		this._routeActive = false;
		this.getRouter()?.detachRouteMatched(this._onRouteMatched, this);
		this._cancelPendingDelay();
		this._actionState?.destroy();
		this._actionState = null;
	}

	public onScenarioChange(): void {
		const data = this._scenarioModel()?.getData() as ConfirmScenarioState | undefined;
		if (!data) return;
		this._actionState?.setState({ ...data });
	}

	public onEnableHoldActions(): void {
		const model = this._scenarioModel();
		if (!model) return;
		const next: ConfirmScenarioState = {
			...(model.getData() as ConfirmScenarioState),
			huClosed: true,
			wtOpen: true,
		};
		model.setData(next);
		this._actionState?.setState(next);
		this.logEvent("enableHoldActions()");
	}

	public onResetScenario(): void {
		this._cancelPendingDelay();
		const model = this._scenarioModel();
		if (!model) return;
		model.setData({ ...INITIAL_SCENARIO });
		this._actionState?.setState({ ...INITIAL_SCENARIO });
		this._actionState?.setMessage("", "Information");
		this.logEvent("resetScenario()");
	}

	// #region doc:confirm-handlers
	public onConfirm(id: ConfirmActionId, event: ConfirmAction$ConfirmEvent): void {
		const method = event.getParameter("method") ?? "";
		this.logEvent(`confirm("${id}", method="${method}")`);
		void this._actionState?.execute(id);
	}

	public onBlocked(id: ConfirmActionId, event: ConfirmAction$BlockedPressEvent): void {
		const reason = event.getParameter("reason") ?? "";
		this.logEvent(`blockedPress("${id}", reason="${reason}")`);
		void this._actionState?.execute(id);
	}
	// #endregion doc:confirm-handlers

	private _onRouteMatched(event: Router$RouteMatchedEvent): void {
		if (event.getParameter("name") === "confirmAction") {
			this._routeActive = true;
			return;
		}
		this._routeActive = false;
		this._cancelPendingDelay();
	}

	private _cancelPendingDelay(): void {
		this._delayEpoch++;
		if (this._delayTimer !== undefined) {
			window.clearTimeout(this._delayTimer);
			this._delayTimer = undefined;
		}
		const resolve = this._delayResolve;
		this._delayResolve = null;
		resolve?.();
	}

	private async _runSimulatedAction(
		id: ConfirmActionId,
		patch: Partial<ConfirmScenarioState>,
	): Promise<void> {
		const actions = this._actionState;
		if (!this._routeActive || !actions || actions.isDestroyed()) return;
		const epoch = this._delayEpoch;
		const isCurrent = () =>
			epoch === this._delayEpoch && this._actionState === actions && !actions.isDestroyed();
		const playground = this.findPlaygroundModel();
		if (playground?.getProperty("/asyncDelay")) {
			await new Promise<void>((resolve) => {
				this._delayResolve = resolve;
				this._delayTimer = window.setTimeout(() => {
					this._delayTimer = undefined;
					this._delayResolve = null;
					resolve();
				}, 500);
			});
		}
		if (!isCurrent()) return;
		const model = this._scenarioModel();
		if (!model) return;

		const repeatable = Boolean(playground?.getProperty("/repeatable"));
		const next: ConfirmScenarioState = repeatable
			? { ...(model.getData() as ConfirmScenarioState) }
			: {
					...(model.getData() as ConfirmScenarioState),
					...patch,
				};
		model.setData(next);
		if (!isCurrent()) return;
		actions.setState(next);
		const message = await this._formatSuccessMessage(id);
		if (isCurrent()) actions.setMessage(message, "Success");
	}

	private async _formatSuccessMessage(id: ConfirmActionId): Promise<string> {
		const i18n = this.getOwnerComponent().getModel("i18n") as ResourceModel | undefined;
		const bundle = i18n ? await i18n.getResourceBundle() : undefined;
		const labelKeys: Record<ConfirmActionId, string> = {
			closeHu: "confirmAction.closeHu",
			zeroStock: "confirmAction.zeroStock",
			postGi: "confirmAction.postGiShort",
			cancelWt: "confirmAction.cancelWtShort",
		};
		const actionLabel = bundle?.getText(labelKeys[id]) ?? id;
		return (
			bundle?.getText("confirmAction.executedSuccess", [actionLabel]) ??
			`Executed "${actionLabel}" successfully.`
		);
	}

	private _scenarioModel(): JSONModel | undefined {
		return this.getView()?.getModel("scenario") as JSONModel | undefined;
	}
}
