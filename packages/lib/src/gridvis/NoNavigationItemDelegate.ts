import ItemNavigation from "sap/ui/core/delegate/ItemNavigation";

/**
 * `ItemNavigation` subclass that keeps the inherited `onfocusin`
 * roving-tabindex behaviour but no-ops the default keyboard navigation
 * handlers, so the host control's own span- and rotation-aware
 * `onsap*` handlers stay authoritative.
 *
 * Used by gridvis controls (`CellGrid`, `BasicCellGrid`, `CompartmentGrid`) which
 * need ItemNavigation's tabindex management on the focusable cells but
 * implement their own movement semantics (span-aware skipping, rotation
 * remapping, segment ordering) on top of the same DOM.
 *
 * @namespace ui5.misc.util.gridvis
 * @since 0.1.0
 * @internal
 */
export default class NoNavigationItemDelegate extends ItemNavigation {
	onsapnext(): void {}
	onsapprevious(): void {}
	onsapnextmodifiers(): void {}
	onsappreviousmodifiers(): void {}
	onsaphome(): void {}
	onsapend(): void {}
	onsaphomemodifiers(): void {}
	onsapendmodifiers(): void {}
	onsappageup(): void {}
	onsappagedown(): void {}
}
