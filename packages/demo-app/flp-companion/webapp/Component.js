sap.ui.define(
	[
		"sap/ui/core/UIComponent",
		"sap/m/Page",
		"sap/m/VBox",
		"sap/m/Text",
		"sap/m/Button",
		"sap/ushell/Container",
	],
	(UIComponent, Page, VBox, Text, Button, Container) => {
		return UIComponent.extend("demo.flp.companion.Component", {
			metadata: {
				manifest: "json",
				interfaces: ["sap.ui.core.IAsyncContentCreation"],
			},

			createContent() {
				const startupParams = this.getComponentData()?.startupParameters ?? {};
				const fromParam = startupParams.from?.[0] ?? "direct";
				const itemParam = startupParams.item?.[0] ?? "none";

				const navigateToDemo = (appSpecificRoute) => {
					const normalizedRoute = appSpecificRoute
						? appSpecificRoute.startsWith("&/")
							? appSpecificRoute
							: `&/${appSpecificRoute}`
						: undefined;
					Container.getServiceAsync("Navigation")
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
