import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import { ValueState } from "sap/ui/core/library";
import type RenderManager from "sap/ui/core/RenderManager";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import {
	StackCarrier as BuiltInCarrier,
	StackShape as BuiltInShape,
	StackLabelMode,
	StackLimitMode,
	StackOrientation,
} from "ui5/misc/util/library";
import {
	getStackCarrier,
	registerStackCarrier,
	unregisterStackCarrier,
} from "ui5/misc/util/spatial/stack/StackCarrierRegistry";
import { buildStackSnapshot, orientPoint } from "ui5/misc/util/spatial/stack/StackHelper";
import type StackLimitModeType from "ui5/misc/util/spatial/stack/StackLimitMode";
import {
	computeIsoBoxCorners,
	getStackShape,
	registerStackShape,
	unregisterStackShape,
	type RectShapeContext,
	type StackShapeRenderer,
} from "ui5/misc/util/spatial/stack/StackShapeRegistry";
import type StackViewBase from "ui5/misc/util/spatial/stack/StackViewBase";
import type {
	StackViewBase$ItemPressEvent,
	StackViewBase$LayerSelectEvent,
} from "ui5/misc/util/spatial/stack/StackViewBase";
import { SCENARIOS, EURO_PALLET, CUSTOM_SHAPE_NAME } from "../model/stackScenarios";
import { DEMO_CARRIERS } from "../util/StackCarriers";
import { formatStackMetrics } from "../util/StackvisFormatter";
import BaseController from "./BaseController";

// #region doc:stackvis-shrinkbundle

/** Two vertical straps near the sides, keeping the centered item label clear. */
function renderSideStraps(rm: RenderManager, ctx: RectShapeContext): void {
	for (const ratio of [0.15, 0.85]) {
		const x = (ctx.x + ctx.width * ratio).toFixed(1);
		rm.openStart("line")
			.class("demoStackvisShrinkStrap")
			.attr("x1", x)
			.attr("y1", ctx.y.toFixed(1))
			.attr("x2", x)
			.attr("y2", (ctx.y + ctx.height).toFixed(1))
			.openEnd()
			.close("line");
	}
}

/**
 * Custom shape renderer demonstrating `registerStackShape`:
 * delegates base geometry to `"Box"` and overlays strapping lines.
 */
const ShrinkBundleRenderer: StackShapeRenderer = {
	renderIso(rm, ctx) {
		getStackShape(BuiltInShape.Box).renderIso(rm, ctx);
		const { top } = computeIsoBoxCorners(ctx);
		rm.openStart("line")
			.class("demoStackvisShrinkStrap")
			.attr("x1", top[0].x.toFixed(1))
			.attr("y1", top[0].y.toFixed(1))
			.attr("x2", top[2].x.toFixed(1))
			.attr("y2", top[2].y.toFixed(1))
			.openEnd()
			.close("line");
		rm.openStart("line")
			.class("demoStackvisShrinkStrap")
			.attr("x1", top[1].x.toFixed(1))
			.attr("y1", top[1].y.toFixed(1))
			.attr("x2", top[3].x.toFixed(1))
			.attr("y2", top[3].y.toFixed(1))
			.openEnd()
			.close("line");
	},
	renderElevation(rm, ctx) {
		getStackShape(BuiltInShape.Box).renderElevation(rm, ctx);
		renderSideStraps(rm, ctx);
	},
	renderTop(rm, ctx) {
		getStackShape(BuiltInShape.Box).renderTop(rm, ctx);
		if (!ctx.isUnderlay) {
			renderSideStraps(rm, ctx);
		}
	},
};
// #endregion doc:stackvis-shrinkbundle

function initialStackState() {
	return {
		primaryMode: "iso",
		scenario: "euro",
		colorMode: "state",
		...EURO_PALLET,
		maxHeight: SCENARIOS.euro.maxHeight,
		maxHeightMode: StackLimitMode.Load as StackLimitModeType,
		maxWeightMode: StackLimitMode.Total as StackLimitModeType,
		showLabels: StackLabelMode.Auto,
		showUnderlay: true,
		showSequence: true,
		showMaxHeight: true,
		showOverhang: true,
		selectedKey: SCENARIOS.euro.defaultSelectedKey,
		activeLayer: 0,
		orientation: StackOrientation.Front,
		lastEvent: "Ready",
		boxes: SCENARIOS.euro.boxes.map((box) => ({ ...box })),
		metrics: {
			heightText: "",
			heightState: ValueState.None,
			volumeText: "",
			volumeState: ValueState.None,
			weightText: "",
			weightState: ValueState.None,
		},
	};
}

/**
 * @namespace demo.util.app.controller
 */
export default class Stackvis extends BaseController {
	private stackModel!: TypedJSONModel<ReturnType<typeof initialStackState>>;

	public override onInit(): void {
		registerStackShape(CUSTOM_SHAPE_NAME, ShrinkBundleRenderer);
		for (const [name, renderer] of Object.entries(DEMO_CARRIERS)) {
			registerStackCarrier(name, renderer);
		}
		this.stackModel = new TypedJSONModel(initialStackState());
		const view = this.getView();
		view?.setModel(this.stackModel, "stack");
		this._updateMetrics();
		if (this.getOwnerComponent()) {
			void this.getResourceBundle().then((bundle) => {
				if (!view || view.isDestroyed()) return;
				this._bundle = bundle;
				this._updateMetrics();
			});
		}
	}

	private _bundle?: ResourceBundle;

