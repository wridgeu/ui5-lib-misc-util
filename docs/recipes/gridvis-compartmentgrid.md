> [Docs](../README.md) › [Recipes](README.md) › `gridvis/compartmentgrid`

# gridvis/compartmentgrid

`CompartmentGrid` visualizes a handling unit as a divided grid of compartments. Each compartment renders as a `CompartmentGridItem` placed by its `logPos` (2-digit SAP EWM coordinate; tens digit is the row, ones digit is the column). Selection is tracked in `selectedKey`; pressing an already-selected compartment toggles it off. The demo has two playgrounds side by side: a generic one driven by property bindings and an EWM-flavoured one with a custom header and a four-corner fragment for compartment content. See [API reference § Vocabulary](../controls/README.md#vocabulary) for the warehouse names it goes by.

**Demo view:** [`view/GridvisCompartmentGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml) · [`controller/GridvisCompartmentGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts) · [`fragment/CompartmentGridItemMaterialContent.fragment.xml`](../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml)

**Lib reference:** [gridvis/compartmentgrid](../controls/compartmentgrid.md)

## Recipe: four-corner fragment layout inside a compartment

Use a column `FlexBox` with `justifyContent="SpaceBetween"` and `height="100%"` to pin the identity group (material + description) to the top of the cell and the meta group (batch, SLED, quantity) to the bottom. The meta row is an `HBox` with `alignItems="End"` so the `ObjectNumber` sits on the baseline of the last line in the left meta stack. `renderType="Bare"` on both flex containers prevents UI5 from inserting the `.sapMFlexItem` wrappers that otherwise break the percentage-height chain.

```xml
<FlexBox direction="Column" justifyContent="SpaceBetween" height="100%" renderType="Bare" class="sapUiTinyMargin">
    <VBox renderType="Bare">
        <Label text="{ewm>matnr}" design="Bold" />
        <Text text="{ewm>description}" maxLines="1" />
    </VBox>
    <HBox justifyContent="SpaceBetween" alignItems="End" renderType="Bare">
        <VBox renderType="Bare">
            <Text text="{ewm>batch}" maxLines="1" />
            <Text text="SLED {ewm>sled}" maxLines="1" />
        </VBox>
        <ObjectNumber number="{ewm>quantity}" unit="{ewm>uom}" />
    </HBox>
</FlexBox>
```

See: [`CompartmentGridItemMaterialContent.fragment.xml` lines 7-19](../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml#L7-L19).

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

See: [`GridvisCompartmentGrid.view.xml` lines 196-222](../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml#L196-L222). The demo grid also binds `cornerShape`, `height`, `width`, `startCorner`, `selectedKey` and `itemPress`, and its item binds `state` and fills `content`; they are trimmed here.

## Recipe: toggle-off selection feedback

`itemPress` fires on both select and deselect. Compare `key` against `previousSelectedKey` to detect the toggle-off path and surface appropriate feedback.

```typescript
public onItemPress(event: CompartmentGrid$ItemPressEvent): void {
    const key = event.getParameter("key");
    const item = event.getParameter("item");
    const previousSelectedKey = event.getParameter("previousSelectedKey");
    const label = item?.getTitle() || key;
    const isToggleOff = key === previousSelectedKey;
    MessageToast.show(isToggleOff ? `Deselected ${label}` : `Selected ${label}`);
}
```

See: [`GridvisCompartmentGrid.controller.ts` lines 433-446](../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts#L433-L446).

## Known gotchas

- **Responsive sizing prefers `renderType="Bare"` on wrapping FlexBoxes.** A default-renderType FlexBox wrapper around a `CompartmentGrid` injects a `.sapMFlexItem` div sized to content, which breaks the `max-width: 100%` chain and the CompartmentGrid stops shrinking with the viewport. `Bare` skips the wrapper and the chain holds.
- Pressing an already-selected compartment toggles the selection off: `selectedKey` returns to the empty string. `selectionChanged` is `true`; the handler sees `key === previousSelectedKey`.
- Setting `selectedKey` to a value that no current compartment matches is silent: the stored value is kept and no compartment receives the selected class. This supports late-binding scenarios where the target key is known before the compartment data arrives.
- `CompartmentGrid`'s `header` aggregation is sized for identity content (titles, status badges, icons). For toolbars (action buttons, search inputs, multi-control layouts), wrap the CompartmentGrid in `sap.m.Panel` and use its `headerToolbar` aggregation.
- `columns` and `rows` hard-cap at 9: values above 9 are clamped with a console warning. `logPos` outside the 11..99 range (or with a 0 in the ones place) is rejected, not clamped: the compartment is not placed.
