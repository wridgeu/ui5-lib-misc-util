import MessageToast from "sap/m/MessageToast";
import type { Button$PressEvent } from "sap/m/Button";
import type MessagePopover from "sap/m/MessagePopover";
import type { Switch$ChangeEvent } from "sap/m/Switch";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import Message from "sap/ui/core/message/Message";
import MessageType from "sap/ui/core/message/MessageType";
import JSONModel from "sap/ui/model/json/JSONModel";
import {
	ErrorCategory,
	MessageDisplayMode,
	type HttpError,
	type HttpErrorCategory,
	type ShowMethodOptions,
} from "ui5/misc/util/messaging/MessageHandler";
import BaseController from "./BaseController";

type ConfirmResult = "confirmed" | "cancelled" | "dismissed";

const typeMap: Record<string, MessageType> = {
	Error: MessageType.Error,
	Warning: MessageType.Warning,
	Success: MessageType.Success,
	Information: MessageType.Information,
};
const modeMap: Record<string, MessageDisplayMode> = {
	Toast: MessageDisplayMode.Toast,
	Box: MessageDisplayMode.Box,
	Popover: MessageDisplayMode.Popover,
};

/**
 * @namespace demo.util.app.controller
 */
export default class Messaging extends BaseController {
	/** Maps a confirm `onClose` index to a result; the library reports `-1` for Esc / destroy (the box is modal). */
	public static describeConfirmResult(index: number): ConfirmResult {
		if (index === 0) return "confirmed";
		return index === 1 ? "cancelled" : "dismissed";
	}

	/** A synthetic error carrying `status`, the shape `handleHttpError` reads. */
	public static buildHttpError(status: number): HttpError {
		return Object.assign(new Error(`HTTP ${status}`), { status });
	}

	/**
	 * Demo categorizer: 401 stays a blocking error box, 5xx becomes an error in the message
	 * popover, and every other status a warning in the message popover. No toasts: Fiori keeps
	 * toasts for non-critical confirmations.
	 */
	public static customCategorize(
		_error: HttpError,
		status: number | undefined,
	): HttpErrorCategory {
		if (status === 401) {
			return {
				category: ErrorCategory.Authentication,
				type: MessageType.Error,
				displayMode: MessageDisplayMode.Box,
			};
		}
		if (status !== undefined && status >= 500) {
			return {
				category: ErrorCategory.Technical,
				type: MessageType.Error,
				displayMode: MessageDisplayMode.Popover,
			};
		}
		return {
			category: ErrorCategory.BusinessLogic,
			type: MessageType.Warning,
			displayMode: MessageDisplayMode.Popover,
		};
	}

