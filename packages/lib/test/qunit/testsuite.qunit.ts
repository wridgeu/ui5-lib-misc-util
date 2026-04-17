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
		"dialog/AbstractDialogController": {
			title: "QUnit Tests for ui5.misc.util.dialog.AbstractDialogController",
		},
		"dialog/DialogManager": {
			title: "QUnit Tests for ui5.misc.util.dialog.DialogManager",
		},
		"dialog/DialogProvider": {
			title: "QUnit Tests for ui5.misc.util.dialog.DialogProvider",
		},
		"focus/FocusHandler": {
			title: "QUnit Tests for ui5.misc.util.focus.FocusHandler",
		},
		"gridvis/binvis/BinVis": {
			title: "QUnit Tests for ui5.misc.util.gridvis.binvis.BinVis",
		},
		"gridvis/binvis/BinVisSegment": {
			title: "QUnit Tests for ui5.misc.util.gridvis.binvis.BinVisSegment",
		},
		"gridvis/basictablar/BasicTablar": {
			title: "QUnit Tests for ui5.misc.util.gridvis.basictablar.BasicTablar",
		},
		"gridvis/basictablar/BasicTablarGridHelper": {
			title: "QUnit Tests for ui5.misc.util.gridvis.basictablar.BasicTablarGridHelper",
		},
		"gridvis/basictablar/BasicTablarItem": {
			title: "QUnit Tests for ui5.misc.util.gridvis.basictablar.BasicTablarItem",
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
		"gridvis/dynamicgrid/GridEngine.fuzz": {
			title: "QUnit Fuzz Tests for ui5.misc.util.gridvis.dynamicgrid.GridEngine",
		},
		"gridvis/tablar/Tablar": {
			title: "QUnit Tests for ui5.misc.util.gridvis.tablar.Tablar",
		},
		"gridvis/tablar/TablarGridHelper": {
			title: "QUnit Tests for ui5.misc.util.gridvis.tablar.TablarGridHelper",
		},
		"gridvis/tablar/TablarItem": {
			title: "QUnit Tests for ui5.misc.util.gridvis.tablar.TablarItem",
		},
		"gridvis/tote/Tote": {
			title: "QUnit Tests for ui5.misc.util.gridvis.tote.Tote",
		},
		"gridvis/tote/ToteGridHelper": {
			title: "QUnit Tests for ui5.misc.util.gridvis.tote.ToteGridHelper",
		},
		"gridvis/tote/ToteSegment": {
			title: "QUnit Tests for ui5.misc.util.gridvis.tote.ToteSegment",
		},
		"messageBoxSequencer/MessageBoxSequencer": {
			title: "QUnit Tests for ui5.misc.util.messageBoxSequencer.MessageBoxSequencer",
		},
		"messaging/MessageHandler": {
			title: "QUnit Tests for ui5.misc.util.messaging.MessageHandler",
		},
		"odata/ODataV2ModelPromisifier": {
			title: "QUnit Tests for ui5.misc.util.odata.ODataV2ModelPromisifier",
		},
		"websocket/RetryStrategy": {
			title: "QUnit Tests for ui5.misc.util.websocket.RetryStrategy",
		},
		"websocket/WebSocketService": {
			title: "QUnit Tests for ui5.misc.util.websocket.WebSocketService",
		},
	},
};
