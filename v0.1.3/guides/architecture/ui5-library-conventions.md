# UI5 Library Conventions

Architectural conventions used across `packages/lib` (`ui5.misc.util`).

---

## 1. Module Independence vs. `spatial` Family

- Most utilities can be copied independently. `focus/FocusHandler.ts` imports `event/addEventDelegateOnce.ts`, so copy both directories when extracting `focus`. The `event` utility works on its own. See the [extraction guide](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/extraction-guide.md).
    - Within `odata`, `ODataV2ModelPromisifier` and `ODataV4ModelHelper` share `Parser`, `ParserOutput`, `SchemaValidationError`, and `runParser` through [`odata/Parse.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/odata/Parse.ts). As a result, V4 never loads V2 and the module exposes a single `SchemaValidationError` class.
- **`spatial/*` controls** (`cellgrid`, `basiccellgrid`, `compartmentgrid`, `dynamicgrid`, `stack`) share family-level files (`Accent.ts`, `CornerShape.ts`, `CSSGridTrack.ts`, `DropAction.ts`, `A11yHints.ts`, `GridDomUtils.ts`, `GridDragDrop.ts`, `GridGeometry.ts`, `GridShellRender.ts`, `SpatialNavigation.ts`, `StateText.ts`, `TextAlign.ts`). They also share the `library.ts` type registrations and the library-root theme entry points.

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
    - [`library.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/library.ts) defines the runtime plain object and attaches it to `thisLib.<Enum>` so XML `core:require` resolves it via the library namespace. It also calls `DataType.registerEnum("...", obj)` and lists the FQN in `Lib.init({ types: [...] })`.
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
- Our [interface generator patch](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/patches/README.md) handles event parameter JSDoc propagation.
- UI5 builds JavaScript and themes. TypeScript emits declarations and maps directly from the packaged sources. The package index exposes the public UI5 module names through private `#types/*` aliases.

---

## 5. Theme CSS & OpenUI5 1.127 Baseline

- Themed controls (`spatial/*`, `barcode/Barcode`, `actions/ConfirmAction`) style their defaults using SAP theme CSS custom properties (`var(--sap*)`).
- OpenUI5 1.127 ships these variables natively on `:root` for the Horizon (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`) and Quartz (`sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`) theme families without any bootstrap flag (`data-sap-ui-xx-css-variables` was removed in 1.127).
- Each themed control ships LESS sources under its module `themes/base/` directory (for example, `src/spatial/<control>/themes/base/`, `src/barcode/themes/base/`, `src/actions/themes/base/`) and per-control HCB/HCW overrides under `themes/sap_horizon_{hcb,hcw}/`. The library-root entry points under `src/themes/{base,sap_horizon*,sap_fiori_3*}/library.source.less` aggregate them.
- All `spatial` controls share a single `state` CSS-class suffix contract documented in [`controls/contracts.md`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#state-styling-contract).

---

## 6. No Return-Only Generics & Standard Schema

Library APIs never accept an unchecked return-only type parameter (`read<T>(path)` is a hidden `as T` cast). Callers either receive `unknown` / base UI5 types or pass a runtime witness:

- A UI5 class constructor for control lookups (for example, `getRootControl(Dialog)`).
- A `parse` step (either a [Standard Schema V1](https://github.com/standard-schema/standard-schema) validator or a plain parser function) for untyped I/O boundaries (`odata`, `websocket`).
- `@standard-schema/spec` is a types-only dependency (`import type` only, zero runtime bytes).
- Enforced by `npm run lint:generics` (`typescript/no-unnecessary-type-parameters`).

---

## 7. TypeScript Tooling

The root `typescript` dependency provides both the TypeScript 7.1 CLI and the JavaScript compiler API. UI5 builds the JavaScript. TypeScript checks the sources and emits declarations and declaration maps. The UI5 interface generator and linter manage their own compiler dependencies.

Use `ts` for syntax tree operations and `tsc` for compiler types in JavaScript tooling. The JSDoc import is type-only. Import runtime values such as `SymbolFlags` separately from `typescript/sync`.

```js
import * as ts from "typescript/ast";

/** @import * as tsc from "typescript/sync" */

/** @param {tsc.Symbol} symbol */
function isClassSymbol(symbol) {
	return symbol.declarations.some((decl) => {
		const node = decl.resolve();
		return node !== undefined && ts.isClassDeclaration(node);
	});
}
```

The [API extractor](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/scripts/docs/extract-api.mjs) gets the checker from `program.getProject().checker`. Resolve a declaration handle before inspecting its syntax. The API and Markdown checks share [one analysis](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/scripts/docs/api-analysis.mjs) of the same program. The extractor and Vue site share [one API model](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/scripts/docs/api-model.ts). Keeping the model in a `.ts` file lets TypeScript check it even with `skipLibCheck` enabled.

Run `npx tsc -p scripts/tsconfig.tooling.json` to check the tooling without emitting files. The [tooling configuration](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/scripts/tsconfig.tooling.json) enables strict JavaScript checking for all of `scripts/`, root and workspace configuration scripts, the demo mockserver configuration and the FLP companion. The [library test project](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/tsconfig.test.json) checks fuzz, mutation and property tests using the library's UI5 module paths.

TypeScript 7.1's JavaScript API lacks a Go to Definition method. The [packed-consumer test](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/scripts/test-packed-consumer.mjs) sends `textDocument/definition` requests to `tsc --lsp --stdio` using the installed consumer's `tsconfig.json`. At least one result must match the source file, line and column that the checker and Node's `SourceMap` identify for the selected overload.

The [Playwright types](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/scripts/playwright/test-types.ts) use `@sapui5/types` for the launchpad and extend `@types/qunit` with the `testEnd` event. The library and standalone demo target OpenUI5.

`npm run typecheck` includes the tooling check and the site. The [site configuration](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/site/tsconfig.json) maps `.vue` files through `@vue/content-mapper` so TypeScript checks template expressions as well as scripts. Only the site command enables `--runExternalCode`. The mapper is pinned to an alpha release. Run `npm run typecheck --workspace=site` to verify it after an upgrade.
