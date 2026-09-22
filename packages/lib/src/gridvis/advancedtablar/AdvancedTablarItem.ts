import Element, { type MetadataOptions } from "sap/ui/core/Element";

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
			/** Unique key identifying this item */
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
			 * `stackParent` association points at it. Children's `column` /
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
		},
		associations: {
			/**
			 * Reference to the container `AdvancedTablarItem` that holds this
			 * item. 0..1 cardinality: an item has at most one parent at any
			 * time. When set, this item renders inside the parent's inner
			 * grid (using its own `column` / `row` / spans, scoped to the
			 * parent's `innerColumns` x `innerRows` frame) instead of the
			 * root tablar's grid.
			 *
			 * The library prevents cycles in {@link #setStackParent}: a
			 * candidate parent that is a transitive descendant of this item
			 * is rejected with an `Error`. The check resolves ids through
			 * the element registry, so it also covers a cycle wired before
			 * the items reach a tablar, which is what an XML view does.
			 *
			 * Settable declaratively in an XML view as the container's
			 * view-local id (`stackParent="pallet"`), or at runtime by
			 * control instance or UI5 element ID. UI5 does not *bind*
			 * associations, so a nesting driven by model data is wired in
			 * a post-create pass that translates a domain identifier from
			 * the bound model into the sibling control reference.
			 */
			stackParent: {
				type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
				multiple: false,
			},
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
	 * Returns the items adopted as direct children of this item: items
	 * whose `stackParent` association resolves to this item's id. Walks
	 * the root tablar's `items` aggregation through this item's UI5 parent.
	 * Returns `[]` when the item has no UI5 parent (newly constructed,
	 * not yet adopted by a tablar).
	 */
	getStackChildren(): AdvancedTablarItem[] {
		const myId = this.getId();
		return this._siblingItems().filter((it) => it.getStackParent() === myId);
	}

	/**
	 * Items of the tablar that owns this one, empty while the item has no
	 * UI5 parent. Only `getStackChildren` needs this: finding who points at
	 * this item requires enumerating candidates, which scopes the downward
	 * view to a single tablar. The upward walk resolves ids through the
	 * element registry instead and needs no enumeration.
	 */
	private _siblingItems(): AdvancedTablarItem[] {
		return (this.getParent()?.getAggregation("items") as AdvancedTablarItem[] | null) ?? [];
	}

	/**
	 * Resolves a UI5 element id to an item through the framework's element
	 * registry, the canonical lookup for an association's id (associations
	 * hold global ids, not tablar-local ones). Independent of aggregation
	 * membership, so it resolves during XML construction, when
	 * `ManagedObject` has registered the element but not yet added it to a
	 * parent. Returns `null` for an unknown id or a non-item element.
	 */
	private static _byId(id: string): AdvancedTablarItem | null {
		const element = Element.getElementById(id);
		return element instanceof AdvancedTablarItem ? element : null;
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
	 * Walks the `stackParent` chain from this item upward, returning
	 * ancestors root-first (excluding self). Returns `[]` for a root-level
	 * item. Useful for consumer-side depth caps in `dropFilter` and for
	 * the cycle check in {@link #setStackParent}.
	 *
	 * Resolves each link through the element registry, so the walk works
	 * before the item is added to a tablar and reports an ancestor that
	 * lives in a different tablar rather than silently ending the chain.
	 * Such a cross-tablar link never renders, because
	 * {@link #getStackChildren} only sees one tablar's items.
	 */
	getStackAncestors(): AdvancedTablarItem[] {
		const chain: AdvancedTablarItem[] = [];
		// `seen` stops a pre-existing cycle from spinning forever. setStackParent
		// rejects cycles, but an association written directly still reaches here.
		const seen = new Set<string>();
		let parentId = this.getStackParent();
		while (parentId && !seen.has(parentId)) {
			seen.add(parentId);
			const next = AdvancedTablarItem._byId(parentId);
			if (!next) break;
			chain.unshift(next);
			parentId = next.getStackParent();
		}
		return chain;
	}

	/**
	 * Sets the stack parent association with cycle prevention. A candidate
	 * parent that is a transitive descendant of this item is rejected with
	 * `Error` ("AdvancedTablarItem.setStackParent: cycle detected"); the
	 * association is not written. `null` / `undefined` clear the
	 * association without checking. Same return contract as the generated
	 * setter (`this`, for chaining).
	 *
	 * An id is resolved through the element registry, so the check also
	 * runs while an XML view is being built, before either item has been
	 * added to the tablar.
	 */
	setStackParent(parent?: AdvancedTablarItem | string | null): this {
		const candidate = typeof parent === "string" ? AdvancedTablarItem._byId(parent) : parent;
		if (candidate && (candidate === this || candidate.getStackAncestors().includes(this))) {
			throw new Error(
				`AdvancedTablarItem.setStackParent: cycle detected (cannot make ${this.getId()} a descendant of itself)`,
			);
		}
		// ManagedObject#setAssociation takes null at runtime to clear the
		// association; the 1.127 typing omits it from the parameter.
		// @ts-expect-error -- null clears the association
		this.setAssociation("stackParent", parent ?? null);
		return this;
	}
}
