# `ui5/misc/util/library`

Source: [`packages/lib/src/library.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/library.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/library)

```ts
import thisLib, {
	Accent,
	BarcodeEmptyBehavior,
	BarcodeErrorCode,
	BarcodeErrorCorrectionLevel,
	BarcodeRotation,
	BarcodeSymbology,
	/* ... */
} from "ui5/misc/util/library";
```

#### `thisLib` (const, default export, @since 0.1.0)

Initialized `ui5.misc.util` library namespace returned by `Lib.init`.

```ts
declare const thisLib: LibraryNamespace;
```

#### `Accent` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.Accent`.

```ts
declare const Accent: { readonly Grey: "Grey"; readonly Blue: "Blue"; readonly Red: "Red"; readonly White: "White"; readonly None: "None"; };
```

#### `BarcodeEmptyBehavior` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.barcode.BarcodeEmptyBehavior`.

```ts
declare const BarcodeEmptyBehavior: { readonly Placeholder: "Placeholder"; readonly Collapse: "Collapse"; };
```

#### `BarcodeErrorCode` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.barcode.BarcodeErrorCode`.

```ts
declare const BarcodeErrorCode: { readonly EMPTY_VALUE: "EMPTY_VALUE"; readonly UNSUPPORTED_SYMBOLOGY: "UNSUPPORTED_SYMBOLOGY"; readonly ENCODING_FAILED: "ENCODING_FAILED"; readonly ENCODER_LOAD_FAILED: "ENCODER_LOAD_FAILED"; readonly GENERATOR_DESTROYED: "GENERATOR_DESTROYED"; };
```

#### `BarcodeErrorCorrectionLevel` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.barcode.BarcodeErrorCorrectionLevel`.

```ts
declare const BarcodeErrorCorrectionLevel: { readonly L: "L"; readonly M: "M"; readonly Q: "Q"; readonly H: "H"; };
```

#### `BarcodeRotation` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.barcode.BarcodeRotation`.

```ts
declare const BarcodeRotation: { readonly None: 0; readonly Quarter: 90; readonly Half: 180; readonly ThreeQuarter: 270; };
```

#### `BarcodeSymbology` (const, named export, @since 0.1.0)

Built-in symbology preset constants for `ui5.misc.util.barcode.BarcodeSymbology`.

```ts
declare const BarcodeSymbology: { readonly QR: "QR"; readonly GS1_QR: "GS1_QR"; readonly DataMatrix: "DataMatrix"; readonly GS1_DataMatrix: "GS1_DataMatrix"; readonly GS1_128: "GS1_128"; readonly SSCC18: "SSCC18"; readonly Code128: "Code128"; readonly Code39: "Code39"; readonly EAN13: "EAN13"; readonly EAN8: "EAN8"; readonly UPCA: "UPCA"; readonly ITF14: "ITF14"; readonly PDF417: "PDF417"; readonly Aztec: "Aztec"; };
```

#### `ConfirmActionType` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.actions.ConfirmActionType`.

```ts
declare const ConfirmActionType: { readonly Default: "Default"; readonly Emphasized: "Emphasized"; readonly Accept: "Accept"; readonly Reject: "Reject"; readonly Attention: "Attention"; };
```

#### `ConfirmHoldVariant` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.actions.ConfirmHoldVariant`.

```ts
declare const ConfirmHoldVariant: { readonly Bar: "Bar"; readonly CircleFill: "CircleFill"; readonly CircleRing: "CircleRing"; };
```

#### `ConfirmMethod` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.actions.ConfirmMethod`.

```ts
declare const ConfirmMethod: { readonly Slide: "slide"; readonly Hold: "hold"; readonly Keyboard: "keyboard"; readonly Tap: "tap"; };
```

#### `ConfirmMode` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.actions.ConfirmMode`.

```ts
declare const ConfirmMode: { readonly Slide: "Slide"; readonly Hold: "Hold"; };
```

#### `CornerShape` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.CornerShape`.

```ts
declare const CornerShape: { readonly Rounded: "Rounded"; readonly Sharp: "Sharp"; };
```

#### `DebounceMode` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.scanner.DebounceMode`.

```ts
declare const DebounceMode: { readonly Trailing: "Trailing"; readonly Leading: "Leading"; readonly Dedupe: "Dedupe"; };
```

#### `DropAction` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.DropAction`.

```ts
declare const DropAction: { readonly Move: "Move"; readonly Swap: "Swap"; readonly Nest: "Nest"; readonly Unnest: "Unnest"; readonly Blocked: "Blocked"; };
```

#### `FillDirection` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.dynamicgrid.FillDirection`.

```ts
declare const FillDirection: { readonly Row: "Row"; readonly Column: "Column"; readonly None: "None"; };
```

#### `FillScope` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.dynamicgrid.FillScope`.

```ts
declare const FillScope: { readonly All: "All"; readonly Neighbors: "Neighbors"; };
```

#### `LibraryNamespace` (interface, named export, type-only import, @since 0.1.0)

Global namespace shape returned by `ui5/misc/util/library` (`Lib.init`).

Members: `StartCorner: { readonly TopLeft: "TopLeft"; readonly TopRight: "TopRight"; readonly BottomLeft: "BottomLeft"; readonly BottomRight: "BottomRight"; }`, `Rotation: { readonly None: 0; readonly Quarter: 90; readonly Half: 180; readonly ThreeQuarter: 270; }`, `PlacementMode: { readonly Strict: "Strict"; readonly NearestFit: "NearestFit"; }`, `SwapMode: { readonly None: "None"; readonly Single: "Single"; readonly Multi: "Multi"; }`, `FillDirection: { readonly Row: "Row"; readonly Column: "Column"; readonly None: "None"; }`, `FillScope: { readonly All: "All"; readonly Neighbors: "Neighbors"; }`, `Accent: { readonly Grey: "Grey"; readonly Blue: "Blue"; readonly Red: "Red"; readonly White: "White"; readonly None: "None"; }`, `CornerShape: { readonly Rounded: "Rounded"; readonly Sharp: "Sharp"; }`, `DropAction: { readonly Move: "Move"; readonly Swap: "Swap"; readonly Nest: "Nest"; readonly Unnest: "Unnest"; readonly Blocked: "Blocked"; }`, `DebounceMode: { readonly Trailing: "Trailing"; readonly Leading: "Leading"; readonly Dedupe: "Dedupe"; }`, `StackOrientation: { readonly Front: "Front"; readonly Right: "Right"; readonly Back: "Back"; readonly Left: "Left"; }`, `StackCarrier: { readonly Pallet: "Pallet"; readonly Platform: "Platform"; readonly None: "None"; }`, `StackLabelMode: { readonly Auto: "Auto"; readonly Always: "Always"; readonly Never: "Never"; }`, `StackLimitMode: { readonly Load: "Load"; readonly Total: "Total"; }`, `StackShape: { readonly Box: "Box"; readonly OpenCrate: "OpenCrate"; readonly Cylinder: "Cylinder"; readonly Sheet: "Sheet"; }`, `BarcodeSymbology: { readonly QR: "QR"; readonly GS1_QR: "GS1_QR"; readonly DataMatrix: "DataMatrix"; readonly GS1_DataMatrix: "GS1_DataMatrix"; readonly GS1_128: "GS1_128"; readonly SSCC18: "SSCC18"; readonly Code128: "Code128"; readonly Code39: "Code39"; readonly EAN13: "EAN13"; readonly EAN8: "EAN8"; readonly UPCA: "UPCA"; readonly ITF14: "ITF14"; readonly PDF417: "PDF417"; readonly Aztec: "Aztec"; }`, `BarcodeEmptyBehavior: { readonly Placeholder: "Placeholder"; readonly Collapse: "Collapse"; }`, `BarcodeRotation: { readonly None: 0; readonly Quarter: 90; readonly Half: 180; readonly ThreeQuarter: 270; }`, `BarcodeErrorCode: { readonly EMPTY_VALUE: "EMPTY_VALUE"; readonly UNSUPPORTED_SYMBOLOGY: "UNSUPPORTED_SYMBOLOGY"; readonly ENCODING_FAILED: "ENCODING_FAILED"; readonly ENCODER_LOAD_FAILED: "ENCODER_LOAD_FAILED"; readonly GENERATOR_DESTROYED: "GENERATOR_DESTROYED"; }`, `BarcodeErrorCorrectionLevel: { readonly L: "L"; readonly M: "M"; readonly Q: "Q"; readonly H: "H"; }`, `ConfirmMode: { readonly Slide: "Slide"; readonly Hold: "Hold"; }`, `ConfirmActionType: { readonly Default: "Default"; readonly Emphasized: "Emphasized"; readonly Accept: "Accept"; readonly Reject: "Reject"; readonly Attention: "Attention"; }`, `ConfirmHoldVariant: { readonly Bar: "Bar"; readonly CircleFill: "CircleFill"; readonly CircleRing: "CircleRing"; }`, `ConfirmMethod: { readonly Slide: "slide"; readonly Hold: "hold"; readonly Keyboard: "keyboard"; readonly Tap: "tap"; }`

#### `PlacementMode` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.cellgrid.PlacementMode`.

```ts
declare const PlacementMode: { readonly Strict: "Strict"; readonly NearestFit: "NearestFit"; };
```

#### `Rotation` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.cellgrid.Rotation`.

```ts
declare const Rotation: { readonly None: 0; readonly Quarter: 90; readonly Half: 180; readonly ThreeQuarter: 270; };
```

#### `StackCarrier` (const, named export, @since 0.1.0)

Built-in carrier constants for `ui5.misc.util.spatial.stack.StackCarrier`.

```ts
declare const StackCarrier: { readonly Pallet: "Pallet"; readonly Platform: "Platform"; readonly None: "None"; };
```

#### `StackLabelMode` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.stack.StackLabelMode`.

```ts
declare const StackLabelMode: { readonly Auto: "Auto"; readonly Always: "Always"; readonly Never: "Never"; };
```

#### `StackLimitMode` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.stack.StackLimitMode`.

```ts
declare const StackLimitMode: { readonly Load: "Load"; readonly Total: "Total"; };
```

#### `StackOrientation` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.stack.StackOrientation`.

```ts
declare const StackOrientation: { readonly Front: "Front"; readonly Right: "Right"; readonly Back: "Back"; readonly Left: "Left"; };
```

#### `StackShape` (const, named export, @since 0.1.0)

Built-in shape preset constants for `ui5.misc.util.spatial.stack.StackShape`.

```ts
declare const StackShape: { readonly Box: "Box"; readonly OpenCrate: "OpenCrate"; readonly Cylinder: "Cylinder"; readonly Sheet: "Sheet"; };
```

#### `StartCorner` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.compartmentgrid.StartCorner`.

```ts
declare const StartCorner: { readonly TopLeft: "TopLeft"; readonly TopRight: "TopRight"; readonly BottomLeft: "BottomLeft"; readonly BottomRight: "BottomRight"; };
```

#### `SwapMode` (const, named export, @since 0.1.0)

Runtime enum values for `ui5.misc.util.spatial.cellgrid.SwapMode`.

```ts
declare const SwapMode: { readonly None: "None"; readonly Single: "Single"; readonly Multi: "Multi"; };
```
