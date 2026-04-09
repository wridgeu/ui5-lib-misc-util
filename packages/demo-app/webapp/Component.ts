import UIComponent from "sap/ui/core/UIComponent";
import DialogManager from "ui5/misc/util/dialog/DialogManager";
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

/**
 * @namespace demo.util.app
 */
export default class Component extends UIComponent {
	private dialogManager!: DialogManager;
	private messageHandler!: MessageHandler;
	private messageBoxSequencer!: MessageBoxSequencer;

	public static metadata = {
		manifest: "json",
		interfaces: ["sap.ui.core.IAsyncContentCreation"],
	};

	public init(): void {
		super.init();
		this.dialogManager = new DialogManager(this, {
			fragmentBasePath: "view/dialogs",
			controllerBasePath: "controller/dialogs",
		});
		this.messageHandler = new MessageHandler(this);
		this.messageBoxSequencer = new MessageBoxSequencer();
		this.setModel(this.messageHandler.getMessageModel(), "message");
		this.getRouter().initialize();
	}

	public getDialogManager(): DialogManager {
		return this.dialogManager;
	}

	public getMessageHandler(): MessageHandler {
		return this.messageHandler;
	}

	public getMessageBoxSequencer(): MessageBoxSequencer {
		return this.messageBoxSequencer;
	}

	public exit(): void {
		this.dialogManager.destroy();
		this.messageHandler.destroy();
		this.messageBoxSequencer.destroy();
	}
}
