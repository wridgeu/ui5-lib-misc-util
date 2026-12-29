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
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import StackItem from "ui5/misc/util/spatial/stack/StackItem";

function sendKey(
	target: Element,
	key: string,
	{ type = "keydown", ...options }: KeyboardEventInit & { type?: "keydown" | "keyup" } = {},
): boolean {
	return target.dispatchEvent(
		new KeyboardEvent(type, { bubbles: true, cancelable: true, key, ...options }),
	);
}

QUnit.module("Keyboard activation");

QUnit.test("enabling grid shortcuts cannot claim a key already held", async (assert) => {
	const item = new CellGridItem({ key: "A", column: 1, row: 1 });
	const grid = new CellGrid({ items: [item], rotateEnabled: false, resizeEnabled: false });
	try {
		grid.placeAt("qunit-fixture");
		await nextUIUpdate();

		assert.ok(sendKey(item.getDomRef()!, "r"));
		assert.ok(sendKey(item.getDomRef()!, " ", { shiftKey: true }));
		grid.setRotateEnabled(true);
		grid.setResizeEnabled(true);
		await nextUIUpdate();
		for (const key of ["r", " "]) {
			const cell = item.getDomRef()!;
			const shiftKey = key === " ";
			assert.ok(
				sendKey(cell, key, { shiftKey, repeat: true }),
				"repeat remains unhandled for " + key,
			);
			sendKey(cell, key, { shiftKey, type: "keyup" });
			assert.notOk(sendKey(cell, key, { shiftKey }), "next press is handled for " + key);
			sendKey(cell, key, { shiftKey, type: "keyup" });
		}
	} finally {
		grid.destroy();
	}
});
QUnit.test(
	"activation ownership follows the original press through listener changes",
	async (assert) => {
		const barcode = new Barcode({ value: "A" });
		const scanner = new ScannerInput({ value: "A", editable: false });
		const parent = new VBox({ items: [barcode, scanner] });
		const marks: boolean[] = [];
		const record = (event: { isMarked(): boolean }) => {
			marks.push(event.isMarked());
		};
		parent.addEventDelegate({ onsapenter: record, onsapspace: record, onclick: record });
		const once = () => {
			barcode.detachPress(once);
		};
		try {
			parent.placeAt("qunit-fixture");
			await nextUIUpdate();

			for (const key of ["Enter", " "]) {
				const target = barcode.getDomRef()!;
				assert.ok(sendKey(target, key));
				barcode.attachPress(once);
				assert.ok(
					sendKey(target, key, { repeat: true }),
					"new listener cannot claim an existing hold",
				);
				sendKey(target, key, { type: "keyup" });
				assert.notOk(sendKey(target, key));
				assert.notOk(sendKey(target, key, { repeat: true }));
				sendKey(target, key, { type: "keyup" });
				assert.ok(sendKey(target, key, { repeat: true }));
			}
			barcode.attachPress(once);
			barcode.getDomRef()!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
			assert.deepEqual(marks, [
				false,
				false,
				true,
				true,
				false,
				false,
				false,
				true,
				true,
				false,
				true,
			]);
			marks.length = 0;
			const input = scanner.getFocusDomRef()!;
			sendKey(input, "Enter");
			assert.ok(sendKey(input, "Enter", { repeat: true }));
			scanner.setEditable(true);
			await nextUIUpdate();
			scanner.attachSubmit(() => {
				scanner.setBusy(true);
			});
			const field = scanner.getFocusDomRef()!;
			assert.ok(
				sendKey(field, "Enter", { repeat: true }),
				"becoming editable cannot claim an existing hold",
			);
			sendKey(field, "Enter", { type: "keyup" });
			sendKey(field, "Enter");
			assert.notOk(sendKey(field, "Enter", { repeat: true }));
			sendKey(field, "Enter", { type: "keyup" });
			assert.ok(sendKey(field, "Enter", { repeat: true }));
			sendKey(field, "Enter");
			assert.ok(
				sendKey(field, "Enter", { repeat: true }),
				"an already busy scanner leaves Enter alone",
			);
			assert.deepEqual(marks, [false, false, false, true, true, false, false, false]);
		} finally {
			parent.destroy();
		}
	},
);
for (const autoUpdate of [true, false]) {
	QUnit.test(
		"rotation disabled by its listener keeps held R until release, autoUpdate=" + autoUpdate,
		async (assert) => {
			const item = new CellGridItem({ key: "A", column: 1, row: 1 });
			const grid = new CellGrid({ rotateEnabled: true, autoUpdate, items: [item] });
			const parent = new VBox({ items: [grid] });
			let rotations = 0;
			let escaped = 0;
			const disable = () => {
				rotations++;
				grid.setRotateEnabled(false);
			};
			if (autoUpdate) grid.attachRotate(disable);
			else grid.attachRotateRequested(disable);
			parent.addEventDelegate({
				onkeydown() {
					escaped++;
				},
			});
			const marks: boolean[] = [];
			grid.addEventDelegate({
				onkeydown(event: { isMarked(): boolean }) {
					marks.push(event.isMarked());
				},
			});
			try {
				parent.placeAt("qunit-fixture");
				await nextUIUpdate();
				const cell = item.getDomRef() as HTMLElement;
				cell.focus();

				assert.notOk(sendKey(cell, "r"));
				assert.notOk(
					sendKey(cell, "R", { repeat: true }),
					"repeat stays consumed after disable",
				);
				assert.strictEqual(rotations, 1);
				assert.strictEqual(escaped, 0);
				assert.deepEqual(marks, [true, true]);
				sendKey(cell, "r", { type: "keyup" });
				assert.ok(sendKey(cell, "r"), "disabled shortcut is free on the next press");
				assert.strictEqual(escaped, 1);
			} finally {
				parent.destroy();
			}
		},
	);
}

