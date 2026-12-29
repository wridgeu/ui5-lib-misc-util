# Spatial Controls (`spatial/*`)

Two visualization groups under `ui5.misc.util.spatial`:

- **2D grids** (`spatial/cellgrid`, `spatial/basiccellgrid`, `spatial/compartmentgrid`, `spatial/dynamicgrid`): 2D discrete and topological grids.
- **[`spatial/stack`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md)** (`StackIsoView`, `StackElevationView`, `StackLayerView`, `StackItem`): 3D physical-coordinate stacking on load carriers with synced 2D elevation and layer projections.

The controls own spatial projection, interaction, and visual state. Your application or backend owns domain rules (SAP EWM/TM entities, placement solvers, movement blocks, persistence) and maps records to normalized properties.

- **Topological vs. metric scaling:** The 2D grid controls are topological. Cell proportions follow CSS `cellWidth`/`cellHeight` tracks or the container aspect ratio, and `DynamicGrid` redistributes percentage space across gaps. The `spatial/stack` controls are metric, using a `1:N` isotropic scale across X, Y, and Z in the caller's linear `unitLabel`.

## Business Scenario to Control Mental Model

| Business / Warehouse Scenario                                                   | Spatial Model                                                        | Control                                                                                 | Consumer / Backend Owns                                                                           |
| :------------------------------------------------------------------------------ | :------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| Shelf, tray, or rack-level arrangement (drag, rotate, resize, HU-in-HU nesting) | 2D discrete grid, user-rearrangeable                                 | `CellGrid` (`BasicCellGrid` without rotation, nesting, or resize)                       | HU hierarchy (`parentKey`), movement blocks (`movable`/`displaceable`), persistence               |
| Pick-to-tote, put-to-tote, put-wall cubbies                                     | 2D fixed subdivided container (`LogPos`)                             | `CompartmentGrid`                                                                       | `HUTYP` to grid/span mapping, `LogPos`, pick/put highlight (`selectedKey`, `state`)               |
| Storage-bin face, rack topology, floor or bay map                               | 2D backend-emitted topology with gap redistribution                  | `DynamicGrid`                                                                           | Bin coordinates (`gridX`/`gridY`, spans, presence), fill policy, bin status                       |
| Pallet build inspection, TM Package Builder output, layer-by-layer loading      | 3D physical `(x, y, z)` coordinates + 2D layer/elevation projections | [`spatial/stack`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md) (`StackIsoView`, `StackElevationView`, `StackLayerView`) | 3D placement solver / TM Package Builder coordinates, weight/stability rules, operational `state` |

## Controls & Shared Contracts

| Document                                | What it covers                                                                                        |
| :-------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| [`CellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md)               | CSS-Grid with rotation (0/90/180/270), DnD, `NearestFit`, swap-displacement, nesting, resize          |
| [`BasicCellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/basiccellgrid.md)     | Baseline CSS-Grid + DnD without rotation, nesting, or resize                                          |
| [`CompartmentGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md) | Multi-compartment handling units (totes, divided bins) with `startCorner` & selection                 |
| [`DynamicGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/dynamicgrid.md)         | Adaptive Track Redistribution (ATR) grid driven by [`GridEngine`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/grid-engine.md)     |
| [`spatial/stack`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md)          | Synced 3D isometric, 2D side elevation, and 2D top-down layer views for stacked load carriers         |
| [Shared Contracts](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md)        | Shared enums, placement contract, state styling, validation policy, binding hazards, OData V4 mapping |

## Choosing a 2D grid control

