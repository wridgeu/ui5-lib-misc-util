import type RenderManager from "sap/ui/core/RenderManager";
import JSONModel from "sap/ui/model/json/JSONModel";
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
import BaseController from "./BaseController";

interface DemoBox {
	key: string;
	x: number;
	y: number;
	z: number;
	length: number;
	width: number;
	height: number;
	layer: number;
	shape: string;
	category: string;
	title: string;
	subtitle: string;
	state: string;
	sequence: number;
}

const CUSTOM_SHAPE_NAME = "ShrinkBundle";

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
		getStackShape("Box").renderIso(rm, ctx);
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
		getStackShape("Box").renderElevation(rm, ctx);
		renderSideStraps(rm, ctx);
	},
	renderTop(rm, ctx) {
		getStackShape("Box").renderTop(rm, ctx);
		if (!ctx.isUnderlay) {
			renderSideStraps(rm, ctx);
		}
	},
};

interface Carrier {
	baseLength: number;
	baseWidth: number;
	baseStyle: string;
}

const EURO_PALLET: Carrier = { baseLength: 1200, baseWidth: 800, baseStyle: "Pallet" };

/** Retail case on a 2 x 2 grid of the 800 x 720 roll cage deck. */
function rollCageCase(
	key: string,
	col: number,
	row: number,
	layer: number,
	subtitle: string,
	state: string,
	sequence: number,
): DemoBox {
	return {
		key,
		x: col * 405,
		y: row * 365,
		z: (layer - 1) * 420,
		length: 395,
		width: 355,
		height: 400,
		layer,
		shape: "Box",
		category: "carton",
		title: key,
		subtitle,
		state,
		sequence,
	};
}

const SCENARIOS: Record<
	string,
	{ maxHeight: number; defaultSelectedKey: string; boxes: DemoBox[]; carrier?: Carrier }
> = {
	euro: {
		maxHeight: 1600,
		defaultSelectedKey: "C-202",
		boxes: [
			{
				key: "C-103",
				x: 0,
				y: 0,
				z: 0,
				length: 590,
				width: 390,
				height: 400,
				layer: 1,
				shape: "Box",
				category: "carton",
				title: "C-103",
				subtitle: "Canned Food",
				state: "success",
				sequence: 1,
			},
			{
				key: "C-104",
				x: 610,
				y: 0,
				z: 0,
				length: 590,
				width: 390,
				height: 400,
				layer: 1,
				shape: "Box",
				category: "carton",
				title: "C-104",
				subtitle: "Glassware",
				state: "warning",
				sequence: 2,
			},
			{
				key: "C-101",
				x: 0,
				y: 410,
				z: 0,
				length: 590,
				width: 390,
				height: 400,
				layer: 1,
				shape: "Box",
				category: "carton",
				title: "C-101",
				subtitle: "Canned Food",
				state: "success",
				sequence: 3,
			},
			{
				key: "C-102",
				x: 610,
				y: 410,
				z: 0,
				length: 590,
				width: 390,
				height: 400,
				layer: 1,
				shape: "Box",
				category: "carton",
				title: "C-102",
				subtitle: "Paper Towels",
				state: "success",
				sequence: 4,
			},
			{
				key: "C-203",
				x: 0,
				y: 0,
				z: 400,
				length: 590,
				width: 390,
				height: 450,
				layer: 2,
				shape: "Box",
				category: "carton",
				title: "C-203",
				subtitle: "Coffee",
				state: "success",
				sequence: 5,
			},
			{
				key: "C-201",
				x: 0,
				y: 410,
				z: 400,
				length: 590,
				width: 390,
				height: 450,
				layer: 2,
				shape: "Box",
				category: "carton",
				title: "C-201",
				subtitle: "Coffee",
				state: "success",
				sequence: 6,
			},
			{
				key: "C-202",
				x: 610,
				y: 410,
				z: 400,
				length: 590,
				width: 390,
				height: 450,
				layer: 2,
				shape: "Box",
				category: "carton",
				title: "C-202",
				subtitle: "Tea",
				state: "success",
				sequence: 7,
			},
			{
				key: "C-301",
				x: 0,
				y: 410,
				z: 850,
				length: 590,
				width: 390,
				height: 520,
				layer: 3,
				shape: "Box",
				category: "carton",
				title: "C-301",
				subtitle: "Glassware",
				state: "warning",
				sequence: 8,
			},
		],
	},
	mixed: {
		maxHeight: 1600,
		defaultSelectedKey: "BOX-02",
		boxes: [
			{
				key: "KLT-01",
				x: 0,
				y: 0,
				z: 0,
				length: 600,
				width: 400,
				height: 320,
				layer: 1,
				shape: "OpenCrate",
				category: "klt",
				title: "KLT-01",
				subtitle: "Open Tote",
				state: "information",
				sequence: 1,
			},
			{
				key: "KLT-02",
				x: 600,
				y: 0,
				z: 0,
				length: 600,
				width: 400,
				height: 320,
				layer: 1,
				shape: "OpenCrate",
				category: "klt",
				title: "KLT-02",
				subtitle: "Open Tote",
				state: "information",
				sequence: 2,
			},
			{
				key: "DRM-01",
				x: 80,
				y: 420,
				z: 0,
				length: 360,
				width: 360,
				height: 520,
				layer: 1,
				shape: "Cylinder",
				category: "drum",
				title: "DRM-01",
				subtitle: "Steel Drum",
				state: "warning",
				sequence: 3,
			},
			{
				key: "DRM-02",
				x: 680,
				y: 420,
				z: 0,
				length: 360,
				width: 360,
				height: 520,
				layer: 1,
				shape: "Cylinder",
				category: "drum",
				title: "DRM-02",
				subtitle: "Steel Drum",
				state: "warning",
				sequence: 4,
			},
			{
				key: "SHEET-1",
				x: 0,
				y: 0,
				z: 520,
				length: 1200,
				width: 800,
				height: 15,
				layer: 2,
				shape: "Sheet",
				category: "divider",
				title: "Tier Sheet",
				subtitle: "Cardboard",
				state: "none",
				sequence: 5,
			},
			{
				key: "BND-01",
				x: 0,
				y: 0,
				z: 535,
				length: 600,
				width: 400,
				height: 420,
				layer: 3,
				shape: CUSTOM_SHAPE_NAME,
				category: "bundle",
				title: "BND-01",
				subtitle: "Custom Shape",
				state: "",
				sequence: 6,
			},
			{
				key: "BOX-02",
				x: 600,
				y: 400,
				z: 535,
				length: 600,
				width: 400,
				height: 420,
				layer: 3,
				shape: "Box",
				category: "carton",
				title: "BOX-02",
				subtitle: "Export Case",
				state: "success",
				sequence: 7,
			},
		],
	},
	alerts: {
		maxHeight: 1200,
		defaultSelectedKey: "B-301",
		boxes: [
			{
				key: "B-101",
				x: 0,
				y: 0,
				z: 0,
				length: 600,
				width: 400,
				height: 450,
				layer: 1,
				shape: "Box",
				category: "carton",
				title: "B-101",
				subtitle: "OK",
				state: "success",
				sequence: 1,
			},
			{
				key: "B-102",
				x: 650,
				y: 0,
				z: 0,
				length: 650,
				width: 400,
				height: 450,
				layer: 1,
				shape: "Box",
				category: "carton",
				title: "B-102",
				subtitle: "Oversized Case",
				state: "error",
				sequence: 2,
			},
			{
				key: "B-201",
				x: 0,
				y: 0,
				z: 450,
				length: 600,
				width: 400,
				height: 450,
				layer: 2,
				shape: "Box",
				category: "carton",
				title: "B-201",
				subtitle: "OK",
				state: "success",
				sequence: 3,
			},
			{
				key: "B-301",
				x: 0,
				y: 0,
				z: 900,
				length: 600,
				width: 400,
				height: 480,
				layer: 3,
				shape: "Box",
				category: "carton",
				title: "B-301",
				subtitle: "Late Addition",
				state: "error",
				sequence: 4,
			},
		],
	},
	rollCage: {
		maxHeight: 1800,
		defaultSelectedKey: "R-201",
		carrier: { baseLength: 800, baseWidth: 720, baseStyle: "Platform" },
		boxes: [
			rollCageCase("R-101", 0, 0, 1, "Dairy", "success", 1),
			rollCageCase("R-102", 1, 0, 1, "Dairy", "success", 2),
			rollCageCase("R-103", 0, 1, 1, "Beverages", "success", 3),
			rollCageCase("R-104", 1, 1, 1, "Beverages", "success", 4),
			rollCageCase("R-201", 0, 0, 2, "Bakery", "information", 5),
			rollCageCase("R-202", 1, 0, 2, "Bakery", "information", 6),
			rollCageCase("R-203", 0, 1, 2, "Produce", "success", 7),
			rollCageCase("R-301", 1, 1, 3, "Frozen", "warning", 8),
		],
	},
};

