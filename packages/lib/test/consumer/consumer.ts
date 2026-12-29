import type Barcode from "ui5/misc/util/barcode/Barcode";
export type { $BarcodeSettings, Barcode$RenderedEvent } from "ui5/misc/util/barcode/Barcode";
import * as library from "ui5/misc/util/library";
import type DialogManager from "ui5/misc/util/dialog/DialogManager";
import type View from "sap/ui/core/mvc/View";
import type Item from "sap/ui/core/Item";
import type Control from "sap/ui/core/Control";
import addEventDelegateOnce, {
	type ControlDelegateMethod,
	type ElementDelegateMethod,
	type DelegateHandler,
} from "ui5/misc/util/event/addEventDelegateOnce";

// Consumers can use every enum from the default namespace as a named export.
const enums: typeof library.default = library;
export const topLeft: "TopLeft" = enums.StartCorner.TopLeft;
export const quarter: 90 = enums.Rotation.Quarter;

// Prove these modules resolve before checking that particular names are absent.
export type { default as Encoder } from "ui5/misc/util/barcode/BwipJsEncoder";
export type { default as FocusHandler } from "ui5/misc/util/focus/FocusHandler";
export type { MarkedEvent } from "ui5/misc/util/spatial/GridDomUtils";
// @ts-expect-error Local helpers in default-class modules are not AMD exports.
export { themeBarColor } from "ui5/misc/util/barcode/Barcode";
// @ts-expect-error The same boundary applies to internal parsing helpers.
export { rgbChannels } from "ui5/misc/util/barcode/BwipJsEncoder";
// @ts-expect-error A private helper used by a public class stays local.
export { readInputValue } from "ui5/misc/util/focus/FocusHandler";
// @ts-expect-error Private helpers must not become ambient module exports.
export { parseTracks } from "ui5/misc/util/spatial/GridDomUtils";
// @ts-expect-error This parser is also private.
export { parsePx } from "ui5/misc/util/spatial/GridDomUtils";
// @ts-expect-error Only the event type is needed in the public signatures.
export type { KeyedDomItem } from "ui5/misc/util/spatial/GridDomUtils";
// @ts-expect-error The entire internal animation module must be absent.
export * as InternalAnimation from "ui5/misc/util/spatial/cellgrid/FlipAnimator";

export function afterNextRender<T extends Control>(control: T, fn: DelegateHandler<T>): () => void {
	const method: ControlDelegateMethod = "onAfterRendering";
	return addEventDelegateOnce(control, method, fn);
}

declare const item: Item;
declare const barcode: Barcode;
declare const mixed: Item | Barcode;
const value: string = barcode.getValue();
barcode.setValue(value);
// @ts-expect-error Generated UI5 accessors must retain their property type.
barcode.setValue(42);
const cancel = addEventDelegateOnce(barcode, "onAfterRendering", function (event) {
	this.getValue();
	event.preventDefault();
	// @ts-expect-error The receiver must retain its concrete type.
	this.notARealMethod();
});
cancel();
const keyMethod: ElementDelegateMethod = "onsapenter";
addEventDelegateOnce(item, keyMethod, function () {
	this.getKey();
});
// @ts-expect-error A non-control cannot receive rendering hooks.
addEventDelegateOnce(item, "onAfterRendering", () => {});
// @ts-expect-error Narrow the target to a control first.
addEventDelegateOnce(mixed, "onBeforeRendering", () => {});
// @ts-expect-error Use attachEventOnce for named UI5 events.
addEventDelegateOnce(barcode, "onChange", () => {});

declare const dialogs: DialogManager;
declare const owner: View;

barcode.exportBlob({ mimeType: "image/png" });
const handle = dialogs.open({ id: "test", owner, fragmentName: "Test" });
handle.close();
// @ts-expect-error The emitted options type must survive declaration generation.
barcode.exportBlob(42);
// @ts-expect-error The dialog settings must not degrade to any.
dialogs.open(42);
// @ts-expect-error A concrete DialogHandle must be returned.
handle.notARealMethod();