> [!TIP]
> **Before going freestyle.** If your use case fits CDS views with SQL Hierarchy, Fiori Elements covers tree and hierarchical reports without freestyle UI5. See [Fiori Elements: complex tree / hierarchical reports](https://community.sap.com/t5/technology-blog-posts-by-members/fiori-elements-complex-tree-hierarchical-reports-challenges-solution-design/ba-p/13484187) for the modern non-freestyle pattern. The blog uses a parametrized CDS table function backed by AMDP to invoke the SQL `HIERARCHY` function. It passes the parent node as a parameter so each fetch returns only the requested subtree. Whether to go freestyle is a separate decision; the spatial 2D grid family is one freestyle option among many.

All four 2D grid controls share the same state-class contract, but they differ in layout model, data-model anchor, and interaction: `CellGrid`, `BasicCellGrid`, and `CompartmentGrid` use CSS Grid, while `DynamicGrid` positions cells absolutely from `GridEngine`.

### Vocabulary

The control names describe the grid, not the fixture a grid models. Consumers arrive with warehouse terms or with the names in the Previous name column ([#106](https://github.com/wridgeu/ui5-lib-misc-util/issues/106)). Both map back here so you can find the right section quickly:

| Control               | Previous name        | Also known as (warehouse and other use cases)                                                                                                                                    |
| --------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CellGrid`            | `AdvancedTablar`     | Tablar (German for shelf board or tray), tray, shelf, shelf board, rack level, storage surface, pallet footprint, freezer or cold-room layout, top-level HU, load carrier layout |
| `CellGridItem`        | `AdvancedTablarItem` | Box, KLT (small load carrier), carton, case, crate, sub-HU, nested HU, placed good                                                                                               |
| `BasicCellGrid`       | `Tablar`             | The same fixtures as `CellGrid` where rotation, nesting, resize and placement modes are not needed                                                                               |
| `BasicCellGridItem`   | `TablarItem`         | The same goods as `CellGridItem`                                                                                                                                                 |
| `CompartmentGrid`     | `Tote`               | Tote, divided bin, compartment box, divided crate, multi-compartment HU, put-wall cubby, sorting tray, pick-to-tote or put-to-tote container                                     |
| `CompartmentGridItem` | `ToteSegment`        | Compartment, segment, divider slot, cubby, sub-HU at a logical position (`LogPos`)                                                                                               |
| `DynamicGrid`         | unchanged            | Storage-bin layout, rack face, server rack, parking map, seating plan, lab tray, any grid whose shape the backend emits                                                          |

The members and values that carried the same fixture framing moved with the controls:

| Term here                                                        | Previous term                                                         | Warehouse term                                                |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| Nesting                                                          | Stacking                                                              | HU-in-HU, packing an HU into a higher-level HU                |
| `parentKey`                                                      | `stackParentKey`                                                      | Higher-level HU, parent HU                                    |
| `getChildItems()` / `getAncestorItems()` / `getChildItemCount()` | `getStackChildren()` / `getStackAncestors()` / `getStackChildCount()` | Packed HUs / HU hierarchy / number of packed HUs              |
| `DropAction` `"Nest"` / `"Unnest"`                               | `"stack"` / `"unstack"`                                               | Pack / unpack, repack across containers                       |
| `DropAction` `"Move"` / `"Swap"` / `"Blocked"`                   | `"move"` / `"swap"` / `"blocked"`                                     | Relocate / exchange positions / no-drop                       |
| `movable` + `displaceable` (item)                                | `locked`                                                              | Pinned, blocked for movement (EWM movement block), fixed slot |
| `visible` (item)                                                 | `present`                                                             | Placed, has a position on the fixture                         |
| `accent` / `Accent`                                              | `design` / `Design`                                                   | Fixture color (gray steel, blue, red)                         |
| `showDebugGrid`                                                  | `showGrid`                                                            | none                                                          |
| `items` / `itemPress` / `item` (on `CompartmentGrid`)            | `segments` / `segmentPress` / `segment`                               | Compartments / compartment pressed                            |

CSS class roots, CSS custom properties, `data-*` attributes, and message bundle keys follow the control names (`ui5MiscUtilCellGrid*`, `--ui5MiscUtilCellGrid-*`, `data-cellgrid-*`, `CELLGRID_*`). `BasicCellGrid` and `CompartmentGrid` follow the same pattern, as do the module paths `spatial/cellgrid`, `spatial/basiccellgrid`, and `spatial/compartmentgrid`.

Two field terms are ambiguous and worth defining. **Tote** usually means a container with fixed dividers, which `CompartmentGrid` renders. In some warehouse speech, the same word means a loose box on a tray, which is a `CellGridItem`. **Handling unit** spans both sides of the family: a tray is an HU, and every box on it is also an HU. Choose the control based on whether the user rearranges the contents, not on the warehouse word.

With [Nesting](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#nesting-hu-in-hu), a `CellGridItem` is itself a container. A box that holds KLTs uses the same control nested rather than a separate control.

`CellGrid` and `BasicCellGrid` answer "what is arranged inside this container?" at the item level. Items are individually addressable, and the user can rearrange them by drag-and-drop. The consumer sets item spans and positions. `CellGrid` also supports rotation (0, 90, 180, 270 degrees), a `NearestFit` placement mode, and swap-displacement animation.

`CompartmentGrid` answers "how is this container divided and what occupies each compartment?" The compartment structure is fixed to the physical handling unit, so the user does not rearrange it. Compartments use logical positions (`logPos`). The interaction model is click-to-highlight and programmatic highlight, not drag.

`DynamicGrid` answers "the backend emits the grid shape; render it with gap redistribution." At render time it is spatially equivalent to `CellGrid`. Its interaction model uses presence flags with per-row and per-column redistribution, not item placement or drag.

| Concern                  | CellGrid                    | BasicCellGrid              | CompartmentGrid                                          | DynamicGrid                                   |
| ------------------------ | --------------------------- | -------------------------- | -------------------------------------------------------- | --------------------------------------------- |
| Question it answers      | Arrange items in a grid     | Same as CellGrid, baseline | Visualize a container and its compartments               | Render backend-emitted grid shape             |
| Primary interaction      | Drag-and-drop + click       | Drag-and-drop + click      | Click + programmatic highlight                           | Click + placeholder click                     |
| Data-model anchor        | `column` / `row` / spans    | `column` / `row` / spans   | `logPos` + spans                                         | `gridX` / `gridY` / spans + presence          |
| Rotation                 | 0 / 90 / 180 / 270          | None                       | None (four-corner reading-order remap via `startCorner`) | None                                          |
| Rearranged by user       | Yes                         | Yes                        | No                                                       | No                                            |
| Container-level identity | Yes (`title`, `subtitle`)   | Yes (`title`, `subtitle`)  | Yes (`title`, `subtitle`)                                | No (`ariaLabelledBy` association / `tooltip`) |
| Typical use case         | Shelf / freezer layout view | Baseline shelf / freezer   | Pick-to-tote, put-to-tote                                | Backend-topological grids                     |

Rotation determines the choice between the two drag-and-drop siblings. Do not read a container orientation in a formatter and then ignore it. Rotation changes which physical cell a logical coordinate maps to.

For an introduction to handling units, logical positions, and the warehouse flows in which these controls appear, see [`spatial/compartmentgrid` § Domain context](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md#domain-context).
