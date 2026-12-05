---
status: approved
date: 2026-12-05
note: Replaces the fixed `baseStyle` enum with a carrier registry; motivated by the roll cage demo (branch feat/stackvis-overflow-and-rollcage).
---

# Stack Carrier Registry (`spatial/stack`): Design

## Problem

The stack views (`StackIsoView`, `StackElevationView`, `StackLayerView`) draw a load on a carrier, but the carrier is a fixed choice: `baseStyle = "Pallet" | "Platform" | "None"`. Modern logistics uses many carriers with walls or shells: roll cages, mesh pallet boxes (Gitterbox), KLT/tote dollies, air-freight ULDs, stillages. The library cannot ship all of them, and today a consumer cannot add one cleanly.

Building a roll cage in the demo app as a consumer-side `StackIsoView` subclass exposed five gaps:

1. **No carrier extension point.** Handling units have `registerStackShape`; carriers have nothing. The roll cage had to override `renderBase` (calling the parent) for its far walls and `renderOverlay` for its near walls, borrowing hooks that weren't designed for this.
2. **Hooks disagree on orientation.** `renderBase` receives the rotated base size; `renderOverlay` receives the unrotated snapshot, so the consumer must call `getOrientedBaseSize` itself.
3. **Auto-fit ignores the carrier.** Iso (`maxVisualZ`) and elevation (`computeElevationLayout`) fit `totalHeight`, plus `maxHeight` only while `showMaxHeight` is `true`. A cage taller than the load is clipped when `showMaxHeight="false"` (reproduced in the demo).
4. **Only the iso view is extensible this way.** The elevation and layer views have no carrier hook, so the cage is missing there.
5. **Consumers must remember plumbing.** Carrier hardware drawn over items needs `pointer-events: none` and `aria-hidden`, or it blocks item clicks and pollutes the accessibility tree.

## Goals

- One uniform, generic extension point for carriers that works in all three views, mirroring the existing shape registry so the API feels familiar.
- A load sits _inside_ walled carriers: carriers draw a back part (behind the items) and an optional front part (in front of the items, translucent by default).
- Carrier hardware is always inside the auto-fit.
- The library ships a few primitives only (`Pallet`, `Platform`, `None`). Everything else lives in consumer code; the demo app ships worked examples that consumers can copy.
- Plumbing (wrapper group, `aria-hidden`, click-through, front translucency) is done by the library, never by the carrier.

## Non-goals

- Shipping more carriers in the library.
- Carrier-aware placement rules (e.g. walls forbidding overhang). `getStackSnapshot()` / `checkPlacement()` semantics stay unchanged.
- Carrier presets that set dimensions. Dimensions stay on the bindable control properties, because they normally come from data (packaging material master), not from the visual.

## API

Nothing has been released, so the API changes without a compatibility layer.

### Control property: `carrier` replaces `baseStyle`

On `StackViewBase`:

```ts
/** Registered carrier name. Built-ins: "Pallet", "Platform", "None". */
carrier: { type: "ui5.misc.util.spatial.stack.StackCarrier", group: "Appearance", defaultValue: "Pallet" },
/** Opacity of the carrier's front part (drawn over the items), clamped to [0, 1]. */
carrierFrontOpacity: { type: "float", group: "Appearance", defaultValue: 0.35 },
```

- `baseStyle`, `StackBaseStyle.ts`, and its `library.ts` enum registration are removed.
- `carrier` is typed `StackCarrier = "Pallet" | "Platform" | "None" | (string & {})`, like `StackShape`. Because the type is registered as a `DataType.createType` string subtype (`ui5.misc.util.spatial.stack.StackCarrier`), XML accepts any registered name.
- `baseHeight` keeps its meaning (deck thickness) and applies only to carriers that have a deck.
- `carrierFrontOpacity` follows the `dimmedLayerOpacity` precedent (bindable, playground-friendly). Theme or app CSS can still override the front group's `opacity`.

### Registry: `StackCarrierRegistry.ts`

Mirrors `StackShapeRegistry.ts` function for function:

```ts
registerStackCarrier(name: string, renderer: StackCarrierRenderer): void
unregisterStackCarrier(name: string): boolean
resetStackCarriers(): void
getStackCarrier(name: StackCarrier): StackCarrierRenderer // unknown → warn, fall back to "Pallet"
listStackCarriers(): string[]
```

