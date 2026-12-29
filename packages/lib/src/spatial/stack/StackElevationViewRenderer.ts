import type RenderManager from "sap/ui/core/RenderManager";
import {
	isInLayer,
	orientSnapshotBoxes,
	type OrientedStackBox,
	type StackElevationLayout,
	type StackLayerSummary,
	type StackSnapshot,
} from "./StackHelper";
import type { ElevationCarrierContext, StackCarrierRenderer } from "./StackCarrierRegistry";
import type { StackShapeRenderer } from "./StackShapeRegistry";
import type StackViewBaseRenderer from "./StackViewBaseRenderer";
import {
	extendStackRenderer,
	MAX_HEIGHT_PILL_VIEWBOX_MARGIN,
	measureMaxHeightPill,
} from "./StackViewBaseRenderer";
import type StackElevationView from "./StackElevationView";

const OCCLUSION_EPS = 1e-6;
const MIN_DIMMED_OPACITY = 0.05;
const DEFAULT_DIMMED_OPACITY = 0.3;
const FULLY_OCCLUDED_MIN_SIZE = 6;
/** Inset applied to fully-occluded back-row rects so their stroke never bleeds behind the front box. */
const FULLY_OCCLUDED_INSET = 1.5;
const AUTO_LABEL_MIN_WIDTH = 34;
const AUTO_LABEL_MIN_HEIGHT = 16;
const ITEM_LABEL_BASELINE_OFFSET = 3.5;
const PILL_COLLISION_CLEARANCE = 4;
const PILL_LINE_GAP = 3;

/**
 * Per-render 2D rectangle geometry for one item in `StackElevationView`.
 * Passed to `StackElevationViewRenderer.renderItem` and `renderItemLabel`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface ElevationRectItem {
	/** Oriented 3D box data for this item. */
	ob: OrientedStackBox;
	/** Left edge in SVG viewBox coordinates. */
	x: number;
	/** Top edge in SVG viewBox coordinates. */
	y: number;
	/** Width in SVG viewBox coordinates. */
	width: number;
	/** Height in SVG viewBox coordinates. */
	height: number;
	/** `true` when the item does not occupy `activeLayer` while `activeLayer > 0`. */
	isDimmed: boolean;
	/** `true` when a nearer item overlaps this item's elevation silhouette (it recedes). */
	isBackRow: boolean;
}

/**
 * Returns `true` when `other` (closer to the viewer) can visually occlude `ob` in
 * side elevation — ignoring translucent shapes (`occludesLabels === false`) and
 * dimmed items in front of a focused-layer item.
 */
function canOccludeElevation(
	ob: OrientedStackBox,
	other: OrientedStackBox,
	shapeMap: ReadonlyMap<string, StackShapeRenderer>,
	activeLayer: number,
): boolean {
	if (shapeMap.get(other.box.shape)?.occludesLabels === false) return false;
	if (activeLayer > 0 && isInLayer(ob.box, activeLayer) && !isInLayer(other.box, activeLayer)) {
		return false;
	}
	return true;
}

/** `true` when a box in front overlaps `ob` in the elevation (X/Z) projection. */
function isOccludedByFrontBox(
	ob: OrientedStackBox,
	sorted: readonly OrientedStackBox[],
	startIndex: number,
	shapeMap: ReadonlyMap<string, StackShapeRenderer>,
	activeLayer: number,
): boolean {
	const front = ob.ry + ob.rWidth;
	for (let j = startIndex + 1; j < sorted.length; j++) {
		const other = sorted[j];
		if (!canOccludeElevation(ob, other, shapeMap, activeLayer)) continue;
		if (
			other.ry + other.rWidth > front + OCCLUSION_EPS &&
			other.rx < ob.rx + ob.rLength - OCCLUSION_EPS &&
			ob.rx < other.rx + other.rLength - OCCLUSION_EPS &&
			other.box.z < ob.box.z + ob.box.height - OCCLUSION_EPS &&
			ob.box.z < other.box.z + other.box.height - OCCLUSION_EPS
		) {
			return true;
		}
	}
	return false;
}

