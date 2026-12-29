import type RenderManager from "sap/ui/core/RenderManager";
import {
	isInLayer,
	orientSnapshotBoxes,
	type OrientedStackBox,
	type StackLayerLayout,
	type StackLayerSummary,
	type StackSnapshot,
} from "./StackHelper";
import type StackOrientation from "./StackOrientation";
import type { StackCarrierRenderer, TopCarrierContext } from "./StackCarrierRegistry";
import type { StackShapeRenderer } from "./StackShapeRegistry";
import { extendStackRenderer } from "./StackViewBaseRenderer";
import type StackLayerView from "./StackLayerView";

const OPPOSITE_ORIENTATION: Record<StackOrientation, StackOrientation> = {
	Front: "Back",
	Right: "Left",
	Back: "Front",
	Left: "Right",
};

function findSupportLayers(layers: readonly StackLayerSummary[], activeLayer: number): number[] {
	const active = layers.find(({ layer }) => layer === activeLayer);
	// A gap in a sparse layer selection has no elevation. Preserve the ID fallback there.
	if (!active) {
		const fallback = layers.findLast(({ layer }) => layer < activeLayer)?.layer;
		return fallback === undefined ? [] : [fallback];
	}
	let maxBelowZ = -Infinity;
	for (const seat of layers) {
		if (seat.minZ < active.minZ && seat.minZ > maxBelowZ) maxBelowZ = seat.minZ;
	}
	if (maxBelowZ === -Infinity) return [];
	return layers.filter((seat) => seat.minZ === maxBelowZ).map((seat) => seat.layer);
}

