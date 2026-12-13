import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import VBox from "sap/m/VBox";
import Barcode from "ui5/misc/util/barcode/Barcode";
import ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import CellGrid from "ui5/misc/util/spatial/cellgrid/CellGrid";
import CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import BasicCellGrid from "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid";
import BasicCellGridItem from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";
import DynamicGrid from "ui5/misc/util/spatial/dynamicgrid/DynamicGrid";
import DynamicGridItem from "ui5/misc/util/spatial/dynamicgrid/DynamicGridItem";
import CompartmentGrid from "ui5/misc/util/spatial/compartmentgrid/CompartmentGrid";
import CompartmentGridItem from "ui5/misc/util/spatial/compartmentgrid/CompartmentGridItem";

QUnit.module("Keyboard activation");
QUnit.test("a held key activates once and a fresh press still works", async (assert) => {
	const barcode = new Barcode({ value: "A", enlargeable: false });
	const scanner = new ScannerInput({ value: "ABC" });
	const grid = new CellGrid({ items: [new CellGridItem({ key: "A", column: 1, row: 1 })] });
	const basic = new BasicCellGrid({
		items: [new BasicCellGridItem({ key: "A", column: 1, row: 1 })],
	});
	const dynamic = new DynamicGrid({ items: [new DynamicGridItem({ key: "A" })] });
	const compartments = new CompartmentGrid({
		selectionEnabled: true,
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	const controls = [barcode, scanner, grid, basic, dynamic, compartments];
	const parent = new VBox({ items: controls });
	let unhandled = 0;
	parent.addEventDelegate({
		onsapspace(event: { isMarked(): boolean }) {
			if (!event.isMarked()) unhandled++;
		},
		onsapenter(event: { isMarked(): boolean }) {
			if (!event.isMarked()) unhandled++;
		},
	});
	try {
		parent.placeAt("qunit-fixture");
		let count = 0;
		const record = () => {
			count++;
		};
		barcode.attachPress(record);
		scanner.attachSubmit(record);
		grid.attachPress(record);
		basic.attachPress(record);
		dynamic.attachItemPress(record);
		compartments.attachItemPress(record);
		await nextUIUpdate();
		for (const control of controls) {
			const label = control.getMetadata().getName();
			const target =
				control === scanner
					? scanner.getFocusDomRef()
					: control === barcode
						? barcode.getDomRef()
						: control
								.getDomRef()
								?.querySelector<HTMLElement>(
									"[data-cellgrid-key], [data-basiccellgrid-key], [data-grid-key], [data-compartmentgrid-key]",
								);
			assert.ok(target, label);
			if (!target) continue;
			for (const key of control === scanner ? ["Enter"] : ["Enter", " "]) {
				count = 0;
				const send = (repeat: boolean) =>
					target.dispatchEvent(
						new KeyboardEvent("keydown", {
							bubbles: true,
							cancelable: true,
							key,
							repeat,
						}),
					);
				unhandled = 0;
				send(false);
				const allowed = send(true);
				if (control !== scanner && control !== barcode)
					assert.strictEqual(
						unhandled,
						0,
						label + " marks both events for the parent, key " + key,
					);
				assert.strictEqual(count, 1, label + " fires once on held " + key);
				if (key === " ") assert.notOk(allowed, "repeat cannot scroll");
				if (control === compartments)
					assert.strictEqual(compartments.getSelectedKey(), "A");
				target.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
				send(false);
				assert.strictEqual(count, 2, label + " accepts a new key press");
			}
		}
	} finally {
		parent.destroy();
	}
});

QUnit.test(
	"active grid gestures consume Enter and reserve rotation during resize",
	async (assert) => {
		const grid = new CellGrid({
			dragDropEnabled: true,
			resizeEnabled: true,
			rotateEnabled: true,
			items: [new CellGridItem({ key: "A", column: 1, row: 1 })],
		});
		const basic = new BasicCellGrid({
			dragDropEnabled: true,
			items: [new BasicCellGridItem({ key: "B", column: 1, row: 1 })],
		});
		const parent = new VBox({ items: [grid, basic] });
		let rotations = 0;
		let drags = 0;
		const unmarked: string[] = [];
		const record = (event: { isMarked(): boolean; type: string }) => {
			if (!event.isMarked()) unmarked.push(event.type);
		};
		parent.addEventDelegate({
			onsapenter: record,
			onsapspacemodifiers: record,
			onkeydown(event: { key: string }) {
				if (event.key === "r") rotations++;
			},
		});
		for (const control of [grid, basic]) {
			control.attachDragStart(() => {
				drags++;
			});
			control.addEventDelegate({ onsapenter: record });
		}
		try {
			parent.placeAt("qunit-fixture");
			await nextUIUpdate();
			for (const control of [basic, grid]) {
				const cell = control.getItems()[0].getDomRef() as HTMLElement;
				cell.focus();
				const send = (key: string, repeat = false, shiftKey = false) =>
					cell.dispatchEvent(
						new KeyboardEvent("keydown", {
							key,
							repeat,
							shiftKey,
							bubbles: true,
							cancelable: true,
						}),
					);
				send(" ");
				send("Enter");
				send("Enter", true);
				assert.deepEqual(
					unmarked.splice(0),
					[],
					control.getMetadata().getName() + " owns Enter during drag",
				);
				send("Escape");
				if (control === grid) {
					send(" ", false, true);
					send(" ", true, true);
					send("Enter");
					send("Enter", true);
					assert.deepEqual(unmarked, [], "resize owns Shift+Space and Enter");
					assert.notOk(send("r"), "resize suppresses rotation");
					assert.strictEqual(rotations, 0, "rotation cannot escape to parent");
					assert.strictEqual(
						grid.getItems()[0].getRotation(),
						0,
						"resize remains active",
					);
				}
			}
			assert.strictEqual(drags, 2, "both grids entered drag");
		} finally {
			parent.destroy();
		}
	},
);
