import Component from "demo/util/app/Component";

const SERVICES = [
	"dialogManager",
	"messageHandler",
	"messageBoxSequencer",
	"odataService",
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
		const services = Object.fromEntries(SERVICES.map((name) => [name, { destroy: this.stub() }]));
		const component = Object.assign(Object.create(Component.prototype), services);

		(Component.prototype.exit as () => void).call(component);
	},
);

QUnit.test("exit removes the content density class that init put on the body", (assert: Assert) => {
	const services = Object.fromEntries(SERVICES.map((name) => [name, { destroy: () => undefined }]));
	const component = Object.assign(Object.create(Component.prototype), services, {
		contentDensityClass: "sapUiSizeCompact",
	});
	document.body.classList.add("sapUiSizeCompact");

	(Component.prototype.exit as () => void).call(component);

	assert.notOk(document.body.classList.contains("sapUiSizeCompact"), "class removed");
});
