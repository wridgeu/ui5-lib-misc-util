import Localization from "sap/base/i18n/Localization";
import Log from "sap/base/Log";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Control from "sap/ui/core/Control";
import type ManagedObject from "sap/ui/base/ManagedObject";
import type ChangeReason from "sap/ui/model/ChangeReason";
import ControlBehavior from "sap/ui/core/ControlBehavior";
import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import Lib from "sap/ui/core/Lib";
import { InvisibleMessageMode } from "sap/ui/core/library";
import DragInfo, {
	type DragInfo$DragEndEvent,
	type DragInfo$DragStartEvent,
} from "sap/ui/core/dnd/DragInfo";
import DropInfo, {
	type DropInfo$DragOverEvent,
	type DropInfo$DropEvent,
} from "sap/ui/core/dnd/DropInfo";
import type { DragSession } from "sap/ui/core/dnd/DragAndDrop";
import NoNavigationItemDelegate from "../NoNavigationItemDelegate";
import AdvancedTablarRenderer from "./AdvancedTablarRenderer";
import AdvancedTablarItem, { type StackIndex } from "./AdvancedTablarItem";
import {
	calculatePosition,
	checkCollision,
	calculateDragOffset,
	findNearestFreePosition,
	findMultiItemDisplacement,
	rotateCoordinates,
	findItemAtPhysicalCell,
	mapPhysicalToLogical,
	resizeGrowthSigns,
} from "./AdvancedTablarGridHelper";
import type DropAction from "../DropAction";
import type Rotation from "./Rotation";

/**
 * Augmentation for the `isMarked` / `setMarked` runtime extensions UI5
 * applies to `jQuery.Event` (see `sap/ui/events/jquery/EventExtension.js`).
 * The `@openui5/types` package does not declare these yet, so consumers of
 * the cooperative event-marking protocol need to augment locally.
 */
type MarkedEvent = {
	isMarked?(key?: string): boolean;
	setMarked?(key?: string): void;
};

/** Result of a drag-and-drop operation on the AdvancedTablar. */
export interface AdvancedTablarDragResult {
	/** Whether the drop was successful */
	success: boolean;
	/** Human-readable reason */
	reason: string;
}

/**
 * A planned displacement: an `AdvancedTablarItem` plus the grid position it will
 * move to. Used as the element type of the `displacedPlacements` payload
 * on the `dropRequested` and `drop` events; consumers can cast the
 * `object[]` parameter to `DisplacementPlacement[]` for type-safe access.
 */
export interface DisplacementPlacement {
	/** The displaced item. */
	item: AdvancedTablarItem;
	/** 1-based destination column. */
	column: number;
	/** 1-based destination row. */
	row: number;
	/**
	 * The frame `column` / `row` are stated in: the container item that
	 * hosts the destination, or `null` for the root grid. Same frame the
	 * item was already in for a within-frame swap; the frame the dragged
	 * item vacated when a cross-frame drop resolved as an exchange.
	 */
	parent: AdvancedTablarItem | null;
}

/**
 * Bridge type that lets the renderer call the control's private
 * helpers without an unsafe cast. Structurally checked against
 * `AdvancedTablar._getRendererApi()` at compile time.
 *
 * @internal
 */
type AdvancedTablarRendererApi = {
	/**
	 * Reference to the focused item (root or nested) or `null` when no
	 * cell has yet received focus. Renderer compares each cell against
	 * this reference for the `tabindex="0"` decision; when `null`, the
	 * first root-frame item gets the entry-point tabindex so keyboard
	 * users can Tab into the grid on initial render.
	 */
	_getFocusedItem(): AdvancedTablarItem | null;
	/**
	 * Items eligible for the root-level grid: items with no
	 * `stackParentKey` resolving to a container. Adopted nested children
	 * are filtered out and surface elsewhere in the renderer.
	 */
	_getVisibleItems(): AdvancedTablarItem[];
};

/**
 * Identifier used to tag the swap-displacement animation so back-to-back
 * swaps can find and cancel the prior in-flight animation on a given item
 * via `dom.getAnimations()`. Exported for tests; not part of the public API.
 *
 * @internal
 */
export const SWAP_ANIMATION_ID = "ui5-misc-util-advancedtablar-swap";

/** Duration of the displaced-item swap animation in milliseconds. */
const SWAP_ANIMATION_DURATION_MS = 200;

/** CSS easing for the displaced-item swap animation. */
const SWAP_ANIMATION_EASING = "ease-out";

/**
 * Whether the runtime supports the Web Animations API used by the swap
 * displacement animation. The binding constraint is `getAnimations` (shipped
 * slightly later than `animate` in some engines, e.g. Safari 14). Evergreen
 * browsers (Chrome 79+, Firefox 75+, Safari 14+) satisfy this, well below
 * the OpenUI5 1.127 baseline. On older runtimes the FLIP is silently skipped
 * and items snap to their new positions, matching `animationMode === "none"`.
 */
const HAS_WEB_ANIMATIONS_API =
	typeof Element !== "undefined" &&
	"animate" in Element.prototype &&
	"getAnimations" in Element.prototype;

/**
 * Cached MediaQueryList for the `prefers-reduced-motion` OS-level preference.
 * `MediaQueryList.matches` auto-updates on preference change, so one allocation
 * per load suffices; re-creating per swap is wasteful.
 */
const REDUCED_MOTION_MEDIA =
	typeof window !== "undefined" && typeof window.matchMedia === "function"
		? window.matchMedia("(prefers-reduced-motion: reduce)")
		: null;

/**
 * Max Manhattan distance a rotation operation may shift the rotating item
 * under `placementMode = "NearestFit"`. Rotation changes orientation and
 * position at once, so an unbounded jump is surprising; this cap keeps the
 * movement tight. Swap has no cap because the user explicitly chose the target.
 *
 * Scales with the rotated item's footprint, not the grid. A 1x1 item kicked
 * across a 20x20 grid feels teleport-like regardless of grid size; a 1x10
 * item genuinely needs more leeway to find a valid slot after rotation. The
 * formula `max(2, ceil(max(rotatedColSpan, rotatedRowSpan) / 2))` mirrors the
 * implicit rule in Tetris SRS wall kicks: the allowed shift is roughly half
 * the piece's own bounding box, never less than 2.
 */
/** Log component for this control's diagnostics, shared with its renderer. */
const LOG_COMPONENT = "ui5.misc.util.gridvis.advancedtablar.AdvancedTablar";

function rotationNearestFitCap(columnSpan: number, rowSpan: number): number {
	return Math.max(2, Math.ceil(Math.max(columnSpan, rowSpan) / 2));
}

/**
 * Coordinate frame for layout / collision / DnD. The root frame is the
 * `AdvancedTablar`'s own grid (governed by its `columns` / `rows` and
 * `rotation`); inner frames are container items' inner grids (governed
 * by `innerColumns` / `innerRows`, no rotation). Engine-level operations
 * (collision, swap, dropFilter) take a Frame to scope their work to a
 * single coordinate space.
 */
interface Frame {
	/** Container item, or `null` for the root tablar frame. */
	parent: AdvancedTablarItem | null;
	/** Items eligible for layout in this frame. */
	items: AdvancedTablarItem[];
	columns: number;
	rows: number;
	/** Rotation in degrees. Always `0` for inner frames. */
	rotation: number;
}

/**
 * A CSS Grid-based control for visualizing items positioned on a grid.
 * Supports arbitrary dimensions, cell spanning, rotation (0/90/180/270),
 * drag-and-drop with position swapping, and click-to-cell mapping.
 *
 * Prominently used in EWM scenarios for visualizing handling units on storage
 * trays and shelves.
 *
 * ## Drag stability contract
 *
 * Grid configuration must be stable during an active drag. Changing
 * `columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, or `rotation`
 * between `dragStart` and `dragEnd` is undefined behavior: cached track
 * sizes in the drag session no longer match the new layout. The setters
 * for these properties cancel an active keyboard drag and discard any
 * pending FLIP capture before applying the change.
 *
 * ## Visual span clamping
 *
 * When `columnSpan` or `rowSpan` would render past the explicit grid
 * tracks, the renderer clamps the visual span to the largest fitting size
 * and logs a warning via `sap.base.Log`. Item data is preserved; only the
 * rendered span is reduced. See
 * [Data validation policy](../../../README.md#data-validation-policy) for the
 * library-wide stance and how to investigate drift.
 *
 * ## Drag-drop binding hazards
 *
 * `dragDropAutoUpdate` defaults to `true`: a successful drop calls
 * `setColumn` / `setRow` (and the span counterparts on resize) imperatively.
 * With a TwoWay OData binding that triggers a PATCH before any server
 * confirmation. See
 * [Data binding hazards](../../../README.md#data-binding-hazards) for the
 * server-confirmed pattern.
 *
 * @namespace ui5.misc.util.gridvis.advancedtablar
 * @since 0.1.0
 *
 * @example
 * // XML view usage
 * // <advancedtablar:AdvancedTablar columns="5" rows="3" cellHeight="4rem" rotation="0">
 * //   <advancedtablar:AdvancedTablarItem key="HU1" column="1" row="1" columnSpan="2" rowSpan="1"
 * //     title="HU-001" state="occupied" />
 * // </advancedtablar:AdvancedTablar>
 */
