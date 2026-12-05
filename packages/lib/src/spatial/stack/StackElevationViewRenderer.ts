import type RenderManager from "sap/ui/core/RenderManager";
import {
	orientSnapshotBoxes,
	type OrientedStackBox,
	type StackElevationLayout,
	type StackLayerSummary,
	type StackSnapshot,
} from "./StackHelper";
import type { StackShapeRenderer } from "./StackShapeRegistry";
import { extendStackRenderer } from "./StackViewBaseRenderer";
import type StackElevationView from "./StackElevationView";

/**
 * Per-render 2D rectangle geometry for one item in `StackElevationView`.
 * Passed to `StackElevationViewRenderer.renderItem` and `renderItemLabel`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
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
	/** `true` when the item belongs to a non-active layer while `activeLayer > 0`. */
	isDimmed: boolean;
	/** `true` when a nearer item overlaps this item's elevation silhouette (it recedes). */
	isBackRow: boolean;
}

/** `true` when another box closer to the viewer overlaps `ob` in the elevation (X/Z) projection. */
function isHiddenBehindNearerBox(
	ob: OrientedStackBox,
	oriented: readonly OrientedStackBox[],
): boolean {
	const eps = 1e-6;
	const front = ob.ry + ob.rWidth;
	return oriented.some(
		(other) =>
			other !== ob &&
			other.ry + other.rWidth > front + eps &&
			other.rx < ob.rx + ob.rLength - eps &&
			ob.rx < other.rx + other.rLength - eps &&
			other.box.z < ob.box.z + ob.box.height - eps &&
			ob.box.z < other.box.z + other.box.height - eps,
	);
}

