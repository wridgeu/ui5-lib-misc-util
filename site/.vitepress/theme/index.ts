import { enableZoom, type Zoom } from "pele/core";
import { inBrowser, type Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import { h, nextTick } from "vue";
import ApiSymbolView from "./components/ApiSymbolView.vue";
import MigrationView from "./components/MigrationView.vue";
import SampleEmbed from "./components/SampleEmbed.vue";
import VersionSwitcher from "./components/VersionSwitcher.vue";
import "./horizon.css";

let activeZooms: Zoom[] = [];

function attachMermaidZoom(): void {
	for (const zoom of activeZooms) {
		zoom.destroy();
	}
	activeZooms = [];
	for (const el of document.querySelectorAll<HTMLElement>(".sdk-mermaid.pele")) {
		activeZooms.push(enableZoom(el, { always: true, maxScale: 4 }));
	}
}

const theme: Theme = {
	extends: DefaultTheme,
	Layout() {
		return h(DefaultTheme.Layout, null, {
			"nav-bar-content-after": () => h(VersionSwitcher),
		});
	},
	enhanceApp({ app, router }) {
		app.component("ApiSymbolView", ApiSymbolView);
		app.component("SampleEmbed", SampleEmbed);
		app.component("MigrationView", MigrationView);

		if (inBrowser) {
			const scheduleAttach = () => {
				void nextTick(() => attachMermaidZoom());
			};
			const prev = router.onAfterRouteChange;
			router.onAfterRouteChange = (to: string) => {
				prev?.(to);
				scheduleAttach();
			};
			if (document.readyState === "loading") {
				document.addEventListener("DOMContentLoaded", scheduleAttach, { once: true });
			} else {
				scheduleAttach();
			}
		}
	},
};

export default theme;
