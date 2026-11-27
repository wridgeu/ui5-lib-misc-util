import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import { h } from "vue";
import ApiSymbolView from "./components/ApiSymbolView.vue";
import MigrationView from "./components/MigrationView.vue";
import SampleEmbed from "./components/SampleEmbed.vue";
import VersionSwitcher from "./components/VersionSwitcher.vue";
import "./horizon.css";

const theme: Theme = {
	extends: DefaultTheme,
	Layout() {
		return h(DefaultTheme.Layout, null, {
			"nav-bar-content-after": () => h(VersionSwitcher),
		});
	},
	enhanceApp({ app }) {
		app.component("ApiSymbolView", ApiSymbolView);
		app.component("SampleEmbed", SampleEmbed);
		app.component("MigrationView", MigrationView);
	},
};

export default theme;
