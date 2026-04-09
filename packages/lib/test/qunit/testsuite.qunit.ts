sap.ui.define([], () => {
	"use strict";

	return {
		name: "QUnit test suite for ui5.misc.util",
		defaults: {
			page: "ui5://test-resources/ui5/misc/util/qunit/Test.qunit.html?testsuite={suite}&test={name}",
			qunit: {
				version: 2,
			},
			sinon: {
				version: 4,
			},
			ui5: {
				theme: "sap_horizon",
			},
		},
		tests: {
			"dialog/DialogControllerExtension": {
				title: "QUnit tests for ui5.misc.util - DialogControllerExtension",
			},
			"dialog/AbstractDialogController": {
				title: "QUnit tests for ui5.misc.util - AbstractDialogController",
			},
			"dialog/DialogProvider": {
				title: "QUnit tests for ui5.misc.util - DialogProvider",
			},
			"dialog/DialogManager": {
				title: "QUnit tests for ui5.misc.util - DialogManager",
			},
			"messaging/MessageHandler": {
				title: "QUnit tests for ui5.misc.util - MessageHandler",
			},
			"messageBoxSequencer/MessageBoxSequencer": {
				title: "QUnit tests for ui5.misc.util - MessageBoxSequencer",
			},
			"websocket/RetryStrategy": {
				title: "QUnit tests for ui5.misc.util - RetryStrategy",
			},
			"websocket/WebSocketService": {
				title: "QUnit tests for ui5.misc.util - WebSocketService",
			},
			"odata/ODataV2ModelPromisifier": {
				title: "QUnit tests for ui5.misc.util - ODataV2ModelPromisifier",
			},
			"focus/FocusHandler": {
				title: "QUnit tests for ui5.misc.util - FocusHandler",
			},
			"gridvis/tablar/TablarGridHelper": {
				title: "QUnit tests for ui5.misc.util - TablarGridHelper",
			},
			"gridvis/tablar/TablarItem": {
				title: "QUnit tests for ui5.misc.util - TablarItem",
			},
			"gridvis/tablar/Tablar": {
				title: "QUnit tests for ui5.misc.util - Tablar",
			},
			"gridvis/binvis/BinVisSegment": {
				title: "QUnit tests for ui5.misc.util - BinVisSegment",
			},
			"gridvis/binvis/BinVis": {
				title: "QUnit tests for ui5.misc.util - BinVis",
			},
		},
	};
});
