import Stackvis from "demo/util/app/controller/Stackvis.controller";
import type Button from "sap/m/Button";
import type HBox from "sap/m/HBox";
import type SegmentedButton from "sap/m/SegmentedButton";
import type Select from "sap/m/Select";
import XMLView from "sap/ui/core/mvc/XMLView";
import type JSONModel from "sap/ui/model/json/JSONModel";
import ResourceModel from "sap/ui/model/resource/ResourceModel";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import { listStackShapes } from "ui5/misc/util/spatial/stack/StackShapeRegistry";

const EXPECTED_CYCLE = ["Front", "Right", "Back", "Left", "Front"] as const;

async function flushBindingAndRender(): Promise<void> {
	await new Promise((resolve) => setTimeout(resolve, 0));
	await nextUIUpdate();
}

function rectsOverlap(a: DOMRect, b: DOMRect, pad = 0): boolean {
	if (a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) {
		return false;
	}
	return !(
		a.right - pad <= b.left ||
		b.right - pad <= a.left ||
		a.bottom - pad <= b.top ||
		b.bottom - pad <= a.top
	);
}

function assertSvgVisualInvariants(
	assert: Assert,
	rootDom: HTMLElement,
	contextLabel: string,
): void {
	const svgs = Array.from(rootDom.querySelectorAll<SVGSVGElement>(".ui5MiscUtilStackView__svg"));
	assert.ok(svgs.length >= 2, `${contextLabel}: both primary and elevation SVGs rendered`);

	for (const svg of svgs) {
		const svgRect = svg.getBoundingClientRect();
		const labels = Array.from(
			svg.querySelectorAll<SVGTextElement>(".ui5MiscUtilStackItem__label"),
		);

		// 1. Max-height pill must stay inside SVG bounds and never cover any item label
		const pill = svg.querySelector<SVGRectElement>(".ui5MiscUtilStackMaxHeight__pill");
		if (pill) {
			const pr = pill.getBoundingClientRect();
			assert.ok(
				pr.left >= svgRect.left - 2 &&
					pr.right <= svgRect.right + 2 &&
					pr.top >= svgRect.top - 2 &&
					pr.bottom <= svgRect.bottom + 2,
				`${contextLabel} (${svg.id}): Max-height pill stays inside SVG viewport`,
			);
			for (const lbl of labels) {
				assert.strictEqual(
					rectsOverlap(pr, lbl.getBoundingClientRect(), 0),
					false,
					`${contextLabel} (${svg.id}): Max-height pill does not overlap item label "${lbl.textContent}"`,
				);
			}
		}

		// 2. Layer stepper pills must never overlap one another
		const bandPills = Array.from(
			svg.querySelectorAll<SVGRectElement>(".ui5MiscUtilStackElevation__bandPill"),
		).map((el) => el.getBoundingClientRect());
		for (let i = 0; i < bandPills.length; i++) {
			for (let j = i + 1; j < bandPills.length; j++) {
				assert.strictEqual(
					rectsOverlap(bandPills[i], bandPills[j], 0),
					false,
					`${contextLabel} (${svg.id}): Layer pills ${i + 1} and ${j + 1} do not overlap`,
				);
			}
		}

		// 3. Visible item labels must not overlap one another
		for (let i = 0; i < labels.length; i++) {
			for (let j = i + 1; j < labels.length; j++) {
				assert.strictEqual(
					rectsOverlap(
						labels[i].getBoundingClientRect(),
						labels[j].getBoundingClientRect(),
						1,
					),
					false,
					`${contextLabel} (${svg.id}): Labels "${labels[i].textContent}" and "${labels[j].textContent}" do not overlap`,
				);
			}
		}

		// 4. Selected item must have a consistent, unbroken contour across all rendered faces
		const selected = svg.querySelector<SVGGElement>(".ui5MiscUtilStackItem--selected");
		if (selected) {
			const faces = Array.from(
				selected.querySelectorAll<SVGElement>(
					".ui5MiscUtilStackItem__faceTop, .ui5MiscUtilStackItem__faceLeft, .ui5MiscUtilStackItem__faceRight",
				),
			);
			if (faces.length > 1) {
				const contours = faces.map((face) => {
					const cs = getComputedStyle(face);
					return `${cs.stroke}|${cs.strokeWidth}|${cs.strokeDasharray}`;
				});
				assert.strictEqual(
					new Set(contours).size,
					1,
					`${contextLabel} (${svg.id}): Selected 3D item has consistent contour across all faces`,
				);
			}
		}
	}
}

