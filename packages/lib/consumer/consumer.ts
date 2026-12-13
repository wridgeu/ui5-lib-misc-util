import type Barcode from "ui5/misc/util/barcode/Barcode";
import type DialogManager from "ui5/misc/util/dialog/DialogManager";
import type View from "sap/ui/core/mvc/View";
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
// @ts-expect-error Animation constants are not runtime exports.
export { SWAP_ANIMATION_DURATION_MS } from "ui5/misc/util/spatial/cellgrid/FlipAnimator";

declare const barcode: Barcode;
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
