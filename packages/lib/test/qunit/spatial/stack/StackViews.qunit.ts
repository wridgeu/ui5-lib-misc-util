import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import ElementRegistry from "sap/ui/core/ElementRegistry";
import Theming from "sap/ui/core/Theming";
import JSONModel from "sap/ui/model/json/JSONModel";
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import StackElevationView from "ui5/misc/util/spatial/stack/StackElevationView";
import StackLayerView from "ui5/misc/util/spatial/stack/StackLayerView";
import StackItem from "ui5/misc/util/spatial/stack/StackItem";
import StackIsoViewRenderer from "ui5/misc/util/spatial/stack/StackIsoViewRenderer";
import StackLayerViewRenderer from "ui5/misc/util/spatial/stack/StackLayerViewRenderer";
import {
	registerStackShape,
	unregisterStackShape,
	type StackShapeRenderer,
} from "ui5/misc/util/spatial/stack/StackShapeRegistry";
import type RenderManager from "sap/ui/core/RenderManager";

function createSampleModel(): JSONModel {
	return new JSONModel({
		selectedKey: "C-202",
		activeLayer: 2,
		orientation: "Front",
		boxes: [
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
				subtitle: "Bottom",
				state: "success",
				sequence: 1,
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
				shape: "OpenCrate",
				category: "klt",
				title: "C-102",
				subtitle: "Tote",
				state: "success",
				sequence: 2,
			},
			{
				key: "C-103",
				x: 0,
				y: 0,
				z: 0,
				length: 590,
				width: 390,
				height: 400,
				layer: 1,
				shape: "Cylinder",
				category: "drum",
				title: "C-103",
				subtitle: "Drum",
				state: "warning",
				sequence: 3,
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
				subtitle: "Rear",
				state: "success",
				sequence: 4,
			},
			{
				key: "S-1",
				x: 0,
				y: 0,
				z: 400,
				length: 1200,
				width: 800,
				height: 10,
				layer: 2,
				shape: "Sheet",
				category: "divider",
				title: "Slip Sheet",
				subtitle: "",
				state: "none",
				sequence: 0,
			},
			{
				key: "C-202",
				x: 610,
				y: 410,
				z: 410,
				length: 590,
				width: 390,
				height: 450,
				layer: 2,
				shape: "Box",
				category: "carton",
				title: "C-202",
				subtitle: "Active",
				state: "information",
				sequence: 5,
			},
		],
	});
}

function bindItems(control: StackIsoView | StackElevationView | StackLayerView): void {
	control.bindAggregation("items", {
		path: "/boxes",
		template: new StackItem({
			key: "{key}",
			x: "{x}",
			y: "{y}",
			z: "{z}",
			length: "{length}",
			width: "{width}",
			height: "{height}",
			layer: "{layer}",
			shape: "{shape}",
			category: "{category}",
			title: "{title}",
			subtitle: "{subtitle}",
			state: "{state}",
			sequence: "{sequence}",
		}),
	});
}

let model: JSONModel;
let iso: StackIsoView;
let elev: StackElevationView;
let layer: StackLayerView;

QUnit.module("spatial/stack/StackViews", {
	beforeEach() {
		model = createSampleModel();
		iso = new StackIsoView({
			title: "Pallet 3D",
			maxHeight: 1600,
			selectedKey: "{/selectedKey}",
			activeLayer: "{/activeLayer}",
			orientation: "{/orientation}",
		});
		elev = new StackElevationView({
			title: "Elevation",
			maxHeight: 1600,
			selectedKey: "{/selectedKey}",
			activeLayer: "{/activeLayer}",
			orientation: "{/orientation}",
		});
		layer = new StackLayerView({
			title: "Layer Slice",
			selectedKey: "{/selectedKey}",
			activeLayer: "{/activeLayer}",
			orientation: "{/orientation}",
		});
		bindItems(iso);
		bindItems(elev);
		bindItems(layer);
		iso.setModel(model);
		elev.setModel(model);
		layer.setModel(model);
		iso.placeAt("qunit-fixture");
		elev.placeAt("qunit-fixture");
		layer.placeAt("qunit-fixture");
	},
	afterEach() {
		iso.destroy();
		elev.destroy();
		layer.destroy();
		model.destroy();
	},
});

QUnit.test("changing units leaves the deck in the same position in every SVG", async (assert) => {
	model.setProperty("/boxes", []);
	model.setProperty("/activeLayer", 0);
	model.setProperty("/selectedKey", "");
	const views = [iso, elev, layer];
	const frames = [];
	for (const factor of [1, 0.001]) {
		for (const view of views) {
			view.setBaseLength(1200 * factor);
			view.setBaseWidth(600 * factor);
			view.setBaseHeight(140 * factor);
			view.setShowMaxHeight(false);
			view.setUnitLabel(factor === 1 ? "mm" : "m");
		}
		await nextUIUpdate();
		frames.push(
			views.map((view) => {
				const deck = view
					.getDomRef()!
					.querySelector<SVGGraphicsElement>(".ui5MiscUtilStackBase__top")!;
				const { x, y, width, height } = deck.getBBox();
				assert.ok(width > 0 && height > 0, view.getMetadata().getName());
				return { x, y, width, height };
			}),
		);
	}
	assert.deepEqual(frames[0], frames[1]);
});

QUnit.test(
	"all three sibling views render SVG items, categories, states, ARIA, and selection in sync",
	async (assert) => {
		await nextUIUpdate();

		const isoDom = iso.getDomRef() as HTMLElement;
		const elevDom = elev.getDomRef() as HTMLElement;
		const layerDom = layer.getDomRef() as HTMLElement;

		assert.strictEqual(isoDom.querySelectorAll("[data-stackvis-key]").length, 6);
		assert.strictEqual(elevDom.querySelectorAll("[data-stackvis-band-layer]").length, 2);
		assert.strictEqual(layerDom.querySelectorAll("[data-stackvis-key]").length, 2);
		assert.ok(layerDom.querySelector(".ui5MiscUtilStackLayer__underlay"));

		// Shell region landmark and ARIA roles
		const shell = isoDom.querySelector(".ui5MiscUtilStackView__shell");
		assert.strictEqual(shell?.getAttribute("role"), "region");
		assert.ok(shell?.getAttribute("aria-labelledby")?.includes(`${iso.getId()}-header`));

		const isoSelected = isoDom.querySelector('[data-stackvis-key="C-202"]');
		assert.ok(isoSelected?.classList.contains("ui5MiscUtilStackItem--selected"));
		assert.strictEqual(isoSelected?.getAttribute("aria-selected"), "true");
		assert.strictEqual(
			isoSelected?.getAttribute("aria-current"),
			null,
			"role=option uses aria-selected without redundant aria-current",
		);
		assert.strictEqual(
			isoSelected?.getAttribute("tabindex"),
			"0",
			"selected item is initial tab stop",
		);
		assert.strictEqual(
			iso.getFocusDomRef(),
			isoSelected,
			"getFocusDomRef returns active roving item",
		);
		assert.ok(isoDom.querySelector(".ui5MiscUtilStackItem--cat-klt"));

		// Changing selectedKey via model syncs all 3 controls in place including roving tabindex
		model.setProperty("/selectedKey", "C-101");
		const nextSelected = isoDom.querySelector('[data-stackvis-key="C-101"]');
		assert.ok(nextSelected?.classList.contains("ui5MiscUtilStackItem--selected"));
		assert.strictEqual(nextSelected?.getAttribute("tabindex"), "0");
		assert.ok(
			elevDom
				.querySelector('[data-stackvis-key="C-101"]')
				?.classList.contains("ui5MiscUtilStackItem--selected"),
		);
	},
);

