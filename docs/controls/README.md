> [Docs](../README.md) › Controls (`gridvis` & `stackvis`)

# Spatial Controls (`gridvis` & `stackvis`)

Two control families for warehouse and spatial visualization:

- **`gridvis`** (`CellGrid`, `BasicCellGrid`, `CompartmentGrid`, `DynamicGrid`): 2D discrete and topological grids.
- **[`stackvis`](stackvis.md)** (`StackIsoView`, `StackElevationView`, `StackLayerView`, `StackItem`): 3D physical-coordinate stacking on load carriers with synced 2D elevation and layer projections.

## Separation of Concerns: Domain Rules vs. Spatial UI

These controls separate **warehouse business rules** from **spatial presentation and interaction**:

- **Backend / consumer owns business rules:** SAP EWM/TM entities (`HU`, `HUTYP`, `LogPos`, `/SCWM/PACKSPEC`), 3D palletization or cartonization solvers, weight/stackability/hazmat/movement-block rules, and persistence.
- **Controls own spatial UX:** grid or 3D coordinate projection, selection and layer focus, pointer/keyboard interaction, and visual state, overhang, or clearance cues.
- **Boundary:** the consumer maps domain records into normalized spatial properties; controls render them and fire cancelable intent events (`dropRequested`, `itemPress`, `layerSelect`) without coupling to a specific backend schema.

## Business Scenario to Control Mental Model

| Business / Warehouse Scenario                                                   | Spatial Model                                                        | Control                                                                            | Consumer / Backend Owns                                                                           |
| :------------------------------------------------------------------------------ | :------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| Shelf, tray, or rack-level arrangement (drag, rotate, resize, HU-in-HU nesting) | 2D discrete grid, user-rearrangeable                                 | `CellGrid` (`BasicCellGrid` without rotation, nesting, or resize)                  | HU hierarchy (`parentKey`), movement blocks (`movable`/`displaceable`), persistence               |
| Pick-to-tote, put-to-tote, put-wall cubbies                                     | 2D fixed subdivided container (`LogPos`)                             | `CompartmentGrid`                                                                  | `HUTYP` to grid/span mapping, `LogPos`, pick/put highlight (`selectedKey`, `state`)               |
| Storage-bin face, rack topology, floor or bay map                               | 2D backend-emitted topology with gap redistribution                  | `DynamicGrid`                                                                      | Bin coordinates (`gridX`/`gridY`, spans, presence), fill policy, bin status                       |
| Pallet build inspection, TM Package Builder output, layer-by-layer loading      | 3D physical `(x, y, z)` coordinates + 2D layer/elevation projections | [`stackvis`](stackvis.md) (`StackIsoView`, `StackElevationView`, `StackLayerView`) | 3D placement solver / TM Package Builder coordinates, weight/stability rules, operational `state` |

## Controls & Shared Contracts

| Document                                | What it covers                                                                                        |
| :-------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| [`CellGrid`](cellgrid.md)               | CSS-Grid with rotation (0/90/180/270), DnD, `NearestFit`, swap-displacement, nesting, resize          |
| [`BasicCellGrid`](basiccellgrid.md)     | Baseline CSS-Grid + DnD without rotation, nesting, or resize                                          |
| [`CompartmentGrid`](compartmentgrid.md) | Multi-compartment handling units (totes, divided bins) with `startCorner` & selection                 |
| [`DynamicGrid`](dynamicgrid.md)         | Adaptive Track Redistribution (ATR) grid driven by [`GridEngine`](../architecture/grid-engine.md)     |
| [`stackvis`](stackvis.md)               | Synced 3D isometric, 2D side elevation, and 2D top-down layer views for stacked load carriers         |
| [Shared Contracts](contracts.md)        | Shared enums, placement contract, state styling, validation policy, binding hazards, OData V4 mapping |

## Choosing a gridvis control

