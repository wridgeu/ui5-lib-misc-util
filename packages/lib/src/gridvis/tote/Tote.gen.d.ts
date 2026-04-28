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
         * Width of the Tote container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        getWidth(): CSSSize;

        /**
         * Width of the Tote container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Height of the Tote container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        getHeight(): CSSSize;

        /**
         * Height of the Tote container. Empty by default: the container
        sizes to its flex context. Any CSS size is accepted and applied
        inline on the outer wrapper.
         */
        setHeight(height: CSSSize): this;

        // property: cornerShape

        /**
         * Corner shape of the Tote shell and each segment tile.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        getCornerShape(): CornerShape;

        /**
         * Corner shape of the Tote shell and each segment tile.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: columns

        /**
         * Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.
         */
        getColumns(): number;

        /**
         * Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.
         */
        setColumns(columns: number): this;

        // property: headerTextAlign

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTote-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        getHeaderTextAlign(): TextAlign;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilTote-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        setHeaderTextAlign(headerTextAlign: TextAlign): this;

        // property: rows

        /**
         * Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.
         */
        getRows(): number;

        /**
         * Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.
         */
        setRows(rows: number): this;

        // property: selectedKey

        /**
         * Key of the currently selected segment. Two-way bindable.
         */
        getSelectedKey(): string;

        /**
         * Key of the currently selected segment. Two-way bindable.
         */
        setSelectedKey(selectedKey: string): this;

        // property: startCorner

        /**
         * Which visual corner maps to LogPos 1,1.
         */
        getStartCorner(): StartCorner;

        /**
         * Which visual corner maps to LogPos 1,1.
         */
        setStartCorner(startCorner: StartCorner): this;

        // property: subtitle

        /**
         * Optional secondary label rendered below the title.
         */
        getSubtitle(): string;

        /**
         * Optional secondary label rendered below the title.
         */
        setSubtitle(subtitle: string): this;

        // property: title

        /**
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         */
        getTitle(): string;

        /**
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         */
        setTitle(title: string): this;

        // aggregation: header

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
        getHeader(): Control[];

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
        addHeader(header: Control): this;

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
        insertHeader(header: Control, index: number): this;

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
        removeHeader(header: number | string | Control): Control | null;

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
        removeAllHeader(): Control[];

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
        indexOfHeader(header: Control): number;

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
        destroyHeader(): this;

        // aggregation: segments
        getSegments(): ToteSegment[];
        addSegment(segments: ToteSegment): this;
        insertSegment(segments: ToteSegment, index: number): this;
        removeSegment(segments: number | string | ToteSegment): ToteSegment | null;
        removeAllSegments(): ToteSegment[];
        indexOfSegment(segments: ToteSegment): number;
        destroySegments(): this;

        // association: ariaLabelledBy
        getAriaLabelledBy(): string[];
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;
        removeAllAriaLabelledBy(): string[];

        // event: segmentPress
        attachSegmentPress(fn: (event: Tote$SegmentPressEvent) => void, listener?: object): this;
        attachSegmentPress<CustomDataType extends object>(data: CustomDataType, fn: (event: Tote$SegmentPressEvent, data: CustomDataType) => void, listener?: object): this;
        detachSegmentPress(fn: (event: Tote$SegmentPressEvent) => void, listener?: object): this;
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