QUnit.test(
	"itemPress preventDefault blocks selection change and toggle-deselect works",
	async (assert) => {
		await nextUIUpdate();
		let prevented = true;
		iso.attachItemPress((e) => {
			if (prevented) e.preventDefault();
		});

		const c101 = iso.getDomRef()!.querySelector('[data-stackvis-key="C-101"]') as Element;
		iso.ontap({
			target: c101,
			originalEvent: new MouseEvent("click"),
		} as unknown as jQuery.Event);
		assert.strictEqual(iso.getSelectedKey(), "C-202", "preventDefault preserved C-202");

		prevented = false;
		iso.ontap({
			target: c101,
			originalEvent: new MouseEvent("click"),
		} as unknown as jQuery.Event);
		assert.strictEqual(iso.getSelectedKey(), "C-101", "selecting C-101 succeeded");

		// Clicking already-selected item toggles off
		iso.ontap({
			target: c101,
			originalEvent: new MouseEvent("click"),
		} as unknown as jQuery.Event);
		assert.strictEqual(iso.getSelectedKey(), "", "re-clicking C-101 toggled selection off");
	},
);

QUnit.test(
	"rotateClockwise updates shared orientation binding across sibling views",
	async (assert) => {
		await nextUIUpdate();
		iso.rotateClockwise();
		await new Promise((resolve) => setTimeout(resolve, 0));
		await nextUIUpdate();
		assert.strictEqual(model.getProperty("/orientation"), "Right");
		assert.strictEqual(elev.getOrientation(), "Right");
		assert.strictEqual(layer.getOrientation(), "Right");
	},
);

QUnit.test(
	"StackElevationView layer bands support pointer, keyboard Enter, allowToggleAll, and preventDefault",
	async (assert) => {
		await nextUIUpdate();
		let firedLayer = -1;
		let veto = false;
		elev.attachLayerSelect((e) => {
			firedLayer = e.getParameter("layer") ?? -1;
			if (veto) e.preventDefault();
		});

		const band1 = elev.getDomRef()!.querySelector('[data-stackvis-band-layer="1"]') as Element;
		const band2 = elev.getDomRef()!.querySelector('[data-stackvis-band-layer="2"]') as Element;
		assert.strictEqual(band1.getAttribute("role"), "button");
		assert.strictEqual(band1.getAttribute("tabindex"), "-1");
		assert.strictEqual(band2.getAttribute("tabindex"), "0");
		assert.strictEqual(band1.getAttribute("aria-pressed"), "false");

		// Keyboard activation via UI5 onsapenter
		elev.onsapenter({
			target: band1,
			preventDefault() {},
			originalEvent: new KeyboardEvent("keydown", { key: "Enter" }),
		} as unknown as jQuery.Event);
		await new Promise((resolve) => setTimeout(resolve, 0));
		await nextUIUpdate();

		assert.strictEqual(firedLayer, 1);
		assert.strictEqual(model.getProperty("/activeLayer"), 1);
		assert.strictEqual(layer.getDomRef()!.querySelectorAll("[data-stackvis-key]").length, 4);

		// Veto prevents toggle
		veto = true;
		const band1After = elev
			.getDomRef()!
			.querySelector('[data-stackvis-band-layer="1"]') as Element;
		elev.ontap({
			target: band1After,
			originalEvent: new MouseEvent("click"),
		} as unknown as jQuery.Event);
		assert.strictEqual(elev.getActiveLayer(), 1, "preventDefault kept layer 1");

		// Unvetoed tap on active band toggles back to 0 (All)
		veto = false;
		elev.ontap({
			target: band1After,
			originalEvent: new MouseEvent("click"),
		} as unknown as jQuery.Event);
		assert.strictEqual(elev.getActiveLayer(), 0, "allowToggleAll toggled back to 0");
	},
);

QUnit.test(
	"UI5 onsapright / onsaphome / onsapend navigate roving focus across items",
	async (assert) => {
		await nextUIUpdate();
		const items = Array.from(iso.getDomRef()!.querySelectorAll("[data-stackvis-key]"));
		assert.strictEqual(items.length, 6);

		iso.onsaphome({
			target: items[3],
			preventDefault() {},
		} as unknown as jQuery.Event);
		assert.strictEqual(items[0].getAttribute("tabindex"), "0");

		iso.onsapright({
			target: items[0],
			preventDefault() {},
		} as unknown as jQuery.Event);
		assert.strictEqual(items[1].getAttribute("tabindex"), "0");

		iso.onsapend({
			target: items[1],
			preventDefault() {},
		} as unknown as jQuery.Event);
		assert.strictEqual(items[5].getAttribute("tabindex"), "0");
	},
);

QUnit.test(
	"subclass with a partial renderer object inherits StackIsoViewRenderer, renders custom overlay, and active-layer labels stay visible",
	async (assert) => {
		const assertSpy = sinon.spy(console, "assert");
		const OverlayIsoView = StackIsoView.extend("test.stackvis.OverlayIsoView", {
			renderer: {
				apiVersion: 4,
				renderOverlay(rm: RenderManager): void {
					rm.openStart("g").class("customTestOverlay").openEnd().close("g");
				},
			},
		}) as typeof StackIsoView;
		const ReusedRendererIsoView = StackIsoView.extend("test.stackvis.ReusedRendererIsoView", {
			renderer: StackIsoViewRenderer,
		}) as typeof StackIsoView;
		assertSpy.restore();
		assert.ok(
			assertSpy.neverCalledWith(false),
			"Renderer.extend accepts both a partial plain renderer object and direct reuse of StackIsoViewRenderer without assertion failures",
		);
		const custom = new OverlayIsoView({
			items: [
				new StackItem({
					key: "A",
					x: 0,
					y: 0,
					z: 0,
					length: 400,
					width: 400,
					height: 300,
					shape: "",
					title: "A",
				}),
			],
		});
		const customRenderer = custom.getRenderer() as unknown as Record<string, unknown>;
		assert.strictEqual(
			Object.getPrototypeOf(customRenderer),
			StackIsoViewRenderer,
			"UI5 derives the subclass renderer from StackIsoViewRenderer",
		);
		assert.ok(
			Object.hasOwn(customRenderer, "apiVersion") && customRenderer.apiVersion === 4,
			"subclass renderer declares apiVersion: 4 as an own property for UI5 semantic rendering",
		);
		const reused = new ReusedRendererIsoView();
		assert.strictEqual(
			reused.getRenderer() as unknown,
			StackIsoViewRenderer,
			"subclass reusing StackIsoViewRenderer directly keeps the parent renderer instance",
		);
		reused.destroy();
		custom.placeAt("qunit-fixture");
		await nextUIUpdate();
		assert.ok(
			custom.getDomRef()?.querySelector(".ui5MiscUtilStackItem__backing"),
			"inherited hooks still render the items",
		);
		assert.ok(
			custom.getDomRef()?.querySelector(".customTestOverlay"),
			"custom renderOverlay emits SVG DOM and empty shape falls back to Box without ValidateException",
		);
		custom.destroy();

		// Focusing layer 1 dims layer 2 and keeps layer 1 labels visible despite global isTopCovered
		iso.setActiveLayer(1);
		await nextUIUpdate();
		const l1Item = iso.getDomRef()!.querySelector('[data-stackvis-key="C-101"]');
		assert.ok(
			l1Item?.querySelector(".ui5MiscUtilStackItem__label"),
			"focused layer 1 item shows label when upper layer is dimmed",
		);
	},
);

