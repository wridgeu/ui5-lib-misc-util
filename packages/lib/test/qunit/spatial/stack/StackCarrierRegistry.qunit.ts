import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import Log from "sap/base/Log";
import type RenderManager from "sap/ui/core/RenderManager";
import StackElevationView from "ui5/misc/util/spatial/stack/StackElevationView";
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import StackItem from "ui5/misc/util/spatial/stack/StackItem";
import StackLayerView from "ui5/misc/util/spatial/stack/StackLayerView";
import type StackCarrier from "ui5/misc/util/spatial/stack/StackCarrier";
import {
	getStackCarrier,
	listStackCarriers,
	registerStackCarrier,
	resetStackCarriers,
	unregisterStackCarrier,
	type StackCarrierRenderer,
} from "ui5/misc/util/spatial/stack/StackCarrierRegistry";

type StackView = StackIsoView | StackElevationView | StackLayerView;

/** Polyline helper: one vertical marker from z = 0 to z = top at the far corner. */
function marker(rm: RenderManager, cls: string, pts: { x: number; y: number }[]): void {
	rm.openStart("polyline")
		.class(cls)
		.attr("points", pts.map((p) => `${p.x},${p.y}`).join(" "))
		.openEnd()
		.close("polyline");
}

/** Test carrier: walls of `wallHeight`; every method draws a tagged marker. */
function createWalledCarrier(wallHeight: number): StackCarrierRenderer {
	return {
		getWallHeight: () => wallHeight,
		renderIso(rm, ctx) {
			const p = ctx.projection;
			marker(rm, "testCarrierIsoBack", [p.project(0, 0, 0), p.project(0, 0, ctx.wallHeight)]);
		},
		renderIsoFront(rm, ctx) {
			const p = ctx.projection;
			marker(rm, "testCarrierIsoFront", [
				p.project(ctx.length, ctx.width, 0),
				p.project(ctx.length, ctx.width, ctx.wallHeight),
			]);
		},
		renderElevation(rm, ctx) {
			const x = ctx.layout.toX(0);
			marker(rm, "testCarrierElevBack", [
				{ x, y: ctx.layout.toY(0) },
				{ x, y: ctx.layout.toY(ctx.wallHeight) },
			]);
		},
		renderElevationFront(rm) {
			marker(rm, "testCarrierElevFront", [
				{ x: 0, y: 0 },
				{ x: 1, y: 1 },
			]);
		},
		renderTop(rm) {
			marker(rm, "testCarrierTopBack", [
				{ x: 0, y: 0 },
				{ x: 1, y: 1 },
			]);
		},
		renderTopFront(rm) {
			marker(rm, "testCarrierTopFront", [
				{ x: 0, y: 0 },
				{ x: 1, y: 1 },
			]);
		},
	};
}

function createItem(): StackItem {
	return new StackItem({ key: "A", x: 0, y: 0, z: 0, length: 600, width: 400, height: 300 });
}

/** Ordered list of the SVG root's child groups, by their identifying class. */
function svgGroupOrder(view: StackView): string[] {
	const svg = view.getDomRef()!.querySelector("svg")!;
	return Array.from(svg.children).map((el) => el.getAttribute("class") ?? el.tagName);
}

function topYOf(view: StackView, cls: string): number {
	const points = view.getDomRef()!.querySelector(`.${cls}`)!.getAttribute("points")!;
	return Math.min(...points.split(" ").map((p) => Number(p.split(",")[1])));
}

const views: StackView[] = [];

function place<T extends StackView>(view: T): T {
	view.addItem(createItem());
	view.placeAt("qunit-fixture");
	views.push(view);
	return view;
}

QUnit.module("spatial/stack/StackCarrierRegistry", {
	afterEach() {
		resetStackCarriers();
		for (const v of views.splice(0)) v.destroy();
	},
});

