import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import UIComponent from "sap/ui/core/UIComponent";
import type { InvisibleMessageMode } from "sap/ui/core/library";
import Controller from "sap/ui/core/mvc/Controller";
import History from "sap/ui/core/routing/History";
import type Router from "sap/ui/core/routing/Router";
import type JSONModel from "sap/ui/model/json/JSONModel";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import type Component from "../Component";

/**
 * @namespace demo.util.app.controller
 */
export default abstract class BaseController<
	Playground extends JSONModel = JSONModel,
> extends Controller {
	public getOwnerComponent(): Component {
		return super.getOwnerComponent() as Component;
	}

	public getRouter(): Router {
		return UIComponent.getRouterFor(this);
	}

	/**
	 * Resolves the component's i18n ResourceBundle. The demo's i18n model
	 * is declared `async: true` in the manifest, so `getResourceBundle()`
	 * returns a Promise; the helper normalizes the call for controllers
	 * that need to look up translated strings explicitly.
	 */
	protected async getResourceBundle(): Promise<ResourceBundle> {
		const i18nModel = this.getOwnerComponent().getModel("i18n") as ResourceModel;
		return i18nModel.getResourceBundle();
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

	protected findPlaygroundModel(): Playground | undefined {
		return this.getView()?.getModel("playground") as Playground | undefined;
	}

	protected playground(): Playground {
		const model = this.findPlaygroundModel();
		if (!model) throw new Error("Missing playground model");
		return model;
	}

	/**
	 * Prepends a timestamped entry to `playground>/eventLog` on the view's
	 * `playground` JSONModel. Pairs with the `EventLog` fragment.
	 */
	protected logEvent(entry: string): void {
		const model = this.findPlaygroundModel();
		if (!model) return;
		const current = (model.getProperty("/eventLog") as string) || "";
		const timestamp = new Date().toLocaleTimeString();
		model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
	}

	/** Empties `playground>/eventLog`; bound to the `EventLog` fragment's Clear button. */
	public onClearLog(): void {
		this.findPlaygroundModel()?.setProperty("/eventLog", "");
	}

	/** Announces `text` to screen readers via the shared InvisibleMessage live region. */
	protected announce(text: string, mode: InvisibleMessageMode): void {
		InvisibleMessage.getInstance().announce(text, mode);
	}
}
