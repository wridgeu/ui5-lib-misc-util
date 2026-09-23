import Element, { type MetadataOptions } from "sap/ui/core/Element";

/**
 * Resolved stack relations for one `AdvancedTablar`, rebuilt by that
 * control whenever an invalidation says something feeding resolution
 * changed. Cycles and self-references are already broken here, so the
 * upward walk below needs no guard of its own.
 *
 * @internal
 */
export interface StackIndex {
	/** Resolved container per item, `null` for a root-frame item. */
	parentOf: Map<AdvancedTablarItem, AdvancedTablarItem | null>;
	/** Present direct children per container, in aggregation order. */
	childrenOf: Map<AdvancedTablarItem, AdvancedTablarItem[]>;
	/** Present items that resolve to the root frame, in aggregation order. */
	roots: AdvancedTablarItem[];
}

/**
 * The owning tablar's index accessor, reached structurally so an item
 * never imports the control that aggregates it.
 */
type StackIndexHost = { _getStackIndex?: () => StackIndex };

/**
 * A grid cell element for the AdvancedTablar control.
 * Does not render its own DOM -- the parent AdvancedTablar's renderer handles all rendering.
 *
 * @namespace ui5.misc.util.gridvis.advancedtablar
 * @since 0.1.0
 */
export default class AdvancedTablarItem extends Element {
	/**
	 * Constructs a new AdvancedTablarItem. Delegates to `sap.ui.core.Element`;
	 * use the {@link $AdvancedTablarItemSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $AdvancedTablarItemSettings);
	constructor(id?: string, settings?: $AdvancedTablarItemSettings);
	constructor(id?: string, settings?: $AdvancedTablarItemSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * Domain key identifying this item within its tablar. Rendered
			 * as `data-advancedtablar-key`, used as the announcement and
			 * swap-indicator label fallback, and matched by other items'
			 * {@link #getStackParentKey stackParentKey}.
			 *
			 * A container must carry a non-empty key that is unique within
			 * its tablar, or children cannot name it. Duplicates are
			 * logged and the first item wins.
			 */
			key: { type: "string", group: "Data", defaultValue: "" },
			/** 1-based column position in the grid */
			column: { type: "int", group: "Data", defaultValue: 1 },
			/** 1-based row position in the grid */
			row: { type: "int", group: "Data", defaultValue: 1 },
			/** Number of columns this item spans */
			columnSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Number of rows this item spans */
			rowSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Display title rendered in the cell */
			title: { type: "string", group: "Data", defaultValue: "" },
			/** Display subtitle rendered below the title */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * State string written as the CSS class suffix
			 * `ui5MiscUtilAdvancedTablarCell--{state}` on the cell. See
			 * [State styling contract](../../../README.md#state-styling-contract).
			 */
			state: { type: "string", group: "Appearance", defaultValue: "" },
			/**
			 * Label shown in the swap destination indicator when this item is
			 * displaced during a drag-and-drop swap. Only relevant when
			 * {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getShowSwapDestination showSwapDestination}
			 * is enabled on the parent AdvancedTablar.
			 *
			 * Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
			 */
			indicatorLabel: { type: "string", group: "Data", defaultValue: "" },
			/** Item rotation in degrees. Swaps columnSpan/rowSpan at 90/270. */
			rotation: {
				type: "ui5.misc.util.gridvis.advancedtablar.Rotation",
				group: "Appearance",
				defaultValue: 0,
			},
			/**
			 * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
			 * it cannot be picked up (mouse or keyboard), cannot be chosen as a
			 * swap-mode drop target, and cannot be displaced by multi-item drop
			 * cascades. The `press` event still fires. The rendered DOM carries
			 * `ui5MiscUtilAdvancedTablarCell--locked`; the library ships no default style for
			 * this class, allowing consumers to theme it via their own stylesheet
			 * (e.g. `cursor: not-allowed`, a padlock pseudo-element).
			 *
			 * Positional only. On a container it does not freeze membership: a
			 * locked container still admits `"stack"` drops and its children can
			 * still be dragged out. Seal a container's contents by vetoing the
			 * parent AdvancedTablar's `dropRequested` event instead.
			 *
			 * Default `false`. Bindable.
			 */
			locked: { type: "boolean", group: "Behavior", defaultValue: false },
			/**
			 * Per-item opt-out for user-driven resize. When `false`, this cell shows
			 * no corner grip and the keyboard resize toggle does nothing for it,
			 * regardless of the parent AdvancedTablar's
			 * {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getResizeEnabled resizeEnabled}.
			 *
			 * Has no effect when `locked` is `true`: locked items never resize. Has
			 * no effect when the parent's `resizeEnabled` is `false`. Default `true`.
			 * Bindable.
			 */
			resizable: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Inner-grid column count for items that contain other items.
			 * Default `1`. When `innerColumns === 1 && innerRows === 1` the
			 * item is "atomic": it has no inner grid, rejects stack drops, and
			 * renders only its own `title` / `subtitle` / `content`. When
			 * either is greater than `1` the item is a "container": it
			 * renders its own CSS Grid inside its outer footprint with
			 * `innerColumns` x `innerRows` cells, and accepts children whose
			 * `stackParentKey` names its `key`. Children's `column` /
			 * `row` / `columnSpan` / `rowSpan` are interpreted in the
			 * container's inner coordinate space.
			 *
			 * The container's outer footprint is governed by `columnSpan` /
			 * `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
			 * subdivide that footprint, they do not enlarge it.
			 *
			 * Setting either value while the item already has stacked
			 * children whose coordinates fall outside the new inner frame is
			 * undefined-behaviour for the consumer to resolve (the renderer
			 * clamps; no automatic re-layout).
			 *
			 * Bindable.
			 */
			innerColumns: { type: "int", group: "Behavior", defaultValue: 1 },
			/**
			 * Inner-grid row count. See {@link #getInnerColumns innerColumns}
			 * for the full container semantics. Default `1`. Bindable.
			 */
			innerRows: { type: "int", group: "Behavior", defaultValue: 1 },
			/**
			 * {@link #getKey key} of the container item that holds this
			 * one. Empty (the default) places the item in the root frame,
			 * and so does a key that names no sibling or that names the
			 * owning tablar itself. A key resolving to this item or to one
			 * of its own descendants is logged and treated as root.
			 *
			 * This and {@link #getKey key} are plain identifiers scoped
			 * to the owning tablar. Literal values written in a view are a
			 * first-class use: nesting needs no service, no foreign key
			 * and no model at all.
			 *
			 * The property is also bindable, which is what lets nesting
			 * come from data. A self-referential parent column on a flat
			 * collection binds straight onto it, so an aggregation-bound
			 * `items` binding produces real nesting. Against a service
			 * whose rows always carry a parent id, root-level rows name
			 * the tablar's frame rather than a sibling, which is why an
			 * unmatched key is root and not an error.
			 */
			stackParentKey: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Whether this item takes part in the grid at all. A
			 * non-present item is not rendered, is not an occupant for
			 * collision resolution, is not a drop target, and is not
			 * reachable by keyboard navigation. A non-present container
			 * takes its inner frame and its children with it.
			 *
			 * Expresses an existence condition that position alone cannot:
			 * `ManagedObject#validateProperty` maps a bound `null` to the
			 * property default, so an unplaced item binds to column 1,
			 * row 1 along with every other unplaced item. Bind
			 * `present="{= ${somePosition} !== null }"` to keep those off
			 * the grid instead. Default `true`. Bindable.
			 */
			present: { type: "boolean", group: "Data", defaultValue: true },
		},
		aggregations: {
			/**
			 * Optional custom content rendered inside the cell. When the aggregation
			 * is non-empty, the parent renderer renders these controls in place of
			 * the default `title` / `subtitle` `<span>`s; when empty, the renderer
			 * falls back to `title` / `subtitle`. Use one or the other, not both.
			 *
			 * The cell does not size custom content automatically. Content controls
			 * inherit the cell's grid track size; consumers control overflow,
			 * padding, and inner layout themselves (e.g. via a `VBox` with a fixed
			 * height, or by styling the content in a consumer stylesheet).
			 */
			content: { type: "sap.ui.core.Control", multiple: true },
		},
		defaultAggregation: "content",
	};

	/**
	 * Returns the effective column/row spans accounting for item rotation.
	 * At 90/270 degrees, columnSpan and rowSpan are swapped.
	 */
	getEffectiveSpans(): { columnSpan: number; rowSpan: number } {
		const r = this.getRotation();
		if (r === 90 || r === 270) {
			return { columnSpan: this.getRowSpan(), rowSpan: this.getColumnSpan() };
		}
		return { columnSpan: this.getColumnSpan(), rowSpan: this.getRowSpan() };
	}

	/**
	 * Whether this item is a container (has an inner grid that holds
	 * stacked children). Equivalent to `innerColumns > 1 || innerRows > 1`.
	 */
	isContainer(): boolean {
		return this.getInnerColumns() > 1 || this.getInnerRows() > 1;
	}

	/**
	 * Direct children of this item: present items of the same tablar whose
	 * `stackParentKey` resolves to this item's `key`, in aggregation
	 * order. Empty while the item has no tablar.
	 */
	getStackChildren(): AdvancedTablarItem[] {
		return this._stackIndex()?.childrenOf.get(this) ?? [];
	}

	/**
	 * The owning tablar's resolved stack index, or `null` while the item
	 * has no tablar (newly constructed, or aggregated elsewhere).
	 */
	private _stackIndex(): StackIndex | null {
		return (this.getParent() as StackIndexHost | null)?._getStackIndex?.() ?? null;
	}

	/**
	 * Number of direct children of this item. Equivalent to
	 * `getStackChildren().length`. Not a nesting level: use
	 * {@link #getStackAncestors} for that.
	 */
	getStackChildCount(): number {
		return this.getStackChildren().length;
	}

	/**
	 * Walks the resolved parent chain upward, returning ancestors
	 * root-first and excluding this item. Returns `[]` for a root-level
	 * item and for an item with no tablar. Useful for consumer-side depth
	 * caps in `dropFilter`.
	 *
	 * Scoped to one tablar by construction, since a key index only covers
	 * the items of the tablar that built it.
	 */
	getStackAncestors(): AdvancedTablarItem[] {
		const index = this._stackIndex();
		if (!index) return [];
		const chain: AdvancedTablarItem[] = [];
		let parent = index.parentOf.get(this) ?? null;
		while (parent) {
			chain.unshift(parent);
			parent = index.parentOf.get(parent) ?? null;
		}
		return chain;
	}
}
