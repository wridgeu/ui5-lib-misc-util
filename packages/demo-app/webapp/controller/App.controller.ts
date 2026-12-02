import type AppControl from "sap/m/App";
import BaseController from "./BaseController";

/**
 * Shows the native busy indicator while a page loads. The delay keeps fast
 * navigations flicker-free; the first visit of a page that pulls in a large
 * module (or a service's metadata) is the case it exists for.
 *
 * @namespace demo.util.app.controller
 */
export default class App extends BaseController {
	private readonly showBusy = (): void => this.setBusy(true);
	private readonly hideBusy = (): void => this.setBusy(false);

	public onInit(): void {
		const density = this.getOwnerComponent()?.getContentDensityClass?.();
		if (density) {
			this.getView()?.addStyleClass(density);
		}
		const app = this.byId("app") as AppControl;
		app.setBusyIndicatorDelay(200);
		// Busy until the initial route displays, unless a page is already rendered
		// (avoids an endless busy state if router.initialize() finished before onInit).
		if (!app.getPages?.().length) {
			this.showBusy();
		}
		const router = this.getRouter();
		router.attachBeforeRouteMatched(this.showBusy, this);
		router.attachBypassed(this.hideBusy, this);
		router.getTargets()?.attachDisplay(this.hideBusy, this);
	}

	public onExit(): void {
		const router = this.getRouter();
		router.detachBeforeRouteMatched(this.showBusy, this);
		router.detachBypassed(this.hideBusy, this);
		router.getTargets()?.detachDisplay(this.hideBusy, this);
	}

	private setBusy(busy: boolean): void {
		(this.byId("app") as AppControl | undefined)?.setBusy(busy);
	}
}
