import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type { Button$PressEvent } from "sap/m/Button";
import type InputBase from "sap/m/InputBase";
import { InvisibleMessageMode } from "sap/ui/core/library";
import MessageType from "sap/ui/core/message/MessageType";
import type View from "sap/ui/core/mvc/View";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import JSONModel from "sap/ui/model/json/JSONModel";
import ActionState from "ui5/misc/util/actions/ActionState";
import type { DialogHandle } from "ui5/misc/util/dialog/DialogProvider";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";
import type ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import type { ScannerInput$SubmitEvent } from "ui5/misc/util/scanner/ScannerInput";
import {
	errorKey,
	initialPackstationState,
	orderPath,
	packstationRules,
	parseOrder,
	type Order,
	type PackstationAction,
	type PackstationState,
} from "../model/packstation";
import BaseController from "./BaseController";

/** View-relative id of the dialog's Reload button: `<fragment id>--<button id>`. */
const RELOAD_BUTTON_ID = "packstationOrder--reloadOrderButton";

/**
 * Integrated warehouse-order scan-to-confirm workflow: scan an order, read it,
 * review it in a dialog, complete it with an ETag guard, and land focus back on
 * the scanner for the next scan.
 *
 * @namespace demo.util.app.controller
 */
export default class Packstation extends BaseController {
	private actions!: ActionState<PackstationState, PackstationAction>;
	private odata!: ODataV2ModelPromisifier;
	private focusHandler!: FocusHandler;
	private order!: JSONModel;
	/** `/error`: value-state text for a scan that held no order number. */
	private scan!: JSONModel;
	private dialog?: DialogHandle;
	private bundle?: ResourceBundle;
	private destroyed = false;
	private active = true;
	private visitEpoch = 0;

	// #region doc:packstation-lifecycle
	public onInit(): void {
		const view = this.getView() as View;
		this.odata = this.getOwnerComponent().getPackstationService();
		this.focusHandler = new FocusHandler(view);
		this.order = new JSONModel({});
		this.scan = new JSONModel({ error: "" });
		this.actions = new ActionState({
			state: { ...initialPackstationState },
			rules: packstationRules,
			explainWhenDisabled: ["complete"],
			// A second scan while a lookup runs is a double read, not a queued job.
			dropWhileBusy: true,
			handlers: {
				lookup: (orderId) =>
					typeof orderId === "string" ? this.lookup(orderId) : undefined,
				complete: () => this.complete(),
				reload: () => this.reload(),
				simulateChange: () => this.simulateChange(),
			},
			getText: (key) => this.text(key),
		});
		view.setModel(this.order, "order");
		view.setModel(this.scan, "scan");
		view.setModel(this.actions.getModel(), "actions");
		this.getRouter()?.attachRouteMatched(this.onRouteMatched, this);
		void this.getResourceBundle().then((bundle) => {
			if (this.destroyed) return;
			this.bundle = bundle;
			this.actions.refresh();
		});
	}

	public onExit(): void {
		this.destroyed = true;
		this.active = false;
		this.visitEpoch += 1;
		this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
		this.dialog?.destroy();
		this.dialog = undefined;
		this.actions.destroy();
		this.focusHandler.destroy();
		this.order.destroy();
		this.scan.destroy();
	}
	// #endregion doc:packstation-lifecycle

	private onRouteMatched(event: Router$RouteMatchedEvent): void {
		const isOwnRoute = event.getParameter("name") === "packstation";
		if (isOwnRoute) {
			this.active = true;
			this.focusHandler.set("scanInput");
			return;
		}
		if (!this.active) return;
		this.active = false;
		this.visitEpoch += 1;
		this.dialog?.destroy();
		this.dialog = undefined;
		this.focusHandler.clear();
		this.order.setData({});
		this.scan.setProperty("/error", "");
		this.actions.setState({ ...initialPackstationState });
	}

	private isStaleVisit(epoch: number): boolean {
		return this.destroyed || !this.active || epoch !== this.visitEpoch;
	}

	// #region doc:packstation-scan
	/** Triggers an order lookup for a non-empty parsed scan (`clearOnSubmit` empties the field). */
	public onScan(event: ScannerInput$SubmitEvent): void {
		const orderId = event.getParameter("value");
		// A scan without digits is a wrong label, not a missed read: say so. An empty Enter stays silent.
		const wrongLabel = !orderId && !!event.getParameter("rawValue");
		this.scan.setProperty(
			"/error",
			wrongLabel ? this.text("packstation.error.notAnOrder") : "",
		);
		if (orderId && !this.dialog) void this.actions.execute("lookup", orderId);
	}

	public async onAction(action: PackstationAction): Promise<void> {
		const result = await this.actions.execute(action);
		if (this.destroyed) return;
		const message = String(this.actions.getModel().getProperty("/message") ?? "");
		if (message) {
			this.announce(
				message,
				result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
			);
		}
	}

