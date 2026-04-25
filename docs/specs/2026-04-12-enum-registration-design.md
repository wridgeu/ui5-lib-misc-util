---
status: implemented
date: 2026-04-12
issue: 14
note: Shipped in the gridvis enum-registration sweep. Live registrations are in packages/lib/src/library.ts; this spec is a historical record of the original three-enum scope and predates the BinVis-to-Tote reshape and gridvis Design/CornerShape additions.
---

# Enum Registration vs TypeScript Types for Enum-Shaped Properties

Issue: #14

## Decision Summary

| Property                   | Treatment                    | Runtime type                                    | Validation                  |
| -------------------------- | ---------------------------- | ----------------------------------------------- | --------------------------- |
| `BinVis.startCorner`       | `registerEnum`               | `ui5.misc.util.gridvis.binvis.StartCorner`      | Throws on invalid value     |
| `BinVis.fillOrder`         | `registerEnum`               | `ui5.misc.util.gridvis.binvis.FillOrder`        | Throws on invalid value     |
| `AdvancedTablar.rotation`  | `createType` extending `int` | `ui5.misc.util.gridvis.advancedtablar.Rotation` | Throws on invalid value     |
| `AdvancedTablarItem.state` | Keep `string`                | `string`                                        | None (open-ended by design) |
| `BinVisSegment.state`      | Keep `string`                | `string`                                        | None (open-ended by design) |

## Rationale

### Closed sets: startCorner, fillOrder, rotation

These properties have a fixed value space with no consumer extension story. Invalid values cause runtime misbehavior:

- `startCorner`: `transformPositions` switch has no default case; invalid values produce `undefined` positions
- `fillOrder`: invalid values silently fall back to row order instead of failing visibly
- `rotation`: invalid values silently fall back to 0-degree orientation

`DataType.registerEnum` (available since UI5 1.120, our floor) creates an `isValid` check that `ManagedObject.validateProperty` calls at set time. Bad values throw immediately with a clear error message rather than producing subtle visual bugs.

`rotation` is integer-valued, so `registerEnum` (string-only) doesn't fit. `DataType.createType` extending `int` with a custom `isValid` gives the same runtime protection while keeping the numeric API.

### Open-ended: state

`state` on both AdvancedTablarItem and BinVisSegment is deliberately open-ended. The value is interpolated directly into a CSS class suffix (`ui5MiscUtilAdvancedTablarCell--${state}`). Consumers pass domain-specific strings like `"occupied"`, `"reserved"`, `"custom-xyz"` and provide matching CSS. Restricting to an enum would break this contract.

UI5 uses the same pattern for `IllustratedMessage.illustrationType`: `type: "string"` with an enum object providing named constants for known values, but no enforcement. Our `state` follows the same principle: known values (`success`, `error`, `warning`, `information`) are documented and styled by the library, but any string is accepted.

## Changes by File

### `packages/lib/src/library.ts`

Register three types before `Lib.init`:

```ts
import DataType from "sap/ui/base/DataType";

const StartCorner = {
	TopLeft: "topLeft",
	TopRight: "topRight",
	BottomLeft: "bottomLeft",
	BottomRight: "bottomRight",
};
DataType.registerEnum("ui5.misc.util.gridvis.binvis.StartCorner", StartCorner);

const FillOrder = {
	Spiral: "spiral",
	Row: "row",
};
DataType.registerEnum("ui5.misc.util.gridvis.binvis.FillOrder", FillOrder);

DataType.createType(
	"ui5.misc.util.gridvis.advancedtablar.Rotation",
	{
		isValid(v: number): boolean {
			return v === 0 || v === 90 || v === 180 || v === 270;
		},
	},
	DataType.getType("int"),
);
```

Update `Lib.init` types array:

```ts
types: [
    "ui5.misc.util.gridvis.binvis.StartCorner",
    "ui5.misc.util.gridvis.binvis.FillOrder",
    "ui5.misc.util.gridvis.advancedtablar.Rotation",
],
```

### `packages/lib/src/gridvis/binvis/BinVis.ts`

Change metadata property types:

```ts
startCorner: { type: "ui5.misc.util.gridvis.binvis.StartCorner", defaultValue: "topLeft" },
fillOrder: { type: "ui5.misc.util.gridvis.binvis.FillOrder", defaultValue: "spiral" },
```

Remove the manual `as StartCorner` / `as FillOrder` casts on the getter overrides: the type system now enforces valid values at set time.

### `packages/lib/src/gridvis/advancedtablar/AdvancedTablar.ts`

Change metadata property type:

```ts
rotation: { type: "ui5.misc.util.gridvis.advancedtablar.Rotation", defaultValue: 0 },
```

### `packages/lib/src/gridvis/binvis/types.ts`

Keep the existing `StartCorner` and `FillOrder` TS union types for TypeScript consumers. They still provide compile-time enforcement for TS projects.

### `packages/lib/src/gridvis/advancedtablar/types.ts`

Keep the existing `Rotation` TS enum. It still provides compile-time enforcement and named constants for TS projects.

### Generated `.gen.d.ts` files

Regenerate via `npm run generate-interfaces` after all changes. The generator should resolve types registered in our own library namespace without issues (unlike the external `sap.ui.layout.cssgrid.CSSGridTrack` case from issue #3).

### No changes to

- `AdvancedTablarItem.ts`: `state` stays `type: "string"`
- `BinVisSegment.ts`: `state` stays `type: "string"`
- Renderers: no changes needed; they read values the same way
- CSS/LESS files: no changes needed

## Generator Consideration

Types registered in our own library (`ui5.misc.util.*`) should be indexed in `knownGlobals` by the generator since they live in our library's `Lib.init` types array. If the generator can't resolve them (same nested namespace issue as #3), the existing `patch-package` patch already handles recursive namespace traversal. Verify after implementation.

## Testing

- Set `startCorner` to an invalid string: should throw at set time
- Set `fillOrder` to an invalid string: should throw at set time
- Set `rotation` to 45: should throw at set time
- Set `rotation` to 90: should succeed
- Set `state` to any arbitrary string: should succeed (no validation)
- Regenerate `.gen.d.ts` files: should produce correct imports/types
- All existing QUnit tests should pass unchanged