	public override onExit(): void {
		this.stackModel.destroy();
		unregisterStackShape(CUSTOM_SHAPE_NAME);
		for (const name of Object.keys(DEMO_CARRIERS)) {
			unregisterStackCarrier(name);
		}
	}

	public onPrimaryModeChange(): void {
		const mode = String(this.stackModel.getProperty("/primaryMode") || "iso");
		const activeLayer = Number(this.stackModel.getProperty("/activeLayer") || 0);
		if (mode === "layer" && activeLayer === 0) {
			const boxes = this.stackModel.getProperty("/boxes") || [];
			const hasL2 = boxes.some((b) => b.layer === 2);
			const layer = hasL2 ? 2 : 1;
			this.stackModel.setProperty("/activeLayer", layer);
			this.stackModel.setProperty("/lastEvent", `activeLayer -> ${layer}`);
		}
	}

	public onRotateClockwise(): void {
		const view = this.byId("stackIsoView") as StackViewBase | undefined;
		view?.rotateClockwise();
		const next = String(this.stackModel.getProperty("/orientation") || StackOrientation.Front);
		this.stackModel.setProperty("/lastEvent", `orientation -> ${next}`);
	}

	public onShowAllLayers(): void {
		this.stackModel.setProperty("/activeLayer", 0);
		this.stackModel.setProperty("/lastEvent", "activeLayer -> All");
	}

	public onScenarioChange(): void {
		const key = String(this.stackModel.getProperty("/scenario") || "euro");
		const preset = SCENARIOS[key] ?? SCENARIOS.euro;
		const carrier = preset.carrier ?? EURO_PALLET;
		this.stackModel.setProperty("/baseLength", carrier.baseLength);
		this.stackModel.setProperty("/baseWidth", carrier.baseWidth);
		this.stackModel.setProperty("/baseHeight", carrier.baseHeight);
		this.stackModel.setProperty("/carrier", carrier.carrier);
		this.stackModel.setProperty("/tareWeight", carrier.tareWeight);
		this.stackModel.setProperty("/maxWeight", carrier.maxWeight);
		this.stackModel.setProperty("/maxHeight", preset.maxHeight);
		this.stackModel.setProperty(
			"/boxes",
			preset.boxes.map((box) => ({ ...box })),
		);
		this.stackModel.setProperty("/activeLayer", 0);
		this.stackModel.setProperty("/selectedKey", preset.defaultSelectedKey);
		this.stackModel.setProperty("/lastEvent", `scenario -> ${key}`);
		this._updateMetrics();
	}

	public onCarrierChange(): void {
		const carrier = String(this.stackModel.getProperty("/carrier") || BuiltInCarrier.Pallet);
		this.stackModel.setProperty("/lastEvent", `carrier -> ${carrier}`);
		this._updateMetrics();
	}

	public onMaxHeightModeChange(): void {
		const mode = String(this.stackModel.getProperty("/maxHeightMode") || StackLimitMode.Load);
		this.stackModel.setProperty("/lastEvent", `maxHeightMode -> ${mode}`);
		this._updateMetrics();
	}

	private _updateMetrics(): void {
		const data = this.stackModel.getData();
		const carrier = getStackCarrier(data.carrier);
		const deckHeight = carrier.hasDeck === false ? 0 : Math.max(0, data.baseHeight);
		const effectiveMaxLoadHeight =
			data.maxHeightMode === StackLimitMode.Total
				? Math.max(0, data.maxHeight - deckHeight)
				: data.maxHeight;
		const carrierCapacityVolume =
			carrier.getCapacityVolume?.({
				controlId: "stackIsoView",
				control: this.byId("stackIsoView") as StackViewBase,
				orientation: StackOrientation.Front,
				baseLength: data.baseLength,
				baseWidth: data.baseWidth,
				length: data.baseLength,
				width: data.baseWidth,
				deckHeight,
				carrierHeight: 0,
				maxHeight: data.maxHeight,
				maxHeightMode: data.maxHeightMode,
				effectiveMaxLoadHeight,
				orient: (x, y) =>
					orientPoint(x, y, data.baseLength, data.baseWidth, StackOrientation.Front),
			}) ?? 0;

		const snap = buildStackSnapshot(
			data.boxes.map((b) => ({ ...b, weight: b.weight ?? 0, visible: true })),
			data.baseLength,
			data.baseWidth,
			data.maxHeight,
			() => {},
			{
				baseHeight: deckHeight,
				maxHeightMode: data.maxHeightMode,
				carrierCapacityVolume,
				tareWeight: data.tareWeight,
				maxWeight: data.maxWeight,
				maxWeightMode: data.maxWeightMode,
			},
		);
		this.stackModel.setProperty("/metrics", formatStackMetrics(snap, this._bundle));
	}

	public onColorModeChange(): void {
		const colorMode = String(this.stackModel.getProperty("/colorMode") || "state");
		this.stackModel.setProperty("/lastEvent", `colorMode -> ${colorMode}`);
	}

	public onItemPress(event: StackViewBase$ItemPressEvent): void {
		const key = event.getParameter("key") ?? "";
		const layer = event.getParameter("layer") ?? 0;
		const selected = event.getParameter("selected");
		this.stackModel.setProperty(
			"/lastEvent",
			`itemPress: ${key} (L${layer}, ${selected ? "selected" : "deselected"})`,
		);
	}

	public onLayerSelect(event: StackViewBase$LayerSelectEvent): void {
		const layer = event.getParameter("layer") ?? 0;
		this.stackModel.setProperty(
			"/lastEvent",
			`layerSelect: ${layer > 0 ? `L${layer}` : "All"}`,
		);
	}
}