function isElevationLabelOccluded(
	entry: ElevationRectItem,
	index: number,
	entries: readonly ElevationRectItem[],
): boolean {
	const cx = entry.x + entry.width / 2;
	const cy = entry.y + entry.height / 2;
	for (let j = index + 1; j < entries.length; j++) {
		const front = entries[j];
		if (front.ob.box.shape === "Sheet") continue;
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
 * `renderDefs`, `openItemsContainer`, and `openItemGroup` from
 * `StackViewBaseRenderer`.
 *
 * Extension points (all invoked via `this.*`): `renderOuter`, `renderHeader`,
 * `renderShell`, `renderSvg`, `renderDefs`, `renderLayerBands`, `renderBase`,
 * `renderItems`, `renderItem`, `renderItemLabel`, `renderMaxHeightLine`,
 * `renderOverlay`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
const StackElevationViewRenderer = extendStackRenderer(
	"ui5.misc.util.spatial.stack.StackElevationViewRenderer",
	{
		apiVersion: 4,

		getRootClass(): string {
			return "ui5MiscUtilStackElevationView";
		},

		renderSvg(rm: RenderManager, control: StackElevationView): void {
			const snapshot = control.getStackSnapshot();
			const orientation = control.getOrientation();
			const oriented = orientSnapshotBoxes(snapshot, orientation);
			const layout = control.computeLayout(snapshot, oriented);

			this.openSvg(rm, control, layout.vw, layout.vh);

			const shapeMap = this.renderDefs(rm, control, snapshot);
			this.renderLayerBands(rm, control, snapshot.layers, layout);
			this.renderBase(rm, control, layout);
			this.renderItems(rm, control, oriented, layout, shapeMap);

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
					a.ry + a.rWidth - (b.ry + b.rWidth) || a.box.z - b.box.z || a.box.layer - b.box.layer,
			);
			const selectedKey = control.getSelectedKey();
			const activeLayer = control.getActiveLayer();
			const isAutoLabels = control.getShowLabels() === "Auto";
			const rawDimmed = control.getDimmedLayerOpacity();
			const dimmedOpacity = Number.isFinite(rawDimmed)
				? Math.max(0.05, Math.min(1, rawDimmed))
				: 0.3;

			const entries: ElevationRectItem[] = sorted.map((ob) => {
				const rawX = layout.toX(ob.rx);
				const rawW = Math.max(2, ob.rLength * layout.sx);
				const rawY = layout.toY(ob.box.z + ob.box.height);
				const rawH = Math.max(2, ob.box.height * layout.sz);
				const gap = ob.box.shape !== "Sheet" && rawW > 8 && rawH > 8 ? 1 : 0;
				return {
					ob,
					x: rawX + gap,
					width: Math.max(2, rawW - gap * 2),
					y: rawY + gap,
					height: Math.max(2, rawH - gap * 2),
					isDimmed: activeLayer > 0 && ob.box.layer !== activeLayer,
					isBackRow: isHiddenBehindNearerBox(ob, sorted),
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
						e.width >= 34 &&
						e.height >= 16 &&
						isElevationLabelOccluded(e, i, dimmedEntries);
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
					e.width >= 34 &&
					e.height >= 16 &&
					isElevationLabelOccluded(e, i, activeEntries);
				this.renderItem(rm, control, e, isSelected, occluded, shapeMap, pos, total);
			}

			rm.close("g");
		},

		/**
		 * Extension hook rendered after `renderItems` for custom height guides or annotations.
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
			const groupLabel = control.getLibraryText("STACKVIS_A11Y_LAYERS_GROUP", undefined, "Layers");

			// Order bottom-to-top by elevation so non-overlapping pill spacing stays monotonic
			const orderedLayers = layers.toSorted((a, b) => a.minZ - b.minZ || a.layer - b.layer);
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
				pillCenters.push(Math.max(pillH / 2 + 2, Math.min(layout.baseY - pillH / 2 - 2, cy)));
			}
			// Second top-down pass prevents upper pills from stacking when top-clamped
			for (let i = orderedLayers.length - 2; i >= 0; i--) {
				if (pillCenters[i] - pillCenters[i + 1] < minGap) {
					pillCenters[i] = Math.min(layout.baseY - pillH / 2 - 2, pillCenters[i + 1] + minGap);
				}
			}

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
					.attr("tabindex", "0")
					.attr("data-stackvis-band-layer", String(layer.layer))
					.accessibilityState({ role: "button", pressed: isActive, label: bandAria });
				if (isActive) rm.class("ui5MiscUtilStackElevation__band--active");
				rm.openEnd();

				// Transparent >=24px touch hit target covering the pill and gutter (WCAG 2.5.8)
				const hitH = Math.max(24, pillH);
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

		renderBase(rm: RenderManager, control: StackElevationView, layout: StackElevationLayout): void {
			const style = control.getBaseStyle();
			const unit = control.getUnitLabel() || "mm";
			const x = layout.toX(0);
			const y = layout.baseY;
			const width = layout.orientedLength * layout.sx;
			const height = layout.baseDepth * layout.sz;

			rm.openStart("g").class("ui5MiscUtilStackBase").attr("aria-hidden", "true").openEnd();

			if (style !== "None" && height > 0) {
				const h = Math.max(8, height);
				if (style === "Pallet" && h >= 10) {
					const topH = Math.max(3, h * 0.28);
					const botH = Math.max(2.5, h * 0.22);
					const blockY = y + topH;
					const blockH = Math.max(2, h - topH - botH);

					// Top deck board
					rm.openStart("rect")
						.class("ui5MiscUtilStackBase__top")
						.attr("x", x.toFixed(1))
						.attr("y", y.toFixed(1))
						.attr("width", width.toFixed(1))
						.attr("height", topH.toFixed(1))
						.attr("rx", "1.5")
						.openEnd()
						.close("rect");

					// Left, center, and right stringer blocks
					for (const [bStart, bEnd] of [
						[0, 0.14],
						[0.42, 0.58],
						[0.86, 1],
					]) {
						rm.openStart("rect")
							.class("ui5MiscUtilStackBase__front")
							.attr("x", (x + width * bStart).toFixed(1))
							.attr("y", blockY.toFixed(1))
							.attr("width", (width * (bEnd - bStart)).toFixed(1))
							.attr("height", blockH.toFixed(1))
							.openEnd()
							.close("rect");
					}

					// Bottom deck board
					rm.openStart("rect")
						.class("ui5MiscUtilStackBase__front")
						.attr("x", x.toFixed(1))
						.attr("y", (y + h - botH).toFixed(1))
						.attr("width", width.toFixed(1))
						.attr("height", botH.toFixed(1))
						.attr("rx", "1.5")
						.openEnd()
						.close("rect");
				} else {
					rm.openStart("rect")
						.class("ui5MiscUtilStackBase__front")
						.attr("x", x.toFixed(1))
						.attr("y", y.toFixed(1))
						.attr("width", width.toFixed(1))
						.attr("height", h.toFixed(1))
						.attr("rx", "2")
						.openEnd()
						.close("rect");
				}
			} else {
				rm.openStart("line")
					.class("ui5MiscUtilStackBase__outline")
					.attr("x1", x.toFixed(1))
					.attr("y1", y.toFixed(1))
					.attr("x2", (x + width).toFixed(1))
					.attr("y2", y.toFixed(1))
					.openEnd()
					.close("line");
			}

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

		renderMaxHeightLine(
			rm: RenderManager,
			control: StackElevationView,
			snapshot: StackSnapshot,
			oriented: readonly OrientedStackBox[],
			layout: StackElevationLayout,
		): void {
			const unit = control.getUnitLabel() || "mm";
			const label = control.getLibraryText(
				"STACKVIS_MAX_HEIGHT_LABEL",
				[Math.round(snapshot.maxHeight), unit],
				`Max ${Math.round(snapshot.maxHeight)} ${unit}`,
			);
			const x1 = layout.padL;
			const x2 = layout.vw - layout.padR;
			const y = layout.toY(snapshot.maxHeight);
			const pillW = Math.max(54, label.length * 5.6 + 12);
			const pillH = 16;

			// Prefer the right end of the threshold line unless an exceeding item overlaps
			// the right pill slot while the left pill slot is open.
			const leftSlotRight = x1 + pillW + 4;
			const rightSlotLeft = x2 - pillW - 4;
			let leftBlocked = false;
			let rightBlocked = false;
			for (const ob of oriented) {
				const topY = layout.toY(ob.box.z + ob.box.height);
				const botY = layout.toY(ob.box.z);
				if (topY <= y + 4 && botY >= y - pillH - 4) {
					const bx0 = layout.toX(ob.rx);
					const bx1 = bx0 + ob.rLength * layout.sx;
					if (bx0 < leftSlotRight && bx1 > x1) leftBlocked = true;
					if (bx1 > rightSlotLeft && bx0 < x2) rightBlocked = true;
				}
			}
			const anchorLeft = rightBlocked && !leftBlocked;
			const pillX = anchorLeft ? x1 : x2 - pillW;
			const pillY = Math.max(2, y - pillH - 3);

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

			this.renderMaxHeightPill(rm, label, pillX, pillY, pillW, pillH);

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
				shapeMap.get(entry.ob.box.shape) ?? control.resolveShapeRenderer(entry.ob.box.shape);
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

			this.renderItemLabel(rm, control, entry, isLabelOccluded);

			rm.close("g");
		},

		renderItemLabel(
			rm: RenderManager,
			control: StackElevationView,
			entry: ElevationRectItem,
			isLabelOccluded: boolean,
		): void {
			const labelMode = control.getShowLabels();
			if (labelMode === "Never") return;
			if (labelMode === "Auto" && (isLabelOccluded || entry.width < 34 || entry.height < 16)) {
				return;
			}

			const label = this.formatItemLabel(control, entry.ob.box);
			if (!label) return;

			rm.openStart("text")
				.class("ui5MiscUtilStackItem__label")
				.attr("x", (entry.x + entry.width / 2).toFixed(1))
				.attr("y", (entry.y + entry.height / 2 + 3.5).toFixed(1))
				.attr("text-anchor", "middle")
				.attr("aria-hidden", "true");
			if (entry.ob.box.shape === "Sheet") rm.class("ui5MiscUtilStackItem__label--onSurface");
			rm.openEnd().text(label).close("text");
		},
	},
);

export default StackElevationViewRenderer;