async function mountStackvisView(): Promise<XMLView> {
	const view = await XMLView.create({ viewName: "demo.util.app.view.Stackvis" });
	view.setModel(new ResourceModel({ bundleName: "demo.util.app.i18n.i18n" }), "i18n");
	const fixture = document.getElementById("qunit-fixture") as HTMLElement;
	fixture.style.width = "1240px";
	fixture.style.height = "800px";
	view.placeAt("qunit-fixture");
	await flushBindingAndRender();
	return view;
}

async function runSequential<T>(
	items: readonly T[],
	fn: (item: T, index: number) => Promise<void>,
): Promise<void> {
	await items.reduce(
		(chain, item, index) => chain.then(() => fn(item, index)),
		Promise.resolve(),
	);
}

QUnit.module("Stackvis Demo - lifecycle");

QUnit.test(
	"translated metrics arriving after exit leave the destroyed stack alone",
	async function (this: sinon.SinonSandbox, assert) {
		const controller = new Stackvis("demo.util.app.controller.Stackvis");
		const internal = controller as unknown as {
			getResourceBundle(): Promise<unknown>;
			_updateMetrics(): void;
		};
		let destroyed = false;
		const setModel = this.stub();
		this.stub(controller, "getView").returns({
			setModel,
			isDestroyed: () => destroyed,
		} as never);
		this.stub(controller, "getOwnerComponent").returns({} as never);
		this.stub(internal, "getResourceBundle").resolves({});
		const metrics = this.stub(internal, "_updateMetrics");
		controller.onInit();
		assert.ok(setModel.calledBefore(metrics), "model installed before metrics");
		controller.onExit();
		destroyed = true;
		await Promise.resolve();
		assert.strictEqual(metrics.callCount, 1);
		controller.destroy();
	},
);

QUnit.module("Stackvis Demo - E2E Rotation, Scenarios, Legend & Visual Invariants");

QUnit.test(
	"rotates 360 degrees via Rotate 90 button across all scenarios with zero visual collisions",
	async function (assert: Assert) {
		const view = await mountStackvisView();
		try {
			const model = view.getModel("stack") as JSONModel;
			const rotateBtn = view.byId("stackvisRotateBtn") as Button;
			const scenarioSelect = view.byId("stackvisScenarioSelect") as Select;
			const rootDom = view.getDomRef() as HTMLElement;

			await runSequential(["euro", "mixed", "alerts"] as const, async (scenario) => {
				model.setProperty("/colorMode", scenario === "mixed" ? "category" : "state");
				model.setProperty("/orientation", "Front");
				scenarioSelect.setSelectedKey(scenario);
				scenarioSelect.fireChange({ selectedItem: scenarioSelect.getSelectedItem()! });
				await flushBindingAndRender();

				await runSequential([0, 1, 2, 3], async (step) => {
					const expected = EXPECTED_CYCLE[step];
					assert.strictEqual(
						model.getProperty("/orientation"),
						expected,
						`${scenario}: step ${step} orientation is ${expected}`,
					);
					assertSvgVisualInvariants(assert, rootDom, `${scenario}:${expected}`);

					// Click the real Rotate 90 button
					rotateBtn.firePress();
					await flushBindingAndRender();
				});

				assert.strictEqual(
					model.getProperty("/orientation"),
					"Front",
					`${scenario}: full 360-degree rotation returns to Front`,
				);
			});
		} finally {
			view.destroy();
			await nextUIUpdate();
		}
	},
);

