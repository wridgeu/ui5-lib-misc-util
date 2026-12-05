import CompartmentGridItem from "ui5/misc/util/spatial/compartmentgrid/CompartmentGridItem";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/spatial/CornerShape";
import { TextAlign } from "sap/ui/core/library";
import StartCorner from "ui5/misc/util/spatial/compartmentgrid/StartCorner";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./CompartmentGrid" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $CompartmentGridSettings extends $ControlSettings {

        /**
         * Width of the CompartmentGrid container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of the CompartmentGrid container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the CompartmentGrid shell and each item tile.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Grid columns. Values below `1` are clamped to `1` and values above
        `9` (the LogPos encoding envelope) are clamped to `9`, each with a
        console warning.
         */
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilCompartmentGrid-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        headerTextAlign?: TextAlign | PropertyBindingInfo | `{${string}}`;

        /**
         * Grid rows. Values below `1` are clamped to `1` and values above
        `9` (the LogPos encoding envelope) are clamped to `9`, each with a
        console warning.
         */
        rows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Key of the currently selected item (matches `CompartmentGridItem.key`).
        Two-way bindable. User activation updates this property when
        `selectionEnabled` is `true` (and the activated item has a non-empty `key`;
        keyless items leave `selectedKey` unchanged). Activating the already-selected
        item toggles selection off (`""`). An unmatched key is retained as-is
        without highlighting any item. Programmatic `setSelectedKey()` still works
        when `selectionEnabled` is `false`. Updates the DOM (`--selected` class and
        `aria-current`) in place without re-rendering the grid.
         */
        selectedKey?: string | PropertyBindingInfo;

        /**
         * Whether activating an item updates `selectedKey`. When `false`,
        clicking or pressing Enter/Space still fires `itemPress` (with
        `selected: false`, `nextSelectedKey: ""`, and
        `selectionChanged: false`), but `selectedKey` is not mutated and
        items render with default cursor instead of pointer cursor.
        Programmatic `setSelectedKey()` still works. Default `true`.
         */
        selectionEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Which visual corner maps to LogPos `11` (row 1, column 1).
        Item `columnSpan` and `rowSpan` grow away from `startCorner` (toward
        higher logical rows/columns), and keyboard Tab/Home/End reading order
        follows the resulting top-to-bottom, left-to-right visual positions.
         */
        startCorner?: StartCorner | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional secondary label rendered below the title. Ignored when
        the `header` aggregation is non-empty.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * Primary label rendered in the header above the shell. Typically
        the handling-unit identifier in EWM scenarios. Ignored when the
        `header` aggregation is non-empty.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        header?: Control[] | Control | AggregationBindingInfo | `{${string}}`;

        /**
         * Compartments displayed in the grid (default aggregation).
         */
        items?: CompartmentGridItem[] | CompartmentGridItem | AggregationBindingInfo | `{${string}}`;

        /**
         * External controls whose text labels the grid's `role=region` shell landmark.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a compartment item is activated via click or keyboard.
        Call `preventDefault()` synchronously inside the handler to keep
        `selectedKey` unchanged.
         */
        itemPress?: (event: CompartmentGrid$ItemPressEvent) => void;
    }

    export default interface CompartmentGrid {

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Width of the CompartmentGrid container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         *
         * Default value is: ""
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * Width of the CompartmentGrid container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [width=""] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Gets current value of property "height".
         *
         * Height of the CompartmentGrid container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         *
         * Default value is: ""
         * @returns Value of property "height"
         */
        getHeight(): CSSSize;

        /**
         * Sets a new value for property "height".
         *
         * Height of the CompartmentGrid container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [height=""] New value for property "height"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeight(height: CSSSize): this;

        // property: cornerShape

        /**
         * Gets current value of property "cornerShape".
         *
         * Corner shape of the CompartmentGrid shell and each item tile.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         *
         * Default value is: "Rounded"
         * @returns Value of property "cornerShape"
         */
        getCornerShape(): CornerShape;

        /**
         * Sets a new value for property "cornerShape".
         *
         * Corner shape of the CompartmentGrid shell and each item tile.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Rounded"
         * @param [cornerShape="Rounded"] New value for property "cornerShape"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: columns

        /**
         * Gets current value of property "columns".
         *
         * Grid columns. Values below `1` are clamped to `1` and values above
        `9` (the LogPos encoding envelope) are clamped to `9`, each with a
        console warning.
         *
         * Default value is: 2
         * @returns Value of property "columns"
         */
        getColumns(): number;

        /**
         * Sets a new value for property "columns".
         *
         * Grid columns. Values below `1` are clamped to `1` and values above
        `9` (the LogPos encoding envelope) are clamped to `9`, each with a
        console warning.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 2
         * @param [columns=2] New value for property "columns"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumns(columns: number): this;

        // property: headerTextAlign

        /**
         * Gets current value of property "headerTextAlign".
         *
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilCompartmentGrid-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         *
         * Default value is: "Begin"
         * @returns Value of property "headerTextAlign"
         */
        getHeaderTextAlign(): TextAlign;

        /**
         * Sets a new value for property "headerTextAlign".
         *
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilCompartmentGrid-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Begin"
         * @param [headerTextAlign="Begin"] New value for property "headerTextAlign"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeaderTextAlign(headerTextAlign: TextAlign): this;

        // property: rows

        /**
         * Gets current value of property "rows".
         *
         * Grid rows. Values below `1` are clamped to `1` and values above
        `9` (the LogPos encoding envelope) are clamped to `9`, each with a
        console warning.
         *
         * Default value is: 2
         * @returns Value of property "rows"
         */
        getRows(): number;

        /**
         * Sets a new value for property "rows".
         *
         * Grid rows. Values below `1` are clamped to `1` and values above
        `9` (the LogPos encoding envelope) are clamped to `9`, each with a
        console warning.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 2
         * @param [rows=2] New value for property "rows"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRows(rows: number): this;

        // property: selectedKey

        /**
         * Gets current value of property "selectedKey".
         *
         * Key of the currently selected item (matches `CompartmentGridItem.key`).
        Two-way bindable. User activation updates this property when
        `selectionEnabled` is `true` (and the activated item has a non-empty `key`;
        keyless items leave `selectedKey` unchanged). Activating the already-selected
        item toggles selection off (`""`). An unmatched key is retained as-is
        without highlighting any item. Programmatic `setSelectedKey()` still works
        when `selectionEnabled` is `false`. Updates the DOM (`--selected` class and
        `aria-current`) in place without re-rendering the grid.
         *
         * Default value is: ""
         * @returns Value of property "selectedKey"
         */
        getSelectedKey(): string;

        /**
         * Sets a new value for property "selectedKey".
         *
         * Key of the currently selected item (matches `CompartmentGridItem.key`).
        Two-way bindable. User activation updates this property when
        `selectionEnabled` is `true` (and the activated item has a non-empty `key`;
        keyless items leave `selectedKey` unchanged). Activating the already-selected
        item toggles selection off (`""`). An unmatched key is retained as-is
        without highlighting any item. Programmatic `setSelectedKey()` still works
        when `selectionEnabled` is `false`. Updates the DOM (`--selected` class and
        `aria-current`) in place without re-rendering the grid.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [selectedKey=""] New value for property "selectedKey"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSelectedKey(selectedKey: string): this;

        // property: selectionEnabled

        /**
         * Gets current value of property "selectionEnabled".
         *
         * Whether activating an item updates `selectedKey`. When `false`,
        clicking or pressing Enter/Space still fires `itemPress` (with
        `selected: false`, `nextSelectedKey: ""`, and
        `selectionChanged: false`), but `selectedKey` is not mutated and
        items render with default cursor instead of pointer cursor.
        Programmatic `setSelectedKey()` still works. Default `true`.
         *
         * Default value is: true
         * @returns Value of property "selectionEnabled"
         */
        getSelectionEnabled(): boolean;

        /**
         * Sets a new value for property "selectionEnabled".
         *
         * Whether activating an item updates `selectedKey`. When `false`,
        clicking or pressing Enter/Space still fires `itemPress` (with
        `selected: false`, `nextSelectedKey: ""`, and
        `selectionChanged: false`), but `selectedKey` is not mutated and
        items render with default cursor instead of pointer cursor.
        Programmatic `setSelectedKey()` still works. Default `true`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [selectionEnabled=true] New value for property "selectionEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSelectionEnabled(selectionEnabled: boolean): this;

        // property: startCorner

        /**
         * Gets current value of property "startCorner".
         *
         * Which visual corner maps to LogPos `11` (row 1, column 1).
        Item `columnSpan` and `rowSpan` grow away from `startCorner` (toward
        higher logical rows/columns), and keyboard Tab/Home/End reading order
        follows the resulting top-to-bottom, left-to-right visual positions.
         *
         * Default value is: "TopLeft"
         * @returns Value of property "startCorner"
         */
        getStartCorner(): StartCorner;

        /**
         * Sets a new value for property "startCorner".
         *
         * Which visual corner maps to LogPos `11` (row 1, column 1).
        Item `columnSpan` and `rowSpan` grow away from `startCorner` (toward
        higher logical rows/columns), and keyboard Tab/Home/End reading order
        follows the resulting top-to-bottom, left-to-right visual positions.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "TopLeft"
         * @param [startCorner="TopLeft"] New value for property "startCorner"
         * @returns Reference to "this" in order to allow method chaining
         */
        setStartCorner(startCorner: StartCorner): this;

        // property: subtitle

        /**
         * Gets current value of property "subtitle".
         *
         * Optional secondary label rendered below the title. Ignored when
        the `header` aggregation is non-empty.
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Optional secondary label rendered below the title. Ignored when
        the `header` aggregation is non-empty.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [subtitle=""] New value for property "subtitle"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSubtitle(subtitle: string): this;

        // property: title

        /**
         * Gets current value of property "title".
         *
         * Primary label rendered in the header above the shell. Typically
        the handling-unit identifier in EWM scenarios. Ignored when the
        `header` aggregation is non-empty.
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Primary label rendered in the header above the shell. Typically
        the handling-unit identifier in EWM scenarios. Ignored when the
        `header` aggregation is non-empty.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [title=""] New value for property "title"
         * @returns Reference to "this" in order to allow method chaining
         */
        setTitle(title: string): this;

        // aggregation: header

        /**
         * Gets content of aggregation "header".
         *
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        getHeader(): Control[];

        /**
         * Adds some header to the aggregation "header".
         *
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         *
         * @param header The header to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addHeader(header: Control): this;

        /**
         * Inserts a header into the aggregation "header".
         *
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         *
         * @param header The header to insert; if empty, nothing is inserted
         * @param index The "0"-based index the header should be inserted at; for
         *              a negative value of "iIndex", the header is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the header is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertHeader(header: Control, index: number): this;

        /**
         * Removes a header from the aggregation "header".
         *
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         *
         * @param header The header to remove or its index or id
         * @returns The removed header or "null"
         */
        removeHeader(header: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "header".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllHeader(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "header".
         * and returns its index if found or -1 otherwise.
         *
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         *
         * @param header The header whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfHeader(header: Control): number;

        /**
         * Destroys all the header in the aggregation "header".
         *
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
        aggregation rather than filling this slot with a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyHeader(): this;

        // aggregation: items

        /**
         * Gets content of aggregation "items".
         *
         * Compartments displayed in the grid (default aggregation).
         */
        getItems(): CompartmentGridItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * Compartments displayed in the grid (default aggregation).
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: CompartmentGridItem): this;

        /**
         * Inserts a item into the aggregation "items".
         *
         * Compartments displayed in the grid (default aggregation).
         *
         * @param item The item to insert; if empty, nothing is inserted
         * @param index The "0"-based index the item should be inserted at; for
         *              a negative value of "iIndex", the item is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the item is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertItem(items: CompartmentGridItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * Compartments displayed in the grid (default aggregation).
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | CompartmentGridItem): CompartmentGridItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Compartments displayed in the grid (default aggregation).
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): CompartmentGridItem[];

        /**
         * Checks for the provided "ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * Compartments displayed in the grid (default aggregation).
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: CompartmentGridItem): number;

        /**
         * Destroys all the items in the aggregation "items".
         *
         * Compartments displayed in the grid (default aggregation).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyItems(): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * External controls whose text labels the grid's `role=region` shell landmark.
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // event: itemPress

        /**
         * Attaches event handler "fn" to the "itemPress" event of this "CompartmentGrid".
         *
         * Fired when a compartment item is activated via click or keyboard.
        Call `preventDefault()` synchronously inside the handler to keep
        `selectedKey` unchanged.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CompartmentGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CompartmentGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachItemPress(fn: (event: CompartmentGrid$ItemPressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "itemPress" event of this "CompartmentGrid".
         *
         * Fired when a compartment item is activated via click or keyboard.
        Call `preventDefault()` synchronously inside the handler to keep
        `selectedKey` unchanged.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "CompartmentGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "CompartmentGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachItemPress<CustomDataType extends object>(data: CustomDataType, fn: (event: CompartmentGrid$ItemPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "itemPress" event of this "CompartmentGrid".
         *
         * Fired when a compartment item is activated via click or keyboard.
        Call `preventDefault()` synchronously inside the handler to keep
        `selectedKey` unchanged.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachItemPress(fn: (event: CompartmentGrid$ItemPressEvent) => void, listener?: object): this;

        /**
         * Fires event "itemPress" to attached listeners.
         *
         * Fired when a compartment item is activated via click or keyboard.
        Call `preventDefault()` synchronously inside the handler to keep
        `selectedKey` unchanged.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The activated compartment item.
         * @param [mParameters.key] Key of the activated compartment item.
         * @param [mParameters.previousSelectedKey] `selectedKey` value prior to this activation.
         * @param [mParameters.nextSelectedKey] Resulting `selectedKey` if not prevented: `""` when toggling off or
        when `selectionEnabled` is `false`, `previousSelectedKey` unchanged
        when `selectionEnabled` is `true` and the pressed item is keyless
        (`key=""`), or `key` when selecting a different keyed item.
         * @param [mParameters.selected] Whether this activation selects the pressed item (`true` when
        `selectionEnabled` is `true`, the item has a non-empty `key`, and
        it was not already selected; `false` on toggle-off, keyless items,
        or when `selectionEnabled` is `false`).
         * @param [mParameters.selectionChanged] Whether the resulting `selectedKey` differs from `previousSelectedKey`
        (`nextSelectedKey !== previousSelectedKey`). `true` on both selecting
        a different item and toggling off (deselecting) the currently selected
        item; always `false` when `selectionEnabled` is `false`.
         *
         * @returns Whether or not to prevent the default action
         */
        fireItemPress(parameters?: CompartmentGrid$ItemPressEventParameters): boolean;
    }

    /**
     * Interface describing the parameters of CompartmentGrid's 'itemPress' event.
     * Fired when a compartment item is activated via click or keyboard.
    Call `preventDefault()` synchronously inside the handler to keep
    `selectedKey` unchanged.
     */
    export interface CompartmentGrid$ItemPressEventParameters {

        /**
         * The activated compartment item.
         */
        item?: CompartmentGridItem;

        /**
         * Key of the activated compartment item.
         */
        key?: string;

        /**
         * `selectedKey` value prior to this activation.
         */
        previousSelectedKey?: string;

        /**
         * Resulting `selectedKey` if not prevented: `""` when toggling off or
        when `selectionEnabled` is `false`, `previousSelectedKey` unchanged
        when `selectionEnabled` is `true` and the pressed item is keyless
        (`key=""`), or `key` when selecting a different keyed item.
         */
        nextSelectedKey?: string;

        /**
         * Whether this activation selects the pressed item (`true` when
        `selectionEnabled` is `true`, the item has a non-empty `key`, and
        it was not already selected; `false` on toggle-off, keyless items,
        or when `selectionEnabled` is `false`).
         */
        selected?: boolean;

        /**
         * Whether the resulting `selectedKey` differs from `previousSelectedKey`
        (`nextSelectedKey !== previousSelectedKey`). `true` on both selecting
        a different item and toggling off (deselecting) the currently selected
        item; always `false` when `selectionEnabled` is `false`.
         */
        selectionChanged?: boolean;
    }

    /**
     * Type describing the CompartmentGrid's 'itemPress' event.
     * Fired when a compartment item is activated via click or keyboard.
    Call `preventDefault()` synchronously inside the handler to keep
    `selectedKey` unchanged.
     */
    export type CompartmentGrid$ItemPressEvent = Event<CompartmentGrid$ItemPressEventParameters>;
}
