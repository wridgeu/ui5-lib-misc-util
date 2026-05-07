import ToteSegment from "ui5/misc/util/gridvis/tote/ToteSegment";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/gridvis/CornerShape";
import { TextAlign } from "sap/ui/core/library";
import StartCorner from "ui5/misc/util/gridvis/tote/StartCorner";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./Tote" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $ToteSettings extends $ControlSettings {

        /**
         * Width of the Tote container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of the Tote container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the Tote shell and each segment tile.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.
         */
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTote-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        headerTextAlign?: TextAlign | PropertyBindingInfo | `{${string}}`;

        /**
         * Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.
         */
        rows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Key of the currently selected segment. Two-way bindable.
         */
        selectedKey?: string | PropertyBindingInfo;

        /**
         * Which visual corner maps to LogPos 1,1.
         */
        startCorner?: StartCorner | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional secondary label rendered below the title.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
        segments?: ToteSegment[] | ToteSegment | AggregationBindingInfo | `{${string}}`;
        ariaLabelledBy?: Control | string | (Control | string)[];
        segmentPress?: (event: Tote$SegmentPressEvent) => void;
    }

    export default interface Tote {

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Width of the Tote container. Empty by default: the container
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
         * Width of the Tote container. Empty by default: the container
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
         * Height of the Tote container. Empty by default: the container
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
         * Height of the Tote container. Empty by default: the container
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
         * Corner shape of the Tote shell and each segment tile.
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
         * Corner shape of the Tote shell and each segment tile.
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
         * Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.
         *
         * Default value is: 2
         * @returns Value of property "columns"
         */
        getColumns(): number;

        /**
         * Sets a new value for property "columns".
         *
         * Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.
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
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTote-headerAlign` CSS custom property.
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
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTote-headerAlign` CSS custom property.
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
         * Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.
         *
         * Default value is: 2
         * @returns Value of property "rows"
         */
        getRows(): number;

        /**
         * Sets a new value for property "rows".
         *
         * Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.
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
         * Key of the currently selected segment. Two-way bindable.
         *
         * Default value is: ""
         * @returns Value of property "selectedKey"
         */
        getSelectedKey(): string;

        /**
         * Sets a new value for property "selectedKey".
         *
         * Key of the currently selected segment. Two-way bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [selectedKey=""] New value for property "selectedKey"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSelectedKey(selectedKey: string): this;

        // property: startCorner

        /**
         * Gets current value of property "startCorner".
         *
         * Which visual corner maps to LogPos 1,1.
         *
         * Default value is: "TopLeft"
         * @returns Value of property "startCorner"
         */
        getStartCorner(): StartCorner;

        /**
         * Sets a new value for property "startCorner".
         *
         * Which visual corner maps to LogPos 1,1.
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
         * Optional secondary label rendered below the title.
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Optional secondary label rendered below the title.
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
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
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
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
        the Tote in a `sap.m.Panel` and using its `headerToolbar`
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

        // aggregation: segments

        /**
         * Gets content of aggregation "segments".
         */
        getSegments(): ToteSegment[];

        /**
         * Adds some segment to the aggregation "segments".
         *
         * @param segment The segment to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addSegment(segments: ToteSegment): this;

        /**
         * Inserts a segment into the aggregation "segments".
         *
         * @param segment The segment to insert; if empty, nothing is inserted
         * @param index The "0"-based index the segment should be inserted at; for
         *              a negative value of "iIndex", the segment is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the segment is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertSegment(segments: ToteSegment, index: number): this;

        /**
         * Removes a segment from the aggregation "segments".
         *
         * @param segment The segment to remove or its index or id
         * @returns The removed segment or "null"
         */
        removeSegment(segments: number | string | ToteSegment): ToteSegment | null;

        /**
         * Removes all the controls from the aggregation "segments".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllSegments(): ToteSegment[];

        /**
         * Checks for the provided "ui5.misc.util.gridvis.tote.ToteSegment" in the aggregation "segments".
         * and returns its index if found or -1 otherwise.
         *
         * @param segment The segment whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfSegment(segments: ToteSegment): number;

        /**
         * Destroys all the segments in the aggregation "segments".
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroySegments(): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // event: segmentPress

        /**
         * Attaches event handler "fn" to the "segmentPress" event of this "Tote".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tote" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tote" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachSegmentPress(fn: (event: Tote$SegmentPressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "segmentPress" event of this "Tote".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tote" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tote" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachSegmentPress<CustomDataType extends object>(data: CustomDataType, fn: (event: Tote$SegmentPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "segmentPress" event of this "Tote".
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachSegmentPress(fn: (event: Tote$SegmentPressEvent) => void, listener?: object): this;

        /**
         * Fires event "segmentPress" to attached listeners.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.segment]
         * @param [mParameters.key]
         * @param [mParameters.previousSelectedKey]
         * @param [mParameters.selectionChanged]
         *
         * @returns Whether or not to prevent the default action
         */
        fireSegmentPress(parameters?: Tote$SegmentPressEventParameters): boolean;
    }

    /**
     * Interface describing the parameters of Tote's 'segmentPress' event.
     */
    export interface Tote$SegmentPressEventParameters {
        segment?: ToteSegment;
        key?: string;
        previousSelectedKey?: string;
        selectionChanged?: boolean;
    }

    /**
     * Type describing the Tote's 'segmentPress' event.
     */
    export type Tote$SegmentPressEvent = Event<Tote$SegmentPressEventParameters>;
}