> [!TIP]
> **Before going freestyle.** If your use case fits CDS views with SQL Hierarchy, Fiori Elements covers tree and hierarchical reports without freestyle UI5. See [Fiori Elements: complex tree / hierarchical reports](https://community.sap.com/t5/technology-blog-posts-by-members/fiori-elements-complex-tree-hierarchical-reports-challenges-solution-design/ba-p/13484187) for the modern non-freestyle pattern. The blog uses a parametrized CDS table function backed by AMDP to invoke the SQL `HIERARCHY` function, with the parent node passed as a parameter so each fetch returns only the requested subtree. Whether to go freestyle is a separate decision; the `gridvis` family is one freestyle option among many.

The `gridvis` family ships four sibling controls that answer related-but-distinct questions. `CellGrid`, `BasicCellGrid` and `CompartmentGrid` share a CSS-Grid foundation; `DynamicGrid` positions cells absolutely from its engine layout. All four follow the same state-class contract, but differ in their interaction model, data-model anchor, and domain fit.

### Vocabulary

The control names describe the grid, not the fixture a grid happens to model. Consumers arrive with warehouse words or with the names in the Previous name column ([#106](https://github.com/wridgeu/ui5-lib-misc-util/issues/106)). Both map back here, so the right section is easier to find:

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
| `accent` / `Accent`                                              | `design` / `Design`                                                   | Fixture colour (grey steel, blue, red)                        |
| `showDebugGrid`                                                  | `showGrid`                                                            | none                                                          |
| `items` / `itemPress` / `item` (on `CompartmentGrid`)            | `segments` / `segmentPress` / `segment`                               | Compartments / compartment pressed                            |

CSS class roots, CSS custom properties, `data-*` attributes and message bundle keys follow the control names (`ui5MiscUtilCellGrid*`, `--ui5MiscUtilCellGrid-*`, `data-cellgrid-*`, `CELLGRID_*`, and the same pattern for `BasicCellGrid` and `CompartmentGrid`), as do the module paths `gridvis/cellgrid`, `gridvis/basiccellgrid` and `gridvis/compartmentgrid`.

Two terms are ambiguous in the field and worth pinning down. **Tote** usually means a container with fixed dividers, which is what `CompartmentGrid` renders; in some warehouse speech the same word means a loose box sitting on a tray, which is a `CellGridItem`. **Handling unit** spans both sides of the family: a tray is an HU, and so is every box sitting on it. Which control fits follows from whether the contents are rearranged by the user, not from the word used for them.

With [Nesting](./cellgrid.md#nesting-hu-in-hu), a `CellGridItem` is itself a container, so a box holding KLTs is the same control nested rather than a separate one.

`CellGrid` and `BasicCellGrid` answer "what is arranged inside this container?" at the item level. Items are individually addressable and the user can rearrange them via drag-and-drop. Item spans and positions are set by the consumer; `CellGrid` additionally supports rotation (0, 90, 180, 270 degrees), a NearestFit placement mode, and swap-displacement animation.

`CompartmentGrid` answers "how is this container divided and what occupies each compartment?" The compartment structure is inherent to the physical handling unit and is not rearranged by the user. Compartments are addressed by logical position (`logPos`). The interaction model is click-to-highlight and programmatic highlight, not drag.

`DynamicGrid` answers "the backend emits the grid shape; render it with gap redistribution." It is spatially equivalent to a CellGrid at render time but the interaction model is presence flags plus per-row and per-column redistribution, not item placement or drag.

| Concern                  | CellGrid                    | BasicCellGrid              | CompartmentGrid                                          | DynamicGrid                                   |
| ------------------------ | --------------------------- | -------------------------- | -------------------------------------------------------- | --------------------------------------------- |
| Question it answers      | Arrange items in a grid     | Same as CellGrid, baseline | Visualize a container and its compartments               | Render backend-emitted grid shape             |
| Primary interaction      | Drag-and-drop + click       | Drag-and-drop + click      | Click + programmatic highlight                           | Click + placeholder click                     |
| Data-model anchor        | `column` / `row` / spans    | `column` / `row` / spans   | `logPos` + spans                                         | `gridX` / `gridY` / spans + presence          |
| Rotation                 | 0 / 90 / 180 / 270          | None                       | None (four-corner reading-order remap via `startCorner`) | None                                          |
| Rearranged by user       | Yes                         | Yes                        | No                                                       | No                                            |
| Container-level identity | Yes (`title`, `subtitle`)   | Yes (`title`, `subtitle`)  | Yes (`title`, `subtitle`)                                | No (`ariaLabelledBy` association / `tooltip`) |
| Typical use case         | Shelf / freezer layout view | Baseline shelf / freezer   | Pick-to-tote, put-to-tote                                | Backend-topological grids                     |

Rotation is what forces the choice between the two drag-and-drop siblings. A service carrying an orientation per container cannot be read in a formatter and then ignored, because the rotation changes which physical cell a logical coordinate lands in.

For an introduction to handling units, logical positions, and the warehouse flows in which these controls appear, see [`gridvis/compartmentgrid` § Domain context](./compartmentgrid.md#domain-context).