/** `true` when a single box in front completely covers `ob`'s elevation (X/Z) silhouette. */
function isFullyOccludedByFrontBox(
	ob: OrientedStackBox,
	sorted: readonly OrientedStackBox[],
	startIndex: number,
	shapeMap: ReadonlyMap<string, StackShapeRenderer>,
	activeLayer: number,
): boolean {
	const front = ob.ry + ob.rWidth;
	const obX1 = ob.rx + ob.rLength;
	const obZ1 = ob.box.z + ob.box.height;
	for (let j = startIndex + 1; j < sorted.length; j++) {
		const other = sorted[j];
		if (!canOccludeElevation(ob, other, shapeMap, activeLayer)) continue;
		if (
			other.ry + other.rWidth > front + OCCLUSION_EPS &&
			other.rx <= ob.rx + OCCLUSION_EPS &&
			other.rx + other.rLength >= obX1 - OCCLUSION_EPS &&
			other.box.z <= ob.box.z + OCCLUSION_EPS &&
			other.box.z + other.box.height >= obZ1 - OCCLUSION_EPS
		) {
			return true;
		}
	}
	return false;
}

/**
 * Returns `true` when a later-painted opaque item in `entries` covers the center point
 * of `entry`'s elevation rectangle, hiding its auto-mode label.
 */
function isElevationLabelOccluded(
	entry: ElevationRectItem,
	index: number,
	entries: readonly ElevationRectItem[],
	shapeMap: ReadonlyMap<string, StackShapeRenderer>,
): boolean {
	const cx = entry.x + entry.width / 2;
	const cy = entry.y + entry.height / 2;
	for (let j = index + 1; j < entries.length; j++) {
		const front = entries[j];
		if (shapeMap.get(front.ob.box.shape)?.occludesLabels === false) continue;
		if (
			cx >= front.x &&
			cx <= front.x + front.width &&
			cy >= front.y &&
			cy <= front.y + front.height
		) {
			return true;
		}
	}
	return false;
}

