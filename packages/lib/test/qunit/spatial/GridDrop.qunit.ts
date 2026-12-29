import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import BasicCellGrid from "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid";
import BasicCellGridItem from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";
import CellGrid from "ui5/misc/util/spatial/cellgrid/CellGrid";
import CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";

function createGrid(kind: "BasicCellGrid" | "CellGrid", destinationOccupied: boolean) {
	const settings = { columns: 5, rows: 1, dragDropEnabled: true };
	const items = [
		{ key: "A", column: 1, row: 1 },
		{ key: "B", column: destinationOccupied ? 2 : 3, row: 1 },
		{ key: "C", column: 4, row: 1 },
	];
	return kind === "BasicCellGrid"
		? new BasicCellGrid({
				...settings,
				dropSwapEnabled: true,
				items: items.map((item) => new BasicCellGridItem(item)),
			})
		: new CellGrid({
				...settings,
				swapMode: "Single",
				items: items.map((item) => new CellGridItem(item)),
			});
}

function press(item: BasicCellGridItem | CellGridItem, key: string): void {
	const root = item.getDomRef() as HTMLElement;
	root.focus();
	root.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

for (const kind of ["BasicCellGrid", "CellGrid"] as const) {
	QUnit.module(`${kind} drop lifecycle`);

	QUnit.test("a replacement drag started from dragEnd keeps focus on Escape", async (assert) => {
		const grid = createGrid(kind, false);
		const [a, b] = grid.getItems();
		grid.attachEventOnce("dragEnd", () => press(b, " "));
		try {
			grid.placeAt("qunit-fixture");
			await nextUIUpdate();
			press(a, " ");
			press(a, "Escape");
			assert.strictEqual(document.activeElement, b.getDomRef(), "B keeps focus");
		} finally {
			grid.destroy();
		}
	});

	for (const outcome of kind === "CellGrid" ? ["accepted", "blocked"] : ["accepted"]) {
		QUnit.test(`a replacement drag keeps focus after a drop (${outcome})`, async (assert) => {
			const grid = createGrid(kind, false);
			const [a, b] = grid.getItems();
			let blocked = false;
			grid.setDropFilter(() => !blocked);
			const ended: string[] = [];
			grid.attachDragEnd((event) => {
				ended.push(event.getParameter("draggedItem") === a ? "A" : "B");
			});
			grid.attachEventOnce("drop", () => {
				press(a, "Escape");
				blocked = false;
				press(b, " ");
			});
			try {
				grid.placeAt("qunit-fixture");
				await nextUIUpdate();
				press(a, " ");
				press(a, "ArrowRight");
				blocked = outcome === "blocked";
				press(a, " ");
				await nextUIUpdate();
				assert.deepEqual(ended, ["A"]);
				assert.strictEqual(document.activeElement, b.getDomRef(), "B keeps focus");
				press(b, "Escape");
				assert.deepEqual(ended, ["A", "B"]);
			} finally {
				grid.destroy();
			}
		});
	}

	QUnit.test(
		"a filter that cancels keyboard dragging cannot restore its indicator",
		async (assert) => {
			const grid = createGrid(kind, false);
			const item = grid.getItems()[0];
			grid.setDropFilter((_item: unknown, column: number) => {
				if (column === 2) grid.setColumns(6);
				return true;
			});
			grid.attachEvent("dragEnd", () => assert.step("end"));
			try {
				grid.placeAt("qunit-fixture");
				await nextUIUpdate();
				press(item, " ");
				press(item, "ArrowRight");
				assert.verifySteps(["end"]);
				assert.ok(
					grid
						.getDomRef("dropIndicator")!
						.classList.contains(`ui5MiscUtil${kind}DropIndicator--hidden`),
				);
			} finally {
				grid.destroy();
			}
		},
	);

	for (const change of ["fill", "replace", "relocate"] as const) {
		QUnit.test(
			`dropRequested cannot ${change} a target and commit the old plan`,
			async (assert) => {
				const grid = createGrid(kind, change === "replace");
				const [a, b, c] = grid.getItems();
				let filters = 0;
				grid.setDropFilter(() => {
					filters++;
					return true;
				});
				grid.attachEvent("dropRequested", () => {
					assert.step("request");
					if (change === "relocate") a.setColumn(5);
					else {
						if (change === "replace") b.setColumn(3);
						c.setColumn(2);
					}
				});
				grid.attachEvent("drop", () => assert.step("drop"));
				grid.attachEvent("dragEnd", () => assert.step("end"));
				try {
					grid.placeAt("qunit-fixture");
					await nextUIUpdate();
					press(a, " ");
					press(a, "ArrowRight");
					filters = 0;
					press(a, " ");
					assert.strictEqual(filters, 1, "commit does not replay the application filter");
					assert.verifySteps(["request", "end"]);
					assert.deepEqual(
						grid.getItems().map((item) => item.getColumn()),
						change === "relocate" ? [5, 3, 4] : [1, 3, 2],
						"only changes made by the listener survive",
					);
				} finally {
					grid.destroy();
				}
			},
		);
	}

	QUnit.test(
		"destroying the grid during drop leaves no success announcement",
		async function (this: sinon.SinonSandbox, assert: Assert) {
			const grid = createGrid(kind, false);
			const item = grid.getItems()[0];
			const announce = this.stub(InvisibleMessage.getInstance(), "announce");
			grid.attachEvent("drop", () => {
				assert.step("drop");
				grid.destroy();
				announce.resetHistory();
			});
			try {
				grid.placeAt("qunit-fixture");
				await nextUIUpdate();
				press(item, " ");
				press(item, "ArrowRight");
				press(item, " ");
				assert.verifySteps(["drop"]);
				assert.ok(announce.notCalled);
			} finally {
				if (!grid.isDestroyed()) grid.destroy();
			}
		},
	);
}
