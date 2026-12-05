> [Docs](../README.md) › [Recipes](README.md) › `spatial/compartmentgrid`

# spatial/compartmentgrid

`CompartmentGrid` visualizes a handling unit as a divided grid of compartments. Each compartment renders as a `CompartmentGridItem` placed by its `logPos` (2-digit SAP EWM coordinate; tens digit is the row, ones digit is the column). Selection is tracked in `selectedKey`; pressing an already-selected compartment toggles it off. The demo has two playgrounds, one above the other: a generic one driven by property bindings and an EWM-flavoured one with a custom header and a four-corner fragment for compartment content. See [API reference § Vocabulary](../controls/README.md#vocabulary) for the warehouse names it goes by.

**Demo view:** [`view/GridvisCompartmentGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml) · [`controller/GridvisCompartmentGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts) · [`fragment/CompartmentGridItemMaterialContent.fragment.xml`](../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml)

**Lib reference:** [spatial/compartmentgrid](../controls/compartmentgrid.md)

## Recipe: four-corner fragment layout inside a compartment

Use a column `FlexBox` with `justifyContent="SpaceBetween"` and `height="100%"` to pin the identity group (material + description) to the top of the cell and the meta group (batch, SLED, quantity) to the bottom. The meta row is an `HBox` with `alignItems="End"` so the `ObjectNumber` sits on the baseline of the last line in the left meta stack. `renderType="Bare"` on both flex containers prevents UI5 from inserting the `.sapMFlexItem` wrappers that otherwise break the percentage-height chain. On a narrow compartment the meta stack (`FlexItemData minWidth="0"`) truncates while the quantity (`shrinkFactor="0"`) keeps its space.

<<< ../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml#doc:compartmentgrid-four-corner

See: [`CompartmentGridItemMaterialContent.fragment.xml`](../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml).

## Recipe: header aggregation override

Setting `title` / `subtitle` on `CompartmentGrid` gets you the default property-based header. When you need richer header content (a status badge alongside the title, an icon, a custom layout), fill the `header` aggregation and the renderer skips the property-based path entirely. The consumer's controls manage their own alignment.

```xml
<compartmentgrid:CompartmentGrid id="demo-compartmentgrid-ewm"
    columns="{ewm>/columns}"
    rows="{ewm>/rows}"
    items="{ewm>/items}">
    <compartmentgrid:header>
        <Title text="{ewm>/huident}" level="H4" />
        <ObjectStatus state="Success" text="{i18n>compartmentgrid.readyToShip}" />
    </compartmentgrid:header>
    <compartmentgrid:CompartmentGridItem
        key="{ewm>huident}" logPos="{ewm>logPos}"
        columnSpan="{ewm>columnSpan}" rowSpan="{ewm>rowSpan}" />
</compartmentgrid:CompartmentGrid>
```

See: [`GridvisCompartmentGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml). The demo grid also binds `cornerShape`, `height`, `width`, `startCorner`, `selectedKey` and `itemPress`, and its item binds `state` and fills `content`; they are trimmed here.

## Recipe: toggle-off selection feedback

`itemPress` fires on both select and deselect. Read `selected` / `nextSelectedKey` (or compare `key` against `previousSelectedKey`) to detect the toggle-off path and surface appropriate feedback.

<<< ../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts#doc:compartmentgrid-item-press

See: [`GridvisCompartmentGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts).

## Known gotchas

- **Responsive sizing prefers `renderType="Bare"` on wrapping FlexBoxes.** A default-renderType FlexBox wrapper around a `CompartmentGrid` injects a `.sapMFlexItem` div sized to content, which breaks the `max-width: 100%` chain and the CompartmentGrid stops shrinking with the viewport. `Bare` skips the wrapper and the chain holds.
- Pressing an already-selected compartment toggles the selection off: `selectedKey` returns to the empty string. `selectionChanged` is `true`; the handler sees `key === previousSelectedKey`.
- Setting `selectedKey` to a value that no current compartment matches is silent: the stored value is kept and no compartment receives the selected class. This supports late-binding scenarios where the target key is known before the compartment data arrives.
- `CompartmentGrid`'s `header` aggregation is sized for identity content (titles, status badges, icons). For toolbars (action buttons, search inputs, multi-control layouts), wrap the CompartmentGrid in `sap.m.Panel` and use its `headerToolbar` aggregation.
- `columns` and `rows` are clamped to `1..9`: values below 1 clamp to 1 and values above 9 clamp to 9, each with a console warning. `logPos` outside the 11..99 range (or with a 0 in the ones place) is rejected, not clamped: the compartment is not placed.
