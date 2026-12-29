# `ui5/misc/util/actions/ConfirmAction`

Source: [`packages/lib/src/actions/ConfirmAction.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/actions/ConfirmAction.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/actions/ConfirmAction)

```ts
import ConfirmAction, {
	type ConfirmMethod
} from "ui5/misc/util/actions/ConfirmAction";
```

#### `ConfirmAction` (control, default export, @since 0.1.0)

Slide-to-confirm and hold-to-confirm action control for irreversible warehouse and touch workflows (for example, Close HU, Confirm Zero Stock, Post Goods Issue, or Cancel Warehouse Task) without a modal confirmation dialog.

Extends: `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `text: string = ""`, `mode: ui5.misc.util.actions.ConfirmMode = "Slide"`, `type: ui5.misc.util.actions.ConfirmActionType = "Default"`, `icon: sap.ui.core.URI = ""`, `enabled: boolean = true`, `disabledReason: string = ""`, `holdVariant: ui5.misc.util.actions.ConfirmHoldVariant = "Bar"`, `holdDurationMs: int = 800`, `armedText: string = ""`, `width: sap.ui.core.CSSSize = ""`

Associations: `ariaLabelledBy: sap.ui.core.Control` (0..n), `ariaDescribedBy: sap.ui.core.Control` (0..n)

Events: `confirm({ method: ui5.misc.util.actions.ConfirmMethod })`, `blockedPress({ reason: string })`

Constructor: `new ConfirmAction(idOrSettings?: string | $ConfirmActionSettings | undefined): ConfirmAction`

Constructor: `new ConfirmAction(id?: string | undefined, settings?: $ConfirmActionSettings | undefined): ConfirmAction`

Methods:

- `setBusy(busy: boolean): this` — Sets `busy`, aborts any active gesture or armed state while busy (preserving committed visuals during the confirmation pulse until `setBusy(false)`), and syncs the live DOM busy class and `aria-busy` attribute (since `Control.setBusy` suppresses invalidation).
- `getIdForLabel(): string` — Implements `sap.ui.core.ILabelable`: returns the ID of the interactive track element for `<Label labelFor="...">`.
- `hasLabelableHTMLElement(): boolean` — Implements `sap.ui.core.ILabelable`: returns `false` because the track is a `<div role="button">` (not an HTML5 labelable element); external labels are wired via `aria-labelledby`.
- `getFormDoNotAdjustWidth(): boolean` — Implements `sap.ui.core.IFormContent`: circular and icon-only `Hold` buttons opt out of the form's automatic `width: 100%`.

#### `ConfirmMethod` (enum, named export, type-only import, @since 0.1.0)

How the operator completed confirmation (emitted as the `method` parameter of `ConfirmAction`'s `confirm` event).

Re-exported from [`ui5/misc/util/actions/ConfirmMethod`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/actions/ConfirmMethod.md).

Use `lib.ConfirmMethod` at runtime with `import lib from "ui5/misc/util/library";`.
