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
		"actions/ActionState": {
			title: "QUnit Tests for ui5.misc.util.actions.ActionState",
		},
		"actions/StateMachine": {
			title: "QUnit Tests for ui5.misc.util.actions.StateMachine",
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
		"focus/FocusHandler": {
			title: "QUnit Tests for ui5.misc.util.focus.FocusHandler",
		},
		"gridvis/StateText": {
			title: "QUnit Tests for ui5.misc.util.gridvis.StateText and TextAlign",
		},
		"gridvis/basiccellgrid/BasicCellGrid": {
			title: "QUnit Tests for ui5.misc.util.gridvis.basiccellgrid.BasicCellGrid",
		},
		"gridvis/basiccellgrid/BasicCellGridHelper": {
			title: "QUnit Tests for ui5.misc.util.gridvis.basiccellgrid.BasicCellGridHelper",
		},
		"gridvis/basiccellgrid/BasicCellGridItem": {
			title: "QUnit Tests for ui5.misc.util.gridvis.basiccellgrid.BasicCellGridItem",
		},
		"gridvis/dynamicgrid/DynamicGrid": {
			title: "QUnit Tests for ui5.misc.util.gridvis.dynamicgrid.DynamicGrid",
		},
		"gridvis/dynamicgrid/DynamicGridItem": {
			title: "QUnit Tests for ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem",
		},
		"gridvis/dynamicgrid/GridEngine": {
			title: "QUnit Tests for ui5.misc.util.gridvis.dynamicgrid.GridEngine",
		},
		"gridvis/dynamicgrid/GridEngine.behavior": {
			title: "QUnit Tests for ui5.misc.util.gridvis.dynamicgrid.GridEngine rule coverage",
		},
		"gridvis/dynamicgrid/GridEngine.fuzz": {
			title: "QUnit Fuzz Tests for ui5.misc.util.gridvis.dynamicgrid.GridEngine",
		},
		"gridvis/dynamicgrid/GridEngine.validation": {
			title: "QUnit Validation Tests for ui5.misc.util.gridvis.dynamicgrid.GridEngine",
		},
		"gridvis/library": {
			title: "QUnit Tests for ui5.misc.util.gridvis library registration",
		},
		"gridvis/cellgrid/CellGrid": {
			title: "QUnit Tests for ui5.misc.util.gridvis.cellgrid.CellGrid",
		},
		"gridvis/cellgrid/CellGridHelper": {
			title: "QUnit Tests for ui5.misc.util.gridvis.cellgrid.CellGridHelper",
		},
		"gridvis/cellgrid/CellGridItem": {
			title: "QUnit Tests for ui5.misc.util.gridvis.cellgrid.CellGridItem",
		},
		"gridvis/cellgrid/CellGridV4Binding": {
			title: "QUnit Tests for ui5.misc.util.gridvis.cellgrid V4 binding round-trip",
		},
		"gridvis/compartmentgrid/CompartmentGrid": {
			title: "QUnit Tests for ui5.misc.util.gridvis.compartmentgrid.CompartmentGrid",
		},
		"gridvis/compartmentgrid/CompartmentGridHelper": {
			title: "QUnit Tests for ui5.misc.util.gridvis.compartmentgrid.CompartmentGridHelper",
		},
		"gridvis/compartmentgrid/CompartmentGridItem": {
			title: "QUnit Tests for ui5.misc.util.gridvis.compartmentgrid.CompartmentGridItem",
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
		"stackvis/StackHelper": {
			title: "QUnit Tests for ui5.misc.util.stackvis.StackHelper",
		},
		"stackvis/StackShapeRegistry": {
			title: "QUnit Tests for ui5.misc.util.stackvis.StackShapeRegistry",
		},
		"stackvis/StackViews": {
			title: "QUnit Tests for ui5.misc.util.stackvis views",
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
