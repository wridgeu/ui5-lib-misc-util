import type Barcode from "ui5/misc/util/barcode/Barcode";
import type DialogManager from "ui5/misc/util/dialog/DialogManager";
import type View from "sap/ui/core/mvc/View";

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
