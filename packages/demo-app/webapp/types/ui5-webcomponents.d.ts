declare module "@ui5/webcomponents/dist/Input" {
	import type WebComponent from "sap/ui/core/webc/WebComponent";
	import type { $WebComponentSettings } from "sap/ui/core/webc/WebComponent";

	export interface $InputSettings extends $WebComponentSettings {
		placeholder?: string;
		value?: string;
	}

	/**
	 * UI5 Web Component wrapper generated at serve/build time by `ui5-tooling-modules`
	 * for `@ui5/webcomponents/dist/Input`.
	 */
	export default class WcInput extends WebComponent {
		constructor(idOrSettings?: string | $InputSettings);
		constructor(id?: string, settings?: $InputSettings);
		getValue(): string;
		setValue(value: string): this;
		getPlaceholder(): string;
		setPlaceholder(placeholder: string): this;
	}
}