	private async lookup(orderId: string): Promise<void> {
		if (this.dialog) return;
		const epoch = this.visitEpoch;
		let order: Order;
		try {
			order = await this.odata.read(orderPath(orderId), { parse: parseOrder });
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, orderId, () => this.refocusScanner());
			return;
		}
		if (this.isStaleVisit(epoch)) return;
		this.show(order);
		// Refocus on afterClose, not in a button handler: it fires on Close, ESC and navigation.
		const provider = this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "packstationOrder",
				owner: this.getView() as View,
				fragmentName: "PackstationOrder",
			});
		this.dialog = provider;
		void provider
			.once("afterClose")
			.catch(() => undefined)
			.finally(() => {
				if (this.dialog !== provider) return;
				this.dialog = undefined;
				this.refocusScanner();
			});
	}
	// #endregion doc:packstation-scan

	// #region doc:packstation-complete
	private async complete(): Promise<void> {
		const { order } = this.actions.getState();
		if (!order) return;
		const epoch = this.visitEpoch;
		try {
			await this.odata.callFunction("/CompleteWarehouseOrder", {
				httpMethod: HTTPMethod.POST,
				urlParameters: { Warehouse: order.warehouse, WarehouseOrder: order.orderId },
				// Sent as If-Match: the server answers 412 if the order changed since the read.
				eTag: order.etag,
			});
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			const conflict = errorKey(error) === "packstation.error.conflict";
			if (conflict) this.actions.setState({ stale: true });
			// Complete's busy state dropped focus to the page; Reload is the way out of a conflict.
			const focusReload = () => {
				if (!this.isStaleVisit(epoch)) this.focusHandler.set(RELOAD_BUTTON_ID);
			};
			this.showHttpError(error, order.orderId, conflict ? focusReload : undefined);
			return;
		}
		if (this.isStaleVisit(epoch)) return;
		this.visitEpoch += 1;
		this.actions.setState({ ...initialPackstationState });
		this.getOwnerComponent()
			.getMessageHandler()
			.showSuccess(this.text("packstation.completed", order.orderId));
		this.dialog?.close();
	}
	// #endregion doc:packstation-complete

	private async reload(): Promise<void> {
		const { order } = this.actions.getState();
		if (!order) return;
		const epoch = this.visitEpoch;
		try {
			const fresh = await this.odata.read(orderPath(order.orderId), { parse: parseOrder });
			if (this.isStaleVisit(epoch)) return;
			this.show(fresh);
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, order.orderId);
		}
	}

	/** Demo-only: another user's write, which changes the order's ETag on the server. */
	private async simulateChange(): Promise<void> {
		const { order } = this.actions.getState();
		if (!order) return;
		const epoch = this.visitEpoch;
		try {
			await this.odata.update(orderPath(order.orderId), {
				ExecutingResource: order.resource === "RES99" ? "RES98" : "RES99",
			});
		} catch (error) {
			if (this.isStaleVisit(epoch)) return;
			this.showHttpError(error, order.orderId);
			return;
		}
		if (this.isStaleVisit(epoch)) return;
		this.getOwnerComponent()
			.getMessageHandler()
			.showInfo(this.text("packstation.simulated", order.orderId));
	}

	/** No scanner attached: puts the button's `sample` in the field; Enter submits it. */
	public onTry(event: Button$PressEvent): void {
		const input = this.byId("scanInput") as InputBase | undefined;
		const sample = event.getSource().data("sample");
		if (!input || typeof sample !== "string") return;
		input.setValue(sample);
		input.focus();
	}

	public onCloseOrder(): void {
		this.visitEpoch += 1;
		this.actions.setState({ ...initialPackstationState });
		this.dialog?.close();
	}

	/** Keeps Escape from closing the dialog while Complete or Reload is in flight. */
	public onEscapeOrder(promise: { resolve(): void; reject(): void }): void {
		if (this.actions.getModel().getProperty("/busy")) {
			promise.reject();
		} else {
			promise.resolve();
		}
	}

	private show(order: Order): void {
		this.order.setData(order);
		this.actions.setState({ order, stale: false });
	}

	private showHttpError(error: unknown, orderId: string, onClose?: () => void): void {
		const key = errorKey(error);
		this.getOwnerComponent()
			.getMessageHandler()
			.handleHttpError(error, this.text(key, orderId), {
				// A conflict is recoverable with Reload; the categorizer would call it an error.
				type: key === "packstation.error.conflict" ? MessageType.Warning : undefined,
				onClose,
			});
	}

	private refocusScanner(): void {
		if (this.destroyed) return;
		this.visitEpoch += 1;
		this.order.setData({});
		this.actions.setState({ ...initialPackstationState });
		if (this.active) {
			this.focusHandler.set("scanInput");
		}
	}

	private text(key: string, ...args: string[]): string {
		return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
	}
}
