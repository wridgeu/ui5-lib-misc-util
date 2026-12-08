> [Docs](../README.md) › Architecture › UI5 Library Conventions

# UI5 Library Conventions

Architectural conventions used across `packages/lib` (`ui5.misc.util`).

---

## 1. Module Independence vs. `spatial` Family

- **Non-`spatial` utility modules** (`dialog`, `messaging`, `messageBoxSequencer`, `websocket`, `odata`, `focus`, `actions`, `scanner`, `barcode`, `feedback`) have **zero cross-module imports**. You can extract any one standalone ([Extraction Guide](../getting-started/extraction-guide.md)).
    - Within `odata`, `ODataV2ModelPromisifier` and `ODataV4ModelHelper` share `Parser`, `ParserOutput`, `SchemaValidationError`, and `runParser` through [`odata/Parse.ts`](../../packages/lib/src/odata/Parse.ts). As a result, V4 never loads V2 and the module exposes a single `SchemaValidationError` class.
- **`spatial/*` controls** (`cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, `stack`) share family-level files (`Accent.ts`, `CornerShape.ts`, `CSSGridTrack.ts`, `DropAction.ts`, `A11yHints.ts`, `GridDomUtils.ts`, `GridShellRender.ts`, `SpatialNavigation.ts`, `StateText.ts`, `TextAlign.ts`). They also share the `library.ts` type registrations and the library-root theme entry points.

---

## 2. Component-Scoped vs. Controller-Scoped Lifecycle

SAPUI5 caches AMD module factories for the entire page lifetime. In an FLP launchpad, switching apps destroys the component but preserves module-level closures. Therefore, **no module keeps mutable state at module scope**:

- **Component-scoped** (created in `Component.init()`, destroyed in `Component.exit()`): `DialogManager`, `MessageHandler`, `MessageBoxSequencer`, `WebSocketService`, `WebSocketActionRouter`, `ODataV2ModelPromisifier`, `ODataV4ModelHelper`, `AudioFeedback`, `BarcodeGenerator`.
- **Controller-scoped** (created in `onInit()`, destroyed in `onExit()`): `FocusHandler`, `ActionState`.

---

## 3. UI5 String Enums vs. Numeric Types

UI5 control metadata references enums by fully qualified dotted string (for example, `"ui5.misc.util.spatial.cellgrid.PlacementMode"`). Because `@ui5/ts-interface-generator` derives an import path from each property's FQN (`import PlacementMode from "ui5/misc/util/.../PlacementMode"`), every enum has its own module file:

- **String enums** (`StartCorner`, `PlacementMode`, `SwapMode`, `FillDirection`, `FillScope`, `Accent`, `CornerShape`, `DropAction`, `DebounceMode`, `StackOrientation`, `StackLabelMode`, `StackLimitMode`, `BarcodeEmptyBehavior`, `BarcodeErrorCode`, `ConfirmMode`, `ConfirmActionType`, `ConfirmHoldVariant`, `ConfirmMethod`):
    - The per-enum `.ts` file exports a **type-only string-literal union** (`type PlacementMode = "Strict" | "NearestFit"`), never a runtime TypeScript `enum`.
    - [`library.ts`](../../packages/lib/src/library.ts) defines the runtime plain object and attaches it to `thisLib.<Enum>` so XML `core:require` resolves it via the library namespace. It also calls `DataType.registerEnum("...", obj)` and lists the FQN in `Lib.init({ types: [...] })`.
    - Never `import` a string-enum file at runtime because UI5 treats type-only pseudo-modules as `undefined` at runtime. Compare with string literals (`=== "NearestFit"`).
- **Numeric enums (`Rotation`, `BarcodeRotation`)**:
    - Registered via `DataType.createType(..., { isValid: ... }, DataType.getType("int"))` accepting `0 | 90 | 180 | 270`. `library.ts` defines the runtime constant objects and attaches `thisLib.Rotation` / `thisLib.BarcodeRotation`; consumers import `Rotation` (TS `enum`) or `BarcodeRotation` (numeric-literal union) type-only.
- **String subtypes (`CSSGridTrack`, `StackShape`, `StackCarrier`, `BarcodeSymbology`, `BarcodeErrorCorrectionLevel`)**:
    - `CSSGridTrack` is registered via `DataType.createType("ui5.misc.util.spatial.CSSGridTrack", { isValid: ... }, DataType.getType("string"))` for validated CSS Grid track lists (`CellGrid` / `BasicCellGrid`). It replaces `sap.ui.layout.cssgrid.CSSGridTrack` so the library does not depend on `sap.ui.layout`.
    - `StackShape` is registered via `DataType.createType("ui5.misc.util.spatial.stack.StackShape", { isValid: ..., parseValue: ... }, DataType.getType("string"))`. As a result, `StackItem.shape` accepts built-in presets (`thisLib.StackShape`: `Box`, `OpenCrate`, `Cylinder`, `Sheet`) and custom consumer-registered shape names.
    - `StackCarrier` follows the same pattern for `StackViewBase.carrier` (`thisLib.StackCarrier`: `Pallet`, `Platform`, `None`, plus names registered via `registerStackCarrier`).
    - `BarcodeSymbology` registers built-in preset constants on `thisLib` and accepts any non-empty string (trimming whitespace and falling back to `"Code128"` in `parseValue`) so custom encoders and raw `bwip-js` `bcid` values pass validation.
    - `BarcodeErrorCorrectionLevel` registers `L`/`M`/`Q`/`H` constants on `thisLib` and validates `""` (encoder default) or `"L" | "M" | "Q" | "H"` case-insensitively (uppercased by `parseValue`).

---

## 4. Control Authoring & `.gen.d.ts` Interfaces

All UI5 controls (`CellGrid`, `BasicCellGrid`, `CompartmentGrid`, `DynamicGrid`, `StackViewBase`, `StackIsoView`, `StackElevationView`, `StackLayerView`, `ScannerInput`, `Barcode`, `ConfirmAction`) and their item elements use strict TypeScript. `@ui5/ts-interface-generator` generates their getter, setter, and event overloads into sibling `*.gen.d.ts` files:

- Regenerate with `npm run generate-interfaces -w packages/lib`.
- CI checks drift via `npm run verify:gen-interfaces -w packages/lib` (part of `npm run check`).
- We apply three upstream tooling patches via `patch-package` (see [`patches/README.md`](../../patches/README.md)). Two patches fix nested namespace type resolution (for which `ui5.misc.util.spatial.CSSGridTrack` has since replaced `sap.ui.layout.cssgrid.CSSGridTrack` in our controls) and event-parameter JSDoc propagation in `@ui5/ts-interface-generator`. The third forwards `compilerOptions.stripInternal` in `ui5-tooling-transpile+3.13.1`.

---

## 5. Theme CSS & OpenUI5 1.127 Baseline

- Themed controls (`spatial/*`, `barcode/Barcode`, `actions/ConfirmAction`) style their defaults using SAP theme CSS custom properties (`var(--sap*)`).
- OpenUI5 1.127 ships these variables natively on `:root` for the Horizon (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`) and Quartz (`sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`) theme families without any bootstrap flag (`data-sap-ui-xx-css-variables` was removed in 1.127).
- Each themed control ships LESS sources under its module `themes/base/` directory (for example, `src/spatial/<control>/themes/base/`, `src/barcode/themes/base/`, `src/actions/themes/base/`) and per-control HCB/HCW overrides under `themes/sap_horizon_{hcb,hcw}/`. The library-root entry points under `src/themes/{base,sap_horizon*,sap_fiori_3*}/library.source.less` aggregate them.
- All `spatial` controls share a single `state` CSS-class suffix contract documented in [`controls/contracts.md`](../controls/contracts.md#state-styling-contract).

---

## 6. No Return-Only Generics & Standard Schema

Library APIs never accept an unchecked return-only type parameter (`read<T>(path)` is a hidden `as T` cast). Callers either receive `unknown` / base UI5 types or pass a runtime witness:

- A UI5 class constructor for control lookups (for example, `getRootControl(Dialog)`).
- A `parse` step (either a [Standard Schema V1](https://github.com/standard-schema/standard-schema) validator or a plain parser function) for untyped I/O boundaries (`odata`, `websocket`).
- `@standard-schema/spec` is a types-only dependency (`import type` only, zero runtime bytes).
- Enforced by `npm run lint:generics` (`typescript/no-unnecessary-type-parameters`).