QUnit.test("locked cells and resize commits retain keyboard ownership", async (assert) => {
	const item = new CellGridItem({
		key: "A",
		column: 1,
		row: 1,
		movable: false,
		rotatable: false,
	});
	const grid = new CellGrid({
		columns: 3,
		rows: 2,
		dragDropEnabled: true,
		resizeEnabled: true,
		rotateEnabled: true,
		items: [item],
	});
	const basic = new BasicCellGrid({
		dragDropEnabled: true,
		items: [new BasicCellGridItem({ key: "B", column: 1, row: 1, movable: false })],
	});
	const parent = new VBox({ items: [grid, basic] });
	const unmarked: string[] = [];
	const record = (event: { isMarked(): boolean; type: string }) => {
		if (!event.isMarked()) unmarked.push(event.type);
	};
	const delegate = { onsapspace: record, onsapspacemodifiers: record };
	for (const control of [parent, grid, basic]) control.addEventDelegate(delegate);
	grid.addEventDelegate({
		onkeydown(event: { key: string; type: string; isMarked(): boolean }) {
			if (event.key.toLowerCase() === "r") record(event);
		},
	});
	let commits = 0;
	grid.attachResize(() => {
		commits++;
		if (commits === 2) grid.setResizeEnabled(false);
	});
	try {
		parent.placeAt("qunit-fixture");
		await nextUIUpdate();
		for (const control of [basic, grid]) {
			const cell = control.getItems()[0].getDomRef() as HTMLElement;
			cell.focus();

			sendKey(cell, " ");
			sendKey(cell, " ", { repeat: true });
			assert.deepEqual(unmarked.splice(0), [], "locked cell consumes Space");
			if (control === basic) continue;
			sendKey(cell, "r");
			sendKey(cell, "R", { shiftKey: true, repeat: true });
			assert.deepEqual(
				unmarked.splice(0),
				[],
				"rotation is marked for same-control delegates",
			);
			for (const shiftKey of [false, true]) {
				sendKey(cell, " ", { shiftKey: true });
				sendKey(cell, "ArrowRight");
				sendKey(cell, " ", { shiftKey });
				sendKey(cell, " ", { shiftKey, repeat: true });
				assert.deepEqual(
					unmarked.splice(0),
					[],
					"held commit key stays marked, shift=" + shiftKey,
				);
				sendKey(cell, " ", { shiftKey, type: "keyup" });
			}
			assert.strictEqual(commits, 2, "each gesture commits once");
			assert.ok(
				sendKey(cell, " ", { shiftKey: true }),
				"fresh Shift+Space remains free when resize is disabled",
			);
			assert.strictEqual(
				unmarked.splice(0).length,
				2,
				"both delegates see the free shortcut",
			);
			grid.setResizeEnabled(true);
			item.setResizable(false);
			sendKey(cell, " ", { shiftKey: true });
			assert.deepEqual(unmarked, [], "non-resizable cell consumes the enabled shortcut");
		}
	} finally {
		parent.destroy();
	}
});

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
	const stack = new StackIsoView({
		items: [new StackItem({ key: "A", length: 100, width: 100, height: 100 })],
	});
	const controls = [barcode, scanner, grid, basic, dynamic, compartments, stack];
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
		stack.attachItemPress(record);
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
									"[data-cellgrid-key], [data-basiccellgrid-key], [data-grid-key], [data-compartmentgrid-key], [data-stackvis-key]",
								);
			assert.ok(target, label);
			if (!target) continue;
			for (const key of control === scanner ? ["Enter"] : ["Enter", " "]) {
				count = 0;

				unhandled = 0;
				sendKey(target, key);
				const allowed = sendKey(target, key, { repeat: true });
				assert.strictEqual(
					unhandled,
					0,
					label + " marks both events for the parent, key " + key,
				);
				assert.strictEqual(count, 1, label + " fires once on held " + key);
				if (key === " ") assert.notOk(allowed, "repeat cannot scroll");
				if (control === compartments)
					assert.strictEqual(compartments.getSelectedKey(), "A");
				sendKey(target, key, { type: "keyup", cancelable: false });
				sendKey(target, key);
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

				sendKey(cell, " ");
				sendKey(cell, "Enter");
				sendKey(cell, "Enter", { repeat: true });
				assert.deepEqual(
					unmarked.splice(0),
					[],
					control.getMetadata().getName() + " owns Enter during drag",
				);
				sendKey(cell, "Escape");
				if (control === grid) {
					sendKey(cell, " ", { shiftKey: true });
					sendKey(cell, " ", { shiftKey: true, repeat: true });
					sendKey(cell, "Enter");
					sendKey(cell, "Enter", { repeat: true });
					assert.deepEqual(unmarked, [], "resize owns Shift+Space and Enter");
					assert.notOk(sendKey(cell, "r"), "resize suppresses rotation");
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
