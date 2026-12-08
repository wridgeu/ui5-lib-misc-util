import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import ApiSymbolView from "./components/ApiSymbolView.vue";
import AudioWaveforms from "./components/AudioWaveforms.vue";
import MigrationView from "./components/MigrationView.vue";
import SampleEmbed from "./components/SampleEmbed.vue";
import SdkLayout from "./components/SdkLayout.vue";
import "./horizon.css";

const theme: Theme = {
	extends: DefaultTheme,
	Layout: SdkLayout,
	enhanceApp({ app }) {
		app.component("ApiSymbolView", ApiSymbolView);
		app.component("AudioWaveforms", AudioWaveforms);
		app.component("SampleEmbed", SampleEmbed);
		app.component("MigrationView", MigrationView);
	},
};

export default theme;
