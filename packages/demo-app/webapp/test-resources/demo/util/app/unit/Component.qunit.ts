import Component from "demo/util/app/Component";

const SERVICES = [
	"audioFeedback",
	"dialogManager",
	"messageHandler",
	"messageBoxSequencer",
	"odataService",
	"packstationService",
	"ewmPackstationService",
	"huTrayService",
	"odataV4Helper",
	"webSocketActionRouter",
	"webSocketService",
] as const;

QUnit.module("Component - exit");

QUnit.test(
	"exit does not call a base exit that does not exist",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: `super.exit()` threw 'Cannot read properties of
		// undefined (reading 'call')', because neither UIComponent nor
		// Component defines `exit`, so destroying the container crashed. The
		// component is never created here: exit only needs the services. The
		// throw is the failure, so there is nothing further to assert.
		assert.expect(0);
		const services = Object.fromEntries(
			SERVICES.map((name) => [name, { destroy: this.stub() }]),
		);
		const component = Object.assign(Object.create(Component.prototype), services);

		(Component.prototype.exit as () => void).call(component);
	},
);

QUnit.test("exit preserves FLP content density class on document.body", (assert: Assert) => {
	const services = Object.fromEntries(
		SERVICES.map((name) => [name, { destroy: () => undefined }]),
	);
	const component = Object.assign(Object.create(Component.prototype), services);
	document.body.classList.add("sapUiSizeCompact");
	try {
		(Component.prototype.exit as () => void).call(component);
		assert.ok(
			document.body.classList.contains("sapUiSizeCompact"),
			"FLP body density class is never stripped on exit",
		);
	} finally {
		document.body.classList.remove("sapUiSizeCompact");
	}
});

QUnit.test(
	"getContentDensityClass returns empty string when document.body already has a density class",
	(assert: Assert) => {
		const component = Object.create(Component.prototype) as Component;
		document.body.classList.add("sapUiSizeCompact");
		try {
			assert.strictEqual(
				component.getContentDensityClass(),
				"",
				"inherits FLP density instead of duplicating it",
			);
		} finally {
			document.body.classList.remove("sapUiSizeCompact");
		}
	},
);

QUnit.test(
	"getContentDensityClass returns compact/cozy when document.body has no density class",
	(assert: Assert) => {
		const component = Object.create(Component.prototype) as Component;
		const hadCompact = document.body.classList.contains("sapUiSizeCompact");
		const hadCozy = document.body.classList.contains("sapUiSizeCozy");
		document.body.classList.remove("sapUiSizeCompact", "sapUiSizeCozy");
		try {
			const density = component.getContentDensityClass();
			assert.ok(
				density === "sapUiSizeCompact" || density === "sapUiSizeCozy",
				`returns a valid UI5 density class (${density})`,
			);
		} finally {
			if (hadCompact) document.body.classList.add("sapUiSizeCompact");
			if (hadCozy) document.body.classList.add("sapUiSizeCozy");
		}
	},
);
