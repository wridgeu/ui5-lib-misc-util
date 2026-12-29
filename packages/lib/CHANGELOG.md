# Changelog

## [0.1.3](https://github.com/wridgeu/ui5-lib-misc-util/compare/v0.1.2...v0.1.3) (2026-12-29)


### Bug Fixes

* harden UI5 control lifecycles, grid placement and shipped types ([#7](https://github.com/wridgeu/ui5-lib-misc-util/issues/7)) ([2db7f72](https://github.com/wridgeu/ui5-lib-misc-util/commit/2db7f72ec01ff2af954f1bc9b2658590cc7c04dd))

## [0.1.2](https://github.com/wridgeu/ui5-lib-misc-util/compare/v0.1.1...v0.1.2) (2026-12-28)


### Miscellaneous

* **release:** publish 0.1.2 with npmx.dev badge ([da23bcd](https://github.com/wridgeu/ui5-lib-misc-util/commit/da23bcdd10cefab4840f47d2da10bcb771f86258))

## [0.1.1](https://github.com/wridgeu/ui5-lib-misc-util/compare/v0.1.0...v0.1.1) (2026-12-28)


### Bug Fixes

* **ci:** ignore release-please changelog in oxfmt and link it from READMEs ([db0f7c1](https://github.com/wridgeu/ui5-lib-misc-util/commit/db0f7c1890b6cd1ce2936f7b4f243b4cf48ba0fa))

## 0.1.0 (2026-12-28)

Initial public release of `ui5-lib-misc-util` (`ui5.misc.util`) for OpenUI5 1.127+.

### Included Modules

* **actions:** derived action availability (`ActionState`), optional `StateMachine`, and `ConfirmAction` (Slide/Hold) control
* **barcode:** headless `BarcodeGenerator` (SVG, Base64 PNG, Canvas, Blob), pluggable `BarcodeEncoder` / `BwipJsEncoder`, and `Barcode` control
* **dialog:** component-scoped `Dialog` / `Popover` / `ResponsivePopover` lifecycle, caching, deferred events, and inline content mode
* **event:** cancellable one-shot rendering, browser, and keyboard delegates (`addEventDelegateOnce`)
* **feedback:** headless Web Audio API operator feedback (`AudioFeedback`) with synthesized warehouse earcons and `AudioBuffer` playback
* **focus:** controller-scoped focus queueing, post-render deferral, and explicit delay (`FocusHandler`)
* **messageBoxSequencer:** FIFO queue around `sap.m.MessageBox`
* **messaging:** `Toast` / `Box` / `Popover` facade, HTTP error categorization, and OData V2/V4 `MessageProcessor` routing
* **odata:** promise-based `ODataV2ModelPromisifier` and `ODataV4ModelHelper` with optional Standard Schema `parse`
* **scanner:** `ScannerInput` (`sap.m.InputBase` subclass) and composable parser utilities
* **websocket:** layered WebSocket transport (`WebSocketService`, exponential-backoff reconnection, PCP headers) and opt-in `WebSocketActionRouter`

### Included `spatial` Controls

* **CellGrid & BasicCellGrid:** CSS-Grid placement controls with spans, rotation (0/90/180/270), drag-and-drop, swap-displacement, `NearestFit`, nesting, and resize
* **CompartmentGrid:** multi-compartment handling units (totes, divided bins) with `startCorner` and click/programmatic selection
* **DynamicGrid:** backend-emitted grid topology with Adaptive Track Redistribution via `GridEngine`
* **spatial/stack (`StackIsoView`, `StackElevationView`, `StackLayerView`, `StackViewBase`):** composable 2D/3D palletization and stacking views with synced selection, layer focus, and accessibility
