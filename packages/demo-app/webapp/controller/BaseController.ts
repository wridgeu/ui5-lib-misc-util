import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import UIComponent from "sap/ui/core/UIComponent";
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import History from "sap/ui/core/routing/History";
import type Router from "sap/ui/core/routing/Router";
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

	/**
	 * Returns the component's router. Uses `UIComponent.getRouterFor(this)`
	 * (the canonical form) rather than `getOwnerComponent().getRouter()`
	 * so it resolves correctly inside nested components, where the owner
	 * component's router may not be the routing context for the view.
	 */
	public getRouter(): Router {
		return UIComponent.getRouterFor(this);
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
	 * Default back-navigation handler. Prefers genuine browser-history
	 * back when the user reached the page via in-app navigation; falls
	 * back to a hash-replacing navTo("overview") when there is no
	 * previous hash (deep links, refreshed deep-linked pages) so the
	 * back stack does not loop on the deep-link entry.
	 */
	public onNavBack(): void {
		const previousHash = History.getInstance().getPreviousHash();
		if (previousHash !== undefined) {
			window.history.go(-1);
		} else {
			this.getRouter().navTo("overview", {}, undefined, true);
		}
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
