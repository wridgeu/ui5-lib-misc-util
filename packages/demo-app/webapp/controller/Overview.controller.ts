import type { ListItemBase$PressEvent } from "sap/m/ListItemBase";
import type StandardListItem from "sap/m/StandardListItem";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class Overview extends BaseController {
	public onNavTo(event: ListItemBase$PressEvent): void {
		const target = (event.getSource() as StandardListItem).data("target") as string;
		this.getOwnerComponent().getRouter().navTo(target);
	}
}
