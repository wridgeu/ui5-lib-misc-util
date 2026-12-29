# `ui5/misc/util/scanner/ScannerInput`

Source: [`packages/lib/src/scanner/ScannerInput.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/scanner/ScannerInput.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/scanner/ScannerInput)

```ts
import ScannerInput, {
	type ScannerInputParser
} from "ui5/misc/util/scanner/ScannerInput";
```

#### `ScannerInput` (control, default export, @since 0.1.0)

`sap.m.InputBase` subclass that converts the "Enter" gesture (whether from a barcode scanner injecting keypresses or a manual keystroke) into a `submit` event, with an optional synchronous `parser` hook for normalizing the scanned value before it fires.

Extends: `sap.m.InputBase` → `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `type: sap.m.InputType = "Text"`, `autocomplete: boolean = false`, `clearOnSubmit: boolean = false`, `parser: function = null`, `inputMode: string = ""`, `cancelOnParseError: boolean = false`, `debounceMs: int = 0`, `debounceMode: ui5.misc.util.scanner.DebounceMode = "Leading"`

Events: `submit({ value: string, rawValue: string })`, `parserError({ rawValue: string, error: any })` (cancelable synchronously with `preventDefault()`)

Constructor: `new ScannerInput(idOrSettings?: string | $ScannerInputSettings | undefined): ScannerInput`

Constructor: `new ScannerInput(id?: string | undefined, settings?: $ScannerInputSettings | undefined): ScannerInput`

Methods:

- `protected parse(rawValue: string): string` — Subclass hook. Default pass-through. Override in a subclass to provide a domain-specific parse that does not need to live on the view. Subclasses must also declare `static readonly renderer = ScannerInputRenderer;` so UI5 does not look up a non-existent subclass renderer.
- `onkeyup(event: JQuery.Event): void` — Allows the next Enter press to submit a scan after a held key is released.
- `onfocusout(event: JQuery.Event): void` — Clears the held Enter state before UI5 processes the focus change.

#### `ScannerInputParser` (type, named export, type-only import, @since 0.1.0)

Canonical signature for the `parser` property. The `@ui5/ts-interface-generator` emits `Function | null` from the `type: "function"` metadata and cannot refine it further, so consumers should type-check assignments with `satisfies`, e.g. `scanner.setParser(fn satisfies ScannerInputParser)`.

```ts
type ScannerInputParser = (rawValue: string) => string;
```