QUnit.test(
	"switches Top 2D mode, steps layers, toggles legend, and cleans up custom shape on exit",
	async function (assert: Assert) {
		const view = await mountStackvisView();
		try {
			const model = view.getModel("stack") as JSONModel;
			const modeSeg = view.byId("stackvisModeSeg") as SegmentedButton;
			const colorSelect = view.byId("stackvisColorModeSelect") as Select;
			const allLayersBtn = view.byId("stackvisAllLayersBtn") as Button;
			const rotateBtn = view.byId("stackvisRotateBtn") as Button;
			const legendState = view.byId("stackvisLegendState") as HBox;
			const legendCategory = view.byId("stackvisLegendCategory") as HBox;
			const rootDom = view.getDomRef() as HTMLElement;

			assert.strictEqual(
				listStackShapes().includes("ShrinkBundle"),
				true,
				"Custom ShrinkBundle shape is registered while view is active",
			);

			// Switch to Top 2D mode -> auto-focuses layer 2 and shows underlay
			modeSeg.setSelectedKey("layer");
			modeSeg.fireSelectionChange({ item: modeSeg.getItems()[1] });
			await flushBindingAndRender();
			assert.strictEqual(model.getProperty("/activeLayer"), 2, "Top 2D auto-focuses layer 2");
			assert.strictEqual(
				model.getProperty("/lastEvent"),
				"activeLayer -> 2",
				"Last Event reports the automatic layer focus",
			);
			assertSvgVisualInvariants(assert, rootDom, "euro:Top2D:Front");

			// Rotate once in Top 2D mode and verify visual invariants
			rotateBtn.firePress();
			await flushBindingAndRender();
			assert.strictEqual(
				model.getProperty("/orientation"),
				"Right",
				"Top 2D rotates to Right",
			);
			assertSvgVisualInvariants(assert, rootDom, "euro:Top2D:Right");

			// Reset to All Layers via toolbar button
			allLayersBtn.firePress();
			await flushBindingAndRender();
			assert.strictEqual(
				model.getProperty("/activeLayer"),
				0,
				"All Layers button resets activeLayer",
			);

			// Legend switches dynamically with color mode
			assert.strictEqual(
				legendState.getVisible(),
				true,
				"State legend visible in state mode",
			);
			assert.strictEqual(
				legendCategory.getVisible(),
				false,
				"Category legend hidden in state mode",
			);

			colorSelect.setSelectedKey("category");
			colorSelect.fireChange({ selectedItem: colorSelect.getSelectedItem()! });
			await flushBindingAndRender();
			assert.strictEqual(
				legendState.getVisible(),
				false,
				"State legend hidden in category mode",
			);
			assert.strictEqual(
				legendCategory.getVisible(),
				true,
				"Category legend visible in category mode",
			);

			// Switch back to Iso 3D and set maxHeightMode to Total -> metrics and pill update cleanly
			modeSeg.setSelectedKey("iso");
			modeSeg.fireSelectionChange({ item: modeSeg.getItems()[0] });
			const heightModeSelect = view.byId("stackvisHeightModeSelect") as Select;
			heightModeSelect.setSelectedKey("Total");
			heightModeSelect.fireChange({ selectedItem: heightModeSelect.getSelectedItem()! });
			await flushBindingAndRender();
			assert.ok(
				String(model.getProperty("/metrics/heightText")).includes("total"),
				"Height KPI reflects Total reference",
			);
			assert.ok(
				String(model.getProperty("/metrics/volumeText")).includes("m³"),
				"Volume KPI formats used and capacity volume",
			);
			assert.ok(
				String(model.getProperty("/metrics/weightText")).includes("kg"),
				"Weight KPI formats net and gross weight",
			);
			assertSvgVisualInvariants(assert, rootDom, "euro:TotalMode");
		} finally {
			view.destroy();
			await nextUIUpdate();
		}

		assert.strictEqual(
			listStackShapes().includes("ShrinkBundle"),
			false,
			"Custom ShrinkBundle shape is unregistered cleanly on view exit",
		);
	},
);