	public onInit(): void {
		const model = new JSONModel({
			messageText: "Hello from playground",
			title: "",
			displayMode: "Toast",
			messageType: "Success",
			httpStatus: "404",
			applyOverrides: false,
			customCategorizer: false,
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");
		this.getRouter().attachRouteMatched(this.onRouteMatched, this);
	}

	public onExit(): void {
		this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
		this.applyCategorizer(false);
	}

	/** The router keeps views alive, so onExit does not run on navigation: follow the route instead. */
	private onRouteMatched(event: Router$RouteMatchedEvent): void {
		this.applyCategorizer(event.getParameter("name") === "messaging");
	}

	/** The handler is Component-scoped; the demo categorizer must not leak to other pages. */
	private applyCategorizer(onThisPage: boolean): void {
		const custom = onThisPage && this.playground().getProperty("/customCategorizer") === true;
		this.getOwnerComponent()
			.getMessageHandler()
			.setCategorize(custom ? Messaging.customCategorize : undefined);
	}

	private async text(key: string): Promise<string> {
		return (await this.getResourceBundle()).getText(key) ?? key;
	}

	private playground(): JSONModel {
		return this.getView()!.getModel("playground") as JSONModel;
	}

	/** Builder title/type/mode as per-call options; the title is omitted when empty. */
	private builderOptions(): ShowMethodOptions & { type: MessageType } {
		const model = this.playground();
		const title = model.getProperty("/title") as string;
		return {
			type: typeMap[model.getProperty("/messageType") as string] ?? MessageType.Information,
			displayMode:
				modeMap[model.getProperty("/displayMode") as string] ?? MessageDisplayMode.Toast,
			...(title ? { title } : {}),
		};
	}

	public onOpenMessagePopover(event: Button$PressEvent): void {
		(this.byId("messagePopover") as MessagePopover).toggle(event.getSource());
	}

	public onShowCustomMessage(): void {
		const text = this.playground().getProperty("/messageText") as string;
		// #region doc:messaging-show
		const { type, ...options } = this.builderOptions();
		this.getOwnerComponent()
			.getMessageHandler()
			.show({ type, text, ...options });
		// #endregion doc:messaging-show
		this.logEvent(`show(${JSON.stringify({ type, text, ...options })})`);
	}

	public async onShowSuccess(): Promise<void> {
		const text = await this.text("messaging.textSuccess");
		this.getOwnerComponent().getMessageHandler().showSuccess(text);
		this.logEvent(`showSuccess(${JSON.stringify(text)})`);
	}

	public async onShowError(): Promise<void> {
		const text = await this.text("messaging.textError");
		this.getOwnerComponent()
			.getMessageHandler()
			.showError(text, { error: new Error("Demo error") });
		this.logEvent(`showError(${JSON.stringify(text)}, { error: new Error("Demo error") })`);
	}

	public async onShowWarning(): Promise<void> {
		const text = await this.text("messaging.textWarning");
		this.getOwnerComponent().getMessageHandler().showWarning(text);
		this.logEvent(`showWarning(${JSON.stringify(text)})`);
	}

	public async onShowWarningPopover(): Promise<void> {
		const text = await this.text("messaging.textWarning");
		this.getOwnerComponent()
			.getMessageHandler()
			.show({ type: MessageType.Warning, text, displayMode: MessageDisplayMode.Popover });
		this.logEvent(
			`show({ type: Warning, text: ${JSON.stringify(text)}, displayMode: Popover })`,
		);
	}

	public async onShowInfo(): Promise<void> {
		const text = await this.text("messaging.textInfo");
		this.getOwnerComponent().getMessageHandler().showInfo(text);
		this.logEvent(`showInfo(${JSON.stringify(text)})`);
	}

	public async onAddMessage(): Promise<void> {
		const text = await this.text("messaging.textUnsaved");
		this.getOwnerComponent()
			.getMessageHandler()
			.addMessage({ type: MessageType.Warning, text });
		MessageToast.show(await this.text("messaging.toastAdded"));
		this.logEvent(`addMessage({ type: Warning, text: ${JSON.stringify(text)} })`);
	}

	public async onClearMessages(): Promise<void> {
		this.getOwnerComponent().getMessageHandler().clearMessages();
		MessageToast.show(await this.text("messaging.toastCleared"));
		this.logEvent("clearMessages()");
	}

	public async onShowMessageView(): Promise<void> {
		const [title, groupName, error, warning, info] = await Promise.all([
			this.text("messaging.viewTitle"),
			this.text("messaging.viewGroup"),
			this.text("messaging.textError"),
			this.text("messaging.textWarning"),
			this.text("messaging.textInfo"),
		]);
		const messages = [
			new Message({ type: MessageType.Error, message: error }),
			new Message({ type: MessageType.Warning, message: warning }),
			new Message({ type: MessageType.Information, message: info }),
		];
		this.getOwnerComponent()
			.getMessageHandler()
			.showMessageView(messages, {
				title,
				groupName,
				onClose: (closedByUser, replaced) => {
					this.logEvent(
						`showMessageView onClose(closedByUser=${closedByUser}, replaced=${String(replaced)})`,
					);
				},
			});
		this.logEvent(
			`showMessageView([Error, Warning, Information], { title: ${JSON.stringify(title)}, groupName: ${JSON.stringify(groupName)} })`,
		);
	}

	public async onConfirm(): Promise<void> {
		const [text, title, proceed, cancel] = await Promise.all([
			this.text("messaging.confirmText"),
			this.text("messaging.confirmTitle"),
			this.text("messaging.confirmProceed"),
			this.text("messaging.confirmCancel"),
		]);
		// #region doc:messaging-confirm
		this.getOwnerComponent()
			.getMessageHandler()
			.confirm({
				text,
				title,
				actions: [proceed, cancel],
				emphasizedAction: 0,
				onClose: async (index) => {
					const label = await this.text(
						`messaging.confirm.${Messaging.describeConfirmResult(index)}`,
					);
					MessageToast.show(label);
					this.logEvent(`confirm onClose(index=${index}) - ${label}`);
				},
			});
		// #endregion doc:messaging-confirm
		this.logEvent(
			`confirm({ text: ${JSON.stringify(text)}, actions: [${JSON.stringify(proceed)}, ${JSON.stringify(cancel)}] })`,
		);
	}

	public onHandleHttpError(): void {
		const model = this.playground();
		const text = model.getProperty("/messageText") as string;
		const status = Number(model.getProperty("/httpStatus"));
		const overrides = model.getProperty("/applyOverrides") ? this.builderOptions() : {};
		this.getOwnerComponent()
			.getMessageHandler()
			.handleHttpError(Messaging.buildHttpError(status), text, overrides);
		this.logEvent(
			`handleHttpError({ status: ${status} }, ${JSON.stringify(text)}, ${JSON.stringify(overrides)})`,
		);
	}

	public onCategorizerChange(event: Switch$ChangeEvent): void {
		const custom = event.getParameter("state") === true;
		this.playground().setProperty("/customCategorizer", custom);
		this.applyCategorizer(true);
		this.logEvent(`setCategorize(${custom ? "customCategorize" : "undefined"})`);
	}
}