/**
 * Renderer for `StackLayerView` (OpenUI5 Semantic Rendering `apiVersion: 4`).
 * Inherits `render`, `renderOuter`, `renderHeader`, `renderShell`, `openSvg`,
 * `renderDefs`, `renderCarrierPart`, `formatItemLabel`, `formatMaxHeightLabel`,
 * `renderMaxHeightPill`, `openItemsContainer`, and `openItemGroup`
 * from `StackViewBaseRenderer`.
 *
 * Extension points (all invoked via `this.*`): `renderOuter`, `renderHeader`,
 * `renderShell`, `renderSvg`, `renderDefs`, `renderBase`, `renderUnderlay`,
 * `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`, `renderOverlay`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
const StackLayerViewRenderer = extendStackRenderer(
	"ui5.misc.util.spatial.stack.StackLayerViewRenderer",
	{
		apiVersion: 4,

		getRootClass(): string {
			return "ui5MiscUtilStackLayerView";
		},

		renderSvg(rm: RenderManager, control: StackLayerView): void {
			const carrier = control.resolveCarrierRenderer(control.getCarrier());
			const snapshot = control.getStackSnapshotForCarrier(carrier);
			const orientation = control.getOrientation();
			const activeLayer = control.getActiveLayer();
			const allOriented = orientSnapshotBoxes(snapshot, orientation);
			const layout = control.computeLayout(snapshot, allOriented);

			this.openSvg(rm, control, layout.vw, layout.vh);

			const shapeMap = this.renderDefs(rm, control, snapshot, carrier);
			const carrierCtx: TopCarrierContext = {
				...control.getCarrierGeometry(snapshot, carrier),
				layout,
			};
			this.renderBase(rm, control, carrier, carrierCtx);

			const visibleBoxes = allOriented
				.filter((ob) => isInLayer(ob.box, activeLayer))
				.toSorted((a, b) => a.box.z - b.box.z || a.box.layer - b.box.layer);

			if (activeLayer > 0 && control.getShowUnderlay()) {
				const supportLayers = findSupportLayers(snapshot.layers, activeLayer);
				if (supportLayers.length > 0) {
					const underlayBoxes = allOriented.filter(
						(ob) =>
							supportLayers.some((layer) => isInLayer(ob.box, layer)) &&
							!isInLayer(ob.box, activeLayer),
					);
					this.renderUnderlay(rm, control, underlayBoxes, layout, shapeMap, visibleBoxes);
				}
			}

			this.renderItems(rm, control, visibleBoxes, layout, shapeMap);
			this.renderCarrierFront(rm, control, carrier, carrierCtx);
			this.renderOverlay(rm, control, snapshot, layout);
			rm.close("svg");
		},

		/** Maps the visible boxes to SVG coordinates and renders them in the supplied order. */
		renderItems(
			rm: RenderManager,
			control: StackLayerView,
			visibleBoxes: readonly OrientedStackBox[],
			layout: StackLayerLayout,
			shapeMap: ReadonlyMap<string, StackShapeRenderer>,
		): void {
			this.openItemsContainer(rm, control);

			const selectedKey = control.getSelectedKey();
			for (let i = 0; i < visibleBoxes.length; i++) {
				const ob = visibleBoxes[i];
				const isSelected = selectedKey !== "" && ob.box.key === selectedKey;
				const pt = layout.toSvg(ob.rx, ob.ry);
				this.renderItem(
					rm,
					control,
					ob,
					pt.x,
					pt.y,
					Math.max(2, ob.rLength * layout.scale),
					Math.max(2, ob.rWidth * layout.scale),
					isSelected,
					shapeMap,
					i + 1,
					visibleBoxes.length,
				);
			}

			rm.close("g");
		},

		/**
		 * Renders the carrier's front part (wall rim) over the items. Skipped when the
		 * carrier has no `renderTopFront`.
		 */
		renderCarrierFront(
			rm: RenderManager,
			control: StackLayerView,
			carrier: StackCarrierRenderer,
			ctx: TopCarrierContext,
		): void {
			const front = carrier.renderTopFront;
			if (front) {
				this.renderCarrierPart(rm, control, "front", () => front.call(carrier, rm, ctx));
			}
		},

		/**
		 * Extension hook rendered after `renderCarrierFront` for custom floor markings or grid overlays.
		 */
		renderOverlay(
			_rm: RenderManager,
			_control: StackLayerView,
			_snapshot: StackSnapshot,
			_layout: StackLayerLayout,
		): void {
			// Extension point for subclasses.
		},

		/**
		 * Renders the carrier's back part (floor outline) behind the items, plus the
		 * Back/Front edge labels.
		 */
		renderBase(
			rm: RenderManager,
			control: StackLayerView,
			carrier: StackCarrierRenderer,
			ctx: TopCarrierContext,
		): void {
			this.renderCarrierPart(rm, control, "back", () => carrier.renderTop(rm, ctx));

			const { layout } = ctx;
			const unit = control.getUnitLabel() || "mm";
			const x = layout.ox;
			// The viewed edge faces the bottom of the slice; the opposite edge faces the top
			const orientation = control.getOrientation();
			const nearText = control.getOrientationText(orientation);
			const backLabel = control.getOrientationText(OPPOSITE_ORIENTATION[orientation]);
			const dimL = Math.round(layout.orientedLength);
			const dimW = Math.round(layout.orientedWidth);
			const frontLabel = control.getLibraryText(
				"STACKVIS_EDGE_NEAR",
				[nearText, dimL, dimW, unit],
				`${nearText} (${dimL}x${dimW} ${unit})`,
			);
			const labelX = Math.max(8, Math.min(layout.vw - 118, x));

			rm.openStart("g").class("ui5MiscUtilStackBase").attr("aria-hidden", "true").openEnd();

			// Anchor Back/Front labels in fixed top/bottom margins so overhanging items never overlap them
			rm.openStart("text")
				.class("ui5MiscUtilStackView__annotation")
				.attr("x", labelX.toFixed(1))
				.attr("y", "14")
				.openEnd()
				.text(backLabel)
				.close("text");

			rm.openStart("text")
				.class("ui5MiscUtilStackView__annotation")
				.attr("x", labelX.toFixed(1))
				.attr("y", String(layout.vh - 6))
				.openEnd()
				.text(frontLabel)
				.close("text");
			rm.close("g");
		},

		/** Draws the supporting layer behind the active layer and skips labels that would be obscured. */
		renderUnderlay(
			rm: RenderManager,
			control: StackLayerView,
			underlayBoxes: readonly OrientedStackBox[],
			layout: StackLayerLayout,
			shapeMap: ReadonlyMap<string, StackShapeRenderer>,
			coveringBoxes: readonly OrientedStackBox[] = [],
		): void {
			const covers = coveringBoxes.map((ob) => {
				const pt = layout.toSvg(ob.rx, ob.ry);
				return {
					x: pt.x,
					y: pt.y,
					w: ob.rLength * layout.scale,
					h: ob.rWidth * layout.scale,
				};
			});
			rm.openStart("g")
				.class("ui5MiscUtilStackLayer__underlay")
				.attr("aria-hidden", "true")
				.openEnd();
			for (const ob of underlayBoxes) {
				const pt = layout.toSvg(ob.rx, ob.ry);
				const w = Math.max(2, ob.rLength * layout.scale);
				const h = Math.max(2, ob.rWidth * layout.scale);
				const shapeRenderer =
					shapeMap.get(ob.box.shape) ?? control.resolveShapeRenderer(ob.box.shape);
				shapeRenderer.renderTop(rm, {
					controlId: control.getId(),
					orientation: control.getOrientation(),
					oriented: ob,
					item: ob.box.ref,
					x: pt.x,
					y: pt.y,
					width: w,
					height: h,
					isSelected: false,
					isDimmed: true,
					isUnderlay: true,
				});
				const text = `${ob.box.title || ob.box.key} (L${ob.box.layer})`;
				// Approximate label box; skip the label when an active-layer item would clip it
				const lw = text.length * 5.6;
				const lx = pt.x + w / 2 - lw / 2;
				const ly = pt.y + h / 2 - 6;
				const covered = covers.some(
					(c) => lx < c.x + c.w && c.x < lx + lw && ly < c.y + c.h && c.y < ly + 12,
				);
				if (control.getShowLabels() !== "Never" && w >= 48 && h >= 24 && !covered) {
					rm.openStart("text")
						.class("ui5MiscUtilStackLayer__underlayLabel")
						.attr("x", (pt.x + w / 2).toFixed(1))
						.attr("y", (pt.y + h / 2 + 3.5).toFixed(1))
						.attr("text-anchor", "middle")
						.openEnd()
						.text(text)
						.close("text");
				}
			}
			rm.close("g");
		},

		/** Draws the footprint and label of one item in the top-down view. */
		renderItem(
			rm: RenderManager,
			control: StackLayerView,
			ob: OrientedStackBox,
			x: number,
			y: number,
			width: number,
			height: number,
			isSelected: boolean,
			shapeMap: ReadonlyMap<string, StackShapeRenderer>,
			posInSet: number,
			setSize: number,
		): void {
			this.openItemGroup(rm, control, ob.box, isSelected, false, posInSet, setSize);

			const shapeRenderer =
				shapeMap.get(ob.box.shape) ?? control.resolveShapeRenderer(ob.box.shape);
			shapeRenderer.renderTop(rm, {
				controlId: control.getId(),
				orientation: control.getOrientation(),
				oriented: ob,
				item: ob.box.ref,
				x,
				y,
				width,
				height,
				isSelected,
				isDimmed: false,
			});

			this.renderItemLabel(rm, control, ob, x, y, width, height, shapeRenderer);

			rm.close("g");
		},

		/** Fits the primary label and optional subtitle to the available footprint. */
		renderItemLabel(
			rm: RenderManager,
			control: StackLayerView,
			ob: OrientedStackBox,
			x: number,
			y: number,
			width: number,
			height: number,
			shapeRenderer?: StackShapeRenderer,
		): void {
			const mode = control.getShowLabels();
			if (mode === "Never") return;
			if (mode === "Auto" && (width < 32 || height < 20)) return;

			const primary = this.formatItemLabel(control, ob.box);
			const subtitle = ob.box.subtitle;
			const showSub = Boolean(subtitle) && (mode === "Always" || height >= 42);
			const cx = x + width / 2;
			const cy = y + height / 2;
			const labelOnSurface = Boolean(
				(shapeRenderer ?? control.resolveShapeRenderer(ob.box.shape)).labelOnSurface,
			);

			if (primary) {
				rm.openStart("text")
					.class("ui5MiscUtilStackItem__label")
					.attr("x", cx.toFixed(1))
					.attr("y", (showSub ? cy - 3 : cy + 3.5).toFixed(1))
					.attr("text-anchor", "middle")
					.attr("aria-hidden", "true");
				if (labelOnSurface) rm.class("ui5MiscUtilStackItem__label--onSurface");
				rm.openEnd().text(primary).close("text");
			}
			if (showSub) {
				rm.openStart("text")
					.class("ui5MiscUtilStackItem__sublabel")
					.attr("x", cx.toFixed(1))
					.attr("y", (cy + 11).toFixed(1))
					.attr("text-anchor", "middle")
					.attr("aria-hidden", "true");
				if (labelOnSurface) rm.class("ui5MiscUtilStackItem__label--onSurface");
				rm.openEnd().text(subtitle).close("text");
			}
		},
	},
);

export default StackLayerViewRenderer;
