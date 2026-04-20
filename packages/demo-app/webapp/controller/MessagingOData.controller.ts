import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class MessagingOData extends BaseController {
	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