QUnit.test(
	"edge cases: empty items, keyless item press, selectionEnabled=false, carrier=None, sparse layers, and showLabels=Never",
	async (assert) => {
		// 1. Keyless item does not deselect an already selected item, and itemPress includes previousSelectedKey
		iso.setSelectedKey("C-101");
		const keyless = new StackItem({
			key: "",
			x: 0,
			y: 0,
			z: 0,
			length: 200,
			width: 200,
			height: 200,
		});
		iso.addItem(keyless);
		await nextUIUpdate();

		let prevKeySeen = "";
		let nextKeySeen = "";
		let changedSeen = true;
		iso.attachEventOnce("itemPress", (ev: { getParameter: (name: string) => unknown }) => {
			prevKeySeen = ev.getParameter("previousSelectedKey") as string;
			nextKeySeen = ev.getParameter("nextSelectedKey") as string;
			changedSeen = ev.getParameter("selectionChanged") as boolean;
		});
		iso.ontap({ target: keyless.getDomRef() } as unknown as jQuery.Event);
		assert.strictEqual(prevKeySeen, "C-101", "previousSelectedKey reported");
		assert.strictEqual(nextKeySeen, "C-101", "keyless item keeps previousSelectedKey");
		assert.strictEqual(changedSeen, false, "keyless item does not change selection");
		assert.strictEqual(iso.getSelectedKey(), "C-101", "selection remains C-101");

		// 2. selectionEnabled=false reports nextSelectedKey="" and uses role="list"/"listitem"
		iso.setSelectionEnabled(false);
		await nextUIUpdate();
		const itemsContainer = iso.getDomRef()!.querySelector(".ui5MiscUtilStackView__items")!;
		assert.strictEqual(itemsContainer.getAttribute("role"), "list");
		let nonSelNext = "unset";
		iso.attachEventOnce("itemPress", (ev: { getParameter: (name: string) => unknown }) => {
			nonSelNext = ev.getParameter("nextSelectedKey") as string;
		});
		iso.ontap({
			target: iso.getDomRef()!.querySelector('[data-stackvis-key="C-102"]'),
		} as unknown as jQuery.Event);
		assert.strictEqual(nonSelNext, "", "selectionEnabled=false reports empty nextSelectedKey");

		// 3. StackLayerView: carrier=None, showLabels=Never, and sparse layer underlay (layer 1 & 5)
		layer.setCarrier("None");
		layer.setShowLabels("Never");
		layer.destroyItems();
		layer.addItem(
			new StackItem({
				key: "L1",
				x: 0,
				y: 0,
				z: 0,
				length: 600,
				width: 400,
				height: 300,
				layer: 1,
			}),
		);
		layer.addItem(
			new StackItem({
				key: "L5",
				x: 0,
				y: 0,
				z: 300,
				length: 600,
				width: 400,
				height: 300,
				layer: 5,
			}),
		);
		layer.setActiveLayer(5);
		await nextUIUpdate();
		assert.ok(
			layer.getDomRef()!.querySelector(".ui5MiscUtilStackBase__outline"),
			"carrier=None renders outline rect",
		);
		assert.ok(
			layer.getDomRef()!.querySelector(".ui5MiscUtilStackLayer__underlay"),
			"sparse layer 5 resolves layer 1 as support underlay",
		);
		assert.strictEqual(
			layer.getDomRef()!.querySelectorAll(".ui5MiscUtilStackLayer__underlayLabel").length,
			0,
			"showLabels=Never suppresses underlay labels",
		);

		// 4. Empty items renders without throwing and clears roving focus
		elev.destroyItems();
		await nextUIUpdate();
		assert.strictEqual(elev.getDomRef()!.querySelectorAll("[data-stackvis-key]").length, 0);
		assert.strictEqual(
			elev.getDomRef()!.querySelectorAll(".ui5MiscUtilStackElevation__band").length,
			0,
		);
	},
);

QUnit.test(
	"runtime checks: layerChanged, band keyboard navigation, selectionEnabled=false ARIA, and dimmedGroup patching",
	async (assert) => {
		// 1. layerSelect reports layerChanged=false when allowToggleAll=false re-activates active layer
		elev.setAllowToggleAll(false);
		elev.setActiveLayer(1);
		await nextUIUpdate();
		let layerChangedSeen = true;
		elev.attachEventOnce("layerSelect", (ev: { getParameter: (name: string) => unknown }) => {
			layerChangedSeen = ev.getParameter("layerChanged") as boolean;
		});
		const band1 = elev.getDomRef()!.querySelector('[data-stackvis-band-layer="1"]')!;
		assert.strictEqual(band1.id, `${elev.getId()}-band-1`, "layer band has stable ID");
		elev.ontap({ target: band1 } as unknown as jQuery.Event);
		assert.strictEqual(
			layerChangedSeen,
			false,
			"re-activating active band reports layerChanged=false",
		);

		// 2. Elevation band Up arrow moves focus and marks event
		let marked = false;
		elev.onsapup({
			target: band1,
			preventDefault() {},
			setMarked() {
				marked = true;
			},
		} as unknown as jQuery.Event);
		assert.strictEqual(marked, true, "band arrow navigation marks the UI5 event");

		// 3. selectionEnabled=false emits role=listitem and toggles aria-current on setSelectedKey
		iso.setSelectionEnabled(false);
		iso.setSelectedKey("C-101");
		await nextUIUpdate();
		const c101 = iso.getDomRef()!.querySelector('[data-stackvis-key="C-101"]')!;
		assert.strictEqual(c101.getAttribute("role"), "listitem");
		assert.strictEqual(c101.getAttribute("aria-current"), "true");
		iso.setSelectedKey("C-102");
		assert.strictEqual(c101.getAttribute("aria-current"), null);
		assert.strictEqual(
			iso
				.getDomRef()!
				.querySelector('[data-stackvis-key="C-102"]')
				?.getAttribute("aria-current"),
			"true",
		);

		// 4. apiVersion 4 dimmedGroup patching preserves all item DOM nodes & IDs when toggling 0 -> 2 -> 0
		elev.setActiveLayer(0);
		await nextUIUpdate();
		const firstItemId = elev.getItems()[0].getId();
		elev.setActiveLayer(2);
		await nextUIUpdate();
		assert.ok(
			document.getElementById(`${elev.getId()}-dimmed`),
			"dimmedGroup renders with stable ID",
		);
		assert.ok(
			document.getElementById(firstItemId),
			"first item keeps its ID after dimmedGroup mounts",
		);
		elev.setActiveLayer(0);
		await nextUIUpdate();
		assert.strictEqual(document.getElementById(`${elev.getId()}-dimmed`), null);
		assert.ok(
			document.getElementById(firstItemId),
			"first item keeps its ID after dimmedGroup unmounts",
		);
	},
);

QUnit.test(
	"StackLayerView names both edges after the orientation (near edge bottom, opposite edge top)",
	async (assert) => {
		const edgeTexts = (): string[] =>
			Array.from(
				layer
					.getDomRef()!
					.querySelectorAll(".ui5MiscUtilStackBase .ui5MiscUtilStackView__annotation"),
			).map((el) => el.textContent ?? "");
		await nextUIUpdate();
		assert.deepEqual(edgeTexts(), ["Back", "Front (1200x800 mm)"], "Front view");

		const expected: Record<string, string[]> = {
			Right: ["Left", "Right (800x1200 mm)"],
			Back: ["Front", "Back (1200x800 mm)"],
			Left: ["Right", "Left (800x1200 mm)"],
		};
		for (const [orientation, texts] of Object.entries(expected)) {
			model.setProperty("/orientation", orientation);
			await nextUIUpdate();
			assert.deepEqual(edgeTexts(), texts, `${orientation} view`);
		}
	},
);