And on `StackViewBase`, mirroring `resolveShapeRenderer`, for instance-scoped overrides (FLP-safe, no global registration):

```ts
public resolveCarrierRenderer(carrier: StackCarrier): StackCarrierRenderer
```

### Renderer interface

Method names mirror `StackShapeRenderer` (`renderIso` / `renderElevation` / `renderTop`). The back method is required per view; each front method is optional.

```ts
interface StackCarrierRenderer {
	/** `false` for deckless carriers (ULD contour, "None"): deck thickness becomes 0. Default `true`. */
	hasDeck?: boolean;
	/** Height of carrier hardware above the deck, in world units; included in auto-fit. Default 0. */
	getWallHeight?(ctx: StackCarrierGeometry): number;
	/** Control-scoped `<defs>` (patterns for mesh, gradients). */
	renderDefs?(rm: RenderManager, controlId: string): void;

	renderIso(rm: RenderManager, ctx: IsoCarrierContext): void; // deck + far walls, behind items
	renderIsoFront?(rm: RenderManager, ctx: IsoCarrierContext): void; // near walls, over items

	renderElevation(rm: RenderManager, ctx: ElevationCarrierContext): void; // deck + rear wall
	renderElevationFront?(rm: RenderManager, ctx: ElevationCarrierContext): void; // near wall

	renderTop(rm: RenderManager, ctx: TopCarrierContext): void; // floor outline
	renderTopFront?(rm: RenderManager, ctx: TopCarrierContext): void; // wall rim around the slice
}
```

### Contexts

All contexts share `StackCarrierGeometry`. Every size is already **oriented** (fixes gap 2):

```ts
interface StackCarrierGeometry {
	controlId: string;
	control: StackViewBase; // read custom properties, unit label, etc.
	orientation: StackOrientation;
	length: number; // oriented length (x)
	width: number; // oriented width (y)
	deckHeight: number; // effective deck thickness (0 when !hasDeck)
	maxHeight: number;
	/** Maps a carrier-frame point (unrotated, same frame as item x/y) into the oriented frame. */
	orient(x: number, y: number): Point2D;
}

interface IsoCarrierContext extends StackCarrierGeometry {
	wallHeight: number; // resolved getWallHeight()
	projection: StackProjectionStrategy;
	scale: number;
	/** World [x, y] corner runs for the two far walls and the two near walls (camera-correct). */
	farOutline: readonly [number, number][]; // [[0, w], [0, 0], [length, 0]]
	nearOutline: readonly [number, number][]; // [[length, 0], [length, w], [0, w]]
}

interface ElevationCarrierContext extends StackCarrierGeometry {
	wallHeight: number;
	layout: StackElevationLayout;
}

interface TopCarrierContext extends StackCarrierGeometry {
	layout: StackLayerLayout;
}
```

`farOutline` / `nearOutline` encode the fixed iso camera (oriented corner `(0, 0)` is the far corner), so a carrier never has to know it. `orient` serves asymmetric carriers (the ULD slope): describe geometry once in the carrier frame and map it, instead of handling each orientation. It is the inverse of `unorientPoint`, exported from `StackHelper` as `orientPoint`.

### Render order and plumbing

`renderSvg` resolves the carrier once (`control.resolveCarrierRenderer(control.getCarrier())`) and builds the view's context. Each view renderer's `renderBase(rm, control, carrier, ctx)` hook calls the back method; a new hook, `renderCarrierFront(rm, control, carrier, ctx)`, calls the front method after the items. Both go through the shared `renderCarrierPart(rm, control, part, draw)`, which writes the wrapper:

```html
<g
	class="ui5MiscUtilStackCarrier ui5MiscUtilStackCarrier--back"
	data-carrier="{name}"
	aria-hidden="true"
	>…</g
>
<g
	class="ui5MiscUtilStackCarrier ui5MiscUtilStackCarrier--front"
	data-carrier="{name}"
	aria-hidden="true"
	opacity="{carrierFrontOpacity}"
	>…</g
>
```

