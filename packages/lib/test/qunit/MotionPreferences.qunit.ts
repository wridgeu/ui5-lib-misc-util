import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";

QUnit.module("UI5 animation modes");

QUnit.test(
	"minimal and none suppress component transitions independently of the legacy flag",
	async (assert) => {
		const html = document.documentElement;
		const previous = {
			animation: html.dataset.sapUiAnimation,
			mode: html.dataset.sapUiAnimationMode,
		};
		const fixture = document.getElementById("qunit-fixture")!;
		// Reproduce the rendered CSS hooks without starting live drag or confirmation gestures.
		const probes = [
			["ui5MiscUtilCellGrid", "ui5MiscUtilCellGridCell"],
			["ui5MiscUtilBasicCellGrid", "ui5MiscUtilBasicCellGridCell"],
			["ui5MiscUtilConfirmAction--snapping", "ui5MiscUtilConfirmActionThumb"],
			[
				"ui5MiscUtilConfirmAction--hold-circlefill ui5MiscUtilConfirmAction--snapping",
				"ui5MiscUtilConfirmActionFill",
			],
			[
				"ui5MiscUtilConfirmAction--mode-slide ui5MiscUtilConfirmAction--threshold",
				"ui5MiscUtilConfirmActionFill",
			],
			["ui5MiscUtilStackView", "ui5MiscUtilStackItem--backRow"],
			["ui5MiscUtilBarcode", "ui5MiscUtilBarcode--interactive"],
		].map(([container, target]) => {
			const parent = document.createElement("div");
			parent.className = container;
			const child = document.createElement("div");
			child.className = target;
			parent.append(child);
			fixture.append(parent);
			return child;
		});
		try {
			await nextUIUpdate();
			html.dataset.sapUiAnimation = "on";
			html.dataset.sapUiAnimationMode = "full";
			for (const probe of probes) {
				assert.notStrictEqual(
					getComputedStyle(probe).transitionDuration,
					"0s",
					probe.className + " has a non-zero baseline transition in full mode",
				);
			}
			for (const mode of ["minimal", "none"]) {
				html.dataset.sapUiAnimationMode = mode;
				for (const probe of probes) {
					assert.strictEqual(
						getComputedStyle(probe).transitionDuration,
						"0s",
						probe.className + " in " + mode,
					);
				}
			}
		} finally {
			if (previous.animation === undefined) delete html.dataset.sapUiAnimation;
			else html.dataset.sapUiAnimation = previous.animation;
			if (previous.mode === undefined) delete html.dataset.sapUiAnimationMode;
			else html.dataset.sapUiAnimationMode = previous.mode;
		}
	},
);
