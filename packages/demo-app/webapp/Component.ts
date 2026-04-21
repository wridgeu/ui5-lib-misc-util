import type MessageProcessor from "sap/ui/core/message/MessageProcessor";
import UIComponent from "sap/ui/core/UIComponent";
import DialogManager from "ui5/misc/util/dialog/DialogManager";
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";

/**
 * @namespace demo.util.app
 */
export default class Component extends UIComponent {
	private dialogManager!: DialogManager;
	private messageHandler!: MessageHandler;
	private messageBoxSequencer!: MessageBoxSequencer;
	private webSocketService!: WebSocketService;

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
		this.messageHandler = new MessageHandler();
		this.messageBoxSequencer = new MessageBoxSequencer();
		this.webSocketService = new WebSocketService();
		this.setModel(this.messageHandler.getMessageModel(), "message");
		// The v2/v4 OData models are declared in manifest.json; super.init()
		// instantiates them before this point. Routing the messageChange events
		// through MessageHandler once at component scope keeps controllers free
		// of attach plumbing and avoids duplicate listeners across views.
		this.messageHandler.attachToModel(this.getModel("v2") as unknown as MessageProcessor);
		this.messageHandler.attachToModel(this.getModel("v4") as unknown as MessageProcessor);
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

	public getWebSocketService(): WebSocketService {
		return this.webSocketService;
	}

	public exit(): void {
		this.dialogManager.destroy();
		this.messageHandler.destroy();
		this.messageBoxSequencer.destroy();
		this.webSocketService.destroy();
	}
}