/**
 * Renderer for `StackElevationView` (OpenUI5 Semantic Rendering `apiVersion: 4`).
 * Inherits `render`, `renderOuter`, `renderHeader`, `renderShell`, `openSvg`,
 * `renderDefs`, `renderCarrierPart`, `formatItemLabel`, `formatMaxHeightLabel`,
 * `renderMaxHeightPill`, `openItemsContainer`, and `openItemGroup`
 * from `StackViewBaseRenderer`.
 *
 * Extension points (all invoked via `this.*`): `renderOuter`, `renderHeader`,
 * `renderShell`, `renderSvg`, `renderDefs`, `renderLayerBands`, `renderBase`,
 * `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`,
 * `renderMaxHeightLine`, `renderOverlay`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
type StackElevationViewRendererHooks = {
	apiVersion: number;
	getRootClass(): string;
	renderSvg(rm: RenderManager, control: StackElevationView): void;
	renderItems(
		rm: RenderManager,
		control: StackElevationView,
		oriented: readonly OrientedStackBox[],
		layout: StackElevationLayout,
		shapeMap: ReadonlyMap<string, StackShapeRenderer>,
	): void;
	renderOverlay(
		rm: RenderManager,
		control: StackElevationView,
		snapshot: StackSnapshot,
		layout: StackElevationLayout,
	): void;
	renderLayerBands(
		rm: RenderManager,
		control: StackElevationView,
		layers: readonly StackLayerSummary[],
		layout: StackElevationLayout,
	): void;
	renderBase(
		rm: RenderManager,
		control: StackElevationView,
		carrier: StackCarrierRenderer,
		ctx: ElevationCarrierContext,
	): void;
	renderCarrierFront(
		rm: RenderManager,
		control: StackElevationView,
		carrier: StackCarrierRenderer,
		ctx: ElevationCarrierContext,
	): void;
	renderMaxHeightLine(
		rm: RenderManager,
		control: StackElevationView,
		snapshot: StackSnapshot,
		oriented: readonly OrientedStackBox[],
		layout: StackElevationLayout,
	): void;
	renderItem(
		rm: RenderManager,
		control: StackElevationView,
		entry: ElevationRectItem,
		isSelected: boolean,
		isLabelOccluded: boolean,
		shapeMap: ReadonlyMap<string, StackShapeRenderer>,
		posInSet: number,
		setSize: number,
	): void;
	renderItemLabel(
		rm: RenderManager,
		control: StackElevationView,
		entry: ElevationRectItem,
		isLabelOccluded: boolean,
		shapeRenderer?: StackShapeRenderer,
	): void;
};

const StackElevationViewRenderer: typeof StackViewBaseRenderer & StackElevationViewRendererHooks =
	extendStackRenderer<StackElevationViewRendererHooks>(
		"ui5.misc.util.spatial.stack.StackElevationViewRenderer",
		{
			apiVersion: 4,

			getRootClass(): string {
				return "ui5MiscUtilStackElevationView";
			},

			renderSvg(rm: RenderManager, control: StackElevationView): void {
				const carrier = control.resolveCarrierRenderer(control.getCarrier());
				const snapshot = control.getStackSnapshotForCarrier(carrier);
				const orientation = control.getOrientation();
				const oriented = orientSnapshotBoxes(snapshot, orientation);
				const carrierGeo = control.getCarrierGeometry(snapshot, carrier);
				const wallHeight = control.getCarrierWallHeight(snapshot, carrier, carrierGeo);
				const layout = control.computeLayout(
					snapshot,
					oriented,
					carrierGeo.deckHeight,
					wallHeight,
				);
				const carrierCtx: ElevationCarrierContext = {
					...carrierGeo,
					wallHeight,
					layout,
				};

				this.openSvg(rm, control, layout.vw, layout.vh);

				const shapeMap = this.renderDefs(rm, control, snapshot, carrier);
				this.renderLayerBands(rm, control, snapshot.layers, layout);
				this.renderBase(rm, control, carrier, carrierCtx);
				this.renderItems(rm, control, oriented, layout, shapeMap);
				this.renderCarrierFront(rm, control, carrier, carrierCtx);

				if (control.getShowMaxHeight() && snapshot.maxHeight > 0) {
					this.renderMaxHeightLine(rm, control, snapshot, oriented, layout);
				}

				this.renderOverlay(rm, control, snapshot, layout);
				rm.close("svg");
			},

			renderItems(
				rm: RenderManager,
				control: StackElevationView,
				oriented: readonly OrientedStackBox[],
				layout: StackElevationLayout,
				shapeMap: ReadonlyMap<string, StackShapeRenderer>,
			): void {
				// Sort by front-most face (ry + rWidth) so full-depth items like tier sheets
				// paint above front-row items sitting below them.
				const sorted = oriented.toSorted(
					(a, b) =>
						a.ry + a.rWidth - (b.ry + b.rWidth) ||
						a.box.z - b.box.z ||
						a.box.layer - b.box.layer,
				);
				const selectedKey = control.getSelectedKey();
				const activeLayer = control.getActiveLayer();
				const isAutoLabels = control.getShowLabels() === "Auto";
				const rawDimmed = control.getDimmedLayerOpacity();
				const dimmedOpacity = Number.isFinite(rawDimmed)
					? Math.max(MIN_DIMMED_OPACITY, Math.min(1, rawDimmed))
					: DEFAULT_DIMMED_OPACITY;

				const entries: ElevationRectItem[] = sorted.map((ob, idx) => {
					const rawX = layout.toX(ob.rx);
					const rawW = Math.max(2, ob.rLength * layout.sx);
					const rawY = layout.toY(ob.box.z + ob.box.height);
					const rawH = Math.max(2, ob.box.height * layout.sz);
					const shapeRenderer =
						shapeMap.get(ob.box.shape) ?? control.resolveShapeRenderer(ob.box.shape);
					const gap = !shapeRenderer.skipGap && rawW > 8 && rawH > 8 ? 1 : 0;
					let x = rawX + gap;
					let width = Math.max(2, rawW - gap * 2);
					let y = rawY + gap;
					let height = Math.max(2, rawH - gap * 2);
					const isBackRow = isOccludedByFrontBox(ob, sorted, idx, shapeMap, activeLayer);
					if (
						isBackRow &&
						width > FULLY_OCCLUDED_MIN_SIZE &&
						height > FULLY_OCCLUDED_MIN_SIZE &&
						isFullyOccludedByFrontBox(ob, sorted, idx, shapeMap, activeLayer)
					) {
						x += FULLY_OCCLUDED_INSET;
						y += FULLY_OCCLUDED_INSET;
						width -= FULLY_OCCLUDED_INSET * 2;
						height -= FULLY_OCCLUDED_INSET * 2;
					}
					return {
						ob,
						x,
						width,
						y,
						height,
						isDimmed: !isInLayer(ob.box, activeLayer),
						isBackRow,
					};
				});

				const dimmedEntries = entries.filter((e) => e.isDimmed);
				const activeEntries = entries.filter((e) => !e.isDimmed);
				const total = entries.length;
				let pos = 0;

				this.openItemsContainer(rm, control);

				// Group-level alpha compositing prevents dimmed back-row boxes/labels from bleeding through front-row boxes
				if (dimmedEntries.length > 0) {
					rm.openStart("g", `${control.getId()}-dimmed`)
						.class("ui5MiscUtilStackView__dimmedGroup")
						.attr("role", "none")
						.style("--ui5MiscUtilStackItem-dimmedOpacity", String(dimmedOpacity))
						.openEnd();
					for (let i = 0; i < dimmedEntries.length; i++) {
						pos++;
						const e = dimmedEntries[i];
						const isSelected = selectedKey !== "" && e.ob.box.key === selectedKey;
						const occluded =
							isAutoLabels &&
							e.width >= AUTO_LABEL_MIN_WIDTH &&
							e.height >= AUTO_LABEL_MIN_HEIGHT &&
							(isElevationLabelOccluded(e, i, dimmedEntries, shapeMap) ||
								isElevationLabelOccluded(e, -1, activeEntries, shapeMap));
						this.renderItem(rm, control, e, isSelected, occluded, shapeMap, pos, total);
					}
					rm.close("g");
				}

				for (let i = 0; i < activeEntries.length; i++) {
					pos++;
					const e = activeEntries[i];
					const isSelected = selectedKey !== "" && e.ob.box.key === selectedKey;
					const occluded =
						isAutoLabels &&
						e.width >= AUTO_LABEL_MIN_WIDTH &&
						e.height >= AUTO_LABEL_MIN_HEIGHT &&
						isElevationLabelOccluded(e, i, activeEntries, shapeMap);
					this.renderItem(rm, control, e, isSelected, occluded, shapeMap, pos, total);
				}

				rm.close("g");
			},

			/**
			 * Extension hook rendered after `renderCarrierFront` and `renderMaxHeightLine`
			 * for custom height guides or annotations.
			 */
			renderOverlay(
				_rm: RenderManager,
				_control: StackElevationView,
				_snapshot: StackSnapshot,
				_layout: StackElevationLayout,
			): void {
				// Extension point for subclasses.
			},

			renderLayerBands(
				rm: RenderManager,
				control: StackElevationView,
				layers: readonly StackLayerSummary[],
				layout: StackElevationLayout,
			): void {
				const activeLayer = control.getActiveLayer();
				const groupLabel = control.getLibraryText(
					"STACKVIS_A11Y_LAYERS_GROUP",
					undefined,
					"Layers",
				);

				// Order bottom-to-top by elevation so non-overlapping pill spacing stays monotonic
				const orderedLayers = layers.toSorted(
					(a, b) => a.minZ - b.minZ || a.layer - b.layer,
				);
				const availH = Math.max(20, layout.baseY - 4);
				const pillH =
					orderedLayers.length > 0
						? Math.min(16, Math.max(10, Math.floor(availH / orderedLayers.length) - 2))
						: 16;
				const minGap = pillH + 2;
				const pillCenters: number[] = [];
				for (let i = 0; i < orderedLayers.length; i++) {
					const rawTop = layout.toY(orderedLayers[i].maxZ);
					const rawBot = layout.toY(orderedLayers[i].minZ);
					let cy = (rawTop + rawBot) / 2;
					if (i > 0 && pillCenters[i - 1] - cy < minGap) {
						cy = pillCenters[i - 1] - minGap;
					}
					pillCenters.push(
						Math.max(pillH / 2 + 2, Math.min(layout.baseY - pillH / 2 - 2, cy)),
					);
				}
				// Second top-down pass prevents upper pills from stacking when top-clamped
				for (let i = orderedLayers.length - 2; i >= 0; i--) {
					if (pillCenters[i] - pillCenters[i + 1] < minGap) {
						pillCenters[i] = Math.min(
							layout.baseY - pillH / 2 - 2,
							pillCenters[i + 1] + minGap,
						);
					}
				}

				const hasActiveBand = orderedLayers.some((l) => l.layer === activeLayer);

				rm.openStart("g")
					.class("ui5MiscUtilStackElevation__bands")
					.accessibilityState({ role: "group", label: groupLabel })
					.openEnd();

				for (let i = 0; i < orderedLayers.length; i++) {
					const layer = orderedLayers[i];
					const rawTop = layout.toY(layer.maxZ);
					const rawBot = layout.toY(layer.minZ);
					const rawH = Math.max(2, rawBot - rawTop);
					const inset = rawH >= 6 ? 0.5 : 0;
					const yTop = rawTop + inset;
					const h = Math.max(4, rawH - inset * 2);
					const pillCy = pillCenters[i];
					const isActive = activeLayer === layer.layer;
					const isBandTabStop = hasActiveBand ? isActive : i === 0;
					const bandAria =
						layer.itemCount === 1
							? control.getLibraryText(
									"STACKVIS_A11Y_LAYER_BAND_SINGULAR",
									[layer.layer],
									`Layer ${layer.layer}, 1 item`,
								)
							: control.getLibraryText(
									"STACKVIS_A11Y_LAYER_BAND",
									[layer.layer, layer.itemCount],
									`Layer ${layer.layer}, ${layer.itemCount} items`,
								);

					rm.openStart("g", `${control.getId()}-band-${layer.layer}`)
						.class("ui5MiscUtilStackElevation__band")
						.attr("tabindex", isBandTabStop ? "0" : "-1")
						.attr("data-stackvis-band-layer", String(layer.layer))
						.accessibilityState({ role: "button", pressed: isActive, label: bandAria });
					if (isActive) rm.class("ui5MiscUtilStackElevation__band--active");
					rm.openEnd();

					// Transparent touch hit target covering the pill and gutter, capped so adjacent pills never overlap
					const hitH = Math.min(Math.max(24, pillH), Math.max(pillH, minGap));
					rm.openStart("rect")
						.class("ui5MiscUtilStackElevation__bandHit")
						.attr("x", "0")
						.attr("y", Math.max(0, pillCy - hitH / 2).toFixed(1))
						.attr("width", "38")
						.attr("height", String(hitH))
						.attr("fill", "transparent")
						.openEnd()
						.close("rect");

					rm.openStart("rect")
						.class("ui5MiscUtilStackElevation__bandBg")
						.attr("x", "36")
						.attr("y", yTop.toFixed(1))
						.attr("width", String(Math.max(0, layout.vw - 42)))
						.attr("height", h.toFixed(1))
						.attr("rx", "3")
						.openEnd()
						.close("rect");

					rm.openStart("rect")
						.class("ui5MiscUtilStackElevation__bandPill")
						.attr("x", "6")
						.attr("y", (pillCy - pillH / 2).toFixed(1))
						.attr("width", "26")
						.attr("height", String(pillH))
						.attr("rx", "3")
						.openEnd()
						.close("rect");

					rm.openStart("text")
						.class("ui5MiscUtilStackElevation__bandLabel")
						.attr("x", "19")
						.attr("y", (pillCy + 3.2).toFixed(1))
						.attr("text-anchor", "middle")
						.attr("aria-hidden", "true")
						.openEnd()
						.text(`L${layer.layer}`)
						.close("text");

					rm.close("g");
				}
				rm.close("g");
			},

			/**
			 * Renders the carrier's back part (deck, rear wall) behind the items, plus the
			 * orientation and length annotation beneath it.
			 */
			renderBase(
				rm: RenderManager,
				control: StackElevationView,
				carrier: StackCarrierRenderer,
				ctx: ElevationCarrierContext,
			): void {
				this.renderCarrierPart(rm, control, "back", () => carrier.renderElevation(rm, ctx));

				const { layout } = ctx;
				const unit = control.getUnitLabel() || "mm";
				const x = layout.toX(0);
				const y = layout.baseY;
				const width = layout.orientedLength * layout.sx;
				const height = layout.baseDepth * layout.sz;

				rm.openStart("g")
					.class("ui5MiscUtilStackBase")
					.attr("aria-hidden", "true")
					.openEnd();
				const orientText = control.getOrientationText();

				rm.openStart("text")
					.class("ui5MiscUtilStackView__annotation")
					.attr("x", (x + width / 2).toFixed(1))
					.attr("y", (y + Math.max(8, height) + 14).toFixed(1))
					.attr("text-anchor", "middle")
					.openEnd()
					.text(`${orientText} (${Math.round(layout.orientedLength)} ${unit})`)
					.close("text");

				rm.close("g");
			},

			/**
			 * Renders the carrier's front part (near wall) over the items. Skipped when
			 * the carrier has no `renderElevationFront`.
			 */
			renderCarrierFront(
				rm: RenderManager,
				control: StackElevationView,
				carrier: StackCarrierRenderer,
				ctx: ElevationCarrierContext,
			): void {
				const front = carrier.renderElevationFront;
				if (front) {
					this.renderCarrierPart(rm, control, "front", () =>
						front.call(carrier, rm, ctx),
					);
				}
			},

			renderMaxHeightLine(
				rm: RenderManager,
				control: StackElevationView,
				snapshot: StackSnapshot,
				oriented: readonly OrientedStackBox[],
				layout: StackElevationLayout,
			): void {
				const label = this.formatMaxHeightLabel(control, snapshot);
				const x1 = layout.padL;
				const x2 = layout.vw - layout.padR;
				const y = layout.toY(snapshot.effectiveMaxLoadHeight);

				rm.openStart("g").class("ui5MiscUtilStackMaxHeight").attr("aria-hidden", "true");
				if (snapshot.exceedsMaxHeight) rm.class("ui5MiscUtilStackMaxHeight--exceeded");
				rm.openEnd();

				rm.openStart("line")
					.class("ui5MiscUtilStackMaxHeight__frame")
					.attr("x1", x1.toFixed(1))
					.attr("y1", y.toFixed(1))
					.attr("x2", x2.toFixed(1))
					.attr("y2", y.toFixed(1))
					.openEnd()
					.close("line");

				if (label) {
					const { width: pillW, height: pillH } = measureMaxHeightPill(label);
					const leftSlotRight = x1 + pillW + PILL_COLLISION_CLEARANCE;
					const rightSlotLeft = x2 - pillW - PILL_COLLISION_CLEARANCE;
					let leftBlocked = false;
					let rightBlocked = false;
					for (const ob of oriented) {
						const topY = layout.toY(ob.box.z + ob.box.height);
						const botY = layout.toY(ob.box.z);
						if (
							topY <= y + PILL_COLLISION_CLEARANCE &&
							botY >= y - pillH - PILL_COLLISION_CLEARANCE
						) {
							const bx0 = layout.toX(ob.rx);
							const bx1 = bx0 + ob.rLength * layout.sx;
							if (bx0 < leftSlotRight && bx1 > x1) leftBlocked = true;
							if (bx1 > rightSlotLeft && bx0 < x2) rightBlocked = true;
						}
					}
					const rawPillX = rightBlocked && !leftBlocked ? x1 : x2 - pillW;
					const maxPillX = Math.max(
						MAX_HEIGHT_PILL_VIEWBOX_MARGIN,
						layout.vw - pillW - MAX_HEIGHT_PILL_VIEWBOX_MARGIN,
					);
					const pillX = Math.max(
						MAX_HEIGHT_PILL_VIEWBOX_MARGIN,
						Math.min(maxPillX, rawPillX),
					);
					const pillY = Math.max(
						MAX_HEIGHT_PILL_VIEWBOX_MARGIN,
						y - pillH - PILL_LINE_GAP,
					);
					this.renderMaxHeightPill(rm, label, pillX, pillY, pillW, pillH);
				}

				rm.close("g");
			},

			renderItem(
				rm: RenderManager,
				control: StackElevationView,
				entry: ElevationRectItem,
				isSelected: boolean,
				isLabelOccluded: boolean,
				shapeMap: ReadonlyMap<string, StackShapeRenderer>,
				posInSet: number,
				setSize: number,
			): void {
				this.openItemGroup(
					rm,
					control,
					entry.ob.box,
					isSelected,
					entry.isDimmed,
					posInSet,
					setSize,
					undefined,
					(r) => {
						if (!entry.isDimmed && entry.isBackRow) {
							r.class("ui5MiscUtilStackItem--backRow");
						}
					},
				);

				const shapeRenderer =
					shapeMap.get(entry.ob.box.shape) ??
					control.resolveShapeRenderer(entry.ob.box.shape);
				shapeRenderer.renderElevation(rm, {
					controlId: control.getId(),
					orientation: control.getOrientation(),
					oriented: entry.ob,
					item: entry.ob.box.ref,
					x: entry.x,
					y: entry.y,
					width: entry.width,
					height: entry.height,
					isSelected,
					isDimmed: entry.isDimmed,
					isBackRow: entry.isBackRow,
				});

				this.renderItemLabel(rm, control, entry, isLabelOccluded, shapeRenderer);

				rm.close("g");
			},

			renderItemLabel(
				rm: RenderManager,
				control: StackElevationView,
				entry: ElevationRectItem,
				isLabelOccluded: boolean,
				shapeRenderer?: StackShapeRenderer,
			): void {
				const labelMode = control.getShowLabels();
				if (labelMode === "Never") return;
				if (
					labelMode === "Auto" &&
					(isLabelOccluded ||
						entry.width < AUTO_LABEL_MIN_WIDTH ||
						entry.height < AUTO_LABEL_MIN_HEIGHT)
				) {
					return;
				}

				const label = this.formatItemLabel(control, entry.ob.box);
				if (!label) return;

				const resolvedShape =
					shapeRenderer ?? control.resolveShapeRenderer(entry.ob.box.shape);
				rm.openStart("text")
					.class("ui5MiscUtilStackItem__label")
					.attr("x", (entry.x + entry.width / 2).toFixed(1))
					.attr("y", (entry.y + entry.height / 2 + ITEM_LABEL_BASELINE_OFFSET).toFixed(1))
					.attr("text-anchor", "middle")
					.attr("aria-hidden", "true");
				if (resolvedShape.labelOnSurface)
					rm.class("ui5MiscUtilStackItem__label--onSurface");
				rm.openEnd().text(label).close("text");
			},
		},
	);

export default StackElevationViewRenderer;