QUnit.test(
	"StackElevationView recedes only items hidden behind a nearer item, not a fixed depth half",
	async (assert) => {
		model.setProperty("/activeLayer", 0);
		await nextUIUpdate();
		const backRowKeys = (): string[] =>
			Array.from(elev.getDomRef()!.querySelectorAll(".ui5MiscUtilStackItem--backRow"))
				.map((el) => el.getAttribute("data-stackvis-key") ?? "")
				.toSorted();
		assert.deepEqual(
			backRowKeys(),
			["C-103", "C-104"],
			"rear cartons hidden by C-101/C-102 recede; nothing else does",
		);

		// Single row at y=0 (nothing in front): no item is occluded, so none recedes
		model.setProperty(
			"/boxes",
			[0, 400, 800].map((x, i) => ({
				key: `R-${i}`,
				x,
				y: 0,
				z: 0,
				length: 400,
				width: 400,
				height: 300,
				layer: 1,
				shape: "Box",
				title: `R-${i}`,
				sequence: 0,
			})),
		);
		await nextUIUpdate();
		assert.deepEqual(backRowKeys(), [], "unoccluded rear-row items render at full opacity");
	},
);

QUnit.test(
	"StackLayerView skips underlay labels that active-layer items would cover",
	async (assert) => {
		const item = (
			key: string,
			x: number,
			y: number,
			z: number,
			l: number,
			w: number,
			layerNo: number,
		) =>
			new StackItem({
				key,
				x,
				y,
				z,
				length: l,
				width: w,
				height: 100,
				layer: layerNo,
				title: key,
			});
		const slice = new StackLayerView({
			baseLength: 1200,
			baseWidth: 800,
			activeLayer: 2,
			items: [
				item("SHEET", 0, 0, 0, 1200, 800, 1),
				item("OPEN", 0, 0, 0, 600, 400, 1),
				item("BND", 0, 0, 100, 600, 400, 2),
				item("BOX", 600, 400, 100, 600, 400, 2),
			],
		});
		slice.placeAt("qunit-fixture");
		await nextUIUpdate();
		try {
			const dom = slice.getDomRef()!;
			const labels = Array.from(
				dom.querySelectorAll(".ui5MiscUtilStackLayer__underlayLabel"),
			);
			assert.deepEqual(
				labels.map((l) => l.textContent),
				[],
				"SHEET label (centered on the BND/BOX corner) and OPEN label (under BND) are skipped",
			);

			// Shrink BND and drop BOX: both underlay labels are uncovered again
			slice.removeItem(slice.getItems()[3])?.destroy();
			slice.getItems()[2].setLength(200).setWidth(150);
			await nextUIUpdate();
			assert.deepEqual(
				Array.from(dom.querySelectorAll(".ui5MiscUtilStackLayer__underlayLabel")).map(
					(l) => l.textContent,
				),
				["SHEET (L1)", "OPEN (L1)"],
				"uncovered underlay labels render",
			);
		} finally {
			slice.destroy();
		}
	},
);

QUnit.test(
	"StackIsoView max-height pill moves off an item that rises through the envelope corner",
	async (assert) => {
		const box = (
			key: string,
			x: number,
			z: number,
			length: number,
			height: number,
		): StackItem =>
			new StackItem({ key, x, y: 0, z, length, width: 400, height, layer: 1, title: key });
		const alertsIso = new StackIsoView({
			baseLength: 1200,
			baseWidth: 800,
			maxHeight: 1200,
			items: [
				box("B-101", 0, 0, 600, 450),
				box("B-102", 650, 0, 650, 450),
				box("B-201", 0, 450, 600, 450),
				box("B-301", 0, 900, 600, 480),
			],
		});
		alertsIso.placeAt("qunit-fixture");
		await nextUIUpdate();
		try {
			const dom = alertsIso.getDomRef()!;
			const pill = dom
				.querySelector(".ui5MiscUtilStackMaxHeight__pill")!
				.getBoundingClientRect();
			for (const item of Array.from(dom.querySelectorAll("[data-stackvis-key]"))) {
				const r = item.getBoundingClientRect();
				const overlaps =
					pill.left < r.right &&
					r.left < pill.right &&
					pill.top < r.bottom &&
					r.top < pill.bottom;
				assert.notOk(
					overlaps,
					`pill does not cover ${item.getAttribute("data-stackvis-key")}`,
				);
			}
		} finally {
			alertsIso.destroy();
		}
	},
);

QUnit.test(
	"200-item stack renders cleanly and setSelectedKey updates DOM in place",
	async function (assert) {
		const stressIso = new StackIsoView({ baseLength: 1200, baseWidth: 800, maxHeight: 2000 });
		for (let i = 0; i < 200; i++) {
			const layerIdx = Math.floor(i / 25) + 1;
			const col = i % 5;
			const row = Math.floor((i % 25) / 5);
			stressIso.addItem(
				new StackItem({
					key: `B-${i}`,
					x: col * 240,
					y: row * 160,
					z: (layerIdx - 1) * 200,
					length: 230,
					width: 150,
					height: 190,
					layer: layerIdx,
					title: `B-${i}`,
				}),
			);
		}
		stressIso.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			const dom = stressIso.getDomRef()!;
			const renderedItems = dom.querySelectorAll("[data-stackvis-key]");
			assert.strictEqual(renderedItems.length, 200, "all 200 items rendered in SVG");

			const firstEl = dom.querySelector('[data-stackvis-key="B-0"]')!;
			const lastEl = dom.querySelector('[data-stackvis-key="B-199"]')!;
			stressIso.setSelectedKey("B-199");
			assert.strictEqual(
				dom.querySelector('[data-stackvis-key="B-199"]'),
				lastEl,
				"setSelectedKey preserves existing DOM node without re-render",
			);
			assert.strictEqual(lastEl.getAttribute("aria-selected"), "true");
			assert.strictEqual(firstEl.getAttribute("aria-selected"), "false");
		} finally {
			stressIso.destroy();
		}
	},
);

