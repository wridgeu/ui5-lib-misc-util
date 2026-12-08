/**
 * UI5 Test Starter suite for the demo app.
 *
 * The demo app is a manual harness first, so this mostly covers controller
 * and formatter logic: no OPA5, no component launch. Rendered control tests
 * normally live in `packages/lib`'s own QUnit suite; the intentional
 * exception is `Focus.qunit.ts`, which renders real `@ui5/webcomponents`
 * controls here (via `ui5-tooling-modules`) so `packages/lib` stays free of
 * any Web Components dependency.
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
		Component: {
			title: "QUnit Tests for demo.util.app.Component",
		},
		App: {
			title: "QUnit Tests for demo.util.app.controller.App",
		},
		Dialog: {
			title: "QUnit Tests for demo.util.app.controller.Dialog",
		},
		DialogProgrammatic: {
			title: "QUnit Tests for demo.util.app.controller.DialogProgrammatic",
		},
		Messaging: {
			title: "QUnit Tests for demo.util.app.controller.Messaging",
		},
		Actions: {
			title: "QUnit Tests for demo.util.app.controller.Actions",
		},
		ConfirmAction: {
			title: "QUnit Tests for demo.util.app.controller.ConfirmAction",
		},
		packingActions: {
			title: "QUnit Tests for demo.util.app.model.packingActions",
		},
		Packstation: {
			title: "QUnit Tests for demo.util.app.controller.Packstation",
		},
		packstationRules: {
			title: "QUnit Tests for demo.util.app.model.packstation",
		},
		EwmPackstation: {
			title: "QUnit Tests for demo.util.app.controller.EwmPackstation",
		},
		ewmPackstationRules: {
			title: "QUnit Tests for demo.util.app.model.ewmPackstation",
		},
		Focus: {
			title: "QUnit Tests for demo.util.app.controller.Focus",
		},
		Feedback: {
			title: "QUnit Tests for demo.util.app.controller.Feedback",
		},
		Scanner: {
			title: "QUnit Tests for demo.util.app.controller.Scanner",
		},
		Barcode: {
			title: "QUnit Tests for demo.util.app.controller.Barcode",
		},
		GridvisCompartmentGrid: {
			title: "QUnit Tests for demo.util.app.controller.GridvisCompartmentGrid",
		},
		GridvisBasicCellGrid: {
			title: "QUnit Tests for demo.util.app.controller.GridvisBasicCellGrid",
		},
		GridvisCellGrid: {
			title: "QUnit Tests for demo.util.app.controller.GridvisCellGrid",
		},
		GridvisCellGridNesting: {
			title: "QUnit Tests for demo.util.app.controller.GridvisCellGridNesting",
		},
		GridvisCellGridV4: {
			title: "QUnit Tests for demo.util.app.controller.GridvisCellGridV4",
		},
		GridvisDynamicGrid: {
			title: "QUnit Tests for demo.util.app.controller.GridvisDynamicGrid",
		},
		MessageBoxSequencer: {
			title: "QUnit Tests for demo.util.app.controller.MessageBoxSequencer",
		},
		MessagingOData: {
			title: "QUnit Tests for demo.util.app.controller.MessagingOData",
		},
		ODataPromisifier: {
			title: "QUnit Tests for demo.util.app.controller.ODataPromisifier",
		},
		Overview: {
			title: "QUnit Tests for demo.util.app.controller.Overview",
		},
		ScannerGs1: {
			title: "QUnit Tests for demo.util.app.controller.ScannerGs1",
		},
		Stackvis: {
			title: "QUnit E2E Tests for demo.util.app.view.Stackvis",
		},
		WebSocketDemo: {
			title: "QUnit Tests for demo.util.app.controller.WebSocketDemo",
		},
	},
};