`.ui5MiscUtilStackCarrier { pointer-events: none; }` ships in the library CSS (fixes gap 5). The name goes into a `data-carrier` attribute, not a class, so any registered name is safe to emit and CSS can still select on it (`[data-carrier="RollCage"]`). A front group is written only when the carrier has a front method.

| View      | Order                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| Iso       | defs → **carrier back** → max-height back → items → **carrier front** → max-height front → overlay → badge |
| Elevation | defs → layer bands → **carrier back** → items → **carrier front** → max-height line → overlay              |
| Layer     | defs → **carrier back** → underlay → items → **carrier front** → overlay                                   |

The max-height guide and annotations draw after the carrier front, so they stay legible.

### Auto-fit

`maxVisualZ` (iso) and `maxZ` (elevation) become `max(totalHeight, showMaxHeight ? maxHeight : 0, wallHeight, floor)` (fixes gap 3). `computeElevationLayout` takes `wallHeight` as an added parameter; the iso renderer folds it into the `maxVisualZ` it already passes to `createProjection`, so the projection signature is unchanged. `StackViewBase` gains `getCarrierWallHeight()` so subclasses and `computeLayout` can reuse the value.

### Built-ins

`Pallet`, `Platform`, `None` move out of the three renderers into `StackCarrierRegistry.ts` as `StackCarrierRenderer`s with unchanged visuals. `None` sets `hasDeck: false`; `getBaseDepth()` becomes `carrier.hasDeck === false ? 0 : baseHeight`.

## Demo app (consumer side)

Registered in the Stackvis controller (`registerStackCarrier` in `onInit`, `unregisterStackCarrier` in `onExit`, like `ShrinkBundle`). Each example covers a different kind of geometry:

| Carrier      | Shows                                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `RollCage`   | Posts and rails on a platform deck (800 × 720); fixed 1800 mm frame above a 1600 mm load limit; far/near split in iso, elevation, and top.    |
| `MeshBox`    | Mesh pallet box (1240 × 835) on pallet feet: fixed 800 mm walls, which are also the load limit, so the max-height guide sits on the top rail. |
| `UldContour` | Air-freight LD3 / IATA AKE (2007 × 1534 × 1626, 1562 floor, 445 overhang): `hasDeck: false`, sloped side drawn via `orient`.                  |

The Scenario select gets one entry per carrier with matching dimensions. The ULD load follows contour building: tier 1 stays on the floor, tier 2 reaches over the slope, and a carton too long for the floor is flagged by the demo's `fitsUldContour` with the `error` state. In the side elevation, a background-coloured mask covers the area outside the slope, so the full-width layer bands don't suggest usable space there. The slope heights (about 150 mm at the base rail, 500 mm at the wall) are measured from a manufacturer drawing, not a published figure; the demo source says so. `RollCageIsoView` (the subclass on the current branch) is deleted: the scenario just binds `carrier="RollCage"` on all three views.

## Layer occupancy

The ULD scenario exposed that an item belongs to exactly one layer: the layer of its bottom `z`. A 1 m crate beside two 500 mm tiers was dimmed when tier 2 was focused, the tier-2 top-down slice left it out (showing free space where it stands), and tier 1's band stretched to 1 m, overlapping tier 2's. This is not specific to carriers; any mixed-height load hits it.

- `NormalizedStackBox.layer` stays the seat layer. A new `layers: number[]` holds every layer the item occupies: the seat plus each higher layer whose seat level (lowest seated `z`) lies strictly inside the item's height. Computed once in `buildStackSnapshot`.
- `isInLayer(box, activeLayer)` (exported from `StackHelper`) is the one membership rule. Iso and elevation dimming, iso label occlusion, the top-down slice, and the underlay (which excludes items already in the slice) all use it.
- **Space taken vs. work to do.** Focus and slicing are occupancy-based. Band item counts and the build sequence stay seat-based: a layer's count is what is placed in it. In a layer above its seat, an item gets `ui5MiscUtilStackItem--continued` (faded faces over the opaque backing, so nothing behind bleeds through, plus a dashed outline), so it reads as already there rather than as a placement.
- Layer bands: each item contributes to a layer only up to the next occupied layer's seat, so bands don't overlap.
- The item ARIA label names the span (`Layers 1 to 2`, new `STACKVIS_A11Y_LAYER_SPAN` text).

