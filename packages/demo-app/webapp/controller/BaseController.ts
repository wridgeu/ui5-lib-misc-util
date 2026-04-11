import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import type Model from "sap/ui/model/Model";
import type JSONModel from "sap/ui/model/json/JSONModel";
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
	 * Prepends a timestamped entry to the `playground>/eventLog` string on
	 * the view's `playground` JSONModel. Used by the demo views that embed
	 * the shared `demo.util.app.fragment.EventLog` fragment. Consumer views
	 * must define a `playground` JSONModel with an `eventLog: string` field.
	 *
	 * @param entry - The text to prepend, without a timestamp
	 */
	protected logEvent(entry: string): void {
		const model = this.getView()!.getModel("playground") as JSONModel;
		const current = (model.getProperty("/eventLog") as string) || "";
		const timestamp = new Date().toLocaleTimeString();
		model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
	}
}