export default class AdvancedTablar extends Control {
	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * Domain key of the root frame, which is this tablar's own
			 * identity in the consumer's model. Reported as
			 * `targetParentKey` / `sourceParentKey` for root-frame drops,
			 * so a commit can name its destination without the key being
			 * plumbed out of band. An item whose `stackParentKey` names
			 * this value resolves to the root frame.
			 */
			key: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Width of the AdvancedTablar container itself. Empty by default: the container
			 * auto-sizes to its grid content when `cellWidth` is a fixed unit
			 * (`fit-content`) or stretches to its parent when `cellWidth` is
			 * flexible (`1fr`, `%`). Set this to give the container an explicit
			 * size (any CSS size); tracks then distribute within it according to
			 * `cellWidth`.
			 */
			width: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			/**
			 * Height of the AdvancedTablar container itself. Empty by default: the container
			 * auto-sizes to its grid content when `cellHeight` is a fixed unit
			 * (`fit-content`) or stretches to its parent when `cellHeight` is
			 * flexible (`1fr`, `%`). Set this to give the container an explicit
			 * size (any CSS size); tracks then distribute within it according to
			 * `cellHeight`.
			 */
			height: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			/** Number of columns in the grid */
			columns: { type: "int", group: "Dimension", defaultValue: 1 },
			/**
			 * Corner shape of the AdvancedTablar shell and each cell.
			 * `Rounded` (default) uses the theme's element border-radius so the
			 * control tracks the active theme automatically. `Sharp` forces zero
			 * border-radius for a hard-edged, industrial look.
			 */
			cornerShape: {
				type: "ui5.misc.util.gridvis.CornerShape",
				group: "Appearance",
				defaultValue: "Rounded",
			},
			/**
			 * Alignment of the header text when the property-based header path is active
			 * (i.e. when `title` is set and the `header` aggregation is empty).
			 * Maps to the `text-align` value applied inline on the header element via
			 * the `--ui5MiscUtilAdvancedTablar-headerAlign` CSS custom property.
			 * Has no effect when the `header` aggregation is filled; consumer controls
			 * manage their own alignment in that case.
			 */
			headerTextAlign: {
				type: "sap.ui.core.TextAlign",
				group: "Appearance",
				defaultValue: "Begin",
			},
			/** Number of rows in the grid */
			rows: { type: "int", group: "Dimension", defaultValue: 1 },
			/** Optional secondary label rendered below the title. */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/** Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios. */
			title: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
			 * `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
			 * value in `minmax(0, …)` so when the container is smaller than the
			 * intrinsic grid size, tracks shrink proportionally instead of
			 * overflowing. This keeps the visual inside the AdvancedTablar's own bounds.
			 * If you need strict fixed widths that overflow a narrow container,
			 * override the grid-template on the AdvancedTablar root with higher-specificity
			 * CSS (`.myClass.ui5MiscUtilAdvancedTablar { grid-template-columns: ... }`) or
			 * pass an already-`minmax()`-wrapped value; the renderer skips its
			 * wrap when `minmax` or `fit-content` is already present.
			 */
			cellWidth: {
				type: "sap.ui.layout.cssgrid.CSSGridTrack",
				group: "Dimension",
				defaultValue: "1fr",
			},
			/**
			 * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
			 * `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
			 * `cellWidth`.
			 */
			cellHeight: {
				type: "sap.ui.layout.cssgrid.CSSGridTrack",
				group: "Dimension",
				defaultValue: "5rem",
			},
			/** Gap between grid cells (CSS size) */
			gap: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "0.25rem" },
			/** Visual-design variant for the container surface. */
			design: {
				type: "ui5.misc.util.gridvis.Design",
				group: "Appearance",
				defaultValue: "Grey",
			},
			/** Rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270) */
			rotation: {
				type: "ui5.misc.util.gridvis.advancedtablar.Rotation",
				group: "Appearance",
				defaultValue: 0,
			},
			/**
			 * Whether drag-and-drop is enabled. Flipping this to `false`
			 * mid-drag aborts a running mouse drag without firing `dragEnd`;
			 * keyboard drags are cancelled and do fire it.
			 */
			dragDropEnabled: { type: "boolean", group: "Behavior", defaultValue: false },
			/** Whether dropping on occupied cells triggers a position swap */
			dropSwapEnabled: { type: "boolean", group: "Behavior", defaultValue: false },
			/** How many items may be displaced by a single swap-drop. `Single` (default) allows swap only when exactly one item is hit; `Multi` permits any collision count. Only effective with `dropSwapEnabled: true`. See README section "Swap mode" for the Strict vs NearestFit semantics. */
			swapMode: {
				type: "ui5.misc.util.gridvis.advancedtablar.SwapMode",
				group: "Behavior",
				defaultValue: "Single",
			},
			/**
			 * How the grid resolves spatial conflicts during swap and rotation:
			 * - `Strict`: operations only succeed if the item fits at its exact target position.
			 * - `NearestFit` (default): if the target is blocked, searches for the nearest
			 *   valid position by Manhattan distance. Swap moves the displaced item there;
			 *   rotation repositions the rotating item itself (other items stay put),
			 *   capped to a small radius to prevent surprising jumps.
			 */
			placementMode: {
				type: "ui5.misc.util.gridvis.advancedtablar.PlacementMode",
				group: "Behavior",
				defaultValue: "NearestFit",
			},
			/**
			 * Whether to show a preview indicator at the position where the
			 * displaced item will land during a swap. Only effective when
			 * {@link #getDropSwapEnabled dropSwapEnabled} is also `true`.
			 *
			 * The indicator text is resolved from the displaced
			 * {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem AdvancedTablarItem}'s
			 * properties using the fallback chain:
			 * `indicatorLabel` > `key` > `title` > empty string.
			 *
			 * @see ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem#getIndicatorLabel
			 */
			showSwapDestination: { type: "boolean", group: "Behavior", defaultValue: false },
			/** Whether to show a debug grid overlay visualizing all cell positions */
			showGrid: { type: "boolean", group: "Behavior", defaultValue: false },
			/**
			 * Whether the control writes item state automatically after a successful
			 * gesture commit. When `true` (default), drop commits update `column` /
			 * `row` and resize commits update `columnSpan` / `rowSpan` on the item.
			 * When `false`, the control fires `drop` / `resize` and leaves the
			 * write to the consumer (e.g. for server-confirmed flows).
			 *
			 * Two-way bindings receive the position write synchronously on drop.
			 * Server-confirmed flows should set this to `false` and commit from the
			 * `drop` event (or use `dropRequested.preventDefault()` to veto). See
			 * the demo-app README's data-binding hazards section.
			 */
			dragDropAutoUpdate: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Predicate that restricts which grid positions accept a drop.
			 * Called during drag indicator movement and before drop execution.
			 *
			 * Signature:
			 * `(draggedItem, column, row, occupyingItems, displacedPlacements) => boolean`.
			 * Returns true to allow or false to block. When blocked, the
			 * indicator shows "blocked". For mouse drops the dropRequested
			 * event still fires with `action: "blocked"`; a blocked keyboard
			 * drop only announces and keeps the drag active.
			 *
			 * `occupyingItems` lists the items already inside the drop
			 * footprint; empty for a plain move, populated when a swap is on
			 * the table. `displacedPlacements` mirrors the `dropRequested`
			 * event payload: planned destinations for each displaced item
			 * when the resolved action is a swap, empty otherwise.
			 *
			 * `column` and `row` are relative to the *destination frame*,
			 * which with stacking enabled is not always the root grid: a
			 * drop into a container's inner grid reports that container's
			 * inner coordinates, so an inner `(2,1)` and a root `(2,1)` are
			 * indistinguishable here. The filter is not told which frame it
			 * is looking at, so a rule that depends on one (an edge-column
			 * ban, a depth cap) belongs in `dropRequested`, whose payload
			 * carries `targetParent` and `targetParentKey`.
			 */
			dropFilter: { type: "function", group: "Behavior", defaultValue: null },
			/**
			 * Master switch for user-driven resize. When `false`, the corner grip is
			 * not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
			 * and the per-item {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem#getResizable resizable}
			 * flag has no effect. Symmetric with {@link #getDragDropEnabled dragDropEnabled}.
			 *
			 * Effective resize requires this flag, the per-item `resizable` flag, and
			 * the absence of the per-item `locked` flag. Locked beats resizable.
			 */
			resizeEnabled: { type: "boolean", group: "Behavior", defaultValue: false },
		},
		dnd: { draggable: false, droppable: true },
		associations: {
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
		},
		aggregations: {
			/**
			 * Custom header content. When non-empty, overrides the default
			 * header rendering driven by `title` / `subtitle` /
			 * `headerTextAlign`. Drop a `Title` element with your own
			 * `textAlign` here for one-off styling, or any combination of
			 * controls for richer header content (status badges, icons, etc.).
			 *
			 * For toolbars or buttons in the header chrome, prefer wrapping
			 * the AdvancedTablar in a `sap.m.Panel` and using its
			 * `headerToolbar` aggregation rather than filling this slot with
			 * a Toolbar.
			 *
			 * Accessibility contract: at least one child of this aggregation
			 * must contribute to the accessible name (visible text, `tooltip`,
			 * `alt`, `aria-label`), because the shell's `role=region`
			 * landmark is labelled via `aria-labelledby` pointing at this
			 * block. Filling the aggregation with label-less controls (e.g.
			 * a decorative icon) results in an unnamed region, which
			 * screen readers typically drop from the landmarks list.
			 */
			header: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "header",
			},
			items: {
				type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
				multiple: true,
				dnd: { draggable: true, droppable: false, layout: "Horizontal" },
			},
		},
		defaultAggregation: "items",
		events: {
			/**
			 * Fired when a grid cell is clicked or tapped. When the click lands
			 * on an item (including spanning or rotated items), `column` and
			 * `row` report the item's logical anchor (`item.getColumn()` /
			 * `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
			 * empty-cell hits, `item` is omitted (the parameter is `undefined`)
			 * and `column` / `row` are the pixel-mapped logical coordinates of
			 * the clicked cell.
			 */
			press: {
				parameters: {
					/** 1-based logical column. Equals `item.getColumn()` when an item was hit. */
					column: { type: "int" },
					/** 1-based logical row. Equals `item.getRow()` when an item was hit. */
					row: { type: "int" },
					/** The AdvancedTablarItem at this position, or `undefined` for empty-cell hits. */
					item: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
					/** The native browser event */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired when a drag operation begins (mouse drag-start or keyboard
			 * pickup via Space). Call `preventDefault()` to block the drag from
			 * starting at all. Useful for per-item or per-condition gating
			 * (e.g. read-only items, locked model state) where letting the user
			 * begin a drag and then rejecting at drop time would feel late.
			 *
			 * Not fired for items whose `locked` property is `true`. Use the `locked`
			 * property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
			 * than filtering in this handler; `locked` also covers swap-target and
			 * multi-item displacement cases that event-level filtering cannot express.
			 */
			dragStart: {
				allowPreventDefault: true,
				parameters: {
					/** The item being picked up */
					draggedItem: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
					},
					/** Source 1-based column at the start of the drag */
					sourceColumn: { type: "int" },
					/** Source 1-based row at the start of the drag */
					sourceRow: { type: "int" },
					/**
					 * The native event that originated this action. `DragEvent`
					 * for mouse drag-start, `KeyboardEvent` for keyboard pickup
					 * (Space), `undefined` for implicit-cancel paths (focusout,
					 * dimension setters). Consumers narrowing on type should use
					 * `instanceof`.
					 */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired when a drag operation ends, whether it completed in a drop
			 * or was cancelled. Symmetric counterpart to `dragStart`. Useful
			 * for cleaning up visual state (highlights, dimmed zones) the
			 * consumer set up on `dragStart`.
			 */
			dragEnd: {
				parameters: {
					/** The item that was being dragged */
					draggedItem: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
					},
					/**
					 * The native event that ended the drag. `DragEvent` for mouse,
					 * `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
					 * `undefined` for implicit-cancel paths.
					 */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired before a drop action is executed. Call `preventDefault()`
			 * to deny the drop.
			 *
			 * `preventDefault()` must be called synchronously inside the
			 * handler. UI5's event system evaluates the prevent-default flag
			 * the moment the handler returns, so calling `preventDefault()`
			 * after `await` (or from a `setTimeout`) commits the drop
			 * regardless. Resolve any async permission check before firing
			 * the drop, or veto via `dropFilter` (which runs earlier in the
			 * drag-over loop).
			 */
			dropRequested: {
				allowPreventDefault: true,
				parameters: {
					/** The item being dragged */
					draggedItem: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
					},
					/**
					 * The destination frame's container item, or `undefined`
					 * for the root tablar's frame. UI5 metadata cannot express
					 * the absent case, so it is reported as `undefined` rather
					 * than `null`. `targetColumn` / `targetRow` are interpreted
					 * in this frame's coordinate space.
					 */
					targetParent: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
					},
					/**
					 * Domain key of the destination frame: the container
					 * item's `key` for an inner frame, the tablar's own
					 * `key` for the root frame. Unlike `targetParent` this
					 * survives a model refresh that recreated the item
					 * instances, so it is what an asynchronous commit
					 * should carry.
					 */
					targetParentKey: { type: "string" },
					/** Target 1-based column in the destination frame. */
					targetColumn: { type: "int" },
					/** Target 1-based row in the destination frame. */
					targetRow: { type: "int" },
					/** Items occupying the target area within the destination frame. */
					occupyingItems: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem[]",
					},
					/**
					 * The action the drop resolved to.
					 *
					 * - `"move"`: within-frame move, no occupancy collision.
					 * - `"swap"`: within-frame swap with an occupant.
					 * - `"stack"`: cross-frame drop into a different container's inner grid.
					 * - `"unstack"`: cross-frame drop back into the root frame.
					 * - `"blocked"`: no commit (atomic target, cycle, dropFilter veto, or unresolved swap).
					 */
					action: { type: "ui5.misc.util.gridvis.DropAction" },
					/**
					 * Planned destinations for each displaced item when `action`
					 * is `"swap"`, or a `"stack"` / `"unstack"` onto a taken cell
					 * that resolved as an exchange. Order matches
					 * `occupyingItems`. Empty otherwise.
					 */
					displacedPlacements: { type: "object[]" },
					/**
					 * The native event that originated this action. `DragEvent`
					 * for mouse drop, `KeyboardEvent` for keyboard drop (Space).
					 */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired after a drop action has been processed (or denied). The
			 * `result` payload reports `success: true` for committed move,
			 * swap, stack, and unstack actions; `success: false` for blocked
			 * actions and consumer denials. The drop's intended action mirrors
			 * the preceding `dropRequested` payload: `"move"`, `"swap"`,
			 * `"stack"`, `"unstack"`, or `"blocked"`.
			 */
			drop: {
				parameters: {
					/** The item that was dragged */
					draggedItem: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
					},
					/**
					 * The frame the dragged item came from, or `undefined` if
					 * it was at root level before the drop. UI5 metadata cannot
					 * express the absent case, so it is reported as `undefined`
					 * rather than `null`.
					 */
					sourceParent: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
					},
					/**
					 * Domain key of the frame the item came from, under the
					 * same contract as `targetParentKey`.
					 */
					sourceParentKey: { type: "string" },
					/** Original 1-based column in `sourceParent`'s frame (or root). */
					sourceColumn: { type: "int" },
					/** Original 1-based row in `sourceParent`'s frame (or root). */
					sourceRow: { type: "int" },
					/**
					 * The destination frame's container item, or `undefined`
					 * for the root tablar's frame.
					 */
					targetParent: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
					},
					/**
					 * Domain key of the destination frame: the container
					 * item's `key` for an inner frame, the tablar's own
					 * `key` for the root frame. Unlike `targetParent` this
					 * survives a model refresh that recreated the item
					 * instances, so it is what an asynchronous commit
					 * should carry.
					 */
					targetParentKey: { type: "string" },
					/** Target 1-based column in the destination frame. */
					targetColumn: { type: "int" },
					/** Target 1-based row in the destination frame. */
					targetRow: { type: "int" },
					/** Items that occupied the target area within the destination frame. */
					occupyingItems: {
						type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem[]",
					},
					/**
					 * Destinations applied to each displaced item when the drop
					 * produced a swap or a cross-frame exchange. Order matches
					 * `occupyingItems`. Empty otherwise.
					 */
					displacedPlacements: { type: "object[]" },
					/**
					 * The outcome of the resolution. Mirrors the value passed
					 * in `dropRequested`.
					 */
					action: { type: "ui5.misc.util.gridvis.DropAction" },
					/** The outcome of the drop */
					result: { type: "object" },
					/**
					 * The native event that originated this action. `DragEvent`
					 * for mouse drop, `KeyboardEvent` for keyboard drop (Space).
					 */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired when an item rotation is requested. Call preventDefault() to deny.
			 */
			rotateRequested: {
				allowPreventDefault: true,
				parameters: {
					/** The item being rotated */
					item: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
					/** Rotation before the change */
					oldRotation: { type: "ui5.misc.util.gridvis.advancedtablar.Rotation" },
					/** Requested new rotation */
					newRotation: { type: "ui5.misc.util.gridvis.advancedtablar.Rotation" },
					/**
					 * Target 1-based column after rotation. Equals the item's current
					 * column unless `placementMode` is `NearestFit` and the rotated
					 * footprint required a repositioning.
					 */
					newColumn: { type: "int" },
					/**
					 * Target 1-based row after rotation. Equals the item's current
					 * row unless `placementMode` is `NearestFit` and the rotated
					 * footprint required a repositioning.
					 */
					newRow: { type: "int" },
					/**
					 * The native event that originated this rotation. `KeyboardEvent`
					 * for keyboard rotation (R); pointer event for mouse-driven
					 * rotations.
					 */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired before a resize is committed. Call `preventDefault()` to deny.
			 *
			 * Only fires for valid commits: blocked footprints (collisions with
			 * existing items, locked items, or the grid edge) abort at the indicator
			 * stage and never reach this event.
			 *
			 * `preventDefault()` must be called synchronously inside the handler.
			 * UI5 evaluates the prevent-default flag the moment the handler returns;
			 * calling `preventDefault()` after `await` (or from a `setTimeout`)
			 * commits the resize regardless. Resolve any async permission check
			 * before the gesture commits, or gate via `resizable` / `locked`.
			 */
			resizeRequested: {
				allowPreventDefault: true,
				parameters: {
					/** The item being resized */
					item: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
					/** Old column span before commit */
					oldColumnSpan: { type: "int" },
					/** Old row span before commit */
					oldRowSpan: { type: "int" },
					/** Proposed new column span */
					newColumnSpan: { type: "int" },
					/** Proposed new row span */
					newRowSpan: { type: "int" },
					/**
					 * The native event that originated this commit. Pointer event
					 * for mouse commits, `KeyboardEvent` for keyboard commits.
					 */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired after a resize has been processed (either auto-applied by the
			 * control, or left to the consumer when {@link #getDragDropAutoUpdate}
			 * is `false`). Does not fire when `resizeRequested` was prevented or
			 * the gesture was blocked.
			 */
			resize: {
				parameters: {
					/** The resized item */
					item: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
					/** Column span before the resize */
					oldColumnSpan: { type: "int" },
					/** Row span before the resize */
					oldRowSpan: { type: "int" },
					/** New column span (already applied on the item when {@link #getDragDropAutoUpdate} is `true`) */
					newColumnSpan: { type: "int" },
					/** New row span (already applied on the item when {@link #getDragDropAutoUpdate} is `true`) */
					newRowSpan: { type: "int" },
					/**
					 * The native event that originated this commit. Pointer event
					 * for mouse commits, `KeyboardEvent` for keyboard commits.
					 */
					browserEvent: { type: "object" },
				},
			},
		},
	};

	static readonly renderer = AdvancedTablarRenderer;

	/**
	 * Swap-destination overlay nodes, keyed by displaced item id. Reused across
	 * drag-over updates (repositioned, not recreated); stale entries are
	 * removed when the displaced set shrinks, and all entries are cleared on
	 * drag end.
	 */
	private _swapDestinationIndicators!: Map<string, HTMLElement> | undefined;
	private _resourceBundle!: ResourceBundle | undefined;
	private _dndConfigured!: boolean;
	/**
	 * Reference to the item that currently owns the roving tabindex.
	 * `null` before any cell has been focused (initial render) - the
	 * renderer treats null as "first root item is the entry point".
	 *
	 * Single source of truth for focus across frames. Callers that need a
	 * root-frame index derive it from here through
	 * {@link #_getFocusedItemIndex}.
	 */
	private _focusedItem!: AdvancedTablarItem | null;
	private _rendererApi: AdvancedTablarRendererApi | null = null;
	private _domListenerController!: AbortController | undefined;
	private _itemNavigation!: NoNavigationItemDelegate | undefined;
	private _keyboardDragState!:
		| {
				draggedItem: AdvancedTablarItem;
				indicatorCol: number;
				indicatorRow: number;
				indicatorAction: DropAction;
				tentativeRotation: Rotation;
		  }
		| undefined;
	private _keyboardResizeState!:
		| {
				item: AdvancedTablarItem;
				proposedColSpan: number;
				proposedRowSpan: number;
		  }
		| undefined;
	private _pointerResizeState!:
		| {
				item: AdvancedTablarItem;
				startCol: number;
				startRow: number;
				startColSpan: number;
				startRowSpan: number;
				anchorRect: DOMRect;
				cellSize: { width: number; height: number };
				/**
				 * `true` when item rotation and control rotation contribute
				 * different swaps (XOR), so visual axes are flipped relative
				 * to logical axes. Cached at pointer-down to avoid recomputing
				 * the rotation derivation on every pointermove.
				 */
				axesSwapped: boolean;
				proposal: { columnSpan: number; rowSpan: number } | undefined;
				/**
				 * The grip element holding pointer capture and the captured
				 * pointer id, so cancel paths (Esc mid-drag) can release
				 * capture symmetrically. The browser auto-releases on
				 * pointerup/pointercancel, so the normal commit path does
				 * not need to call release explicitly.
				 */
				grip: HTMLElement;
				pointerId: number;
		  }
		| undefined;

	/**
	 * Source rectangles of items whose grid positions are about to change,
	 * captured before invalidation so `onAfterRendering` can FLIP them to
	 * their new positions. Cleared after the animation is kicked off (or
	 * when the render produces no movement).
	 */
	private _pendingFlip!: Map<AdvancedTablarItem, DOMRect> | undefined;

	/**
	 * Resolved stack relations for this tablar's items. Dropped on
	 * invalidation and rebuilt on the next read.
	 */
	private _stackIndex: StackIndex | null = null;

	init(): void {
		super.init();
		this._swapDestinationIndicators = undefined;
		this._resourceBundle = undefined;
		this._dndConfigured = false;
		this._focusedItem = null;
		this._domListenerController = undefined;
		this._keyboardDragState = undefined;
		this._keyboardResizeState = undefined;
		this._pointerResizeState = undefined;
		this._pendingFlip = undefined;

		// @ts-expect-error: DOM refs are set in onAfterRendering.
		this._itemNavigation = new NoNavigationItemDelegate(null, []);
		this._itemNavigation.setCycling(false);
		this.addEventDelegate(this._itemNavigation);
	}

	/**
	 * Bridge accessor used by the renderer only. Underscore-prefixed to
	 * signal private-by-convention; the `AdvancedTablarRendererApi` structural type
	 * lets the renderer call it without an unsafe cast.
	 *
	 * @internal
	 */
	_getRendererApi(): AdvancedTablarRendererApi {
		if (!this._rendererApi) {
			this._rendererApi = {
				_getFocusedItem: () => this._focusedItem,
				_getVisibleItems: () => this._getVisibleItems(),
			};
		}
		return this._rendererApi;
	}

	/**
	 * Resolves the inner `.ui5MiscUtilAdvancedTablar__grid` element that holds
	 * the CSS Grid, role=list, and the item cells. The control's own DOM ref
	 * (`getDomRef()`) is the outer flex wrapper that also holds the optional
	 * header block; pixel-to-cell math, computed-style track parsing, and the
	 * indicator overlay all need the inner grid. Resolved via the renderer's
	 * stable `-grid` id suffix so a nested `AdvancedTablar` placed inside the
	 * `header` aggregation cannot be picked up by mistake. Returns `null`
	 * before first render.
	 *
	 * @internal
	 */
	private _getGridDomRef(): HTMLElement | null {
		return this.getDomRef("grid") as HTMLElement | null;
	}

	/**
	 * Constrains the framework `On`-position drop-zone indicator
	 * (`.sapUiDnDIndicator`, painted by `sap.ui.core.dnd.DragAndDrop`) to the
	 * bordered shell rather than the full root DOM ref. Without this hook the
	 * indicator falls back to `getBoundingClientRect()` on the outer wrapper,
	 * which includes the title/subtitle header band and would paint the
	 * indicator over it. The shell is the actual drop surface; aligning the
	 * framework indicator with it removes the visual artifact during drag.
	 *
	 * Falls back to the root rect if the shell node cannot be resolved. Only
	 * called by `sap.ui.core.dnd.DragAndDrop` during a drag, when the DOM is
	 * rendered.
	 *
	 * @returns Drop-area rectangle in viewport coordinates.
	 * @internal
	 */
	public getDropAreaRect(): DOMRect {
		const root = this.getDomRef() as HTMLElement | null;
		const shell = root?.querySelector(
			":scope > .ui5MiscUtilAdvancedTablar__shell",
		) as HTMLElement | null;
		return (shell ?? root)!.getBoundingClientRect();
	}

	/**
	 * Moves focus to the root-frame item at `index`, for callers that
	 * already hold a root-frame index (the drag and resize paths).
	 * Frame-aware code calls `_focusItemRef` directly.
	 *
	 * Roving tabindex is handled by {@link NoNavigationItemDelegate}.
	 */
	private _focusItem(index: number): void {
		const items = this._getVisibleItems();
		if (index < 0 || index >= items.length) return;
		this._focusItemRef(items[index]);
	}

	/**
	 * Frame-aware focus assignment. Moves DOM focus onto the item's cell
	 * and records it as the focused item; the root-frame index
	 * `ItemNavigation` needs follows from that reference.
	 */
	private _focusItemRef(item: AdvancedTablarItem): void {
		const dom = item.getDomRef();
		if (dom) {
			(dom as HTMLElement).focus();
		}
		this._focusedItem = item;
	}

	/**
	 * Root-frame index of the focused item: its position in the current
	 * root slice, or its root ancestor's when focus sits on a nested cell,
	 * so `ItemNavigation` keeps a valid tab-stop on the way back out.
	 * `0` when nothing is focused, matching the renderer's "first root
	 * item is the entry point" fallback.
	 *
	 * Derived on read rather than stored: an aggregation reorder shifts
	 * every index, and the renderer patches cells in place, so a stored
	 * copy would keep naming whichever item has since taken that slot.
	 */
	private _getFocusedItemIndex(): number {
		if (!this._focusedItem) return 0;
		const idx = this._getVisibleItems().indexOf(this._getRootAncestor(this._focusedItem));
		return idx < 0 ? 0 : idx;
	}

	/**
	 * The item whose cell the event landed in, or `undefined` outside any
	 * cell. Resolves through `closest`, which walks up from the target and
	 * so lands on the innermost cell: a container's DOM contains its nested
	 * children's, and matching with `contains` over the flat aggregation
	 * would instead return whichever of the two was declared first.
	 */
	private _itemFromEventTarget(target: HTMLElement | null): AdvancedTablarItem | undefined {
		const cellEl = target?.closest(".ui5MiscUtilAdvancedTablarCell");
		return cellEl ? this.getItems().find((it) => it.getDomRef() === cellEl) : undefined;
	}

	/**
	 * The root-frame item an item sits under, or the item itself when it
	 * is already at the root. `getStackAncestors` returns the chain
	 * root-first over the same index, so the first entry is the answer.
	 */
	private _getRootAncestor(item: AdvancedTablarItem): AdvancedTablarItem {
		return item.getStackAncestors()[0] ?? item;
	}

	private _getStackParentItem(item: AdvancedTablarItem): AdvancedTablarItem | null {
		return this._getStackIndex().parentOf.get(item) ?? null;
	}

	/**
	 * Domain key of a frame: the container item's `key` for an inner
	 * frame, this tablar's own `key` for the root frame. What a commit
	 * needs to name its destination, and unlike the item reference it
	 * survives a model refresh that recreated the item instances.
	 */
	private _frameKey(parent: AdvancedTablarItem | null): string {
		return parent ? parent.getKey() : this.getKey();
	}

	/**
	 * A refresh re-runs the binding underneath an in-flight gesture, so a
	 * keyboard drag or resize left running would go on to commit against
	 * positions the model has since moved, and a FLIP capture would animate
	 * from rectangles that no longer describe anything. End those first,
	 * then let `ManagedObject` rebuild the aggregation.
	 *
	 * The focus reference is deliberately left alone. `updateAggregation`
	 * reuses the existing item clones and only re-sets their binding
	 * contexts, so the focused cell is normally still rendered afterwards;
	 * dropping the reference here handed the tab stop to the first root
	 * item and made the next arrow key navigate from there.
	 * `onAfterRendering` drops it if this particular item did go away,
	 * which is the case that actually needs handling.
	 *
	 * Only bound aggregations reach this hook, which is exactly the case a
	 * refresh can land in the middle of a gesture.
	 */
	updateItems(changeReason: ChangeReason, eventInfo: { detailedReason?: string }): void {
		this._cancelDragSession();
		this.updateAggregation("items", changeReason, eventInfo);
	}

	/**
	 * Invalidating is how this control learns that something feeding stack
	 * resolution changed: a `key` or `stackParentKey` write invalidates the
	 * item and propagates here, and so does an `items` mutation. Dropping
	 * the index here is therefore enough to keep it from being read stale,
	 * with no per-property hooks to keep in sync.
	 */
	invalidate(origin?: ManagedObject): void {
		this._stackIndex = null;
		super.invalidate(origin);
	}

	/**
	 * The resolved stack index, rebuilt if an invalidation dropped it.
	 * Read by items delegating `getStackChildren` / `getStackAncestors`.
	 *
	 * @internal
	 */
	_getStackIndex(): StackIndex {
		this._stackIndex ??= this._buildStackIndex();
		return this._stackIndex;
	}

	/**
	 * Resolves every item's `stackParentKey` against the tablar's own key
	 * index, then buckets the present items into root-frame items and
	 * per-container child lists. One pass per invalidation, so resolution
	 * is a map lookup at every call site instead of a scan.
	 */
	private _buildStackIndex(): StackIndex {
		const items = this.getItems();
		const byKey = this._indexItemsByKey(items);
		const parentOf = new Map<AdvancedTablarItem, AdvancedTablarItem | null>();
		for (const item of items) parentOf.set(item, this._resolveStackParent(item, byKey));

		const childrenOf = new Map<AdvancedTablarItem, AdvancedTablarItem[]>();
		const roots: AdvancedTablarItem[] = [];
		for (const item of items) {
			if (!item.getPresent()) continue;
			const parent = parentOf.get(item) ?? null;
			if (!parent) {
				roots.push(item);
				continue;
			}
			const siblings = childrenOf.get(parent);
			if (siblings) siblings.push(item);
			else childrenOf.set(parent, [item]);
		}
		return { parentOf, childrenOf, roots };
	}

	/**
	 * Maps `key` to item for the items that declare one. A duplicate key
	 * makes a data bug look like a layout bug, so it is logged and the
	 * first item wins.
	 */
	private _indexItemsByKey(items: AdvancedTablarItem[]): Map<string, AdvancedTablarItem> {
		const byKey = new Map<string, AdvancedTablarItem>();
		for (const item of items) {
			const key = item.getKey();
			if (!key) continue;
			if (byKey.has(key)) {
				Log.warning(
					`AdvancedTablar: duplicate item key '${key}'. The first item declaring it wins for stackParentKey resolution; the later one cannot be named as a stack parent.`,
					undefined,
					LOG_COMPONENT,
				);
				continue;
			}
			byKey.set(key, item);
		}
		return byKey;
	}

	/**
	 * The container an item resolves to, or `null` for the root frame.
	 *
	 * Empty, this tablar's own key, and a key naming no sibling all mean
	 * root. The last is the common case against a real service, where a
	 * root-level row still carries its frame's id, so it is not a warning.
	 * A key resolving to the item itself or below it is, because it is
	 * always a data error, and it is logged rather than thrown: a bound
	 * property receives values in whatever order the model applies them,
	 * so a cycle that exists only between two binding updates must not
	 * tear down the view.
	 */
	private _resolveStackParent(
		item: AdvancedTablarItem,
		byKey: Map<string, AdvancedTablarItem>,
	): AdvancedTablarItem | null {
		const parentKey = item.getStackParentKey();
		if (!parentKey || parentKey === this.getKey()) return null;
		const parent = byKey.get(parentKey) ?? null;
		if (!parent) return null;
		if (parent === item) {
			Log.warning(
				`AdvancedTablar: item '${item.getKey()}' names itself as stackParentKey. Placed in the root frame.`,
				undefined,
				LOG_COMPONENT,
			);
			return null;
		}
		if (this._isStackDescendant(parent, item, byKey)) {
			Log.warning(
				`AdvancedTablar: stackParentKey cycle between '${item.getKey()}' and '${parent.getKey()}'. '${item.getKey()}' is placed in the root frame.`,
				undefined,
				LOG_COMPONENT,
			);
			return null;
		}
		if (!parent.isContainer()) {
			// An atomic item draws no inner grid, so adopting the child here
			// would drop it out of the root slice and render it nowhere.
			Log.warning(
				`AdvancedTablar: item '${item.getKey()}' names atomic item '${parent.getKey()}' as stackParentKey. Placed in the root frame.`,
				undefined,
				LOG_COMPONENT,
			);
			return null;
		}
		return parent;
	}

	/**
	 * Whether `candidate` already sits below `item`, which would make
	 * `item` its own ancestor. Walks the raw keys rather than the resolved
	 * index, because the index is what this call decides. `seen` stops a
	 * cycle further up the chain, whose own members are broken when they
	 * are resolved in turn.
	 */
	private _isStackDescendant(
		candidate: AdvancedTablarItem,
		item: AdvancedTablarItem,
		byKey: Map<string, AdvancedTablarItem>,
	): boolean {
		const seen = new Set<AdvancedTablarItem>();
		let current: AdvancedTablarItem | null = candidate;
		while (current && !seen.has(current)) {
			if (current === item) return true;
			seen.add(current);
			current = byKey.get(current.getStackParentKey()) ?? null;
		}
		return false;
	}

	/**
	 * Item of this tablar with the given UI5 id, or `null`. Resolves through
	 * the framework's element registry rather than scanning the aggregation,
	 * then rejects anything that is not an item of *this* tablar so a
	 * foreign id can never enter a layout decision.
	 */
	private _getItemById(id: string): AdvancedTablarItem | null {
		const element = UI5Element.getElementById(id);
		return element instanceof AdvancedTablarItem && element.getParent() === this
			? element
			: null;
	}

	/**
	 * Present items eligible for the root-level grid. Items adopted as
	 * nested children are filtered out; they render inside their
	 * container's inner frame. Engine call sites that decide collision,
	 * swap, and indicator placement against the root grid use this helper.
	 */
	private _getVisibleItems(): AdvancedTablarItem[] {
		return this._getStackIndex().roots;
	}

	/** Frame descriptor for the frame that contains `item`. */
	private _getFrameOf(item: AdvancedTablarItem): Frame {
		return this._getFrame(this._getStackParentItem(item));
	}

	private _getResourceBundle(): ResourceBundle | undefined {
		if (!this._resourceBundle) {
			this._resourceBundle = Lib.getResourceBundleFor("ui5.misc.util");
		}
		return this._resourceBundle;
	}

	/**
	 * Get effective spans for a given rotation value (used for tentative rotation during DnD).
	 */
	private _getSpansForRotation(
		item: AdvancedTablarItem,
		rotation: Rotation,
	): { columnSpan: number; rowSpan: number } {
		if (rotation === 90 || rotation === 270) {
			return { columnSpan: item.getRowSpan(), rowSpan: item.getColumnSpan() };
		}
		return { columnSpan: item.getColumnSpan(), rowSpan: item.getRowSpan() };
	}

	private _announce(key: string, ...args: (string | number)[]): void {
		const rb = this._getResourceBundle();
		if (!rb) return;
		const text = rb.getText(key, args.map(String)) ?? "";
		InvisibleMessage.getInstance().announce(text, InvisibleMessageMode.Polite);
	}

	/**
	 * Sets the number of columns in the grid.
	 *
	 * Cancels any active keyboard drag or keyboard resize and discards any
	 * pending FLIP capture before applying the change, because the indicator,
	 * position data, and captured rectangles all become invalid when grid
	 * dimensions change.
	 *
	 * @param value - New column count (default 1)
	 * @returns Reference to `this` for method chaining
	 */
	setColumns(value: number): this {
		if (value !== this.getColumns()) {
			this._cancelDragSession();
		}
		this.setProperty("columns", value);
		return this;
	}

	/**
	 * Sets the number of rows in the grid.
	 *
	 * Cancels any active keyboard drag or keyboard resize and discards any
	 * pending FLIP capture before applying the change, because the indicator,
	 * position data, and captured rectangles all become invalid when grid
	 * dimensions change.
	 *
	 * @param value - New row count (default 1)
	 * @returns Reference to `this` for method chaining
	 */
	setRows(value: number): this {
		if (value !== this.getRows()) {
			this._cancelDragSession();
		}
		this.setProperty("rows", value);
		return this;
	}

	/**
	 * Sets the grid rotation.
	 *
	 * Cancels any active keyboard drag or keyboard resize and discards any
	 * pending FLIP capture before applying the change, because the indicator,
	 * position data, and captured rectangles all become invalid when the
	 * coordinate system rotates.
	 *
	 * @param value - New rotation (default 0)
	 * @returns Reference to `this` for method chaining
	 */
	setRotation(value: Rotation): this {
		if (value !== this.getRotation()) {
			this._cancelDragSession();
		}
		this.setProperty("rotation", value);
		return this;
	}

	/**
	 * Sets the grid cell width.
	 *
	 * Cancels any active keyboard drag or keyboard resize and discards any
	 * pending FLIP capture before applying the change, because the cached
	 * track sizes in the drag session would no longer match the new layout.
	 *
	 * @param value - New cell width (any CSS grid track size)
	 * @returns Reference to `this` for method chaining
	 */
	setCellWidth(value: string): this {
		if (value !== this.getCellWidth()) {
			this._cancelDragSession();
		}
		this.setProperty("cellWidth", value);
		return this;
	}

	/**
	 * Sets the grid cell height.
	 *
	 * Cancels any active keyboard drag or keyboard resize and discards any
	 * pending FLIP capture before applying the change, because the cached
	 * track sizes in the drag session would no longer match the new layout.
	 *
	 * @param value - New cell height (any CSS grid track size)
	 * @returns Reference to `this` for method chaining
	 */
	setCellHeight(value: string): this {
		if (value !== this.getCellHeight()) {
			this._cancelDragSession();
		}
		this.setProperty("cellHeight", value);
		return this;
	}

	/**
	 * Sets the grid gap.
	 *
	 * Cancels any active keyboard drag or keyboard resize and discards any
	 * pending FLIP capture before applying the change, because the cached
	 * track sizes in the drag session would no longer match the new layout.
	 *
	 * @param value - New gap (any CSS size)
	 * @returns Reference to `this` for method chaining
	 */
	setGap(value: string): this {
		if (value !== this.getGap()) {
			this._cancelDragSession();
		}
		this.setProperty("gap", value);
		return this;
	}

	/**
	 * Check whether a rectangle of the given span fits at the given position on
	 * this grid, and if not, which existing items would collide.
	 *
	 * Read-only. The method never mutates the control or its items.
	 *
	 * Coordinates are 1-based logical grid coordinates (the same space
	 * `AdvancedTablarItem.getColumn()` / `getRow()` report). Rotation is a rendering
	 * transform and does not change which logical cells items occupy, so this
	 * method returns identical results regardless of the current `rotation`.
	 *
	 * Typical use is consumer-driven validation before committing a position or
	 * span change (e.g. a resize toolbar that asks "would this grow fit?" before
	 * calling `setColumnSpan`).
	 *
	 * @param column - 1-based target column
	 * @param row - 1-based target row
	 * @param columnSpan - Number of columns the rectangle spans
	 * @param rowSpan - Number of rows the rectangle spans
	 * @param excludeId - Optional id of an item to ignore during the scan (pass
	 *                    the id of the item being moved or resized so it does
	 *                    not collide with itself)
	 * @returns `{ fits: true, collidingItems: [] }` when the rectangle fits;
	 *          `{ fits: false, collidingItems: [...] }` when it overlaps existing
	 *          items; `{ fits: false, collidingItems: [] }` when the rectangle
	 *          is out of grid bounds.
	 */
	checkPlacement(
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		excludeId?: string,
	): { fits: boolean; collidingItems: AdvancedTablarItem[] } {
		const { fits, occupyingItems } = checkCollision(
			column,
			row,
			columnSpan,
			rowSpan,
			this.getColumns(),
			this.getRows(),
			this._getVisibleItems(),
			excludeId,
		);
		return { fits, collidingItems: occupyingItems };
	}

	/**
	 * Whether the visual axes are flipped relative to the logical ones:
	 * the renderer composes item rotation (`getEffectiveSpans`) with
	 * control rotation (`rotateCoordinates`) and each contributes one
	 * axis swap, so they cancel when both or neither apply. Every path
	 * that turns a gesture the user made in visual space into a logical
	 * span reads it from here.
	 */
	private _axesSwapped(item: AdvancedTablarItem): boolean {
		const itemR = item.getRotation();
		const frameR = this._getFrameOf(item).rotation;
		return (itemR === 90 || itemR === 270) !== (frameR === 90 || frameR === 270);
	}

	/**
	 * Translates an arbitrary pair of _logical_ spans into _visual_ spans
	 * for the given item, applying only the item's own rotation (90/270
	 * swap axes; 0/180 leave them alone). Generalisation of
	 * {@link AdvancedTablarItem#getEffectiveSpans} to spans the item does
	 * not yet hold (e.g. a proposed resize before commit).
	 *
	 * `_updateDropIndicator` and `checkPlacement` both expect post-item-
	 * rotation spans; both pointer and keyboard resize paths route through
	 * this helper so the rotation translation lives in one place.
	 *
	 * @internal
	 */
	private _visualSpansFor(
		item: AdvancedTablarItem,
		colSpan: number,
		rowSpan: number,
	): { columnSpan: number; rowSpan: number } {
		const r = item.getRotation();
		if (r === 90 || r === 270) {
			return { columnSpan: rowSpan, rowSpan: colSpan };
		}
		return { columnSpan: colSpan, rowSpan };
	}

	/**
	 * Validates a proposed resize for `item`. Uses {@link checkPlacement}
	 * with the item itself excluded from the scan. Rejects spans below the
	 * 1x1 floor; otherwise delegates entirely to the existing engine.
	 *
	 * Caller passes _logical_ spans (the values that will be written to
	 * `setColumnSpan` / `setRowSpan`); the helper handles the rotation
	 * translation internally.
	 *
	 * @internal
	 */
	private _validateResize(
		item: AdvancedTablarItem,
		newColSpan: number,
		newRowSpan: number,
	): { fits: boolean; collidingItems: AdvancedTablarItem[] } {
		if (newColSpan < 1 || newRowSpan < 1) {
			return { fits: false, collidingItems: [] };
		}
		const visual = this._visualSpansFor(item, newColSpan, newRowSpan);
		// Scoped to the item's own frame, not the root grid: a nested cell
		// grows into its container's inner tracks and stops there.
		const frame = this._getFrameOf(item);
		const { fits, occupyingItems } = checkCollision(
			item.getColumn(),
			item.getRow(),
			visual.columnSpan,
			visual.rowSpan,
			frame.columns,
			frame.rows,
			frame.items,
			item.getId(),
		);
		return { fits, collidingItems: occupyingItems };
	}

	/**
	 * Fires `resizeRequested`. If allowed, optionally writes the new spans
	 * (gated on {@link #getDragDropAutoUpdate}), fires `resize`, and
	 * announces the commit.
	 *
	 * Caller is responsible for validating the proposed spans against the
	 * grid; this method assumes the footprint already fits.
	 *
	 * @internal
	 */
	private _commitResize(
		item: AdvancedTablarItem,
		newColSpan: number,
		newRowSpan: number,
		browserEvent: object | undefined,
	): void {
		const oldColumnSpan = item.getColumnSpan();
		const oldRowSpan = item.getRowSpan();
		if (oldColumnSpan === newColSpan && oldRowSpan === newRowSpan) {
			return;
		}
		const allowed = this.fireResizeRequested({
			item,
			oldColumnSpan,
			oldRowSpan,
			newColumnSpan: newColSpan,
			newRowSpan: newRowSpan,
			browserEvent,
		});
		if (!allowed) return;

		if (this.getDragDropAutoUpdate()) {
			item.setColumnSpan(newColSpan);
			item.setRowSpan(newRowSpan);
		}

		this.fireResize({
			item,
			oldColumnSpan,
			oldRowSpan,
			newColumnSpan: newColSpan,
			newRowSpan: newRowSpan,
			browserEvent,
		});

		this._announce(
			"ADVANCEDTABLAR_A11Y_RESIZE_COMMITTED",
			item.getTitle() || item.getKey(),
			newColSpan,
			newRowSpan,
		);
	}

	/**
	 * Pointer-down on a resize grip. Captures drag state and registers
	 * per-drag pointermove / pointerup / pointercancel listeners. Stops the
	 * cell-press path via `preventDefault` + `stopPropagation` so the grip
	 * doesn't double as a tap target.
	 */
	private _onResizePointerDown(event: PointerEvent, grip: HTMLElement): void {
		// Only the primary button starts a gesture; right-click and middle-
		// click would otherwise capture an unwanted resize and steal the
		// browser's context menu / autoscroll.
		if (event.button !== 0) return;
		if (!this.getResizeEnabled()) return;
		const cell = grip.closest(".ui5MiscUtilAdvancedTablarCell") as HTMLElement | null;
		if (!cell) return;
		const item = this._getItemById(cell.id);
		if (!item || !item.getResizable() || item.getLocked()) return;

		event.preventDefault();
		event.stopPropagation();

		const cellRect = cell.getBoundingClientRect();
		// `cellRect.width` is the rendered visual width. The renderer
		// composes item rotation (`getEffectiveSpans`) with control rotation
		// (`rotateCoordinates`); each contributes one axis swap, so visual
		// columnSpan equals logical columnSpan iff the two swaps cancel.
		// Compute the visual columnSpan / rowSpan directly so `cellSize`
		// always carries the per-cell width and height the user actually
		// sees, regardless of which rotation paths are active.
		const axesSwapped = this._axesSwapped(item);
		const visualColSpan = axesSwapped ? item.getRowSpan() : item.getColumnSpan();
		const visualRowSpan = axesSwapped ? item.getColumnSpan() : item.getRowSpan();
		this._pointerResizeState = {
			item,
			startCol: item.getColumn(),
			startRow: item.getRow(),
			startColSpan: item.getColumnSpan(),
			startRowSpan: item.getRowSpan(),
			anchorRect: cellRect,
			cellSize: {
				width: cellRect.width / visualColSpan,
				height: cellRect.height / visualRowSpan,
			},
			axesSwapped,
			proposal: undefined,
			grip,
			pointerId: event.pointerId,
		};
		grip.setPointerCapture(event.pointerId);

		const controller = this._domListenerController!;
		const move = (e: PointerEvent): void => this._onResizePointerMove(e, item);
		const up = (e: PointerEvent): void => {
			grip.removeEventListener("pointermove", move);
			grip.removeEventListener("pointerup", up);
			grip.removeEventListener("pointercancel", up);
			this._onResizePointerUp(e, item);
		};
		grip.addEventListener("pointermove", move, { signal: controller.signal });
		grip.addEventListener("pointerup", up, { signal: controller.signal });
		grip.addEventListener("pointercancel", up, { signal: controller.signal });
	}

	/**
	 * Axis-lock follows the user's visual movement. The dominant visual axis
	 * grows; the other span stays. With axes swapped the visually-locked
	 * dimension maps to the opposite logical span.
	 */
	private static _lockResizeAxis(
		spans: { colSpan: number; rowSpan: number },
		start: { colSpan: number; rowSpan: number },
		axesSwapped: boolean,
		visualColDelta: number,
		visualRowDelta: number,
	): { colSpan: number; rowSpan: number } {
		if (Math.abs(visualColDelta) >= Math.abs(visualRowDelta)) {
			return axesSwapped
				? { colSpan: start.colSpan, rowSpan: spans.rowSpan }
				: { colSpan: spans.colSpan, rowSpan: start.rowSpan };
		}
		return axesSwapped
			? { colSpan: spans.colSpan, rowSpan: start.rowSpan }
			: { colSpan: start.colSpan, rowSpan: spans.rowSpan };
	}

	/**
	 * Pointer-move during a resize drag. Translates pointer delta into span
	 * deltas, applies the optional Shift axis-lock, validates against the
	 * grid, and previews the proposed footprint via the drop indicator.
	 */
	private _onResizePointerMove(event: PointerEvent, item: AdvancedTablarItem): void {
		const state = this._pointerResizeState;
		if (!state || state.item !== item) return;
		const { axesSwapped } = state;
		// Measure from the edges that actually travel. Control rotation moves
		// the fixed corner off the top-left and RTL mirrors the horizontal
		// axis; `resizeGrowthSigns` composes both, and the grip is rendered on
		// the corner it names, so the pointer delta reads positive exactly
		// when the user drags the way the cell grows.
		const growth = resizeGrowthSigns(this._getFrameOf(item).rotation, Localization.getRTL());
		const dx =
			growth.x > 0
				? event.clientX - state.anchorRect.right
				: state.anchorRect.left - event.clientX;
		const dy =
			growth.y > 0
				? event.clientY - state.anchorRect.bottom
				: state.anchorRect.top - event.clientY;
		const visualColDelta = Math.round(dx / state.cellSize.width);
		const visualRowDelta = Math.round(dy / state.cellSize.height);

		// Translate visual deltas (what the user dragged) into logical span
		// deltas via the cached `axesSwapped` (item-rotation XOR
		// control-rotation, set at pointer-down).
		const colDelta = axesSwapped ? visualRowDelta : visualColDelta;
		const rowDelta = axesSwapped ? visualColDelta : visualRowDelta;

		let newColSpan = Math.max(1, state.startColSpan + colDelta);
		let newRowSpan = Math.max(1, state.startRowSpan + rowDelta);

		if (event.shiftKey) {
			const locked = AdvancedTablar._lockResizeAxis(
				{ colSpan: newColSpan, rowSpan: newRowSpan },
				{ colSpan: state.startColSpan, rowSpan: state.startRowSpan },
				axesSwapped,
				visualColDelta,
				visualRowDelta,
			);
			newColSpan = locked.colSpan;
			newRowSpan = locked.rowSpan;
		}

		const result = this._validateResize(item, newColSpan, newRowSpan);
		// `_updateDropIndicator` expects post-item-rotation spans (it
		// applies control rotation itself). Route the preview through
		// `_visualSpansFor` so the indicator footprint matches what the
		// renderer paints after commit, regardless of either rotation.
		const previewLogicalCol = result.fits ? newColSpan : state.startColSpan;
		const previewLogicalRow = result.fits ? newRowSpan : state.startRowSpan;
		const previewVisual = this._visualSpansFor(item, previewLogicalCol, previewLogicalRow);
		this._showDropIndicatorIn(
			this._getStackParentItem(item),
			state.startCol,
			state.startRow,
			previewVisual.columnSpan,
			previewVisual.rowSpan,
			result.fits ? "move" : "blocked",
			[],
		);

		const cellNode = item.getDomRef() as HTMLElement | null;
		if (cellNode) {
			cellNode.classList.toggle(
				"ui5MiscUtilAdvancedTablarCell--resizeAxisX",
				event.shiftKey && newRowSpan === state.startRowSpan,
			);
			cellNode.classList.toggle(
				"ui5MiscUtilAdvancedTablarCell--resizeAxisY",
				event.shiftKey && newColSpan === state.startColSpan,
			);
		}

		state.proposal = result.fits ? { columnSpan: newColSpan, rowSpan: newRowSpan } : undefined;
	}

	/**
	 * Pointer-up / pointer-cancel ends a resize drag. Clears state before
	 * any commit logic runs (so a thrown error in the commit path still
	 * leaves the control in a clean state), hides the drop indicator,
	 * removes axis-lock classes, and routes the proposed footprint through
	 * `_commitResize` when one was captured and differs from the start spans.
	 */
	private _onResizePointerUp(event: PointerEvent, item: AdvancedTablarItem): void {
		const state = this._pointerResizeState;
		if (!state || state.item !== item) return;
		const proposal = state.proposal;
		this._clearPointerResizeIndicator(item);
		this._pointerResizeState = undefined;

		if (!proposal) return;
		if (proposal.columnSpan === state.startColSpan && proposal.rowSpan === state.startRowSpan) {
			return;
		}
		this._commitResize(item, proposal.columnSpan, proposal.rowSpan, event);
	}

	/**
	 * Cancels a pointer resize drag mid-flight. Clears the indicator and
	 * the axis-lock classes, releases pointer capture (so subsequent
	 * pointer events route normally to the document instead of staying on
	 * the captured grip until the user releases the physical button), and
	 * drops the captured state. No commit, no announcement (the user
	 * already saw the indicator disappear). Used by `onsapescape` so ESC
	 * during a mouse drag aborts the gesture, matching the keyboard mode
	 * contract.
	 */
	private _cancelPointerResize(): void {
		const state = this._pointerResizeState;
		if (!state) return;
		this._clearPointerResizeIndicator(state.item);
		if (state.grip.hasPointerCapture(state.pointerId)) {
			state.grip.releasePointerCapture(state.pointerId);
		}
		this._pointerResizeState = undefined;
	}

	private _clearPointerResizeIndicator(item: AdvancedTablarItem): void {
		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		indicator?.classList.add("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
		const cellNode = item.getDomRef() as HTMLElement | null;
		cellNode?.classList.remove(
			"ui5MiscUtilAdvancedTablarCell--resizeAxisX",
			"ui5MiscUtilAdvancedTablarCell--resizeAxisY",
		);
	}

	/**
	 * Suggest the nearest grid cell where a rectangle of the given span would
	 * fit without colliding with any existing item or exceeding grid bounds.
	 *
	 * Read-only. The method never mutates the control or its items; it
	 * returns a suggested position for the consumer to apply (or ignore).
	 *
	 * The search is anchored at `(column, row)` and expands outward to the
	 * nearest free cell by Manhattan distance. If the anchor itself is free
	 * the anchor comes back unchanged.
	 *
	 * Typical use is programmatic placement where the intended cell is
	 * occupied and the consumer wants the library's opinion on where an
	 * item should go instead. `placementMode` does NOT apply here: setter-
	 * driven position changes (`setColumn` / `setRow`) always store their
	 * argument verbatim, and this helper only suggests, never commits.
	 *
	 * @example
	 * ```ts
	 * const spot = advancedtablar.findNearestFreePosition(5, 4, item.getColumnSpan(), item.getRowSpan(), item.getId());
	 * if (spot) {
	 *   item.setColumn(spot.column);
	 *   item.setRow(spot.row);
	 * }
	 * ```
	 *
	 * @param column - 1-based column anchoring the search
	 * @param row - 1-based row anchoring the search
	 * @param columnSpan - Number of columns the rectangle spans. For an item
	 *                     with per-item rotation (`90` / `270`), pass
	 *                     `item.getEffectiveSpans().columnSpan` so the search
	 *                     matches the item's rendered footprint.
	 * @param rowSpan - Number of rows the rectangle spans. Same rotation
	 *                  caveat as `columnSpan`.
	 * @param excludeId - Optional id of an item to ignore during the scan
	 *                    (pass the id of an item already on the grid so its
	 *                    own footprint does not block the search)
	 * @returns The nearest free `{ column, row }` position, or `null` when
	 *          no cell fits the rectangle. The most common triggers are a
	 *          fully occupied grid and a span that exceeds the grid
	 *          dimensions; callers must handle `null` as a blocked outcome.
	 */
	findNearestFreePosition(
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		excludeId?: string,
	): { column: number; row: number } | null {
		return findNearestFreePosition({
			columnSpan,
			rowSpan,
			sourceCol: column,
			sourceRow: row,
			maxColumns: this.getColumns(),
			maxRows: this.getRows(),
			existingItems: this._getVisibleItems(),
			excludeIds: excludeId !== undefined ? [excludeId] : [],
		});
	}

	onBeforeRendering(): void {
		// A keyboard gesture whose enabling flags were switched off mid-gesture
		// cannot commit any more; end it instead of leaving it to a later Space.
		const dragState = this._keyboardDragState;
		if (dragState && (dragState.draggedItem.getLocked() || !this.getDragDropEnabled())) {
			this._cancelKeyboardDrag();
		}
		const resizeState = this._keyboardResizeState;
		if (
			resizeState &&
			(resizeState.item.getLocked() ||
				!resizeState.item.getResizable() ||
				!this.getResizeEnabled())
		) {
			this._cancelKeyboardResize();
		}

		// Only recreate DnD config when the enabled state changes.
		// `destroyDragDropConfig` wipes the DragInfo's EventProvider registry,
		// so an in-flight mouse drag never reaches its `dragEnd`; keyboard
		// drags are cancelled below while their config still exists.
		const shouldEnable = this.getDragDropEnabled();
		if (shouldEnable !== this._dndConfigured) {
			if (!shouldEnable && this._keyboardDragState) {
				this._cancelKeyboardDrag();
			}
			this.destroyDragDropConfig();
			if (shouldEnable) {
				// The group keeps another AdvancedTablar's DropInfo from accepting
				// this control's items (a DropInfo without a group accepts any drag).
				const dragInfo = new DragInfo({
					sourceAggregation: "items",
					groupName: this.getId(),
				});
				dragInfo.attachDragStart((event: DragInfo$DragStartEvent) =>
					this._onDragStart(event),
				);
				dragInfo.attachDragEnd((event) => this._onDragEnd(event));
				this.addDragDropConfig(dragInfo);

				const dropInfo = new DropInfo({ groupName: this.getId() });
				dropInfo.attachDragOver((event: DropInfo$DragOverEvent) => this._onDragOver(event));
				dropInfo.attachDrop((event: DropInfo$DropEvent) => this._onDrop(event));
				this.addDragDropConfig(dropInfo);
			}
			this._dndConfigured = shouldEnable;
		}
	}

	onAfterRendering(): void {
		// Run any pending FLIP animation first so the displaced item starts
		// transitioning before we touch indicator-side state.
		this._runPendingFlip();

		// Overlay and primary drop-indicator are renderer-owned and resolved by
		// id via `getDomRef`, so no stale-ref cleanup is needed. Any dynamic
		// swap-destination overlays we appended during the previous drag are
		// ours to manage; the renderer's stream omits them, so apiVersion 4
		// already removes them from the DOM, but stale Map entries would
		// still keep references alive. Clear the Map so the next drag rebuilds
		// against the freshly rendered grid. Keyboard drag cancellation itself
		// is handled explicitly by every grid-geometry setter via
		// `_cancelDragSession()`.
		this._swapDestinationIndicators?.clear();

		const items = this._getVisibleItems();
		// Drop the focus reference when its item is not in the rendered DOM:
		// destroyed, removed from the aggregation, no longer present, or a
		// still-present nested child whose container stopped rendering. A
		// reference to an unrendered item would leave the grid with no tab
		// stop at all, because the renderer hands the tabindex to this item
		// and falls back to the first root item only when the reference is
		// null. The DOM is already patched here, so its own verdict is the
		// one that matters.
		if (this._focusedItem && !this._focusedItem.getDomRef()) {
			this._focusedItem = null;
		}

		const domRef = this.getDomRef() as HTMLElement | null;
		this._syncItemNavigation(items, domRef);

		// apiVersion 4 patches DOM in place; abort prior listeners to avoid accumulation.
		// The abort also drops an in-flight pointer resize's listeners, so end
		// that gesture with them rather than leave its state behind.
		this._cancelPointerResize();
		this._domListenerController?.abort();
		this._domListenerController = new AbortController();
		const { signal } = this._domListenerController;

		if (domRef) {
			domRef.addEventListener(
				"focusin",
				(e: FocusEvent) => {
					const target = e.target as HTMLElement;
					const focusedItem = this._itemFromEventTarget(target);
					if (focusedItem) this._focusedItem = focusedItem;
					this._releaseNestedTabStops(focusedItem?.getDomRef() ?? null);
				},
				{ signal },
			);

			domRef.addEventListener(
				"focusout",
				(e: FocusEvent) => {
					const related = e.relatedTarget as HTMLElement | null;
					const focusLeftControl = !related || !domRef.contains(related);
					if (!focusLeftControl) return;
					// ItemNavigation parks the stop on the root ancestor on the way out.
					this._releaseNestedTabStops(null);
					if (this._keyboardDragState) {
						this._cancelKeyboardDrag();
					}
					if (this._keyboardResizeState) {
						this._cancelKeyboardResize();
					}
				},
				{ signal },
			);
		}

		// Resize grips: each rendered grip span is the pointer-down target.
		// Per-drag pointermove / pointerup / pointercancel listeners are
		// registered on the grip itself in `_onResizePointerDown`, all sharing
		// the same `_domListenerController` signal so the next render's
		// `controller.abort()` cleans up any in-flight drag listeners.
		const gridRef = this._getGridDomRef();
		if (gridRef) {
			gridRef
				.querySelectorAll<HTMLElement>("[data-advancedtablar-resize-grip]")
				.forEach((grip) => {
					grip.addEventListener(
						"pointerdown",
						(event) => this._onResizePointerDown(event, grip),
						{ signal },
					);
				});
		}

		this._repaintKeyboardGesture();
	}

	/**
	 * Re-points `ItemNavigation` at the freshly rendered root cells and pins
	 * the roving tab-stop.
	 *
	 * `setItemDomRefs` resets every cell's tabindex to -1 and offers no public
	 * way to pin one until something is actually focused, so without an
	 * explicit entry point the grid is keyboard-unreachable on first render.
	 * `ItemNavigation` also only knows root cells, so it parks the stop on the
	 * root ancestor when focus sits on a nested one. Both are corrected here,
	 * mirroring the renderer's own fallback so DOM and renderer agree on which
	 * single cell carries `tabindex="0"`.
	 */
	private _syncItemNavigation(items: AdvancedTablarItem[], domRef: HTMLElement | null): void {
		if (this._itemNavigation && domRef) {
			const itemDomRefs = items
				.map((it) => it.getDomRef() as HTMLElement | null)
				.filter((el): el is HTMLElement => el !== null);
			// Pre-seed iFocusedIndex: at its -1 default, setItemDomRefs resets
			// every tabindex="0" cell to -1 and drops the renderer's roving stop.
			const focusedIndex = this._getFocusedItemIndex();
			(this._itemNavigation as unknown as { iFocusedIndex: number }).iFocusedIndex =
				focusedIndex;
			this._itemNavigation.setRootDomRef(domRef);
			this._itemNavigation.setItemDomRefs(itemDomRefs);
			this._itemNavigation.setSelectedIndex(focusedIndex);
		}

		const tabStop: AdvancedTablarItem | null = this._focusedItem ?? items[0] ?? null;
		if (!tabStop) return;
		for (const rootItem of items) {
			if (rootItem === tabStop) continue;
			(rootItem.getDomRef() as HTMLElement | null)?.setAttribute("tabindex", "-1");
		}
		(tabStop.getDomRef() as HTMLElement | null)?.setAttribute("tabindex", "0");
	}

	/**
	 * Drops the tab stop from every nested cell except `keep`. The renderer
	 * hands the stop to a focused nested cell, which `ItemNavigation` never
	 * sees: it only resets root cells, so without this a nested stop outlives
	 * the focus that earned it and the grid ends up with two.
	 */
	private _releaseNestedTabStops(keep: Element | null): void {
		this._getGridDomRef()
			?.querySelectorAll<HTMLElement>(
				'[data-advancedtablar-grid="inner"] .ui5MiscUtilAdvancedTablarCell[tabindex="0"]',
			)
			.forEach((cell) => {
				if (cell !== keep) cell.setAttribute("tabindex", "-1");
			});
	}

	/**
	 * Repaints the indicator for an active keyboard drag or resize. The
	 * renderer emits cells and the indicator with no gesture feedback, so a
	 * render mid-gesture (a bound property update, say) would otherwise hide
	 * it while the gesture is still running.
	 */
	private _repaintKeyboardGesture(): void {
		const dragState = this._keyboardDragState;
		if (dragState) {
			dragState.draggedItem
				.getDomRef()
				?.classList.add("ui5MiscUtilAdvancedTablarCell--keyboardDragging");
			const spans = this._getSpansForRotation(
				dragState.draggedItem,
				dragState.tentativeRotation,
			);
			const dragFrameParent = this._getStackParentItem(dragState.draggedItem);
			const resolved = this._resolveDropAction(
				dragState.draggedItem,
				dragState.indicatorCol,
				dragState.indicatorRow,
				spans,
				dragFrameParent,
			);
			dragState.indicatorAction = resolved.action;
			this._showDropIndicatorIn(
				dragFrameParent,
				dragState.indicatorCol,
				dragState.indicatorRow,
				spans.columnSpan,
				spans.rowSpan,
				dragState.indicatorAction,
				resolved.displacedPlacements,
			);
		}

		const resizeState = this._keyboardResizeState;
		if (resizeState) {
			const visual = this._visualSpansFor(
				resizeState.item,
				resizeState.proposedColSpan,
				resizeState.proposedRowSpan,
			);
			this._showDropIndicatorIn(
				this._getStackParentItem(resizeState.item),
				resizeState.item.getColumn(),
				resizeState.item.getRow(),
				visual.columnSpan,
				visual.rowSpan,
				"move",
				[],
			);
		}
	}

	/**
	 * Handle tap/click. Dispatch shape mirrors `sap.f.GridContainer` and
	 * `sap.m.ListBase`: the rendered DOM is the source of truth (`__grid` is
	 * the cell surface; the optional header block above it is not), the hit
	 * item is the one whose DOM contains the target (so a tap on a control
	 * nested in the item's content counts), and pixel math runs only when the
	 * click missed every item.
	 *
	 * Press payload (matches `gridvis/tablar/Tablar`):
	 * - When an item is hit, `column` / `row` report the item's logical anchor
	 *   (`item.getColumn()` / `item.getRow()`). Sub-cell precision inside a
	 *   spanning or rotated footprint is intentionally hidden so consumers
	 *   think in terms of which item was activated, matching `sap.m.List#itemPress`.
	 * - For empty-cell hits, `column` / `row` are pixel-mapped through
	 *   `_pixelToLogical` (which applies the rotation transform).
	 *
	 * Two cooperative guards mirror the UI5 1.127 baseline:
	 * - `isMarked` lets nested interactive controls inside a cell suppress the
	 *   parent press by calling `setMarked()` first, the same protocol
	 *   `sap.m/ListItemBase.js:1021,1103,1122,…` and
	 *   `sap.ui.table/extensions/Pointer.js:597` (1.132) follow. A tap that
	 *   fires `press` is marked in turn, so an enclosing interactive control
	 *   does not fire a second press.
	 * - the text-selection guard prevents drag-to-select inside a cell from
	 *   firing a cell activation on mouseup, matching the
	 *   `window.getSelection().toString()` check in
	 *   `sap.m/ListItemBase.js:961-976` (`detectTextSelection`) and
	 *   `sap.ui.table/extensions/Pointer.js:631`.
	 *
	 * `isMarked` is a UI5 runtime extension on `jQuery.Event` that the
	 * `@openui5/types` package does not declare yet, so the parameter type
	 * augments `jQuery.Event` with the missing optional methods locally.
	 */
	ontap(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;

		const gridRef = this._getGridDomRef();
		if (!gridRef) return;

		const target = (event.target ?? null) as HTMLElement | null;
		if (!target || !gridRef.contains(target)) return;

		if ((window.getSelection()?.toString().length ?? 0) > 0) return;

		const nativeEvent = event.originalEvent ?? event;

		const hitItem = this._itemFromEventTarget(target);

		// Item hit: report the item's logical anchor. No pixel math needed.
		if (hitItem) {
			this._firePressAt(hitItem.getColumn(), hitItem.getRow(), hitItem, event, nativeEvent);
			return;
		}

		// Empty-cell hit: pixel-map through the rotation-aware helper. Coords
		// come off the wrapper rather than the unwrapped originalEvent: on
		// the touch path, UI5's tap normalisation copies clientX/Y from
		// changedTouches[0] onto the wrapper, while the raw TouchEvent
		// itself carries no top-level client coords.
		const { clientX, clientY } = event;
		if (clientX === undefined || clientY === undefined) return;
		const pos = this._pixelToLogical(gridRef, clientX, clientY);
		this._firePressAt(pos.column, pos.row, undefined, event, nativeEvent);
	}

	/** Marks the tap as handled and reports the pressed cell. */
	private _firePressAt(
		column: number,
		row: number,
		item: AdvancedTablarItem | undefined,
		event: jQuery.Event & MarkedEvent,
		nativeEvent: Event | jQuery.Event,
	): void {
		event.setMarked?.();
		this.firePress({ column, row, item, browserEvent: nativeEvent });
	}

	/**
	 * Read the parsed grid track sizes and gaps from the rendered AdvancedTablar DOM.
	 * Used by mouse-drag handlers so pixel→cell mapping reflects how the
	 * browser actually laid out the grid (rather than naively dividing the
	 * container width by the column count, which is wrong for any non-`1fr`
	 * cell sizing or whenever a gap is configured).
	 *
	 * Callers on the mouse-drag hot path cache the result in the drag session
	 * and reuse it across every `dragover` frame; track sizes cannot change
	 * mid-drag because dimension setters cancel the drag first.
	 */
	private _readGridTracks(domRef: Element): {
		columnTracks: number[];
		rowTracks: number[];
		columnGap: number;
		rowGap: number;
		/** Distance from the border-box edge to the content box, where track 0 starts. */
		insetLeft: number;
		insetRight: number;
		insetTop: number;
	} {
		const cs = getComputedStyle(domRef);
		const parseTracks = (s: string): number[] =>
			s
				.split(/\s+/)
				.filter(Boolean)
				.map((t) => Number.parseFloat(t))
				.filter((n) => Number.isFinite(n));
		const parseGap = (s: string): number => {
			const n = Number.parseFloat(s);
			return Number.isFinite(n) ? n : 0;
		};
		return {
			columnTracks: parseTracks(cs.gridTemplateColumns),
			rowTracks: parseTracks(cs.gridTemplateRows),
			columnGap: parseGap(cs.columnGap),
			rowGap: parseGap(cs.rowGap),
			// `getBoundingClientRect` is the border box; `gridTemplate*` sizes
			// are content box. Inner frames carry padding, so without this the
			// whole mapping shifts and the far edge falls outside the tracks.
			insetLeft: parseGap(cs.borderLeftWidth) + parseGap(cs.paddingLeft),
			insetRight: parseGap(cs.borderRightWidth) + parseGap(cs.paddingRight),
			insetTop: parseGap(cs.borderTopWidth) + parseGap(cs.paddingTop),
		};
	}

	/**
	 * Map a pointer's client-space coordinates to a 1-based logical grid cell.
	 *
	 * Callers on the mouse-drag hot path (`_onDragOver`, `_onDrop`) should
	 * supply pre-read `tracks` from the drag session to avoid calling
	 * `getComputedStyle` on every mouse event. Track sizes cannot change
	 * mid-drag because every grid-geometry setter
	 * (`setColumns`/`setRows`/`setRotation`/`setCellWidth`/`setCellHeight`/`setGap`)
	 * cancels the drag before applying the change. Falls back to reading on
	 * the spot when `tracks` is omitted (`ontap`).
	 *
	 * The horizontal offset is measured from the inline-start edge: CSS Grid
	 * lays column 1 out at the right edge under RTL. `inTracks` is `false`
	 * when the pointer lies outside the pixel extent of the tracks (e.g. over
	 * the header, or over the empty background around fixed-size tracks); the
	 * cell is then clamped to the nearest edge track.
	 *
	 * `frame` scopes the mapping to a container item's inner grid, which
	 * never rotates; omitted, the control's own `columns` / `rows` /
	 * `rotation` apply.
	 */
	private _pixelToLogical(
		domRef: HTMLElement,
		clientX: number,
		clientY: number,
		tracks?: ReturnType<AdvancedTablar["_readGridTracks"]>,
		frame?: { columns: number; rows: number },
	): { column: number; row: number; inTracks: boolean } {
		const columns = frame ? frame.columns : this.getColumns();
		const rows = frame ? frame.rows : this.getRows();
		const rotation = frame ? 0 : this.getRotation();
		const rect = domRef.getBoundingClientRect();
		const t = tracks ?? this._readGridTracks(domRef);
		const x =
			(Localization.getRTL() ? rect.right - clientX : clientX - rect.left) -
			(Localization.getRTL() ? t.insetRight : t.insetLeft);
		const y = clientY - rect.top - t.insetTop;
		const colCount = t.columnTracks.length;
		const rowCount = t.rowTracks.length;
		let totalColsPx = t.columnGap * Math.max(0, colCount - 1);
		for (let i = 0; i < colCount; i++) totalColsPx += t.columnTracks[i];
		let totalRowsPx = t.rowGap * Math.max(0, rowCount - 1);
		for (let i = 0; i < rowCount; i++) totalRowsPx += t.rowTracks[i];
		const pos = calculatePosition(
			rotation,
			t.columnTracks,
			t.rowTracks,
			t.columnGap,
			t.rowGap,
			x,
			y,
			rows,
			columns,
		);
		return {
			...pos,
			inTracks: x >= 0 && y >= 0 && x <= totalColsPx && y <= totalRowsPx,
		};
	}

	private _onDragStart(event: DragInfo$DragStartEvent): void {
		const dragSession = event.getParameter("dragSession");
		const browserEvent = event.getParameter("browserEvent");
		if (!dragSession || !browserEvent) return;

		const gridRef = this._getGridDomRef();
		if (!gridRef) return;

		const draggedControl = event.getParameter("target") as AdvancedTablarItem | undefined;
		if (!draggedControl) return;

		if (draggedControl.getLocked()) {
			event.preventDefault();
			return;
		}

		const allowed = this.fireDragStart({
			draggedItem: draggedControl,
			sourceColumn: draggedControl.getColumn(),
			sourceRow: draggedControl.getRow(),
			browserEvent,
		});
		if (!allowed) {
			event.preventDefault();
			return;
		}

		const tracks = this._readGridTracks(gridRef);
		// The grab cell has to be read in the dragged item's OWN frame, not
		// the frame under the cursor. A container's inner grid fills its
		// cell, so hit-testing would hand back inner coordinates for an item
		// whose column/row are root coordinates, and the offset below would
		// subtract one frame from the other.
		const grab = this._pointInFrame(
			this._getStackParentItem(draggedControl),
			browserEvent.clientX,
			browserEvent.clientY,
			tracks,
		);
		if (!grab) return;

		dragSession.setComplexData("advancedtablarStartPos", {
			column: grab.column,
			row: grab.row,
		});
		dragSession.setComplexData("advancedtablarDraggedControl", draggedControl);
		// Cache the parsed tracks so _onDragOver / _onDrop can skip the
		// forced-sync-layout caused by getComputedStyle on every mouse event.
		// Track sizes are stable for the lifetime of the drag (property setters
		// that would change them cancel the drag first).
		dragSession.setComplexData("advancedtablarGridTracks", tracks);
	}

	private _onDragEnd(event: DragInfo$DragEndEvent): void {
		this._removeDropIndicator();
		const dragSession = event.getParameter("dragSession");
		const item = dragSession?.getComplexData("advancedtablarDraggedControl") as
			| AdvancedTablarItem
			| undefined;
		if (item) {
			this.fireDragEnd({
				draggedItem: item,
				browserEvent: event.getParameter("browserEvent"),
			});
		}
	}

	private _onDragOver(event: DropInfo$DragOverEvent): void {
		const dragSession = event.getParameter("dragSession");
		const browserEvent = event.getParameter("browserEvent");
		if (!dragSession || !browserEvent) return;

		const draggedControl = dragSession.getComplexData("advancedtablarDraggedControl") as
			| AdvancedTablarItem
			| undefined;
		if (!draggedControl) return;

		// Same resolution the commit uses, so the indicator can never point at
		// a cell `_onDrop` would resolve differently. A null result means the
		// cursor is outside the hit frame's tracks - over the decorative
		// background around the cells, say - where `findTrackIndex` would
		// otherwise clamp to the last track and pin the indicator there,
		// making the drag feel stuck.
		const cell = this._resolveDropCell(dragSession, browserEvent, draggedControl);
		if (!cell) {
			this._removeDropIndicator();
			return;
		}
		const { targetParent, targetCol, targetRow } = cell;

		const draggedSpans = draggedControl.getEffectiveSpans();
		const resolved = this._resolveDropAction(
			draggedControl,
			targetCol,
			targetRow,
			draggedSpans,
			targetParent,
		);

		this._showDropIndicatorIn(
			targetParent,
			targetCol,
			targetRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			resolved.action,
			resolved.displacedPlacements,
		);
	}

	/**
	 * Places the drop indicator for a gesture happening in `frameParent`'s
	 * frame. Every path that paints it during a drag or resize, pointer or
	 * keyboard, goes through here, so the two placement strategies cannot
	 * drift apart:
	 *
	 *   - Root frame (`null`): grid-column / grid-row in the indicator's
	 *     root-mirroring grid.
	 *   - Inner frame: overlay the container cell's actual DOM rect. The
	 *     container's own `getColumn()` / `getRow()` are stated in *its*
	 *     parent frame, so they only line up with the root grid one level
	 *     deep; any deeper and they would land on an arbitrary root track.
	 *     The rect comes from the live layout, so it works at any depth.
	 *     The whole container cell highlights rather than the inner cell
	 *     aimed at; the commit still writes the specific inner column/row.
	 */
	private _showDropIndicatorIn(
		frameParent: AdvancedTablarItem | null,
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
	): void {
		if (frameParent) {
			this._updateDropIndicatorAtRect(frameParent, action, displacedPlacements);
			return;
		}
		this._updateDropIndicator(column, row, columnSpan, rowSpan, action, displacedPlacements);
	}

	/**
	 * Updates the visual drop indicator overlay during drag.
	 *
	 * Paints one class per action: `"move"` green through `--valid`, `"swap"`
	 * orange, `"stack"` / `"unstack"` for cross-frame drops, `"blocked"` red.
	 */
	private _updateDropIndicator(
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
	): void {
		const indicator = this._resolveDropIndicatorEl();
		if (!indicator) return;

		// The primary indicator always represents the dragged item at its drop
		// target; consistent across valid / swap / blocked. The displaced
		// item's new home is communicated separately by `showSwapDestination`.
		const rotated = rotateCoordinates(
			column,
			row,
			columnSpan,
			rowSpan,
			this.getColumns(),
			this.getRows(),
			this.getRotation(),
		);

		// Placement is left raw: the indicator follows the cursor even when
		// the target position would overflow the grid (a "blocked" state).
		// Implicit-track ballooning (where CSS Grid would auto-create a
		// track absorbing the container's remaining horizontal space when
		// the child is placed outside the explicit tracks) is prevented
		// at the CSS level via `grid-auto-columns: 0` / `grid-auto-rows: 0`
		// on `.ui5MiscUtilAdvancedTablarIndicatorGrid`. That keeps out-of-bounds
		// indicators visible on the part of the span that fits and
		// invisible on the overflow, without freezing the indicator at
		// the last valid placement (which felt like the drag was stuck).
		indicator.classList.remove("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
		// Reset any rect-positioning fields from a prior cross-frame
		// hover so the grid placement below takes effect cleanly.
		indicator.style.position = "";
		indicator.style.left = "";
		indicator.style.top = "";
		indicator.style.width = "";
		indicator.style.height = "";
		indicator.style.gridColumn = `${rotated.column} / span ${rotated.columnSpan}`;
		indicator.style.gridRow = `${rotated.row} / span ${rotated.rowSpan}`;

		this._paintDropIndicator(indicator, action, displacedPlacements, null);
	}

	/**
	 * Paints an indicator's action: one class per action (`"move"` through
	 * `--valid`), the localized label, and the swap-destination overlays.
	 * Shared by the grid-placement and rect-placement variants, which
	 * differ only in how they position the element, not in how it reads.
	 *
	 * `frameParent` is the frame the placements are expressed in: `null`
	 * for the root grid, the container item for an inner one.
	 */
	private _paintDropIndicator(
		indicator: HTMLElement,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
		frameParent: AdvancedTablarItem | null,
	): void {
		indicator.classList.toggle(
			"ui5MiscUtilAdvancedTablarDropIndicator--valid",
			action === "move",
		);
		indicator.classList.toggle(
			"ui5MiscUtilAdvancedTablarDropIndicator--swap",
			action === "swap",
		);
		indicator.classList.toggle(
			"ui5MiscUtilAdvancedTablarDropIndicator--stack",
			action === "stack",
		);
		indicator.classList.toggle(
			"ui5MiscUtilAdvancedTablarDropIndicator--unstack",
			action === "unstack",
		);
		indicator.classList.toggle(
			"ui5MiscUtilAdvancedTablarDropIndicator--blocked",
			action === "blocked",
		);

		const rb = this._getResourceBundle();
		const textKeys: Record<DropAction, string> = {
			move: "ADVANCEDTABLAR_DROP_MOVE",
			swap: "ADVANCEDTABLAR_DROP_SWAP",
			stack: "ADVANCEDTABLAR_DROP_STACK",
			unstack: "ADVANCEDTABLAR_DROP_UNSTACK",
			blocked: "ADVANCEDTABLAR_DROP_BLOCKED",
		};
		indicator.textContent = rb?.getText(textKeys[action]) ?? action;

		this._syncSwapDestinationOverlays(action, displacedPlacements, frameParent);
	}

	/**
	 * Variant of `_updateDropIndicator` for a hover that resolved into a
	 * container's inner frame: positions the indicator over
	 * `targetParent`'s actual DOM rect instead of using the root grid's
	 * track placement. Works at any nesting depth because the rect comes
	 * from the live layout, not from logical coords interpreted in the
	 * wrong frame.
	 */
	private _updateDropIndicatorAtRect(
		targetParent: AdvancedTablarItem,
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
	): void {
		const targetEl = targetParent.getDomRef() as HTMLElement | null;
		if (!targetEl) return;
		const overlay = this.getDomRef("indicatorOverlay") as HTMLElement | null;
		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		if (!overlay || !indicator) return;
		const overlayRect = overlay.getBoundingClientRect();
		const targetRect = targetEl.getBoundingClientRect();
		indicator.classList.remove("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
		// Clear any prior grid placement so the absolute positioning
		// below is the only thing the browser has to honour.
		indicator.style.gridColumn = "";
		indicator.style.gridRow = "";
		indicator.style.position = "absolute";
		indicator.style.left = `${targetRect.left - overlayRect.left}px`;
		indicator.style.top = `${targetRect.top - overlayRect.top}px`;
		indicator.style.width = `${targetRect.width}px`;
		indicator.style.height = `${targetRect.height}px`;

		this._paintDropIndicator(indicator, action, displacedPlacements, targetParent);
	}

	/**
	 * Reconcile the set of swap-destination overlay nodes with the currently
	 * displaced placements. Overlays for items already present are repositioned
	 * and re-labeled; new ones are created; stale ones are removed. No-op when
	 * the indicator is not in the swap state or `showSwapDestination` is off.
	 *
	 * A placement is expressed in its own frame, so the badge is hosted by
	 * the grid that frame belongs to: the root-mirroring indicator overlay,
	 * or the container's own inner grid. Hosting every badge on the root
	 * grid would paint an inner-frame destination on whichever unrelated
	 * root track carries the same coordinates.
	 */
	private _syncSwapDestinationOverlays(
		action: DropAction,
		displacedPlacements: DisplacementPlacement[],
		frameParent: AdvancedTablarItem | null,
	): void {
		const host = (frameParent?.getDomRef("inner") ??
			this.getDomRef("indicatorOverlay")) as HTMLElement | null;
		if (!host) return;
		this._swapDestinationIndicators ??= new Map();
		const overlays = this._swapDestinationIndicators;

		const showDestinations = action === "swap" && this.getShowSwapDestination();
		const wanted = showDestinations ? displacedPlacements : [];

		const wantedIds = new Set(wanted.map((p) => p.item.getId()));
		for (const [id, node] of overlays) {
			if (!wantedIds.has(id)) {
				node.remove();
				overlays.delete(id);
			}
		}

		const frame = this._getFrame(frameParent);
		for (const p of wanted) {
			const id = p.item.getId();
			let node = overlays.get(id);
			if (!node) {
				node = document.createElement("div");
				node.classList.add("ui5MiscUtilAdvancedTablarSwapDestination");
				overlays.set(id, node);
			}
			// Also re-homes a node kept from a hover over a different frame.
			if (node.parentElement !== host) host.appendChild(node);
			const destSpans = p.item.getEffectiveSpans();
			const destRotated = rotateCoordinates(
				p.column,
				p.row,
				destSpans.columnSpan,
				destSpans.rowSpan,
				frame.columns,
				frame.rows,
				frame.rotation,
			);
			node.style.gridColumn = `${destRotated.column} / span ${destRotated.columnSpan}`;
			node.style.gridRow = `${destRotated.row} / span ${destRotated.rowSpan}`;
			node.style.display = "flex";
			node.textContent = p.item.getIndicatorLabel() || p.item.getKey() || p.item.getTitle();
		}
	}

	/**
	 * Resolves the renderer-owned drop-indicator element via its
	 * `<controlId>-dropIndicator` id and syncs the overlay's grid template +
	 * padding to the grid's resolved computed values. The overlay
	 * (`position: absolute; inset: 0`) covers the grid's full box including
	 * padding, and its flex tracks would otherwise resolve to different pixel
	 * widths than the grid's tracks, causing horizontal drift across columns.
	 *
	 * No caching: with stable ids the lookup is a single
	 * `document.getElementById` per call. The sync runs every call so
	 * drag-scoped CSS classes that change scrollbar width or overflow take
	 * effect on the next dragover frame.
	 */
	private _resolveDropIndicatorEl(): HTMLElement | null {
		const gridRef = this._getGridDomRef();
		const overlay = this.getDomRef("indicatorOverlay") as HTMLElement | null;
		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		if (!gridRef || !overlay || !indicator) return null;
		const computed = getComputedStyle(gridRef);
		overlay.style.gridTemplateColumns = computed.gridTemplateColumns;
		overlay.style.gridTemplateRows = computed.gridTemplateRows;
		overlay.style.gap = computed.gap || `${computed.rowGap} ${computed.columnGap}`;
		overlay.style.padding = `${computed.paddingTop} ${computed.paddingRight} ${computed.paddingBottom} ${computed.paddingLeft}`;
		return indicator;
	}

	private _removeDropIndicator(): void {
		// Swap-destination overlays are dynamically created (one per displaced
		// placement) so they are still imperatively removed.
		if (this._swapDestinationIndicators) {
			for (const node of this._swapDestinationIndicators.values()) node.remove();
			this._swapDestinationIndicators.clear();
		}
		// The primary indicator is renderer-owned and resolved by id: hide it
		// and reset its per-drag inline styles/state classes instead of
		// removing it from the DOM.
		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		if (indicator) {
			indicator.classList.add("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
			indicator.classList.remove(
				"ui5MiscUtilAdvancedTablarDropIndicator--valid",
				"ui5MiscUtilAdvancedTablarDropIndicator--swap",
				"ui5MiscUtilAdvancedTablarDropIndicator--stack",
				"ui5MiscUtilAdvancedTablarDropIndicator--unstack",
				"ui5MiscUtilAdvancedTablarDropIndicator--blocked",
			);
			indicator.style.gridColumn = "";
			indicator.style.gridRow = "";
			indicator.textContent = "";
		}
	}

	private _onDrop(event: DropInfo$DropEvent): void {
		this._removeDropIndicator();

		const dragSession = event.getParameter("dragSession");
		const browserEvent = event.getParameter("browserEvent");
		const draggedControl = event.getParameter("draggedControl") as
			| AdvancedTablarItem
			| undefined;
		if (!dragSession || !browserEvent || !draggedControl) return;

		const cell = this._resolveDropCell(dragSession, browserEvent, draggedControl);
		if (!cell) return;
		const { targetParent, targetCol, targetRow } = cell;

		const sourceParent = this._getStackParentItem(draggedControl);
		const sourceCol = draggedControl.getColumn();
		const sourceRow = draggedControl.getRow();

		const resolved = this._resolveDropAction(
			draggedControl,
			targetCol,
			targetRow,
			draggedControl.getEffectiveSpans(),
			targetParent,
		);

		const allowed = this.fireDropRequested({
			draggedItem: draggedControl,
			targetParent: resolved.targetParent ?? undefined,
			targetParentKey: this._frameKey(resolved.targetParent),
			targetColumn: targetCol,
			targetRow: targetRow,
			occupyingItems: resolved.occupyingItems,
			action: resolved.action,
			displacedPlacements: resolved.displacedPlacements,
			browserEvent,
		});

		if (!allowed) {
			this.fireDrop({
				draggedItem: draggedControl,
				sourceParent: sourceParent ?? undefined,
				sourceParentKey: this._frameKey(sourceParent),
				sourceColumn: sourceCol,
				sourceRow: sourceRow,
				targetParent: resolved.targetParent ?? undefined,
				targetParentKey: this._frameKey(resolved.targetParent),
				targetColumn: targetCol,
				targetRow: targetRow,
				occupyingItems: resolved.occupyingItems,
				displacedPlacements: [],
				action: resolved.action,
				result: {
					success: false,
					reason: "Denied by consumer",
				} as AdvancedTablarDragResult,
				browserEvent,
			});
			return;
		}

		const { result, committedPlacements } = this._commitDrop(
			draggedControl,
			resolved,
			targetCol,
			targetRow,
		);

		this.fireDrop({
			draggedItem: draggedControl,
			sourceParent: sourceParent ?? undefined,
			sourceParentKey: this._frameKey(sourceParent),
			sourceColumn: sourceCol,
			sourceRow: sourceRow,
			targetParent: resolved.targetParent ?? undefined,
			targetParentKey: this._frameKey(resolved.targetParent),
			targetColumn: targetCol,
			targetRow: targetRow,
			occupyingItems: resolved.occupyingItems,
			displacedPlacements: committedPlacements,
			action: resolved.action,
			result,
			browserEvent,
		});
	}

	/**
	 * Resolves the drop point to a destination cell and frame, or `null`
	 * when the release is not a drop on a cell (no start position, no grid,
	 * or outside the frame's tracks, matching `_onDragOver`, which paints no
	 * indicator there).
	 *
	 * Offset compensation keeps a multi-cell item anchored where the user
	 * grabbed it, and only applies within one frame: across frames the
	 * source rect lives in a different coordinate space, so the offset is
	 * dropped and the item lands where the cursor is.
	 */
	/**
	 * Maps a viewport point to a cell in whichever frame lies under it,
	 * together with that frame's container (`null` for the root frame).
	 * Falls back to the root grid when the point misses every frame, which
	 * keeps the "drop near the grid" affordance working.
	 *
	 * Both ends of a drag go through here so the grab cell and the drop cell
	 * are always expressed in the same coordinate space. A nested item's
	 * `column` / `row` are inner-frame values, so mapping the grab point
	 * against the root grid would make the drag offset a subtraction across
	 * two different spaces.
	 */
	private _pointToFrameCell(
		clientX: number,
		clientY: number,
		cachedTracks: ReturnType<AdvancedTablar["_readGridTracks"]> | undefined,
		draggedItem: AdvancedTablarItem,
	): {
		parent: AdvancedTablarItem | null;
		column: number;
		row: number;
		inTracks: boolean;
	} | null {
		const hit = this._findFrameAt(clientX, clientY, draggedItem);
		return this._pointInFrame(
			hit?.parent ?? null,
			clientX,
			clientY,
			cachedTracks,
			hit?.gridEl ?? null,
		);
	}

	/** The element a frame renders into: the root grid, or a container's inner grid. */
	private _frameGridEl(parent: AdvancedTablarItem | null): HTMLElement | null {
		if (!parent) return (this._getGridDomRef() ?? null) as HTMLElement | null;
		return (
			((parent.getDomRef() as HTMLElement | null)?.querySelector(
				':scope > [data-advancedtablar-grid="inner"]',
			) as HTMLElement | null) ?? null
		);
	}

	/**
	 * Maps a client point into `parent`'s coordinate frame, falling back to
	 * the root grid when the frame has no element. `gridEl` short-circuits
	 * the lookup for a caller that already resolved it.
	 */
	private _pointInFrame(
		parent: AdvancedTablarItem | null,
		clientX: number,
		clientY: number,
		cachedTracks?: ReturnType<AdvancedTablar["_readGridTracks"]>,
		gridEl?: HTMLElement | null,
	): {
		parent: AdvancedTablarItem | null;
		column: number;
		row: number;
		inTracks: boolean;
	} | null {
		const el =
			gridEl ??
			this._frameGridEl(parent) ??
			((this._getGridDomRef() ?? null) as HTMLElement | null);
		if (!el) return null;
		// The cached tracks describe the root grid only; an inner frame
		// relayouts as its children resize, so re-read it on the spot.
		const pos = parent
			? this._pixelToLogical(el, clientX, clientY, undefined, {
					columns: parent.getInnerColumns(),
					rows: parent.getInnerRows(),
				})
			: this._pixelToLogical(el, clientX, clientY, cachedTracks);
		return { parent, column: pos.column, row: pos.row, inTracks: pos.inTracks };
	}

	private _resolveDropCell(
		dragSession: DragSession,
		browserEvent: MouseEvent,
		draggedControl: AdvancedTablarItem,
	): { targetParent: AdvancedTablarItem | null; targetCol: number; targetRow: number } | null {
		const startPos = dragSession.getComplexData("advancedtablarStartPos") as
			| { column: number; row: number }
			| undefined;
		if (!startPos) return null;

		const dropPos = this._pointToFrameCell(
			browserEvent.clientX,
			browserEvent.clientY,
			dragSession.getComplexData("advancedtablarGridTracks") as
				| ReturnType<AdvancedTablar["_readGridTracks"]>
				| undefined,
			draggedControl,
		);
		if (!dropPos?.inTracks) return null;
		const targetParent = dropPos.parent;

		const isCrossFrame = this._getStackParentItem(draggedControl) !== targetParent;
		const offset = isCrossFrame
			? { offsetColumn: 0, offsetRow: 0 }
			: calculateDragOffset(
					draggedControl.getColumn(),
					draggedControl.getRow(),
					startPos.column,
					startPos.row,
				);

		return {
			targetParent,
			targetCol: dropPos.column + offset.offsetColumn,
			targetRow: dropPos.row + offset.offsetRow,
		};
	}

	/**
	 * Applies a resolved drop, honouring `dragDropAutoUpdate`: with it off
	 * the control writes nothing and the consumer commits from the `drop`
	 * event. Returns the outcome to report and the placements actually
	 * committed (empty for everything but a swap).
	 */
	private _commitDrop(
		draggedControl: AdvancedTablarItem,
		resolved: ReturnType<AdvancedTablar["_resolveDropAction"]>,
		targetCol: number,
		targetRow: number,
	): { result: AdvancedTablarDragResult; committedPlacements: DisplacementPlacement[] } {
		const autoUpdate = this.getDragDropAutoUpdate();

		if (resolved.action === "move") {
			if (autoUpdate) this._updateItemPositions(draggedControl, targetCol, targetRow, []);
			return {
				result: { success: true, reason: "Moved to target position" },
				committedPlacements: [],
			};
		}

		if (resolved.action === "swap") {
			if (autoUpdate) {
				this._updateItemPositions(
					draggedControl,
					targetCol,
					targetRow,
					resolved.displacedPlacements,
				);
			}
			return {
				result: { success: true, reason: "Swapped with existing items" },
				committedPlacements: resolved.displacedPlacements,
			};
		}

		if (resolved.action === "stack" || resolved.action === "unstack") {
			if (autoUpdate) {
				// The writes batch into one render through UI5 invalidation
				// merging, as on the move/swap commit path.
				draggedControl.setStackParentKey(this._frameKey(resolved.targetParent));
				this._updateItemPositions(
					draggedControl,
					targetCol,
					targetRow,
					resolved.displacedPlacements,
				);
			}
			return {
				result: {
					success: true,
					reason:
						resolved.action === "stack"
							? "Stacked into target frame"
							: "Unstacked to root frame",
				},
				committedPlacements: resolved.displacedPlacements,
			};
		}

		return {
			result: { success: false, reason: "Target position is occupied" },
			committedPlacements: [],
		};
	}

	/**
	 * Commit position changes for a swap or move. Relies on UI5's default
	 * synchronous invalidation batching: multiple `setProperty` calls on
	 * items inside the same call stack produce a single re-render of the
	 * parent `AdvancedTablar`. This is load-bearing for the FLIP: `_captureFlipPositions`
	 * stashes source rectangles, expects exactly one `onAfterRendering` to
	 * follow, and `_runPendingFlip` then consumes and clears the capture.
	 *
	 * We do NOT pass `suppressInvalidate = true` to the intermediate calls:
	 * the FLIP regression suite verifies that animations fire end-to-end,
	 * and experimentally `suppressInvalidate` on the `AdvancedTablarItem` elements
	 * prevented the displaced item's DOM from being updated in the single
	 * render that the final call triggers. Leaving batching to UI5 is what
	 * the tests exercise and what ships.
	 */
	private _updateItemPositions(
		draggedItem: AdvancedTablarItem,
		targetCol: number,
		targetRow: number,
		displacedPlacements: DisplacementPlacement[],
	): void {
		// Capture displaced rectangles before the property writes invalidate
		// the control. The matching toRect is measured in onAfterRendering
		// once UI5 has patched the DOM with the new grid-column / grid-row.
		if (displacedPlacements.length > 0 && this._shouldAnimateSwap()) {
			this._captureFlipPositions(displacedPlacements.map((p) => p.item));
		}

		for (const p of displacedPlacements) {
			// A within-frame swap re-writes the frame it already had, which
			// UI5 drops as an unchanged property. A cross-frame exchange is
			// where this actually moves the item.
			p.item.setStackParentKey(this._frameKey(p.parent));
			p.item.setProperty("column", p.column);
			p.item.setProperty("row", p.row);
		}
		draggedItem.setProperty("column", targetCol);
		draggedItem.setProperty("row", targetRow);
	}

	/**
	 * Returns false when animation should be suppressed. Checks, in order:
	 * the Web Animations API is available; UI5's animation mode is not `none`
	 * or `minimal`; and the user has not set `prefers-reduced-motion: reduce`.
	 */
	private _shouldAnimateSwap(): boolean {
		if (!HAS_WEB_ANIMATIONS_API) return false;
		const mode = ControlBehavior.getAnimationMode();
		if (mode === "none" || mode === "minimal") return false;
		if (REDUCED_MOTION_MEDIA?.matches) return false;
		return true;
	}

	/**
	 * Stash the current bounding rect of each item so the next render can
	 * compute a FLIP delta. No-op for items that have no DOM yet (e.g.
	 * never rendered).
	 */
	private _captureFlipPositions(items: AdvancedTablarItem[]): void {
		const map = new Map<AdvancedTablarItem, DOMRect>();
		for (const item of items) {
			const dom = item.getDomRef();
			if (dom) map.set(item, dom.getBoundingClientRect());
		}
		if (map.size > 0) this._pendingFlip = map;
	}

	/**
	 * For each captured displaced item, animate from its previous visual
	 * position to its current resting position. Uses the Web Animations API
	 * which handles cancellation, mid-animation re-capture, lifecycle, and
	 * cleanup natively: no class state, no inline-style juggling, no
	 * transitionend listener bookkeeping.
	 */
	private _runPendingFlip(): void {
		const pending = this._pendingFlip;
		if (!pending) return;
		this._pendingFlip = undefined;

		for (const [item, fromRect] of pending) {
			const dom = item.getDomRef() as HTMLElement | null;
			if (!dom) continue;

			// Cancel any in-flight swap animation on this element so a new
			// FLIP starts cleanly. cancel() reverts the underlying styles
			// immediately, so getBoundingClientRect() below returns the
			// resting (post-render) rect rather than an interpolated value.
			for (const anim of dom.getAnimations()) {
				if (anim.id === SWAP_ANIMATION_ID) anim.cancel();
			}

			const toRect = dom.getBoundingClientRect();
			const dx = fromRect.left - toRect.left;
			const dy = fromRect.top - toRect.top;
			if (dx === 0 && dy === 0) continue;

			dom.animate(
				[{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
				{
					duration: SWAP_ANIMATION_DURATION_MS,
					easing: SWAP_ANIMATION_EASING,
					id: SWAP_ANIMATION_ID,
				},
			);
		}
	}

	/**
	 * A frame's extent as rendered: its own columns and rows, transposed
	 * when the frame rotates a quarter turn. Inner frames never rotate, so
	 * for them this is the identity.
	 */
	private static _framePhysicalDimensions(frame: Frame): { cols: number; rows: number } {
		const isRotated = frame.rotation === 90 || frame.rotation === 270;
		return {
			cols: isRotated ? frame.rows : frame.columns,
			rows: isRotated ? frame.columns : frame.rows,
		};
	}

	/**
	 * The primary walk (away from the focused item, along the pressed axis)
	 * and the cross-axis band to scan at each step, in physical coordinates.
	 */
	private static _navigationPlan(
		phys: { column: number; row: number; columnSpan: number; rowSpan: number },
		dims: { cols: number; rows: number },
		deltaCol: number,
		deltaRow: number,
	): { primary: number; limit: number; step: number; scanStart: number; scanEnd: number } {
		if (deltaRow !== 0) {
			return {
				primary: deltaRow > 0 ? phys.row + phys.rowSpan : phys.row - 1,
				limit: deltaRow > 0 ? dims.rows : 1,
				step: deltaRow,
				scanStart: phys.column,
				scanEnd: phys.column + phys.columnSpan - 1,
			};
		}
		return {
			primary: deltaCol > 0 ? phys.column + phys.columnSpan : phys.column - 1,
			limit: deltaCol > 0 ? dims.cols : 1,
			step: deltaCol,
			scanStart: phys.row,
			scanEnd: phys.row + phys.rowSpan - 1,
		};
	}

	/**
	 * Navigate to the next item in a physical direction.
	 *
	 * Splits the move into a primary axis (the pressed direction) and a
	 * perpendicular scan axis (the focused item's footprint on the other
	 * axis). For each step along the primary axis, scans every physical
	 * cell inside the focused item's perpendicular span and returns the
	 * first item found. This makes every item adjacent to any cell of a
	 * wide or tall focused item reachable, not only items below or beside
	 * its top-left cell.
	 *
	 * Example: focused item at `col=1, row=1, columnSpan=2`. Arrow Down
	 * scans `(1, 2)` then `(2, 2)` before advancing to row 3, so an item
	 * at `(2, 2)` wins over an item at `(1, 3)`.
	 *
	 * Only orthogonal unit steps are supported; zero-delta and diagonal
	 * calls are rejected.
	 *
	 * @param deltaCol - -1, 0, or +1
	 * @param deltaRow - -1, 0, or +1
	 */
	private _navigateDirection(deltaCol: number, deltaRow: number): void {
		const isVertical = deltaRow !== 0;
		const isHorizontal = deltaCol !== 0;
		if (isVertical === isHorizontal) return;

		// Resolve the focused item: prefer the explicit reference; fall
		// back to the first root item so initial keyboard input from a
		// freshly-mounted grid (no prior focus) doesn't no-op.
		let focused = this._focusedItem;
		if (!focused) {
			focused = this._getVisibleItems()[0];
			if (!focused) return;
		}

		// Down-arrow on a non-empty container drills into its inner
		// frame regardless of position within the parent frame. Per the
		// nested-stacking spec: "down-arrow from a container cell enters
		// the first cell of its inner frame". Drilling is intentionally
		// asymmetric - Up/Left/Right exit an inner frame, Down only
		// enters one.
		if (deltaRow > 0 && focused.isContainer()) {
			const children = focused.getStackChildren();
			if (children.length > 0) {
				const first = children.toSorted(
					(a, b) => a.getRow() - b.getRow() || a.getColumn() - b.getColumn(),
				)[0];
				this._focusItemRef(first);
				return;
			}
		}

		// Within the focused item's own frame: scan in the requested
		// direction across its perpendicular footprint, returning the
		// first item that lies fully outside the focused item itself.
		const frame = this._getFrameOf(focused);
		const within = this._scanInFrame(focused, frame, deltaCol, deltaRow);
		if (within) {
			this._focusItemRef(within);
			return;
		}

		// At the edge of an inner frame, Up/Left/Right cross out into
		// the parent frame. Down does not cross; the gesture is for
		// drilling in, not climbing out.
		if (frame.parent && (deltaRow < 0 || isHorizontal)) {
			const parent = frame.parent;
			if (deltaRow < 0) {
				// Up at the top edge of an inner frame: focus the parent cell.
				this._focusItemRef(parent);
				return;
			}
			// Left/Right at the side edge of an inner frame: try the
			// parent cell's neighbour in the same direction within the
			// parent's own frame. If the parent is itself nested and at
			// the edge of its frame, this re-scan returns null and the
			// caller falls through to no-op.
			const parentFrame = this._getFrameOf(parent);
			const acrossParent = this._scanInFrame(parent, parentFrame, deltaCol, deltaRow);
			if (acrossParent) {
				this._focusItemRef(acrossParent);
			}
		}
	}

	/**
	 * Single-frame neighbour scan. Returns the first item in `frame`
	 * whose footprint intersects the next track in `(deltaCol,
	 * deltaRow)` from `from`'s perpendicular footprint, or `null` if
	 * the scan walks out of the frame without finding one. The root
	 * frame applies rotation; inner frames work in logical coords.
	 */
	private _scanInFrame(
		from: AdvancedTablarItem,
		frame: Frame,
		deltaCol: number,
		deltaRow: number,
	): AdvancedTablarItem | null {
		const isVertical = deltaRow !== 0;
		const fromId = from.getId();

		const { phys, dims } = this._frameFootprint(from, frame);

		const plan = AdvancedTablar._navigationPlan(phys, dims, deltaCol, deltaRow);

		// Iteration cap as an infinite-loop backstop on top of the range check.
		const maxIterations = Math.max(dims.rows, dims.cols);
		let primary = plan.primary;
		for (let i = 0; i < maxIterations; i++) {
			if (plan.step > 0 && primary > plan.limit) return null;
			if (plan.step < 0 && primary < plan.limit) return null;

			for (let scan = plan.scanStart; scan <= plan.scanEnd; scan++) {
				const col = isVertical ? scan : primary;
				const row = isVertical ? primary : scan;
				const found = findItemAtPhysicalCell(
					col,
					row,
					frame.items,
					frame.columns,
					frame.rows,
					frame.rotation,
				);
				if (found && found.getId() !== fromId) return found;
			}
			primary += plan.step;
		}
		return null;
	}

	/**
	 * An item's footprint and its frame's extent, both in the frame's own
	 * coordinate system, matching what the renderer drew. Spans are the
	 * item's effective ones, so a rotated item is hit-tested at the size it
	 * occupies on screen. An inner frame's rotation is always 0, which
	 * `rotateCoordinates` maps as the identity.
	 */
	private _frameFootprint(
		item: AdvancedTablarItem,
		frame: Frame,
	): {
		phys: { column: number; row: number; columnSpan: number; rowSpan: number };
		dims: { cols: number; rows: number };
	} {
		const spans = item.getEffectiveSpans();
		const phys = rotateCoordinates(
			item.getColumn(),
			item.getRow(),
			spans.columnSpan,
			spans.rowSpan,
			frame.columns,
			frame.rows,
			frame.rotation,
		);
		return { phys, dims: AdvancedTablar._framePhysicalDimensions(frame) };
	}

	/**
	 * Whether a key event targets one of this control's own cells. Keys
	 * pressed in a control nested in the `header` aggregation or in an item's
	 * `content` bubble up to the AdvancedTablar too; those belong to that
	 * control.
	 */
	private _isCellEvent(event: jQuery.Event): boolean {
		return this.getItems().some((it) => it.getDomRef() === event.target);
	}

	onsapspace(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.() || !this._isCellEvent(event)) return;
		event.preventDefault();

		// Plain Space inside resize mode commits the proposed spans. Shift+Space
		// is routed to `onsapspacemodifiers` and handles the toggle / commit
		// itself; this branch covers the no-modifier commit path.
		if (this._keyboardResizeState) {
			this._executeKeyboardResizeCommit(
				(event.originalEvent as KeyboardEvent | undefined) ?? undefined,
			);
			return;
		}

		if (!this.getDragDropEnabled()) {
			this.onsapenter(event);
			return;
		}

		const keyboardEvent = (event.originalEvent as KeyboardEvent | undefined) ?? undefined;
		// Space toggles: pick up if idle, drop if dragging
		if (this._keyboardDragState) {
			this._executeKeyboardDrop(keyboardEvent);
			return;
		}

		// The focus reference names the cell in whatever frame it sits in;
		// the index lookup is the root-frame fallback for a grid nothing has
		// been focused in yet.
		const item = this._focusedItem ?? this._getVisibleItems()[this._getFocusedItemIndex()];
		if (!item || item.getLocked()) return;
		this._beginKeyboardDrag(item, keyboardEvent);
	}

	/**
	 * Picks `item` up for a keyboard drag: opens the drag session at the
	 * item's own cell, paints the indicator there, and announces the pickup.
	 * No-op when the consumer vetoes `dragStart`.
	 */
	private _beginKeyboardDrag(
		item: AdvancedTablarItem,
		keyboardEvent: KeyboardEvent | undefined,
	): void {
		const allowed = this.fireDragStart({
			draggedItem: item,
			sourceColumn: item.getColumn(),
			sourceRow: item.getRow(),
			browserEvent: keyboardEvent,
		});
		if (!allowed) return;

		this._keyboardDragState = {
			draggedItem: item,
			indicatorCol: item.getColumn(),
			indicatorRow: item.getRow(),
			indicatorAction: "move",
			tentativeRotation: item.getRotation(),
		};

		const spans = item.getEffectiveSpans();
		this._showDropIndicatorIn(
			this._getStackParentItem(item),
			item.getColumn(),
			item.getRow(),
			spans.columnSpan,
			spans.rowSpan,
			"move",
			[],
		);

		(item.getDomRef() as HTMLElement | null)?.classList.add(
			"ui5MiscUtilAdvancedTablarCell--keyboardDragging",
		);

		this._announce(
			"ADVANCEDTABLAR_A11Y_PICKED_UP",
			item.getTitle() || item.getKey(),
			item.getColumn(),
			item.getRow(),
		);
	}

	/**
	 * Space with modifier keys. UI5 routes Shift+Space (and other modifier
	 * combinations) to this handler rather than `onsapspace`. Used as the
	 * resize-mode toggle: enters resize mode on the focused cell, or commits
	 * the proposed spans if already in resize mode. Other modifier combinations
	 * are ignored.
	 */
	onsapspacemodifiers(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.() || !this._isCellEvent(event)) return;
		const original = event.originalEvent as KeyboardEvent | undefined;
		if (!AdvancedTablar._isPlainShiftSpace(original)) return;
		if (!this.getResizeEnabled()) return;
		event.preventDefault();

		if (this._keyboardResizeState) {
			this._executeKeyboardResizeCommit(original);
			return;
		}
		const item = this._focusedItem ?? this._getVisibleItems()[this._getFocusedItemIndex()];
		if (!item) return;
		if (item.getLocked() || !item.getResizable()) return;
		this._enterKeyboardResize(item);
	}

	/** Shift+Space with no other modifier; anything else is someone else's shortcut. */
	private static _isPlainShiftSpace(original: KeyboardEvent | undefined): boolean {
		return !!original?.shiftKey && !original.ctrlKey && !original.altKey && !original.metaKey;
	}

	/** Opens keyboard resize mode on the focused item and announces it. */
	private _enterKeyboardResize(item: AdvancedTablarItem): void {
		// Mutual exclusion with any other in-flight gesture. Keyboard events
		// are not subject to pointer capture, so a user holding a pointer
		// drag and pressing Shift+Space could otherwise stack a keyboard
		// resize on top of the pointer one (sharing the renderer-owned
		// indicator and leaving the pointer state zombified until pointerup).
		if (this._pointerResizeState) {
			this._cancelPointerResize();
		}
		if (this._keyboardDragState) {
			this._cancelKeyboardDrag();
		}
		this._keyboardResizeState = {
			item,
			proposedColSpan: item.getColumnSpan(),
			proposedRowSpan: item.getRowSpan(),
		};
		const visual = this._visualSpansFor(item, item.getColumnSpan(), item.getRowSpan());
		this._showDropIndicatorIn(
			this._getStackParentItem(item),
			item.getColumn(),
			item.getRow(),
			visual.columnSpan,
			visual.rowSpan,
			"move",
			[],
		);
		this._announce(
			"ADVANCEDTABLAR_A11Y_RESIZE_ENTERED",
			item.getTitle() || item.getKey(),
			item.getColumnSpan(),
			item.getRowSpan(),
		);
	}

	onsapright(event: jQuery.Event): void {
		if (!this._isCellEvent(event)) return;
		event.preventDefault();
		// Resize takes the arrow unfolded: it composes RTL with the control
		// rotation itself, and folding here would apply RTL twice. Focus and
		// drag move in grid space, where the horizontal axis flips under RTL.
		if (this._keyboardResizeState) {
			this._adjustKeyboardResize(1, 0);
			return;
		}
		const deltaCol = Localization.getRTL() ? -1 : 1;
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(deltaCol, 0);
		} else {
			this._navigateDirection(deltaCol, 0);
		}
	}

	onsapleft(event: jQuery.Event): void {
		if (!this._isCellEvent(event)) return;
		event.preventDefault();
		if (this._keyboardResizeState) {
			this._adjustKeyboardResize(-1, 0);
			return;
		}
		const deltaCol = Localization.getRTL() ? 1 : -1;
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(deltaCol, 0);
		} else {
			this._navigateDirection(deltaCol, 0);
		}
	}

	onsapdown(event: jQuery.Event): void {
		if (!this._isCellEvent(event)) return;
		event.preventDefault();
		if (this._keyboardResizeState) {
			this._adjustKeyboardResize(0, 1);
			return;
		}
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(0, 1);
		} else {
			this._navigateDirection(0, 1);
		}
	}

	onsapup(event: jQuery.Event): void {
		if (!this._isCellEvent(event)) return;
		event.preventDefault();
		if (this._keyboardResizeState) {
			this._adjustKeyboardResize(0, -1);
			return;
		}
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(0, -1);
		} else {
			this._navigateDirection(0, -1);
		}
	}

	/**
	 * Finds a valid position for the occupied item after a swap.
	 *
	 * In `Strict` mode the only valid target is the dragged item's source
	 * position. In `NearestFit` mode the nearest collision-free position by
	 * Manhattan distance from the source is returned.
	 *
	 * All bounds come from `frame`, so a swap inside a container's inner
	 * grid keeps the displaced occupant within that grid rather than the
	 * root one.
	 */
	private _findSwapPosition(
		draggedId: string,
		draggedColSpan: number,
		draggedRowSpan: number,
		targetCol: number,
		targetRow: number,
		occItem: AdvancedTablarItem,
		sourceCol: number,
		sourceRow: number,
		frame: Frame,
	): { column: number; row: number } | null {
		const items = frame.items;
		const cols = frame.columns;
		const rows = frame.rows;

		// Bail out if the dragged item itself does not fit at the target.
		if (
			targetCol < 1 ||
			targetRow < 1 ||
			targetCol + draggedColSpan - 1 > cols ||
			targetRow + draggedRowSpan - 1 > rows
		) {
			return null;
		}

		if (occItem.getLocked()) {
			return null;
		}

		const occSpans = occItem.getEffectiveSpans();
		const draggedAtTarget = {
			column: targetCol,
			row: targetRow,
			columnSpan: draggedColSpan,
			rowSpan: draggedRowSpan,
		};

		// Strict: the displaced item relocates to an anchor whose footprint
		// CONTAINS the dragged's source cell. Literal anchor-swap (anchor =
		// source) is preferred; when that would overflow the grid or
		// collide, fall back to shifted anchors. This avoids asymmetric
		// swap behavior for differently-spanned items, e.g. a 1x1
		// dragged onto the top cell of a 1x2 occupant can still swap,
		// with the occupant shifting its footprint to contain the source.
		if (this.getPlacementMode() === "Strict") {
			const otherItems = items.filter(
				(it) => it.getId() !== draggedId && it.getId() !== occItem.getId(),
			);
			const occCS = occSpans.columnSpan;
			const occRS = occSpans.rowSpan;

			const minAc = Math.max(1, sourceCol - occCS + 1);
			const maxAc = Math.min(sourceCol, cols - occCS + 1);
			const minAr = Math.max(1, sourceRow - occRS + 1);
			const maxAr = Math.min(sourceRow, rows - occRS + 1);

			const overlapsDraggedAt = (ac: number, ar: number): boolean => {
				const overlapsCol = !(
					draggedAtTarget.column >= ac + occCS ||
					ac >= draggedAtTarget.column + draggedAtTarget.columnSpan
				);
				const overlapsRow = !(
					draggedAtTarget.row >= ar + occRS ||
					ar >= draggedAtTarget.row + draggedAtTarget.rowSpan
				);
				return overlapsCol && overlapsRow;
			};

			const candidates: Array<{ col: number; row: number; dist: number }> = [];
			for (let ar = minAr; ar <= maxAr; ar++) {
				for (let ac = minAc; ac <= maxAc; ac++) {
					const dist = Math.abs(sourceCol - ac) + Math.abs(sourceRow - ar);
					candidates.push({ col: ac, row: ar, dist });
				}
			}
			candidates.sort((a, b) => a.dist - b.dist);

			for (const cand of candidates) {
				if (overlapsDraggedAt(cand.col, cand.row)) continue;
				const fit = checkCollision(
					cand.col,
					cand.row,
					occCS,
					occRS,
					cols,
					rows,
					otherItems,
				);
				if (fit.fits) {
					return { column: cand.col, row: cand.row };
				}
			}
			return null;
		}

		// NearestFit: axis-biased search for the displaced item's landing spot.
		// The hint makes a drag down push the displaced up within the same
		// column rather than jumping diagonally.
		return findNearestFreePosition({
			columnSpan: occSpans.columnSpan,
			rowSpan: occSpans.rowSpan,
			sourceCol,
			sourceRow,
			maxColumns: cols,
			maxRows: rows,
			existingItems: items,
			excludeIds: [draggedId, occItem.getId()],
			extraBlockers: [draggedAtTarget],
			axisHint: { deltaCol: targetCol - sourceCol, deltaRow: targetRow - sourceRow },
		});
	}

	/**
	 * Applies the consumer's dropFilter to an already-resolved action,
	 * downgrading it to `"blocked"` when the filter returns false.
	 */
	private _applyDropFilter(
		col: number,
		row: number,
		draggedItem: AdvancedTablarItem,
		action: DropAction,
		occupyingItems: AdvancedTablarItem[],
		displacedPlacements: DisplacementPlacement[],
	): DropAction {
		if (action === "blocked") return "blocked";
		// The metadata declares `dropFilter` as `type: "function"`, so the
		// generated `getDropFilter()` returns `Function | null` and cannot
		// express the concrete signature. Narrow it here against the
		// consumer-facing contract documented in JSDoc and README.
		const filter = this.getDropFilter() as
			| ((
					draggedItem: AdvancedTablarItem,
					column: number,
					row: number,
					occupyingItems: AdvancedTablarItem[],
					displacedPlacements: DisplacementPlacement[],
			  ) => boolean)
			| null;
		if (
			typeof filter === "function" &&
			!filter(draggedItem, col, row, occupyingItems, displacedPlacements)
		) {
			return "blocked";
		}
		return action;
	}

	/**
	 * Returns the layout frame for the given parent. `null` returns the
	 * root tablar's frame; an `AdvancedTablarItem` returns its inner frame.
	 * Inner frames have rotation `0` and use the parent's `innerColumns` /
	 * `innerRows` as dimensions.
	 */
	private _getFrame(parent: AdvancedTablarItem | null): Frame {
		if (parent === null) {
			return {
				parent: null,
				items: this._getVisibleItems(),
				columns: this.getColumns(),
				rows: this.getRows(),
				rotation: this.getRotation(),
			};
		}
		return {
			parent,
			items: parent.getStackChildren(),
			columns: parent.getInnerColumns(),
			rows: parent.getInnerRows(),
			rotation: 0,
		};
	}

	/**
	 * Single source of truth for turning a candidate drop into a resolved
	 * action across the nested-frame model.
	 *
	 * - `targetParent === null` means a drop into the root tablar's frame.
	 *   `targetCol` / `targetRow` are root-frame coordinates.
	 * - `targetParent` non-null means a drop into that container's inner
	 *   frame; coordinates are inner-frame.
	 *
	 * Cross-frame drops (where `targetParent` differs from the dragged
	 * item's resolved container) become `"stack"` (into a different
	 * container) or `"unstack"` (back to root). Within-frame drops resolve
	 * to `"move"` / `"swap"` / `"blocked"` per the existing rules.
	 *
	 * Cycle prevention: dropping a container into one of its own
	 * descendants is `"blocked"`. Atomic targets cannot receive children:
	 * a non-null `targetParent` whose `isContainer()` returns `false` is
	 * also `"blocked"`.
	 */
	private _resolveDropAction(
		draggedItem: AdvancedTablarItem,
		targetCol: number,
		targetRow: number,
		draggedSpans: { columnSpan: number; rowSpan: number },
		targetParent: AdvancedTablarItem | null = null,
	): {
		action: DropAction;
		occupyingItems: AdvancedTablarItem[];
		displacedPlacements: DisplacementPlacement[];
		targetParent: AdvancedTablarItem | null;
	} {
		if (AdvancedTablar._rejectsStack(draggedItem, targetParent)) {
			return {
				action: "blocked",
				occupyingItems: [],
				displacedPlacements: [],
				targetParent,
			};
		}

		const frame = this._getFrame(targetParent);
		const isCrossFrame = this._getStackParentItem(draggedItem) !== targetParent;

		// Cross-frame drops: the dragged item is moving from one frame to
		// another. The collision check excludes the dragged item from the
		// target frame's occupants, but the dragged item is not in the
		// target frame's items list at all in the cross-frame case, so we
		// pass an empty exclude id.
		const excludeId = isCrossFrame ? undefined : draggedItem.getId();
		const collision = checkCollision(
			targetCol,
			targetRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			frame.columns,
			frame.rows,
			frame.items,
			excludeId,
		);

		let action: DropAction = "blocked";
		let displacedPlacements: DisplacementPlacement[] = [];
		// A cross-frame drop is named for where the dragged item lands,
		// whether or not the cell was free: an exchange still stacks.
		const crossFrameAction: DropAction = targetParent === null ? "unstack" : "stack";

		if (collision.fits) {
			action = isCrossFrame ? crossFrameAction : "move";
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length >= 1) {
			const placements = isCrossFrame
				? this._findCrossFrameExchange(draggedItem, collision.occupyingItems)
				: this._findDisplacement(
						draggedItem,
						targetCol,
						targetRow,
						draggedSpans,
						collision.occupyingItems,
						frame,
					);
			if (placements !== null) {
				action = isCrossFrame ? crossFrameAction : "swap";
				displacedPlacements = placements;
			}
		}

		action = this._applyDropFilter(
			targetCol,
			targetRow,
			draggedItem,
			action,
			collision.occupyingItems,
			displacedPlacements,
		);
		if (action === "blocked") displacedPlacements = [];

		return {
			action,
			occupyingItems: collision.occupyingItems,
			displacedPlacements,
			targetParent,
		};
	}

	/**
	 * Whether a cross-frame drop is structurally impossible, independent of
	 * occupancy: an atomic target cannot hold children, and a container
	 * cannot be dropped into itself or one of its own descendants. The
	 * cycle check shares `getStackAncestors` with the index build, so a
	 * drop and a bound value cannot disagree about what a cycle is.
	 */
	private static _rejectsStack(
		draggedItem: AdvancedTablarItem,
		targetParent: AdvancedTablarItem | null,
	): boolean {
		if (targetParent === null) return false;
		if (!targetParent.isContainer()) return true;
		// The commit writes the container's key; an empty one resolves back to
		// the root frame, so the drop would report `stack` and not nest.
		if (!targetParent.getKey()) return true;
		return (
			targetParent === draggedItem || targetParent.getStackAncestors().includes(draggedItem)
		);
	}

	/**
	 * The counter-move that turns a cross-frame drop onto a taken cell into
	 * an exchange instead of a refusal: the occupant takes the slot the
	 * dragged item is vacating, frame included, so the two items trade
	 * places across the frame boundary.
	 *
	 * Deliberately narrower than the within-frame search. Exactly one
	 * occupant can be exchanged, because the dragged item vacates exactly
	 * one slot and a multi-occupant target has no second place to put the
	 * rest; and the occupant has to fit that slot as-is, with no relocation
	 * search, because the slot is in a frame the gesture never pointed at.
	 * Anything else stays `"blocked"`.
	 */
	private _findCrossFrameExchange(
		draggedItem: AdvancedTablarItem,
		occupyingItems: AdvancedTablarItem[],
	): DisplacementPlacement[] | null {
		if (occupyingItems.length !== 1) return null;
		const occupant = occupyingItems[0];
		if (occupant.getLocked()) return null;

		const sourceFrame = this._getFrameOf(draggedItem);
		// The occupant can be the container the dragged item is leaving, or
		// one of its ancestors: trading it into that frame would nest it
		// inside itself.
		const vacated = sourceFrame.parent;
		if (vacated && (vacated === occupant || vacated.getStackAncestors().includes(occupant))) {
			return null;
		}
		const occSpans = occupant.getEffectiveSpans();
		const { fits } = checkCollision(
			draggedItem.getColumn(),
			draggedItem.getRow(),
			occSpans.columnSpan,
			occSpans.rowSpan,
			sourceFrame.columns,
			sourceFrame.rows,
			sourceFrame.items,
			draggedItem.getId(),
		);
		if (!fits) return null;

		return [
			{
				item: occupant,
				column: draggedItem.getColumn(),
				row: draggedItem.getRow(),
				parent: sourceFrame.parent,
			},
		];
	}

	/**
	 * Where the occupants of a contested target would go if the drop were
	 * committed as a swap, or `null` when no arrangement works and the drop
	 * stays blocked. `Single` mode swaps one occupant into the dragged
	 * item's vacated slot; every other mode defers to the multi-item
	 * displacement search.
	 */
	private _findDisplacement(
		draggedItem: AdvancedTablarItem,
		targetCol: number,
		targetRow: number,
		draggedSpans: { columnSpan: number; rowSpan: number },
		occupyingItems: AdvancedTablarItem[],
		frame: Frame,
	): DisplacementPlacement[] | null {
		const sourceCol = draggedItem.getColumn();
		const sourceRow = draggedItem.getRow();

		if (this.getSwapMode() === "Single") {
			if (occupyingItems.length !== 1) return null;
			const occItem = occupyingItems[0];
			const swapPos = this._findSwapPosition(
				draggedItem.getId(),
				draggedSpans.columnSpan,
				draggedSpans.rowSpan,
				targetCol,
				targetRow,
				occItem,
				sourceCol,
				sourceRow,
				frame,
			);
			if (swapPos === null) return null;
			return [
				{ item: occItem, column: swapPos.column, row: swapPos.row, parent: frame.parent },
			];
		}

		const sourceSpans = draggedItem.getEffectiveSpans();
		const placements = findMultiItemDisplacement({
			draggedNewRect: {
				column: targetCol,
				row: targetRow,
				columnSpan: draggedSpans.columnSpan,
				rowSpan: draggedSpans.rowSpan,
			},
			draggedSourceRect: {
				column: sourceCol,
				row: sourceRow,
				columnSpan: sourceSpans.columnSpan,
				rowSpan: sourceSpans.rowSpan,
			},
			occupyingItems,
			maxColumns: frame.columns,
			maxRows: frame.rows,
			allItems: frame.items,
			draggedItemId: draggedItem.getId(),
			placementMode: this.getPlacementMode(),
		});
		// The search works in frame-relative geometry; naming the frame is
		// this side's job. A within-frame swap never leaves `frame`.
		return placements?.map((p) => ({ ...p, parent: frame.parent })) ?? null;
	}

	/**
	 * Pixel-space hit test that resolves a (clientX, clientY) point to a
	 * destination frame inside the tablar. Walks the DOM at the point
	 * looking for the deepest `[data-advancedtablar-grid]` element. The
	 * inner-frame branch reads the parent container's id from
	 * `data-advancedtablar-parent-id`. Returns `null` if the point is
	 * outside the tablar entirely.
	 *
	 * The dragged item's own inner grids are skipped: they stay in the DOM
	 * under the cursor for the whole drag, and a container nudged by less
	 * than its own size would otherwise resolve into itself.
	 */
	private _findFrameAt(
		clientX: number,
		clientY: number,
		draggedItem: AdvancedTablarItem,
	): { parent: AdvancedTablarItem | null; gridEl: HTMLElement } | null {
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return null;
		const elements = document.elementsFromPoint(clientX, clientY);
		// Deepest match wins: the child grid is rendered inside the
		// parent grid. `elementsFromPoint` returns elements in topmost-
		// first order, so the inner grid (deeper in DOM) comes before the
		// root grid. Take the first hit that is a grid descendant of this
		// tablar.
		for (const el of elements) {
			if (!root.contains(el)) continue;
			const gridEl = el.closest("[data-advancedtablar-grid]") as HTMLElement | null;
			if (!gridEl || !root.contains(gridEl)) continue;
			const gridKind = gridEl.getAttribute("data-advancedtablar-grid");
			if (gridKind === "root") {
				return { parent: null, gridEl };
			}
			if (gridKind === "inner") {
				const parentId = gridEl.getAttribute("data-advancedtablar-parent-id");
				if (!parentId) continue;
				const parent = this._getItemById(parentId);
				if (!parent) continue;
				if (parent === draggedItem || parent.getStackAncestors().includes(draggedItem))
					continue;
				return { parent, gridEl };
			}
		}
		return null;
	}

	private _moveKeyboardIndicator(physDeltaCol: number, physDeltaRow: number): void {
		const state = this._keyboardDragState;
		if (!state) return;

		const draggedItem = state.draggedItem;
		// The walk stays inside the frame the item was picked up in, so a
		// nested drag is bounded by its container's inner grid instead of
		// the root one. Crossing frames is the pointer path's job.
		const frame = this._getFrameOf(draggedItem);
		const draggedSpans = this._getSpansForRotation(draggedItem, state.tentativeRotation);
		const currentPhys = rotateCoordinates(
			state.indicatorCol,
			state.indicatorRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			frame.columns,
			frame.rows,
			frame.rotation,
		);

		const newPhysCol = currentPhys.column + physDeltaCol;
		const newPhysRow = currentPhys.row + physDeltaRow;
		const dims = AdvancedTablar._framePhysicalDimensions(frame);

		if (newPhysCol < 1 || newPhysCol + currentPhys.columnSpan - 1 > dims.cols) return;
		if (newPhysRow < 1 || newPhysRow + currentPhys.rowSpan - 1 > dims.rows) return;

		const logical = mapPhysicalToLogical(
			newPhysCol,
			newPhysRow,
			frame.columns,
			frame.rows,
			frame.rotation,
		);

		state.indicatorCol = logical.column;
		state.indicatorRow = logical.row;

		const resolved = this._resolveDropAction(
			draggedItem,
			logical.column,
			logical.row,
			draggedSpans,
			frame.parent,
		);
		state.indicatorAction = resolved.action;

		this._showDropIndicatorIn(
			frame.parent,
			logical.column,
			logical.row,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			state.indicatorAction,
			resolved.displacedPlacements,
		);

		if (state.indicatorAction === "swap") {
			const swapItem = resolved.occupyingItems[0];
			this._announce(
				"ADVANCEDTABLAR_A11Y_INDICATOR_SWAP",
				logical.column,
				logical.row,
				swapItem.getTitle() || swapItem.getKey(),
			);
		} else {
			const announceKey =
				state.indicatorAction === "move"
					? "ADVANCEDTABLAR_A11Y_INDICATOR_MOVE"
					: "ADVANCEDTABLAR_A11Y_INDICATOR_BLOCKED";
			this._announce(announceKey, logical.column, logical.row);
		}
	}

	/**
	 * Home / End operate on the root frame regardless of which frame the
	 * focus is in. From a nested cell, Home moves focus to the first
	 * root-level item, not the first cell of the current inner frame.
	 * Arrow keys are frame-aware (see `_navigateDirection`); the contrast
	 * is deliberate so screen-reader users always have a stable jump-back
	 * to the top of the grid.
	 */
	onsaphome(event: jQuery.Event): void {
		if (!this._isCellEvent(event)) return;
		event.preventDefault();
		if (this._getVisibleItems().length > 0) this._focusItem(0);
	}

	onsapend(event: jQuery.Event): void {
		if (!this._isCellEvent(event)) return;
		event.preventDefault();
		const items = this._getVisibleItems();
		if (items.length > 0) this._focusItem(items.length - 1);
	}

	onsapenter(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;
		const target = event.target as HTMLElement | undefined;
		if (!target) return;
		const item = this._itemFromEventTarget(target ?? null);
		if (!item) return;

		this.firePress({
			column: item.getColumn(),
			row: item.getRow(),
			item,
			browserEvent: event.originalEvent ?? event,
		});
	}

	private _executeKeyboardDrop(keyboardEvent?: KeyboardEvent): void {
		const state = this._keyboardDragState;
		if (!state) return;

		if (state.indicatorAction === "blocked") {
			this._announce(
				"ADVANCEDTABLAR_A11Y_INDICATOR_BLOCKED",
				state.indicatorCol,
				state.indicatorRow,
			);
			return;
		}

		const draggedItem = state.draggedItem;
		const targetCol = state.indicatorCol;
		const targetRow = state.indicatorRow;
		const sourceCol = draggedItem.getColumn();
		const sourceRow = draggedItem.getRow();
		const tentativeRotation = state.tentativeRotation;

		const draggedSpans = this._getSpansForRotation(draggedItem, tentativeRotation);
		// Source and destination are the same frame: a keyboard drag walks
		// inside the frame it was picked up in.
		const frameParent = this._getStackParentItem(draggedItem);
		const frameKey = this._frameKey(frameParent);
		const resolved = this._resolveDropAction(
			draggedItem,
			targetCol,
			targetRow,
			draggedSpans,
			frameParent,
		);

		if (resolved.action === "blocked") {
			this._cancelKeyboardDrag(keyboardEvent);
			this.fireDrop({
				draggedItem,
				sourceParent: frameParent ?? undefined,
				sourceParentKey: frameKey,
				sourceColumn: sourceCol,
				sourceRow: sourceRow,
				targetParent: frameParent ?? undefined,
				targetParentKey: frameKey,
				targetColumn: targetCol,
				targetRow: targetRow,
				occupyingItems: resolved.occupyingItems,
				displacedPlacements: [],
				action: "blocked",
				result: {
					success: false,
					reason: "Target position is occupied",
				} as AdvancedTablarDragResult,
				browserEvent: keyboardEvent,
			});
			return;
		}

		const allowed = this.fireDropRequested({
			draggedItem,
			targetParent: frameParent ?? undefined,
			targetParentKey: frameKey,
			targetColumn: targetCol,
			targetRow: targetRow,
			occupyingItems: resolved.occupyingItems,
			action: resolved.action,
			displacedPlacements: resolved.displacedPlacements,
			browserEvent: keyboardEvent,
		});

		this._cancelKeyboardDrag(keyboardEvent);

		let result: AdvancedTablarDragResult;
		let committedPlacements: DisplacementPlacement[] = [];

		if (!allowed) {
			result = { success: false, reason: "Denied by consumer" };
		} else if (resolved.action === "move") {
			if (this.getDragDropAutoUpdate()) {
				// Not invalidate-suppressed: a rotation dropped at its own anchor
				// changes no column/row, so this write is the only invalidation.
				draggedItem.setProperty("rotation", tentativeRotation);
				this._updateItemPositions(draggedItem, targetCol, targetRow, []);
			}
			result = { success: true, reason: "Moved to target position" };
		} else {
			committedPlacements = resolved.displacedPlacements;
			if (this.getDragDropAutoUpdate()) {
				draggedItem.setProperty("rotation", tentativeRotation);
				this._updateItemPositions(
					draggedItem,
					targetCol,
					targetRow,
					resolved.displacedPlacements,
				);
			}
			result = { success: true, reason: "Swapped with existing items" };
		}

		this.fireDrop({
			draggedItem,
			sourceParent: frameParent ?? undefined,
			sourceParentKey: frameKey,
			sourceColumn: sourceCol,
			sourceRow: sourceRow,
			targetParent: frameParent ?? undefined,
			targetParentKey: frameKey,
			targetColumn: targetCol,
			targetRow: targetRow,
			occupyingItems: resolved.occupyingItems,
			displacedPlacements: committedPlacements,
			action: resolved.action,
			result,
			browserEvent: keyboardEvent,
		});

		if (result.success) {
			this._focusItemRef(draggedItem);
			this._announce(
				"ADVANCEDTABLAR_A11Y_DROPPED",
				draggedItem.getTitle() || draggedItem.getKey(),
				targetCol,
				targetRow,
			);
		}
	}

	/**
	 * Cancels both the keyboard-drag and keyboard-resize sessions and
	 * discards any pending FLIP capture. Called from each grid-geometry
	 * setter (`setColumns`/`setRows`/`setRotation`/`setCellWidth`/
	 * `setCellHeight`/`setGap`) before applying the change because the
	 * cached track sizes, drag state, and captured rectangles all become
	 * invalid when grid dimensions change.
	 */
	private _cancelDragSession(): void {
		this._cancelKeyboardDrag();
		this._cancelKeyboardResize();
		this._pendingFlip = undefined;
	}

	private _cancelKeyboardDrag(keyboardEvent?: KeyboardEvent): void {
		if (!this._keyboardDragState) return;

		const item = this._keyboardDragState.draggedItem;
		const domRef = item.getDomRef();
		if (domRef)
			(domRef as HTMLElement).classList.remove(
				"ui5MiscUtilAdvancedTablarCell--keyboardDragging",
			);

		this._keyboardDragState = undefined;
		this._removeDropIndicator();

		// Fire dragEnd after state is cleared so consumer-side cleanup runs
		// against a clean drag state. Covers both Esc-cancel and the implicit
		// teardown inside _executeKeyboardDrop.
		this.fireDragEnd({ draggedItem: item, browserEvent: keyboardEvent });
	}

	/**
	 * Drops the current keyboard resize session and clears the indicator.
	 * Silent: callers that represent a user gesture (e.g. `onsapescape`)
	 * are responsible for announcing the cancellation via `_announce`.
	 * The grid-geometry setters reach this via {@link _cancelDragSession}
	 * and stay silent so screen-reader users don't hear "Resize cancelled"
	 * as a side effect of a property change. Mirrors
	 * {@link _cancelKeyboardDrag}.
	 */
	private _cancelKeyboardResize(): void {
		if (!this._keyboardResizeState) return;
		this._keyboardResizeState = undefined;
		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		indicator?.classList.add("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
	}

	private _executeKeyboardResizeCommit(keyboardEvent: KeyboardEvent | undefined): void {
		const state = this._keyboardResizeState;
		if (!state) return;
		const { item, proposedColSpan, proposedRowSpan } = state;
		this._keyboardResizeState = undefined;
		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		indicator?.classList.add("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
		this._commitResize(item, proposedColSpan, proposedRowSpan, keyboardEvent);
	}

	/**
	 * Arrow-key step during a keyboard resize. The deltas arrive in screen
	 * space, unfolded: `(1, 0)` is ArrowRight on any page in any rotation.
	 * Spans are logical, so two translations happen here, the same pair the
	 * pointer path applies. `resizeGrowthSigns` says which way the moving
	 * edge travels on screen, so the arrow the user pressed grows or shrinks
	 * accordingly; `_axesSwapped` says which logical span that screen axis
	 * drives. Without the first a rotated grid grows away from the arrow;
	 * without the second it grows the axis the arrow does not name.
	 */
	private _adjustKeyboardResize(screenDeltaCol: number, screenDeltaRow: number): void {
		const state = this._keyboardResizeState;
		if (!state) return;
		const growth = resizeGrowthSigns(
			this._getFrameOf(state.item).rotation,
			Localization.getRTL(),
		);
		const growDeltaX = screenDeltaCol * growth.x;
		const growDeltaY = screenDeltaRow * growth.y;
		const axesSwapped = this._axesSwapped(state.item);
		const dCol = axesSwapped ? growDeltaY : growDeltaX;
		const dRow = axesSwapped ? growDeltaX : growDeltaY;
		const newCol = Math.max(1, state.proposedColSpan + dCol);
		const newRow = Math.max(1, state.proposedRowSpan + dRow);
		const result = this._validateResize(state.item, newCol, newRow);
		if (!result.fits) {
			// Mirror pointer-drag behaviour: paint the indicator in "blocked"
			// state at the current valid footprint so keyboard users get the
			// same visual feedback the mouse path provides while the cursor
			// sits on a blocked target. State is not advanced; Space commits
			// the last valid proposed spans, Escape cancels.
			const blockedVisual = this._visualSpansFor(
				state.item,
				state.proposedColSpan,
				state.proposedRowSpan,
			);
			this._showDropIndicatorIn(
				this._getStackParentItem(state.item),
				state.item.getColumn(),
				state.item.getRow(),
				blockedVisual.columnSpan,
				blockedVisual.rowSpan,
				"blocked",
				[],
			);
			this._announce("ADVANCEDTABLAR_A11Y_RESIZE_BLOCKED");
			return;
		}
		state.proposedColSpan = newCol;
		state.proposedRowSpan = newRow;
		const visual = this._visualSpansFor(state.item, newCol, newRow);
		this._showDropIndicatorIn(
			this._getStackParentItem(state.item),
			state.item.getColumn(),
			state.item.getRow(),
			visual.columnSpan,
			visual.rowSpan,
			"move",
			[],
		);
		this._announce("ADVANCEDTABLAR_A11Y_RESIZE_CHANGED", newCol, newRow);
	}

	/**
	 * Rotate the dragged item during keyboard DnD.
	 * Updates tentative rotation and recalculates the indicator.
	 */
	private _rotateKeyboardDragItem(): void {
		const state = this._keyboardDragState;
		if (!state) return;

		const newRotation = ((state.tentativeRotation + 90) % 360) as Rotation;
		const newSpans = this._getSpansForRotation(state.draggedItem, newRotation);
		const frame = this._getFrameOf(state.draggedItem);

		// OOB check on the rotated logical footprint. Refuses rotation
		// entirely (no tentativeRotation advance, no indicator update) so the
		// user stays in the previous orientation. Checked in logical space:
		// under control rotation a logical overflow maps to a physical start
		// <= 0, which a check on the far physical edges would miss.
		if (
			state.indicatorCol + newSpans.columnSpan - 1 > frame.columns ||
			state.indicatorRow + newSpans.rowSpan - 1 > frame.rows
		) {
			this._announce("ADVANCEDTABLAR_A11Y_ROTATE_BLOCKED");
			return;
		}

		state.tentativeRotation = newRotation;

		// Single uniform gate: `_resolveDropAction` folds in the swap-mode
		// branch (Single vs Multi) and `dropFilter`.
		let resolved = this._resolveDropAction(
			state.draggedItem,
			state.indicatorCol,
			state.indicatorRow,
			newSpans,
			frame.parent,
		);

		// Rotation-specific NearestFit shift as a post-blocked fallback:
		// when neither a valid move nor a viable swap can commit at the
		// tentative position, nudge the indicator to a nearby empty cell
		// within `rotationNearestFitCap`. NearestFit-only by design;
		// Strict forbids silent repositioning.
		if (resolved.action === "blocked" && this.getPlacementMode() === "NearestFit") {
			const shifted = findNearestFreePosition({
				columnSpan: newSpans.columnSpan,
				rowSpan: newSpans.rowSpan,
				sourceCol: state.indicatorCol,
				sourceRow: state.indicatorRow,
				maxColumns: frame.columns,
				maxRows: frame.rows,
				existingItems: frame.items,
				excludeIds: [state.draggedItem.getId()],
				// Cumulative axis hint (indicator position relative to item
				// origin). For multi-step drags with a direction change before
				// rotation, this can be diagonal and trigger Manhattan
				// fallback rather than reflecting the user's last arrow
				// direction. Rare in practice; switching to last-step
				// tracking would add coordination state for marginal benefit.
				axisHint: {
					deltaCol: state.indicatorCol - state.draggedItem.getColumn(),
					deltaRow: state.indicatorRow - state.draggedItem.getRow(),
				},
			});
			if (
				shifted &&
				Math.abs(shifted.column - state.indicatorCol) +
					Math.abs(shifted.row - state.indicatorRow) <=
					rotationNearestFitCap(newSpans.columnSpan, newSpans.rowSpan)
			) {
				state.indicatorCol = shifted.column;
				state.indicatorRow = shifted.row;
				// Re-resolve at the shifted coords so `dropFilter` sees them
				// and indicator-state derivation stays single-pathed.
				// `findNearestFreePosition` guarantees the cell is empty, so
				// the redundant collision check inside `_resolveDropAction`
				// is cheap; the benefit is one code path to reason about.
				resolved = this._resolveDropAction(
					state.draggedItem,
					shifted.column,
					shifted.row,
					newSpans,
					frame.parent,
				);
			}
		}

		state.indicatorAction = resolved.action;

		this._showDropIndicatorIn(
			frame.parent,
			state.indicatorCol,
			state.indicatorRow,
			newSpans.columnSpan,
			newSpans.rowSpan,
			state.indicatorAction,
			resolved.displacedPlacements,
		);

		this._announce(
			"ADVANCEDTABLAR_A11Y_ROTATED",
			state.draggedItem.getTitle() || state.draggedItem.getKey(),
			newRotation,
		);
	}

	onsapescape(event: jQuery.Event): void {
		if (this._pointerResizeState) {
			event.preventDefault();
			// Stop here, or an enclosing sap.m.Dialog closes on the same Escape.
			event.stopPropagation();
			this._cancelPointerResize();
			return;
		}
		if (this._keyboardResizeState) {
			event.preventDefault();
			event.stopPropagation();
			this._cancelKeyboardResize();
			this._announce("ADVANCEDTABLAR_A11Y_RESIZE_CANCELLED");
			return;
		}
		if (!this._keyboardDragState) return;
		event.preventDefault();
		event.stopPropagation();
		const item = this._keyboardDragState.draggedItem;
		this._cancelKeyboardDrag((event.originalEvent as KeyboardEvent | undefined) ?? undefined);
		this._focusItemRef(item);
		this._announce("ADVANCEDTABLAR_A11Y_DROP_CANCELLED");
	}

	onkeydown(event: jQuery.Event): void {
		// Ctrl/Cmd/Alt+R are browser shortcuts (reload), and keys typed into a
		// nested control belong to that control.
		if (event.ctrlKey || event.metaKey || event.altKey || !this._isCellEvent(event)) return;
		if (event.key !== "r" && event.key !== "R") return;
		event.preventDefault();
		// Resize mode swallows R so the rotation shortcut cannot fire mid-gesture.
		if (this._keyboardResizeState) return;
		event.stopPropagation();
		if (this._keyboardDragState) {
			this._rotateKeyboardDragItem();
		} else {
			// No explicit gate against mouse-drag state. In practice
			// rotation during a native HTML5 mouse drag does not
			// trigger: browsers (at least Chrome) keep focus on the
			// dragged item but do not deliver keydown to the page
			// for the drag duration, so this branch is not reached.
			// Reconfirm if you change keydown wiring or move off UI5's
			// element-level dispatch; focus alone does not gate this.
			this._rotateItemInPlace(event);
		}
	}

	private _rotateItemInPlace(event: jQuery.Event): void {
		const item = this._focusedItem ?? this._getVisibleItems()[this._getFocusedItemIndex()];
		if (!item) return;
		// The rotated footprint is checked against the frame the item lives
		// in, so a nested cell turns inside its container's inner grid.
		const frame = this._getFrameOf(item);

		const oldRotation = item.getRotation();
		const newRotation = ((oldRotation + 90) % 360) as Rotation;

		const newSpans = this._getSpansForRotation(item, newRotation);
		const currentCol = item.getColumn();
		const currentRow = item.getRow();

		const collision = checkCollision(
			currentCol,
			currentRow,
			newSpans.columnSpan,
			newSpans.rowSpan,
			frame.columns,
			frame.rows,
			frame.items,
			item.getId(),
		);

		let newCol = currentCol;
		let newRow = currentRow;

		if (!collision.fits) {
			if (this.getPlacementMode() !== "NearestFit") {
				this._announce("ADVANCEDTABLAR_A11Y_ROTATE_BLOCKED");
				return;
			}
			const shifted = findNearestFreePosition({
				columnSpan: newSpans.columnSpan,
				rowSpan: newSpans.rowSpan,
				sourceCol: currentCol,
				sourceRow: currentRow,
				maxColumns: frame.columns,
				maxRows: frame.rows,
				existingItems: frame.items,
				excludeIds: [item.getId()],
			});
			if (
				!shifted ||
				Math.abs(shifted.column - currentCol) + Math.abs(shifted.row - currentRow) >
					rotationNearestFitCap(newSpans.columnSpan, newSpans.rowSpan)
			) {
				this._announce("ADVANCEDTABLAR_A11Y_ROTATE_BLOCKED");
				return;
			}
			newCol = shifted.column;
			newRow = shifted.row;
		}

		const allowed = this.fireRotateRequested({
			item,
			oldRotation,
			newRotation,
			newColumn: newCol,
			newRow: newRow,
			browserEvent: (event.originalEvent as KeyboardEvent | undefined) ?? undefined,
		});

		if (!allowed) return;

		item.setProperty("rotation", newRotation);
		if (newCol !== currentCol) item.setProperty("column", newCol);
		if (newRow !== currentRow) item.setProperty("row", newRow);

		this._announce(
			"ADVANCEDTABLAR_A11Y_ROTATED",
			item.getTitle() || item.getKey(),
			newRotation,
		);
	}

	exit(): void {
		this._domListenerController?.abort();
		this._domListenerController = undefined;
		this._pendingFlip = undefined;
		// Cancel any in-flight swap animations on items so they don't fire
		// on detached DOM during teardown.
		if (HAS_WEB_ANIMATIONS_API) {
			for (const item of this.getItems()) {
				const dom = item.getDomRef();
				if (!dom) continue;
				for (const anim of dom.getAnimations()) {
					if (anim.id === SWAP_ANIMATION_ID) anim.cancel();
				}
			}
		}
		this._cancelKeyboardDrag();
		this._cancelKeyboardResize();
		this._cancelPointerResize();
		this._removeDropIndicator();
		this._resourceBundle = undefined;
		if (this._itemNavigation) {
			this.removeEventDelegate(this._itemNavigation);
			this._itemNavigation.destroy();
			this._itemNavigation = undefined;
		}
		super.exit();
	}
}