## Docs

- `docs/controls/stackvis.md`: `carrier` / `carrierFrontOpacity` properties, registry, renderer contract, render-order table, built-ins.
- `docs/recipes/stackvis.md`: "Custom load carriers" recipe pulling the `RollCage` renderer from the demo via `<<<` region include; mention `MeshBox` / `UldContour` as further copyable examples.
- Sweep `baseStyle` / `StackBaseStyle` out of `docs/architecture/stack-projection.md`, `docs/architecture/ui5-library-conventions.md`, and `docs/getting-started/extraction-guide.md`.

## Testing

Bug-first per CLAUDE.md §3: the clipping test is written and failing before the fit change.

- **QUnit `StackCarrierRegistry`**: register / unregister / reset / list; unknown name warns and falls back; trimmed names; built-in override restored on unregister.
- **QUnit `StackViews`** (all three views): back group precedes the items container, front group follows it; front group carries `opacity` from `carrierFrontOpacity` (clamped); wrappers are `aria-hidden`; `resolveCarrierRenderer` override wins over the registry; `hasDeck: false` gives deck 0.
- **Regression**: a carrier with `getWallHeight` above `totalHeight` and `showMaxHeight=false` keeps its top inside the viewBox (iso and elevation).
- **Built-in parity**: `Pallet` / `Platform` / `None` produce the same SVG element classes as before the move.
- **E2E**: each demo carrier scenario renders carrier groups in all three views; existing overflow-menu test stays.
- **Layer occupancy**: `StackHelper` (a tall item lists every crossed layer, a flush top does not span, bands don't overlap, counts stay seat-based regardless of item order) and `StackViews` (in all three views a spanning item is not dimmed in the upper layer and carries `--continued`, the underlay does not repeat it, the band count is seat-based, the ARIA label names the span).
- `npm run test:mutation` covers `StackHelper`; the fit change is in `StackHelper`, so run it.

## Decisions

1. **Unknown carrier names fall back to `Pallet`**, the property default, with a warning.
2. **`carrierFrontOpacity` is a control property.** It is bindable, so a playground or app setting can drive it, and it matches `dimmedLayerOpacity`. The front group's `opacity` remains overridable from CSS.
3. **Carriers always draw their full hardware; the max-height guide draws on top.** The cage top is physical hardware; the guide is a loading rule with its own exceeded state. A carrier that changed shape when the guide is toggled would misrepresent the hardware, and the two heights often differ in practice (mesh box walls sit below the allowed load height; a roll cage's load limit is often below its top rail). Because the guide renders after the carrier front, a coinciding dashed guide reads as "this rail is also the limit", and its exceeded colour stays visible. No API is added for this, and the carrier context has no `showMaxHeight` field. Verify the coinciding case visually during implementation.

## Deferred: carrier-aware placement validation

The library checks items against the rectangular envelope (`overhang`, `maxHeight`, collisions) but not against a carrier's shape. The ULD demo validates the slope itself (`fitsUldContour`) and sets the `error` state. A carrier hook such as `fits(box): boolean` feeding the snapshot and `checkPlacement` would make this generic. It is left out until a second non-rectangular carrier needs it, and it should be designed together with the tray sections below, which raise the same question.

## Deferred: flat ASRS carriers (tablar, Eurobox)

Shuttle-based automated storage and retrieval systems move flat trays (tablars) and Euroboxes (600 × 400, half-size 400 × 300). They hold one level: even when an automotive tray physically stacks parts, the system never distinguishes levels. What matters is **sections**, compartments separated by dividers.

The stack views are layer-centric (`layer`, layer bands, `activeLayer`), so this is not really stacking. `CompartmentGrid` / `CellGrid` already cover the top-down, pick/pack view of such trays. A demo carrier could still show that the 3D views handle a flat, sectioned carrier:

- A `Tray` carrier with low walls (`getWallHeight` small) that draws divider walls from its own configuration.
- Open question: are sections purely visual (carrier geometry), or data that placement validation should respect (an item must fit inside one section)? The second would make it a model concept, not a carrier concept.

Revisit after the carrier registry ships.
