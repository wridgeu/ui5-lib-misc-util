import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class ODataPromisifier extends BaseController {
	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
