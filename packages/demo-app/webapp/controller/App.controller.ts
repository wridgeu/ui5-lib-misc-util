import type AppControl from "sap/m/App";
import type Page from "sap/m/Page";
import type { Targets$DisplayEvent } from "sap/ui/core/routing/Targets";
import Theming from "sap/ui/core/Theming";
import BaseController from "./BaseController";

const ALLOWED_THEMES = new Set(["sap_horizon", "sap_horizon_dark"]);

/**
 * Shows the native busy indicator while a page loads. The delay keeps fast
 * navigations flicker-free; the first visit of a page that pulls in a large
 * module (or a service's metadata) is the case it exists for.
 *
 * When loaded with `?embed=true` (inside the documentation site's Samples tab),
 * hides the view-level back button and listens for theme-sync messages from the
 * parent docs frame.
 *
 * @namespace demo.util.app.controller
 */
export default class App extends BaseController {
	private readonly showBusy = (): void => this.setBusy(true);
	private readonly hideBusy = (): void => this.setBusy(false);
	private readonly onTargetDisplayed = (event: Targets$DisplayEvent): void => {
		this.setBusy(false);
		if (this.isEmbedded) {
			const view = event.getParameter("view") as { getContent?: () => unknown[] } | undefined;
			const first = view?.getContent?.()[0] as Page | undefined;
			first?.setShowNavButton?.(false);
			if (!first?.getHeaderContent?.().length) {
				first?.setShowHeader?.(false);
			}
		}
	};
	private readonly onThemeMessage = (event: MessageEvent): void => {
		if (event.origin !== window.location.origin) return;
		const data = event.data as { type?: unknown; theme?: unknown } | null;
		if (
			data?.type === "ui5-docs-theme" &&
			typeof data.theme === "string" &&
			ALLOWED_THEMES.has(data.theme)
		) {
			Theming.setTheme(data.theme);
		}
	};
	private isEmbedded = false;

	public onInit(): void {
		const density = this.getOwnerComponent()?.getContentDensityClass?.();
		if (density) {
			this.getView()?.addStyleClass(density);
		}
		this.isEmbedded = new URLSearchParams(window.location.search).get("embed") === "true";
		(this.byId("app") as AppControl).setBusyIndicatorDelay(200);
		// Busy from the start: the first display of the initial route clears it.
		this.showBusy();
		const router = this.getRouter();
		router.attachBeforeRouteMatched(this.showBusy, this);
		router.attachBypassed(this.hideBusy, this);
		router.getTargets()?.attachDisplay(this.onTargetDisplayed, this);
		if (this.isEmbedded) {
			window.addEventListener("message", this.onThemeMessage);
		}
	}

	public onExit(): void {
		const router = this.getRouter();
		router.detachBeforeRouteMatched(this.showBusy, this);
		router.detachBypassed(this.hideBusy, this);
		router.getTargets()?.detachDisplay(this.onTargetDisplayed, this);
		if (this.isEmbedded) {
			window.removeEventListener("message", this.onThemeMessage);
		}
	}

	private setBusy(busy: boolean): void {
		(this.byId("app") as AppControl | undefined)?.setBusy(busy);
	}
}
