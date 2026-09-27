/**
 * UI5 Test Starter suite for the demo app.
 *
 * The demo app is a manual harness first, so this covers controller and
 * formatter logic only: no OPA5, no component launch. Anything that needs
 * a rendered control belongs in the library's own QUnit suite, which
 * already owns every `gridvis` control.
 */
export default {
	name: "QUnit TestSuite for demo.util.app",
	defaults: {
		qunit: { version: 2, reorder: false },
		sinon: { version: 4, qunitBridge: true, useFakeTimers: false },
		ui5: {
			libs: "ui5.misc.util,sap.m",
			theme: "sap_horizon",
		},
		loader: {
			paths: {
				"demo/util/app": "./",
			},
		},
		module: "./unit/{name}.qunit",
	},
	tests: {
		formatter: {
			title: "QUnit Tests for demo.util.app.model.formatter",
		},
		GridvisCellGridNesting: {
			title: "QUnit Tests for demo.util.app.controller.GridvisCellGridNesting",
		},
		MessagingOData: {
			title: "QUnit Tests for demo.util.app.controller.MessagingOData",
		},
	},
};
