# `ui5/misc/util/spatial/stack/StackCarrierRegistry`

Source: [`packages/lib/src/spatial/stack/StackCarrierRegistry.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackCarrierRegistry.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackCarrierRegistry)

```ts
import {
	type ElevationCarrierContext,
	getStackCarrier,
	type IsoCarrierContext,
	listStackCarriers,
	registerStackCarrier,
	resetStackCarriers,
	/* ... */
} from "ui5/misc/util/spatial/stack/StackCarrierRegistry";
```

#### `ElevationCarrierContext` (interface, named export, type-only import, @since 0.1.0)

Context passed to `StackCarrierRenderer.renderElevation` / `renderElevationFront`.

Extends: [`StackCarrierGeometry`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackCarrierRegistry.md)

Members: `wallHeight: number`, `layout: StackElevationLayout`

#### `getStackCarrier` (function, named export, @since 0.1.0)

Resolves a carrier renderer by name, checking custom registrations before built-ins. Empty/whitespace names resolve silently to `"Pallet"`; unknown non-empty names log a warning and fall back to `"Pallet"`.

Signature: `getStackCarrier(name: StackCarrier): StackCarrierRenderer`

#### `IsoCarrierContext` (interface, named export, type-only import, @since 0.1.0)

Context passed to `StackCarrierRenderer.renderIso` / `renderIsoFront`.

Extends: [`StackCarrierGeometry`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackCarrierRegistry.md)

Members: `wallHeight: number`, `projection: StackProjectionStrategy`, `scale: number`, `farOutline: readonly (readonly [number, number])[]`, `nearOutline: readonly (readonly [number, number])[]`

#### `listStackCarriers` (function, named export, @since 0.1.0)

Returns all currently registered carrier names (built-ins + custom).

Signature: `listStackCarriers(): string[]`

#### `registerStackCarrier` (function, named export, @since 0.1.0)

Registers a custom carrier renderer under `name`. Overriding a built-in name is reversible via `unregisterStackCarrier`.

Signature: `registerStackCarrier(name: string, renderer: StackCarrierRenderer): void`

#### `resetStackCarriers` (function, named export, @since 0.1.0)

Clears all custom carrier registrations, restoring the built-in defaults.

Signature: `resetStackCarriers(): void`

#### `StackCarrierGeometry` (interface, named export, type-only import, @since 0.1.0)

Carrier geometry shared by every carrier render context. All sizes are in world units and already oriented: `length` runs along the viewed face.

Members: `controlId: string`, `control: StackViewBase`, `orientation: StackOrientation`, `baseLength: number`, `baseWidth: number`, `length: number`, `width: number`, `deckHeight: number`, `carrierHeight: number`, `maxHeight: number`, `maxHeightMode: StackLimitMode`, `effectiveMaxLoadHeight: number`

Methods:

- `orient(x: number, y: number): Point2D` — Maps a carrier-frame point (`x` along `baseLength`, `y` along `baseWidth`, like item coordinates) into this oriented frame. Symmetric carriers can ignore it; asymmetric ones (a ULD's sloped side) describe their geometry once and orient it.

#### `StackCarrierRenderer` (interface, named export, type-only import, @since 0.1.0)

Pluggable load carrier renderer for the stack views.

Members: `hasDeck?: boolean | undefined`

Methods:

- `getWallHeight?(geometry: StackCarrierGeometry): number` — Height of carrier hardware above the deck in world units (walls, posts). Included in auto-fit so the carrier is never clipped. Default `0`.
- `getCapacityVolume?(geometry: StackCarrierGeometry): number` — Optional interior loading volume capacity of the carrier in cubic world units (e.g. a sloped ULD's exact interior volume, smaller than `baseLength * baseWidth * effectiveMaxLoadHeight`). Used by `getStackSnapshot()` when `maxVolume` is not explicitly set on the view.
- `renderDefs?(rm: RenderManager, controlId: string): void` — Optional control-scoped `<defs>` (mesh patterns, gradients), called once per render.
- `renderIso(rm: RenderManager, ctx: IsoCarrierContext): void` — `StackIsoView`: deck and far walls, behind the items.
- `renderIsoFront?(rm: RenderManager, ctx: IsoCarrierContext): void` — `StackIsoView`: near walls, in front of the items.
- `renderElevation(rm: RenderManager, ctx: ElevationCarrierContext): void` — `StackElevationView`: deck and rear wall, behind the items.
- `renderElevationFront?(rm: RenderManager, ctx: ElevationCarrierContext): void` — `StackElevationView`: near wall, in front of the items.
- `renderTop(rm: RenderManager, ctx: TopCarrierContext): void` — `StackLayerView`: floor outline, behind the items.
- `renderTopFront?(rm: RenderManager, ctx: TopCarrierContext): void` — `StackLayerView`: wall rim, in front of the items.

#### `TopCarrierContext` (interface, named export, type-only import, @since 0.1.0)

Context passed to `StackCarrierRenderer.renderTop` / `renderTopFront`.

Extends: [`StackCarrierGeometry`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackCarrierRegistry.md)

Members: `layout: StackLayerLayout`

#### `unregisterStackCarrier` (function, named export, @since 0.1.0)

Unregisters a custom carrier (or restores an overridden built-in). Returns `false` if `name` has no custom registration.

Signature: `unregisterStackCarrier(name: string): boolean`
