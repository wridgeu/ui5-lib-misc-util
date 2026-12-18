sap.ui.define(
	[
		"sap/ui/core/UIComponent",
		"sap/m/Page",
		"sap/m/VBox",
		"sap/m/Text",
		"sap/m/Button",
		"sap/ushell/Container",
	],
	/**
	 * @param {typeof import("sap/ui/core/UIComponent").default} UIComponent
	 * @param {typeof import("sap/m/Page").default} Page
	 * @param {typeof import("sap/m/VBox").default} VBox
	 * @param {typeof import("sap/m/Text").default} Text
	 * @param {typeof import("sap/m/Button").default} Button
	 * @param {typeof import("sap/ushell/Container").default} Container
	 */
	(UIComponent, Page, VBox, Text, Button, Container) => {
		return UIComponent.extend("demo.flp.companion.Component", {
			metadata: {
				manifest: "json",
				interfaces: ["sap.ui.core.IAsyncContentCreation"],
			},

			/** @this {import("sap/ui/core/UIComponent").default} */
			createContent() {
				/** @type {{startupParameters?: Record<string, string[]>} | undefined} */
				const data = this.getComponentData();
				const startupParams = data?.startupParameters ?? {};
				const fromParam = startupParams.from?.[0] ?? "direct";
				const itemParam = startupParams.item?.[0] ?? "none";

				/** @param {string} [appSpecificRoute] */
				const navigateToDemo = (appSpecificRoute) => {
					const normalizedRoute = appSpecificRoute
						? appSpecificRoute.startsWith("&/")
							? appSpecificRoute
							: `&/${appSpecificRoute}`
						: undefined;
					/** @type {Promise<import("sap/ushell/services/Navigation").default>} */
					const navigation = Container.getServiceAsync("Navigation");
					navigation
						.then((navService) =>
							navService.navigate({
								target: { semanticObject: "app", action: "preview" },
								...(normalizedRoute ? { appSpecificRoute: normalizedRoute } : {}),
							}),
						)
						.catch(() => {
							// Fallback for older ushell environments
							window.location.hash = normalizedRoute
								? `#app-preview${normalizedRoute}`
								: "#app-preview";
						});
				};

				return new Page({
					id: this.createId("companionPage"),
					title: "FLP Companion App",
					content: [
						new VBox({
							items: [
								new Text({
									id: this.createId("companionStatus"),
									text: `Companion active (from=${fromParam}, item=${itemParam})`,
								}),
								new Button({
									id: this.createId("returnToDemoBtn"),
									text: "Return to Demo App",
									press: () => navigateToDemo(),
								}),
								new Button({
									id: this.createId("returnToCellGridBtn"),
									text: "Open Demo CellGrid",
									press: () => navigateToDemo("gridvis-cellgrid"),
								}),
							],
						}),
					],
				});
			},
		});
	},
);
