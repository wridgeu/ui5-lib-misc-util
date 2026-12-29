export default {
	name: "QUnit TestSuite for ui5.misc.util",
	defaults: {
		qunit: {
			version: 2,
			reorder: false,
		},
		sinon: {
			version: 4,
			qunitBridge: true,
			useFakeTimers: false,
		},
		ui5: {
			libs: "ui5.misc.util,sap.m",
			theme: "sap_horizon",
		},
		coverage: {
			only: "ui5/misc/util/",
			never: "test-resources/ui5/misc/util/",
		},
		loader: {
			paths: {
				"ui5/misc/util": "resources/ui5/misc/util",
			},
		},
		module: "./{name}.qunit",
	},
	tests: {
		KeyboardActivation: { title: "Keyboard activation across controls" },
		MotionPreferences: { title: "UI5 animation modes across controls" },
		"actions/ActionState": {
			title: "QUnit Tests for ui5.misc.util.actions.ActionState",
		},
		"actions/ConfirmAction": {
			title: "QUnit Tests for ui5.misc.util.actions.ConfirmAction",
		},
		"actions/StateMachine": {
			title: "QUnit Tests for ui5.misc.util.actions.StateMachine",
		},
		"barcode/BarcodeGenerator": {
			title: "QUnit Tests for ui5.misc.util.barcode.BarcodeGenerator",
		},
		"barcode/Barcode": {
			title: "QUnit Tests for ui5.misc.util.barcode.Barcode",
		},
		"dialog/AbstractDialogController": {
			title: "QUnit Tests for ui5.misc.util.dialog.AbstractDialogController",
		},
		"dialog/DialogManager": {
			title: "QUnit Tests for ui5.misc.util.dialog.DialogManager",
		},
		"dialog/DialogProvider": {
			title: "QUnit Tests for ui5.misc.util.dialog.DialogProvider",
		},
		"dialog/DialogProvider.content": {
			title: "QUnit Tests for ui5.misc.util.dialog.DialogProvider content mode",
			qunit: { testTimeout: 10000 },
		},
		"feedback/AudioFeedback": {
			title: "QUnit Tests for ui5.misc.util.feedback.AudioFeedback",
		},
		"focus/FocusHandler": {
			title: "QUnit Tests for ui5.misc.util.focus.FocusHandler",
		},
		"event/addEventDelegateOnce": {
			title: "One-shot UI5 event delegates",
		},
		"spatial/StateText": {
			title: "QUnit Tests for ui5.misc.util.spatial.StateText and TextAlign",
		},
		"spatial/GridDrop": { title: "Drop lifecycle across cell grids" },
		"spatial/basiccellgrid/BasicCellGrid": {
			title: "QUnit Tests for ui5.misc.util.spatial.basiccellgrid.BasicCellGrid",
		},
		"spatial/basiccellgrid/BasicCellGridHelper": {
			title: "QUnit Tests for ui5.misc.util.spatial.basiccellgrid.BasicCellGridHelper",
		},
		"spatial/basiccellgrid/BasicCellGridItem": {
			title: "QUnit Tests for ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem",
		},
		"spatial/dynamicgrid/DynamicGrid": {
			title: "QUnit Tests for ui5.misc.util.spatial.dynamicgrid.DynamicGrid",
		},
		"spatial/dynamicgrid/DynamicGridItem": {
			title: "QUnit Tests for ui5.misc.util.spatial.dynamicgrid.DynamicGridItem",
		},
		"spatial/dynamicgrid/GridEngine": {
			title: "QUnit Tests for ui5.misc.util.spatial.dynamicgrid.GridEngine",
		},
		"spatial/dynamicgrid/GridEngine.behavior": {
			title: "QUnit Tests for ui5.misc.util.spatial.dynamicgrid.GridEngine rule coverage",
		},
		"spatial/dynamicgrid/GridEngine.fuzz": {
			title: "QUnit Fuzz Tests for ui5.misc.util.spatial.dynamicgrid.GridEngine",
		},
		"spatial/dynamicgrid/GridEngine.validation": {
			title: "QUnit Validation Tests for ui5.misc.util.spatial.dynamicgrid.GridEngine",
		},
		"spatial/library": {
			title: "QUnit Tests for ui5.misc.util.spatial library registration",
		},
		"spatial/cellgrid/CellGrid": {
			title: "QUnit Tests for ui5.misc.util.spatial.cellgrid.CellGrid",
		},
		"spatial/cellgrid/CellGridHelper": {
			title: "QUnit Tests for ui5.misc.util.spatial.cellgrid.CellGridHelper",
		},
		"spatial/cellgrid/CellGridItem": {
			title: "QUnit Tests for ui5.misc.util.spatial.cellgrid.CellGridItem",
		},
		"spatial/cellgrid/CellGridV4Binding": {
			title: "QUnit Tests for ui5.misc.util.spatial.cellgrid V4 binding round-trip",
		},
		"spatial/compartmentgrid/CompartmentGrid": {
			title: "QUnit Tests for ui5.misc.util.spatial.compartmentgrid.CompartmentGrid",
		},
		"spatial/compartmentgrid/CompartmentGridHelper": {
			title: "QUnit Tests for ui5.misc.util.spatial.compartmentgrid.CompartmentGridHelper",
		},
		"spatial/compartmentgrid/CompartmentGridItem": {
			title: "QUnit Tests for ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem",
		},
		"messageBoxSequencer/MessageBoxSequencer": {
			title: "QUnit Tests for ui5.misc.util.messageBoxSequencer.MessageBoxSequencer",
		},
		"messaging/MessageHandler": {
			title: "QUnit Tests for ui5.misc.util.messaging.MessageHandler",
		},
		"odata/ODataErrorParser": {
			title: "QUnit Tests for ui5.misc.util.odata.ODataErrorParser",
		},
		"odata/ODataV2ModelPromisifier": {
			title: "QUnit Tests for ui5.misc.util.odata.ODataV2ModelPromisifier",
		},
		"odata/ODataV2ModelPromisifier.realMetadata": {
			title: "QUnit Tests for ui5.misc.util.odata.ODataV2ModelPromisifier against real $metadata",
		},
		"odata/ODataV4ModelHelper": {
			title: "QUnit Tests for ui5.misc.util.odata.ODataV4ModelHelper",
		},
		"odata/ODataV4ModelHelper.realMetadata": {
			title: "QUnit Tests for ui5.misc.util.odata.ODataV4ModelHelper against real $metadata",
		},
		"scanner/ScannerInput": {
			title: "QUnit Tests for ui5.misc.util.scanner.ScannerInput",
		},
		"scanner/parsers": {
			title: "QUnit Tests for ui5.misc.util.scanner.parsers",
		},
		"spatial/stack/StackCarrierRegistry": {
			title: "QUnit Tests for ui5.misc.util.spatial.stack.StackCarrierRegistry",
		},
		"spatial/stack/StackHelper": {
			title: "QUnit Tests for ui5.misc.util.spatial.stack.StackHelper",
		},
		"spatial/stack/StackShapeRegistry": {
			title: "QUnit Tests for ui5.misc.util.spatial.stack.StackShapeRegistry",
		},
		"spatial/stack/StackViews": {
			title: "QUnit Tests for ui5.misc.util.spatial.stack views",
		},
		"websocket/RetryStrategy": {
			title: "QUnit Tests for ui5.misc.util.websocket.RetryStrategy",
		},
		"websocket/WebSocketService": {
			title: "QUnit Tests for ui5.misc.util.websocket.WebSocketService",
		},
		"websocket/WebSocketActionRouter": {
			title: "QUnit Tests for ui5.misc.util.websocket.WebSocketActionRouter",
		},
	},
};
