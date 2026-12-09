> [Docs](../README.md) › [Recipes](README.md) › `spatial/compartmentgrid`

# spatial/compartmentgrid

`CompartmentGrid` renders a handling unit as a divided grid of compartments. Each `CompartmentGridItem` is placed by its `logPos`, a 2-digit SAP EWM coordinate where the tens digit is the row and the ones digit is the column. `selectedKey` tracks selection, and pressing an already-selected compartment toggles it off. The demo includes three sections: a property-bound generic playground, an EWM grid with a custom header and four-corner content fragment, and a 1×N virtual pick/put light bar. See [API reference § Vocabulary](../controls/README.md#vocabulary) for warehouse terminology.

**Demo:** [`GridvisCompartmentGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml) · [`GridvisCompartmentGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts) · [`CompartmentGridItemMaterialContent.fragment.xml`](../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml) · [`CompartmentGridLightBarSlot.fragment.xml`](../../packages/demo-app/webapp/fragment/CompartmentGridLightBarSlot.fragment.xml) · [`formatter.ts`](../../packages/demo-app/webapp/model/formatter.ts)

**Lib reference:** [spatial/compartmentgrid](../controls/compartmentgrid.md)

## Recipe: four-corner fragment layout inside a compartment

Use a column `FlexBox` with `justifyContent="SpaceBetween"` and `height="100%"` to pin the identity group (material and description) to the top and the metadata group (batch, SLED, quantity) to the bottom. Place the metadata row in an `HBox` with `alignItems="End"` so `ObjectNumber` aligns with the bottom baseline of the left stack. Set `renderType="Bare"` on both flex containers so UI5 does not insert `.sapMFlexItem` wrappers that break percentage heights. On narrow compartments, the metadata stack (`FlexItemData minWidth="0"`) truncates while the quantity (`shrinkFactor="0"`) keeps its space.

<<< ../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml#doc:compartmentgrid-four-corner

See: [`CompartmentGridItemMaterialContent.fragment.xml`](../../packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml).

## Recipe: header aggregation override

Set `title` and `subtitle` on `CompartmentGrid` for the default property-based header. For richer header content (such as a status badge, icons, or custom layout), fill the `header` aggregation instead. When `header` is non-empty, the renderer skips the property-based header, and your controls manage their own alignment.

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

See: [`GridvisCompartmentGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml). For brevity, this snippet omits `CompartmentGrid` properties (`cornerShape`, `height`, `width`, `startCorner`, `selectedKey`, `itemPress`) and `CompartmentGridItem` properties (`state`, `content`).

## Recipe: toggle-off selection feedback

`itemPress` fires on both select and deselect. Read `selected` / `nextSelectedKey` (or compare `key` against `previousSelectedKey`) to detect the toggle-off path and surface appropriate feedback.

<<< ../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts#doc:compartmentgrid-item-press

See: [`GridvisCompartmentGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts).

## Recipe: 1×N virtual pick/put light bar

Compose a virtual Pick-to-Light or Put-to-Light bar from `CompartmentGrid` for stations without hardware LEDs, or to mirror hardware state on an overhead monitor above a row of totes.

Set `rows="1"` and `columns="5"` (up to `9` slots with `logPos` `11..19`; for more than 9 slots, use [`BasicCellGrid`](gridvis-basiccellgrid.md) with `rows="1"`). Set `selectionEnabled="false"` so clicking or pressing Enter/Space on a lit slot fires `itemPress` to confirm the put without toggling a selection ring.

Bind each item's `state` to custom modifiers (`lightbar-dim`, `lightbar-opA`, `lightbar-opB`, `lightbar-done`) styled with top-edge LED accents in [`gridvis-states.css`](../../packages/demo-app/webapp/css/gridvis-states.css). Inside the slot fragment, pair a directional arrow (`sap-icon://arrow-down`), confirmation icon (`sap-icon://accept`), inverted `ObjectStatus` operator tags, and large quantity text readable from 1–2 m away. In `itemPress`, update slot leaf properties in place so UI5 keeps the DOM element and keyboard focus intact.

<<< ../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml#doc:compartmentgrid-lightbar-xml

<<< ../../packages/demo-app/webapp/fragment/CompartmentGridLightBarSlot.fragment.xml#doc:compartmentgrid-lightbar-slot

<<< ../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts#doc:compartmentgrid-lightbar-press

See: [`GridvisCompartmentGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml), [`CompartmentGridLightBarSlot.fragment.xml`](../../packages/demo-app/webapp/fragment/CompartmentGridLightBarSlot.fragment.xml), [`GridvisCompartmentGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts), [`gridvis-states.css`](../../packages/demo-app/webapp/css/gridvis-states.css).

## Known gotchas

- **Use `renderType="Bare"` on wrapping `FlexBox` containers.** A default `FlexBox` injects a `.sapMFlexItem` div sized to content, which breaks `max-width: 100%` and stops `CompartmentGrid` from shrinking with the viewport. Setting `renderType="Bare"` omits that wrapper and keeps responsive sizing intact.
- **Pressing an already-selected compartment toggles selection off.** `selectedKey` resets to `""`, `selectionChanged` is `true`, and the handler receives `key === previousSelectedKey`.
- **Setting `selectedKey` to an unmatched value is silent.** The control keeps the stored value and selects no compartment. This supports late binding when the target key is known before compartment data arrives.
- **Keep `header` focused on identity content.** Use it for titles, status badges, and icons. For toolbars (action buttons, search inputs, or multi-control layouts), wrap `CompartmentGrid` in `sap.m.Panel` and use `headerToolbar`.
- **`columns` and `rows` clamp to `1..9`, while invalid `logPos` values are rejected.** Values below 1 clamp to 1 and values above 9 clamp to 9 with a console warning. A `logPos` outside `11..99` (or ending in `0`) is rejected and the compartment is not placed.