QUnit.test(
	"supports custom registration, whitespace guard, name trimming, Pallet fallback, and reversible built-in override",
	(assert) => {
		const custom = createWalledCarrier(100);
		const originalPallet = getStackCarrier("Pallet");
		assert.deepEqual(listStackCarriers(), ["Pallet", "Platform", "None"], "built-ins listed");
		assert.strictEqual(
			unregisterStackCarrier("Pallet"),
			false,
			"unmodified built-in returns false",
		);

		registerStackCarrier("   ", custom);
		assert.strictEqual(listStackCarriers().length, 3, "whitespace-only name is ignored");

		registerStackCarrier(" RollCage ", custom);
		assert.strictEqual(getStackCarrier("RollCage"), custom, "name is trimmed");
		assert.strictEqual(unregisterStackCarrier(" RollCage "), true);

		const warn = sinon.spy(Log, "warning");
		assert.strictEqual(
			getStackCarrier("RollCage"),
			originalPallet,
			"unknown falls back to Pallet",
		);
		assert.ok(
			warn.calledWithMatch(sinon.match(/unknown carrier "RollCage"/)),
			"fallback logs a warning",
		);
		warn.restore();

		registerStackCarrier("Pallet", custom);
		assert.strictEqual(
			getStackCarrier("Unknown"),
			custom,
			"fallback honours overridden Pallet",
		);
		assert.strictEqual(unregisterStackCarrier("Pallet"), true);
		assert.strictEqual(getStackCarrier("Pallet"), originalPallet, "built-in restored");
	},
);

QUnit.test(
	"all three views draw the carrier back before the items and the front after them, in aria-hidden groups",
	async (assert) => {
		registerStackCarrier("Walled", createWalledCarrier(500));
		const iso = place(new StackIsoView({ carrier: "Walled" }));
		const elev = place(new StackElevationView({ carrier: "Walled" }));
		const layer = place(new StackLayerView({ carrier: "Walled" }));
		await nextUIUpdate();

		for (const [view, back, front] of [
			[iso, "testCarrierIsoBack", "testCarrierIsoFront"],
			[elev, "testCarrierElevBack", "testCarrierElevFront"],
			[layer, "testCarrierTopBack", "testCarrierTopFront"],
		] as const) {
			const name = view.getMetadata().getName();
			const order = svgGroupOrder(view);
			const backIdx = order.findIndex((c) => c.includes("ui5MiscUtilStackCarrier--back"));
			const itemsIdx = order.findIndex((c) => c.includes("ui5MiscUtilStackView__items"));
			const frontIdx = order.findIndex((c) => c.includes("ui5MiscUtilStackCarrier--front"));
			assert.ok(backIdx >= 0 && backIdx < itemsIdx, `${name}: back group precedes items`);
			assert.ok(frontIdx > itemsIdx, `${name}: front group follows items`);

			const dom = view.getDomRef()!;
			const backGroup = dom.querySelector(".ui5MiscUtilStackCarrier--back")!;
			const frontGroup = dom.querySelector(".ui5MiscUtilStackCarrier--front")!;
			assert.ok(backGroup.querySelector(`.${back}`), `${name}: back method rendered`);
			assert.ok(frontGroup.querySelector(`.${front}`), `${name}: front method rendered`);
			for (const g of [backGroup, frontGroup]) {
				assert.strictEqual(g.getAttribute("aria-hidden"), "true", `${name}: aria-hidden`);
				assert.strictEqual(
					g.getAttribute("data-carrier"),
					"Walled",
					`${name}: data-carrier`,
				);
			}
			assert.strictEqual(
				frontGroup.getAttribute("opacity"),
				"0.35",
				`${name}: default front opacity`,
			);
		}
	},
);

QUnit.test(
	"carrierFrontOpacity is clamped to [0, 1] and built-ins render no front group",
	async (assert) => {
		registerStackCarrier("Walled", createWalledCarrier(500));
		const iso = place(new StackIsoView({ carrier: "Walled", carrierFrontOpacity: 3 }));
		await nextUIUpdate();
		const front = (): Element =>
			iso.getDomRef()!.querySelector(".ui5MiscUtilStackCarrier--front")!;
		assert.strictEqual(front().getAttribute("opacity"), "1", "values above 1 clamp to 1");

		iso.setCarrierFrontOpacity(-2);
		await nextUIUpdate();
		assert.strictEqual(front().getAttribute("opacity"), "0", "values below 0 clamp to 0");

		iso.setCarrier("Pallet");
		await nextUIUpdate();
		const dom = iso.getDomRef()!;
		assert.ok(
			dom.querySelector(".ui5MiscUtilStackCarrier--back .ui5MiscUtilStackBase__top"),
			"Pallet deck drawn",
		);
		assert.notOk(
			dom.querySelector(".ui5MiscUtilStackCarrier--front"),
			"no front group without a front method",
		);
	},
);