QUnit.test(
	"XSS payloads and pathological numeric inputs produce safe SVG with zero NaN",
	async function (assert) {
		const payload = '"><script>window.__stackvisXss=1</script>';
		const evilKey = "K\"\\'[data-x]";
		const xssIso = new StackIsoView({
			baseLength: -100,
			baseWidth: Number.NaN,
			baseHeight: -50,
			maxHeight: Number.POSITIVE_INFINITY,
			title: payload,
			subtitle: payload,
			items: [
				new StackItem({
					key: evilKey,
					x: 1e9,
					y: -1e9,
					z: Number.NaN,
					length: Number.NaN,
					width: -20,
					height: 0,
					layer: -3,
					title: payload,
					subtitle: payload,
					category: "bad\" cat'<>",
				}),
			],
		});
		const xssElev = new StackElevationView({
			baseLength: 1200,
			baseWidth: 800,
			items: [
				new StackItem({
					key: evilKey,
					x: 0,
					y: 0,
					z: 0,
					length: 400,
					width: 400,
					height: 300,
					layer: 1,
					title: payload,
				}),
			],
		});
		const xssLayer = new StackLayerView({
			baseLength: 1200,
			baseWidth: 800,
			items: [
				new StackItem({
					key: evilKey,
					x: 0,
					y: 0,
					z: 0,
					length: 400,
					width: 400,
					height: 300,
					layer: 1,
					title: payload,
				}),
			],
		});
		xssIso.placeAt("qunit-fixture");
		xssElev.placeAt("qunit-fixture");
		xssLayer.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			for (const view of [xssIso, xssElev, xssLayer]) {
				const dom = view.getDomRef()!;
				assert.strictEqual(
					dom.querySelectorAll("script").length,
					0,
					`${view.getMetadata().getName()} renders zero <script> nodes`,
				);
				const svg = dom.querySelector("svg")!;
				const attrs = [svg, ...Array.from(svg.querySelectorAll("*"))].flatMap((el) =>
					Array.from(el.attributes).map((a) => `${el.tagName}.${a.name}=${a.value}`),
				);
				const badAttrs = attrs.filter((entry) => /\b(NaN|Infinity)\b/.test(entry));
				assert.deepEqual(
					badAttrs,
					[],
					`${view.getMetadata().getName()} emits zero NaN/Infinity SVG attributes`,
				);
			}
			// Special-char key selection still works safely via DOM comparison without selector injection
			xssIso.setSelectedKey(evilKey);
			assert.strictEqual(xssIso.getSelectedKey(), evilKey);
			assert.strictEqual(
				(window as unknown as { __stackvisXss?: number }).__stackvisXss,
				undefined,
				"no injected script executed",
			);
		} finally {
			xssIso.destroy();
			xssElev.destroy();
			xssLayer.destroy();
		}
	},
);

QUnit.test(
	"50x create/render/destroy cycle leaks zero UI5 Element registry entries",
	async function (assert) {
		const beforeCount = Object.keys(ElementRegistry.all()).length;
		for (let i = 0; i < 50; i++) {
			const view = new StackIsoView({
				items: [
					new StackItem({
						key: `L-${i}`,
						x: 0,
						y: 0,
						z: 0,
						length: 400,
						width: 400,
						height: 250,
						layer: 1,
					}),
				],
			});
			view.placeAt("qunit-fixture");
			await nextUIUpdate();
			view.destroy();
		}
		const afterCount = Object.keys(ElementRegistry.all()).length;
		assert.strictEqual(
			afterCount,
			beforeCount,
			"ElementRegistry has zero leaked controls after 50 create/render/destroy cycles",
		);
	},
);

QUnit.test("buildItemAriaLabel gates Step N on showSequence", function (assert) {
	const view = new StackIsoView({
		showSequence: true,
		items: [
			new StackItem({
				key: "S-1",
				title: "Box 1",
				x: 0,
				y: 0,
				z: 0,
				length: 400,
				width: 400,
				height: 250,
				sequence: 3,
			}),
		],
	});
	try {
		const box = view.getStackSnapshot().boxes[0];
		assert.ok(
			view.buildItemAriaLabel(box).includes("Step 3"),
			"includes Step N when showSequence is true",
		);
		view.setShowSequence(false);
		assert.notOk(
			view.buildItemAriaLabel(box).includes("Step 3"),
			"omits Step N when showSequence is false",
		);
	} finally {
		view.destroy();
	}
});

function stackedItems(low: number, mid: number, high: number): StackItem[] {
	const tier = { x: 600, length: 500, width: 400, height: 300 };
	return [
		new StackItem({ key: "TALL", layer: low, length: 500, width: 400, height: 900 }),
		new StackItem({ ...tier, key: "BASE", layer: low, z: 0 }),
		new StackItem({ ...tier, key: "MID", layer: mid, z: 300 }),
		new StackItem({ ...tier, key: "TOP", layer: high, z: 600 }),
	];
}

QUnit.test(
	"the accessible layer range includes every seat regardless of elevation order",
	(assert) => {
		const view = new StackIsoView({ items: stackedItems(1, 3, 2) });
		try {
			const tall = view.getStackSnapshot().boxes.find((box) => box.key === "TALL")!;
			const label = view.buildItemAriaLabel(tall);
			assert.ok(label.includes("Layers 1 to 3"), label);
		} finally {
			view.destroy();
		}
	},
);

QUnit.test(
	"a higher seat with a lower ID shows its continuation and physical support",
	async (assert) => {
		const view = new StackLayerView({ activeLayer: 1, items: stackedItems(3, 1, 2) });
		const underlay = sinon.spy(StackLayerViewRenderer, "renderUnderlay");
		try {
			view.placeAt("qunit-fixture");
			await nextUIUpdate();
			const root = () => view.getDomRef()!;
			assert.ok(
				root().querySelector('[data-stackvis-key="TALL"].ui5MiscUtilStackItem--continued'),
			);
			assert.deepEqual(
				underlay
					.getCalls()
					.find(({ args }) => args[1] === view)
					?.args[2].map((ob) => ob.box.key),
				["BASE"],
			);
			underlay.resetHistory();
			view.setActiveLayer(3);
			await nextUIUpdate();
			assert.notOk(
				root().querySelector(".ui5MiscUtilStackItem--continued"),
				"no continuation at the seat",
			);
			assert.notOk(
				underlay.getCalls().some(({ args }) => args[1] === view),
				"nothing below the lowest seat",
			);
		} finally {
			underlay.restore();
			view.destroy();
		}
	},
);

QUnit.test(
	"an item spanning layers stays in focus for every layer it occupies in all three views",
	async (assert) => {
		const items = (): StackItem[] => [
			new StackItem({ key: "L1", x: 0, y: 0, z: 0, length: 500, width: 400, height: 500 }),
			new StackItem({ key: "L2", x: 0, y: 0, z: 500, length: 500, width: 400, height: 500 }),
			new StackItem({
				key: "TALL",
				x: 600,
				y: 0,
				z: 0,
				length: 500,
				width: 400,
				height: 1000,
			}),
		];
		const spanIso = new StackIsoView({ activeLayer: 2, items: items() });
		const spanElev = new StackElevationView({ activeLayer: 2, items: items() });
		const spanLayer = new StackLayerView({
			activeLayer: 2,
			showUnderlay: true,
			items: items(),
		});
		const underlay = sinon.spy(StackLayerViewRenderer, "renderUnderlay");
		for (const v of [spanIso, spanElev, spanLayer]) v.placeAt("qunit-fixture");
		await nextUIUpdate();
		const underlayKeys = underlay.lastCall.args[2].map((ob) => ob.box.key);
		underlay.restore();

		const item = (v: StackIsoView | StackElevationView | StackLayerView, key: string) =>
			v
				.getDomRef()!
				.querySelector(`.ui5MiscUtilStackView__items [data-stackvis-key="${key}"]`);
		for (const v of [spanIso, spanElev]) {
			const name = v.getMetadata().getName();
			assert.notOk(
				item(v, "TALL")!.classList.contains("ui5MiscUtilStackItem--dimmed"),
				`${name}: spanning item is not dimmed in layer 2`,
			);
			assert.ok(
				item(v, "L1")!.classList.contains("ui5MiscUtilStackItem--dimmed"),
				`${name}: layer-1-only item is dimmed`,
			);
			assert.ok(
				item(v, "TALL")!.classList.contains("ui5MiscUtilStackItem--continued"),
				`${name}: spanning item is marked as continuing from below`,
			);
			assert.notOk(
				item(v, "L2")!.classList.contains("ui5MiscUtilStackItem--continued"),
				`${name}: item seated in layer 2 is not marked`,
			);
		}
		assert.ok(
			item(spanLayer, "TALL")!.classList.contains("ui5MiscUtilStackItem--continued"),
			"layer view: spanning item is part of the layer 2 slice, marked as continuing",
		);
		assert.strictEqual(
			spanElev
				.getDomRef()!
				.querySelector('[data-stackvis-band-layer="2"]')!
				.getAttribute("aria-label"),
			"Layer 2, 1 item",
			"band count stays seat-based",
		);
		assert.deepEqual(
			underlayKeys,
			["L1"],
			"layer view: spanning item is not repeated in the layer 1 underlay",
		);
		assert.ok(
			spanIso
				.buildItemAriaLabel(spanIso.getStackSnapshot().boxes[2])
				.includes("Layers 1 to 2"),
			"aria label names the layer span",
		);
		for (const v of [spanIso, spanElev, spanLayer]) v.destroy();
	},
);

