import Barcode from "ui5/misc/util/barcode/Barcode";
export type { $BarcodeSettings, Barcode$RenderedEvent } from "ui5/misc/util/barcode/Barcode";
import library, * as enums from "ui5/misc/util/library";
import type DialogManager from "ui5/misc/util/dialog/DialogManager";
import ScannerInputRenderer from "ui5/misc/util/scanner/ScannerInputRenderer";
import StackIsoViewRenderer from "ui5/misc/util/spatial/stack/StackIsoViewRenderer";
import type StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import type RenderManager from "sap/ui/core/RenderManager";
import type View from "sap/ui/core/mvc/View";
import type Item from "sap/ui/core/Item";
import type Control from "sap/ui/core/Control";
import addEventDelegateOnce, {
	type ControlDelegateMethod,
	type ElementDelegateMethod,
	type DelegateHandler,
} from "ui5/misc/util/event/addEventDelegateOnce";

// Both import styles must expose the same enum keys and literal types.
const named: typeof library = enums;
const namespace: Omit<typeof enums, "default"> = library;
export const topLeft: "TopLeft" = named.StartCorner.TopLeft;
export const quarter: 90 = namespace.Rotation.Quarter;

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
const barcode = new Barcode({ value: "A", symbology: "Code128" });
declare const mixed: Item | Barcode;
const value: string = barcode.getValue();
barcode.setValue(value);
barcode.setSymbology(named.BarcodeSymbology.QR);
barcode.setSymbology("GS1_128").setSymbology("custom-format");
// @ts-expect-error Generated UI5 accessors must retain their property type.
barcode.setValue(42);
barcode.attachRendered((event) => {
	const encoderId = event.getParameters().encoderId;
	encoderId?.toUpperCase();
	// @ts-expect-error The generated event parameter is a string when present.
	encoderId?.toFixed();
});

const onPress = () => barcode.getValue();
barcode.attachEvent("press", { id: 1 }, onPress, barcode).detachEvent("press", onPress, barcode);
barcode.attachEvent("press", onPress).detachEvent("press", onPress);
// @ts-expect-error Attaching with data still requires a callback.
barcode.attachEvent("press", { id: 1 });
// @ts-expect-error Removing a listener requires the original callback.
barcode.detachEvent("press", 42);

declare const rm: RenderManager;
declare const stack: StackIsoView;
stack.setOrientation("Front");
// @ts-expect-error Stack views only accept a supported side.
stack.setOrientation("Top");
StackIsoViewRenderer.renderHeader(rm, stack);
// @ts-expect-error The inherited hook accepts stack views only.
StackIsoViewRenderer.renderHeader(rm, barcode);
export const overlay = StackIsoViewRenderer.renderOverlay;
export const writeInput = ScannerInputRenderer.writeInnerAttributes;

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
