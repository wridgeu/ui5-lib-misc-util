import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import type Model from "sap/ui/model/Model";
import type JSONModel from "sap/ui/model/json/JSONModel";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import type Component from "../Component";

/**
 * @namespace demo.util.app.controller
 */
export default abstract class BaseController extends Controller {
	public getOwnerComponent(): Component {
		return super.getOwnerComponent() as unknown as Component;
	}

	public getModel(name?: string): Model {
		return (this.getView() as View).getModel(name) as Model;
	}

	public setModel(model: Model, name?: string): this {
		(this.getView() as View).setModel(model, name);
		return this;
	}

	/**
	 * Resolves the component's i18n ResourceBundle. The demo's i18n model
	 * is declared `async: true` in the manifest, so `getResourceBundle()`
	 * returns a Promise; the helper normalizes the call for controllers
	 * that need to look up translated strings explicitly.
	 */
	protected async getResourceBundle(): Promise<ResourceBundle> {
		const i18nModel = this.getOwnerComponent().getModel("i18n") as ResourceModel;
		return Promise.resolve(i18nModel.getResourceBundle()) as Promise<ResourceBundle>;
	}

	/**
	 * Prepends a timestamped entry to `playground>/eventLog` on the view's
	 * `playground` JSONModel. Pairs with the `EventLog` fragment.
	 */
	protected logEvent(entry: string): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const current = (model.getProperty("/eventLog") as string) || "";
		const timestamp = new Date().toLocaleTimeString();
		model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
	}
}
