import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class Overview extends BaseController {
	public onNavTo(event: any): void {
		const target = event.getSource().data("target") as string;
		this.getOwnerComponent().getRouter().navTo(target);
	}
}