QUnit.test(
	"maxHeightMode Total, carrierHeight, getCapacityVolume, and item weight ARIA",
	async (assert) => {
		const metricsIso = new StackIsoView({
			baseLength: 1200,
			baseWidth: 800,
			baseHeight: 144,
			maxHeight: 1600,
			maxHeightMode: "Total",
			carrierHeight: 1800,
			tareWeight: 25,
			maxWeight: 1000,
			weightUnit: "kg",
			items: [
				new StackItem({
					key: "W-1",
					title: "Heavy Case",
					x: 0,
					y: 0,
					z: 0,
					length: 600,
					width: 400,
					height: 1500,
					weight: 42.5,
				}),
			],
		});
		const metricsElev = new StackElevationView({
			baseLength: 1200,
			baseWidth: 800,
			baseHeight: 144,
			maxHeight: 1600,
			maxHeightMode: "Total",
			items: [
				new StackItem({
					key: "W-1",
					x: 0,
					y: 0,
					z: 0,
					length: 600,
					width: 400,
					height: 1500,
				}),
			],
		});
		metricsIso.placeAt("qunit-fixture");
		metricsElev.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			const snap = metricsIso.getStackSnapshot();
			assert.strictEqual(
				snap.effectiveMaxLoadHeight,
				1456,
				"1600 total - 144 deck = 1456 load",
			);
			assert.strictEqual(snap.overallHeight, 1644, "1500 load + 144 deck = 1644 overall");
			assert.strictEqual(
				snap.exceedsMaxHeight,
				true,
				"1500 exceeds 1456 effective load height",
			);
			assert.strictEqual(snap.grossWeight, 67.5, "25 tare + 42.5 net = 67.5 gross");
			assert.strictEqual(
				metricsIso.getCarrierWallHeight(),
				0,
				"deck-only Pallet carrier ignores carrierHeight so auto-fit stays tight",
			);

			// Walled carrier respects bindable carrierHeight over default getWallHeight()
			const origResolveCarrier = metricsIso.resolveCarrierRenderer;
			metricsIso.resolveCarrierRenderer = () => ({
				getWallHeight: () => 1200,
				renderIso() {},
				renderElevation() {},
				renderTop() {},
			});
			assert.strictEqual(
				metricsIso.getCarrierWallHeight(),
				1800,
				"bindable carrierHeight overrides walled carrier getWallHeight()",
			);
			metricsIso.resolveCarrierRenderer = origResolveCarrier;

			const isoPillText = metricsIso
				.getDomRef()!
				.querySelector(".ui5MiscUtilStackMaxHeight__label")?.textContent;
			const elevPillText = metricsElev
				.getDomRef()!
				.querySelector(".ui5MiscUtilStackMaxHeight__label")?.textContent;
			assert.strictEqual(
				isoPillText,
				"Max 1600 mm (total)",
				"iso pill notes total reference",
			);
			assert.strictEqual(
				elevPillText,
				"Max 1600 mm (total)",
				"elevation pill notes total reference",
			);

			// Custom maxHeightLabel property overrides default pill text declaratively in both views
			metricsIso.setMaxHeightLabel("Bay 1600 mm");
			metricsElev.setMaxHeightLabel("Bay 1600 mm");
			await nextUIUpdate();
			assert.strictEqual(
				metricsIso.getDomRef()!.querySelector(".ui5MiscUtilStackMaxHeight__label")
					?.textContent,
				"Bay 1600 mm",
				"maxHeightLabel overrides iso pill text without subclassing",
			);
			assert.strictEqual(
				metricsElev.getDomRef()!.querySelector(".ui5MiscUtilStackMaxHeight__label")
					?.textContent,
				"Bay 1600 mm",
				"maxHeightLabel overrides elevation pill text without subclassing",
			);
			metricsIso.setMaxHeightLabel("");
			metricsElev.setMaxHeightLabel("");

			assert.ok(
				metricsIso.buildItemAriaLabel(snap.boxes[0]).includes("42.5 kg"),
				"item ARIA label includes formatted weight when > 0",
			);

			// Deckless carrier ("None") does not subtract baseHeight even in Total mode
			metricsIso.setCarrier("None");
			await nextUIUpdate();
			const decklessSnap = metricsIso.getStackSnapshot();
			assert.strictEqual(decklessSnap.baseHeight, 0);
			assert.strictEqual(decklessSnap.effectiveMaxLoadHeight, 1600);
			assert.strictEqual(decklessSnap.exceedsMaxHeight, false);

			// Carrier getCapacityVolume feeds snapshot.capacityVolume; explicit maxVolume overrides it
			metricsIso.resolveCarrierRenderer = () => ({
				hasDeck: false,
				getCapacityVolume: () => 900_000_000,
				renderIso() {},
				renderElevation() {},
				renderTop() {},
			});
			metricsIso.invalidate();
			assert.strictEqual(
				metricsIso.getStackSnapshot().capacityVolume,
				900_000_000,
				"carrier.getCapacityVolume() feeds capacityVolume",
			);
			metricsIso.setMaxVolume(500_000_000);
			assert.strictEqual(
				metricsIso.getStackSnapshot().capacityVolume,
				500_000_000,
				"explicit maxVolume overrides carrier.getCapacityVolume()",
			);
		} finally {
			metricsIso.destroy();
			metricsElev.destroy();
		}
	},
);

QUnit.test(
	"omitting optional limits/weights hides max-height guide & weight ARIA, and empty formatMaxHeightLabel suppresses the pill",
	async (assert) => {
		const simpleItems = (): StackItem[] => [
			new StackItem({ key: "S-1", x: 0, y: 0, z: 0, length: 600, width: 400, height: 300 }),
		];
		const simpleIso = new StackIsoView({ items: simpleItems() });
		simpleIso.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			const snap = simpleIso.getStackSnapshot();
			assert.notOk(
				simpleIso.buildItemAriaLabel(snap.boxes[0]).includes("kg"),
				"ARIA label omits weight when unset",
			);
			assert.strictEqual(
				simpleIso.getDomRef()!.querySelector(".ui5MiscUtilStackMaxHeight"),
				null,
				"no max-height guide rendered when maxHeight is unset",
			);

			// Overriding formatMaxHeightLabel to "" suppresses the pill while keeping the guide line
			const NoPillIso = StackIsoView.extend("test.NoPillIso", {
				renderer: {
					apiVersion: 4,
					formatMaxHeightLabel: () => "",
				},
			}) as unknown as typeof StackIsoView;
			const noPillView = new NoPillIso({ maxHeight: 1000, items: simpleItems() });
			noPillView.placeAt("qunit-fixture");
			await nextUIUpdate();
			try {
				assert.ok(
					noPillView.getDomRef()!.querySelector(".ui5MiscUtilStackMaxHeight__frame"),
					"height guide frame still renders when pill label is empty",
				);
				assert.strictEqual(
					noPillView.getDomRef()!.querySelector(".ui5MiscUtilStackMaxHeight__pill"),
					null,
					"empty formatMaxHeightLabel suppresses pill rectangle",
				);
			} finally {
				noPillView.destroy();
			}
		} finally {
			simpleIso.destroy();
		}
	},
);

