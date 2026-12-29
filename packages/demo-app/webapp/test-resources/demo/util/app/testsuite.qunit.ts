/**
 * UI5 Test Starter suite for the demo app.
 *
 * Most tests exercise controller and formatter logic. Focus renders real
 * `@ui5/webcomponents` here to keep them out of the library's dependencies.
 * NavigationLifecycle uses NavContainer to exercise view caching.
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
		NavigationLifecycle: { title: "Pending demo operations on navigation" },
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