QUnit.test("a snapshot follows replacement and removal of the named carrier", (assert) => {
	registerStackCarrier("Custom", createWalledCarrier(100));
	const iso = new StackIsoView({
		carrier: "Custom",
		baseHeight: 50,
		maxHeight: 300,
		maxHeightMode: "Total",
	});
	views.push(iso);
	const first = iso.getStackSnapshot();
	assert.strictEqual(first.effectiveMaxLoadHeight, 250);
	assert.strictEqual(iso.getStackSnapshot(), first, "unchanged carrier reuses the snapshot");
	registerStackCarrier("Custom", { ...createWalledCarrier(0), hasDeck: false });
	assert.strictEqual(iso.getStackSnapshot().effectiveMaxLoadHeight, 300, "deckless replacement");
	unregisterStackCarrier("Custom");
	assert.strictEqual(iso.getStackSnapshot().effectiveMaxLoadHeight, 250, "built-in fallback");
});

QUnit.test(
	"hasDeck: false zeroes the deck, and resolveCarrierRenderer overrides the registry per instance",
	(assert) => {
		const deckless: StackCarrierRenderer = { ...createWalledCarrier(0), hasDeck: false };
		registerStackCarrier("Deckless", deckless);
		const iso = new StackIsoView({ carrier: "Deckless", baseHeight: 144 });
		views.push(iso);
		assert.strictEqual(iso.getBaseDepth(), 0, "deckless carrier ignores baseHeight");
		iso.setOrientation("Right");
		assert.deepEqual(
			iso.getCarrierGeometry().orient(0, 0),
			{ x: iso.getBaseWidth(), y: 0 },
			"geometry.orient maps carrier-frame points into the rotated frame",
		);
		iso.setCarrier("Platform");
		assert.strictEqual(iso.getBaseDepth(), 144, "Platform keeps baseHeight");

		const local = createWalledCarrier(777);
		const Scoped = StackIsoView.extend("test.stackvis.ScopedCarrierIsoView", {
			metadata: {},
			renderer: { apiVersion: 4 },
			resolveCarrierRenderer(): StackCarrierRenderer {
				return local;
			},
		}) as typeof StackIsoView;
		const scoped = new Scoped({ carrier: "NotRegistered" as StackCarrier });
		views.push(scoped);
		assert.strictEqual(
			scoped.getCarrierWallHeight(),
			777,
			"instance override wins over the registry",
		);
	},
);

QUnit.test(
	"auto-fit includes the carrier wall height, so a tall carrier is not clipped when showMaxHeight is false",
	async (assert) => {
		// Load is 300 tall; walls are 10x that. Without the fit fix the wall top leaves the viewBox.
		registerStackCarrier("Tall", createWalledCarrier(3000));
		const iso = place(new StackIsoView({ carrier: "Tall", showMaxHeight: false }));
		const elev = place(new StackElevationView({ carrier: "Tall", showMaxHeight: false }));
		await nextUIUpdate();

		assert.ok(topYOf(iso, "testCarrierIsoBack") >= 0, "iso: wall top inside the viewBox");
		assert.ok(
			topYOf(elev, "testCarrierElevBack") >= 0,
			"elevation: wall top inside the viewBox",
		);
	},
);

QUnit.test(
	"empty carrier resolves silently to Pallet and unknown carrier warns once per render",
	async (assert) => {
		const warn = sinon.spy(Log, "warning");
		const iso = place(new StackIsoView({ carrier: "" as StackCarrier }));
		await nextUIUpdate();
		assert.strictEqual(warn.callCount, 0, "empty carrier logs no warning");
		assert.strictEqual(
			iso
				.getDomRef()!
				.querySelector(".ui5MiscUtilStackCarrier--back")!
				.getAttribute("data-carrier"),
			"Pallet",
			"empty carrier normalizes data-carrier to Pallet",
		);

		const elev = place(new StackElevationView({ carrier: "NoSuchCarrier" as StackCarrier }));
		await nextUIUpdate();
		assert.strictEqual(warn.callCount, 1, "unknown carrier logs a single warning per render");
		warn.restore();
		assert.ok(elev.getDomRef(), "elevation rendered cleanly with fallback");
	},
);
