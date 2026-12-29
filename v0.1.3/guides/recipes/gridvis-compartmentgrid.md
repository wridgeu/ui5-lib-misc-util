# spatial/compartmentgrid

`CompartmentGrid` renders a handling unit as a divided grid of compartments. Each `CompartmentGridItem` is placed by its `logPos`, a 2-digit SAP EWM coordinate where the tens digit is the row and the ones digit is the column. `selectedKey` tracks selection, and pressing an already-selected compartment toggles it off. The demo includes three sections: a property-bound generic playground, an EWM grid with a custom header and four-corner content fragment, and a 1×N virtual pick/put light bar. See [API reference § Vocabulary](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/index.md#vocabulary) for warehouse terminology.

**Demo:** [`GridvisCompartmentGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml) · [`GridvisCompartmentGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts) · [`CompartmentGridItemMaterialContent.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml) · [`CompartmentGridLightBarSlot.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/fragment/CompartmentGridLightBarSlot.fragment.xml) · [`formatter.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/formatter.ts)

**Lib reference:** [spatial/compartmentgrid](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md)

## Recipe: four-corner fragment layout inside a compartment

Use a column `FlexBox` with `justifyContent="SpaceBetween"` and `height="100%"` to pin the identity group (material and description) to the top and the metadata group (batch, SLED, quantity) to the bottom. Place the metadata row in an `HBox` with `alignItems="End"` so `ObjectNumber` aligns with the bottom baseline of the left stack. Set `renderType="Bare"` on both flex containers so UI5 does not insert `.sapMFlexItem` wrappers that break percentage heights. On narrow compartments, the metadata stack (`FlexItemData minWidth="0"`) truncates while the quantity (`shrinkFactor="0"`) keeps its space.

```xml
<FlexBox direction="Column" justifyContent="SpaceBetween" height="100%" renderType="Bare" class="sapUiTinyMargin">
	<VBox renderType="Bare">
		<Label text="{ewm>matnr}" design="Bold" />
		<Text text="{ewm>description}" maxLines="1" />
	</VBox>
	<HBox justifyContent="SpaceBetween" alignItems="End" renderType="Bare">
		<VBox renderType="Bare">
			<layoutData>
				<FlexItemData minWidth="0" />
			</layoutData>
			<Text text="{ewm>batch}" maxLines="1" />
			<Text text="{i18n>ewmPackstation.sledPrefix} {ewm>sled}" maxLines="1" />
		</VBox>
		<ObjectNumber number="{ewm>quantity}" unit="{ewm>uom}">
			<layoutData>
				<FlexItemData shrinkFactor="0" />
			</layoutData>
		</ObjectNumber>
	</HBox>
</FlexBox>
```

See: [`CompartmentGridItemMaterialContent.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml).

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

See: [`GridvisCompartmentGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml). For brevity, this snippet omits `CompartmentGrid` properties (`cornerShape`, `height`, `width`, `startCorner`, `selectedKey`, `itemPress`) and `CompartmentGridItem` properties (`state`, `content`).

## Recipe: toggle-off selection feedback

`itemPress` fires on both select and deselect. Read `selected` / `nextSelectedKey` (or compare `key` against `previousSelectedKey`) to detect the toggle-off path and surface appropriate feedback.

```ts
public onItemPress(event: CompartmentGrid$ItemPressEvent): void {
	const key = event.getParameter("key");
	const item = event.getParameter("item");
	const playgroundModel = this.playground();
	if (playgroundModel.getProperty("/vetoSelection") && item?.getState() === "error") {
		event.preventDefault();
		this.logEvent(`Item press vetoed: ${key} (state error)`);
		return;
	}
	const selectionChanged = event.getParameter("selectionChanged");
	const previousSelectedKey = event.getParameter("previousSelectedKey");
	const label = item?.getTitle() || key;
	const isToggleOff = key === previousSelectedKey;
	MessageToast.show(isToggleOff ? `Deselected ${label}` : `Selected ${label}`);
	const entry = [`Item pressed: ${label === key ? key : `${label} (${key})`}`];
	if (previousSelectedKey) entry.push(`previous selection: ${previousSelectedKey}`);
	if (!selectionChanged) entry.push("selection unchanged");
	this.logEvent(entry.join(", "));
}
```

See: [`GridvisCompartmentGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts).

## Recipe: 1×N virtual pick/put light bar

Compose a virtual Pick-to-Light or Put-to-Light bar from `CompartmentGrid` for stations without hardware LEDs, or to mirror hardware state on an overhead monitor above a row of totes.

Set `rows="1"` and `columns="5"` (up to `9` slots with `logPos` `11..19`; for more than 9 slots, use [`BasicCellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-basiccellgrid.md) with `rows="1"`). Set `selectionEnabled="false"` so clicking or pressing Enter/Space on a lit slot fires `itemPress` to confirm the put without toggling a selection ring.

Bind each item's `state` to custom modifiers (`lightbar-dim`, `lightbar-opA`, `lightbar-opB`, `lightbar-done`) styled with top-edge LED accents in [`gridvis-states.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/gridvis-states.css). Inside the slot fragment, pair a directional arrow (`sap-icon://arrow-down`), confirmation icon (`sap-icon://accept`), inverted `ObjectStatus` operator tags, and large quantity text readable from 1–2 m away. In `itemPress`, update slot leaf properties in place so UI5 keeps the DOM element and keyboard focus intact.

```xml
<compartmentgrid:CompartmentGrid
	id="demo-compartmentgrid-lightbar"
	class="demoLightBar"
	columns="{lightBar>/columns}"
	rows="1"
	selectionEnabled="false"
	cornerShape="Rounded"
	width="100%"
	itemPress=".onLightBarItemPress"
	items="{lightBar>/slots}"
>
	<compartmentgrid:header>
		<HBox justifyContent="SpaceBetween" alignItems="Center" wrap="Wrap" width="100%" class="demoLightBarHeader">
			<Title
				text="{parts: [
					'i18n>compartmentgrid.lightBarStationStep',
					'i18n>compartmentgrid.lightBarStationTitle',
					'lightBar>/step',
					'lightBar>/totalSteps'
				], formatter: 'formatter.lightBar.stationStepText'}"
				level="H3"
				titleStyle="H5"
			/>
			<ObjectStatus
				id="lightBarStatus"
				text="{lightBar>/instruction}"
				state="{lightBar>/instructionState}"
			/>
		</HBox>
	</compartmentgrid:header>
	<compartmentgrid:CompartmentGridItem
		key="{lightBar>key}"
		logPos="{lightBar>logPos}"
		state="{lightBar>state}"
	>
		<compartmentgrid:content>
			<core:Fragment fragmentName="demo.util.app.fragment.CompartmentGridLightBarSlot" type="XML" />
		</compartmentgrid:content>
	</compartmentgrid:CompartmentGridItem>
</compartmentgrid:CompartmentGrid>
```

```xml
<FlexBox
	core:require="{
		formatMessage: 'sap/base/strings/formatMessage',
		formatter: 'demo/util/app/model/formatter'
	}"
	direction="Column"
	justifyContent="SpaceBetween"
	height="100%"
	renderType="Bare"
	class="demoLightBarSlot"
>
	<HBox justifyContent="SpaceBetween" alignItems="Center" wrap="Wrap" renderType="Bare" class="demoLightBarHeader">
		<Title text="{lightBar>slotLabel}" level="H4" titleStyle="H6" />
		<ObjectStatus
			text="{path: 'lightBar>operator', formatter: 'formatter.lightBar.operatorTag'}"
			state="{path: 'lightBar>operator', formatter: 'formatter.lightBar.operatorState'}"
			inverted="true"
			visible="{path: 'lightBar>operator', formatter: 'formatter.lightBar.hasOperator'}"
		/>
	</HBox>

	<HBox alignItems="Center" justifyContent="Center" renderType="Bare" class="sapUiTinyMarginTopBottom">
		<core:Icon
			src="sap-icon://arrow-down"
			size="1.25rem"
			decorative="false"
			alt="{parts: ['i18n>compartmentgrid.lightBarCueAlt', 'lightBar>qty', 'lightBar>slotLabel'], formatter: 'formatMessage'}"
			visible="{path: 'lightBar>state', formatter: 'formatter.lightBar.isActive'}"
			class="demoLightBarArrow sapUiTinyMarginEnd"
		/>
		<ObjectNumber
			number="{path: 'lightBar>qty', formatter: 'formatter.lightBar.quantityCue'}"
			state="{path: 'lightBar>operator', formatter: 'formatter.lightBar.operatorState'}"
			emphasized="true"
			visible="{path: 'lightBar>state', formatter: 'formatter.lightBar.isActive'}"
			class="sapMObjectNumberLarge"
		/>
		<ObjectStatus
			icon="sap-icon://accept"
			text="{i18n>compartmentgrid.lightBarDone}"
			state="Success"
			visible="{path: 'lightBar>state', formatter: 'formatter.lightBar.isDone'}"
		/>
	</HBox>

	<HBox justifyContent="SpaceBetween" alignItems="Center" wrap="Wrap" renderType="Bare" class="demoLightBarFooter">
		<Text text="{lightBar>toteId}" maxLines="1" />
		<Text
			text="{i18n>compartmentgrid.lightBarConfirmHint}"
			visible="{path: 'lightBar>state', formatter: 'formatter.lightBar.isActive'}"
			maxLines="1"
		/>
	</HBox>
</FlexBox>
```

```ts
public onLightBarItemPress(event: CompartmentGrid$ItemPressEvent): void {
	const key = event.getParameter("key");
	const slots = this._lightBarModel.getProperty("/slots") as LightBarSlotData[];
	const index = slots.findIndex((slot) => slot.key === key);
	if (index < 0) return;

	const slot = slots[index];
	if (slot.state === "lightbar-done") {
		const msg = `${slot.slotLabel} is already confirmed`;
		MessageToast.show(msg);
		this.announce(msg, InvisibleMessageMode.Polite);
		return;
	}
	if (!slot.operator) {
		const msg = `${slot.slotLabel} is not active`;
		MessageToast.show(msg);
		this.announce(msg, InvisibleMessageMode.Assertive);
		return;
	}

	if (slot.operator === "opA") this._lightBarConfirmedA = true;
	if (slot.operator === "opB") this._lightBarConfirmedB = true;

	// Update the leaf property in place so UI5 keeps the DOM element and keyboard focus intact.
	this._lightBarModel.setProperty(`/slots/${index}/state`, "lightbar-done");
	this._syncLightBarInstruction();

	const operatorTag = lightBarFormatter.operatorTag(slot.operator);
	const toast = `${operatorTag} confirmed: ${slot.qty} into ${slot.slotLabel}`;
	const announcement =
		this._lightBarModel.getProperty("/instructionState") === ValueState.Success
			? `${toast}. ${this._lightBarModel.getProperty("/instruction") as string}`
			: toast;
	MessageToast.show(toast);
	this.announce(announcement, InvisibleMessageMode.Polite);
	this.logEvent(`Light bar confirmed: ${slot.slotLabel} (${operatorTag}, ×${slot.qty})`);
}
```

See: [`GridvisCompartmentGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisCompartmentGrid.view.xml), [`CompartmentGridLightBarSlot.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/fragment/CompartmentGridLightBarSlot.fragment.xml), [`GridvisCompartmentGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisCompartmentGrid.controller.ts), [`gridvis-states.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/gridvis-states.css).

## Known gotchas

- **Use `renderType="Bare"` on wrapping `FlexBox` containers.** A default `FlexBox` injects a `.sapMFlexItem` div sized to content, which breaks `max-width: 100%` and stops `CompartmentGrid` from shrinking with the viewport. Setting `renderType="Bare"` omits that wrapper and keeps responsive sizing intact.
- **Pressing an already-selected compartment toggles selection off.** `selectedKey` resets to `""`, `selectionChanged` is `true`, and the handler receives `key === previousSelectedKey`.
- **Setting `selectedKey` to an unmatched value is silent.** The control keeps the stored value and selects no compartment. This supports late binding when the target key is known before compartment data arrives.
- **Keep `header` focused on identity content.** Use it for titles, status badges, and icons. For toolbars (action buttons, search inputs, or multi-control layouts), wrap `CompartmentGrid` in `sap.m.Panel` and use `headerToolbar`.
- **`columns` and `rows` clamp to `1..9`, while invalid `logPos` values are rejected.** Values below 1 clamp to 1 and values above 9 clamp to 9 with a console warning. A `logPos` outside `11..99` (or ending in `0`) is rejected and the compartment is not placed.
