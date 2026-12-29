import type RenderManager from "sap/ui/core/RenderManager";
import {
	formatSvgPoints,
	getOrientedBaseSize,
	isInLayer,
	isPointInPolygon,
	orientSnapshotBoxes,
	sortBoxesForIso,
	type OrientedStackBox,
	type Point2D,
	type StackProjectionStrategy,
	type StackSnapshot,
} from "./StackHelper";
import type { IsoCarrierContext, StackCarrierRenderer } from "./StackCarrierRegistry";
import { computeIsoBoxCorners, type StackShapeRenderer } from "./StackShapeRegistry";
import type StackViewBaseRenderer from "./StackViewBaseRenderer";
import {
	extendStackRenderer,
	MAX_HEIGHT_PILL_VIEWBOX_MARGIN,
	measureMaxHeightPill,
} from "./StackViewBaseRenderer";
import type StackIsoView from "./StackIsoView";

const DEFAULT_VIEWBOX_WIDTH = 440;
const DEFAULT_VIEWBOX_HEIGHT = 300;
const MIN_VIEWBOX_DIMENSION = 120;
const MIN_Z_FLOOR_CAP = 200;
const MIN_Z_FLOOR_BASE_RATIO = 0.25;
const MIN_DIMMED_OPACITY = 0.05;
const DEFAULT_DIMMED_OPACITY = 0.2;
const AUTO_LABEL_MIN_SCREEN_SPAN = 20;
const ITEM_LABEL_BASELINE_OFFSET = 3.5;
const CAMERA_BADGE_INSET_X = 10;
const CAMERA_BADGE_INSET_Y = 8;
const ISO_PILL_CORNER_GAP = 5;
const ISO_PILL_OUTWARD_OVERHANG = 8;

/** Sanitizes a `viewBox` dimension to a finite value at least `min`, falling back to `fallback`. */
function safeDimension(raw: number, fallback: number, min: number): number {
	return Number.isFinite(raw) ? Math.max(min, raw) : fallback;
}

/** Screen-space bounding rectangle of the 8 projected corners of an oriented box. */
function projectedBounds(
	ob: OrientedStackBox,
	proj: StackProjectionStrategy,
): { minX: number; minY: number; maxX: number; maxY: number } {
	const xs: number[] = [];
	const ys: number[] = [];
	for (const x of [ob.rx, ob.rx + ob.rLength]) {
		for (const y of [ob.ry, ob.ry + ob.rWidth]) {
			for (const z of [ob.box.z, ob.box.z + ob.box.height]) {
				const p = proj.project(x, y, z);
				xs.push(p.x);
				ys.push(p.y);
			}
		}
	}
	return {
		minX: Math.min(...xs),
		minY: Math.min(...ys),
		maxX: Math.max(...xs),
		maxY: Math.max(...ys),
	};
}

/**
 * Computes the 3 visible face polygons of an oriented box for 2D screen-space
 * label occlusion testing.
 */
function boxFacePolygons(
	ob: OrientedStackBox,
	proj: StackProjectionStrategy,
): readonly (readonly Point2D[])[] {
	const { top, left, right } = computeIsoBoxCorners({ oriented: ob, projection: proj });
	return [top, left, right];
}

/**
 * Returns `true` when any later-painted opaque item covers the projected top-face
 * label point in 2D screen space (ignoring translucent shapes and dimmed items when
 * `activeLayer > 0`).
 */
function isLabelOccludedInIso(
	center: Point2D,
	itemIndex: number,
	sorted: readonly OrientedStackBox[],
	faceCache: (readonly (readonly Point2D[])[] | undefined)[],
	proj: StackProjectionStrategy,
	activeLayer: number,
	shapeMap: ReadonlyMap<string, StackShapeRenderer>,
): boolean {
	// Test center + slight left/right horizontal probe so labels aren't sliced mid-word
	const probes: Point2D[] = [
		center,
		{ x: center.x - 10, y: center.y },
		{ x: center.x + 10, y: center.y },
	];
	for (let j = itemIndex + 1; j < sorted.length; j++) {
		// Ignore non-occluding shapes (e.g. translucent Sheet) and dimmed layers when checking label occlusion.
		if (shapeMap.get(sorted[j].box.shape)?.occludesLabels === false) continue;
		if (!isInLayer(sorted[j].box, activeLayer)) continue;
		const faces = (faceCache[j] ??= boxFacePolygons(sorted[j], proj));
		for (const probe of probes) {
			if (faces.some((poly) => isPointInPolygon(probe, poly))) {
				return true;
			}
		}
	}
	return false;
}