QUnit.test(
	"custom shape capability flags control label occlusion and on-surface contrast styling",
	async (assert) => {
		const shapeName = "TestTranslucentPanel";
		const panelShape: StackShapeRenderer = {
			occludesLabels: false,
			labelOnSurface: true,
			skipGap: true,
			renderIso(rm, ctx) {
				const p = ctx.projection.project(
					ctx.oriented.rx,
					ctx.oriented.ry,
					ctx.oriented.box.z,
				);
				rm.openStart("rect")
					.class("ui5MiscUtilStackItem__sheetTop")
					.attr("x", p.x.toFixed(1))
					.attr("y", p.y.toFixed(1))
					.attr("width", "10")
					.attr("height", "10")
					.openEnd()
					.close("rect");
			},
			renderElevation(rm, ctx) {
				rm.openStart("rect")
					.class("ui5MiscUtilStackItem__sheetTop")
					.attr("x", ctx.x.toFixed(1))
					.attr("y", ctx.y.toFixed(1))
					.attr("width", ctx.width.toFixed(1))
					.attr("height", ctx.height.toFixed(1))
					.openEnd()
					.close("rect");
			},
			renderTop(rm, ctx) {
				rm.openStart("rect")
					.class("ui5MiscUtilStackItem__sheetTop")
					.attr("x", ctx.x.toFixed(1))
					.attr("y", ctx.y.toFixed(1))
					.attr("width", ctx.width.toFixed(1))
					.attr("height", ctx.height.toFixed(1))
					.openEnd()
					.close("rect");
			},
		};
		registerStackShape(shapeName, panelShape);

		const makeItems = (): StackItem[] => [
			new StackItem({
				key: "REAR",
				title: "Rear",
				x: 0,
				y: 0,
				z: 0,
				length: 600,
				width: 400,
				height: 400,
				layer: 1,
				shape: "Box",
			}),
			new StackItem({
				key: "PANEL",
				title: "Panel",
				subtitle: "Clear",
				x: 0,
				y: 400,
				z: 0,
				length: 600,
				width: 400,
				height: 400,
				layer: 1,
				shape: shapeName,
			}),
		];
		const customIso = new StackIsoView({ showLabels: "Auto", items: makeItems() });
		const customElev = new StackElevationView({ showLabels: "Auto", items: makeItems() });
		const customLayer = new StackLayerView({ showLabels: "Always", items: makeItems() });
		for (const v of [customIso, customElev, customLayer]) v.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			// labelOnSurface: true applies --onSurface in all 3 views
			for (const v of [customIso, customElev, customLayer]) {
				const label = v
					.getDomRef()!
					.querySelector('[data-stackvis-key="PANEL"] .ui5MiscUtilStackItem__label');
				assert.ok(
					label?.classList.contains("ui5MiscUtilStackItem__label--onSurface"),
					`${v.getMetadata().getName()} applies --onSurface for labelOnSurface=true`,
				);
			}
			// occludesLabels: false keeps rear item label visible in elevation view
			const rearElevLabel = customElev
				.getDomRef()!
				.querySelector('[data-stackvis-key="REAR"] .ui5MiscUtilStackItem__label');
			assert.ok(
				rearElevLabel,
				"elevation view keeps REAR label visible behind occludesLabels=false shape",
			);
		} finally {
			for (const v of [customIso, customElev, customLayer]) v.destroy();
			unregisterStackShape(shapeName);
		}
	},
);

QUnit.test(
	"elevation bands use roving tabindex and update it on keyboard navigation",
	async (assert) => {
		model.setProperty("/activeLayer", 0);
		await nextUIUpdate();

		const dom = elev.getDomRef()!;
		const bands = Array.from(dom.querySelectorAll("[data-stackvis-band-layer]"));
		assert.strictEqual(bands.length, 2);
		assert.strictEqual(
			bands.filter((b) => b.getAttribute("tabindex") === "0").length,
			1,
			"exactly one band is a tab stop when activeLayer === 0",
		);
		assert.strictEqual(bands[0].getAttribute("tabindex"), "0", "first band is tab stop");
		assert.strictEqual(bands[1].getAttribute("tabindex"), "-1", "second band is -1");

		elev.onsapup({
			target: bands[0],
			preventDefault() {},
		} as unknown as jQuery.Event);
		assert.strictEqual(bands[0].getAttribute("tabindex"), "-1", "old band updated to -1");
		assert.strictEqual(bands[1].getAttribute("tabindex"), "0", "target band updated to 0");

		elev.applyFocusInfo({ bandId: bands[0].id, preventScroll: true });
		assert.strictEqual(
			bands[0].getAttribute("tabindex"),
			"0",
			"applyFocusInfo syncs restored band tabindex to 0",
		);
		assert.strictEqual(
			bands[1].getAttribute("tabindex"),
			"-1",
			"applyFocusInfo syncs sibling band tabindex to -1",
		);
	},
);

QUnit.test("Alt+Space modifier chord and repeated Enter do not activate items", async (assert) => {
	await nextUIUpdate();
	let pressed = 0;
	iso.attachItemPress(() => {
		pressed++;
	});
	const c101 = iso.getDomRef()!.querySelector('[data-stackvis-key="C-101"]') as Element;

	let prevented = false;
	iso.onsapspacemodifiers({
		target: c101,
		altKey: true,
		preventDefault() {
			prevented = true;
		},
		originalEvent: new KeyboardEvent("keydown", { key: " ", altKey: true }),
	} as unknown as jQuery.Event);
	assert.strictEqual(pressed, 0, "Alt+Space does not activate item");
	assert.strictEqual(prevented, false, "Alt+Space does not preventDefault system chord");

	iso.onsapenter({
		target: c101,
		preventDefault() {},
		originalEvent: new KeyboardEvent("keydown", { key: "Enter", repeat: true }),
	} as unknown as jQuery.Event);
	assert.strictEqual(pressed, 0, "auto-repeated Enter does not activate item");
});

