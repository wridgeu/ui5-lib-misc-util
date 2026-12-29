import type MessageProcessor from "sap/ui/core/message/MessageProcessor";
import UIComponent from "sap/ui/core/UIComponent";
import Device from "sap/ui/Device";
import type V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import type V4ODataModel from "sap/ui/model/odata/v4/ODataModel";
import DialogManager from "ui5/misc/util/dialog/DialogManager";
import AudioFeedback from "ui5/misc/util/feedback/AudioFeedback";
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";
import ODataV2ModelPromisifier from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import ODataV4ModelHelper from "ui5/misc/util/odata/ODataV4ModelHelper";
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

/**
 * @namespace demo.util.app
 */
export default class Component extends UIComponent {
	private contentDensityClass: string | undefined;
	private audioFeedback!: AudioFeedback;
	private dialogManager!: DialogManager;
	private messageHandler!: MessageHandler;
	private messageBoxSequencer!: MessageBoxSequencer;
	private odataService!: ODataV2ModelPromisifier;
	private packstationService!: ODataV2ModelPromisifier;
	private ewmPackstationService!: ODataV2ModelPromisifier;
	private huTrayService!: ODataV2ModelPromisifier;
	private odataV4Helper!: ODataV4ModelHelper;
	private webSocketService!: WebSocketService;
	private webSocketActionRouter!: WebSocketActionRouter;

	public static metadata = {
		manifest: "json",
		interfaces: ["sap.ui.core.IAsyncContentCreation"],
	};

	public init(): void {
		super.init();
		this.audioFeedback = new AudioFeedback();
		this.dialogManager = new DialogManager(this, {
			fragmentBasePath: "view/dialogs",
			controllerBasePath: "controller/dialogs",
		});
		this.messageHandler = new MessageHandler();
		this.messageBoxSequencer = new MessageBoxSequencer();
		// Short demo retries so the failing endpoint exhausts in seconds; real apps
		// pass no arguments and get the production defaults.
		this.webSocketService = new WebSocketService({
			initialDelay: 300,
			maxDelay: 1500,
			maxAttempts: 3,
			maxJitter: 200,
		});
		this.webSocketActionRouter = new WebSocketActionRouter(this.webSocketService);
		this.odataService = new ODataV2ModelPromisifier(this.getModel("v2") as V2ODataModel);
		// Separate manifest model not attached to MessageHandler, so the scan-to-confirm
		// flow shows its own scanner-oriented handleHttpError texts without duplicate boxes.
		this.packstationService = new ODataV2ModelPromisifier(
			this.getModel("v2Packstation") as V2ODataModel,
		);
		this.ewmPackstationService = new ODataV2ModelPromisifier(
			this.getModel("v2EwmPackstation") as V2ODataModel,
		);
		this.huTrayService = new ODataV2ModelPromisifier(this.getModel("v2hu") as V2ODataModel);
		this.odataV4Helper = new ODataV4ModelHelper(this.getModel("v4") as V4ODataModel);
		this.setModel(this.messageHandler.getMessageModel(), "message");
		this.messageHandler.attachToModel(this.getModel("v2") as MessageProcessor);
		this.messageHandler.attachToModel(this.getModel("v4") as MessageProcessor);
		// An unknown initial hash can bypass every route before the async root
		// view exists. Redirect here so only one target enters the page stack.
		const router = this.getRouter();
		router.attachBypassed(() => router.navTo("overview", {}, undefined, true));
		router.initialize();
	}

	/**
	 * Returns the UI5 content density class to apply on the root view, or `""`
	 * when the host shell (e.g. Fiori Launchpad) already set a density class on
	 * `document.body`. Never mutates `document.body.classList`.
	 */
	public getContentDensityClass(): string {
		if (this.contentDensityClass === undefined) {
			if (
				document.body.classList.contains("sapUiSizeCozy") ||
				document.body.classList.contains("sapUiSizeCompact")
			) {
				this.contentDensityClass = "";
			} else {
				this.contentDensityClass = Device.support.touch
					? "sapUiSizeCozy"
					: "sapUiSizeCompact";
			}
		}
		return this.contentDensityClass;
	}

	public getAudioFeedback(): AudioFeedback {
		return this.audioFeedback;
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

	public getWebSocketActionRouter(): WebSocketActionRouter {
		return this.webSocketActionRouter;
	}

	public getODataService(): ODataV2ModelPromisifier {
		return this.odataService;
	}

	/**
	 * Promisifier over the dedicated `v2Packstation` manifest model (unattached to
	 * `MessageHandler` so scanner workflows can handle HTTP errors explicitly).
	 */
	public getPackstationService(): ODataV2ModelPromisifier {
		return this.packstationService;
	}

	/**
	 * Promisifier over the dedicated `v2EwmPackstation` manifest model (unattached to
	 * `MessageHandler` so the G2P Pick & Pack workstation handles HTTP errors explicitly).
	 */
	public getEwmPackstationService(): ODataV2ModelPromisifier {
		return this.ewmPackstationService;
	}

	public getODataV4Helper(): ODataV4ModelHelper {
		return this.odataV4Helper;
	}

	/**
	 * Promisifier over the read-only handling-unit tray service, whose only
	 * write is the `PackOnTray` function import.
	 */
	public getHuTrayService(): ODataV2ModelPromisifier {
		return this.huTrayService;
	}

	public exit(): void {
		this.audioFeedback.destroy();
		this.dialogManager.destroy();
		this.messageHandler.destroy();
		this.messageBoxSequencer.destroy();
		this.odataService.destroy();
		this.packstationService.destroy();
		this.ewmPackstationService.destroy();
		this.huTrayService.destroy();
		this.odataV4Helper.destroy();
		// The router detaches from the service, so it goes first.
		this.webSocketActionRouter.destroy();
		this.webSocketService.destroy();
	}
}
