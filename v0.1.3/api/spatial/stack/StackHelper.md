# `ui5/misc/util/spatial/stack/StackHelper`

Source: [`packages/lib/src/spatial/stack/StackHelper.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackHelper.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackHelper)

```ts
import {
	buildStackSnapshot,
	checkBoxCollision,
	checkStackPlacement,
	computeElevationLayout,
	computeLayerLayout,
	convertStackVolume,
	/* ... */
} from "ui5/misc/util/spatial/stack/StackHelper";
```

#### `buildStackSnapshot` (function, named export, @since 0.1.0)

Normalizes raw stack items, infers layers where `layer <= 0`, and computes overhang, max-height, volume, weight, 3D collision warnings, top-coverage, and per-layer summaries.

Signature: `buildStackSnapshot(items: readonly StackBoxInput[], baseLength: number, baseWidth: number, maxHeight: number, onWarning?: (message: string) => void, options?: StackSnapshotOptions): StackSnapshot`

#### `checkBoxCollision` (function, named export, @since 0.1.0)

Computes whether two 3D axis-aligned boxes overlap in volume (positive intersection on all 3 axes).

Signature: `checkBoxCollision(a: Pick<NormalizedStackBox, "height" | "length" | "width" | "x" | "y" | "z">, b: Pick<NormalizedStackBox, "height" | "length" | "width" | "x" | "y" | "z">, epsilon?: number): boolean`

#### `checkStackPlacement` (function, named export, @since 0.1.0)

Evaluates whether a candidate 3D box fits on the carrier without overhang, max-height violation, or 3D collision against existing snapshot items.

Signature: `checkStackPlacement(snapshot: StackSnapshot, x: number, y: number, z: number, length: number, width: number, height: number, excludeKey?: string | undefined): StackPlacementCheck`

#### `computeElevationLayout` (function, named export, @since 0.1.0)

Computes the 2D side-elevation layout transform for `StackElevationView`. The vertical fit covers the load, `maxHeight` (when shown), and the carrier's `wallHeight`. Non-positive or non-finite viewport dimensions follow the scaled bounds of the visible face, including the deck.

Signature: `computeElevationLayout(snapshot: StackSnapshot, orientation: StackOrientation, orientedBoxes: readonly OrientedStackBox[], baseDepth: number, showMaxHeight: boolean, viewWidth: number, viewHeight: number, wallHeight?: number): StackElevationLayout`

#### `computeLayerLayout` (function, named export, @since 0.1.0)

Computes the 2D top-down layout transform for `StackLayerView` and subclasses. A non-positive or non-finite dimension uses the scaled footprint as its extent so that `fromSvg` remains invertible before measurement.

Signature: `computeLayerLayout(snapshot: StackSnapshot, orientation: StackOrientation, orientedBoxes: readonly OrientedStackBox[], viewWidth: number, viewHeight: number, padX?: number, padY?: number): StackLayerLayout`

#### `convertStackVolume` (function, named export, @since 0.1.0)

Converts a volume expressed in cubic linear units (such as `StackSnapshot.usedVolume` or `capacityVolume` in `mm³` or `in³`) into a target display volume unit (`m³`, `L`, `ft³`, ...). Returns `0` for non-finite inputs.

Signature: `convertStackVolume(cubicValue: number, fromLinearUnit: StackLinearUnit, toVolumeUnit: StackVolumeUnit): number`

#### `createIsometricProjection` (function, named export, @since 0.1.0)

Default isometric projection strategy fitting the oriented carrier, stack height, and any overhanging items inside an SVG viewBox. Padding applies to both edges of an axis when it leaves positive drawing space. Only finite, positive viewport dimensions constrain the projection. With neither axis measured, projected coordinates retain their natural scale.

Signature: `createIsometricProjection(orientedLength: number, orientedWidth: number, maxVisualZ: number, baseDepth: number, viewWidth: number, viewHeight: number, padding?: number, orientedBoxes?: readonly OrientedStackBox[]): { strategy: StackProjectionStrategy; scale: number; }`

#### `formatSvgPoints` (function, named export, @since 0.1.0)

Formats an array of 2D points as an SVG `points` attribute string.

Signature: `formatSvgPoints(points: readonly Point2D[]): string`

#### `getOrientedBaseSize` (function, named export, @since 0.1.0)

Returns the oriented carrier dimensions `(orientedLength, orientedWidth)` for a given viewing side.

Signature: `getOrientedBaseSize(baseLength: number, baseWidth: number, orientation: StackOrientation): { orientedLength: number; orientedWidth: number; }`

#### `isInLayer` (function, named export, @since 0.1.0)

Whether a normalized item is in focus for `activeLayer`: always when `activeLayer <= 0` (all layers), otherwise when the item occupies that layer (see `NormalizedStackBox.layers`).

Signature: `isInLayer(box: NormalizedStackBox, activeLayer: number): boolean`

#### `isPointInPolygon` (function, named export, @since 0.1.0)

Tests whether a 2D point lies inside a simple polygon (ray-casting). Used to suppress isometric labels that are visually covered by boxes in front.

Signature: `isPointInPolygon(pt: Point2D, poly: readonly Point2D[]): boolean`

#### `normalizeCategoryToken` (function, named export, @since 0.1.0)

Validates a packaging/HU category token for safe CSS class emission. Returns `""` (with a `Log.warning`) when invalid characters are present.

Signature: `normalizeCategoryToken(category: string, onWarning?: (message: string) => void): string`

#### `NormalizedStackBox` (interface, named export, type-only import, @since 0.1.0)

Normalized, validated 3D item with resolved layer index and structural diagnostics.

Members: `key: string`, `x: number`, `y: number`, `z: number`, `length: number`, `width: number`, `height: number`, `weight: number`, `volume: number`, `layer: number`, `layers: number[]`, `shape: StackShape`, `category: string`, `title: string`, `subtitle: string`, `state: string`, `sequence: number`, `overhang: boolean`, `exceedsMaxHeight: boolean`, `isTopCovered: boolean`, `ref?: StackItem | undefined`

#### `orientBox` (function, named export, @since 0.1.0)

Transforms a normalized box into the rotated viewing frame for `orientation`.

Signature: `orientBox(box: NormalizedStackBox, baseLength: number, baseWidth: number, orientation: StackOrientation): OrientedStackBox`

#### `OrientedStackBox` (interface, named export, type-only import, @since 0.1.0)

Box coordinates transformed into a rotated viewing frame.

Members: `box: NormalizedStackBox`, `rx: number`, `ry: number`, `rLength: number`, `rWidth: number`

#### `orientPoint` (function, named export, @since 0.1.0)

Inverse of `unorientPoint`: maps a carrier-frame point (`x` along `baseLength`, `y` along `baseWidth`, the same frame as item `x`/`y`) into oriented coordinates for `orientation`. Use it for carrier geometry that is not symmetric (e.g. a ULD's sloped side).

Signature: `orientPoint(x: number, y: number, baseLength: number, baseWidth: number, orientation: StackOrientation): Point2D`

#### `orientSnapshotBoxes` (function, named export, @since 0.1.0)

Orients every box in a snapshot into the viewer's coordinate frame.

Signature: `orientSnapshotBoxes(snapshot: StackSnapshot, orientation: StackOrientation): OrientedStackBox[]`

#### `Point2D` (interface, named export, type-only import, @since 0.1.0)

Coordinates returned by a projection or a layer's forward or inverse transform.

Members: `x: number`, `y: number`

#### `rotateOrientationClockwise` (function, named export, @since 0.1.0)

Returns the next orientation 90° clockwise (`Front -> Right -> Back -> Left -> Front`).

Signature: `rotateOrientationClockwise(current: StackOrientation): StackOrientation`

#### `rotateOrientationCounterClockwise` (function, named export, @since 0.1.0)

Returns the next orientation 90° counter-clockwise (`Front -> Left -> Back -> Right -> Front`).

Signature: `rotateOrientationCounterClockwise(current: StackOrientation): StackOrientation`

#### `sortBoxesForIso` (function, named export, @since 0.1.0)

Sorts oriented axis-aligned boxes in exact back-to-front painter's order for isometric projection (where +X goes down-right, +Y goes down-left, +Z goes up). Uses Kahn's topological sort with a `1e-3` tolerance; on cyclic 3D occlusion graphs (Penrose pinwheels), remaining boxes fall back to centroid depth order.

Signature: `sortBoxesForIso(oriented: readonly OrientedStackBox[]): OrientedStackBox[]`

#### `StackBoxInput` (interface, named export, type-only import, @since 0.1.0)

Raw 3D item geometry passed into `StackHelper` functions.

Members: `key: string`, `x: number`, `y: number`, `z: number`, `length: number`, `width: number`, `height: number`, `weight?: number | undefined`, `layer: number`, `shape: StackShape`, `category: string`, `title: string`, `subtitle: string`, `state: string`, `sequence: number`, `visible: boolean`, `ref?: StackItem | undefined`

#### `StackCollision` (interface, named export, type-only import, @since 0.1.0)

Pair of visible items whose 3D bounding volumes intersect.

Members: `keyA: string`, `keyB: string`

#### `StackElevationLayout` (interface, named export, type-only import, @since 0.1.0)

Computed 2D layout transform for `StackElevationView` and custom subclasses.

Members: `vw: number`, `vh: number`, `padL: number`, `padR: number`, `scale: number`, `sx: number`, `sz: number`, `baseY: number`, `baseDepth: number`, `orientedLength: number`, `orientedWidth: number`

Methods:

- `toX(x: number): number` — Maps an oriented horizontal coordinate `rx` into SVG X.
- `toY(z: number): number` — Maps a vertical elevation `z` into SVG Y (grows upward from `baseY`).

#### `StackLayerLayout` (interface, named export, type-only import, @since 0.1.0)

Computed 2D layout transform for `StackLayerView` and custom subclasses.

Members: `vw: number`, `vh: number`, `ox: number`, `oy: number`, `scale: number`, `orientedLength: number`, `orientedWidth: number`

Methods:

- `toSvg(x: number, y: number): Point2D` — Maps oriented carrier coordinates `(rx, ry)` into SVG viewBox coordinates.
- `fromSvg(sx: number, sy: number): Point2D` — Inverse of `toSvg`: maps SVG viewBox coordinates back into oriented carrier units.

#### `StackLayerSummary` (interface, named export, type-only import, @since 0.1.0)

Aggregated layer band metadata for elevation steppers and layer selectors.

Members: `layer: number`, `minZ: number`, `maxZ: number`, `itemCount: number`, `usedArea: number`, `areaUtilization: number`, `usedVolume: number`, `weight: number`, `hasOverhang: boolean`, `exceedsMaxHeight: boolean`

#### `StackLinearUnit` (type, named export, type-only import, @since 0.1.0)

Supported linear dimension units for `convertStackVolume`.

Values: `mm`, `cm`, `m`, `in`, `ft`

#### `StackPlacementCheck` (interface, named export, type-only import, @since 0.1.0)

Read-only placement evaluation returned by `checkStackPlacement` and `StackViewBase#checkPlacement`.

Members: `fits: boolean`, `overhang: boolean`, `exceedsMaxHeight: boolean`, `collidingKeys: string[]`

#### `StackProjectionStrategy` (interface, named export, type-only import, @since 0.1.0)

Strategy interface for projecting 3D stack coordinates into 2D SVG space. Implement this interface to plug in custom axonometric or dimetric projections without modifying the core renderer.

Methods:

- `project(x: number, y: number, z: number): Point2D` — Projects oriented 3D coordinates `(x, y, z)` into 2D SVG viewBox coordinates.

#### `StackSnapshot` (interface, named export, type-only import, @since 0.1.0)

Complete normalized snapshot of a stack carrier and its visible items.

Members: `baseLength: number`, `baseWidth: number`, `baseHeight: number`, `maxHeight: number`, `maxHeightMode: StackLimitMode`, `effectiveMaxLoadHeight: number`, `totalHeight: number`, `overallHeight: number`, `exceedsMaxHeight: boolean`, `tareVolume: number`, `usedVolume: number`, `grossVolume: number`, `boundingVolume: number`, `capacityVolume: number`, `volumeUtilization: number | null`, `packingEfficiency: number | null`, `exceedsMaxVolume: boolean`, `tareWeight: number`, `netWeight: number`, `grossWeight: number`, `maxWeight: number`, `maxWeightMode: StackLimitMode`, `effectiveMaxLoadWeight: number`, `weightUtilization: number | null`, `exceedsMaxWeight: boolean`, `hasOverhang: boolean`, `hasCollisions: boolean`, `collisions: StackCollision[]`, `boxes: NormalizedStackBox[]`, `layers: StackLayerSummary[]`

#### `StackSnapshotOptions` (interface, named export, type-only import, @since 0.1.0)

Optional carrier tare, height/weight limit basis, and capacity inputs for `buildStackSnapshot`.

Members: `baseHeight?: number | undefined`, `maxHeightMode?: StackLimitMode | undefined`, `maxVolume?: number | undefined`, `carrierCapacityVolume?: number | undefined`, `tareWeight?: number | undefined`, `maxWeight?: number | undefined`, `maxWeightMode?: StackLimitMode | undefined`

#### `StackVolumeUnit` (type, named export, type-only import, @since 0.1.0)

Supported target volume units for `convertStackVolume`.

Values: `mm3`, `cm3`, `dm3`, `L`, `m3`, `in3`, `ft3`

#### `unorientPoint` (function, named export, @since 0.1.0)

Inverse of `orientBox` for a 2D point: converts oriented carrier coordinates `(rx, ry)` back into world carrier coordinates `(x, y)` for the given `orientation`.

Signature: `unorientPoint(rx: number, ry: number, baseLength: number, baseWidth: number, orientation: StackOrientation): Point2D`
