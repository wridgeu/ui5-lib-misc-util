import type AppControl from "sap/m/App";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import JSONModel from "sap/ui/model/json/JSONModel";
import BaseController from "./BaseController";

/** The part of `sap.ushell.ui5service.ShellUIService` the demo uses (sap.ushell ships no OpenUI5 types). */
interface ShellUIService {
	setBackNavigation(callback?: () => void): void;
}

/**
 * Shows the native busy indicator while a page loads. The delay keeps fast
 * navigations flicker-free; the first visit of a page that pulls in a large
 * module (or a service's metadata) is the case it exists for.
 *
 * In the launchpad the shell bar owns back navigation: `app>/inShell` hides the
 * pages' own back buttons and the shell back button runs `onNavBack` on every
 * page but the overview. Standalone, the optional ShellUIService rejects and
 * nothing changes.
 *
 * @namespace demo.util.app.controller
 */
export default class App extends BaseController {
	private readonly showBusy = (): void => this.setBusy(true);
	private readonly hideBusy = (): void => this.setBusy(false);
	private shellUIService: ShellUIService | undefined;
	private currentRoute = "";
	private exited = false;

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
		router.attachBypassed(this.onBypassed, this);
		router.attachRouteMatched(this.onRouteMatched, this);
		router.getTargets()?.attachDisplay(this.hideBusy, this);

		const appState = new JSONModel({ inShell: false });
		this.getView()?.setModel(appState, "app");
		this.getOwnerComponent()
			.getService("ShellUIService")
			.then((service) => {
				if (this.exited) return;
				this.shellUIService = service as unknown as ShellUIService;
				appState.setProperty("/inShell", true);
				this.updateShellBackNavigation();
			})
			.catch(() => {
				// Optional service: rejects outside the launchpad, where the pages keep their own back button.
			});
	}

	public onExit(): void {
		this.exited = true;
		// During FLP Component.destroy(), UIComponent tears down its router and
		// services before destroying the root view; guard both so teardown stays
		// exception-free and does not call into an already-destroyed ShellUIService.
		const router = this.getRouter();
		if (router) {
			this.shellUIService?.setBackNavigation(undefined);
			router.detachBeforeRouteMatched(this.showBusy, this);
			router.detachBypassed(this.onBypassed, this);
			router.detachRouteMatched(this.onRouteMatched, this);
			router.getTargets()?.detachDisplay(this.hideBusy, this);
		}
		this.shellUIService = undefined;
	}

	/** Unknown hash: replace it with the overview's so the address bar matches the page shown. */
	public onBypassed(): void {
		this.hideBusy();
		this.getRouter().navTo("overview", {}, undefined, true);
	}

	public onRouteMatched(event: Router$RouteMatchedEvent): void {
		this.currentRoute = event.getParameter("name") ?? "";
		this.updateShellBackNavigation();
	}

	/** On the overview the shell keeps its default back (to the launchpad home). */
	private updateShellBackNavigation(): void {
		this.shellUIService?.setBackNavigation(
			this.currentRoute === "overview" ? undefined : () => this.onNavBack(),
		);
	}

	private setBusy(busy: boolean): void {
		(this.byId("app") as AppControl | undefined)?.setBusy(busy);
	}
}