/**
 * @namespace demo.util.app.controller
 */
export default class Stackvis extends BaseController {
	private stackModel!: JSONModel;

	public override onInit(): void {
		registerStackShape(CUSTOM_SHAPE_NAME, ShrinkBundleRenderer);
		this.stackModel = new JSONModel({
			primaryMode: "iso",
			scenario: "euro",
			colorMode: "state",
			...EURO_PALLET,
			maxHeight: SCENARIOS.euro.maxHeight,
			showLabels: "Auto",
			showUnderlay: true,
			showSequence: true,
			showMaxHeight: true,
			showOverhang: true,
			selectedKey: SCENARIOS.euro.defaultSelectedKey,
			activeLayer: 0,
			orientation: "Front",
			lastEvent: "Ready",
			boxes: SCENARIOS.euro.boxes,
		});
		this.getView()?.setModel(this.stackModel, "stack");
	}

	public override onExit(): void {
		unregisterStackShape(CUSTOM_SHAPE_NAME);
	}

	public onPrimaryModeChange(): void {
		const mode = String(this.stackModel.getProperty("/primaryMode") || "iso");
		const activeLayer = Number(this.stackModel.getProperty("/activeLayer") || 0);
		if (mode === "layer" && activeLayer === 0) {
			const boxes = (this.stackModel.getProperty("/boxes") as DemoBox[]) || [];
			const hasL2 = boxes.some((b) => b.layer === 2);
			const layer = hasL2 ? 2 : 1;
			this.stackModel.setProperty("/activeLayer", layer);
			this.stackModel.setProperty("/lastEvent", `activeLayer -> ${layer}`);
		}
	}

	public onRotateClockwise(): void {
		const view = this.byId("stackIsoView") as StackViewBase | undefined;
		view?.rotateClockwise();
		const next = String(this.stackModel.getProperty("/orientation") || "Front");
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
		this.stackModel.setProperty("/baseStyle", carrier.baseStyle);
		this.stackModel.setProperty("/maxHeight", preset.maxHeight);
		this.stackModel.setProperty("/boxes", preset.boxes);
		this.stackModel.setProperty("/activeLayer", 0);
		this.stackModel.setProperty("/selectedKey", preset.defaultSelectedKey);
		this.stackModel.setProperty("/lastEvent", `scenario -> ${key}`);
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
		this.stackModel.setProperty("/lastEvent", `layerSelect: ${layer > 0 ? `L${layer}` : "All"}`);
	}
}
