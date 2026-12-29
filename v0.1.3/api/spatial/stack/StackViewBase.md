# `ui5/misc/util/spatial/stack/StackViewBase`

Source: [`packages/lib/src/spatial/stack/StackViewBase.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackViewBase.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackViewBase)

```ts
import StackViewBase from "ui5/misc/util/spatial/stack/StackViewBase";
```

#### `StackViewBase` (abstract control, default export, @since 0.1.0)

Abstract base control for `spatial/stack` views (`StackIsoView`, `StackElevationView`, `StackLayerView`).

Extends: `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `width: sap.ui.core.CSSSize = ""`, `height: sap.ui.core.CSSSize = ""`, `title: string = ""`, `subtitle: string = ""`, `headerTextAlign: sap.ui.core.TextAlign = "Begin"`, `cornerShape: ui5.misc.util.spatial.CornerShape = "Rounded"`, `baseLength: float = 1200`, `baseWidth: float = 800`, `maxHeight: float = 0`, `maxHeightMode: ui5.misc.util.spatial.stack.StackLimitMode = "Load"`, `maxHeightLabel: string = ""`, `carrierHeight: float = 0`, `maxVolume: float = 0`, `tareWeight: float = 0`, `maxWeight: float = 0`, `maxWeightMode: ui5.misc.util.spatial.stack.StackLimitMode = "Total"`, `weightUnit: string = "kg"`, `carrier: ui5.misc.util.spatial.stack.StackCarrier = "Pallet"`, `carrierFrontOpacity: float = 0.35`, `baseHeight: float = 144`, `unitLabel: string = "mm"`, `selectedKey: string = ""`, `selectionEnabled: boolean = true`, `activeLayer: int = 0`, `orientation: ui5.misc.util.spatial.stack.StackOrientation = "Front"`, `showLabels: ui5.misc.util.spatial.stack.StackLabelMode = "Auto"`, `showOverhang: boolean = true`, `showMaxHeight: boolean = true`, `showSequence: boolean = true`

Aggregations: `items: ui5.misc.util.spatial.stack.StackItem` (0..n, default), `header: sap.ui.core.Control` (0..n)

Associations: `ariaLabelledBy: sap.ui.core.Control` (0..n)

Events: `itemPress({ item: ui5.misc.util.spatial.stack.StackItem, key: string, layer: int, selected: boolean, previousSelectedKey: string, nextSelectedKey: string, selectionChanged: boolean, browserEvent: object })` (cancelable synchronously with `preventDefault()`), `layerSelect({ layer: int, previousLayer: int, layerChanged: boolean, browserEvent: object })` (cancelable synchronously with `preventDefault()`)

Base constructor (subclasses only): `StackViewBase(idOrSettings?: string | $StackViewBaseSettings | undefined): StackViewBase`

Initializes the shared state of a concrete stack view through `sap.ui.core.Control`. Subclasses pass settings described by `$StackViewBaseSettings`.

Base constructor (subclasses only): `StackViewBase(id?: string | undefined, settings?: $StackViewBaseSettings | undefined): StackViewBase`

Methods:

- `setProperty(sPropertyName: string, oValue: unknown, bSuppressInvalidate?: boolean | undefined): this` — Invalidates the cached stack snapshot when a geometry or capacity setting changes.
- `getStackSnapshot(): StackSnapshot` — Computes and returns the cached normalized 3D stack snapshot (resolved layers, overhang flags, load/overall height, volume, weight, and max-height status) for the current `items`. Deduplicates `sap/base/Log` warnings per control instance across refreshes.
- `checkPlacement(x: number, y: number, z: number, length: number, width: number, height: number, excludeKey?: string | undefined): StackPlacementCheck` — Evaluates whether a candidate 3D item fits on this carrier without overhang, max-height violation, or 3D collision against current visible items.
- `rotateClockwise(): this` — Rotates `orientation` 90° clockwise (`Front -> Right -> Back -> Left -> Front`).
- `rotateCounterClockwise(): this` — Rotates `orientation` 90° counter-clockwise (`Front -> Left -> Back -> Right -> Front`).
- `resolveShapeRenderer(shape: StackShape): StackShapeRenderer` — Resolves a `StackShapeRenderer` by name. Subclasses can override this hook for instance-scoped shape customization without mutating the global registry.
- `resolveCarrierRenderer(carrier: StackCarrier): StackCarrierRenderer` — Resolves a `StackCarrierRenderer` by name. Subclasses can override this hook for instance-scoped carrier customization without mutating the global registry.
- `getCarrierWallHeight(snapshot?: StackSnapshot, carrier?: StackCarrierRenderer, carrierGeo?: StackCarrierGeometry | undefined): number` — Returns the carrier's non-negative wall height in world units (`0` when the carrier has no walls). For walled carriers, uses the bindable `carrierHeight` property when `> 0`, otherwise defers to `carrier.getWallHeight()`. Views include it in auto-fit.
- `buildItemAriaLabel(box: NormalizedStackBox): string` — Builds a localized screen-reader description for one normalized item.
- `protected announcePolite(message: string): void` — Announces a polite screen-reader status update via UI5 `InvisibleMessage`.
- `protected activateItem(item: StackItem, layer: number, browserEvent?: Event | undefined): void` — Activates an item, firing cancelable `itemPress` and updating `selectedKey` when `selectionEnabled` is `true` and the event is not prevented.
- `protected activateLayer(nextLayer: number, browserEvent?: Event | undefined): void` — Activates a layer band, firing cancelable `layerSelect` and updating `activeLayer` when not prevented.
- `protected getFocusableItemElements(): Element[]` — Returns all rendered focusable item elements owned by this control.
- `protected resolveStackItem(el: Element): StackItem | null` — Resolves a rendered item DOM element back to its owning `StackItem` instance, verifying parent ownership so nested views never leak events.
- `clientToSvg(clientX: number, clientY: number): Point2D | null` — Converts viewport client coordinates (`clientX`, `clientY`) into SVG `viewBox` coordinates, accounting for CSS scaling and `preserveAspectRatio="xMidYMid meet"` letterboxing.
- `protected focusItemAt(index: number): void` — Moves roving `tabindex` and browser focus to the item at `index`.
- `protected syncRovingTabIndex(): void` — Synchronizes roving `tabindex="0"` onto the focused or selected item element.
- `protected onLayerBandTap(layer: number, browserEvent?: Event | undefined): void` — Hook for subclasses that render clickable layer bands (e.g. `StackElevationView`).
