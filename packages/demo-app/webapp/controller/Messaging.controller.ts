import MessageToast from "sap/m/MessageToast";
import MessageType from "sap/ui/core/message/MessageType";
import JSONModel from "sap/ui/model/json/JSONModel";
import { MessageDisplayMode } from "ui5/misc/util/messaging/types";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class Messaging extends BaseController {
	public onInit(): void {
		const model = new JSONModel({
			messageText: "Hello from playground",
			displayMode: "TOAST",
			messageType: "Success",
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");
	}

	private logEvent(entry: string): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const current = (model.getProperty("/eventLog") as string) || "";
		const timestamp = new Date().toLocaleTimeString();
		model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
	}

	public onShowCustomMessage(): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const text = model.getProperty("/messageText") as string;
		const displayMode = model.getProperty("/displayMode") as string;
		const messageType = model.getProperty("/messageType") as string;

		const typeMap: Record<string, MessageType> = {
			Error: MessageType.Error,
			Warning: MessageType.Warning,
			Success: MessageType.Success,
			Information: MessageType.Information,
		};
		const modeMap: Record<string, MessageDisplayMode> = {
			TOAST: MessageDisplayMode.TOAST,
			BOX: MessageDisplayMode.BOX,
			POPOVER: MessageDisplayMode.POPOVER,
		};

		this.getOwnerComponent()
			.getMessageHandler()
			.show({
				type: typeMap[messageType] ?? MessageType.Information,
				messageKey: text,
				displayMode: modeMap[displayMode] ?? MessageDisplayMode.TOAST,
			});

		this.logEvent(`Custom message: type=${messageType}, mode=${displayMode}, text="${text}"`);
	}

	public onShowSuccess(): void {
		this.getOwnerComponent()
			.getMessageHandler()
			.showSuccess("Operation completed successfully");
		this.logEvent("showSuccess: Operation completed successfully");
	}

	public onShowError(): void {
		this.getOwnerComponent()
			.getMessageHandler()
			.showError("Something went wrong", {
				error: new Error("Demo error"),
			});
		this.logEvent("showError: Something went wrong");
	}

	public onShowWarning(): void {
		this.getOwnerComponent().getMessageHandler().showWarning("Please review your input");
		this.logEvent("showWarning: Please review your input");
	}

	public onShowInfo(): void {
		this.getOwnerComponent().getMessageHandler().showInfo("This is informational");
		this.logEvent("showInfo: This is informational");
	}

	public onAddMessage(): void {
		this.getOwnerComponent().getMessageHandler().addMessage({
			type: MessageType.Warning,
			messageKey: "Unsaved changes detected",
			group: "Validation",
		});
		MessageToast.show("Message added to MessageModel");
		this.logEvent("addMessage: Warning - Unsaved changes detected");
	}

	public onClearMessages(): void {
		this.getOwnerComponent().getMessageHandler().clearMessages();
		MessageToast.show("Messages cleared");
		this.logEvent("clearMessages");
	}

	public onConfirm(): void {
		this.getOwnerComponent()
			.getMessageHandler()
			.confirm({
				messageKey: "Are you sure you want to proceed?",
				titleKey: "Confirmation",
				actions: ["Proceed", "Cancel"],
				emphasizedAction: 0,
				onClose: (index) => {
					const result = index === 0 ? "Confirmed!" : "Cancelled";
					MessageToast.show(result);
					this.logEvent(`confirm: ${result}`);
				},
			});
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