QUnit.test(
	"StackElevationView insets only fully-covered back-row items behind opaque shapes",
	async (assert) => {
		const insetElev = new StackElevationView({
			baseLength: 1600,
			baseWidth: 800,
			items: [
				new StackItem({
					key: "BACK_FULL",
					x: 0,
					y: 0,
					z: 0,
					length: 400,
					width: 400,
					height: 400,
					layer: 1,
				}),
				new StackItem({
					key: "FRONT_FULL",
					x: 0,
					y: 400,
					z: 0,
					length: 400,
					width: 400,
					height: 400,
					layer: 1,
				}),
				new StackItem({
					key: "BACK_PARTIAL",
					x: 400,
					y: 0,
					z: 0,
					length: 800,
					width: 400,
					height: 400,
					layer: 1,
				}),
				new StackItem({
					key: "FRONT_PARTIAL",
					x: 400,
					y: 400,
					z: 0,
					length: 400,
					width: 400,
					height: 400,
					layer: 1,
				}),
				new StackItem({
					key: "BACK_SHEET",
					x: 1200,
					y: 0,
					z: 0,
					length: 400,
					width: 400,
					height: 400,
					layer: 1,
				}),
				new StackItem({
					key: "FRONT_SHEET",
					x: 1200,
					y: 400,
					z: 0,
					length: 400,
					width: 400,
					height: 400,
					layer: 1,
					shape: "Sheet",
				}),
			],
		});
		insetElev.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			const dom = insetElev.getDomRef()!;
			const rectOf = (key: string) => {
				const r = dom.querySelector(
					`[data-stackvis-key="${key}"] .ui5MiscUtilStackItem__faceTop`,
				)!;
				return {
					x: Number(r.getAttribute("x")),
					w: Number(r.getAttribute("width")),
					h: Number(r.getAttribute("height")),
				};
			};
			const backFull = rectOf("BACK_FULL");
			const frontFull = rectOf("FRONT_FULL");
			assert.ok(
				backFull.x > frontFull.x,
				"fully-covered back-row item is inset horizontally",
			);
			assert.ok(backFull.w < frontFull.w, "fully-covered back-row width is inset");
			assert.ok(backFull.h < frontFull.h, "fully-covered back-row height is inset");

			const backPartialEl = dom.querySelector('[data-stackvis-key="BACK_PARTIAL"]')!;
			const backPartial = rectOf("BACK_PARTIAL");
			const frontPartial = rectOf("FRONT_PARTIAL");
			assert.ok(
				backPartialEl.classList.contains("ui5MiscUtilStackItem--backRow"),
				"partially-covered item still gets --backRow",
			);
			assert.ok(
				Math.abs(backPartial.x - frontPartial.x) < 0.2,
				"partially-covered item is NOT inset horizontally",
			);

			assert.notOk(
				dom
					.querySelector('[data-stackvis-key="BACK_SHEET"]')!
					.classList.contains("ui5MiscUtilStackItem--backRow"),
				"item behind translucent Sheet is not treated as backRow",
			);
		} finally {
			insetElev.destroy();
		}
	},
);

QUnit.test(
	"clientToSvg works on StackIsoView and StackLayerView, and shell preserves external ariaLabelledBy without header",
	async (assert) => {
		const extIso = new StackIsoView({
			ariaLabelledBy: ["external-heading-id"],
			items: [
				new StackItem({
					key: "A",
					x: 0,
					y: 0,
					z: 0,
					length: 400,
					width: 400,
					height: 300,
					layer: 1,
				}),
			],
		});
		extIso.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			const shell = extIso.getDomRef("shell")!;
			assert.strictEqual(
				shell.getAttribute("aria-labelledby"),
				"external-heading-id",
				"shell preserves external ariaLabelledBy when internal title/subtitle are empty",
			);

			const isoRect = extIso.getDomRef("svg")!.getBoundingClientRect();
			const isoPt = extIso.clientToSvg(
				isoRect.left + isoRect.width / 2,
				isoRect.top + isoRect.height / 2,
			);
			assert.ok(
				isoPt && Number.isFinite(isoPt.x) && Number.isFinite(isoPt.y),
				"iso clientToSvg returns finite point",
			);
			assert.strictEqual(
				extIso.clientToSvg(Number.NaN, 10),
				null,
				"non-finite clientX returns null",
			);

			const layerRect = layer.getDomRef("svg")!.getBoundingClientRect();
			const layerPt = layer.clientToSvg(
				layerRect.left + layerRect.width / 2,
				layerRect.top + layerRect.height / 2,
			);
			assert.ok(
				layerPt && Number.isFinite(layerPt.x) && Number.isFinite(layerPt.y),
				"layer clientToSvg returns finite point",
			);
		} finally {
			extIso.destroy();
		}
	},
);

QUnit.test(
	"CSS regression: ancestor --ui5MiscUtilStackItem-* custom properties inherit without shadowing in dark theme",
	async (assert) => {
		const prevTheme = Theming.getTheme();
		const waitForTheme = (themeName: string) =>
			new Promise<void>((resolve) => {
				if (Theming.getTheme() === themeName) {
					resolve();
					return;
				}
				const onApplied = (ev: { theme: string }) => {
					if (ev.theme === themeName) {
						Theming.detachApplied(onApplied);
						resolve();
					}
				};
				Theming.attachApplied(onApplied);
				Theming.setTheme(themeName);
			});

		const fixture = document.getElementById("qunit-fixture")!;
		let sheetIso: StackIsoView | undefined;
		try {
			fixture.style.setProperty("--ui5MiscUtilStackItem-sheetFillOpacity", "0.42");
			fixture.style.setProperty(
				"--ui5MiscUtilStackItem-labelShadow",
				"rgb(1, 2, 3) 1px 2px 3px",
			);
			sheetIso = new StackIsoView({
				items: [
					new StackItem({
						key: "SHEET-1",
						title: "Slip Sheet",
						shape: "Sheet",
						x: 0,
						y: 0,
						z: 0,
						length: 800,
						width: 600,
						height: 10,
						layer: 1,
					}),
					new StackItem({
						key: "BOX-1",
						title: "Carton",
						shape: "Box",
						x: 0,
						y: 0,
						z: 10,
						length: 400,
						width: 400,
						height: 300,
						layer: 2,
					}),
				],
			});
			sheetIso.placeAt("qunit-fixture");
			await nextUIUpdate();

			await waitForTheme("sap_horizon_dark");
			const dom = sheetIso.getDomRef()!;
			const sheetTop = dom.querySelector(".ui5MiscUtilStackItem__sheetTop") as SVGElement;
			const boxLabel = dom.querySelector(
				'[data-stackvis-key="BOX-1"] .ui5MiscUtilStackItem__label',
			) as SVGElement;
			assert.strictEqual(
				Number.parseFloat(window.getComputedStyle(sheetTop).fillOpacity).toFixed(2),
				"0.42",
				"ancestor --ui5MiscUtilStackItem-sheetFillOpacity inherits cleanly in sap_horizon_dark",
			);
			assert.ok(
				window.getComputedStyle(boxLabel).textShadow.includes("1px 2px 3px"),
				"ancestor --ui5MiscUtilStackItem-labelShadow inherits cleanly in sap_horizon_dark",
			);
		} finally {
			sheetIso?.destroy();
			fixture.style.removeProperty("--ui5MiscUtilStackItem-sheetFillOpacity");
			fixture.style.removeProperty("--ui5MiscUtilStackItem-labelShadow");
			await waitForTheme(prevTheme);
		}
	},
);

QUnit.test(
	"StackLayerView renders all co-elevated support layers in the underlay",
	async (assert) => {
		const view = new StackLayerView({
			activeLayer: 4,
			showUnderlay: true,
			items: [
				new StackItem({
					key: "L2",
					x: 0,
					y: 0,
					z: 100,
					length: 300,
					width: 300,
					height: 100,
					layer: 2,
				}),
				new StackItem({
					key: "L3",
					x: 400,
					y: 0,
					z: 100,
					length: 300,
					width: 300,
					height: 100,
					layer: 3,
				}),
				new StackItem({
					key: "L4",
					x: 0,
					y: 0,
					z: 200,
					length: 700,
					width: 300,
					height: 100,
					layer: 4,
				}),
			],
		});
		try {
			view.placeAt("qunit-fixture");
			await nextUIUpdate();
			const underlays = view
				.getDomRef()!
				.querySelectorAll(".ui5MiscUtilStackLayer__underlay > *");
			assert.strictEqual(
				underlays.length,
				2,
				"both co-elevated support layers (layers 2 and 3 at z=100) render in underlay",
			);
		} finally {
			view.destroy();
		}
	},
);