/**
 * Renderer for `StackIsoView` (OpenUI5 Semantic Rendering `apiVersion: 4`).
 * Inherits `render`, `renderOuter`, `renderHeader`, `renderShell`, `openSvg`,
 * `renderDefs`, `renderCarrierPart`, `formatItemLabel`, `formatMaxHeightLabel`,
 * `renderMaxHeightPill`, `openItemsContainer`, and `openItemGroup`
 * from `StackViewBaseRenderer`.
 *
 * Extension points (all invoked via `this.*`): `renderOuter`, `renderHeader`,
 * `renderShell`, `renderSvg`, `renderDefs`, `renderBase`,
 * `renderMaxHeightBack`, `renderItems`, `renderItem`, `renderItemLabel`,
 * `renderCarrierFront`, `renderMaxHeightFront`, `renderOverlay`, `renderCameraBadge`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
type StackIsoViewRendererHooks = {
	apiVersion: number;
	getRootClass(): string;
	renderSvg(rm: RenderManager, control: StackIsoView): void;
	renderItems(
		rm: RenderManager,
		control: StackIsoView,
		sorted: readonly OrientedStackBox[],
		proj: StackProjectionStrategy,
		scale: number,
		shapeMap: ReadonlyMap<string, StackShapeRenderer>,
	): void;
	renderOverlay(
		rm: RenderManager,
		control: StackIsoView,
		snapshot: StackSnapshot,
		proj: StackProjectionStrategy,
		scale: number,
		vw: number,
		vh: number,
	): void;
	renderBase(
		rm: RenderManager,
		control: StackIsoView,
		carrier: StackCarrierRenderer,
		ctx: IsoCarrierContext,
	): void;
	renderCarrierFront(
		rm: RenderManager,
		control: StackIsoView,
		carrier: StackCarrierRenderer,
		ctx: IsoCarrierContext,
	): void;
	renderMaxHeightBack(
		rm: RenderManager,
		control: StackIsoView,
		snapshot: StackSnapshot,
		W: number,
		D: number,
		proj: StackProjectionStrategy,
	): void;
	renderMaxHeightFront(
		rm: RenderManager,
		control: StackIsoView,
		snapshot: StackSnapshot,
		W: number,
		D: number,
		proj: StackProjectionStrategy,
		vw?: number,
		boxes?: readonly OrientedStackBox[],
	): void;
	renderItem(
		rm: RenderManager,
		control: StackIsoView,
		ob: OrientedStackBox,
		proj: StackProjectionStrategy,
		scale: number,
		isSelected: boolean,
		isDimmed: boolean,
		dimmedOpacity: number,
		isLabelOccluded: boolean,
		shapeMap: ReadonlyMap<string, StackShapeRenderer>,
		posInSet: number,
		setSize: number,
	): void;
	renderItemLabel(
		rm: RenderManager,
		control: StackIsoView,
		ob: OrientedStackBox,
		proj: StackProjectionStrategy,
		scale: number,
		isDimmed: boolean,
		isLabelOccluded: boolean,
		shapeRenderer?: StackShapeRenderer,
	): void;
	renderCameraBadge(rm: RenderManager, control: StackIsoView, vw: number, vh: number): void;
};

const StackIsoViewRenderer: typeof StackViewBaseRenderer & StackIsoViewRendererHooks =
	extendStackRenderer<StackIsoViewRendererHooks>(
		"ui5.misc.util.spatial.stack.StackIsoViewRenderer",
		{
			apiVersion: 4,

			getRootClass(): string {
				return "ui5MiscUtilStackIsoView";
			},

			renderSvg(rm: RenderManager, control: StackIsoView): void {
				const carrier = control.resolveCarrierRenderer(control.getCarrier());
				const snapshot = control.getStackSnapshotForCarrier(carrier);
				const orientation = control.getOrientation();
				const { orientedLength, orientedWidth } = getOrientedBaseSize(
					snapshot.baseLength,
					snapshot.baseWidth,
					orientation,
				);
				const vw = safeDimension(
					control.getViewBoxWidth(),
					DEFAULT_VIEWBOX_WIDTH,
					MIN_VIEWBOX_DIMENSION,
				);
				const vh = safeDimension(
					control.getViewBoxHeight(),
					DEFAULT_VIEWBOX_HEIGHT,
					MIN_VIEWBOX_DIMENSION,
				);
				const carrierGeo = control.getCarrierGeometry(snapshot, carrier);
				const baseDepth = carrierGeo.deckHeight;
				const minZFloor = Math.max(
					1,
					Math.min(
						MIN_Z_FLOOR_CAP,
						Math.max(orientedLength, orientedWidth) * MIN_Z_FLOOR_BASE_RATIO,
					),
				);
				const wallHeight = control.getCarrierWallHeight(snapshot, carrier, carrierGeo);
				const maxVisualZ = Math.max(
					snapshot.totalHeight,
					control.getShowMaxHeight() && snapshot.maxHeight > 0
						? snapshot.effectiveMaxLoadHeight
						: 0,
					wallHeight,
					minZFloor,
				);

				const orientedBoxes = orientSnapshotBoxes(snapshot, orientation);
				const sorted = sortBoxesForIso(orientedBoxes);

				const { strategy, scale } = control.createProjection(
					orientedLength,
					orientedWidth,
					maxVisualZ,
					baseDepth,
					vw,
					vh,
					orientedBoxes,
				);

				this.openSvg(rm, control, vw, vh);

				const shapeMap = this.renderDefs(rm, control, snapshot, carrier);
				const L = orientedLength;
				const D = orientedWidth;
				const carrierCtx: IsoCarrierContext = {
					...carrierGeo,
					wallHeight,
					projection: strategy,
					scale,
					farOutline: [
						[0, D],
						[0, 0],
						[L, 0],
					],
					nearOutline: [
						[L, 0],
						[L, D],
						[0, D],
					],
				};
				this.renderBase(rm, control, carrier, carrierCtx);

				const showMax = control.getShowMaxHeight() && snapshot.maxHeight > 0;
				if (showMax) {
					this.renderMaxHeightBack(
						rm,
						control,
						snapshot,
						orientedLength,
						orientedWidth,
						strategy,
					);
				}

				this.renderItems(rm, control, sorted, strategy, scale, shapeMap);
				this.renderCarrierFront(rm, control, carrier, carrierCtx);

				if (showMax) {
					this.renderMaxHeightFront(
						rm,
						control,
						snapshot,
						orientedLength,
						orientedWidth,
						strategy,
						vw,
						sorted,
					);
				}

				this.renderOverlay(rm, control, snapshot, strategy, scale, vw, vh);
				this.renderCameraBadge(rm, control, vw, vh);

				rm.close("svg");
			},

			renderItems(
				rm: RenderManager,
				control: StackIsoView,
				sorted: readonly OrientedStackBox[],
				proj: StackProjectionStrategy,
				scale: number,
				shapeMap: ReadonlyMap<string, StackShapeRenderer>,
			): void {
				this.openItemsContainer(rm, control);

				const selectedKey = control.getSelectedKey();
				const activeLayer = control.getActiveLayer();
				const rawDimmed = control.getDimmedLayerOpacity();
				const dimmedOpacity = Number.isFinite(rawDimmed)
					? Math.max(MIN_DIMMED_OPACITY, Math.min(1, rawDimmed))
					: DEFAULT_DIMMED_OPACITY;
				const isAutoLabels = control.getShowLabels() === "Auto";
				const faceCache: (readonly (readonly Point2D[])[] | undefined)[] = [];

				for (let i = 0; i < sorted.length; i++) {
					const ob = sorted[i];
					const isSelected = selectedKey !== "" && ob.box.key === selectedKey;
					const isDimmed = !isInLayer(ob.box, activeLayer);
					const eligibleAutoLabel =
						isAutoLabels &&
						!isDimmed &&
						(activeLayer > 0 || !ob.box.isTopCovered) &&
						Math.min(ob.rLength, ob.rWidth) * scale >= AUTO_LABEL_MIN_SCREEN_SPAN;
					const isLabelOccluded =
						eligibleAutoLabel &&
						isLabelOccludedInIso(
							proj.project(
								ob.rx + ob.rLength / 2,
								ob.ry + ob.rWidth / 2,
								ob.box.z + ob.box.height,
							),
							i,
							sorted,
							faceCache,
							proj,
							activeLayer,
							shapeMap,
						);

					this.renderItem(
						rm,
						control,
						ob,
						proj,
						scale,
						isSelected,
						isDimmed,
						dimmedOpacity,
						isLabelOccluded,
						shapeMap,
						i + 1,
						sorted.length,
					);
				}

				rm.close("g");
			},

			/**
			 * Extension hook rendered after `renderMaxHeightFront` and before `renderCameraBadge`
			 * for custom annotations, center-of-gravity markers, or carrier overlays.
			 */
			renderOverlay(
				_rm: RenderManager,
				_control: StackIsoView,
				_snapshot: StackSnapshot,
				_proj: StackProjectionStrategy,
				_scale: number,
				_vw: number,
				_vh: number,
			): void {
				// Extension point for subclasses.
			},

			/**
			 * Renders the carrier's back part (deck, far walls) behind the items.
			 */
			renderBase(
				rm: RenderManager,
				control: StackIsoView,
				carrier: StackCarrierRenderer,
				ctx: IsoCarrierContext,
			): void {
				this.renderCarrierPart(rm, control, "back", () => carrier.renderIso(rm, ctx));
			},

			/**
			 * Renders the carrier's front part (near walls) over the items. Skipped when
			 * the carrier has no `renderIsoFront`.
			 */
			renderCarrierFront(
				rm: RenderManager,
				control: StackIsoView,
				carrier: StackCarrierRenderer,
				ctx: IsoCarrierContext,
			): void {
				const front = carrier.renderIsoFront;
				if (front) {
					this.renderCarrierPart(rm, control, "front", () =>
						front.call(carrier, rm, ctx),
					);
				}
			},

			/**
			 * Renders the rear vertical post and rear top edges of the `maxHeight` envelope
			 * behind the stack items so depth order stays physically consistent.
			 */
			renderMaxHeightBack(
				rm: RenderManager,
				_control: StackIsoView,
				snapshot: StackSnapshot,
				W: number,
				D: number,
				proj: StackProjectionStrategy,
			): void {
				const mh = snapshot.effectiveMaxLoadHeight;
				const b0 = proj.project(0, 0, 0);
				const c0 = proj.project(0, 0, mh);
				const c1 = proj.project(W, 0, mh);
				const c3 = proj.project(0, D, mh);

				rm.openStart("g").class("ui5MiscUtilStackMaxHeight").attr("aria-hidden", "true");
				if (snapshot.exceedsMaxHeight) rm.class("ui5MiscUtilStackMaxHeight--exceeded");
				rm.openEnd();

				rm.openStart("line")
					.class("ui5MiscUtilStackMaxHeight__post")
					.attr("x1", b0.x.toFixed(1))
					.attr("y1", b0.y.toFixed(1))
					.attr("x2", c0.x.toFixed(1))
					.attr("y2", c0.y.toFixed(1))
					.openEnd()
					.close("line");

				rm.openStart("polyline")
					.class("ui5MiscUtilStackMaxHeight__frame")
					.attr("points", formatSvgPoints([c3, c0, c1]))
					.openEnd()
					.close("polyline");

				rm.close("g");
			},

			/**
			 * Renders the front top edges and pill label of the `maxHeight` envelope
			 * above the stack items, anchored above the first top corner (`c0`, `c3`, `c1`)
			 * where the pill does not cover any of `boxes` (falls back to `c0`).
			 */
			renderMaxHeightFront(
				rm: RenderManager,
				control: StackIsoView,
				snapshot: StackSnapshot,
				W: number,
				D: number,
				proj: StackProjectionStrategy,
				vw?: number,
				boxes: readonly OrientedStackBox[] = [],
			): void {
				const mh = snapshot.effectiveMaxLoadHeight;
				const c0 = proj.project(0, 0, mh);
				const c1 = proj.project(W, 0, mh);
				const c2 = proj.project(W, D, mh);
				const c3 = proj.project(0, D, mh);

				rm.openStart("g").class("ui5MiscUtilStackMaxHeight").attr("aria-hidden", "true");
				if (snapshot.exceedsMaxHeight) rm.class("ui5MiscUtilStackMaxHeight--exceeded");
				rm.openEnd();

				rm.openStart("polyline")
					.class("ui5MiscUtilStackMaxHeight__frame")
					.attr("points", formatSvgPoints([c1, c2, c3]))
					.openEnd()
					.close("polyline");

				const label = this.formatMaxHeightLabel(control, snapshot);
				if (label) {
					const { width: pillW, height: pillH } = measureMaxHeightPill(label);
					const maxX =
						(vw ?? control.getViewBoxWidth()) - pillW - MAX_HEIGHT_PILL_VIEWBOX_MARGIN;
					const boxRects = boxes.map((ob) => projectedBounds(ob, proj));
					const pills = [
						{ x: c0.x - pillW / 2, y: c0.y - pillH - ISO_PILL_CORNER_GAP },
						{ x: c3.x - pillW / 2, y: c3.y - pillH - ISO_PILL_CORNER_GAP },
						{ x: c1.x - pillW / 2, y: c1.y - pillH - ISO_PILL_CORNER_GAP },
						{
							x: c1.x - ISO_PILL_OUTWARD_OVERHANG,
							y: c1.y - pillH - ISO_PILL_CORNER_GAP,
						},
						{
							x: c3.x - pillW + ISO_PILL_OUTWARD_OVERHANG,
							y: c3.y - pillH - ISO_PILL_CORNER_GAP,
						},
					].map((p) => ({
						x: Math.max(MAX_HEIGHT_PILL_VIEWBOX_MARGIN, Math.min(maxX, p.x)),
						y: Math.max(MAX_HEIGHT_PILL_VIEWBOX_MARGIN, p.y),
					}));
					const pill =
						pills.find((p) =>
							boxRects.every(
								(r) =>
									p.x >= r.maxX ||
									r.minX >= p.x + pillW ||
									p.y >= r.maxY ||
									r.minY >= p.y + pillH,
							),
						) ?? pills[0];

					this.renderMaxHeightPill(rm, label, pill.x, pill.y, pillW, pillH);
				}

				rm.close("g");
			},

			renderItem(
				rm: RenderManager,
				control: StackIsoView,
				ob: OrientedStackBox,
				proj: StackProjectionStrategy,
				scale: number,
				isSelected: boolean,
				isDimmed: boolean,
				dimmedOpacity: number,
				isLabelOccluded: boolean,
				shapeMap: ReadonlyMap<string, StackShapeRenderer>,
				posInSet: number,
				setSize: number,
			): void {
				this.openItemGroup(
					rm,
					control,
					ob.box,
					isSelected,
					isDimmed,
					posInSet,
					setSize,
					undefined,
					(r) => {
						if (isDimmed) {
							r.style("--ui5MiscUtilStackItem-dimmedOpacity", String(dimmedOpacity));
						}
					},
				);

				const shapeRenderer =
					shapeMap.get(ob.box.shape) ?? control.resolveShapeRenderer(ob.box.shape);
				shapeRenderer.renderIso(rm, {
					controlId: control.getId(),
					orientation: control.getOrientation(),
					oriented: ob,
					item: ob.box.ref,
					projection: proj,
					scale,
					isSelected,
					isDimmed,
				});

				this.renderItemLabel(
					rm,
					control,
					ob,
					proj,
					scale,
					isDimmed,
					isLabelOccluded,
					shapeRenderer,
				);

				rm.close("g");
			},

			renderItemLabel(
				rm: RenderManager,
				control: StackIsoView,
				ob: OrientedStackBox,
				proj: StackProjectionStrategy,
				scale: number,
				isDimmed: boolean,
				isLabelOccluded: boolean,
				shapeRenderer?: StackShapeRenderer,
			): void {
				const mode = control.getShowLabels();
				if (mode === "Never") return;
				if (mode === "Auto") {
					const activeLayer = control.getActiveLayer();
					if (isDimmed || (activeLayer === 0 && ob.box.isTopCovered) || isLabelOccluded)
						return;
					const minScreenSpan = Math.min(ob.rLength, ob.rWidth) * scale;
					if (minScreenSpan < AUTO_LABEL_MIN_SCREEN_SPAN) return;
				}

				const center = proj.project(
					ob.rx + ob.rLength / 2,
					ob.ry + ob.rWidth / 2,
					ob.box.z + ob.box.height,
				);
				const label = this.formatItemLabel(control, ob.box);
				if (!label) return;

				const resolvedShape = shapeRenderer ?? control.resolveShapeRenderer(ob.box.shape);
				rm.openStart("text")
					.class("ui5MiscUtilStackItem__label")
					.attr("x", center.x.toFixed(1))
					.attr("y", (center.y + ITEM_LABEL_BASELINE_OFFSET).toFixed(1))
					.attr("text-anchor", "middle")
					.attr("aria-hidden", "true");
				if (resolvedShape.labelOnSurface)
					rm.class("ui5MiscUtilStackItem__label--onSurface");
				rm.openEnd().text(label).close("text");
			},

			renderCameraBadge(
				rm: RenderManager,
				control: StackIsoView,
				_vw: number,
				vh: number,
			): void {
				const badgeText = control.getViewBadgeText();

				rm.openStart("text")
					.class("ui5MiscUtilStackView__annotation")
					.attr("x", String(CAMERA_BADGE_INSET_X))
					.attr("y", String(vh - CAMERA_BADGE_INSET_Y))
					.attr("aria-hidden", "true")
					.openEnd()
					.text(badgeText)
					.close("text");
			},
		},
	);

export default StackIsoViewRenderer;
