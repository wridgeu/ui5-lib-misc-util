import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import XMLView from "sap/ui/core/mvc/XMLView";
import JSONModel from "sap/ui/model/json/JSONModel";
import Log from "sap/base/Log";
import Localization from "sap/base/i18n/Localization";
import { TextAlign } from "sap/ui/core/library";
import Dialog from "sap/m/Dialog";
import VBox from "sap/m/VBox";
import Input from "sap/m/Input";
import Label from "sap/m/Label";
import Text from "sap/m/Text";
import ControlBehavior from "sap/ui/core/ControlBehavior";
import DropInfo from "sap/ui/core/dnd/DropInfo";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import Lib from "sap/ui/core/Lib";
import type RenderManager from "sap/ui/core/RenderManager";
import { readGridGeometry } from "ui5/misc/util/spatial/GridDomUtils";
import * as CellGridHelper from "ui5/misc/util/spatial/cellgrid/CellGridHelper";
import CellGrid, {
	type $CellGridSettings,
	type CellGridDragResult,
	type DisplacementPlacement,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import { SWAP_ANIMATION_ID } from "ui5/misc/util/spatial/cellgrid/FlipAnimator";
import type {
	CellGrid$DropRequestedEvent,
	CellGrid$DragEndEventParameters,
	CellGrid$DragStartEventParameters,
	CellGrid$DropEventParameters,
	CellGrid$DropRequestedEventParameters,
	CellGrid$PressEventParameters,
	CellGrid$ResizeEventParameters,
	CellGrid$RotateEventParameters,
	CellGrid$RotateRequestedEventParameters,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import CellGridItem, {
	type $CellGridItemSettings,
} from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import CellGridRenderer from "ui5/misc/util/spatial/cellgrid/CellGridRenderer";
import type Rotation from "ui5/misc/util/spatial/cellgrid/Rotation";
import type Accent from "ui5/misc/util/spatial/Accent";
import type { CellGridGesture } from "ui5/misc/util/spatial/cellgrid/CellGridGesture";
import type DropAction from "ui5/misc/util/spatial/DropAction";

function createCellGrid(settings?: $CellGridSettings) {
	return new CellGrid(settings);
}

function createItem(settings?: $CellGridItemSettings) {
	return new CellGridItem(settings);
}

// ============================================================
// Module: CellGrid
// ============================================================
QUnit.module("CellGrid");

QUnit.test(
	"internal rendering delegates do not block UI5 render skipping on the grid or its clone",
	async (assert) => {
		const source = new CellGrid();
		const copy = source.clone("renderDelegate");
		const wrapper = new VBox({ items: [source, copy] });
		const origRender = CellGridRenderer.render;
		const rendered: CellGrid[] = [];
		CellGridRenderer.render = (rm: RenderManager, control: CellGrid) => {
			rendered.push(control);
			origRender.call(CellGridRenderer, rm, control);
		};
		try {
			wrapper.placeAt("qunit-fixture");
			await nextUIUpdate();
			assert.deepEqual(rendered, [source, copy], "initial render draws both grids");

			rendered.length = 0;
			wrapper.invalidate();
			await nextUIUpdate();
			assert.deepEqual(
				rendered,
				[],
				"parent invalidation skips both grids when only internal delegates are attached",
			);

			const consumer = { onAfterRendering() {} };
			copy.addEventDelegate(consumer);
			wrapper.invalidate();
			await nextUIUpdate();
			assert.deepEqual(
				rendered,
				[copy],
				"attaching a consumer delegate opts only the clone back into parent re-renders",
			);

			copy.removeEventDelegate(consumer);
			rendered.length = 0;
			wrapper.invalidate();
			await nextUIUpdate();
			assert.deepEqual(
				rendered,
				[],
				"removing the consumer delegate restores render skipping on the clone",
			);
		} finally {
			CellGridRenderer.render = origRender;
			wrapper.destroy();
		}
	},
);

QUnit.test(
	"an inherited application delegate runs when the clone's parent renders",
	async (assert) => {
		const template = new CellGrid();
		const wrapper = new VBox();
		const receivers: CellGrid[] = [];
		const delegate = {
			onAfterRendering(this: CellGrid) {
				receivers.push(this);
			},
		};
		template.addEventDelegate(delegate, template);
		const copy = template.clone("consumerDelegate");
		try {
			wrapper.addItem(template).addItem(copy);
			wrapper.placeAt("qunit-fixture");
			await nextUIUpdate();
			assert.deepEqual(receivers, [template, copy], "each grid owns its callback");
			receivers.length = 0;
			wrapper.invalidate();
			await nextUIUpdate();
			assert.deepEqual(receivers, [template, copy], "both run again on a parent render");
			copy.removeEventDelegate(delegate);
			receivers.length = 0;
			wrapper.invalidate();
			await nextUIUpdate();
			assert.deepEqual(receivers, [template], "the clone can detach and resume skipping");
		} finally {
			wrapper.destroy();
		}
	},
);

QUnit.test("dropFilter property defaults to null", (assert: Assert) => {
	const cellGrid = createCellGrid();
	assert.strictEqual(cellGrid.getDropFilter(), null, "Default is null");
	cellGrid.destroy();
});

// ============================================================
// Module: CellGrid - all property defaults
// ============================================================
QUnit.module("CellGrid - all property defaults");

QUnit.test("all defaults are correct", (assert: Assert) => {
	const cellGrid = createCellGrid();
	assert.strictEqual(cellGrid.getColumns(), 1, "Default columns = 1");
	assert.strictEqual(cellGrid.getRows(), 1, "Default rows = 1");
	assert.strictEqual(cellGrid.getCellWidth(), "1fr", "Default cellWidth = 1fr");
	assert.strictEqual(cellGrid.getCellHeight(), "5rem", "Default cellHeight = 5rem");
	assert.strictEqual(cellGrid.getGap(), "0.25rem", "Default gap = 0.25rem");
	assert.strictEqual(cellGrid.getRotation(), 0, "Default rotation = 0");
	assert.strictEqual(cellGrid.getDragDropEnabled(), false, "Default dragDropEnabled = false");
	assert.strictEqual(cellGrid.getSwapMode(), "None", "Default swapMode = None");
	assert.strictEqual(cellGrid.getAutoUpdate(), true, "Default autoUpdate = true");
	assert.strictEqual(cellGrid.getResizeEnabled(), false, "resizeEnabled defaults to false");
	assert.strictEqual(cellGrid.getRotateEnabled(), false, "rotateEnabled defaults to false");
	assert.strictEqual(
		cellGrid.getShowSwapDestination(),
		false,
		"Default showSwapDestination = false",
	);
	cellGrid.destroy();
});

// ============================================================
// Module: CellGrid - regression: metadata associations
// ============================================================
QUnit.module("CellGrid - regression: metadata associations");

QUnit.test("ariaLabelledBy association is declared", (assert: Assert) => {
	const metadata = CellGrid.getMetadata();
	const assoc = metadata.getAssociation("ariaLabelledBy");
	assert.ok(assoc, "ariaLabelledBy association exists");
	assert.strictEqual(assoc?.multiple, true, "ariaLabelledBy is multiple");
	assert.strictEqual(
		assoc?.type,
		"sap.ui.core.Control",
		"ariaLabelledBy targets sap.ui.core.Control",
	);
});

// ============================================================
// Module: CellGrid - regression: rendering and accessibility
// ============================================================
let renderCellGrid: InstanceType<typeof CellGrid> | undefined;
const renderHooks = {
	afterEach: () => {
		if (renderCellGrid && !renderCellGrid.isDestroyed()) renderCellGrid.destroy();
		renderCellGrid = undefined;
	},
};
QUnit.module("CellGrid - regression: rendering and accessibility", renderHooks);

const render = async (control: CellGrid) => {
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
};

QUnit.test(
	"state is announced via a visually-hidden span inside the cell body",
	async (assert: Assert) => {
		// role=listitem cells derive their accessible name from content, not
		// from aria-label (NVDA / JAWS ignore aria-label on listitem). The
		// visible title span covers the title; state is emitted as a
		// visually-hidden span appended after the title so AT reads
		// "title, state".
		renderCellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			items: [
				createItem({
					key: "a",
					column: 1,
					row: 1,
					title: "Slot A",
					state: "occupied",
				}),
			],
		});
		await render(renderCellGrid);
		const itemDom = renderCellGrid.getItems()[0].getDomRef() as HTMLElement;
		assert.ok(itemDom, "Item rendered");
		const titleSpan = itemDom.querySelector(".ui5MiscUtilCellGridCell__title");
		assert.strictEqual(
			titleSpan?.textContent,
			"Slot A",
			"visible title span carries the title",
		);
		const a11ySpan = itemDom.querySelector(".ui5MiscUtilCellGridCell__a11yText");
		assert.strictEqual(
			a11ySpan?.textContent,
			"occupied",
			"visually-hidden span carries the state text",
		);
	},
);

QUnit.test("no a11y-text span is emitted when state is empty", async (assert: Assert) => {
	renderCellGrid = createCellGrid({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "Only Title" })],
	});
	await render(renderCellGrid);
	const itemDom = renderCellGrid.getItems()[0].getDomRef() as HTMLElement;
	assert.strictEqual(
		itemDom.querySelector(".ui5MiscUtilCellGridCell__a11yText"),
		null,
		"no visually-hidden state span when state is empty",
	);
});

QUnit.test("cell has role=listitem with posinset and setsize", async (assert: Assert) => {
	renderCellGrid = createCellGrid({
		columns: 3,
		rows: 1,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 2, row: 1, title: "B" }),
			createItem({ key: "c", column: 3, row: 1, title: "C" }),
		],
	});
	await render(renderCellGrid);
	const items = renderCellGrid.getItems();
	items.forEach((item, idx) => {
		const dom = item.getDomRef() as HTMLElement;
		assert.strictEqual(
			dom.getAttribute("role"),
			"listitem",
			`item ${idx} carries role=listitem`,
		);
		assert.strictEqual(
			dom.getAttribute("aria-posinset"),
			String(idx + 1),
			`item ${idx} has aria-posinset=${idx + 1}`,
		);
		assert.strictEqual(dom.getAttribute("aria-setsize"), "3", `item ${idx} has aria-setsize=3`);
	});
});

QUnit.test(
	"grid drops aria-colcount/aria-rowcount after role=list switch",
	async (assert: Assert) => {
		// aria-colcount and aria-rowcount are only valid on role=grid/treegrid
		// per ARIA 1.2. Since `__grid` is role=list, these attributes
		// must not appear on the container.
		renderCellGrid = createCellGrid({ columns: 3, rows: 2 });
		await render(renderCellGrid);
		const dom = renderCellGrid.getDomRef() as HTMLElement;
		const grid = dom.querySelector(".ui5MiscUtilCellGrid__grid") as HTMLElement;
		assert.notOk(grid.hasAttribute("aria-colcount"), "no aria-colcount on role=list");
		assert.notOk(grid.hasAttribute("aria-rowcount"), "no aria-rowcount on role=list");
	},
);

QUnit.test(
	'aria-keyshortcuts="r" is omitted when rotateEnabled is false',
	async (assert: Assert) => {
		renderCellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			dragDropEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		await render(renderCellGrid);
		const itemDom = renderCellGrid.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			itemDom.getAttribute("aria-keyshortcuts"),
			null,
			"aria-keyshortcuts omitted when rotateEnabled is false",
		);
	},
);

QUnit.test(
	'aria-keyshortcuts="r" is rendered when rotateEnabled is true and item is rotatable',
	async (assert: Assert) => {
		renderCellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			rotateEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1, title: "A" }),
				createItem({ key: "b", column: 2, row: 1, title: "B", rotatable: false }),
			],
		});
		await render(renderCellGrid);
		const aDom = renderCellGrid.getItems()[0].getDomRef() as HTMLElement;
		const bDom = renderCellGrid.getItems()[1].getDomRef() as HTMLElement;
		assert.strictEqual(
			aDom.getAttribute("aria-keyshortcuts"),
			"r",
			"aria-keyshortcuts is set when rotateEnabled and rotatable are true",
		);
		assert.strictEqual(
			bDom.getAttribute("aria-keyshortcuts"),
			null,
			"aria-keyshortcuts is omitted when item rotatable is false",
		);
	},
);

QUnit.test("fit-content() cell tracks are not wrapped in minmax()", async (assert: Assert) => {
	// `minmax(0, fit-content(8rem))` is invalid CSS; the browser would drop
	// the whole grid-template declaration.
	renderCellGrid = createCellGrid({
		columns: 2,
		rows: 2,
		cellWidth: "fit-content(8rem)",
		showDebugGrid: true,
	});
	await render(renderCellGrid);
	const id = renderCellGrid.getId();
	for (const suffix of ["-grid", "-debugGrid"]) {
		const el = document.getElementById(id + suffix) as HTMLElement;
		assert.ok(
			el.style.gridTemplateColumns.includes("fit-content"),
			`${suffix} grid-template-columns kept (actual: "${el.style.gridTemplateColumns}")`,
		);
	}
});

QUnit.test("explicit track lists are used once by both grid layers", async (assert) => {
	renderCellGrid = createCellGrid({
		columns: 2,
		rows: 2,
		cellWidth: "1fr 2fr",
		cellHeight: "repeat(2, 5rem)",
		showDebugGrid: true,
	});
	await render(renderCellGrid);
	for (const suffix of ["grid", "debugGrid"]) {
		const layer = renderCellGrid.getDomRef(suffix) as HTMLElement;
		assert.strictEqual(layer.style.gridTemplateColumns, "1fr 2fr");
		assert.strictEqual(layer.style.gridTemplateRows, "repeat(2, 5rem)");
	}
});

QUnit.test(
	"subclass renderer override of renderIndicatorOverlay is used",
	async (assert: Assert) => {
		const OverlayCellGrid = CellGrid.extend("test.cellgrid.OverlayCellGrid", {
			renderer: {
				apiVersion: 4,
				renderIndicatorOverlay(rm: RenderManager, control: CellGrid) {
					rm.openStart("div", `${control.getId()}-customOverlay`).openEnd();
					rm.close("div");
				},
			},
		}) as unknown as typeof CellGrid;
		renderCellGrid = new OverlayCellGrid();
		await render(renderCellGrid);
		const id = renderCellGrid.getId();
		assert.ok(document.getElementById(`${id}-customOverlay`), "overridden hook rendered");
		assert.notOk(document.getElementById(`${id}-indicatorOverlay`), "base hook not rendered");
	},
);

// ============================================================
// Module: CellGrid - outer shell rendering
// ============================================================
QUnit.module("CellGrid - outer shell rendering", renderHooks);

QUnit.test("outer wrapper has ui5MiscUtilCellGrid class and no role", async (assert: Assert) => {
	renderCellGrid = createCellGrid({ title: "Labelled" });
	await render(renderCellGrid);
	const dom = renderCellGrid.getDomRef() as HTMLElement;
	assert.ok(dom.classList.contains("ui5MiscUtilCellGrid"), "outer wrapper has control class");
	assert.strictEqual(dom.getAttribute("role"), null, "outer wrapper has no role");
	const shell = dom.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
	assert.ok(shell, "shell element present");
	// The shell is promoted to role=region only when a label source is
	// present (title, header aggregation, or ariaLabelledBy). The
	// `title: "Labelled"` setup above covers that path.
	assert.strictEqual(
		shell.getAttribute("role"),
		"region",
		"shell carries role=region when labelled",
	);
	const grid = dom.querySelector(".ui5MiscUtilCellGrid__grid") as HTMLElement;
	assert.ok(grid, "grid element present");
	assert.strictEqual(grid.getAttribute("role"), "list", "grid carries role=list");
});

QUnit.test("header omitted when title / header aggregation both empty", async (assert: Assert) => {
	renderCellGrid = createCellGrid();
	await render(renderCellGrid);
	const dom = renderCellGrid.getDomRef() as HTMLElement;
	assert.strictEqual(dom.querySelector(".ui5MiscUtilCellGrid__header"), null);
});

QUnit.test("header renders when title is set", async (assert: Assert) => {
	renderCellGrid = createCellGrid({ title: "HU-001" });
	await render(renderCellGrid);
	const dom = renderCellGrid.getDomRef() as HTMLElement;
	const header = dom.querySelector(".ui5MiscUtilCellGrid__header");
	assert.ok(header);
	assert.strictEqual(header?.querySelector(".ui5MiscUtilCellGrid__title")?.textContent, "HU-001");
});

QUnit.test("subtitle renders only when set", async (assert: Assert) => {
	renderCellGrid = createCellGrid({ title: "X", subtitle: "Ready to ship" });
	await render(renderCellGrid);
	const dom = renderCellGrid.getDomRef() as HTMLElement;
	assert.strictEqual(
		dom.querySelector(".ui5MiscUtilCellGrid__subtitle")?.textContent,
		"Ready to ship",
	);
});

QUnit.test(
	"shell aria-labelledby resolves to header id when title is set",
	async (assert: Assert) => {
		renderCellGrid = createCellGrid({ title: "Dock Y" });
		await render(renderCellGrid);
		const dom = renderCellGrid.getDomRef() as HTMLElement;
		const header = dom.querySelector(".ui5MiscUtilCellGrid__header") as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
		assert.ok(header, "header rendered");
		assert.strictEqual(
			shell.getAttribute("aria-labelledby"),
			header.id,
			"shell aria-labelledby points to header",
		);
	},
);

QUnit.test(
	"shell has no role=region and no aria-labelledby when no label source is present",
	async (assert: Assert) => {
		renderCellGrid = createCellGrid();
		await render(renderCellGrid);
		const dom = renderCellGrid.getDomRef() as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
		// An unnamed region landmark is an ARIA 1.2 / APG violation and SRs
		// drop it from the landmarks list; the shell falls back to a plain
		// div when neither `title`, `header` aggregation, nor `ariaLabelledBy`
		// provides a name source.
		assert.notOk(shell.hasAttribute("role"), "no role on shell when unlabelled");
		assert.notOk(
			shell.hasAttribute("aria-labelledby"),
			"no aria-labelledby when no label source",
		);
	},
);

QUnit.test(
	"shell carries role=region when the only label source is a Label labelFor",
	async (assert: Assert) => {
		renderCellGrid = createCellGrid();
		const label = new Label({ text: "Tray", labelFor: renderCellGrid });
		label.placeAt("qunit-fixture");
		await render(renderCellGrid);
		const dom = renderCellGrid.getDomRef() as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
		assert.strictEqual(shell.getAttribute("role"), "region", "labelled shell is a region");
		assert.ok(
			shell.getAttribute("aria-labelledby")?.split(" ").includes(label.getId()),
			"aria-labelledby references the Label",
		);
		label.destroy();
	},
);

QUnit.test("header aggregation overrides property-based header", async (assert: Assert) => {
	renderCellGrid = createCellGrid({
		title: "Hidden",
		header: [new Text({ text: "Custom header" })],
	});
	await render(renderCellGrid);
	const dom = renderCellGrid.getDomRef() as HTMLElement;
	const header = dom.querySelector(".ui5MiscUtilCellGrid__header") as HTMLElement;
	assert.ok(header, "header element present");
	assert.strictEqual(
		header.querySelector(".ui5MiscUtilCellGrid__title"),
		null,
		"property-based title span is not rendered",
	);
	assert.ok(header.textContent?.includes("Custom header"), "consumer control text is present");
});

QUnit.test("accent variant class moved from root to shell", async (assert: Assert) => {
	renderCellGrid = createCellGrid({ accent: "Blue" });
	await render(renderCellGrid);
	const dom = renderCellGrid.getDomRef() as HTMLElement;
	const shell = dom.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
	assert.ok(
		shell.classList.contains("ui5MiscUtilCellGrid__shell--accent-blue"),
		"shell carries accent variant class",
	);
	assert.notOk(
		dom.classList.contains("ui5MiscUtilCellGrid--accent-blue"),
		"root wrapper does not carry accent variant class",
	);
});

// ============================================================
// Module: CellGrid - regression: event listener cleanup
// ============================================================
let listenerCellGrid: InstanceType<typeof CellGrid> | undefined;
const listenerHooks = {
	afterEach: () => {
		if (listenerCellGrid && !listenerCellGrid.isDestroyed()) listenerCellGrid.destroy();
		listenerCellGrid = undefined;
	},
};
QUnit.module("CellGrid - regression: event listener cleanup", listenerHooks);

QUnit.test(
	"abort controller exists after rendering and is replaced on re-render",
	async (assert: Assert) => {
		listenerCellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		listenerCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const firstController = (
			listenerCellGrid as unknown as { _domListenerController: AbortController }
		)._domListenerController;
		assert.ok(firstController, "AbortController created after first render");
		assert.ok(firstController instanceof AbortController, "Is an AbortController instance");

		// Force re-render by changing a property
		listenerCellGrid.setProperty("columns", 3);
		await nextUIUpdate();

		const secondController = (
			listenerCellGrid as unknown as { _domListenerController: AbortController }
		)._domListenerController;
		assert.notStrictEqual(
			secondController,
			firstController,
			"New AbortController created on re-render (old one was aborted)",
		);
		assert.strictEqual(firstController.signal.aborted, true, "Previous controller is aborted");
	},
);

QUnit.test("exit() aborts pending listeners", async (assert: Assert) => {
	listenerCellGrid = createCellGrid({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	listenerCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const controller = (listenerCellGrid as unknown as { _domListenerController: AbortController })
		._domListenerController;
	assert.ok(controller, "Controller exists before destroy");

	listenerCellGrid.destroy();
	assert.strictEqual(controller.signal.aborted, true, "Controller aborted on destroy");
});

// ============================================================
// Module: CellGrid - enum type validation
// ============================================================
QUnit.module("CellGrid - enum type validation");

QUnit.test("Rotation: valid values accepted", (assert: Assert) => {
	const cellGrid = new CellGrid();
	for (const value of [0, 90, 180, 270]) {
		cellGrid.setProperty("rotation", value);
		assert.strictEqual(cellGrid.getRotation(), value, `accepts ${value}`);
	}
	cellGrid.destroy();
});

QUnit.test("Rotation: invalid value throws", (assert: Assert) => {
	const cellGrid = new CellGrid();
	assert.throws(
		() => {
			cellGrid.setProperty("rotation", 45);
		},
		/rotation/,
		"rejects invalid value with property name in error",
	);
	cellGrid.destroy();
});

// ============================================================
// Module: CellGrid - roving tabindex
// ============================================================
// CellGrid owns its roving tabindex: exactly one cell is the Tab stop, and it
// follows focus. These tests pin that through the DOM only.
let itemNavCellGrid: InstanceType<typeof CellGrid> | undefined;
const itemNavHooks = {
	afterEach: () => {
		if (itemNavCellGrid && !itemNavCellGrid.isDestroyed()) itemNavCellGrid.destroy();
		itemNavCellGrid = undefined;
	},
};
QUnit.module("CellGrid - roving tabindex", itemNavHooks);

const rovingGrid = async () => {
	const items = ["A", "B", "C"].map((key, i) => createItem({ key, column: i + 1, row: 1 }));
	itemNavCellGrid = createCellGrid({ columns: 3, rows: 1, items });
	itemNavCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cells = items.map((it) => it.getDomRef() as HTMLElement);
	const stops = () =>
		Array.from(
			(itemNavCellGrid!.getDomRef() as HTMLElement).querySelectorAll(
				'.ui5MiscUtilCellGridCell[tabindex="0"]',
			),
		);
	return { cells, stops };
};

QUnit.test(
	"focusing a cell makes it the only tab stop without a re-render",
	async (assert: Assert) => {
		const { cells, stops } = await rovingGrid();
		assert.deepEqual(stops(), [cells[0]], "The first cell is the initial tab stop");

		cells[2].focus();

		assert.deepEqual(stops(), [cells[2]], "The focused cell took the tab stop");
	},
);

QUnit.test(
	"the last focused cell keeps the tab stop after focus leaves",
	async (assert: Assert) => {
		const { cells, stops } = await rovingGrid();
		cells[1].focus();

		cells[1].blur();

		assert.deepEqual(stops(), [cells[1]], "Tab re-enters at the last focused cell");
	},
);

QUnit.test("focus() on the grid lands on the tab-stop cell", async (assert: Assert) => {
	const { cells } = await rovingGrid();
	cells[2].focus();
	cells[2].blur();

	itemNavCellGrid!.focus();

	assert.strictEqual(document.activeElement, cells[2], "focus() goes to the tab stop");
});

QUnit.test("the root is focusable but never a Tab stop", async (assert: Assert) => {
	await rovingGrid();
	assert.strictEqual(itemNavCellGrid!.getDomRef()!.getAttribute("tabindex"), "-1");
});

QUnit.test(
	"roving tabindex survives re-render with non-zero focused index",
	async (assert: Assert) => {
		const a = createItem({ key: "A", column: 1, row: 1 });
		const b = createItem({ key: "B", column: 2, row: 1 });
		const c = createItem({ key: "C", column: 3, row: 1 });
		itemNavCellGrid = createCellGrid({ columns: 3, rows: 1, items: [a, b, c] });
		itemNavCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		// The focusin listener installed in onAfterRendering picks this up.
		(b.getDomRef() as HTMLElement).focus();
		await nextUIUpdate();
		const internals = itemNavCellGrid as unknown as { _focusedItem: CellGridItem | null };
		assert.strictEqual(internals._focusedItem, b, "focus reference moved to B");

		// setColumns invalidates: the renderer re-emits tabindex from the focused item.
		itemNavCellGrid.setColumns(4);
		await nextUIUpdate();

		assert.strictEqual(
			a.getDomRef()!.getAttribute("tabindex"),
			"-1",
			"A is not the roving target after re-render",
		);
		assert.strictEqual(
			b.getDomRef()!.getAttribute("tabindex"),
			"0",
			"B remains the roving target after re-render",
		);
		assert.strictEqual(
			c.getDomRef()!.getAttribute("tabindex"),
			"-1",
			"C is not the roving target after re-render",
		);
	},
);

// ============================================================
// Module: CellGrid - regression: arrow navigation scans focused item footprint
// ============================================================
type ArrowEvent = { preventDefault(): void; target: Element | null };

interface CellGridNavInternals {
	_focusItem(index: number): void;
	_focusItemRef(item: CellGridItem): void;
	_focusedItem: CellGridItem | null;
	onsapdown(event: ArrowEvent): void;
	onsapup(event: ArrowEvent): void;
	onsapleft(event: ArrowEvent): void;
	onsapright(event: ArrowEvent): void;
}
const navInternals = (t: InstanceType<typeof CellGrid>): CellGridNavInternals =>
	t as unknown as CellGridNavInternals;

const focusedTitle = (t: InstanceType<typeof CellGrid>): string =>
	navInternals(t)._focusedItem?.getTitle() ?? "";

let navCellGrid: InstanceType<typeof CellGrid> | undefined;
const navHooks = {
	afterEach: () => {
		if (navCellGrid && !navCellGrid.isDestroyed()) navCellGrid.destroy();
		navCellGrid = undefined;
	},
};
QUnit.module("CellGrid - regression: arrow navigation scans focused item footprint", navHooks);

/**
 * Declarative description of the 4x3 demo layout used by every test in
 * this module.
 *
 * ```
 * +-------+-------+-------+-------+
 * |    Item 1     | Item2 | Item3 |
 * +-------+-------+       +-------+
 * |       | Item5 |       |       |
 * +-------+-------+-------+ Item7 |
 * |    Item 6     | Item4 |       |
 * +-------+-------+-------+-------+
 * ```
 */
const NAV_LAYOUT_ITEMS: ReadonlyArray<{
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
}> = [
	{ key: "item1", column: 1, row: 1, columnSpan: 2, rowSpan: 1, title: "Item 1" },
	{ key: "item2", column: 3, row: 1, columnSpan: 1, rowSpan: 2, title: "Item 2" },
	{ key: "item3", column: 4, row: 1, columnSpan: 1, rowSpan: 1, title: "Item 3" },
	{ key: "item5", column: 2, row: 2, columnSpan: 1, rowSpan: 1, title: "Item 5" },
	{ key: "item7", column: 4, row: 2, columnSpan: 1, rowSpan: 2, title: "Item 7" },
	{ key: "item6", column: 1, row: 3, columnSpan: 2, rowSpan: 1, title: "Item 6" },
	{ key: "item4", column: 3, row: 3, columnSpan: 1, rowSpan: 1, title: "Item 4" },
];

const renderNavLayout = async (): Promise<InstanceType<typeof CellGrid>> => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		items: NAV_LAYOUT_ITEMS.map((spec) => createItem(spec)),
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t;
};

// The grid ignores keys whose target is not one of its cells, so the fake
// event targets the cell `focusItemByKey` just focused.
const fakeArrowEvent = (): ArrowEvent => ({
	preventDefault: () => {},
	target: document.activeElement,
});

const focusItemByKey = (t: InstanceType<typeof CellGrid>, key: string): void => {
	const idx = t.getItems().findIndex((it) => it.getKey() === key);
	if (idx < 0) throw new Error(`No item with key "${key}"`);
	navInternals(t)._focusItem(idx);
};

const focusedKey = (t: InstanceType<typeof CellGrid>): string =>
	navInternals(t)._focusedItem?.getKey() ?? "";

QUnit.test(
	"Arrow Down from a wide item lands on an item below any cell of its footprint",
	async (assert: Assert) => {
		navCellGrid = await renderNavLayout();
		focusItemByKey(navCellGrid, "item1");
		navInternals(navCellGrid).onsapdown(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navCellGrid),
			"item5",
			"Arrow Down from wide Item 1 reaches Item 5 at (2, 2), not Item 6 below column 1",
		);
	},
);

QUnit.test(
	"Arrow Up from a wide item lands on an item above any cell of its footprint",
	async (assert: Assert) => {
		navCellGrid = await renderNavLayout();
		focusItemByKey(navCellGrid, "item6");
		navInternals(navCellGrid).onsapup(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navCellGrid),
			"item5",
			"Arrow Up from wide Item 6 reaches Item 5 at (2, 2) in the row above",
		);
	},
);

QUnit.test(
	"Arrow Right from a tall item lands on an item beside any cell of its footprint",
	async (assert: Assert) => {
		navCellGrid = await renderNavLayout();
		// Item 2 is tall (col 3, rows 1-2). Arrow Right should find
		// Item 3 at (4, 1), which is the first cell encountered when
		// scanning column 4 from row 1 downward across Item 2's footprint.
		focusItemByKey(navCellGrid, "item2");
		navInternals(navCellGrid).onsapright(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navCellGrid),
			"item3",
			"Arrow Right from tall Item 2 reaches Item 3 at (4, 1)",
		);
	},
);

QUnit.test(
	"Arrow Left from a tall item scans the rows of its footprint",
	async (assert: Assert) => {
		navCellGrid = await renderNavLayout();
		// Item 7 is tall (col 4, rows 2-3). Arrow Left should find Item 2
		// at (3, 1-2); scanning column 3 from row 2 finds Item 2 (which
		// occupies (3, 2) as its bottom cell).
		focusItemByKey(navCellGrid, "item7");
		navInternals(navCellGrid).onsapleft(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navCellGrid),
			"item2",
			"Arrow Left from tall Item 7 reaches Item 2 at column 3",
		);
	},
);

QUnit.test(
	"Arrow Down at the bottom edge is a no-op (and does not loop forever)",
	async (assert: Assert) => {
		navCellGrid = await renderNavLayout();
		focusItemByKey(navCellGrid, "item6");
		const before = focusedKey(navCellGrid);
		navInternals(navCellGrid).onsapdown(fakeArrowEvent());
		const after = focusedKey(navCellGrid);

		assert.strictEqual(
			after,
			before,
			"Arrow Down from the bottom row keeps focus on Item 6 (loop is bounded and exits)",
		);
	},
);

// ============================================================
// Module: CellGrid - regression: focus index hygiene
// ============================================================
QUnit.module("CellGrid - regression: focus index hygiene", navHooks);

QUnit.test(
	"the focus reference clears when the items aggregation empties",
	async (assert: Assert) => {
		navCellGrid = await renderNavLayout();
		focusItemByKey(navCellGrid, "item5");
		assert.ok(navInternals(navCellGrid)._focusedItem, "focusItem set the focus reference");

		navCellGrid.removeAllItems();
		await nextUIUpdate();

		assert.strictEqual(
			navInternals(navCellGrid)._focusedItem,
			null,
			"Focus reference cleared after removeAllItems",
		);
	},
);

QUnit.test(
	"the tab stop follows the focused item through an aggregation reorder",
	async (assert: Assert) => {
		// Regression: the index used to be stored and only clamped on
		// re-render, so inserting in front of the focused item left it
		// naming whichever item had taken that slot. The renderer is
		// apiVersion 4 and patches cells in place, so no focusin re-fires
		// to correct it.
		navCellGrid = await renderNavLayout();
		focusItemByKey(navCellGrid, "item5");
		const focused = navInternals(navCellGrid)._focusedItem!;

		navCellGrid.insertItem(createItem({ key: "item0", column: 4, row: 3, title: "Item 0" }), 0);
		await nextUIUpdate();

		assert.strictEqual(
			navInternals(navCellGrid)._focusedItem,
			focused,
			"The focus reference still names the item that holds focus",
		);
		assert.strictEqual(
			focused.getDomRef()!.getAttribute("tabindex"),
			"0",
			"and its cell keeps the tab stop",
		);
	},
);

// ============================================================
// Module: CellGrid - regression: drag cancellation on dimension change
// ============================================================

function gestureOf(grid: CellGrid): CellGridGesture {
	return (grid as unknown as { _gesture: CellGridGesture })._gesture;
}

function dragStateOf(grid: CellGrid) {
	const current = gestureOf(grid);
	return current.kind === "keyboardDrag" ? current.state : undefined;
}

function keyboardResizeOf(grid: CellGrid) {
	const current = gestureOf(grid);
	return current.kind === "keyboardResize" ? current.state : undefined;
}

function pointerResizeOf(grid: CellGrid) {
	const current = gestureOf(grid);
	return current.kind === "pointerResize" ? current.state : undefined;
}

let dragCellGrid: InstanceType<typeof CellGrid> | undefined;
const dragHooks = {
	afterEach: () => {
		if (dragCellGrid && !dragCellGrid.isDestroyed()) dragCellGrid.destroy();
		dragCellGrid = undefined;
	},
};
QUnit.module("CellGrid - regression: drag cancellation on dimension change", dragHooks);

const setupKeyboardDragState = async (): Promise<InstanceType<typeof CellGrid>> => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 2, row: 1, title: "B" }),
		],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const first = t.getItems()[0].getDomRef() as HTMLElement;
	first.focus();
	dispatchKey(first, " ", "Space");
	return t;
};

QUnit.test("setColumns cancels active keyboard drag", async (assert: Assert) => {
	dragCellGrid = await setupKeyboardDragState();
	assert.ok(dragStateOf(dragCellGrid), "Keyboard drag active before change");

	dragCellGrid.setColumns(6);

	assert.strictEqual(
		dragStateOf(dragCellGrid),
		undefined,
		"Keyboard drag cancelled after setColumns",
	);
	assert.strictEqual(dragCellGrid.getColumns(), 6, "Property updated");
});

QUnit.test("setRows cancels active keyboard drag", async (assert: Assert) => {
	dragCellGrid = await setupKeyboardDragState();
	assert.ok(dragStateOf(dragCellGrid), "Keyboard drag active before change");

	dragCellGrid.setRows(5);

	assert.strictEqual(
		dragStateOf(dragCellGrid),
		undefined,
		"Keyboard drag cancelled after setRows",
	);
	assert.strictEqual(dragCellGrid.getRows(), 5, "Property updated");
});

QUnit.test("setRotation cancels active keyboard drag", async (assert: Assert) => {
	dragCellGrid = await setupKeyboardDragState();
	assert.ok(dragStateOf(dragCellGrid), "Keyboard drag active before change");

	dragCellGrid.setRotation(90);

	assert.strictEqual(
		dragStateOf(dragCellGrid),
		undefined,
		"Keyboard drag cancelled after setRotation",
	);
	assert.strictEqual(dragCellGrid.getRotation(), 90, "Property updated");
});

QUnit.test("setCellWidth cancels active keyboard drag", async (assert: Assert) => {
	dragCellGrid = await setupKeyboardDragState();
	assert.ok(dragStateOf(dragCellGrid), "Keyboard drag active before change");

	dragCellGrid.setCellWidth("8rem");

	assert.strictEqual(
		dragStateOf(dragCellGrid),
		undefined,
		"Keyboard drag cancelled after setCellWidth",
	);
	assert.strictEqual(dragCellGrid.getCellWidth(), "8rem", "Property updated");
});

QUnit.test("setCellHeight cancels active keyboard drag", async (assert: Assert) => {
	dragCellGrid = await setupKeyboardDragState();
	assert.ok(dragStateOf(dragCellGrid), "Keyboard drag active before change");

	dragCellGrid.setCellHeight("6rem");

	assert.strictEqual(
		dragStateOf(dragCellGrid),
		undefined,
		"Keyboard drag cancelled after setCellHeight",
	);
	assert.strictEqual(dragCellGrid.getCellHeight(), "6rem", "Property updated");
});

QUnit.test("setGap cancels active keyboard drag", async (assert: Assert) => {
	dragCellGrid = await setupKeyboardDragState();
	assert.ok(dragStateOf(dragCellGrid), "Keyboard drag active before change");

	dragCellGrid.setGap("1rem");

	assert.strictEqual(
		dragStateOf(dragCellGrid),
		undefined,
		"Keyboard drag cancelled after setGap",
	);
	assert.strictEqual(dragCellGrid.getGap(), "1rem", "Property updated");
});

QUnit.test("setColumns is a no-op when no drag is active", async (assert: Assert) => {
	dragCellGrid = createCellGrid({ columns: 4, rows: 3, dragDropEnabled: true });
	dragCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	dragCellGrid.setColumns(6);

	assert.strictEqual(dragCellGrid.getColumns(), 6, "Property updated normally");
});

QUnit.test("setting same value does not cancel keyboard drag", async (assert: Assert) => {
	dragCellGrid = await setupKeyboardDragState();
	assert.ok(dragStateOf(dragCellGrid), "Keyboard drag active");

	dragCellGrid.setColumns(4);

	assert.ok(
		dragStateOf(dragCellGrid),
		"Keyboard drag still active after setting same columns value",
	);
});

// ============================================================
// Module: CellGrid - regression: resize cancellation on dimension change
// ============================================================

let resizeCellGrid: InstanceType<typeof CellGrid> | undefined;
const resizeHooks = {
	afterEach: () => {
		if (resizeCellGrid && !resizeCellGrid.isDestroyed()) resizeCellGrid.destroy();
		resizeCellGrid = undefined;
	},
};
QUnit.module("CellGrid - regression: resize cancellation on dimension change", resizeHooks);

const dispatchKey = (target: Element, key: string, code: string, shiftKey = false): void => {
	target.dispatchEvent(
		new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, code, shiftKey }),
	);
};

const enterResizeAndGrow = async (t: InstanceType<typeof CellGrid>): Promise<HTMLElement> => {
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true); // enter resize mode at 1x1
	dispatchKey(cell, "ArrowRight", "ArrowRight"); // proposed colSpan -> 2
	await nextUIUpdate();
	return cell;
};

const indicatorVisible = (t: InstanceType<typeof CellGrid>): boolean => {
	const node = t.getDomRef("dropIndicator") as HTMLElement | null;
	return !!node && !node.classList.contains("ui5MiscUtilCellGridDropIndicator--hidden");
};

const setupResizeFixture = async (): Promise<InstanceType<typeof CellGrid>> => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t;
};

QUnit.test("setColumns cancels active keyboard resize", async (assert: Assert) => {
	resizeCellGrid = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeCellGrid);
	assert.ok(indicatorVisible(resizeCellGrid), "Indicator visible during resize");

	resizeCellGrid.setColumns(6);
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeCellGrid), "Indicator hidden after setColumns");
	dispatchKey(cell, " ", "Space"); // would commit if mode were still active
	assert.strictEqual(
		resizeCellGrid.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setRows cancels active keyboard resize", async (assert: Assert) => {
	resizeCellGrid = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeCellGrid);
	assert.ok(indicatorVisible(resizeCellGrid), "Indicator visible during resize");

	resizeCellGrid.setRows(5);
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeCellGrid), "Indicator hidden after setRows");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeCellGrid.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setRotation cancels active keyboard resize", async (assert: Assert) => {
	resizeCellGrid = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeCellGrid);
	assert.ok(indicatorVisible(resizeCellGrid), "Indicator visible during resize");

	resizeCellGrid.setRotation(90);
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeCellGrid), "Indicator hidden after setRotation");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeCellGrid.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setCellWidth cancels active keyboard resize", async (assert: Assert) => {
	resizeCellGrid = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeCellGrid);
	assert.ok(indicatorVisible(resizeCellGrid), "Indicator visible during resize");

	resizeCellGrid.setCellWidth("8rem");
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeCellGrid), "Indicator hidden after setCellWidth");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeCellGrid.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setCellHeight cancels active keyboard resize", async (assert: Assert) => {
	resizeCellGrid = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeCellGrid);
	assert.ok(indicatorVisible(resizeCellGrid), "Indicator visible during resize");

	resizeCellGrid.setCellHeight("6rem");
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeCellGrid), "Indicator hidden after setCellHeight");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeCellGrid.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setGap cancels active keyboard resize", async (assert: Assert) => {
	resizeCellGrid = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeCellGrid);
	assert.ok(indicatorVisible(resizeCellGrid), "Indicator visible during resize");

	resizeCellGrid.setGap("1rem");
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeCellGrid), "Indicator hidden after setGap");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeCellGrid.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

// ============================================================
// Module: CellGrid - placementMode
// ============================================================

// Internals cast retained only for `_findSwapPosition`. The swap algorithm is
// pure logic worth testing in isolation; routing it through a full simulated
// keyboard drag (Space -> arrows -> Enter) per test would couple coverage to
// rendering and add ~40 lines of setup per case for no behavior gain.
interface SwapFrame {
	parent: CellGridItem | null;
	items: CellGridItem[];
	columns: number;
	rows: number;
	rotation: number;
}
interface CellGridSwapInternals {
	_findSwapPosition(
		draggedId: string,
		draggedColSpan: number,
		draggedRowSpan: number,
		targetCol: number,
		targetRow: number,
		occItem: CellGridItem,
		sourceCol: number,
		sourceRow: number,
		frame: SwapFrame,
	): { column: number; row: number } | null;
}
const swapInternals = (t: InstanceType<typeof CellGrid>): CellGridSwapInternals =>
	t as unknown as CellGridSwapInternals;

/** The root coordinate frame of `t`, as `_findSwapPosition` expects it. */
const rootFrame = (t: InstanceType<typeof CellGrid>): SwapFrame => ({
	parent: null,
	items: t.getItems(),
	columns: t.getColumns(),
	rows: t.getRows(),
	rotation: t.getRotation(),
});

// Behavior-driven rotation trigger: focus the item DOM (sets _focusedItemIndex
// via the focusin listener), then dispatch a real keydown that bubbles through
// UI5's event delegation to onkeydown on the CellGrid. No internals access.
async function pressRotate(item: CellGridItem, repeat = false): Promise<void> {
	const dom = item.getDomRef() as HTMLElement | null;
	if (!dom) throw new Error("Item not rendered; call placeAt + nextUIUpdate first");
	dom.focus();
	await nextUIUpdate();
	dom.dispatchEvent(
		new KeyboardEvent("keydown", { key: "r", bubbles: true, cancelable: true, repeat }),
	);
	await nextUIUpdate();
}

let pmCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - placementMode", {
	afterEach: () => {
		if (pmCellGrid && !pmCellGrid.isDestroyed()) pmCellGrid.destroy();
		pmCellGrid = undefined;
	},
});

QUnit.test("default placementMode is NearestFit", (assert: Assert) => {
	pmCellGrid = createCellGrid();
	assert.strictEqual(pmCellGrid.getPlacementMode(), "NearestFit", "Default is NearestFit");
});

QUnit.test(
	"Strict: rotation blocked when rotated footprint doesn't fit",
	async (assert: Assert) => {
		// 2x1 item at (1,2) in a 2x2 grid. Rotating to 1x2 spans col 1 rows 2-3, OOB.
		pmCellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			placementMode: "Strict",
			rotateEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 1 })],
		});
		pmCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmCellGrid.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(item.getRotation(), 0, "Rotation blocked in Strict when OOB");
		assert.strictEqual(item.getColumn(), 1, "Column unchanged");
		assert.strictEqual(item.getRow(), 2, "Row unchanged");
	},
);

QUnit.test(
	"NearestFit: rotation repositions item when footprint doesn't fit at current",
	async (assert: Assert) => {
		// 1x2 at (3,1) in a 3x2 grid. Rotating to 2x1 at (3,1) spans cols 3-4 row 1, OOB.
		// NearestFit shifts to (2,1) distance 1, within cap 2.
		pmCellGrid = createCellGrid({
			columns: 3,
			rows: 2,
			placementMode: "NearestFit",
			rotateEnabled: true,
			items: [createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 2 })],
		});
		pmCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmCellGrid.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(item.getRotation(), 90, "Rotation applied");
		assert.ok(
			item.getColumn() !== 3 || item.getRow() !== 1,
			"Item repositioned (not at original)",
		);
		const dist = Math.abs(item.getColumn() - 3) + Math.abs(item.getRow() - 1);
		assert.ok(dist <= 2, "Shift within cap 2");
		await pressRotate(item, true);
		assert.strictEqual(item.getRotation(), 90, "holding R does not rotate a second time");
	},
);

QUnit.test("NearestFit: an immovable item is not shifted to rotate", async (assert: Assert) => {
	// Same layout as the reposition test above; movable=false forbids the shift.
	pmCellGrid = createCellGrid({
		columns: 3,
		rows: 2,
		placementMode: "NearestFit",
		rotateEnabled: true,
		items: [
			createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 2, movable: false }),
		],
	});
	pmCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const item = pmCellGrid.getItems()[0];
	await pressRotate(item);

	assert.strictEqual(item.getRotation(), 0, "Rotation blocked");
	assert.strictEqual(item.getColumn(), 3, "Column unchanged");
	assert.strictEqual(item.getRow(), 1, "Row unchanged");
});

QUnit.test("NearestFit: rotation blocked when no free slot within cap", async (assert: Assert) => {
	// 1x3 at (3,1) in 3x3 grid. Rotating to 3x1 needs 3 contiguous cols at some row.
	// All other rows filled with 2x1 + would still need col 3 vacant -> no slot.
	pmCellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		placementMode: "NearestFit",
		rotateEnabled: true,
		items: [
			createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 3 }),
			createItem({ key: "f1", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			createItem({ key: "f2", column: 1, row: 2, columnSpan: 2, rowSpan: 1 }),
			createItem({ key: "f3", column: 1, row: 3, columnSpan: 2, rowSpan: 1 }),
		],
	});
	pmCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const item = pmCellGrid.getItems()[0];
	await pressRotate(item);

	assert.strictEqual(item.getRotation(), 0, "Rotation blocked - no free slot");
	assert.strictEqual(item.getColumn(), 3, "Column unchanged");
	assert.strictEqual(item.getRow(), 1, "Row unchanged");
});

QUnit.test("rotateRequested event: newColumn/newRow present always", async (assert: Assert) => {
	pmCellGrid = createCellGrid({
		columns: 2,
		rows: 2,
		placementMode: "Strict",
		rotateEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 })],
	});
	pmCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload: CellGrid$RotateRequestedEventParameters | undefined;
	pmCellGrid.attachRotateRequested((e) => {
		payload = e.getParameters();
	});

	const item = pmCellGrid.getItems()[0];
	await pressRotate(item);

	assert.ok(payload, "Event fired");
	assert.strictEqual(payload!.oldColumn, 1, "oldColumn = current");
	assert.strictEqual(payload!.oldRow, 1, "oldRow = current");
	assert.strictEqual(payload!.newColumn, 1, "newColumn = current (no shift)");
	assert.strictEqual(payload!.newRow, 1, "newRow = current (no shift)");
});

QUnit.test(
	"rotateRequested event: newColumn/newRow reflect shift in NearestFit",
	async (assert: Assert) => {
		pmCellGrid = createCellGrid({
			columns: 3,
			rows: 2,
			placementMode: "NearestFit",
			rotateEnabled: true,
			items: [createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 2 })],
		});
		pmCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: CellGrid$RotateRequestedEventParameters | undefined;
		pmCellGrid.attachRotateRequested((e) => {
			payload = e.getParameters();
		});

		const item = pmCellGrid.getItems()[0];
		await pressRotate(item);

		assert.ok(payload, "Event fired");
		assert.deepEqual(
			{
				oldColumn: payload?.oldColumn,
				oldRow: payload?.oldRow,
				newColumn: payload?.newColumn,
				newRow: payload?.newRow,
			},
			{ oldColumn: 3, oldRow: 1, newColumn: 2, newRow: 1 },
			"Old and shifted positions reported in event",
		);
	},
);

QUnit.test("Strict swap: returns source when displaced fits there", (assert: Assert) => {
	// Dragged a at (1,1), displaced b at (2,1). Drop target (2,1).
	// Strict: displaced must fit at source (1,1), which is empty after dragged moves. Fits.
	pmCellGrid = createCellGrid({
		columns: 4,
		rows: 2,
		placementMode: "Strict",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
		],
	});
	const items = pmCellGrid.getItems();
	const result = swapInternals(pmCellGrid)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		1,
		items[1],
		1,
		1,
		rootFrame(pmCellGrid),
	);
	assert.deepEqual(result, { column: 1, row: 1 }, "Strict returns source position");
});

QUnit.test("Strict swap: returns null when source occupied", (assert: Assert) => {
	// Dragged a at (1,1) 1x1. Displaced b at (2,1) 2x1 (spans cols 2-3). Drop target (2,1).
	// Source of dragged is (1,1); displaced b is 2x1 and at (1,1) would span cols 1-2
	// but dragged-at-target occupies col 2. Strict blocks.
	pmCellGrid = createCellGrid({
		columns: 4,
		rows: 2,
		placementMode: "Strict",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
		],
	});
	const items = pmCellGrid.getItems();
	const result = swapInternals(pmCellGrid)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		1,
		items[1],
		1,
		1,
		rootFrame(pmCellGrid),
	);
	assert.strictEqual(result, null, "Strict returns null when source conflicts with dragged");
});

QUnit.test(
	"Strict swap: shifts occupant anchor so footprint contains source (1x1→top of 1x2)",
	(assert: Assert) => {
		// Tall 1x2 occupant spans (col 3, rows 1-2). Small 1x1 dragged at (col 3, row 3).
		// User targets (3, 1); dragged fits there. Literal anchor-swap would place the
		// tall at (3, 3) which overflows row 4; shifted anchor (3, 2) fits and its
		// footprint (3, 2-3) still contains the source cell (3, 3).
		pmCellGrid = createCellGrid({
			columns: 3,
			rows: 3,
			placementMode: "Strict",
			items: [
				createItem({ key: "tall", column: 3, row: 1, columnSpan: 1, rowSpan: 2 }),
				createItem({ key: "small", column: 3, row: 3, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmCellGrid.getItems();
		const result = swapInternals(pmCellGrid)._findSwapPosition(
			items[1].getId(),
			1,
			1,
			3,
			1,
			items[0],
			3,
			3,
			rootFrame(pmCellGrid),
		);
		assert.deepEqual(result, { column: 3, row: 2 }, "occupant shifts up to contain source");
	},
);

QUnit.test(
	"Strict swap: shifts occupant anchor horizontally (1x1→left of 2x1)",
	(assert: Assert) => {
		// Wide 2x1 occupant spans (cols 2-3, row 1), 4-col grid. Small 1x1 at (col 4, row 1).
		// Target (2, 1); literal anchor-swap puts wide at (4, 1) which overflows col 5;
		// shifted anchor (3, 1) fits and the footprint (3-4, 1) still contains source col 4.
		pmCellGrid = createCellGrid({
			columns: 4,
			rows: 1,
			placementMode: "Strict",
			items: [
				createItem({ key: "wide", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "small", column: 4, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmCellGrid.getItems();
		const result = swapInternals(pmCellGrid)._findSwapPosition(
			items[1].getId(),
			1,
			1,
			2,
			1,
			items[0],
			4,
			1,
			rootFrame(pmCellGrid),
		);
		assert.deepEqual(result, { column: 3, row: 1 }, "occupant shifts right to contain source");
	},
);

QUnit.test(
	"Strict swap: literal anchor preferred when it fits (regression for same-span)",
	(assert: Assert) => {
		// Two 1x1 items; anchor-search must still prefer the literal (source) anchor
		// over any equivalent shifted alternative.
		pmCellGrid = createCellGrid({
			columns: 3,
			rows: 1,
			placementMode: "Strict",
			items: [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmCellGrid.getItems();
		const result = swapInternals(pmCellGrid)._findSwapPosition(
			items[0].getId(),
			1,
			1,
			2,
			1,
			items[1],
			1,
			1,
			rootFrame(pmCellGrid),
		);
		assert.deepEqual(result, { column: 1, row: 1 }, "literal anchor-swap used");
	},
);

QUnit.test(
	"NearestFit swap (regression): finds alternative when source blocked",
	(assert: Assert) => {
		// Use same layout as above. NearestFit should find an alternative position for the displaced.
		pmCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			placementMode: "NearestFit",
			items: [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
			],
		});
		const items = pmCellGrid.getItems();
		const result = swapInternals(pmCellGrid)._findSwapPosition(
			items[0].getId(),
			1,
			1,
			2,
			1,
			items[1],
			1,
			1,
			rootFrame(pmCellGrid),
		);
		assert.ok(result, "NearestFit found a position");
	},
);

QUnit.test("NearestFit swap integration: displaced prefers axis-aligned slot", (assert: Assert) => {
	// 3x3 grid:
	//   col 1 row 1: dragged (1x1)
	//   col 2 row 2: displaced (1x1)
	// Drag from (1,1) to (2,2); mixed direction. Source vacancy is (1,1).
	// Vertical-dominant tie goes to vertical: tier 0 candidates share col 1
	// and are toward-source (rows 1 or anything with dr <= 0 from source (1,1)).
	// (1,1) is the source itself; free after dragged moves, so displaced
	// lands there. Verifies the source-vacancy-first intuition end-to-end.
	pmCellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		placementMode: "NearestFit",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }),
		],
	});
	const items = pmCellGrid.getItems();
	const result = swapInternals(pmCellGrid)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		2,
		items[1],
		1,
		1,
		rootFrame(pmCellGrid),
	);
	assert.deepEqual(result, { column: 1, row: 1 }, "Displaced lands at the vacated source slot");
});

QUnit.test(
	"NearestFit rotation: cap scales with item footprint (piece-relative)",
	async (assert: Assert) => {
		// 5x5 grid, 1x3 item at col 5 rows 1-3. Rotating to 3x1 at (5,1) spans
		// cols 5-7 row 1, OOB. Nearest 3x1 slot: (3,1) distance 2.
		// Cap for 3x1: max(2, ceil(max(3,1)/2)=2) = 2. Allowed.
		pmCellGrid = createCellGrid({
			columns: 5,
			rows: 5,
			placementMode: "NearestFit",
			rotateEnabled: true,
			items: [createItem({ key: "a", column: 5, row: 1, columnSpan: 1, rowSpan: 3 })],
		});
		pmCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmCellGrid.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(item.getRotation(), 90, "Rotation applied within cap");
		assert.strictEqual(item.getColumn(), 3, "Shifted to nearest valid column");
		assert.strictEqual(item.getRow(), 1, "Row unchanged");
	},
);

QUnit.test(
	"NearestFit rotation: small item on large grid does not teleport",
	async (assert: Assert) => {
		// 20x20 grid, 1x4 item at (20,1) rows 1-4. Rotate to 4x1 at (20,1) cols
		// 20-23 -> OOB. Cap for 4x1 = max(2, ceil(4/2)=2) = 2. Nearest 4x1 slot
		// from (20,1) is (17,1), distance 3. 3 > 2 -> blocked. The piece-relative
		// cap prevents the item from teleporting across a sparse large grid.
		pmCellGrid = createCellGrid({
			columns: 20,
			rows: 20,
			placementMode: "NearestFit",
			rotateEnabled: true,
			items: [createItem({ key: "a", column: 20, row: 1, columnSpan: 1, rowSpan: 4 })],
		});
		pmCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmCellGrid.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(
			item.getRotation(),
			0,
			"Rotation blocked - cap is piece-relative, not grid-relative",
		);
		assert.strictEqual(item.getColumn(), 20, "Column unchanged - no teleport");
	},
);

QUnit.test("NearestFit rotation: very large item gets adequate leeway", async (assert: Assert) => {
	// 25x25 grid, 1x20 item at (16,1) rows 1-20. Rotate to 20x1 at (16,1) cols
	// 16-35 -> OOB. Cap for 20x1 = max(2, ceil(20/2)=10) = 10. Nearest 20x1 slot
	// (cols 1..6, row 1..25) from (16,1) is (6,1), distance 10. Equals cap ->
	// accepted. Validates that the formula scales up for genuinely large items
	// rather than capping them at the small-item floor.
	pmCellGrid = createCellGrid({
		columns: 25,
		rows: 25,
		placementMode: "NearestFit",
		rotateEnabled: true,
		items: [createItem({ key: "a", column: 16, row: 1, columnSpan: 1, rowSpan: 20 })],
	});
	pmCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const item = pmCellGrid.getItems()[0];
	await pressRotate(item);

	assert.strictEqual(item.getRotation(), 90, "Rotation applied at cap boundary");
	assert.strictEqual(item.getColumn(), 6, "Shifted to nearest valid column");
	assert.strictEqual(item.getRow(), 1, "Row unchanged");
});

// ============================================================
// Module: CellGrid - drag lifecycle events (dragStart / dragEnd)
// ============================================================

async function pressKey(item: CellGridItem, key: string): Promise<void> {
	const dom = item.getDomRef() as HTMLElement | null;
	if (!dom) throw new Error("Item not rendered; call placeAt + nextUIUpdate first");
	dom.focus();
	await nextUIUpdate();
	dom.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
	await nextUIUpdate();
}

let dragLifecycleCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - drag lifecycle events", {
	afterEach: () => {
		if (dragLifecycleCellGrid && !dragLifecycleCellGrid.isDestroyed())
			dragLifecycleCellGrid.destroy();
		dragLifecycleCellGrid = undefined;
	},
});

QUnit.test("a filtered pickup cell keeps the keyboard drag active on Space", async (assert) => {
	const item = createItem({ key: "A", column: 1, row: 1 });
	const grid = createCellGrid({
		columns: 3,
		rows: 1,
		dragDropEnabled: true,
		items: [item],
		dropFilter: (_item: CellGridItem, column: number) => column !== 1,
	});
	dragLifecycleCellGrid = grid;
	grid.attachDropRequested(() => assert.step("request"));
	grid.attachDrop(() => assert.step("drop"));
	grid.attachDragEnd(() => assert.step("end"));
	grid.placeAt("qunit-fixture");
	await nextUIUpdate();
	await pressKey(item, " ");
	assert.ok(
		grid
			.getDomRef("dropIndicator")
			?.classList.contains("ui5MiscUtilCellGridDropIndicator--blocked"),
	);
	await pressKey(item, " ");
	assert.verifySteps([]);
	await pressKey(item, "ArrowRight");
	await pressKey(item, " ");
	assert.verifySteps(["request", "drop", "end"]);
	assert.strictEqual(item.getColumn(), 2);
});

QUnit.test("dragStart fires on keyboard pickup with source coords", async (assert: Assert) => {
	dragLifecycleCellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 2 })],
	});
	dragLifecycleCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload: CellGrid$DragStartEventParameters | undefined;
	dragLifecycleCellGrid.attachDragStart((e) => {
		payload = e.getParameters();
	});

	const item = dragLifecycleCellGrid.getItems()[0];
	await pressKey(item, " ");

	assert.ok(payload, "dragStart fired");
	assert.strictEqual(payload!.draggedItem, item, "Payload references the picked item");
	assert.strictEqual(payload!.sourceColumn, 2, "Source column reported");
	assert.strictEqual(payload!.sourceRow, 2, "Source row reported");
	assert.ok(dragStateOf(dragLifecycleCellGrid), "Keyboard drag state established");
});

QUnit.test("dragStart preventDefault blocks keyboard pickup", async (assert: Assert) => {
	dragLifecycleCellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 2 })],
	});
	dragLifecycleCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	dragLifecycleCellGrid.attachDragStart((e) => e.preventDefault());

	const item = dragLifecycleCellGrid.getItems()[0];
	await pressKey(item, " ");

	assert.notOk(dragStateOf(dragLifecycleCellGrid), "Pickup blocked - no keyboard drag state");
});

QUnit.test("dragEnd fires on Escape cancel", async (assert: Assert) => {
	dragLifecycleCellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1 })],
	});
	dragLifecycleCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	let endPayload: CellGrid$DragEndEventParameters | undefined;
	dragLifecycleCellGrid.attachDragEnd((e) => {
		endPayload = e.getParameters();
	});

	const item = dragLifecycleCellGrid.getItems()[0];
	await pressKey(item, " "); // pickup
	assert.ok(dragStateOf(dragLifecycleCellGrid), "Drag state set");
	await pressKey(item, "Escape"); // cancel

	assert.ok(endPayload, "dragEnd fired on cancel");
	assert.strictEqual(endPayload!.draggedItem, item, "dragEnd carries the cancelled item");
	assert.notOk(dragStateOf(dragLifecycleCellGrid), "Drag state cleared");
});

QUnit.test(
	"dragStart and dragEnd payloads carry the originating native event polymorphically",
	async (assert: Assert) => {
		// Keyboard pickup / Escape -> browserEvent is the originating
		// KeyboardEvent. Mouse paths would deliver a DragEvent here
		// (covered by the mouse-drag pixel-mapping suite).
		dragLifecycleCellGrid = createCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1 })],
		});
		dragLifecycleCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let startPayload: CellGrid$DragStartEventParameters | undefined;
		let endPayload: CellGrid$DragEndEventParameters | undefined;
		dragLifecycleCellGrid.attachDragStart((e) => {
			startPayload = e.getParameters();
		});
		dragLifecycleCellGrid.attachDragEnd((e) => {
			endPayload = e.getParameters();
		});

		const item = dragLifecycleCellGrid.getItems()[0];
		await pressKey(item, " ");
		await pressKey(item, "Escape");

		assert.ok(
			startPayload?.browserEvent instanceof KeyboardEvent,
			"Keyboard dragStart browserEvent is the originating KeyboardEvent",
		);
		assert.ok(
			endPayload?.browserEvent instanceof KeyboardEvent,
			"Keyboard dragEnd browserEvent is the Escape KeyboardEvent",
		);
	},
);

// ============================================================
// Module: CellGrid - keys from nested controls
// ============================================================

let nestedKeysCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - keys from nested controls", {
	afterEach: () => {
		if (nestedKeysCellGrid && !nestedKeysCellGrid.isDestroyed()) nestedKeysCellGrid.destroy();
		nestedKeysCellGrid = undefined;
	},
});

QUnit.test(
	"keys typed into a header or item-content control stay with that control",
	async (assert: Assert) => {
		const headerInput = new Input();
		const contentInput = new Input();
		nestedKeysCellGrid = createCellGrid({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			resizeEnabled: true,
			header: [headerInput],
			items: [
				createItem({ key: "a", column: 1, row: 1, content: [contentInput] }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		nestedKeysCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const keys: KeyboardEventInit[] = [
			{ key: "r" },
			{ key: " " },
			{ key: " ", shiftKey: true },
			{ key: "ArrowRight" },
			{ key: "ArrowLeft" },
			{ key: "ArrowDown" },
			{ key: "ArrowUp" },
			{ key: "Home" },
			{ key: "End" },
		];
		for (const [name, input] of [
			["header", headerInput],
			["content", contentInput],
		] as const) {
			const inner = input.getFocusDomRef() as HTMLElement;
			for (const init of keys) {
				inner.focus();
				const event = new KeyboardEvent("keydown", {
					bubbles: true,
					cancelable: true,
					...init,
				});
				inner.dispatchEvent(event);
				const label = `${name} input, key "${init.key}"${init.shiftKey ? " + Shift" : ""}`;
				assert.notOk(event.defaultPrevented, `${label}: default action kept`);
				assert.strictEqual(document.activeElement, inner, `${label}: focus stays`);
			}
		}
		await nextUIUpdate();

		assert.strictEqual(nestedKeysCellGrid.getItems()[0].getRotation(), 0, "no rotation");
		assert.notOk(dragStateOf(nestedKeysCellGrid), "no keyboard drag picked up");
		assert.notOk(keyboardResizeOf(nestedKeysCellGrid), "no keyboard resize entered");
	},
);

QUnit.test(
	"R with Ctrl, Cmd or Alt on a focused cell is left to the browser",
	async (assert: Assert) => {
		nestedKeysCellGrid = createCellGrid({
			columns: 3,
			rows: 3,
			items: [createItem({ key: "a", column: 1, row: 1 })],
		});
		nestedKeysCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = nestedKeysCellGrid.getItems()[0];
		const cell = item.getDomRef() as HTMLElement;
		cell.focus();
		for (const modifier of ["ctrlKey", "metaKey", "altKey"] as const) {
			const event = new KeyboardEvent("keydown", {
				key: "r",
				bubbles: true,
				cancelable: true,
				[modifier]: true,
			});
			cell.dispatchEvent(event);
			assert.notOk(event.defaultPrevented, `${modifier}: default action (e.g. reload) kept`);
		}
		await nextUIUpdate();
		assert.strictEqual(item.getRotation(), 0, "item not rotated");
	},
);

// ============================================================
// Module: CellGrid - swap displacement animation
// ============================================================
let animCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - swap displacement animation", {
	afterEach: () => {
		if (animCellGrid && !animCellGrid.isDestroyed()) animCellGrid.destroy();
		animCellGrid = undefined;
	},
});

async function performKeyboardSwap(
	draggedItem: CellGridItem,
	steps: ReadonlyArray<string>,
): Promise<void> {
	await pressKey(draggedItem, " ");
	for (const step of steps) {
		await pressKey(draggedItem, step);
	}
	await pressKey(draggedItem, " ");
}

function getSwapAnimations(dom: HTMLElement): Animation[] {
	return dom.getAnimations().filter((a) => a.id === SWAP_ANIMATION_ID);
}

QUnit.test("swap creates a Web Animations FLIP on the displaced item", async (assert: Assert) => {
	animCellGrid = createCellGrid({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		swapMode: "Single",
		items: [
			createItem({ key: "a", column: 1, row: 1 }),
			createItem({ key: "b", column: 2, row: 1 }),
		],
	});
	animCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a, b] = animCellGrid.getItems();
	await performKeyboardSwap(a, ["ArrowRight"]);

	const bDom = b.getDomRef() as HTMLElement;
	const swapAnims = getSwapAnimations(bDom);
	assert.strictEqual(swapAnims.length, 1, "Exactly one swap animation on the displaced item");
	assert.strictEqual(swapAnims[0].playState, "running", "Animation is running");
});

QUnit.test(
	"swap animation fires under Strict placementMode too (mode-agnostic)",
	async (assert: Assert) => {
		// Animation lives in _updateItemPositions and fires whenever a swap
		// commits, regardless of how _findSwapPosition computed the
		// destination. Strict and NearestFit both lead through the same
		// commit path; the animation must fire in both.
		animCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			placementMode: "Strict",
			dragDropEnabled: true,
			swapMode: "Single",
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		animCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = animCellGrid.getItems();
		// Under Strict, b (1x1) must fit at a's source (1,1); it does.
		await performKeyboardSwap(a, ["ArrowRight"]);

		const bDom = b.getDomRef() as HTMLElement;
		assert.strictEqual(
			getSwapAnimations(bDom).length,
			1,
			"Strict-mode swap also triggers FLIP on the displaced item",
		);
		assert.strictEqual(b.getColumn(), 1, "b moved to a's source under Strict");
	},
);

QUnit.test(
	"animation skipped when ControlBehavior.getAnimationMode() is 'none'",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(ControlBehavior, "getAnimationMode").returns("none");
		animCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Single",
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		animCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = animCellGrid.getItems();
		await performKeyboardSwap(a, ["ArrowRight"]);

		const bDom = b.getDomRef() as HTMLElement;
		assert.strictEqual(
			getSwapAnimations(bDom).length,
			0,
			"No swap animation when animation mode is 'none'",
		);
	},
);

QUnit.test("animation skipped when no displacement happens (move-only)", async (assert: Assert) => {
	animCellGrid = createCellGrid({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		swapMode: "Single",
		items: [createItem({ key: "a", column: 1, row: 1 })],
	});
	animCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a] = animCellGrid.getItems();
	// Move to empty cell (3,1): no displacement, no animation candidate.
	await performKeyboardSwap(a, ["ArrowRight", "ArrowRight"]);

	const aDom = a.getDomRef() as HTMLElement;
	assert.strictEqual(getSwapAnimations(aDom).length, 0, "No swap animation on move-only");
	assert.strictEqual(a.getColumn(), 3, "Item moved to target column");
});

QUnit.test(
	"back-to-back swaps each displaced item gets its own animation",
	async (assert: Assert) => {
		// Each swap displaces a different item; each gets its own WAAPI
		// animation tagged with SWAP_ANIMATION_ID. Verifies animations are
		// per-element (via dom.getAnimations()), not globally tracked.
		// (Cancellation when the SAME item is displaced repeatedly is
		// covered by the WAAPI cancel() call in _runPendingFlip; testing
		// that case in QUnit is contrived because at swap 1 t=0 the FLIP
		// inverse keeps the item visually at its old position, so a same-
		// item swap 2 in the same microtask sees zero delta and correctly
		// no-ops. Real users get frame time between drags.)
		animCellGrid = createCellGrid({
			columns: 5,
			rows: 1,
			dragDropEnabled: true,
			swapMode: "Single",
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
				createItem({ key: "c", column: 3, row: 1 }),
			],
		});
		animCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b, c] = animCellGrid.getItems();
		// Swap 1: a → col 2 displaces b → col 1.
		await performKeyboardSwap(a, ["ArrowRight"]);
		// Swap 2: a (now col 2) → col 3 displaces c → col 2 (b's old, now free).
		await performKeyboardSwap(a, ["ArrowRight"]);

		const bDom = b.getDomRef() as HTMLElement;
		const cDom = c.getDomRef() as HTMLElement;
		const bAnims = getSwapAnimations(bDom);
		const cAnims = getSwapAnimations(cDom);
		assert.strictEqual(bAnims.length, 1, "b carries swap 1's animation, untouched by swap 2");
		assert.strictEqual(cAnims.length, 1, "c gets its own animation from swap 2");
		assert.notStrictEqual(bAnims[0], cAnims[0], "b's and c's animations are independent");
	},
);

QUnit.test("destroy cancels in-flight swap animations", async (assert: Assert) => {
	animCellGrid = createCellGrid({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		swapMode: "Single",
		items: [
			createItem({ key: "a", column: 1, row: 1 }),
			createItem({ key: "b", column: 2, row: 1 }),
		],
	});
	animCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a] = animCellGrid.getItems();
	await performKeyboardSwap(a, ["ArrowRight"]);

	const [bAnim] = getSwapAnimations(animCellGrid.getItems()[1].getDomRef() as HTMLElement);
	assert.ok(bAnim, "swap animation in flight before destroy");
	animCellGrid.destroy();
	assert.strictEqual(bAnim.playState, "idle", "destroy cancelled the swap animation");
});

// ============================================================
// Module: CellGrid - mouse drag pixel-to-cell mapping (regression)
// ============================================================
//
// Regression suite for the bug where calculatePosition assumed uniform tracks
// (containerWidth / cols), producing wrong target cells whenever cellWidth was
// fixed-size (e.g. "8rem"), "auto", or any non-1fr value where the grid did
// not exactly fill its container. Mouse drag would map cursor to the wrong
// column; keyboard drag was unaffected because it operates on logical grid
// coordinates without any pixel math.
//
// These tests render a real CellGrid at various sizings and verify the
// pixel-to-cell chain (readGridGeometry + calculatePosition) lands on the
// right cell when handed a known cursor offset within a known item.

function calcCellAtClientPoint(
	t: InstanceType<typeof CellGrid>,
	clientX: number,
	clientY: number,
): { column: number; row: number } {
	// Runtime pixel-to-cell math reads from the inner `.ui5MiscUtilCellGrid__grid`
	// element, not the outer control DOM (which is a flex wrapper around header + shell).
	// Mirror that here so the test exercises the same lookup path.
	const root = t.getDomRef() as HTMLElement;
	const grid = root.querySelector(".ui5MiscUtilCellGrid__grid") as HTMLElement;
	const rect = grid.getBoundingClientRect();
	const tracks = readGridGeometry(grid);
	// Mirror the chain in _onDragStart / _onDragOver / _onDrop.
	return CellGridHelper.calculatePosition(
		t.getRotation(),
		tracks.columnTracks,
		tracks.rowTracks,
		tracks.columnGap,
		tracks.rowGap,
		clientX - rect.left,
		clientY - rect.top,
		t.getRows(),
		t.getColumns(),
	);
}

let mouseMapCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - mouse drag pixel-to-cell mapping (regression)", {
	afterEach: () => {
		if (mouseMapCellGrid && !mouseMapCellGrid.isDestroyed()) mouseMapCellGrid.destroy();
		mouseMapCellGrid = undefined;
	},
});

QUnit.test(
	"fixed cellWidth in wide container: cursor over col 4 reports col 4",
	async (assert: Assert) => {
		// The exact demo scenario: 4 cols of 8rem in a wide playground area.
		// Old uniform math would split the container width by 4 and place a
		// cursor over col 4's actual pixel range into col 2 or 3.
		mouseMapCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			cellWidth: "8rem",
			cellHeight: "8rem",
			gap: "0.25rem",
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 4, row: 1 }),
			],
		});
		mouseMapCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const b = mouseMapCellGrid.getItems().find((i) => i.getKey() === "b") as CellGridItem;
		const bRect = (b.getDomRef() as HTMLElement).getBoundingClientRect();
		const cell = calcCellAtClientPoint(mouseMapCellGrid, bRect.left + 10, bRect.top + 10);
		assert.deepEqual(cell, { column: 4, row: 1 }, "Cursor inside b maps to col 4 row 1");
	},
);

QUnit.test(
	"default cellWidth (1fr): cursor mapping correct across all columns",
	async (assert: Assert) => {
		mouseMapCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			cellWidth: "1fr",
			cellHeight: "5rem",
			items: [
				createItem({ key: "c1", column: 1, row: 1 }),
				createItem({ key: "c2", column: 2, row: 1 }),
				createItem({ key: "c3", column: 3, row: 1 }),
				createItem({ key: "c4", column: 4, row: 1 }),
			],
		});
		mouseMapCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapCellGrid.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapCellGrid,
				r.left + r.width / 2,
				r.top + r.height / 2,
			);
			assert.deepEqual(
				cell,
				{ column: item.getColumn(), row: item.getRow() },
				`1fr ${item.getKey()}: cursor center maps to its own cell`,
			);
		}
	},
);

QUnit.test(
	"larger grid (6x4) with fixed cellWidth: every cell maps to itself",
	async (assert: Assert) => {
		mouseMapCellGrid = createCellGrid({
			columns: 6,
			rows: 4,
			cellWidth: "6rem",
			cellHeight: "4rem",
			gap: "0.5rem",
			items: [
				createItem({ key: "tl", column: 1, row: 1 }),
				createItem({ key: "tr", column: 6, row: 1 }),
				createItem({ key: "br", column: 6, row: 4 }),
				createItem({ key: "bl", column: 1, row: 4 }),
				createItem({ key: "mid", column: 3, row: 2 }),
			],
		});
		mouseMapCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapCellGrid.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapCellGrid,
				r.left + r.width / 2,
				r.top + r.height / 2,
			);
			assert.deepEqual(
				cell,
				{ column: item.getColumn(), row: item.getRow() },
				`6x4 fixed-cell: ${item.getKey()} center maps to its own cell`,
			);
		}
	},
);

QUnit.test(
	"large gap is honored: cursor mapping accounts for inter-track gap",
	async (assert: Assert) => {
		// Big gap exposes any gap-ignoring math: cells' actual pixel positions
		// are offset by gap*N, but uniform math would treat positions as if
		// gap were zero.
		mouseMapCellGrid = createCellGrid({
			columns: 3,
			rows: 1,
			cellWidth: "10rem",
			cellHeight: "5rem",
			gap: "2rem",
			items: [
				createItem({ key: "left", column: 1, row: 1 }),
				createItem({ key: "mid", column: 2, row: 1 }),
				createItem({ key: "right", column: 3, row: 1 }),
			],
		});
		mouseMapCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapCellGrid.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapCellGrid,
				r.left + r.width / 2,
				r.top + r.height / 2,
			);
			assert.deepEqual(
				cell,
				{ column: item.getColumn(), row: item.getRow() },
				`Big gap: ${item.getKey()} center maps to its own cell`,
			);
		}
	},
);

QUnit.test("a drop released outside the grid tracks commits nothing", async (assert: Assert) => {
	// The drag-over path hides the indicator outside the tracks; the drop
	// must agree instead of clamping the pointer to the nearest edge cell.
	mouseMapCellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
		title: "HU-001",
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 3 })],
	});
	mouseMapCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const t = mouseMapCellGrid;
	const [a] = t.getItems();
	let dropEvents = 0;
	t.attachDropRequested(() => {
		dropEvents++;
	});
	t.attachDrop(() => {
		dropEvents++;
	});

	const grid = t.getDomRef("grid") as HTMLElement;
	const gridRect = grid.getBoundingClientRect();
	const cellRect = (a.getDomRef() as HTMLElement).getBoundingClientRect();
	const tracks = readGridGeometry(grid);
	const internals = t as unknown as {
		_onDrop(event: { getParameter(name: string): unknown }): void;
	};
	const outside = [
		{ label: "above the grid (over the header)", x: cellRect.left + 5, y: gridRect.top - 5 },
		{ label: "right of the fixed-size tracks", x: gridRect.left + 200, y: cellRect.top + 5 },
	];
	for (const { label, x, y } of outside) {
		const complexData: Record<string, unknown> = {
			cellGridStartPos: { column: 2, row: 3 },
			cellGridGridTracks: tracks,
		};
		internals._onDrop({
			getParameter(name: string): unknown {
				if (name === "dragSession")
					return { getComplexData: (key: string) => complexData[key] };
				if (name === "browserEvent") return { clientX: x, clientY: y };
				if (name === "draggedControl") return a;
				return undefined;
			},
		});
		assert.strictEqual(dropEvents, 0, `${label}: no dropRequested / drop`);
		assert.strictEqual(`${a.getColumn()},${a.getRow()}`, "2,3", `${label}: item not moved`);
	}
});

/**
 * Fires `_onDrop` with the grab at `grab` and the pointer over `cell`, in a
 * grid of 60px cells with no gap (the pointer is placed relative to `item`).
 */
function dropSpanningItemAt(
	t: InstanceType<typeof CellGrid>,
	item: CellGridItem,
	grab: { column: number; row: number },
	cell: { column: number; row: number },
): void {
	const itemRect = (item.getDomRef() as HTMLElement).getBoundingClientRect();
	const x = itemRect.left + (cell.column - item.getColumn()) * 60 + 30;
	const y = itemRect.top + (cell.row - item.getRow()) * 60 + 30;
	const grid = t.getDomRef("grid") as HTMLElement;
	const complexData: Record<string, unknown> = {
		cellGridStartPos: grab,
		cellGridGridTracks: readGridGeometry(grid),
	};
	(t as unknown as { _onDrop(event: { getParameter(name: string): unknown }): void })._onDrop({
		getParameter(name: string): unknown {
			if (name === "dragSession")
				return { getComplexData: (key: string) => complexData[key] };
			if (name === "browserEvent") return { clientX: x, clientY: y };
			if (name === "draggedControl") return item;
			return undefined;
		},
	});
}

QUnit.test(
	"regression: a spanning item grabbed off-anchor and dropped on (1,1) clamps to (1,1)",
	async (assert: Assert) => {
		// Grabbing a 2x2 item by its bottom-right cell and releasing over
		// (1,1) used to resolve to (0,0) and report a Blocked drop.
		mouseMapCellGrid = createCellGrid({
			columns: 4,
			rows: 4,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			items: [createItem({ key: "big", column: 2, row: 2, columnSpan: 2, rowSpan: 2 })],
		});
		mouseMapCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [big] = mouseMapCellGrid.getItems();
		const drops: { col: number; row: number; action: string }[] = [];
		mouseMapCellGrid.attachDrop((e) => {
			drops.push({
				col: e.getParameter("targetColumn") as number,
				row: e.getParameter("targetRow") as number,
				action: e.getParameter("action") as string,
			});
		});

		dropSpanningItemAt(mouseMapCellGrid, big, { column: 3, row: 3 }, { column: 1, row: 1 });

		assert.deepEqual(
			drops,
			[{ col: 1, row: 1, action: "Move" }],
			"drop resolves to (1,1) as a Move",
		);
		assert.strictEqual(`${big.getColumn()},${big.getRow()}`, "1,1", "item moved to (1,1)");
	},
);

QUnit.test(
	"regression: a blocked drop with no occupants does not claim the target is occupied",
	async (assert: Assert) => {
		mouseMapCellGrid = createCellGrid({
			columns: 4,
			rows: 4,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			items: [createItem({ key: "big", column: 1, row: 1, columnSpan: 2, rowSpan: 2 })],
		});
		mouseMapCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [big] = mouseMapCellGrid.getItems();
		let reason = "";
		let action = "";
		mouseMapCellGrid.attachDrop((e) => {
			action = e.getParameter("action") as string;
			reason = (e.getParameter("result") as { reason: string }).reason;
		});

		// Anchor grab released over the last column: the 2-wide item overflows.
		dropSpanningItemAt(mouseMapCellGrid, big, { column: 1, row: 1 }, { column: 4, row: 1 });

		assert.strictEqual(action, "Blocked", "out-of-bounds drop is Blocked");
		assert.notStrictEqual(
			reason,
			"Target position is occupied",
			`reason is not "occupied" (${reason})`,
		);
	},
);

// ============================================================
// Module: CellGrid - mouse drag across controls
// ============================================================

QUnit.module("CellGrid - mouse drag across controls");

QUnit.test(
	"an item dragged out of one CellGrid is not dropped into another",
	async (assert: Assert) => {
		const settings = (key: string): $CellGridSettings => ({
			columns: 3,
			rows: 1,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			items: [createItem({ key, column: 1, row: 1 })],
		});
		const source = createCellGrid(settings("a"));
		const target = createCellGrid(settings("b"));
		source.placeAt("qunit-fixture");
		target.placeAt("qunit-fixture");
		await nextUIUpdate();

		let targetDropEvents = 0;
		target.attachDropRequested(() => {
			targetDropEvents++;
		});
		target.attachDrop(() => {
			targetDropEvents++;
		});

		const [a] = source.getItems();
		const aDom = a.getDomRef() as HTMLElement;
		const aRect = aDom.getBoundingClientRect();
		const targetGrid = target.getDomRef("grid") as HTMLElement;
		const targetRect = targetGrid.getBoundingClientRect();
		const dataTransfer = new DataTransfer();
		const drag = (el: Element, type: string, x: number, y: number): void => {
			el.dispatchEvent(
				new DragEvent(type, {
					bubbles: true,
					cancelable: true,
					dataTransfer,
					clientX: x,
					clientY: y,
				}),
			);
		};
		drag(aDom, "dragstart", aRect.left + 5, aRect.top + 5);
		drag(targetGrid, "dragenter", targetRect.left + 150, targetRect.top + 5);
		drag(targetGrid, "dragover", targetRect.left + 150, targetRect.top + 5);
		drag(targetGrid, "drop", targetRect.left + 150, targetRect.top + 5);
		drag(aDom, "dragend", targetRect.left + 150, targetRect.top + 5);
		await nextUIUpdate();

		assert.strictEqual(targetDropEvents, 0, "the other CellGrid did not handle the drop");
		assert.strictEqual(a.getColumn(), 1, "the dragged item kept its column");

		// Same simulated sequence within the source still drops.
		const sourceGrid = source.getDomRef("grid") as HTMLElement;
		const sourceRect = sourceGrid.getBoundingClientRect();
		drag(aDom, "dragstart", aRect.left + 5, aRect.top + 5);
		drag(sourceGrid, "dragenter", sourceRect.left + 150, sourceRect.top + 5);
		drag(sourceGrid, "dragover", sourceRect.left + 150, sourceRect.top + 5);
		const dndIndicator = document.querySelector<HTMLElement>(".sapUiDnDIndicator");
		const dndRect = dndIndicator?.getBoundingClientRect();
		assert.ok(
			!dndRect || dndRect.width === 0 || dndRect.height === 0,
			"framework .sapUiDnDIndicator overlay is suppressed so it never occludes cells",
		);
		// Drag out to the other grid and re-enter the source within the same drag session.
		drag(targetGrid, "dragenter", targetRect.left + 150, targetRect.top + 5);
		drag(sourceGrid, "dragenter", sourceRect.left + 150, sourceRect.top + 5);
		drag(sourceGrid, "dragover", sourceRect.left + 150, sourceRect.top + 5);
		const reentryRect = document
			.querySelector<HTMLElement>(".sapUiDnDIndicator")
			?.getBoundingClientRect();
		assert.ok(
			!reentryRect || reentryRect.width === 0 || reentryRect.height === 0,
			"framework .sapUiDnDIndicator stays suppressed after drag-out and re-enter",
		);
		drag(sourceGrid, "drop", sourceRect.left + 150, sourceRect.top + 5);
		drag(aDom, "dragend", sourceRect.left + 150, sourceRect.top + 5);
		await nextUIUpdate();
		assert.strictEqual(a.getColumn(), 3, "a drop within the source moves the item");
		source.destroy();
		target.destroy();
	},
);

// ============================================================
// Module: CellGrid - swapMode (single vs multi)
// ============================================================
let swapModeCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - swapMode", {
	afterEach: () => {
		if (swapModeCellGrid && !swapModeCellGrid.isDestroyed()) swapModeCellGrid.destroy();
		swapModeCellGrid = undefined;
	},
});

QUnit.test("default swapMode is None", (assert: Assert) => {
	swapModeCellGrid = createCellGrid();
	assert.strictEqual(swapModeCellGrid.getSwapMode(), "None", "Default swapMode = None");
});

QUnit.test(
	"swapMode=Single: N=1 collision still produces a single-item swap",
	async (assert: Assert) => {
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 1,
			dragDropEnabled: true,
			swapMode: "Single",
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = swapModeCellGrid.getItems();
		await performKeyboardSwap(a, ["ArrowRight"]);

		assert.strictEqual(a.getColumn(), 2, "a moved to b's old cell");
		assert.strictEqual(b.getColumn(), 1, "b displaced to a's source");
	},
);

QUnit.test(
	"swapMode=Single: N=2 collision is blocked (drop does not commit)",
	async (assert: Assert) => {
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Single",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 4, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeCellGrid.getItems();
		// Move dragged 2x1 onto cols 3..4 where a and b both live.
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not move (blocked)");
		assert.strictEqual(a.getColumn(), 3, "a stayed");
		assert.strictEqual(b.getColumn(), 4, "b stayed");
	},
);

QUnit.test(
	"swapMode=Multi + NearestFit: two items relocate on a multi-item swap",
	async (assert: Assert) => {
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 4, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 3, "Dragged landed at col 3");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");
		const newCells = new Set([
			`${a.getColumn()},${a.getRow()}`,
			`${b.getColumn()},${b.getRow()}`,
		]);
		assert.deepEqual(
			Array.from(newCells).toSorted(),
			["1,1", "2,1"],
			"Displaced items relocated into the vacated source area",
		);
	},
);

QUnit.test(
	"swapMode=Multi + Strict: blocked when displaced items cannot tile into source",
	async (assert: Assert) => {
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			swapMode: "Multi",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 4, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 2 }),
				createItem({ key: "b", column: 3, row: 2, columnSpan: 2, rowSpan: 2 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeCellGrid.getItems();
		// Move dragged 4x1 down into row 2; would need to displace a and b into
		// source (4x1 at row 1), but a and b are 2x2 so they can't fit one row tall.
		await performKeyboardSwap(d, ["ArrowDown"]);

		assert.strictEqual(d.getRow(), 1, "Dragged stayed (blocked in Strict)");
		assert.strictEqual(a.getRow(), 2, "a stayed");
		assert.strictEqual(b.getRow(), 2, "b stayed");
	},
);

QUnit.test(
	"dropRequested payload includes displacedPlacements for swap",
	async (assert: Assert) => {
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1 }),
				createItem({ key: "b", column: 4, row: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: CellGrid$DropRequestedEventParameters | undefined;
		swapModeCellGrid.attachDropRequested((evt: CellGrid$DropRequestedEvent) => {
			payload = evt.getParameters();
		});

		const [d] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.ok(payload, "dropRequested fired");
		assert.strictEqual(payload!.action, "Swap", "Action is swap");
		const placements = payload?.displacedPlacements ?? [];
		assert.strictEqual(placements.length, 2, "Two placements reported");
		const keys = placements.map((p) => p.item.getKey()).toSorted();
		assert.deepEqual(keys, ["a", "b"], "Placements reference both displaced items by key");
		for (const p of placements) {
			assert.ok(p.column >= 1 && p.column <= 2, `${p.item.getKey()} column in source area`);
			assert.strictEqual(p.row, 1, `${p.item.getKey()} row in source area`);
		}
	},
);

QUnit.test(
	"swapMode=Multi + NearestFit: rotation onto two occupants commits as a swap",
	async (assert: Assert) => {
		// Scenario: 3x1 dragged at (1,1). Pickup, then R rotates the tentative
		// footprint to 1x3 at (1,1) spanning col 1 rows 1-3. Cells (1,2) and
		// (1,3) are occupied by two 1x1 items -> N=2 collision. Under
		// swapMode=Multi + NearestFit, the rotated drop must commit with both
		// occupants displaced into the vacated source area (cols 2-3 row 1).
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			rotateEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 1, row: 3, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeCellGrid.getItems();
		// Pickup, rotate (R cycles 0 -> 90), drop.
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged column unchanged");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");

		// NearestFit greedy picks minimum-movement placements: each 1x1
		// occupant shifts one column right of its origin rather than packing
		// into the vacated source row. Pinned to catch unintended algorithm
		// drift; the non-overlap assertion below remains the durable
		// invariant if the algorithm's tiebreak ever changes.
		const displacedCells = [
			`${a.getColumn()},${a.getRow()}`,
			`${b.getColumn()},${b.getRow()}`,
		].toSorted();
		assert.deepEqual(
			displacedCells,
			["2,2", "2,3"],
			"Occupants displaced one column right of origin (NearestFit minimum-movement)",
		);

		// Sanity: no displaced cell falls inside d's new 1x3 footprint at
		// col 1 rows 1-3, and a and b don't share a cell.
		const draggedCells = new Set(["1,1", "1,2", "1,3"]);
		for (const cell of displacedCells) {
			assert.notOk(
				draggedCells.has(cell),
				`Displaced cell ${cell} does not overlap dragged footprint`,
			);
		}
		assert.notStrictEqual(
			displacedCells[0],
			displacedCells[1],
			"Displaced occupants do not share a cell",
		);
	},
);

QUnit.test(
	"swapMode=Multi + Strict: rotation swaps when occupants tile into the source area",
	async (assert: Assert) => {
		// 3x1 dragged at (1,1), rotates to 1x3 covering col 1 rows 1-3.
		// Two 1x1 occupants at (1,2) and (1,3) -> N=2. Strict tiles them
		// into the vacated source rect (cols 2-3 row 1); exact fit, swap commits.
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			rotateEnabled: true,
			swapMode: "Multi",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2 }),
				createItem({ key: "b", column: 1, row: 3 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged column unchanged");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");
		const cells = [
			`${a.getColumn()},${a.getRow()}`,
			`${b.getColumn()},${b.getRow()}`,
		].toSorted();
		assert.deepEqual(
			cells,
			["2,1", "3,1"],
			"Strict tiles both occupants exactly into the vacated source area",
		);
	},
);

QUnit.test(
	"swapMode=Multi + Strict: rotation blocked when occupants cannot tile into the source area",
	async (assert: Assert) => {
		// 3x1 dragged at (1,1), rotates to 1x3. Occupants are two 2x1 items
		// (combined footprint 4 cells) that cannot fit into the vacated 2-cell
		// source area (cols 2-3 row 1). Strict refuses; nothing moves.
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			rotateEnabled: true,
			swapMode: "Multi",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "b", column: 1, row: 3, columnSpan: 2, rowSpan: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not commit (column)");
		assert.strictEqual(d.getRow(), 1, "Dragged did not commit (row)");
		assert.strictEqual(`${a.getColumn()},${a.getRow()}`, "1,2", "a unchanged");
		assert.strictEqual(`${b.getColumn()},${b.getRow()}`, "1,3", "b unchanged");
	},
);

QUnit.test(
	"swapMode=Single: rotation onto a single occupant still swaps (regression guard)",
	async (assert: Assert) => {
		// 2x1 dragged at (1,1) rotates to 1x2 covering col 1 rows 1-2.
		// One 1x1 occupant at (1,2) -> N=1 single-swap.
		swapModeCellGrid = createCellGrid({
			columns: 3,
			rows: 2,
			dragDropEnabled: true,
			rotateEnabled: true,
			swapMode: "Single",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.notStrictEqual(
			`${a.getColumn()},${a.getRow()}`,
			"1,2",
			"Single-swap displaced the occupant from its origin",
		);
	},
);

QUnit.test(
	"swapMode=Single + Strict: rotation refuses to displace more than one occupant",
	async (assert: Assert) => {
		// Same 3x1-rotated-to-1x3 footprint as the primary test, but Single+Strict.
		// Single mode refuses any rotation that would displace >1 occupant; Strict
		// has no shift fallback, so the drop is blocked outright and nothing moves.
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			rotateEnabled: true,
			swapMode: "Single",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2 }),
				createItem({ key: "b", column: 1, row: 3 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not commit (column)");
		assert.strictEqual(d.getRow(), 1, "Dragged did not commit (row)");
		assert.strictEqual(`${a.getColumn()},${a.getRow()}`, "1,2", "a unchanged");
		assert.strictEqual(`${b.getColumn()},${b.getRow()}`, "1,3", "b unchanged");
	},
);

QUnit.test(
	"rotation: an out-of-bounds footprint refuses the rotation entirely (no commit, spans unchanged)",
	async (assert: Assert) => {
		// 1x3 dragged in a 2-column / 3-row grid. Rotation to 3x1 needs 3 cols
		// and exceeds physical bounds. Method early-returns: no tentativeRotation
		// advance, no indicator update, dragged's persisted state is unchanged.
		swapModeCellGrid = createCellGrid({
			columns: 2,
			rows: 3,
			dragDropEnabled: true,
			rotateEnabled: true,
			items: [createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 3 })],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d] = swapModeCellGrid.getItems();
		let dropResult: CellGridDragResult | undefined;
		swapModeCellGrid.attachDrop((e) => {
			dropResult = e.getParameter("result");
		});
		await performKeyboardSwap(d, ["r"]);

		assert.ok(dropResult?.success, "Drop committed in the unrotated orientation");
		assert.strictEqual(d.getRotation(), 0, "Rotation unchanged");
		assert.strictEqual(d.getColumn(), 1, "OOB rotation did not commit (column)");
		assert.strictEqual(d.getRow(), 1, "OOB rotation did not commit (row)");
		assert.strictEqual(d.getColumnSpan(), 1, "Spans unchanged (column)");
		assert.strictEqual(d.getRowSpan(), 3, "Spans unchanged (row)");
	},
);

QUnit.test(
	"rotation: an out-of-bounds footprint is refused under every control rotation",
	async (assert: Assert) => {
		// Each item's rotated footprint overflows the logical grid by one
		// cell. Under control rotation the overflow maps to a physical start
		// <= 0, so a check on the far physical edges alone would miss it.
		const cases: { rotation: Rotation; item: $CellGridItemSettings }[] = [
			{ rotation: 90, item: { key: "d", column: 1, row: 3, columnSpan: 2, rowSpan: 1 } },
			{ rotation: 180, item: { key: "d", column: 3, row: 1, columnSpan: 1, rowSpan: 2 } },
			{ rotation: 270, item: { key: "d", column: 3, row: 1, columnSpan: 1, rowSpan: 2 } },
		];
		for (const { rotation, item } of cases) {
			const t = createCellGrid({
				columns: 3,
				rows: 3,
				rotation,
				placementMode: "Strict",
				dragDropEnabled: true,
				rotateEnabled: true,
				items: [createItem(item)],
			});
			t.placeAt("qunit-fixture");
			await nextUIUpdate();

			const [d] = t.getItems();
			await pressKey(d, " ");
			await pressKey(d, "r");
			assert.strictEqual(
				dragStateOf(t)?.tentativeRotation,
				0,
				`rotation ${rotation}: tentative rotation refused`,
			);
			await pressKey(d, " ");
			assert.strictEqual(d.getRotation(), 0, `rotation ${rotation}: item rotation unchanged`);
			assert.strictEqual(
				`${d.getColumn()},${d.getRow()}`,
				`${item.column},${item.row}`,
				`rotation ${rotation}: item position unchanged`,
			);
			t.destroy();
		}
	},
);

QUnit.test(
	"rotation: a keyboard drop that rotates without moving re-renders the rotated footprint",
	async (assert: Assert) => {
		swapModeCellGrid = createCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			rotateEnabled: true,
			items: [createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 })],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getRotation(), 90, "Rotation committed");
		const cell = d.getDomRef() as HTMLElement;
		assert.strictEqual(cell.style.gridColumn, "1 / span 1", "Cell rendered 1 column wide");
		assert.strictEqual(cell.style.gridRow, "1 / span 2", "Cell rendered 2 rows tall");
	},
);

QUnit.test(
	"dropRequested preventDefault blocks multi-item swap from committing",
	async (assert: Assert) => {
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1 }),
				createItem({ key: "b", column: 4, row: 1 }),
			],
		});
		swapModeCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		swapModeCellGrid.attachDropRequested((evt: CellGrid$DropRequestedEvent) => {
			evt.preventDefault();
		});

		const [d, a, b] = swapModeCellGrid.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not move");
		assert.strictEqual(a.getColumn(), 3, "a did not move");
		assert.strictEqual(b.getColumn(), 4, "b did not move");
	},
);

interface CellGridResolveDropInternals {
	_resolveDropAction(
		draggedItem: CellGridItem,
		targetCol: number,
		targetRow: number,
		draggedSpans: { columnSpan: number; rowSpan: number },
		targetParent?: CellGridItem | null,
	): {
		action: DropAction;
		occupyingItems: CellGridItem[];
		displacedPlacements: DisplacementPlacement[];
		targetParent: CellGridItem | null;
	};
}
const resolveDropInternals = (t: InstanceType<typeof CellGrid>): CellGridResolveDropInternals =>
	t as unknown as CellGridResolveDropInternals;

QUnit.test(
	"regression: out-of-bounds drop target with empty occupyingItems stays blocked (not silent swap with 0 displacements)",
	(assert: Assert) => {
		// Reproducer for a bug where mouse-drag could produce targetCol=0 after
		// grab-offset arithmetic. checkCollision short-circuits out-of-bounds to
		// occupyingItems=[], and findMultiItemDisplacement returns [] for empty
		// input; the Multi branch previously treated that as a successful swap,
		// committing the dragged item to the invalid target coordinate.
		const d = createItem({ key: "d", column: 2, row: 1, columnSpan: 2, rowSpan: 1 });
		const a = createItem({ key: "a", column: 1, row: 1 });
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [d, a],
		});

		const resolved = resolveDropInternals(swapModeCellGrid)._resolveDropAction(d, 0, 1, {
			columnSpan: 2,
			rowSpan: 1,
		});

		assert.strictEqual(resolved.action, "Blocked", "Out-of-bounds target is blocked");
		assert.deepEqual(resolved.occupyingItems, [], "No occupying items (out of bounds)");
		assert.deepEqual(resolved.displacedPlacements, [], "No placements");
	},
);

QUnit.test(
	"dropFilter that rejects a multi-swap demotes action to blocked and clears displacedPlacements",
	(assert: Assert) => {
		// Targets the _resolveDropAction branch that zeroes displacedPlacements
		// after the filter demotes a candidate swap to blocked. Direct internals
		// cast keeps the test tight against the logic branch rather than routing
		// through keyboard-drop (which short-circuits on indicator=blocked).
		const d = createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
		const a = createItem({ key: "a", column: 3, row: 1 });
		const b = createItem({ key: "b", column: 4, row: 1 });
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			dropFilter: () => false,
			items: [d, a, b],
		});

		const resolved = resolveDropInternals(swapModeCellGrid)._resolveDropAction(d, 3, 1, {
			columnSpan: 2,
			rowSpan: 1,
		});

		assert.strictEqual(resolved.action, "Blocked", "Filter demoted swap → blocked");
		assert.deepEqual(
			resolved.displacedPlacements,
			[],
			"displacedPlacements cleared when action is not swap",
		);
		assert.deepEqual(
			resolved.occupyingItems.map((it) => it.getKey()).toSorted(),
			["a", "b"],
			"occupyingItems still reports the items that would have been displaced",
		);
	},
);

QUnit.test(
	"dropFilter is invoked with (draggedItem, column, row, occupyingItems, displacedPlacements, targetParent)",
	(assert: Assert) => {
		const d = createItem({ key: "d", column: 1, row: 1 });
		const calls: {
			item: CellGridItem;
			column: number;
			row: number;
			occupyingItems: CellGridItem[];
			displacedPlacements: DisplacementPlacement[];
			targetParent: CellGridItem | null;
		}[] = [];
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "None",
			dropFilter: (
				item: CellGridItem,
				column: number,
				row: number,
				occupyingItems: CellGridItem[],
				displacedPlacements: DisplacementPlacement[],
				targetParent: CellGridItem | null,
			) => {
				calls.push({
					item,
					column,
					row,
					occupyingItems,
					displacedPlacements,
					targetParent,
				});
				return true;
			},
			items: [d],
		});

		resolveDropInternals(swapModeCellGrid)._resolveDropAction(d, 3, 2, {
			columnSpan: 1,
			rowSpan: 1,
		});

		assert.strictEqual(calls.length, 1, "dropFilter invoked once");
		assert.strictEqual(calls[0].item, d, "First arg is the dragged CellGridItem");
		assert.strictEqual(calls[0].column, 3, "Second arg is the target column");
		assert.strictEqual(calls[0].row, 2, "Third arg is the target row");
		assert.deepEqual(
			calls[0].occupyingItems,
			[],
			"Fourth arg is the occupyingItems list (empty for a plain move)",
		);
		assert.deepEqual(
			calls[0].displacedPlacements,
			[],
			"Fifth arg is the displacedPlacements list (empty for a plain move)",
		);
		assert.strictEqual(calls[0].targetParent, null, "Sixth arg is null for root-frame drops");
	},
);

QUnit.test(
	"dropFilter receives targetParent container for inner-frame drops and can block them",
	(assert: Assert) => {
		const container = createItem({
			key: "box",
			column: 1,
			row: 1,
			innerColumns: 2,
			innerRows: 2,
		});
		const item = createItem({ key: "i", column: 2, row: 1 });
		let seenParent: CellGridItem | null | undefined;
		swapModeCellGrid = createCellGrid({
			columns: 3,
			rows: 2,
			dragDropEnabled: true,
			dropFilter: (
				_item: CellGridItem,
				_column: number,
				_row: number,
				_occupying: CellGridItem[],
				_displaced: DisplacementPlacement[],
				targetParent: CellGridItem | null,
			) => {
				seenParent = targetParent;
				return targetParent === null;
			},
			items: [container, item],
		});

		const inner = resolveDropInternals(swapModeCellGrid)._resolveDropAction(
			item,
			1,
			1,
			{ columnSpan: 1, rowSpan: 1 },
			container,
		);
		assert.strictEqual(seenParent, container, "dropFilter receives container as targetParent");
		assert.strictEqual(
			inner.action,
			"Blocked",
			"returning false for inner frame blocks the drop",
		);
	},
);

QUnit.test(
	"dropFilter receives populated occupyingItems and displacedPlacements on a swap",
	(assert: Assert) => {
		const d = createItem({ key: "d", column: 1, row: 1 });
		const occ = createItem({ key: "occ", column: 3, row: 1 });
		const calls: {
			occupyingItems: CellGridItem[];
			displacedPlacements: DisplacementPlacement[];
		}[] = [];
		swapModeCellGrid = createCellGrid({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Single",
			dropFilter: (
				_item: CellGridItem,
				_column: number,
				_row: number,
				occupyingItems: CellGridItem[],
				displacedPlacements: DisplacementPlacement[],
			) => {
				calls.push({ occupyingItems, displacedPlacements });
				return true;
			},
			items: [d, occ],
		});

		resolveDropInternals(swapModeCellGrid)._resolveDropAction(d, 3, 1, {
			columnSpan: 1,
			rowSpan: 1,
		});

		assert.strictEqual(calls.length, 1, "dropFilter invoked once");
		assert.deepEqual(
			calls[0].occupyingItems.map((it) => it.getKey()),
			["occ"],
			"occupyingItems exposed to filter on swap",
		);
		assert.strictEqual(
			calls[0].displacedPlacements.length,
			1,
			"displacedPlacements exposed to filter on swap",
		);
		assert.strictEqual(
			calls[0].displacedPlacements[0].item,
			occ,
			"Placement references the displaced item",
		);
	},
);

QUnit.module("CellGrid - findNearestFreePosition");

QUnit.test("returns the anchor cell itself when it is free", (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const cellGrid = createCellGrid({ columns: 4, rows: 3, items: [a] });
	const spot = cellGrid.findNearestFreePosition(3, 2, 1, 1);
	assert.deepEqual(spot, { column: 3, row: 2 }, "Free anchor returned unchanged");
});

QUnit.test("returns the nearest free cell when the anchor is occupied", (assert: Assert) => {
	const a = createItem({ key: "a", column: 2, row: 2 });
	const cellGrid = createCellGrid({ columns: 4, rows: 3, items: [a] });
	const spot = cellGrid.findNearestFreePosition(2, 2, 1, 1);
	assert.ok(spot !== null, "A nearby free spot exists");
	assert.notDeepEqual(spot, { column: 2, row: 2 }, "Did not return the occupied anchor");
});

QUnit.test("excludeId lets the item's own footprint be ignored", (assert: Assert) => {
	const a = createItem({ key: "a", column: 2, row: 2 });
	const cellGrid = createCellGrid({ columns: 2, rows: 2, items: [a] });
	// Grid is 2x2 and "a" occupies one cell; without excludeId, the anchor at
	// (2,2) is blocked by `a` itself. With excludeId, the anchor is free.
	const withoutExclude = cellGrid.findNearestFreePosition(2, 2, 1, 1);
	const withExclude = cellGrid.findNearestFreePosition(2, 2, 1, 1, a.getId());
	assert.notDeepEqual(withoutExclude, { column: 2, row: 2 }, "Anchor blocked without exclude");
	assert.deepEqual(
		withExclude,
		{ column: 2, row: 2 },
		"Anchor free once item is excluded from the scan",
	);
});

QUnit.test("returns null when no cell in the grid fits the rectangle", (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const cellGrid = createCellGrid({ columns: 2, rows: 2, items: [a] });
	const spot = cellGrid.findNearestFreePosition(1, 1, 2, 2);
	assert.strictEqual(spot, null, "No 2x2 fit on a 2x2 grid with an item present");
});
QUnit.module("CellGrid accent");

QUnit.test("accent property emits the expected modifier class", async (assert: Assert) => {
	const t = createCellGrid({ accent: "Blue" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = () => t.getDomRef()!.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
	assert.ok(
		shell().classList.contains("ui5MiscUtilCellGrid__shell--accent-blue"),
		"Blue variant class present on shell",
	);
	t.setAccent("Red");
	await nextUIUpdate();
	assert.ok(
		shell().classList.contains("ui5MiscUtilCellGrid__shell--accent-red"),
		"Red variant class present on shell after setAccent",
	);
	assert.notOk(
		shell().classList.contains("ui5MiscUtilCellGrid__shell--accent-blue"),
		"Blue variant class removed after switching to Red",
	);
	t.destroy();
});

QUnit.test("accent=None sets border: 0 on the shell", async (assert: Assert) => {
	const t = createCellGrid({ accent: "None" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = t.getDomRef()!.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
	const style = window.getComputedStyle(shell);
	assert.strictEqual(style.borderTopWidth, "0px", "border-top-width is 0 for None");
	assert.strictEqual(style.borderRightWidth, "0px", "border-right-width is 0 for None");
	assert.strictEqual(style.borderBottomWidth, "0px", "border-bottom-width is 0 for None");
	assert.strictEqual(style.borderLeftWidth, "0px", "border-left-width is 0 for None");
	t.destroy();
});

// Regression: the nested-cell rule is a descendant selector, so it
// outranks the single-class state modifiers. It used to set `border-color`
// directly, which meant a nested cell painted its state background with a
// neutral border - the state styling contract silently stopped applying
// one level down.
QUnit.test("state border survives inside a container's inner grid", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const nested = createItem({ key: "nested", column: 1, row: 1, state: "error" });
	const root = createItem({ key: "root", column: 3, row: 1, state: "error" });
	const t = createCellGrid({ columns: 4, rows: 3, items: [container, nested, root] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	nested.setParentKey(container.getKey());
	await nextUIUpdate();

	const borderOf = (item: CellGridItem): string =>
		window.getComputedStyle(item.getDomRef() as HTMLElement).borderTopColor;

	assert.strictEqual(
		borderOf(nested),
		borderOf(root),
		"A nested error cell borders the same as a root error cell",
	);
	t.destroy();
});

QUnit.module("CellGrid - corner shape");

QUnit.test("default cornerShape is Rounded - no --sharp class on shell", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 2,
		rows: 1,
		items: [createItem({ key: "A", column: 1, row: 1 })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const dom = t.getDomRef() as HTMLElement;
	assert.notOk(
		dom.classList.contains("ui5MiscUtilCellGrid--sharp"),
		"shell has no --sharp class by default",
	);
	const cell = dom.querySelector('[data-cellgrid-key="A"]') as HTMLElement;
	assert.notOk(
		cell.classList.contains("ui5MiscUtilCellGridCell--sharp"),
		"cell has no --sharp class by default",
	);
	t.destroy();
});

QUnit.test(
	"cornerShape=Sharp adds --sharp class to shell and every cell",
	async (assert: Assert) => {
		const t = createCellGrid({
			cornerShape: "Sharp",
			columns: 2,
			rows: 1,
			items: [
				createItem({ key: "A", column: 1, row: 1 }),
				createItem({ key: "B", column: 2, row: 1 }),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dom = t.getDomRef() as HTMLElement;
		assert.ok(dom.classList.contains("ui5MiscUtilCellGrid--sharp"), "shell carries --sharp");
		const cells = dom.querySelectorAll("[data-cellgrid-key]");
		assert.strictEqual(cells.length, 2);
		cells.forEach((c) =>
			assert.ok(
				c.classList.contains("ui5MiscUtilCellGridCell--sharp"),
				`cell ${c.getAttribute("data-cellgrid-key")} has --sharp`,
			),
		);
		t.destroy();
	},
);

function makeCheckPlacementCellGrid() {
	return createCellGrid({
		columns: 4,
		rows: 3,
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			createItem({ key: "b", column: 3, row: 2, columnSpan: 1, rowSpan: 2 }),
		],
	});
}

QUnit.module("CellGrid - checkPlacement");

QUnit.test("fits in empty cell", (assert: Assert) => {
	const cellGrid = makeCheckPlacementCellGrid();
	const result = cellGrid.checkPlacement(1, 3, 1, 1);
	assert.ok(result.fits, "empty cell fits");
	assert.deepEqual(result.collidingItems, [], "no colliding items");
	cellGrid.destroy();
});

QUnit.test("reports colliding item", (assert: Assert) => {
	const cellGrid = makeCheckPlacementCellGrid();
	const result = cellGrid.checkPlacement(1, 1, 1, 1);
	assert.notOk(result.fits, "collision detected");
	assert.strictEqual(result.collidingItems.length, 1, "one colliding item");
	assert.strictEqual(result.collidingItems[0].getKey(), "a", "correct item reported");
	cellGrid.destroy();
});

QUnit.test("reports multiple colliding items", (assert: Assert) => {
	const cellGrid = makeCheckPlacementCellGrid();
	const result = cellGrid.checkPlacement(1, 1, 4, 3);
	assert.notOk(result.fits, "spans collide");
	assert.strictEqual(result.collidingItems.length, 2, "both items reported");
	cellGrid.destroy();
});

QUnit.test("excludeId ignores self at target", (assert: Assert) => {
	const cellGrid = makeCheckPlacementCellGrid();
	const a = cellGrid.getItems()[0];
	const result = cellGrid.checkPlacement(1, 1, 2, 1, a.getId());
	assert.ok(result.fits, "item does not collide with its own position when excluded");
	cellGrid.destroy();
});

QUnit.test("out-of-bounds returns fits=false with empty list", (assert: Assert) => {
	const cellGrid = makeCheckPlacementCellGrid();
	const belowOne = cellGrid.checkPlacement(0, 1, 1, 1);
	assert.notOk(belowOne.fits, "column below 1 blocked");
	assert.deepEqual(belowOne.collidingItems, [], "no items listed for out-of-bounds");

	const exceedsCols = cellGrid.checkPlacement(4, 1, 2, 1);
	assert.notOk(exceedsCols.fits, "span exceeds columns blocked");
	assert.deepEqual(exceedsCols.collidingItems, [], "no items listed");

	const rowBelowOne = cellGrid.checkPlacement(1, 0, 1, 1);
	assert.notOk(rowBelowOne.fits, "row below 1 blocked");
	assert.deepEqual(rowBelowOne.collidingItems, [], "no items listed for row out-of-bounds");

	const exceedsRows = cellGrid.checkPlacement(1, 3, 1, 2);
	assert.notOk(exceedsRows.fits, "row+rowSpan exceeds grid height blocked");
	assert.deepEqual(exceedsRows.collidingItems, [], "no items listed for row overflow");
	cellGrid.destroy();
});

QUnit.test(
	"rotation-invariant: same logical coords return same result at all rotations",
	(assert: Assert) => {
		const cellGrid = makeCheckPlacementCellGrid();
		const baseline = cellGrid.checkPlacement(3, 2, 1, 1);
		for (const rot of [90, 180, 270] as const) {
			cellGrid.setRotation(rot);
			const result = cellGrid.checkPlacement(3, 2, 1, 1);
			assert.strictEqual(result.fits, baseline.fits, `fits stable at rotation ${rot}`);
			assert.strictEqual(
				result.collidingItems.length,
				baseline.collidingItems.length,
				`collidingItems count stable at rotation ${rot}`,
			);
		}
		cellGrid.destroy();
	},
);

QUnit.test("empty grid: any in-bounds rectangle fits", (assert: Assert) => {
	const cellGrid = createCellGrid({ columns: 4, rows: 3 });
	const r1 = cellGrid.checkPlacement(1, 1, 1, 1);
	assert.ok(r1.fits, "1x1 in empty grid fits");
	assert.deepEqual(r1.collidingItems, [], "no items to collide with");

	const r2 = cellGrid.checkPlacement(1, 1, 4, 3);
	assert.ok(r2.fits, "grid-filling span in empty grid fits");
	assert.deepEqual(r2.collidingItems, [], "still no collisions");

	cellGrid.destroy();
});

QUnit.test("does not mutate control state", (assert: Assert) => {
	const cellGrid = makeCheckPlacementCellGrid();
	const snapshot = () =>
		cellGrid.getItems().map((it) => ({
			key: it.getKey(),
			col: it.getColumn(),
			row: it.getRow(),
			cs: it.getColumnSpan(),
			rs: it.getRowSpan(),
		}));
	const before = snapshot();
	cellGrid.checkPlacement(1, 1, 1, 1);
	cellGrid.checkPlacement(3, 2, 1, 1, cellGrid.getItems()[1].getId());
	assert.deepEqual(snapshot(), before, "item positions and spans unchanged");
	cellGrid.destroy();
});

// ============================================================
// Module: CellGridItem - movable / displaceable
// ============================================================
QUnit.module("CellGridItem - movable / displaceable");

QUnit.test(
	"an opt-out cell ships a lock or pin marker without consumer CSS",
	async (assert: Assert) => {
		const locked = createItem({ key: "l", column: 1, row: 1, movable: false });
		const pinned = createItem({ key: "p", column: 2, row: 1, displaceable: false });
		const t = createCellGrid({ columns: 3, rows: 2, items: [locked, pinned] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const lockedDom = locked.getDomRef() as HTMLElement;
		const pinnedDom = pinned.getDomRef() as HTMLElement;
		assert.strictEqual(
			getComputedStyle(lockedDom, "::after").content,
			'"\ue153" / ""',
			"lock glyph on movable=false",
		);
		assert.ok(Number(getComputedStyle(lockedDom).opacity) < 1, "immovable cell is dimmed");
		assert.strictEqual(
			getComputedStyle(pinnedDom, "::before").content,
			'"\ue0a0" / ""',
			"pin glyph on displaceable=false",
		);
		assert.strictEqual(getComputedStyle(pinnedDom).opacity, "1", "a pinned cell is not dimmed");
		t.destroy();
	},
);

QUnit.test("defaults to movable and displaceable", (assert: Assert) => {
	const item = createItem();
	assert.strictEqual(item.getMovable(), true, "movable by default");
	assert.strictEqual(item.getDisplaceable(), true, "displaceable by default");
	item.destroy();
});

QUnit.test("each side renders its own modifier class", async (assert: Assert) => {
	const item = createItem({ key: "x", column: 1, row: 1, movable: false });
	const cellGrid = createCellGrid({ columns: 2, rows: 2, items: [item] });
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const classes = () => (item.getDomRef() as HTMLElement).classList;
	assert.ok(
		classes().contains("ui5MiscUtilCellGridCell--immovable"),
		"immovable class for movable=false",
	);
	assert.notOk(
		classes().contains("ui5MiscUtilCellGridCell--nonDisplaceable"),
		"drop side untouched",
	);

	item.setMovable(true);
	item.setDisplaceable(false);
	await nextUIUpdate();
	assert.notOk(
		classes().contains("ui5MiscUtilCellGridCell--immovable"),
		"immovable class removed",
	);
	assert.ok(
		classes().contains("ui5MiscUtilCellGridCell--nonDisplaceable"),
		"nonDisplaceable class for displaceable=false",
	);

	cellGrid.destroy();
});

QUnit.module("CellGrid - immovable keyboard drag");

QUnit.test("immovable item: keyboard Space does not start a drag", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, movable: false });
	const cellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	await pressKey(item, " ");

	assert.strictEqual(dragStateOf(cellGrid), undefined, "keyboard drag never entered");

	cellGrid.destroy();
});

// ============================================================
// Module: CellGrid - non-displaceable swap target
// ============================================================
QUnit.module("CellGrid - non-displaceable swap target");

QUnit.test(
	"swap onto a non-displaceable item: _resolveDropAction returns Blocked",
	(assert: Assert) => {
		// The CellGrid keyboard-drop path short-circuits when indicatorState="Blocked"
		// and does NOT fire the drop event in that case (it only announces via a11y).
		// The closest accessible entry point that verifies the non-displaceable-target gate is
		// _resolveDropAction, which both keyboard and mouse drop paths call to determine
		// whether a swap is legal before committing.
		const a = createItem({ key: "a", column: 1, row: 1 });
		const b = createItem({ key: "b", column: 2, row: 1, displaceable: false });
		const cellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			items: [a, b],
			swapMode: "Single",
			dragDropEnabled: true,
		});

		const resolved = resolveDropInternals(cellGrid)._resolveDropAction(a, 2, 1, {
			columnSpan: 1,
			rowSpan: 1,
		});

		assert.strictEqual(
			resolved.action,
			"Blocked",
			"swap onto a non-displaceable target resolves to Blocked",
		);

		cellGrid.destroy();
	},
);

// The two sides are independent: each flag gates only its own half.
QUnit.test("an immovable item can still be swapped out", (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const b = createItem({ key: "b", column: 2, row: 1, movable: false });
	const cellGrid = createCellGrid({
		columns: 4,
		rows: 3,
		items: [a, b],
		swapMode: "Single",
		dragDropEnabled: true,
	});

	const resolved = resolveDropInternals(cellGrid)._resolveDropAction(a, 2, 1, {
		columnSpan: 1,
		rowSpan: 1,
	});

	assert.strictEqual(
		resolved.action,
		"Swap",
		"movable=false does not protect the item from a swap",
	);

	cellGrid.destroy();
});

QUnit.test("a non-displaceable item can still be picked up", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, displaceable: false });
	const cellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	await pressKey(item, " ");

	assert.notStrictEqual(dragStateOf(cellGrid), undefined, "keyboard drag entered");

	cellGrid.destroy();
});

QUnit.module("CellGrid - immovable mouse drag");

QUnit.test("setMovable(true) restores mouse drag", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, movable: false });
	const cellGrid = createCellGrid({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const buildFakeEvent = (targetItem: InstanceType<typeof CellGridItem>) => {
		let prevented = false;
		const event = {
			getParameter(name: string): unknown {
				if (name === "target") return targetItem;
				if (name === "browserEvent")
					return { clientX: 0, clientY: 0 } as Pick<MouseEvent, "clientX" | "clientY">;
				if (name === "dragSession") return { setComplexData() {} };
				return undefined;
			},
			preventDefault() {
				prevented = true;
			},
			wasPrevented() {
				return prevented;
			},
		};
		return event;
	};

	type DragStartInternals = { _onDragStart(event: ReturnType<typeof buildFakeEvent>): void };
	const internals = cellGrid as unknown as DragStartInternals;

	// With movable=false: preventDefault must be called, dragStart must not fire.
	let dragStartFired = false;
	const lockedHandler = () => {
		dragStartFired = true;
	};
	cellGrid.attachDragStart(lockedHandler);
	const ev1 = buildFakeEvent(item);
	internals._onDragStart(ev1);
	assert.ok(ev1.wasPrevented(), "preventDefault called when immovable");
	assert.notOk(dragStartFired, "dragStart did not fire when immovable");
	cellGrid.detachDragStart(lockedHandler);

	// With movable=true, preventDefault must NOT be called, dragStart fires.
	item.setMovable(true);
	let dragStartFiredAfterUnlock = false;
	cellGrid.attachDragStart(() => {
		dragStartFiredAfterUnlock = true;
	});
	const ev2 = buildFakeEvent(item);
	internals._onDragStart(ev2);
	assert.notOk(ev2.wasPrevented(), "preventDefault not called after unlock");
	assert.ok(dragStartFiredAfterUnlock, "dragStart fires after unlock");

	cellGrid.destroy();
});

// ============================================================
// Module: CellGrid - immovable cancels pending keyboard drag
// ============================================================

let lockedDragCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - immovable cancels pending keyboard drag", {
	afterEach: () => {
		if (lockedDragCellGrid && !lockedDragCellGrid.isDestroyed()) lockedDragCellGrid.destroy();
		lockedDragCellGrid = undefined;
	},
});

QUnit.test(
	"setMovable(false) on the keyboard-drag source cancels the drag",
	async (assert: Assert) => {
		lockedDragCellGrid = await setupKeyboardDragState();
		const draggedItem = dragStateOf(lockedDragCellGrid)!.draggedItem;
		assert.ok(dragStateOf(lockedDragCellGrid), "drag active before");

		let dragEndFired = false;
		lockedDragCellGrid.attachDragEnd(() => {
			dragEndFired = true;
		});

		draggedItem.setMovable(false);
		await nextUIUpdate();

		assert.strictEqual(dragStateOf(lockedDragCellGrid), undefined, "drag cancelled");
		assert.ok(dragEndFired, "dragEnd fired");
	},
);

QUnit.test(
	"setMovable(false) on a non-source item leaves drag state intact",
	async (assert: Assert) => {
		lockedDragCellGrid = await setupKeyboardDragState();
		assert.ok(dragStateOf(lockedDragCellGrid), "drag active before");

		// The second item (index 1) is not the drag source; locking it must not cancel the drag.
		const nonSource = lockedDragCellGrid.getItems()[1];
		nonSource.setMovable(false);
		await nextUIUpdate();

		assert.ok(dragStateOf(lockedDragCellGrid), "drag still active after locking non-source");
	},
);

// ============================================================
// Module: CellGrid - keyboard gestures across re-renders
// ============================================================

let rerenderCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - keyboard gestures across re-renders", {
	afterEach: () => {
		if (rerenderCellGrid && !rerenderCellGrid.isDestroyed()) rerenderCellGrid.destroy();
		rerenderCellGrid = undefined;
	},
});

QUnit.test("setDragDropEnabled(false) cancels an active keyboard drag", async (assert: Assert) => {
	rerenderCellGrid = await setupKeyboardDragState();
	let dragEndFired = false;
	rerenderCellGrid.attachDragEnd(() => {
		dragEndFired = true;
	});

	rerenderCellGrid.setDragDropEnabled(false);
	await nextUIUpdate();

	assert.strictEqual(dragStateOf(rerenderCellGrid), undefined, "drag cancelled");
	assert.ok(dragEndFired, "dragEnd fired");
});

QUnit.test(
	"setDragDropEnabled preserves consumer-attached dragDropConfig entries",
	async (assert: Assert) => {
		const consumerDropInfo = new DropInfo({ groupName: "externalTransfer" });
		rerenderCellGrid = new CellGrid({
			columns: 2,
			rows: 2,
			dragDropEnabled: true,
			dragDropConfig: [consumerDropInfo],
		});
		rerenderCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		assert.strictEqual(
			rerenderCellGrid.getDragDropConfig().length,
			3,
			"consumer DropInfo coexists with internal DragInfo and DropInfo",
		);
		assert.ok(
			rerenderCellGrid.getDragDropConfig().includes(consumerDropInfo),
			"consumer DropInfo present after initial render",
		);

		rerenderCellGrid.setDragDropEnabled(false);
		await nextUIUpdate();

		assert.deepEqual(
			rerenderCellGrid.getDragDropConfig(),
			[consumerDropInfo],
			"disabling internal DnD removes only internal configs",
		);
		assert.notOk(consumerDropInfo.isDestroyed(), "consumer DropInfo is not destroyed");

		rerenderCellGrid.setDragDropEnabled(true);
		await nextUIUpdate();

		assert.strictEqual(
			rerenderCellGrid.getDragDropConfig().length,
			3,
			"re-enabling internal DnD restores 2 internal configs without duplicating",
		);
		assert.ok(
			rerenderCellGrid.getDragDropConfig().includes(consumerDropInfo),
			"consumer DropInfo survives false -> true toggle",
		);

		const consumerDropAfter = new DropInfo({ groupName: "externalTransferAfter" });
		rerenderCellGrid.addDragDropConfig(consumerDropAfter);
		const beforeOrder = rerenderCellGrid.getDragDropConfig().map((c) => c.getId());
		const cloned = rerenderCellGrid.clone("copy");
		try {
			cloned.placeAt("qunit-fixture");
			await nextUIUpdate();
			assert.deepEqual(
				rerenderCellGrid.getDragDropConfig().map((c) => c.getId()),
				beforeOrder,
				"clone() preserves [consumerA, internalDrag, internalDrop, consumerB] order on source",
			);
			const clonedConfigs = cloned.getDragDropConfig();
			assert.strictEqual(
				clonedConfigs.length,
				4,
				"cloned CellGrid keeps both cloned consumer DropInfos plus its own 2 internal DnD configs",
			);
			assert.strictEqual(
				clonedConfigs.filter((c) => c.getGroupName() === cloned.getId()).length,
				2,
				"cloned CellGrid's internal DnD configs bind to the clone's own ID",
			);
			const sourceDelegates = (
				rerenderCellGrid as unknown as { aDelegates: Array<{ oDelegate: object }> }
			).aDelegates.map((d) => d.oDelegate);
			const clonedDelegates = (
				cloned as unknown as { aDelegates: Array<{ oDelegate: object }> }
			).aDelegates.map((d) => d.oDelegate);
			assert.strictEqual(
				clonedDelegates.filter((d) => sourceDelegates.includes(d)).length,
				0,
				"cloned CellGrid shares zero internal event delegates with the source instance",
			);
			assert.strictEqual(
				clonedDelegates.length,
				sourceDelegates.length,
				"cloned CellGrid has the exact same delegate count as source (no duplicated delegates)",
			);
		} finally {
			cloned.destroy();
		}

		// Partial removal followed by disabling dragDropEnabled must tear down surviving internal config
		const gridId = rerenderCellGrid.getId();
		const internalBeforeDisable = rerenderCellGrid
			.getDragDropConfig()
			.filter((c) => c.getGroupName() === gridId);
		assert.strictEqual(internalBeforeDisable.length, 2, "two internal configs present");
		rerenderCellGrid.removeDragDropConfig(internalBeforeDisable[0]);
		rerenderCellGrid.setDragDropEnabled(false);
		await nextUIUpdate();
		assert.ok(
			internalBeforeDisable[0].isDestroyed(),
			"detached internal config is destroyed on dragDropEnabled=false teardown",
		);
		assert.ok(
			internalBeforeDisable[1].isDestroyed(),
			"surviving internal config is torn down and destroyed on dragDropEnabled=false",
		);
		assert.strictEqual(
			rerenderCellGrid.getDragDropConfig().length,
			2,
			"both consumer DropInfos remain intact after partial-removal teardown",
		);

		// removeAllDragDropConfig() followed by destroy() without re-render must not leak orphans
		const orphanGrid = createCellGrid({
			columns: 2,
			rows: 2,
			dragDropEnabled: true,
			items: [createItem({ key: "O1", column: 1, row: 1 })],
		});
		orphanGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		const internals = orphanGrid.getDragDropConfig().slice();
		assert.strictEqual(internals.length, 2, "orphanGrid created 2 internal configs");
		orphanGrid.removeAllDragDropConfig();
		orphanGrid.destroy();
		assert.ok(
			internals.every((c) => c.isDestroyed()),
			"exit() destroys orphaned internal DnD configs removed via removeAllDragDropConfig()",
		);
	},
);

QUnit.test(
	"opting out or disabling resize cancels an active keyboard resize",
	async (assert: Assert) => {
		const disablers: [string, (t: InstanceType<typeof CellGrid>) => void][] = [
			["setResizable(false)", (t) => t.getItems()[0].setResizable(false)],
			["setResizeEnabled(false)", (t) => t.setResizeEnabled(false)],
		];
		for (const [label, disable] of disablers) {
			const t = await setupResizeFixture();
			await enterResizeAndGrow(t);
			let resizeFired = false;
			t.attachResize(() => {
				resizeFired = true;
			});

			disable(t);
			await nextUIUpdate();

			assert.notOk(indicatorVisible(t), `${label}: indicator hidden`);
			const cell = t.getItems()[0].getDomRef() as HTMLElement;
			cell.focus();
			dispatchKey(cell, " ", "Space"); // would commit if resize mode were still active
			await nextUIUpdate();
			assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, `${label}: no commit`);
			assert.notOk(resizeFired, `${label}: resize did not fire`);
			t.destroy();
		}
	},
);

QUnit.test(
	"a re-render during a keyboard drag keeps the indicator and the dragging class",
	async (assert: Assert) => {
		rerenderCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1, title: "A" }),
				createItem({ key: "b", column: 2, row: 1, title: "B" }),
			],
		});
		rerenderCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		const [a, b] = rerenderCellGrid.getItems();
		await pressKey(a, " ");
		await pressKey(a, "ArrowDown");

		b.setTitle("B2");
		await nextUIUpdate();

		const indicator = rerenderCellGrid.getDomRef("dropIndicator") as HTMLElement;
		assert.ok(indicatorVisible(rerenderCellGrid), "indicator still visible");
		assert.strictEqual(indicator.style.gridRow, "2 / span 1", "indicator still at row 2");
		assert.ok(
			(a.getDomRef() as HTMLElement).classList.contains(
				"ui5MiscUtilCellGridCell--keyboardDragging",
			),
			"dragged cell keeps the dragging class",
		);
	},
);

QUnit.test("a re-render during a keyboard resize keeps the indicator", async (assert: Assert) => {
	rerenderCellGrid = await setupResizeFixture();
	await enterResizeAndGrow(rerenderCellGrid);

	rerenderCellGrid.getItems()[0].setTitle("A2");
	await nextUIUpdate();

	const indicator = rerenderCellGrid.getDomRef("dropIndicator") as HTMLElement;
	assert.ok(indicatorVisible(rerenderCellGrid), "indicator still visible");
	assert.strictEqual(indicator.style.gridColumn, "1 / span 2", "indicator keeps the proposal");
	assert.strictEqual(indicator.textContent, "Resize", "indicator keeps the Resize label");
});

// ============================================================
// Module: CellGrid - immovable press regression
// ============================================================

QUnit.module("CellGrid - immovable press regression");

QUnit.test("press event still fires on an immovable item", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, movable: false });
	const cellGrid = createCellGrid({ columns: 2, rows: 2, items: [item] });
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	let pressed = false;
	cellGrid.attachPress(() => {
		pressed = true;
	});

	// Synthetic ontap with the immovable item as target. Matches what the
	// browser sets event.target to when a user clicks the rendered cell. The
	// dispatch resolves the item whose DOM contains the target.
	const cellGridInternal = cellGrid as unknown as {
		ontap(event: { target: Node; clientX: number; clientY: number }): void;
	};
	const itemDom = item.getDomRef() as HTMLElement;
	const rect = itemDom.getBoundingClientRect();

	cellGridInternal.ontap({
		target: itemDom,
		clientX: rect.left + 5,
		clientY: rect.top + 5,
	});

	assert.ok(pressed, "press fired on immovable item");

	cellGrid.destroy();
});

QUnit.test(
	"press does not fire when the click lands on the property-driven header",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1 });
		const cellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			title: "HU-001",
			subtitle: "Bay A",
			items: [item],
		});
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		cellGrid.attachPress(() => {
			pressed = true;
		});

		const cellGridInternal = cellGrid as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const headerDom = cellGrid
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGrid__header") as HTMLElement;
		assert.ok(headerDom, "property-driven header rendered");
		const rect = headerDom.getBoundingClientRect();

		cellGridInternal.ontap({
			target: headerDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});

		assert.notOk(pressed, "press did not fire for header click");

		cellGrid.destroy();
	},
);

QUnit.test(
	"press does not fire when the click lands inside the header aggregation",
	async (assert: Assert) => {
		const headerChild = new Text({ text: "HU-001" });
		const item = createItem({ key: "a", column: 1, row: 1 });
		const cellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			items: [item],
		});
		cellGrid.addAggregation("header", headerChild);
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		cellGrid.attachPress(() => {
			pressed = true;
		});

		const cellGridInternal = cellGrid as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const headerChildDom = headerChild.getDomRef() as HTMLElement;
		assert.ok(headerChildDom, "aggregation header child rendered");
		const rect = headerChildDom.getBoundingClientRect();

		cellGridInternal.ontap({
			target: headerChildDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});

		assert.notOk(pressed, "press did not fire for header aggregation click");

		cellGrid.destroy();
	},
);

// ============================================================
// Module: CellGrid - press dispatch under rotation
// ============================================================
//
// Rotation rotates the *physical* grid relative to the logical model. The
// press payload is logical (consumers think in model coordinates), so a
// click on the same physical cell must yield different `column`/`row`
// values per rotation. The dispatch primitives (DOM containment for
// items, `_pixelToLogical` -> `mapPhysicalToLogical` for cell coords) are
// rotation-agnostic by construction; this module locks that in.

QUnit.module("CellGrid - press dispatch under rotation");

type RotationDeg = 0 | 90 | 180 | 270;

interface RotatedScenario {
	rotation: RotationDeg;
	// Expected logical (column, row) when clicking the visual top-left cell of
	// a 4-col x 3-row grid.
	visualTopLeftLogical: { column: number; row: number };
}

// Expected logical (column, row) per rotation when the click hits the visual
// top-left of a 4-col x 3-row grid (maxColumns=4, maxRows=3 in the model).
// Derived from `mapPhysicalToLogical(physCol=1, physRow=1, 4, 3, rot)`:
// - 0°:   identity                                  -> (1, 1)
// - 90°:  { col: physRow, row: maxRows-physCol+1 }  -> (1, 3)
// - 180°: { col: maxCols-physCol+1, row: maxRows-physRow+1 } -> (4, 3)
// - 270°: { col: maxCols-physRow+1, row: physCol }  -> (4, 1)
const rotationScenarios: RotatedScenario[] = [
	{ rotation: 0, visualTopLeftLogical: { column: 1, row: 1 } },
	{ rotation: 90, visualTopLeftLogical: { column: 1, row: 3 } },
	{ rotation: 180, visualTopLeftLogical: { column: 4, row: 3 } },
	{ rotation: 270, visualTopLeftLogical: { column: 4, row: 1 } },
];

for (const scenario of rotationScenarios) {
	QUnit.test(
		`item click resolves to the underlying item at rotation ${scenario.rotation}°`,
		async (assert: Assert) => {
			const item = createItem({ key: "a", column: 1, row: 1 });
			const cellGrid = createCellGrid({
				columns: 4,
				rows: 3,
				cellWidth: "60px",
				cellHeight: "60px",
				gap: "0px",
				rotation: scenario.rotation,
				items: [item],
			});
			cellGrid.placeAt("qunit-fixture");
			await nextUIUpdate();

			let pressed: { column?: number; row?: number; itemKey: string | null } | undefined;
			cellGrid.attachPress((e) => {
				pressed = {
					column: e.getParameter("column"),
					row: e.getParameter("row"),
					itemKey: e.getParameter("item")?.getKey() ?? null,
				};
			});

			const cellGridInternal = cellGrid as unknown as {
				ontap(event: { target: Node; clientX: number; clientY: number }): void;
			};
			const itemDom = item.getDomRef() as HTMLElement;
			const rect = itemDom.getBoundingClientRect();

			cellGridInternal.ontap({
				target: itemDom,
				clientX: rect.left + rect.width / 2,
				clientY: rect.top + rect.height / 2,
			});

			assert.ok(pressed, "press fired");
			assert.strictEqual(pressed!.itemKey, "a", "the rotated item was resolved");
			// Item-hit press always reports the item's logical anchor,
			// regardless of rotation or sub-cell click position.
			assert.strictEqual(pressed!.column, 1, "press column == item.getColumn()");
			assert.strictEqual(pressed!.row, 1, "press row == item.getRow()");
			cellGrid.destroy();
		},
	);

	QUnit.test(
		`empty-cell click reports logical coordinates at rotation ${scenario.rotation}°`,
		async (assert: Assert) => {
			const cellGrid = createCellGrid({
				columns: 4,
				rows: 3,
				cellWidth: "60px",
				cellHeight: "60px",
				gap: "0px",
				rotation: scenario.rotation,
			});
			cellGrid.placeAt("qunit-fixture");
			await nextUIUpdate();

			let pressed: { column?: number; row?: number; itemKey: string | null } | undefined;
			cellGrid.attachPress((e) => {
				pressed = {
					column: e.getParameter("column"),
					row: e.getParameter("row"),
					itemKey: e.getParameter("item")?.getKey() ?? null,
				};
			});

			const grid = cellGrid
				.getDomRef()!
				.querySelector(".ui5MiscUtilCellGrid__grid") as HTMLElement;
			const rect = grid.getBoundingClientRect();

			const cellGridInternal = cellGrid as unknown as {
				ontap(event: { target: Node; clientX: number; clientY: number }): void;
			};

			// Click the visual top-left cell. The expected logical coordinates
			// flip per rotation per the table above.
			cellGridInternal.ontap({
				target: grid,
				clientX: rect.left + 5,
				clientY: rect.top + 5,
			});

			assert.ok(pressed, "press fired");
			assert.strictEqual(pressed!.itemKey, null, "no item under empty cell");
			assert.strictEqual(
				pressed!.column,
				scenario.visualTopLeftLogical.column,
				`logical column for rotation ${scenario.rotation}°`,
			);
			assert.strictEqual(
				pressed!.row,
				scenario.visualTopLeftLogical.row,
				`logical row for rotation ${scenario.rotation}°`,
			);
			cellGrid.destroy();
		},
	);

	QUnit.test(
		`header click does not fire press at rotation ${scenario.rotation}°`,
		async (assert: Assert) => {
			const cellGrid = createCellGrid({
				columns: 4,
				rows: 3,
				cellWidth: "60px",
				cellHeight: "60px",
				gap: "0px",
				rotation: scenario.rotation,
				title: "HU-001",
				subtitle: "Bay A",
			});
			cellGrid.placeAt("qunit-fixture");
			await nextUIUpdate();

			let pressed = false;
			cellGrid.attachPress(() => {
				pressed = true;
			});

			const headerDom = cellGrid
				.getDomRef()!
				.querySelector(".ui5MiscUtilCellGrid__header") as HTMLElement;
			const rect = headerDom.getBoundingClientRect();

			const cellGridInternal = cellGrid as unknown as {
				ontap(event: { target: Node; clientX: number; clientY: number }): void;
			};
			cellGridInternal.ontap({
				target: headerDom,
				clientX: rect.left + 5,
				clientY: rect.top + 5,
			});

			assert.notOk(pressed, "header click suppressed by surface guard");
			cellGrid.destroy();
		},
	);
}

// ============================================================
// Module: CellGrid - pointer mapping under RTL
// ============================================================
// In RTL, CSS Grid places column 1 at the physical right edge.
QUnit.module("CellGrid - pointer mapping under RTL", {
	beforeEach(this: sinon.SinonSandbox) {
		// Stub getRTL + set dir="rtl" on the fixture instead of Localization.setRTL,
		// which triggers an asynchronous library-RTL.css / library.css swap that can
		// race with subsequent getComputedStyle / document.styleSheets assertions.
		this.stub(Localization, "getRTL").returns(true);
		document.getElementById("qunit-fixture")!.dir = "rtl";
	},
	afterEach() {
		document.getElementById("qunit-fixture")!.removeAttribute("dir");
	},
});

QUnit.test("RTL: empty-cell press maps the rightmost cell to column 1", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 3,
		rows: 1,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	let column: number | undefined;
	t.attachPress((e) => {
		column = e.getParameter("column");
	});
	const internals = t as unknown as {
		ontap(event: { target: Node; clientX: number; clientY: number }): void;
	};
	const grid = t.getDomRef("grid") as HTMLElement;
	const rect = grid.getBoundingClientRect();

	internals.ontap({ target: grid, clientX: rect.right - 5, clientY: rect.top + 5 });
	assert.strictEqual(column, 1, "rightmost cell is column 1");
	internals.ontap({ target: grid, clientX: rect.right - 125, clientY: rect.top + 5 });
	assert.strictEqual(column, 3, "third cell from the right is column 3");
	t.destroy();
});

QUnit.test("RTL: pointer resize grows toward the inline end (left)", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const cell = item.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	const gridRect = (t.getDomRef("grid") as HTMLElement).getBoundingClientRect();
	assert.ok(Math.abs(gridRect.right - cellRect.right) < 1, "column 1 renders at the right edge");

	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.left + 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.left - 1.2 * stepX,
		cellRect.bottom + 1.2 * stepY,
	);
	dispatchPointer(grip, "pointerup", cellRect.left - 1.2 * stepX, cellRect.bottom + 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grown to 2");
	assert.strictEqual(item.getRowSpan(), 2, "rowSpan grown to 2");
	t.destroy();
});

// ============================================================
// Module: CellGrid - press dispatch on the touch path
// ============================================================

QUnit.module("CellGrid - press dispatch on the touch path");

QUnit.test(
	"empty-cell press fires when client coords live on the wrapper but not on the raw TouchEvent",
	async (assert: Assert) => {
		const cellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
		});
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed: { column?: number; row?: number; itemKey: string | null } | undefined;
		cellGrid.attachPress((e) => {
			pressed = {
				column: e.getParameter("column"),
				row: e.getParameter("row"),
				itemKey: e.getParameter("item")?.getKey() ?? null,
			};
		});

		const grid = cellGrid
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGrid__grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();

		// On a real handheld device, UI5's tap-event normalisation copies
		// clientX/Y onto the wrapper while the underlying TouchEvent carries
		// no client coords (those live on changedTouches[0]). Reading off
		// the wrapper recovers the empty-cell hit; reading off the unwrapped
		// originalEvent silently drops it.
		(cellGrid as unknown as { ontap(event: unknown): void }).ontap({
			target: grid,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
			originalEvent: new Event("touchend"),
		});

		assert.ok(pressed, "press fired on touch-path tap");
		assert.strictEqual(pressed!.column, 1, "logical column");
		assert.strictEqual(pressed!.row, 1, "logical row");
		assert.strictEqual(pressed!.itemKey, null, "no item under empty cell");
		cellGrid.destroy();
	},
);

// ============================================================
// Module: CellGrid - press on nested item content
// ============================================================

QUnit.module("CellGrid - press on nested item content");

QUnit.test(
	"press on a control nested in an item's content reports that item",
	async (assert: Assert) => {
		const text = new Text({ text: "x" });
		const item = createItem({ key: "A", column: 2, row: 1, columnSpan: 2, content: [text] });
		const cellGrid = createCellGrid({ columns: 3, rows: 2, items: [item] });
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: CellGrid$PressEventParameters | undefined;
		cellGrid.attachPress((e) => {
			payload = e.getParameters();
		});

		const textDom = text.getDomRef() as HTMLElement;
		const rect = textDom.getBoundingClientRect();
		(cellGrid as unknown as { ontap(event: unknown): void }).ontap({
			target: textDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});
		assert.ok(payload, "press fired");
		assert.strictEqual(payload!.item, item, "item is the CellGridItem holding the content");
		assert.strictEqual(payload!.column, 2, "column is the item's anchor");
		assert.strictEqual(payload!.row, 1, "row is the item's anchor");

		cellGrid.destroy();
	},
);

QUnit.test(
	"a handled tap is marked, so an enclosing CellGrid does not fire a second press",
	async (assert: Assert) => {
		const innerItem = createItem({ key: "in", column: 1, row: 1 });
		const inner = createCellGrid({ columns: 2, rows: 1, items: [innerItem] });
		const outer = createCellGrid({
			columns: 1,
			rows: 1,
			items: [createItem({ key: "out", column: 1, row: 1, content: [inner] })],
		});
		outer.placeAt("qunit-fixture");
		await nextUIUpdate();

		let innerPresses = 0;
		let outerPresses = 0;
		inner.attachPress(() => innerPresses++);
		outer.attachPress(() => outerPresses++);

		// UIArea hands the same event object to the inner CellGrid and
		// then to each ancestor control; the mark set by the inner one travels
		// with it. First tap an item, then the empty column 2.
		const itemRect = (innerItem.getDomRef() as HTMLElement).getBoundingClientRect();
		const innerGrid = inner
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGrid__grid") as HTMLElement;
		const gridRect = innerGrid.getBoundingClientRect();
		for (const [target, clientX, clientY] of [
			[innerItem.getDomRef() as HTMLElement, itemRect.left + 5, itemRect.top + 5],
			[innerGrid, gridRect.right - 5, gridRect.top + 5],
		] as const) {
			let marked = false;
			const event = {
				target,
				clientX,
				clientY,
				setMarked: () => {
					marked = true;
				},
				isMarked: () => marked,
			};
			(inner as unknown as { ontap(event: unknown): void }).ontap(event);
			(outer as unknown as { ontap(event: unknown): void }).ontap(event);
		}

		assert.strictEqual(
			innerPresses,
			2,
			"inner CellGrid fired press for the item and the empty cell",
		);
		assert.strictEqual(outerPresses, 0, "outer CellGrid did not fire a second press");

		outer.destroy();
	},
);

// ============================================================
// Module: CellGrid - press dispatch across cell sizes / accents
// ============================================================

QUnit.module("CellGrid - press dispatch across configurations");

const cellSizeScenarios: Array<{ name: string; cellWidth: string; cellHeight: string }> = [
	{ name: "fr-distributed", cellWidth: "1fr", cellHeight: "1fr" },
	{ name: "fixed-px", cellWidth: "80px", cellHeight: "60px" },
	{ name: "auto-content", cellWidth: "auto", cellHeight: "auto" },
	{ name: "minmax-clamped", cellWidth: "minmax(40px, 80px)", cellHeight: "60px" },
];

for (const sizing of cellSizeScenarios) {
	QUnit.test(`item click resolves with cell sizing ${sizing.name}`, async (assert: Assert) => {
		const item = createItem({ key: "a", column: 2, row: 2 });
		const cellGrid = createCellGrid({
			columns: 3,
			rows: 3,
			cellWidth: sizing.cellWidth,
			cellHeight: sizing.cellHeight,
			gap: "0px",
			width: "300px",
			height: "180px",
			items: [item],
		});
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed: { itemKey: string | null } | undefined;
		cellGrid.attachPress((e) => {
			pressed = { itemKey: e.getParameter("item")?.getKey() ?? null };
		});

		const cellGridInternal = cellGrid as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const itemDom = item.getDomRef() as HTMLElement;
		const rect = itemDom.getBoundingClientRect();

		cellGridInternal.ontap({
			target: itemDom,
			clientX: rect.left + rect.width / 2,
			clientY: rect.top + rect.height / 2,
		});

		assert.ok(pressed, "press fired");
		assert.strictEqual(pressed!.itemKey, "a", "the item resolves regardless of track sizing");
		cellGrid.destroy();
	});
}

const accentScenarios: Accent[] = ["Grey", "Blue", "Red", "White", "None"];

for (const accent of accentScenarios) {
	QUnit.test(`header click suppressed under accent ${accent}`, async (assert: Assert) => {
		const cellGrid = createCellGrid({
			columns: 3,
			rows: 2,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			accent,
			title: "HU-001",
		});
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		cellGrid.attachPress(() => {
			pressed = true;
		});

		const headerDom = cellGrid
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGrid__header") as HTMLElement;
		const rect = headerDom.getBoundingClientRect();

		const cellGridInternal = cellGrid as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		cellGridInternal.ontap({
			target: headerDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});

		assert.notOk(pressed, `header click suppressed for accent=${accent}`);
		cellGrid.destroy();
	});
}

QUnit.test(
	"isMarked guard: a child handler that calls setMarked suppresses the parent press",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1 });
		const cellGrid = createCellGrid({
			columns: 2,
			rows: 2,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			items: [item],
		});
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		cellGrid.attachPress(() => {
			pressed = true;
		});

		const cellGridInternal = cellGrid as unknown as {
			ontap(event: {
				target: Node;
				clientX: number;
				clientY: number;
				isMarked: () => boolean;
			}): void;
		};
		const itemDom = item.getDomRef() as HTMLElement;
		const rect = itemDom.getBoundingClientRect();

		cellGridInternal.ontap({
			target: itemDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
			isMarked: () => true,
		});

		assert.notOk(pressed, "isMarked() === true suppresses the parent press");
		cellGrid.destroy();
	},
);

QUnit.test(
	"item-hit press reports the item's anchor, not the clicked sub-cell of a spanning footprint",
	async (assert: Assert) => {
		// Item at (1, 1) spanning 2 columns. A click on the second sub-cell
		// must still report column 1, row 1 (the anchor), matching BasicCellGrid
		// and sap.m.List#itemPress semantics.
		const item = createItem({ key: "spanned", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
		const cellGrid = createCellGrid({
			columns: 3,
			rows: 1,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			items: [item],
		});
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed: { column?: number; row?: number; itemKey: string | null } | undefined;
		cellGrid.attachPress((e) => {
			pressed = {
				column: e.getParameter("column"),
				row: e.getParameter("row"),
				itemKey: e.getParameter("item")?.getKey() ?? null,
			};
		});

		const cellGridInternal = cellGrid as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const itemDom = item.getDomRef() as HTMLElement;
		const rect = itemDom.getBoundingClientRect();
		// Aim for the second sub-cell (75% across the spanning footprint).
		cellGridInternal.ontap({
			target: itemDom,
			clientX: rect.left + rect.width * 0.75,
			clientY: rect.top + rect.height / 2,
		});

		assert.deepEqual(
			pressed,
			{ column: 1, row: 1, itemKey: "spanned" },
			"press reports the item's anchor (1, 1), not the clicked sub-cell (2, 1)",
		);
		cellGrid.destroy();
	},
);

// ============================================================
// Module: CellGrid - state class suffix contract
// ============================================================
QUnit.module("CellGrid - cell tooltip");

// Regression: an item's `tooltip` never reached its cell, so a label cut
// off by the ellipsis, or a nested cell too small to show any text, had no
// hover fallback.
QUnit.test("an item's tooltip is its cell's hover text at any depth", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, parentKey: "pallet" });
	const plain = createItem({ key: "plain", column: 3, row: 1 });
	pallet.setTooltip("HU-1001 PALLET-EUR");
	carton.setTooltip("HU-2001 CARTON-M");
	const at = createCellGrid({ columns: 4, rows: 2, items: [pallet, carton, plain] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.strictEqual(
		(pallet.getDomRef() as HTMLElement).getAttribute("title"),
		"HU-1001 PALLET-EUR",
		"root cell",
	);
	assert.strictEqual(
		(carton.getDomRef() as HTMLElement).getAttribute("title"),
		"HU-2001 CARTON-M",
		"nested cell",
	);
	assert.notOk((plain.getDomRef() as HTMLElement).hasAttribute("title"), "none when unset");
	at.destroy();
});

QUnit.module("CellGrid - state class suffix contract");

QUnit.test('default state ("") emits no --{state} class', async (assert: Assert) => {
	const item = createItem({ key: "A", column: 1, row: 1 });
	const at = createCellGrid({ columns: 2, rows: 2, items: [item] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	const offending = Array.from(cell.classList).filter(
		(c) =>
			c.startsWith("ui5MiscUtilCellGridCell--") &&
			!["sharp", "immovable"].includes(c.replace("ui5MiscUtilCellGridCell--", "")),
	);
	assert.deepEqual(offending, [], "No state-suffix class for default state");
	at.destroy();
});

QUnit.test("ValueState state emits suffix verbatim", async (assert: Assert) => {
	const item = createItem({ key: "A", column: 1, row: 1, state: "warning" });
	const at = createCellGrid({ columns: 2, rows: 2, items: [item] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	assert.ok(cell.classList.contains("ui5MiscUtilCellGridCell--warning"));
	at.destroy();
});

QUnit.test("custom state emits suffix verbatim", async (assert: Assert) => {
	const item = createItem({ key: "A", column: 1, row: 1, state: "consumer-state" });
	const at = createCellGrid({ columns: 2, rows: 2, items: [item] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	assert.ok(cell.classList.contains("ui5MiscUtilCellGridCell--consumer-state"));
	at.destroy();
});

// ============================================================
// Module: CellGrid - resize grip rendering
// ============================================================
QUnit.module("CellGrid - resize grip rendering");

QUnit.test("grip not rendered when resizeEnabled is false", async (assert: Assert) => {
	const t = createCellGrid({
		resizeEnabled: false,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getDomRef()!.querySelector(".ui5MiscUtilCellGridCell")!;
	assert.notOk(
		cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip"),
		"no grip when feature is off",
	);
	t.destroy();
});

QUnit.test(
	"grip rendered on a resizable cell when resizeEnabled is true",
	async (assert: Assert) => {
		const t = createCellGrid({
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getDomRef()!.querySelector(".ui5MiscUtilCellGridCell")!;
		assert.ok(cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip"), "grip rendered");
		t.destroy();
	},
);

QUnit.test("grip opts out of browser touch panning", async (assert: Assert) => {
	// Without touch-action: none, a touch drag on the grip is claimed by the
	// browser for panning and the resize gesture gets a pointercancel.
	const t = createCellGrid({
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const grip = t.getDomRef()!.querySelector("[data-cellgrid-resize-grip]") as HTMLElement;
	assert.strictEqual(window.getComputedStyle(grip).touchAction, "none", "touch-action: none");
	t.destroy();
});

QUnit.test("grip is shown at rest on devices without hover", async (assert: Assert) => {
	// A touch-primary device matches neither :hover nor :focus-visible on a
	// tap, so without this rule the grip stays at opacity 0. The test browser
	// has hover, so check that a (hover: none) rule targets the rendered grip.
	const t = createCellGrid({
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const grip = t.getDomRef()!.querySelector("[data-cellgrid-resize-grip]") as HTMLElement;
	const opacities = [...document.styleSheets]
		.flatMap((sheet) => [...sheet.cssRules])
		.filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule)
		.filter((rule) => rule.conditionText === "(hover: none)")
		.flatMap((rule) => [...rule.cssRules] as CSSStyleRule[])
		.filter((rule) => grip.matches(rule.selectorText))
		.map((rule) => rule.style.opacity);
	assert.deepEqual(opacities, ["0.9"], "one (hover: none) rule shows the grip");
	t.destroy();
});

// Resize is governed by `resizable` alone; the drag-side `movable` flag
// must not take the grip away.
QUnit.test("grip still rendered on an immovable item", async (assert: Assert) => {
	const t = createCellGrid({
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A", movable: false })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getDomRef()!.querySelector(".ui5MiscUtilCellGridCell")!;
	assert.ok(cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip"), "grip on immovable");
	t.destroy();
});

QUnit.test("grip suppressed when item.resizable is false", async (assert: Assert) => {
	const t = createCellGrid({
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A", resizable: false })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getDomRef()!.querySelector(".ui5MiscUtilCellGridCell")!;
	assert.notOk(
		cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip"),
		"no grip on opted-out item",
	);
	t.destroy();
});

QUnit.module("CellGrid - resize validation under rotation");

QUnit.test(
	"rotated item: keyboard resize validates visual footprint and commits translated logical spans",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1, title: "A", rotation: 90 });
		const t = createCellGrid({
			columns: 4,
			rows: 2,
			resizeEnabled: true,
			autoUpdate: true,
			items: [item],
		});
		try {
			t.placeAt("qunit-fixture");
			await nextUIUpdate();

			const cell = item.getDomRef() as HTMLElement;
			const indicator = t.getDomRef("dropIndicator") as HTMLElement;
			cell.focus();
			dispatchKey(cell, " ", "Space", true);

			// Rotation 90: growing visual width to 3 (logical rowSpan=3, columnSpan=1) fits in 4x2.
			dispatchKey(cell, "ArrowRight", "ArrowRight");
			dispatchKey(cell, "ArrowRight", "ArrowRight");
			assert.ok(
				indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--valid"),
				"visual 3x1 (logical 1x3) fits at rotation 90",
			);

			// Growing visual height to 3 (logical columnSpan=3) overflows the 2 rows.
			dispatchKey(cell, "ArrowDown", "ArrowDown");
			assert.ok(
				indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--valid"),
				"visual 3x2 (logical 2x3) fits at rotation 90",
			);
			dispatchKey(cell, "ArrowDown", "ArrowDown");
			assert.ok(
				indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--blocked"),
				"visual 3x3 (logical 3x3) is blocked by the 2-row bound",
			);

			// Return to visual 3x1 and commit; logical rowSpan becomes 3 while columnSpan stays 1.
			dispatchKey(cell, "ArrowUp", "ArrowUp");
			dispatchKey(cell, "ArrowUp", "ArrowUp");
			dispatchKey(cell, " ", "Space");
			assert.strictEqual(item.getColumnSpan(), 1, "logical columnSpan stays 1");
			assert.strictEqual(item.getRowSpan(), 3, "logical rowSpan grows to 3");
		} finally {
			t.destroy();
		}
	},
);

QUnit.module("CellGrid - resize commit semantics");

QUnit.test(
	"keyboard commit writes spans and fires resize when autoUpdate is true",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			autoUpdate: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let payload: CellGrid$ResizeEventParameters | undefined;
		t.attachResize((e) => {
			payload = e.getParameters();
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true); // enter
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		dispatchKey(cell, "ArrowDown", "ArrowDown");
		dispatchKey(cell, " ", "Space"); // commit
		await nextUIUpdate();
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 2, "column span written");
		assert.strictEqual(t.getItems()[0].getRowSpan(), 2, "row span written");
		assert.ok(payload, "resize fired");
		assert.deepEqual(
			{ newColumnSpan: payload!.newColumnSpan, newRowSpan: payload!.newRowSpan },
			{ newColumnSpan: 2, newRowSpan: 2 },
			"payload reports new spans",
		);
		t.destroy();
	},
);

QUnit.test(
	"keyboard commit fires resize but does not write spans when autoUpdate is false",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			autoUpdate: false,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let fired = false;
		t.attachResize(() => {
			fired = true;
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		dispatchKey(cell, "ArrowDown", "ArrowDown");
		dispatchKey(cell, " ", "Space");
		await nextUIUpdate();
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "column span untouched");
		assert.strictEqual(t.getItems()[0].getRowSpan(), 1, "row span untouched");
		assert.ok(fired, "resize fired so consumer can write spans");
		t.destroy();
	},
);

QUnit.test(
	"preventDefault on resizeRequested blocks the keyboard commit",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			autoUpdate: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		t.attachResizeRequested((e) => e.preventDefault());
		let resizeFired = false;
		t.attachResize(() => {
			resizeFired = true;
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		dispatchKey(cell, " ", "Space");
		await nextUIUpdate();
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "spans untouched");
		assert.notOk(resizeFired, "resize did not fire after preventDefault");
		t.destroy();
	},
);

QUnit.module("CellGrid - resize pointer drag");

const dispatchPointer = (
	target: Element,
	type: string,
	x: number,
	y: number,
	shiftKey = false,
): void => {
	target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			clientX: x,
			clientY: y,
			pointerType: "mouse",
			pointerId: 1,
			shiftKey,
		}),
	);
};

QUnit.test("losing pointer capture cancels only the active grip resize", async (assert: Assert) => {
	const grid = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	grid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = grid.getItems()[0];
	const grip = item
		.getDomRef()!
		.querySelector<HTMLElement>(".ui5MiscUtilCellGridCell__resizeGrip")!;
	const { right, bottom, width } = item.getDomRef()!.getBoundingClientRect();
	const drag = () => {
		dispatchPointer(grip, "pointerdown", right - 1, bottom - 1);
		dispatchPointer(grip, "pointermove", right + width, bottom);
	};
	drag();
	dispatchPointer(grip, "lostpointercapture", right, bottom);
	dispatchPointer(grip, "pointerup", right + width, bottom);
	assert.strictEqual(item.getColumnSpan(), 1, "late release after capture loss cannot commit");
	drag();
	grip.dispatchEvent(new PointerEvent("lostpointercapture", { pointerId: 2 }));
	dispatchPointer(grip, "pointerup", right + width, bottom);
	assert.strictEqual(item.getColumnSpan(), 2, "another pointer cannot cancel a fresh gesture");
	grid.destroy();
});

QUnit.test("pointer drag from grip commits a 2x2 resize", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const grip = item
		.getDomRef()!
		.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = item.getDomRef()!.getBoundingClientRect();
	// Derive per-cell pixel size from the rendered DOM so the test is
	// independent of rem-to-px conversion (browser default font, OS DPI
	// scaling). The implementation rounds dx / cellSize.width to a span
	// delta; a 1.2 multiplier sits cleanly inside the [0.5, 1.5) Math.round
	// +1 bucket regardless of the actual cell pixel width.
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 1.2 * stepY,
	);
	dispatchPointer(grip, "pointerup", cellRect.right + 1.2 * stepX, cellRect.bottom + 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grown to 2");
	assert.strictEqual(item.getRowSpan(), 2, "rowSpan grown to 2");
	t.destroy();
});

QUnit.test("Shift held during pointer drag locks to the dominant axis", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const grip = item
		.getDomRef()!
		.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = item.getDomRef()!.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	// Horizontally dominant move: visual width grows by ~1 cell, vertical
	// stays inside the start cell so Shift locks the row span.
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 0.2 * stepY,
		true,
	);
	dispatchPointer(
		grip,
		"pointerup",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 0.2 * stepY,
		true,
	);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grew");
	assert.strictEqual(item.getRowSpan(), 1, "rowSpan locked");
	t.destroy();
});

QUnit.test("blocked drag does not commit", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 2, row: 1, title: "B" }),
		],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const grip = item
		.getDomRef()!
		.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = item.getDomRef()!.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(grip, "pointermove", cellRect.right + 1.2 * stepX, cellRect.bottom);
	dispatchPointer(grip, "pointerup", cellRect.right + 1.2 * stepX, cellRect.bottom);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 1, "columnSpan untouched");
	t.destroy();
});

QUnit.test(
	"pointer drag on rotation=90 item maps visual deltas to logical spans",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 4,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [
				createItem({
					key: "r",
					column: 2,
					row: 2,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "R",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		// rotation=90 swaps visual axes: visual width = logical rowSpan,
		// visual height = logical columnSpan. Per-cell pixel size derives
		// from those visual spans so the deltas land cleanly in the +1
		// round bucket regardless of rem-to-px conversion.
		const stepX = cellRect.width / item.getRowSpan();
		const stepY = cellRect.height / item.getColumnSpan();
		// One cell to the right (visual) + one cell down (visual). User
		// expectation: rowSpan +1, columnSpan +1.
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		await nextUIUpdate();
		assert.strictEqual(item.getColumnSpan(), 2, "logical columnSpan grew (visual height +1)");
		assert.strictEqual(item.getRowSpan(), 3, "logical rowSpan grew (visual width +1)");
		t.destroy();
	},
);

QUnit.test(
	"Shift axis-lock on rotation=90 item locks visual axis, not logical",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 4,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [
				createItem({
					key: "r",
					column: 2,
					row: 2,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "R",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		const stepX = cellRect.width / item.getRowSpan();
		const stepY = cellRect.height / item.getColumnSpan();
		// Visual-horizontal-dominant move with Shift: visual height stays
		// the same; for rotation 90 that means logical columnSpan stays.
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 0.2 * stepY,
			true,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 0.2 * stepY,
			true,
		);
		await nextUIUpdate();
		assert.strictEqual(item.getColumnSpan(), 1, "logical columnSpan locked (visual height)");
		assert.strictEqual(item.getRowSpan(), 3, "logical rowSpan grew (visual width +1)");
		t.destroy();
	},
);

QUnit.test("Pointer-down on the grip stops the press path", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	let bubbled = false;
	cell.addEventListener("pointerdown", () => {
		bubbled = true;
	});
	const down = new PointerEvent("pointerdown", {
		bubbles: true,
		cancelable: true,
		button: 0,
		pointerId: 1,
		pointerType: "mouse",
	});
	grip.dispatchEvent(down);
	// A cancelled pointerdown suppresses the compatibility mousedown that
	// starts UI5's tap, and a stopped one never reaches UI5's event dispatch.
	assert.ok(down.defaultPrevented, "grip pointerdown is default-prevented");
	assert.notOk(bubbled, "grip pointerdown does not bubble to the cell");
	dispatchPointer(grip, "pointerup", 0, 0);
	t.destroy();
});

QUnit.test("Escape mid pointer drag cancels without committing", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	let resizeFired = 0;
	t.attachResize(() => {
		resizeFired++;
	});
	const item = t.getItems()[0];
	const cell = item.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 1.2 * stepY,
	);
	dispatchKey(cell, "Escape", "Escape");
	dispatchPointer(grip, "pointerup", cellRect.right + 1.2 * stepX, cellRect.bottom + 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 1, "columnSpan untouched");
	assert.strictEqual(item.getRowSpan(), 1, "rowSpan untouched");
	assert.strictEqual(resizeFired, 0, "no resize event fired");
	t.destroy();
});

QUnit.test("Escape mid pointer drag detaches the gesture's listeners", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resizeCtrl = (
		t as unknown as {
			_resizeController: {
				onPointerMove(event: PointerEvent, item: unknown): void;
			};
		}
	)._resizeController;
	const originalMove = resizeCtrl.onPointerMove.bind(resizeCtrl);
	let moveCalls = 0;
	resizeCtrl.onPointerMove = (event, item): void => {
		moveCalls++;
		originalMove(event, item);
	};
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchKey(cell, "Escape", "Escape");
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(grip, "pointermove", cellRect.right + 1, cellRect.bottom + 1);
	assert.strictEqual(moveCalls, 1, "the cancelled gesture's move listener no longer runs");
	dispatchPointer(grip, "pointerup", cellRect.right + 1, cellRect.bottom + 1);
	t.destroy();
});

QUnit.test("a re-render mid pointer drag ends the resize gesture", async (assert: Assert) => {
	// The render drops the drag's pointer listeners, so the gesture cannot
	// finish; leaving its state behind would swallow the next Escape.
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		dragDropEnabled: true,
		resizeEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 1, row: 2, title: "B" }),
		],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const [a, b] = t.getItems();
	const cell = a.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * cellRect.width,
		cellRect.bottom - 1,
	);
	assert.ok(pointerResizeOf(t), "pointer resize active");

	b.setTitle("B2");
	await nextUIUpdate();
	assert.strictEqual(pointerResizeOf(t), undefined, "pointer resize ended");

	let dragEndFired = false;
	t.attachDragEnd(() => {
		dragEndFired = true;
	});
	await pressKey(b, " ");
	await pressKey(b, "Escape");
	assert.ok(dragEndFired, "a single Escape cancels the keyboard drag started afterwards");
	t.destroy();
});

QUnit.test(
	"resizeRequested.preventDefault on pointer drag denies the commit",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let requestedFired = 0;
		let resizeFired = 0;
		t.attachResizeRequested((e) => {
			requestedFired++;
			e.preventDefault();
		});
		t.attachResize(() => {
			resizeFired++;
		});
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		const stepX = cellRect.width / item.getColumnSpan();
		const stepY = cellRect.height / item.getRowSpan();
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		await nextUIUpdate();
		assert.strictEqual(requestedFired, 1, "resizeRequested fired once");
		assert.strictEqual(resizeFired, 0, "resize did not fire after preventDefault");
		assert.strictEqual(item.getColumnSpan(), 1, "columnSpan unchanged");
		assert.strictEqual(item.getRowSpan(), 1, "rowSpan unchanged");
		t.destroy();
	},
);

QUnit.test(
	"pointer drag with autoUpdate=false fires resize but does not write spans",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			autoUpdate: false,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let observedNewCols = 0;
		let observedNewRows = 0;
		t.attachResize((e) => {
			observedNewCols = e.getParameter("newColumnSpan")!;
			observedNewRows = e.getParameter("newRowSpan")!;
		});
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		const stepX = cellRect.width / item.getColumnSpan();
		const stepY = cellRect.height / item.getRowSpan();
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		await nextUIUpdate();
		assert.strictEqual(observedNewCols, 2, "resize event reported newColumnSpan=2");
		assert.strictEqual(observedNewRows, 2, "resize event reported newRowSpan=2");
		assert.strictEqual(item.getColumnSpan(), 1, "columnSpan not auto-written");
		assert.strictEqual(item.getRowSpan(), 1, "rowSpan not auto-written");
		t.destroy();
	},
);

// ============================================================
// Module: CellGrid - keyboard resize mode
// ============================================================

QUnit.module("CellGrid - keyboard resize mode");

const indicatorEl = (t: InstanceType<typeof CellGrid>): HTMLElement | null =>
	t.getDomRef("dropIndicator") as HTMLElement | null;

const indicatorIsVisible = (t: InstanceType<typeof CellGrid>): boolean => {
	const node = indicatorEl(t);
	return !!node && !node.classList.contains("ui5MiscUtilCellGridDropIndicator--hidden");
};

const indicatorSpan = (t: InstanceType<typeof CellGrid>): { col: number; row: number } | null => {
	const node = indicatorEl(t);
	if (!node) return null;
	const colMatch = /span\s+(\d+)/.exec(node.style.gridColumn);
	const rowMatch = /span\s+(\d+)/.exec(node.style.gridRow);
	if (!colMatch || !rowMatch) return null;
	return { col: Number(colMatch[1]), row: Number(rowMatch[1]) };
};

QUnit.test("Shift+Space enters resize mode on focused cell", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	await nextUIUpdate();
	assert.ok(indicatorIsVisible(t), "indicator painted at item footprint");
	assert.deepEqual(indicatorSpan(t), { col: 1, row: 1 }, "indicator matches 1x1 item");
	t.destroy();
});

QUnit.test("Shift+Space is a no-op when resizeEnabled is false", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: false,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	await nextUIUpdate();
	assert.notOk(indicatorIsVisible(t), "indicator stays hidden when resize is disabled");
	t.destroy();
});

QUnit.test(
	"auto-repeated Space and Shift+Space keydown do not toggle the gesture",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		const repeat = (shiftKey: boolean) =>
			cell.dispatchEvent(
				new KeyboardEvent("keydown", {
					bubbles: true,
					cancelable: true,
					key: " ",
					code: "Space",
					shiftKey,
					repeat: true,
				}),
			);

		dispatchKey(cell, " ", "Space");
		repeat(false);
		assert.ok(dragStateOf(t), "held Space keeps the item picked up");
		dispatchKey(cell, "Escape", "Escape");

		dispatchKey(cell, " ", "Space", true);
		repeat(true);
		assert.ok(keyboardResizeOf(t), "held Shift+Space keeps resize mode open");
		t.destroy();
	},
);

QUnit.test("ArrowRight in resize mode grows columnSpan by 1", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	await nextUIUpdate();
	assert.deepEqual(indicatorSpan(t), { col: 2, row: 1 }, "indicator grew to 2x1");
});

for (const autoUpdate of [true, false]) {
	QUnit.test(
		`keyboard resize rechecks collisions after a rebind (autoUpdate=${autoUpdate})`,
		async (assert) => {
			const a = createItem({ key: "a", column: 1, row: 1, title: "A" });
			const b = createItem({ key: "b", column: 3, row: 1, title: "B" });
			const grid = createCellGrid({
				columns: 3,
				rows: 1,
				resizeEnabled: true,
				autoUpdate,
				items: [a, b],
			});
			const events: string[] = [];
			grid.attachResizeRequested(() => {
				events.push("requested");
			});
			grid.attachResize(() => {
				events.push("resize");
			});
			grid.placeAt("qunit-fixture");
			await nextUIUpdate();
			const cell = a.getDomRef() as HTMLElement;
			cell.focus();
			dispatchKey(cell, " ", "Space", true);
			dispatchKey(cell, "ArrowRight", "ArrowRight");
			assert.deepEqual(indicatorSpan(grid), { col: 2, row: 1 });
			b.setColumn(2);
			await nextUIUpdate();
			dispatchKey(a.getDomRef() as HTMLElement, " ", "Space");
			assert.deepEqual(events, [], "stale proposal is never sent to the consumer");
			assert.strictEqual(a.getColumnSpan(), 1, "origin stays clear of B");
			grid.destroy();
		},
	);
}

QUnit.test("a resize loses ownership when the item moves to a different grid", async (assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, title: "A" });
	const source = createCellGrid({ columns: 3, rows: 1, resizeEnabled: true, items: [item] });
	const destination = createCellGrid({ columns: 3, rows: 1, resizeEnabled: true });
	source.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	assert.ok(indicatorIsVisible(source), "the source grid shows the resize proposal before move");
	destination.addItem(item);
	await nextUIUpdate();
	assert.notOk(indicatorIsVisible(source), "the old grid no longer owns the proposal");
	source.destroy();
	destination.destroy();
});

QUnit.test("ArrowLeft clamps to 1", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowLeft", "ArrowLeft");
	assert.deepEqual(indicatorSpan(t), { col: 1, row: 1 }, "indicator clamped at 1x1");
	assert.notOk(
		indicatorEl(t)!.classList.contains("ui5MiscUtilCellGridDropIndicator--blocked"),
		"clamped, not blocked",
	);
	t.destroy();
});

QUnit.test("Space commits, item spans updated", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		autoUpdate: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	dispatchKey(cell, "ArrowDown", "ArrowDown");
	dispatchKey(cell, " ", "Space");
	await nextUIUpdate();
	assert.notOk(indicatorIsVisible(t), "indicator gone after commit");
	t.destroy();
});

QUnit.test("Escape cancels resize mode without committing", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	dispatchKey(cell, "Escape", "Escape");
	assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "no commit");
	assert.notOk(indicatorIsVisible(t), "indicator gone after Escape");
	dispatchKey(cell, " ", "Space"); // would commit if mode were still active
	assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "subsequent Space is a no-op");
	t.destroy();
});

QUnit.test(
	"Escape cancelling a keyboard or pointer resize does not close an enclosing Dialog",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		const dialog = new Dialog({ content: [t] });
		await new Promise<void>((resolve) => {
			dialog.attachEventOnce("afterOpen", () => resolve());
			dialog.open();
		});
		// `isOpen()` stays true through the close animation; `beforeClose`
		// fires as soon as the Dialog starts closing.
		let closing = 0;
		dialog.attachBeforeClose(() => {
			closing++;
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();

		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "Escape", "Escape");
		await nextUIUpdate();
		assert.strictEqual(closing, 0, "keyboard resize: dialog not closed");

		const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
		const rect = cell.getBoundingClientRect();
		dispatchPointer(grip, "pointerdown", rect.right - 1, rect.bottom - 1);
		dispatchKey(cell, "Escape", "Escape");
		await nextUIUpdate();
		assert.strictEqual(closing, 0, "pointer resize: dialog not closed");
		dialog.destroy();
	},
);

QUnit.test("R is ignored in resize mode", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "r", "KeyR");
	assert.strictEqual(t.getItems()[0].getRotation(), 0, "rotation ignored");
	assert.ok(indicatorIsVisible(t), "still in resize mode (indicator visible)");
	t.destroy();
});

QUnit.test(
	"entering resize cancels active keyboard drag (mutual exclusion)",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space"); // drag pickup
		await nextUIUpdate();
		assert.ok(indicatorIsVisible(t), "drag indicator visible");
		dispatchKey(cell, " ", "Space", true); // resize toggle
		await nextUIUpdate();
		// In resize mode, ArrowRight grows the resize span; if drag were still
		// active it would move the indicator instead. Observe the resize-mode
		// behaviour to confirm the takeover.
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		await nextUIUpdate();
		assert.deepEqual(indicatorSpan(t), { col: 2, row: 1 }, "ArrowRight grew the resize span");
		t.destroy();
	},
);

// ============================================================
// Module: CellGrid - resize gating contract
// ============================================================

QUnit.module("CellGrid - resize gating contract");

QUnit.test("Shift+Space on an immovable item still enters resize mode", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A", movable: false })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	assert.ok(indicatorIsVisible(t), "resize mode entered: indicator painted");
	t.destroy();
});

QUnit.test(
	"Shift+Space on item with resizable=false does not enter resize mode",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A", resizable: false })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		assert.notOk(indicatorIsVisible(t), "no entry: indicator never painted");
		t.destroy();
	},
);

// ============================================================
// Module: CellGrid - keyboard resize indicator with rotation
// ============================================================

QUnit.module("CellGrid - keyboard resize indicator with rotation");

QUnit.test(
	"keyboard entry on rotation=90 item paints indicator with visual spans",
	async (assert: Assert) => {
		// Logical 1x2 + rotation 90 renders as visual 2x1. The indicator must
		// match the cell's painted footprint (`grid-column: 1 / span 2`,
		// `grid-row: 1 / span 1`), not the logical spans.
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			items: [
				createItem({
					key: "a",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "A",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		assert.strictEqual(
			indicator.style.gridColumn,
			"1 / span 2",
			"indicator visual columnSpan = item's rowSpan after item rotation",
		);
		assert.strictEqual(
			indicator.style.gridRow,
			"1 / span 1",
			"indicator visual rowSpan = item's columnSpan after item rotation",
		);
		t.destroy();
	},
);

QUnit.test(
	"blocked arrow press paints indicator in blocked state at current valid spans",
	async (assert: Assert) => {
		// Two items side by side, no room for A to grow right. ArrowRight is
		// rejected; the indicator should turn blocked at A's current footprint
		// so keyboard users see the same visual feedback as pointer drag.
		const t = createCellGrid({
			columns: 2,
			rows: 2,
			resizeEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1, title: "A" }),
				createItem({ key: "b", column: 2, row: 1, title: "B" }),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true); // enter resize mode
		await nextUIUpdate();
		dispatchKey(cell, "ArrowRight", "ArrowRight"); // blocked by B
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		assert.ok(
			indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--blocked"),
			"indicator paints blocked state on rejected arrow press",
		);
		assert.strictEqual(
			indicator.style.gridColumn,
			"1 / span 1",
			"blocked indicator footprint = current valid spans",
		);
		// Commit at this point: if the blocked arrow had advanced the proposed
		// span, the commit would write 2; the contract is that it stays at 1.
		dispatchKey(cell, " ", "Space");
		await nextUIUpdate();
		assert.strictEqual(
			t.getItems()[0].getColumnSpan(),
			1,
			"commit writes the still-valid span, not the rejected one",
		);
		t.destroy();
	},
);

QUnit.test(
	"ArrowRight on a rotation=90 item widens the footprint the user sees",
	async (assert: Assert) => {
		// Regression: the arrow delta was applied straight to the logical
		// spans, so on a rotated item ArrowRight grew the cell downwards.
		// The pointer path has always translated through the same axis
		// swap; "Right grows" is the documented contract for both.
		const t = createCellGrid({
			columns: 4,
			rows: 4,
			resizeEnabled: true,
			items: [
				createItem({
					key: "a",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "A",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		// Logical 1x2 + item rotation 90 paints 2 wide, 1 tall. ArrowRight
		// grows the logical rowSpan to 3, which is the visual width.
		assert.strictEqual(indicator.style.gridColumn, "1 / span 3", "visual columnSpan grew to 3");
		assert.strictEqual(indicator.style.gridRow, "1 / span 1", "visual rowSpan is untouched");
		t.destroy();
	},
);

QUnit.test(
	"ArrowLeft under control rotation 90 grows the edge the arrow points at",
	async (assert: Assert) => {
		// Control rotation swaps the axes the same way item rotation does,
		// and it also maps the logical origin onto the physical top-right, so
		// the cell extends leftward from a fixed right edge. The arrow names
		// the edge that moves: ArrowLeft grows here, ArrowRight shrinks.
		const t = createCellGrid({
			columns: 4,
			rows: 4,
			rotation: 90,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowLeft", "ArrowLeft");
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		assert.strictEqual(
			indicator.style.gridColumn,
			"3 / span 2",
			"the painted footprint is two tracks wide",
		);
		assert.strictEqual(indicator.style.gridRow, "1 / span 1", "and one track tall");

		dispatchKey(cell, "ArrowRight", "ArrowRight");
		await nextUIUpdate();
		assert.strictEqual(
			indicator.style.gridColumn,
			"4 / span 1",
			"ArrowRight pulls the same edge back",
		);
		t.destroy();
	},
);

// ============================================================
// Module: CellGrid - resize direction under control rotation
// ============================================================

QUnit.module("CellGrid - resize direction under control rotation");

/** The cell corner a resize grows away from, per control rotation in LTR. */
const GRIP_CORNER: Record<number, { x: "left" | "right"; y: "top" | "bottom" }> = {
	0: { x: "right", y: "bottom" },
	90: { x: "left", y: "bottom" },
	180: { x: "left", y: "top" },
	270: { x: "right", y: "top" },
};

// Which half of the cell the grip's centre falls in. Comparing centres rather
// than edges keeps the assertion independent of the cell's border width.
const horizontalHalf = (cell: HTMLElement, grip: HTMLElement): "left" | "right" => {
	const c = cell.getBoundingClientRect();
	const g = grip.getBoundingClientRect();
	return (g.left + g.right) / 2 > (c.left + c.right) / 2 ? "right" : "left";
};

const verticalHalf = (cell: HTMLElement, grip: HTMLElement): "top" | "bottom" => {
	const c = cell.getBoundingClientRect();
	const g = grip.getBoundingClientRect();
	return (g.top + g.bottom) / 2 > (c.top + c.bottom) / 2 ? "bottom" : "top";
};

for (const rotation of [0, 90, 180, 270] as const) {
	QUnit.test(
		`rotation ${rotation}: the grip sits on the corner that moves`,
		async (assert: Assert) => {
			const t = createCellGrid({
				columns: 4,
				rows: 3,
				cellWidth: "5rem",
				cellHeight: "5rem",
				rotation,
				resizeEnabled: true,
				items: [createItem({ key: "a", column: 2, row: 2, title: "A" })],
			});
			t.placeAt("qunit-fixture");
			await nextUIUpdate();
			const cell = t.getItems()[0].getDomRef() as HTMLElement;
			const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
			const corner = GRIP_CORNER[rotation];
			assert.strictEqual(
				horizontalHalf(cell, grip),
				corner.x,
				`grip sits in the cell's ${corner.x} half`,
			);
			assert.strictEqual(
				verticalHalf(cell, grip),
				corner.y,
				`grip sits in the cell's ${corner.y} half`,
			);
			t.destroy();
		},
	);
}

QUnit.test("rotation 180: pointer drag up-left grows the cell", async (assert: Assert) => {
	// At 180 the logical origin renders at the physical bottom-right, so a
	// growing span extends up and to the left. Dragging the grip the way the
	// cell actually expands has to be what commits the resize.
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		rotation: 180,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const cell = item.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.left + 1, cellRect.top + 1);
	dispatchPointer(grip, "pointermove", cellRect.left - 1.2 * stepX, cellRect.top - 1.2 * stepY);
	dispatchPointer(grip, "pointerup", cellRect.left - 1.2 * stepX, cellRect.top - 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grown to 2");
	assert.strictEqual(item.getRowSpan(), 2, "rowSpan grown to 2");
	t.destroy();
});

QUnit.test("rotation 180: ArrowUp grows the vertical axis", async (assert: Assert) => {
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		rotation: 180,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowUp", "ArrowUp");
	await nextUIUpdate();
	const indicator = indicatorEl(t)!;
	assert.strictEqual(indicator.style.gridRow, "2 / span 2", "the footprint grew upward");
	assert.strictEqual(indicator.style.gridColumn, "4 / span 1", "horizontal axis untouched");
	t.destroy();
});

QUnit.test("rotation 270: ArrowRight grows the horizontal axis", async (assert: Assert) => {
	// 270 pins the bottom-left corner: horizontal growth runs rightward
	// again, but the vertical axis is the inverted one.
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		rotation: 270,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	await nextUIUpdate();
	const indicator = indicatorEl(t)!;
	assert.strictEqual(indicator.style.gridColumn, "1 / span 2", "the footprint grew rightward");
	assert.strictEqual(indicator.style.gridRow, "4 / span 1", "vertical axis untouched");
	t.destroy();
});

QUnit.module("CellGrid - resize direction under rotation and RTL", {
	beforeEach(this: sinon.SinonSandbox) {
		this.stub(Localization, "getRTL").returns(true);
		document.getElementById("qunit-fixture")!.dir = "rtl";
	},
	afterEach() {
		document.getElementById("qunit-fixture")!.removeAttribute("dir");
	},
});

QUnit.test("RTL rotation 90: the two horizontal flips cancel", async (assert: Assert) => {
	// Rotation 90 grows leftward in the physical grid; RTL mirrors the grid
	// onto the screen. Composed, the grip is back on the visual right and
	// ArrowRight grows again.
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		rotation: 90,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
	assert.strictEqual(horizontalHalf(cell, grip), "right", "grip is back on the visual right");

	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	await nextUIUpdate();
	assert.strictEqual(
		indicatorEl(t)!.style.gridColumn,
		"2 / span 2",
		"ArrowRight grows the horizontal axis again",
	);
	t.destroy();
});

// ============================================================
// Module: CellGrid - renderer clamps misconfigured spans
// ============================================================

QUnit.module("CellGrid - renderer clamps misconfigured spans");

QUnit.test(
	"item placed past the right edge renders with clamped grid-column",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 2, row: 1, columnSpan: 3, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			cell.style.gridColumn,
			"2 / span 1",
			"columnSpan clamped from 3 to 1 (grid is 2 wide, anchor at col 2)",
		);
		// Item data unchanged: only the rendered span is reduced.
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 3, "logical columnSpan preserved");
		t.destroy();
	},
);

QUnit.test(
	"item placed past the bottom edge renders with clamped grid-row",
	async (assert: Assert) => {
		const t = createCellGrid({
			columns: 3,
			rows: 2,
			items: [createItem({ key: "a", column: 1, row: 2, rowSpan: 3, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			cell.style.gridRow,
			"2 / span 1",
			"rowSpan clamped from 3 to 1 (grid is 2 tall, anchor at row 2)",
		);
		t.destroy();
	},
);

QUnit.test(
	"an item anchored past the last track renders inside the grid",
	async (assert: Assert) => {
		// Regression: only the span was clamped, so an anchor past the last
		// track kept its value and CSS Grid opened an implicit track for it -
		// exactly the overflow the clamp exists to prevent.
		const t = createCellGrid({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 4, row: 3, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			cell.style.gridColumn,
			"2 / span 1",
			"anchor clamped to the last column",
		);
		assert.strictEqual(cell.style.gridRow, "2 / span 1", "anchor clamped to the last row");
		assert.strictEqual(t.getItems()[0].getColumn(), 4, "item data is left unchanged");
		t.destroy();
	},
);

QUnit.test("span overflow is clamped under control rotation 90 and 180", async (assert: Assert) => {
	// Rotation maps a logical overflow to a physical start <= 0, so the
	// clamp has to run on logical spans before rotating.
	const cases: {
		settings: $CellGridSettings;
		item: $CellGridItemSettings;
	}[] = [
		{
			settings: { columns: 3, rows: 2, rotation: 90 },
			item: { key: "a", column: 1, row: 2, rowSpan: 3 },
		},
		{
			settings: { columns: 2, rows: 2, rotation: 180 },
			item: { key: "a", column: 2, row: 2, columnSpan: 3 },
		},
	];
	for (const { settings, item } of cases) {
		const t = createCellGrid({ ...settings, items: [createItem(item)] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		const label = `rotation ${settings.rotation}`;
		assert.strictEqual(cell.style.gridColumn, "1 / span 1", `${label}: grid-column`);
		assert.strictEqual(cell.style.gridRow, "1 / span 1", `${label}: grid-row`);
		t.destroy();
	}
});

// ============================================================
// Module: CellGrid - frame-aware drop resolution
// ============================================================
QUnit.module("CellGrid - frame-aware drop resolution");

QUnit.test("within-frame move resolves to move", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const b = createItem({ key: "b", column: 2, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [a, b],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(a, 4, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "Move", "Empty cell in same frame → move");
	assert.strictEqual(resolved.targetParent, null, "Target parent is the root frame");
	assert.deepEqual(resolved.displacedPlacements, [], "No displacements for a plain move");
	t.destroy();
});

QUnit.test("within-frame swap resolves to swap with one displacement", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const b = createItem({ key: "b", column: 2, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		swapMode: "Single",
		items: [a, b],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(a, 2, 1, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "Swap", "Occupied cell → swap");
	assert.strictEqual(resolved.displacedPlacements.length, 1, "Exactly one displaced item");
	assert.strictEqual(resolved.displacedPlacements[0].item, b, "B is the displaced item");
	t.destroy();
});

QUnit.test("cross-frame nest into container resolves to nest", async (assert: Assert) => {
	const root = createItem({ key: "root", column: 1, row: 1 });
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [root, container],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(
		root,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "Nest", "Root item → container's empty cell is nest");
	assert.strictEqual(resolved.targetParent, container, "Target parent is the container");
	t.destroy();
});

QUnit.test("cross-frame unnest to root resolves to unnest", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [container, child],
	});
	child.setParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(child, 1, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "Unnest", "Child → root empty cell is unnest");
	assert.strictEqual(resolved.targetParent, null, "Target parent is root");
	t.destroy();
});

QUnit.test("cross-frame nest between containers resolves to nest", async (assert: Assert) => {
	const containerA = createItem({
		key: "A",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const containerB = createItem({
		key: "B",
		column: 3,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [containerA, containerB, child],
	});
	child.setParentKey(containerA.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(
		child,
		2,
		2,
		{ columnSpan: 1, rowSpan: 1 },
		containerB,
	);
	assert.strictEqual(resolved.action, "Nest", "Container A's child → container B is nest");
	assert.strictEqual(resolved.targetParent, containerB, "Target parent is container B");
	t.destroy();
});

// Regression: a Single-mode swap inside a container's inner frame must
// bound the displaced occupant by the container's innerColumns/innerRows,
// not by the root grid's columns/rows.
QUnit.test(
	"within-inner-frame swap keeps the displaced child inside the frame",
	async (assert: Assert) => {
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
		});
		const a = createItem({ key: "a", column: 1, row: 1 });
		const b = createItem({ key: "b", column: 2, row: 1 });
		const t = createCellGrid({
			columns: 6,
			rows: 4,
			dragDropEnabled: true,
			swapMode: "Single",
			placementMode: "NearestFit",
			items: [container, a, b],
		});
		a.setParentKey(container.getKey());
		b.setParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const internals = t as unknown as CellGridResolveDropInternals;
		const resolved = internals._resolveDropAction(
			a,
			2,
			1,
			{ columnSpan: 1, rowSpan: 1 },
			container,
		);
		assert.strictEqual(resolved.action, "Swap", "Occupied inner cell resolves to a swap");
		assert.strictEqual(resolved.displacedPlacements.length, 1, "One displaced child");
		const placement = resolved.displacedPlacements[0];
		assert.strictEqual(placement.item, b, "The inner occupant is the displaced item");
		assert.ok(
			placement.column >= 1 && placement.column <= container.getInnerColumns(),
			`Displaced column ${placement.column} is inside innerColumns=${container.getInnerColumns()}`,
		);
		assert.ok(
			placement.row >= 1 && placement.row <= container.getInnerRows(),
			`Displaced row ${placement.row} is inside innerRows=${container.getInnerRows()}`,
		);
		t.destroy();
	},
);

// A cross-frame drop onto a taken cell is an exchange: the dragged item
// takes the cell, the occupant takes the slot being vacated, frame
// included. The action still names where the dragged item ends up.
const exchangeFixture = (settings?: Partial<$CellGridSettings>) => {
	const container = createItem({
		key: "c",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const dragged = createItem({ key: "d", column: 1, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		swapMode: "Single",
		items: [container, child, dragged],
		...settings,
	});
	child.setParentKey(container.getKey());
	return { t, container, child, dragged };
};

QUnit.test("nest onto an occupied inner cell exchanges with the child", async (assert: Assert) => {
	const { t, container, child, dragged } = exchangeFixture();
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "Nest", "the action still names where the drag lands");
	assert.strictEqual(resolved.displacedPlacements.length, 1, "one displaced item");
	const placement = resolved.displacedPlacements[0];
	assert.strictEqual(placement.item, child, "the inner occupant is displaced");
	assert.strictEqual(placement.parent, null, "it takes the root frame the drag came from");
	assert.strictEqual(placement.column, 1, "at the vacated column");
	assert.strictEqual(placement.row, 1, "at the vacated row");
	t.destroy();
});

QUnit.test("unnest onto an occupied root cell exchanges", async (assert: Assert) => {
	const { t, container, child, dragged } = exchangeFixture();
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		child,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		null,
	);
	assert.strictEqual(resolved.action, "Unnest", "the child leaves the container");
	assert.strictEqual(resolved.displacedPlacements.length, 1, "one displaced item");
	assert.strictEqual(resolved.displacedPlacements[0].item, dragged, "the root occupant moves");
	assert.strictEqual(
		resolved.displacedPlacements[0].parent,
		container,
		"into the container the child vacated",
	);
	t.destroy();
});

QUnit.test("the exchange is refused when the occupant cannot fit", async (assert: Assert) => {
	// The dragged item sits in the last root column, so the two-wide child
	// has nowhere to land once it swaps out.
	const { t, container, dragged } = exchangeFixture();
	dragged.setColumn(4);
	dragged.setRow(3);
	container.getChildItems()[0].setColumnSpan(2);
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "Blocked", "no room for the counter-move, no exchange");
	t.destroy();
});

QUnit.test("the exchange is refused with more than one occupant", async (assert: Assert) => {
	const { t, container, dragged } = exchangeFixture();
	const second = createItem({ key: "child2", column: 2, row: 1 });
	t.addItem(second);
	second.setParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 2, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "Blocked", "two occupants have no single vacated slot");
	t.destroy();
});

QUnit.test("a non-displaceable occupant refuses the exchange", async (assert: Assert) => {
	const { t, container, child, dragged } = exchangeFixture();
	child.setDisplaceable(false);
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "Blocked", "a non-displaceable item is not displaced");
	t.destroy();
});

QUnit.test(
	'swapMode="None" keeps the occupied cross-frame cell blocked',
	async (assert: Assert) => {
		const { t, container, dragged } = exchangeFixture({ swapMode: "None" });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const resolved = resolveDropInternals(t)._resolveDropAction(
			dragged,
			1,
			1,
			{ columnSpan: 1, rowSpan: 1 },
			container,
		);
		assert.strictEqual(resolved.action, "Blocked", "the exchange is gated by swapMode");
		t.destroy();
	},
);

// Regression: releasing a child over its own container's root cell made
// the container the occupant, and the exchange traded it into the slot
// the child vacated, which is inside the container itself.
QUnit.test("the exchange never trades a container into itself", async (assert: Assert) => {
	const { t, child } = exchangeFixture();
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		child,
		2,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		null,
	);
	assert.strictEqual(resolved.action, "Blocked", "the container cannot host itself");
	assert.strictEqual(resolved.displacedPlacements.length, 0, "no counter-move is planned");
	t.destroy();
});

QUnit.test("atomic target rejects with blocked", async (assert: Assert) => {
	const atomic = createItem({ key: "atom", column: 1, row: 1 });
	const dragged = createItem({ key: "d", column: 2, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [atomic, dragged],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		atomic,
	);
	assert.strictEqual(resolved.action, "Blocked", "Atomic targetParent rejects Nest drops");
	t.destroy();
});

QUnit.test("cycle prevention in resolve blocks parent → descendant", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const inner = createItem({
		key: "inner",
		column: 1,
		row: 1,
		innerColumns: 2,
		innerRows: 2,
	});
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [root, inner],
	});
	inner.setParentKey(root.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(root, 1, 1, { columnSpan: 1, rowSpan: 1 }, inner);
	assert.strictEqual(
		resolved.action,
		"Blocked",
		"Dropping a container into its own descendant is blocked",
	);
	t.destroy();
});

QUnit.test(
	"cycle prevention in resolve blocks item dropped into itself",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			items: [root],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const internals = t as unknown as CellGridResolveDropInternals;
		const resolved = internals._resolveDropAction(
			root,
			1,
			1,
			{ columnSpan: 1, rowSpan: 1 },
			root,
		);
		assert.strictEqual(
			resolved.action,
			"Blocked",
			"Dropping a container into itself is blocked",
		);
		t.destroy();
	},
);

QUnit.test("dropFilter veto resolves to blocked", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		dropFilter: () => false,
		items: [a],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(a, 4, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "Blocked", "dropFilter returning false → blocked");
	t.destroy();
});

// `movable` and `displaceable` are positional: they govern whether the item itself can move,
// not whether its inner frame can gain or lose children. The control
// models the nesting, not the warehouse, so it has no basis for deciding
// that a container is sealed - a pinned container still admits children
// and still lets them leave. Consumers that need a sealed container hold
// the domain model and veto in `dropRequested` on `action === "Nest"`.
QUnit.test("a pinned container still admits a nest", async (assert: Assert) => {
	const root = createItem({ key: "root", column: 1, row: 1 });
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		movable: false,
		displaceable: false,
	});
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [root, container],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(
		root,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "Nest", "pinned target does not block membership");
	t.destroy();
});

QUnit.test("a child of a pinned container still unnests", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		movable: false,
		displaceable: false,
	});
	const child = createItem({
		key: "child",
		column: 1,
		row: 1,
		parentKey: "container",
	});
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [container, child],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(child, 1, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "Unnest", "pinned parent does not trap its children");
	t.destroy();
});

// ============================================================
// Module: CellGrid - model-driven nesting
// ============================================================
QUnit.module("CellGrid - model-driven nesting");

// A container whose `key` is empty cannot be named by a child: the commit
// writes `parentKey = ""`, which resolution maps straight back to the
// root frame. The drop used to report `Nest` + success while the item
// landed in the root grid at inner-frame coordinates.
QUnit.test("a keyless container is not a nesting target", async (assert: Assert) => {
	const container = createItem({
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const loose = createItem({ key: "loose", column: 4, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [container, loose],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(
		loose,
		2,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "Blocked", "Unnameable container refuses the nest");
	t.destroy();
});

// The approved spec says a child naming an atomic parent "renders in the
// root frame because an atomic item has no inner frame to render into".
// Without a container check the child was adopted anyway: dropped from the
// root slice, and never rendered because its parent draws no inner grid.
QUnit.test("a child naming an atomic parent renders in the root frame", async (assert: Assert) => {
	const atomic = createItem({ key: "tray", column: 1, row: 1 });
	const orphan = createItem({ key: "box", column: 2, row: 1, parentKey: "tray" });
	const t = createCellGrid({ columns: 4, rows: 3, items: [atomic, orphan] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.ok(orphan.getDomRef(), "Child still renders");
	assert.deepEqual(
		atomic.getChildItems().map((i) => i.getKey()),
		[],
		"Atomic item adopts nobody",
	);
	t.destroy();
});

/** The bound clone carrying `key`, or `undefined`. */
function byKey(cellGrid: CellGrid, key: string): CellGridItem | undefined {
	return cellGrid.getItems().find((it) => it.getKey() === key);
}

// Compare nesting relations by key, never by control reference: QUnit dumps
// both operands when a deepEqual fails, and a CellGridItem's object
// graph reaches the whole core, which overflows the stack before the
// reporter prints anything.
const keysOf = (items: CellGridItem[]) => items.map((it) => it.getKey());

// The regression the key-based API exists for. An association could never
// express this: `ManagedObject#clone` remaps an association id only when it
// is inside the template's own subtree (`aLocalIds`, ManagedObject.js:4510
// to 4514 in 1.127), so a pointer at a sibling item was copied verbatim
// into every clone and every clone resolved to the template element.
QUnit.test("aggregation-bound items nest from a parent key", async (assert: Assert) => {
	const view = await XMLView.create({
		id: "boundNestView",
		definition: `<mvc:View xmlns:mvc="sap.ui.core.mvc"
				xmlns:at="ui5.misc.util.spatial.cellgrid">
				<at:CellGrid id="grid" key="TRAY-1" columns="4" rows="3"
					items="{/hus}">
					<at:CellGridItem
						key="{key}"
						parentKey="{parentKey}"
						column="{column}" row="{row}"
						columnSpan="{columnSpan}" rowSpan="{rowSpan}"
						innerColumns="{innerColumns}" innerRows="{innerRows}" />
				</at:CellGrid>
			</mvc:View>`,
	});
	view.setModel(
		new JSONModel({
			hus: [
				{
					key: "pallet",
					parentKey: "",
					column: 1,
					row: 1,
					columnSpan: 2,
					rowSpan: 2,
					innerColumns: 2,
					innerRows: 2,
				},
				{
					key: "carton",
					parentKey: "pallet",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 1,
					innerColumns: 2,
					innerRows: 2,
				},
				{
					key: "tote",
					parentKey: "carton",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 1,
					innerColumns: 1,
					innerRows: 1,
				},
				// Names the tray, not a sibling: a root-level item in a
				// service whose parent column is always populated.
				{
					key: "loose",
					parentKey: "TRAY-1",
					column: 3,
					row: 1,
					columnSpan: 1,
					rowSpan: 1,
					innerColumns: 1,
					innerRows: 1,
				},
			],
		}),
	);
	view.placeAt("qunit-fixture");
	await nextUIUpdate();

	const cellGrid = view.byId("grid") as CellGrid;
	const pallet = byKey(cellGrid, "pallet") as CellGridItem;
	const carton = byKey(cellGrid, "carton") as CellGridItem;
	const tote = byKey(cellGrid, "tote") as CellGridItem;
	const loose = byKey(cellGrid, "loose") as CellGridItem;

	assert.deepEqual(keysOf(pallet.getChildItems()), ["carton"], "Pallet adopted the carton");
	assert.deepEqual(keysOf(carton.getChildItems()), ["tote"], "Carton adopted the tote");
	assert.deepEqual(
		keysOf(tote.getAncestorItems()),
		["pallet", "carton"],
		"Ancestors resolve root-first across two levels",
	);
	assert.deepEqual(
		keysOf(loose.getAncestorItems()),
		[],
		"A parent key naming the grid itself leaves the item at root level",
	);

	const palletInner = (pallet.getDomRef() as HTMLElement).querySelector(
		':scope > [data-cellgrid-grid="inner"]',
	) as HTMLElement;
	assert.ok(
		palletInner.contains(carton.getDomRef() as HTMLElement),
		"Carton renders inside the pallet's inner grid",
	);
	assert.ok(
		(carton.getDomRef() as HTMLElement).contains(tote.getDomRef() as HTMLElement),
		"CompartmentGrid renders inside the carton at the next nesting level",
	);

	const rootGrid = (cellGrid.getDomRef() as HTMLElement).querySelector(
		'[data-cellgrid-grid="root"]',
	) as HTMLElement;
	assert.strictEqual(
		(loose.getDomRef() as HTMLElement).parentElement,
		rootGrid,
		"The tray-keyed item renders in the root grid",
	);

	view.destroy();
});

// ============================================================
// Module: CellGrid - binding refresh during a gesture
// ============================================================
// The view is torn down in afterEach rather than at the end of each test:
// a failed assertion leaves the rest of the test running, and a view left
// in the shared fixture both clashes on its id and sits under the pixel
// hit test of any later module that drives a real drop.
let refreshView: XMLView | undefined;
QUnit.module("CellGrid - binding refresh during a gesture", {
	afterEach: () => {
		refreshView?.destroy();
		refreshView = undefined;
	},
});

type GestureInternals = {
	_focusedItem: CellGridItem | null;
};

/** A grid whose items come from a list binding, as a real route's do. */
async function createBoundCellGrid() {
	const view = await XMLView.create({
		definition: `<mvc:View xmlns:mvc="sap.ui.core.mvc"
				xmlns:at="ui5.misc.util.spatial.cellgrid">
				<at:CellGrid id="grid" columns="4" rows="3" dragDropEnabled="true"
					items="{/hus}">
					<at:CellGridItem key="{key}" column="{column}" row="{row}" />
				</at:CellGrid>
			</mvc:View>`,
	});
	const model = new JSONModel({
		hus: [
			{ key: "a", column: 1, row: 1 },
			{ key: "b", column: 2, row: 1 },
		],
	});
	view.setModel(model);
	view.placeAt("qunit-fixture");
	await nextUIUpdate();
	refreshView = view;
	return { model, cellGrid: view.byId("grid") as CellGrid };
}

/**
 * Forces the list binding to rebuild its contexts, which is what an OData
 * refresh does to the aggregation and what the demo route calls after
 * committing a drop. `updateAggregation` reuses the item clones across it
 * and only re-sets their binding contexts.
 */
async function refreshBinding(model: JSONModel) {
	model.refresh(true);
	await nextUIUpdate();
}

QUnit.test("a refresh mid keyboard drag does not strand the gesture", async (assert: Assert) => {
	const { model, cellGrid } = await createBoundCellGrid();
	const [a] = cellGrid.getItems();
	const cell = a.getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space");
	// Assert on primitives only: a failing assertion makes QUnit dump both
	// operands, and the gesture state holds a control whose object graph
	// reaches the whole core, which overflows the reporter's stack.
	assert.strictEqual(!!dragStateOf(cellGrid), true, "Keyboard drag picked the item up");

	await refreshBinding(model);

	assert.strictEqual(
		!!dragStateOf(cellGrid),
		false,
		"The gesture is ended rather than left holding a destroyed item",
	);
});

QUnit.test("a refresh mid keyboard resize does not strand the gesture", async (assert: Assert) => {
	const { model, cellGrid } = await createBoundCellGrid();
	cellGrid.setResizeEnabled(true);
	await nextUIUpdate();
	const [a] = cellGrid.getItems();
	const cell = a.getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	assert.strictEqual(!!keyboardResizeOf(cellGrid), true, "Keyboard resize mode entered");

	await refreshBinding(model);

	assert.strictEqual(
		!!keyboardResizeOf(cellGrid),
		false,
		"The resize session is ended rather than left holding a destroyed item",
	);
});

// Regression: `updateItems` nulled the focus reference on every binding
// update, on the premise that a refresh destroys every item clone. It does
// not - `ManagedObjectBindingSupport`'s `update` reuses the existing
// children and only re-sets their binding contexts - so the reference was
// dropped for a cell that was still rendered. The renderer then handed the
// tab stop to the first root item, and the next arrow key navigated from
// there instead of from the cell the user was on.
QUnit.test("a refresh keeps the focus reference on a surviving cell", async (assert: Assert) => {
	const { model, cellGrid } = await createBoundCellGrid();
	const internals = cellGrid as unknown as GestureInternals;
	const [, b] = cellGrid.getItems();
	(b.getDomRef() as HTMLElement).focus();
	assert.strictEqual(internals._focusedItem?.getKey(), "b", "The focused cell is recorded");

	await refreshBinding(model);

	assert.strictEqual(
		internals._focusedItem?.getKey(),
		"b",
		"The refresh leaves the reference on the same cell",
	);
	assert.strictEqual(
		(cellGrid.getItems()[1].getDomRef() as HTMLElement).getAttribute("tabindex"),
		"0",
		"So the tab stop stays there rather than jumping to the first root cell",
	);
});

// ============================================================
// Module: CellGrid - renderer warns on an out-of-range position
// ============================================================
QUnit.module("CellGrid - renderer warns on an out-of-range position");

QUnit.test(
	"a position at or below zero is named in the log",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const item = createItem({ key: "A", column: 0, row: -1 });
		const t = createCellGrid({ columns: 3, rows: 3, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const call = warningStub
			.getCalls()
			.find((c) => String(c.args[0]).includes("out-of-range position"));
		assert.ok(call, "Log.warning reports the position");
		assert.ok(String(call!.args[0]).includes("'A'"), "Warning names the item by key");
		t.destroy();
	},
);

QUnit.test(
	"a valid position stays quiet, and so does an absent item",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const ok = createItem({ key: "A", column: 1, row: 1 });
		const absent = createItem({ key: "B", column: 0, row: 0, visible: false });
		const t = createCellGrid({ columns: 3, rows: 3, items: [ok, absent] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const call = warningStub
			.getCalls()
			.find((c) => String(c.args[0]).includes("out-of-range position"));
		assert.notOk(call, "No position warning");
		t.destroy();
	},
);

// Regression: the warning above shipped without the clamp that belongs
// with it. `clampItemRect` only clamped the high end, so a 0 or negative
// anchor reached CSS untouched - `grid-column: 0 / span 1` is invalid
// grammar and the browser auto-places the cell, and a negative line counts
// from the far edge. Either way the cell rendered somewhere arbitrary
// instead of inside the explicit tracks.
QUnit.test("a position at or below zero renders inside the tracks", async (assert: Assert) => {
	const item = createItem({ key: "A", column: 0, row: -1 });
	const t = createCellGrid({ columns: 3, rows: 3, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const style = (item.getDomRef() as HTMLElement).style;
	assert.strictEqual(style.gridColumnStart, "1", "Column is clamped to the first track");
	assert.strictEqual(style.gridRowStart, "1", "Row is clamped to the first track");
	t.destroy();
});

// ============================================================
// Module: CellGrid - frame keys and commit policy
// ============================================================
// The real drop path resolves the destination frame with
// `document.elementsFromPoint`, which returns nothing for the negative
// coordinates qunit-fixture normally sits at. These tests move the fixture
// on-screen so a cross-frame drop can be driven through the same code a
// user's pointer goes through, and put it back afterwards.
QUnit.module("CellGrid - frame keys and commit policy", {
	beforeEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		fixture.style.position = "absolute";
		fixture.style.top = "0";
		fixture.style.left = "0";
		fixture.style.zIndex = "10000";
	},
	afterEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		for (const prop of ["position", "top", "left", "z-index"]) {
			fixture.style.removeProperty(prop);
		}
	},
});

type DropInternals = { _onDrop(event: { getParameter(name: string): unknown }): void };

QUnit.test(
	"a CellGrid in an item's content is not taken for the root frame",
	async (assert: Assert) => {
		const inner = createCellGrid({
			columns: 2,
			rows: 1,
			cellWidth: "3rem",
			cellHeight: "3rem",
		});
		const dragged = createItem({ key: "d", column: 2, row: 1 });
		const outer = createCellGrid({
			columns: 2,
			rows: 1,
			cellWidth: "8rem",
			cellHeight: "8rem",
			items: [createItem({ key: "out", column: 1, row: 1, content: [inner] }), dragged],
		});
		outer.placeAt("qunit-fixture");
		await nextUIUpdate();

		const innerGrid = inner
			.getDomRef()!
			.querySelector(".ui5MiscUtilCellGrid__grid") as HTMLElement;
		const rect = innerGrid.getBoundingClientRect();
		const api = outer as unknown as {
			_findFrameAt(x: number, y: number, item: unknown): { gridEl: HTMLElement } | null;
			_getGridDomRef(): HTMLElement | null;
		};
		const frame = api._findFrameAt(rect.right - 5, rect.top + 5, dragged);

		assert.strictEqual(
			frame?.gridEl,
			api._getGridDomRef(),
			"resolves to the outer grid, not the nested one",
		);
		outer.destroy();
	},
);

// Regression: `_pixelToLogical` measured the pointer from the grid's
// border-box edge but walked content-box track sizes. The root grid has no
// padding so it never showed, but every inner grid has 2px of it, which
// shifts every boundary and leaves a dead band at the far edge where
// `inTracks` reads false and the drop is silently discarded.
QUnit.test("the far edge of an inner frame is still inside its tracks", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 3,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 1,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		width: "800px",
		height: "600px",
		items: [container, child],
	});
	child.setParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const innerGrid = (t.getDomRef() as HTMLElement).querySelector(
		'[data-cellgrid-grid="inner"]',
	) as HTMLElement;
	const cs = window.getComputedStyle(innerGrid);
	const rect = innerGrid.getBoundingClientRect();
	const padRight = Number.parseFloat(cs.paddingRight) + Number.parseFloat(cs.borderRightWidth);
	// One pixel inside the last track's true right edge.
	const x = rect.right - padRight - 1;
	const y = rect.top + rect.height / 2;

	const mapped = (
		t as unknown as {
			_pixelToLogical(
				el: HTMLElement,
				x: number,
				y: number,
				tracks?: unknown,
				frame?: { columns: number; rows: number; rotation: number },
			): { column: number; row: number; inTracks: boolean };
		}
	)._pixelToLogical(innerGrid, x, y, undefined, { columns: 2, rows: 1, rotation: 0 });

	assert.ok(mapped.inTracks, "Far edge of the inner frame is inside its tracks");
	assert.strictEqual(mapped.column, 2, "It maps to the last inner column");
	t.destroy();
});

// Regression: the grab cell was always mapped against the ROOT grid, but
// a nested item's own column/row are inner-frame coordinates. The drag
// offset subtracted one from the other, so dragging a nested child inside
// its own container resolved to the wrong cell - blocked, or committed
// somewhere the user did not aim.
QUnit.test(
	"dragstart records the grab cell in the dragged item's own frame",
	async (assert: Assert) => {
		// Root column 3 so the container's inner (1,1) and the root cell under
		// it are different coordinates; at root (1,1) the bug is invisible.
		const container = createItem({
			key: "container",
			column: 3,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const child = createItem({ key: "child", column: 1, row: 1 });
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			width: "800px",
			height: "600px",
			items: [container, child],
		});
		child.setParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const rect = (child.getDomRef() as HTMLElement).getBoundingClientRect();
		let startPos: { column: number; row: number } | undefined;
		const event = {
			getParameter(name: string): unknown {
				if (name === "target") return child;
				if (name === "browserEvent")
					return {
						clientX: rect.left + rect.width / 2,
						clientY: rect.top + rect.height / 2,
					};
				if (name === "dragSession")
					return {
						setComplexData(key: string, value: unknown): void {
							if (key === "cellGridStartPos")
								startPos = value as { column: number; row: number };
						},
					};
				return undefined;
			},
			preventDefault() {},
		};
		(t as unknown as { _onDragStart(e: typeof event): void })._onDragStart(event);

		assert.strictEqual(startPos?.column, 1, "Grab column is the inner-frame column");
		assert.strictEqual(startPos?.row, 1, "Grab row is the inner-frame row");
		t.destroy();
	},
);

// Regression: the mirror image of the case above. `_pointToFrameCell`
// hit-tests the frame *under the cursor*, and a container's inner grid
// fills its cell, so grabbing a container anywhere over its own inner
// well recorded a grab cell in INNER coordinates while the container's
// own column/row are ROOT coordinates. The offset subtracted one frame
// from the other and the container became undraggable except by its
// header strip.
QUnit.test(
	"dragstart records a container's grab cell in the root frame",
	async (assert: Assert) => {
		// No title, so the inner grid fills the cell with no header strip
		// to offset. Root (3,1) span 2x2 at 60px cells puts the container
		// over root columns 3-4 and rows 1-2.
		const container = createItem({
			key: "container",
			column: 3,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const child = createItem({ key: "child", column: 1, row: 1 });
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			items: [container, child],
		});
		child.setParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const innerGrid = (container.getDomRef() as HTMLElement).querySelector(
			':scope > [data-cellgrid-grid="inner"]',
		) as HTMLElement;
		// Over inner cell (2,2), which lies in root cell (4,2).
		const point = cellCentre(innerGrid, 2, 2, 2, 2);

		let startPos: { column: number; row: number } | undefined;
		const event = {
			getParameter(name: string): unknown {
				if (name === "target") return container;
				if (name === "browserEvent") return point;
				if (name === "dragSession")
					return {
						setComplexData(key: string, value: unknown): void {
							if (key === "cellGridStartPos")
								startPos = value as { column: number; row: number };
						},
					};
				return undefined;
			},
			preventDefault() {},
		};
		(t as unknown as { _onDragStart(e: typeof event): void })._onDragStart(event);

		assert.strictEqual(startPos?.column, 4, "Grab column is the root cell under the cursor");
		assert.strictEqual(startPos?.row, 2, "Grab row is the root cell under the cursor");
		t.destroy();
	},
);

/** Centre of the frame grid's cell at 1-based (column, row). */
function cellCentre(grid: HTMLElement, column: number, row: number, columns: number, rows: number) {
	const rect = grid.getBoundingClientRect();
	return {
		clientX: rect.left + (rect.width / columns) * (column - 0.5),
		clientY: rect.top + (rect.height / rows) * (row - 0.5),
	};
}

/** Releases `item` over a point, driving the control's real drop path. */
function dropAt(
	cellGrid: CellGrid,
	item: CellGridItem,
	point: { clientX: number; clientY: number },
) {
	(cellGrid as unknown as DropInternals)._onDrop({
		getParameter(name: string): unknown {
			if (name === "dragSession") {
				return {
					getComplexData: (key: string) =>
						key === "cellGridStartPos"
							? { column: item.getColumn(), row: item.getRow() }
							: undefined,
				};
			}
			if (name === "browserEvent") return point;
			if (name === "draggedControl") return item;
			return undefined;
		},
	});
}

/**
 * A tray holding one container and one loose item, sized so every cell is
 * a known 60px box. The container carries no title, so its inner grid
 * fills the cell with no header strip to offset.
 */
async function createTray() {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, parentKey: "pallet" });
	const loose = createItem({ key: "loose", column: 4, row: 1 });
	const cellGrid = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
		dragDropEnabled: true,
		items: [pallet, carton, loose],
	});
	cellGrid.setKey("TRAY-1");
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const innerGrid = (pallet.getDomRef() as HTMLElement).querySelector(
		':scope > [data-cellgrid-grid="inner"]',
	) as HTMLElement;
	return { cellGrid, pallet, carton, loose, innerGrid };
}

QUnit.test(
	"a drag loses its target when the bound item is locked before the drop",
	async (assert) => {
		const { cellGrid, loose, innerGrid } = await createTray();
		const point = cellCentre(innerGrid, 2, 1, 2, 2);
		cellGrid.attachDropRequested(() => assert.step("requested"));
		cellGrid.attachDrop(() => assert.step("dropped"));
		dragOverAt(cellGrid, loose, point);
		assert.ok(indicatorIsVisible(cellGrid), "drop preview is visible before locking");
		loose.setMovable(false);
		dragOverAt(cellGrid, loose, point);
		assert.notOk(indicatorIsVisible(cellGrid), "drop preview clears once the item is locked");
		dropAt(cellGrid, loose, point);
		assert.verifySteps([]);
		assert.strictEqual(loose.getColumn(), 4);
		assert.strictEqual(loose.getParentKey(), "");
		cellGrid.destroy();
	},
);

QUnit.test(
	"a drag cancelled by detaching the item during dropRequested cannot commit",
	async (assert) => {
		const { cellGrid, loose, innerGrid } = await createTray();
		cellGrid.attachDropRequested(() => {
			assert.step("requested");
			cellGrid.removeItem(loose);
		});
		cellGrid.attachDrop(() => assert.step("dropped"));
		dropAt(cellGrid, loose, cellCentre(innerGrid, 2, 1, 2, 2));
		assert.verifySteps(["requested"]);
		assert.strictEqual(loose.getColumn(), 4);
		assert.strictEqual(loose.getParentKey(), "");
		loose.destroy();
		cellGrid.destroy();
	},
);

QUnit.test("a nest drop reports both frame keys", async (assert: Assert) => {
	const { cellGrid, pallet, loose, innerGrid } = await createTray();
	let payload: CellGrid$DropEventParameters | undefined;
	cellGrid.attachDrop((event) => {
		payload = event.getParameters();
	});

	dropAt(cellGrid, loose, cellCentre(innerGrid, 2, 1, 2, 2));

	assert.ok(payload, "drop fired");
	assert.strictEqual(payload!.action, "Nest", "Cross-frame drop into a container is a nest");
	assert.strictEqual(payload!.targetParentKey, "pallet", "Destination frame reported by key");
	assert.strictEqual(
		payload!.sourceParentKey,
		"TRAY-1",
		"Root source frame reported as the grid's own key",
	);
	assert.strictEqual(payload!.targetParent, pallet, "Control reference still carried alongside");
	assert.strictEqual(loose.getParentKey(), "pallet", "Commit wrote the parent key");
	cellGrid.destroy();
});

QUnit.test("a nest drop onto a taken cell trades the two items", async (assert: Assert) => {
	const { cellGrid, carton, loose, innerGrid } = await createTray();
	cellGrid.setSwapMode("Single");
	await nextUIUpdate();
	let payload: CellGrid$DropEventParameters | undefined;
	cellGrid.attachDrop((event) => {
		payload = event.getParameters();
	});

	// Inner (1,1) is the carton's cell, so the drop is cross-frame onto an
	// occupied target: the loose item takes it, the carton takes the root
	// cell the loose item is leaving.
	dropAt(cellGrid, loose, cellCentre(innerGrid, 1, 1, 2, 2));

	assert.strictEqual(payload?.action, "Nest", "still named for where the drag landed");
	assert.strictEqual(loose.getParentKey(), "pallet", "the dragged item joined the pallet");
	assert.strictEqual(loose.getColumn(), 1, "at the contested inner column");
	assert.strictEqual(carton.getParentKey(), "TRAY-1", "the carton left the pallet");
	assert.strictEqual(carton.getColumn(), 4, "into the vacated root column");
	assert.strictEqual(carton.getRow(), 1, "and the vacated root row");
	cellGrid.destroy();
});

QUnit.test("an unnest drop reports the grid key as the destination", async (assert: Assert) => {
	const { cellGrid, carton } = await createTray();
	const rootGrid = cellGrid.getDomRef("grid") as HTMLElement;
	let payload: CellGrid$DropEventParameters | undefined;
	cellGrid.attachDrop((event) => {
		payload = event.getParameters();
	});

	dropAt(cellGrid, carton, cellCentre(rootGrid, 4, 3, 4, 3));

	assert.ok(payload, "drop fired");
	assert.strictEqual(payload!.action, "Unnest", "Drop back onto the root grid is an unnest");
	assert.strictEqual(payload!.targetParentKey, "TRAY-1", "Root destination reported by tray key");
	assert.strictEqual(
		payload!.sourceParentKey,
		"pallet",
		"Source frame reported by container key",
	);
	assert.strictEqual(
		carton.getParentKey(),
		"TRAY-1",
		"Commit writes the tray key, matching what the payload reported",
	);
	cellGrid.destroy();
});

// Regression: a container's inner grid fills its cell and stays hit-testable
// while it is dragged, so a cursor still over the old footprint resolved to
// the container's own frame and the nudge was blocked as a self-nest.
QUnit.test("a container moves onto a cell under its own footprint", async (assert: Assert) => {
	const { cellGrid, pallet, innerGrid } = await createTray();
	let payload: CellGrid$DropEventParameters | undefined;
	cellGrid.attachDrop((event) => {
		payload = event.getParameters();
	});

	// Inner (2,1) is empty and lies over root (2,1), one column right.
	dropAt(cellGrid, pallet, cellCentre(innerGrid, 2, 1, 2, 2));

	assert.strictEqual(payload?.action, "Move", "resolved in the frame the container lives in");
	assert.strictEqual(pallet.getColumn(), 2, "the container moved one column right");
	assert.strictEqual(pallet.getParentKey(), "", "and stayed at the root");
	cellGrid.destroy();
});

QUnit.test("autoUpdate false writes nothing on a nest drop", async (assert: Assert) => {
	const { cellGrid, loose, innerGrid } = await createTray();
	cellGrid.setAutoUpdate(false);
	await nextUIUpdate();
	let payload: CellGrid$DropEventParameters | undefined;
	cellGrid.attachDrop((event) => {
		payload = event.getParameters();
	});

	dropAt(cellGrid, loose, cellCentre(innerGrid, 2, 1, 2, 2));

	assert.strictEqual(payload?.action, "Nest", "The event still reports the resolved action");
	assert.strictEqual(payload?.targetParentKey, "pallet", "And still names the destination frame");
	assert.strictEqual(loose.getParentKey(), "", "Parent key untouched");
	assert.strictEqual(loose.getColumn(), 4, "Column untouched");
	assert.strictEqual(loose.getRow(), 1, "Row untouched");
	cellGrid.destroy();
});

QUnit.test("an invisible item is absent from the grid", async (assert: Assert) => {
	const placed = createItem({ key: "placed", column: 1, row: 1 });
	const unplaced = createItem({ key: "unplaced", column: 1, row: 1, visible: false });
	const cellGrid = createCellGrid({
		columns: 3,
		rows: 2,
		dragDropEnabled: true,
		items: [placed, unplaced],
	});
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.strictEqual(unplaced.getDomRef(), null, "Not rendered");
	assert.ok(placed.getDomRef(), "The visible item sharing its cell still renders");

	// The point of the property: both items bind column 1 / row 1 because
	// validateProperty turned the unplaced one's null into the default, and
	// the collision engine must not see them as sharing a cell.
	const internals = cellGrid as unknown as CellGridResolveDropInternals;
	const resolved = internals._resolveDropAction(
		placed,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		null,
	);
	assert.deepEqual(resolved.occupyingItems, [], "Absent item is not a collision occupant");
	cellGrid.destroy();
});

QUnit.test("arrow navigation skips an invisible item", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1, title: "a" });
	const gap = createItem({ key: "gap", column: 2, row: 1, title: "gap", visible: false });
	const c = createItem({ key: "c", column: 3, row: 1, title: "c" });
	const cellGrid = createCellGrid({ columns: 4, rows: 3, items: [a, gap, c] });
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	navInternals(cellGrid)._focusItemRef(a);
	navInternals(cellGrid).onsapright(fakeArrowEvent());

	assert.strictEqual(
		focusedTitle(cellGrid),
		"c",
		"Focus lands past the absent cell rather than on it",
	);
	cellGrid.destroy();
});

// Without this the grid loses its only tab stop: the renderer hands the
// roving tabindex to the focused item, and an item that stopped being
// visible never renders a cell to carry it.
QUnit.test("a focused item going absent releases the tab stop", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1, title: "a" });
	const b = createItem({ key: "b", column: 2, row: 1, title: "b" });
	const cellGrid = createCellGrid({ columns: 4, rows: 3, items: [a, b] });
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	navInternals(cellGrid)._focusItemRef(b);
	await nextUIUpdate();

	b.setProperty("visible", false);
	await nextUIUpdate();

	const tabStops = (cellGrid.getDomRef() as HTMLElement).querySelectorAll(
		'.ui5MiscUtilCellGridCell[tabindex="0"]',
	);
	assert.strictEqual(tabStops.length, 1, "Exactly one cell still carries the tab stop");
	assert.strictEqual(
		tabStops[0].id,
		a.getId(),
		"And it fell back to the first remaining root item",
	);
	cellGrid.destroy();
});

QUnit.test("an invisible container hides its children", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, parentKey: "pallet" });
	const cellGrid = createCellGrid({ columns: 4, rows: 3, items: [pallet, carton] });
	cellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	assert.ok(carton.getDomRef(), "Child renders while the container is visible");

	pallet.setProperty("visible", false);
	await nextUIUpdate();

	assert.strictEqual(pallet.getDomRef(), null, "Container gone");
	assert.strictEqual(
		carton.getDomRef(),
		null,
		"Child goes with it rather than falling back to the root frame",
	);
	cellGrid.destroy();
});

// ============================================================
// Module: CellGrid - nested renderer DOM
// ============================================================
QUnit.module("CellGrid - nested renderer DOM");

QUnit.test("container item emits inner grid DOM", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		title: "Container",
	});
	const child = createItem({ key: "child", column: 1, row: 1, title: "Child" });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		items: [container, child],
	});
	child.setParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const containerCell = container.getDomRef() as HTMLElement;
	assert.ok(
		containerCell.classList.contains("ui5MiscUtilCellGridCell--container"),
		"Container cell carries the --container class",
	);
	assert.ok(
		containerCell.hasAttribute("data-cellgrid-child-count"),
		"Container cell carries data-cellgrid-child-count",
	);
	const innerGrid = containerCell.querySelector(
		'[data-cellgrid-grid="inner"]',
	) as HTMLElement | null;
	assert.ok(innerGrid !== null, "Inner grid is rendered inside the container cell");
	const childCell = child.getDomRef() as HTMLElement;
	assert.ok(
		innerGrid !== null && innerGrid.contains(childCell),
		"Child cell renders as a descendant of the inner grid",
	);
	t.destroy();
});

QUnit.test("inner grid carries parent id", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		items: [container, child],
	});
	child.setParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const innerGrid = (container.getDomRef() as HTMLElement).querySelector(
		'[data-cellgrid-grid="inner"]',
	) as HTMLElement | null;
	assert.ok(innerGrid !== null, "Inner grid exists");
	assert.strictEqual(
		innerGrid!.getAttribute("data-cellgrid-parent-id"),
		container.getId(),
		"data-cellgrid-parent-id matches the container's UI5 id",
	);
	t.destroy();
});

QUnit.test(
	"container item with content aggregation logs warning",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		container.addContent(new Text({ text: "ignored" }));
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			items: [container],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const call = warningStub
			.getCalls()
			.find(
				(c) =>
					typeof c.args[0] === "string" &&
					(c.args[0] as string).includes("'content' aggregation"),
			);
		assert.ok(call, "Log.warning names the ignored content aggregation");
		assert.ok(
			(call!.args[0] as string).includes("'container'"),
			"Warning identifies the misconfigured item by key",
		);
		t.destroy();
	},
);

QUnit.test(
	"non-rendered children: nested items are not direct children of the root grid",
	async (assert: Assert) => {
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const child = createItem({ key: "child", column: 1, row: 1 });
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			items: [container, child],
		});
		child.setParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const rootGrid = (t.getDomRef() as HTMLElement).querySelector(
			'[data-cellgrid-grid="root"]',
		) as HTMLElement;
		assert.ok(rootGrid !== null, "Root grid present");
		const childCell = child.getDomRef() as HTMLElement;
		assert.notStrictEqual(
			childCell.parentElement,
			rootGrid,
			"Nested child is not a direct child of the root grid",
		);
		const innerGrid = (container.getDomRef() as HTMLElement).querySelector(
			'[data-cellgrid-grid="inner"]',
		) as HTMLElement;
		assert.strictEqual(
			childCell.parentElement,
			innerGrid,
			"Nested child is rendered under the inner grid",
		);
		t.destroy();
	},
);

QUnit.test("data-cellgrid-child-count equals direct children count", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 3,
		rowSpan: 2,
		innerColumns: 3,
		innerRows: 2,
	});
	const c1 = createItem({ key: "c1", column: 1, row: 1 });
	const c2 = createItem({ key: "c2", column: 2, row: 1 });
	const c3 = createItem({ key: "c3", column: 3, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		items: [container, c1, c2, c3],
	});
	c1.setParentKey(container.getKey());
	c2.setParentKey(container.getKey());
	c3.setParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const containerCell = container.getDomRef() as HTMLElement;
	assert.strictEqual(
		containerCell.getAttribute("data-cellgrid-child-count"),
		"3",
		"data-cellgrid-child-count reflects the direct children count",
	);
	t.destroy();
});

// Frame-aware keyboard navigation: drill-in on container Down,
// edge-cross on inner Up/Left/Right, within-frame nav otherwise.
QUnit.module("CellGrid - nested keyboard navigation", navHooks);

// The grip is an affordance for a gesture both paths can perform in any
// frame: the keyboard path enters resize mode on the focused cell and the
// pointer path validates the proposal against that cell's own frame.
QUnit.test("a nested cell gets a resize grip too", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const root = createItem({ key: "root", column: 4, row: 1 });
	navCellGrid = createCellGrid({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [container, child, root],
	});
	child.setParentKey(container.getKey());
	navCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const grip = (i: CellGridItem): boolean =>
		!!(i.getDomRef() as HTMLElement)?.querySelector(":scope > [data-cellgrid-resize-grip]");
	assert.ok(grip(root), "Root cell keeps its grip");
	assert.ok(grip(child), "Nested cell gets one as well");
});

// Regression: `R` resolved its operand through `_focusedItemIndex`, which
// is pinned to the root ancestor, so pressing it on a nested cell rotated
// the container instead of the cell the user was on.
QUnit.test("R on a nested cell rotates that cell", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		title: "container",
	});
	const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
	navCellGrid = createCellGrid({
		columns: 4,
		rows: 3,
		rotateEnabled: true,
		items: [container, child],
	});
	child.setParentKey(container.getKey());
	navCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	await pressKey(child, "r");

	assert.strictEqual(child.getRotation(), 90, "The focused nested cell turned");
	assert.strictEqual(container.getRotation(), 0, "Its container was left alone");
	assert.strictEqual(
		(child.getDomRef() as HTMLElement).getAttribute("aria-keyshortcuts"),
		"r",
		"Nested cell advertises the shortcut it can perform",
	);
});

// Regression: same root cause as the focusin case below - Enter on a
// nested cell reported the enclosing container as the pressed item.
QUnit.test(
	"Enter on a nested cell presses that cell, not its container",
	async (assert: Assert) => {
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
			title: "container",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		navCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			items: [container, child],
		});
		child.setParentKey(container.getKey());
		navCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressedKey = "";
		navCellGrid.attachPress((e) => {
			pressedKey = e.getParameter("item")?.getKey() ?? "";
		});
		await pressKey(child, "Enter");

		assert.strictEqual(pressedKey, "child", "press reports the nested cell");
	},
);

// Regression: a container's DOM contains its nested children's DOM, so a
// `find` over the flat aggregation returned whichever came first - the
// container - whenever it was declared before its child. The demo's own
// data is ordered that way. Focusing a nested cell then recorded the
// container as the focused item, which is what the keyboard-drag and
// rotation guards read.
QUnit.test(
	"focusing a nested cell records that cell, not its container",
	async (assert: Assert) => {
		// Container declared BEFORE its child, as the bound HU service orders them.
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
			title: "container",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		navCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			items: [container, child],
		});
		child.setParentKey(container.getKey());
		navCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		(child.getDomRef() as HTMLElement).focus();
		await nextUIUpdate();

		assert.strictEqual(focusedTitle(navCellGrid), "child", "Nested cell is the focused item");
	},
);

// Regression: an item carrying its own `rotation` renders with swapped
// spans (the renderer uses `getEffectiveSpans`), so navigation has to
// hit-test the same footprint. The unrotated-frame path used to read the
// raw `getColumnSpan()` / `getRowSpan()`, which made a rotated item's
// footprint the transpose of what was on screen: ArrowDown started below
// a footprint that was never there and skipped the row underneath.
QUnit.test(
	"ArrowDown clears a rotated item using its rendered footprint",
	async (assert: Assert) => {
		// rotation 90 swaps the spans: 1x3 logical renders as 3 wide, 1 tall.
		const rotated = createItem({
			key: "rotated",
			column: 1,
			row: 1,
			columnSpan: 1,
			rowSpan: 3,
			rotation: 90,
			title: "rotated",
		});
		// Directly beneath the rendered footprint, inside the raw one.
		const below = createItem({ key: "below", column: 1, row: 2, title: "below" });
		navCellGrid = createCellGrid({
			columns: 4,
			rows: 4,
			items: [rotated, below],
		});
		navCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navCellGrid)._focusItemRef(rotated);
		navInternals(navCellGrid).onsapdown(fakeArrowEvent());
		assert.strictEqual(
			focusedTitle(navCellGrid),
			"below",
			"ArrowDown reaches the item under the rendered footprint",
		);
	},
);

QUnit.test(
	"ArrowDown on a root container drills into the first inner cell",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		const sibling = createItem({ key: "sibling", column: 2, row: 1, title: "sibling" });
		navCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			items: [root, child, sibling],
		});
		child.setParentKey(root.getKey());
		sibling.setParentKey(root.getKey());
		navCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navCellGrid)._focusItemRef(root);
		navInternals(navCellGrid).onsapdown(fakeArrowEvent());
		assert.strictEqual(focusedTitle(navCellGrid), "child", "Drilled into first inner cell");
	},
);

QUnit.test(
	"Within an inner frame, ArrowRight moves to the next inner cell",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const left = createItem({ key: "left", column: 1, row: 1, title: "left" });
		const right = createItem({ key: "right", column: 2, row: 1, title: "right" });
		navCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			items: [root, left, right],
		});
		left.setParentKey(root.getKey());
		right.setParentKey(root.getKey());
		navCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navCellGrid)._focusItemRef(left);
		navInternals(navCellGrid).onsapright(fakeArrowEvent());
		assert.strictEqual(focusedTitle(navCellGrid), "right", "Moved within inner frame");
	},
);

QUnit.test(
	"ArrowUp from the top row of an inner frame focuses the parent cell",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		navCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			items: [root, child],
		});
		child.setParentKey(root.getKey());
		navCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navCellGrid)._focusItemRef(child);
		navInternals(navCellGrid).onsapup(fakeArrowEvent());
		assert.strictEqual(focusedTitle(navCellGrid), "root", "Up exited inner to parent");
	},
);

QUnit.test(
	"ArrowRight from the rightmost column of an inner frame exits to parent's neighbour",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const inner = createItem({ key: "inner", column: 2, row: 1, title: "inner" });
		const sibling = createItem({ key: "sibling", column: 3, row: 1, title: "sibling" });
		navCellGrid = createCellGrid({
			columns: 4,
			rows: 3,
			items: [root, inner, sibling],
		});
		inner.setParentKey(root.getKey());
		navCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navCellGrid)._focusItemRef(inner);
		navInternals(navCellGrid).onsapright(fakeArrowEvent());
		assert.strictEqual(
			focusedTitle(navCellGrid),
			"sibling",
			"Right at inner edge crossed to parent's right-neighbour in root",
		);
	},
);

QUnit.test("First root cell carries tabindex=0 on initial render", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1, title: "A" });
	const b = createItem({ key: "b", column: 2, row: 1, title: "B" });
	navCellGrid = createCellGrid({ columns: 3, rows: 1, items: [a, b] });
	navCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const aDom = a.getDomRef() as HTMLElement;
	const bDom = b.getDomRef() as HTMLElement;
	assert.strictEqual(
		aDom.getAttribute("tabindex"),
		"0",
		"First root cell is the keyboard entry point",
	);
	assert.strictEqual(
		bDom.getAttribute("tabindex"),
		"-1",
		"Second root cell is not the entry point",
	);
});

QUnit.test("Nested cell renders with tabindex=-1 by default", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 1,
		title: "root",
	});
	const inner = createItem({ key: "inner", column: 1, row: 1, title: "inner" });
	navCellGrid = createCellGrid({ columns: 3, rows: 2, items: [root, inner] });
	inner.setParentKey(root.getKey());
	navCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const innerDom = inner.getDomRef() as HTMLElement;
	assert.strictEqual(innerDom.getAttribute("tabindex"), "-1", "Nested cell starts non-tab-stop");
});

QUnit.test("Focusing a nested cell flips its tabindex on next render", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 1,
		title: "root",
	});
	const inner = createItem({ key: "inner", column: 1, row: 1, title: "inner" });
	navCellGrid = createCellGrid({ columns: 3, rows: 2, items: [root, inner] });
	inner.setParentKey(root.getKey());
	navCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	navInternals(navCellGrid)._focusItemRef(inner);
	navCellGrid.invalidate();
	await nextUIUpdate();
	const innerDom = inner.getDomRef() as HTMLElement;
	const rootDom = root.getDomRef() as HTMLElement;
	assert.strictEqual(
		innerDom.getAttribute("tabindex"),
		"0",
		"Focused nested cell is the tab-stop",
	);
	assert.strictEqual(
		rootDom.getAttribute("tabindex"),
		"-1",
		"Container cell yields tab-stop to its focused child",
	);
});

// Regression: a deeply nested container chain (root container holding
// container children that themselves hold containers) must not let the
// inner grids inflate past their parent cell. Without `min-height: 0` on
// the cell and `flex: 1 1 0; min-height: 0` on the inner grid wrapper,
// CSS Grid + flex defaults cascade min-content sizing all the way up the
// nesting and the outer cell's inner grid renders 2-3x taller than its
// allotted track. The visual effect is that sibling root cells appear to
// be at different vertical positions because the over-tall container
// pushes its content past the row gap.
QUnit.test("nested container inner grid stays within its cell", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 3,
		innerRows: 2,
	});
	const mid = createItem({
		key: "mid",
		column: 1,
		row: 1,
		innerColumns: 2,
		innerRows: 2,
	});
	const leaf1 = createItem({ key: "leaf1", column: 1, row: 1 });
	const leaf2 = createItem({ key: "leaf2", column: 2, row: 1 });
	const sibling = createItem({ key: "sibling", column: 3, row: 1 });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "6rem",
		cellHeight: "5rem",
		items: [root, mid, leaf1, leaf2, sibling],
	});
	mid.setParentKey(root.getKey());
	leaf1.setParentKey(mid.getKey());
	leaf2.setParentKey(mid.getKey());
	sibling.setParentKey(root.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const cells: HTMLElement[] = [root.getDomRef() as HTMLElement, mid.getDomRef() as HTMLElement];
	for (const cell of cells) {
		const inner = cell.querySelector(':scope > [data-cellgrid-grid="inner"]') as HTMLElement;
		const cellRect = cell.getBoundingClientRect();
		const innerRect = inner.getBoundingClientRect();
		// 0.5px tolerance for sub-pixel rounding by the layout engine.
		assert.ok(
			innerRect.bottom <= cellRect.bottom + 0.5,
			`inner grid bottom (${innerRect.bottom}) within cell bottom (${cellRect.bottom}) for ${cell.id}`,
		);
		assert.ok(
			innerRect.right <= cellRect.right + 0.5,
			`inner grid right (${innerRect.right}) within cell right (${cellRect.right}) for ${cell.id}`,
		);
	}
	t.destroy();
});

// ============================================================
// Module: CellGrid - keyboard pickup on nested focus
// ============================================================
// Space and Shift+Space act on the focused cell, nested or not, and the
// gesture is bounded by that cell's own frame rather than the root grid.

interface NestedPickupInternals {
	_focusItemRef(item: CellGridItem): void;
	onsapspace(event: SpaceEvent): void;
	onsapspacemodifiers(event: SpaceEvent): void;
	onsapright(event: SpaceEvent): void;
	onsapdown(event: SpaceEvent): void;
}
const nestedPickupInternals = (t: InstanceType<typeof CellGrid>): NestedPickupInternals =>
	t as unknown as NestedPickupInternals;

type SpaceEvent = {
	isMarked?: () => boolean;
	preventDefault: () => void;
	originalEvent?: KeyboardEvent;
	target?: HTMLElement | null;
};

interface FakeSpaceEvent extends SpaceEvent {
	preventDefaultCalls: number;
}

const fakeSpaceEvent = (originalEvent?: KeyboardEvent): FakeSpaceEvent => {
	const e: FakeSpaceEvent = {
		preventDefaultCalls: 0,
		preventDefault() {
			e.preventDefaultCalls += 1;
		},
		originalEvent,
		target: null,
	};
	return e;
};

let nestedPickupCellGrid: InstanceType<typeof CellGrid> | undefined;
QUnit.module("CellGrid - keyboard pickup on nested focus", {
	afterEach: () => {
		if (nestedPickupCellGrid && !nestedPickupCellGrid.isDestroyed())
			nestedPickupCellGrid.destroy();
		nestedPickupCellGrid = undefined;
	},
});

/** A root container holding one nested child, with the child focused. */
async function createNestedPickupFixture(
	settings: { resizeEnabled?: boolean } = {},
): Promise<{ cellGrid: CellGrid; child: CellGridItem }> {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
	nestedPickupCellGrid = createCellGrid({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		...settings,
		items: [root, child],
	});
	child.setParentKey(root.getKey());
	nestedPickupCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();
	nestedPickupInternals(nestedPickupCellGrid)._focusItemRef(child);
	return { cellGrid: nestedPickupCellGrid, child };
}

QUnit.test("Space on a nested-focused cell picks that cell up", async (assert: Assert) => {
	const { cellGrid, child } = await createNestedPickupFixture();

	let dragged: CellGridItem | undefined;
	cellGrid.attachDragStart((event) => {
		dragged = event.getParameter("draggedItem");
	});

	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	nestedPickupInternals(cellGrid).onsapspace(event);

	assert.strictEqual(dragged, child, "dragStart names the nested cell, not its container");
	assert.strictEqual(
		dragStateOf(cellGrid)?.draggedItem,
		child,
		"the drag session holds the nested item",
	);
	assert.ok(event.preventDefaultCalls >= 1, "event.preventDefault was invoked");
});

QUnit.test("a nested keyboard drag is bounded by its own frame", async (assert: Assert) => {
	const { cellGrid, child } = await createNestedPickupFixture();
	const internals = nestedPickupInternals(cellGrid);
	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspace(event);

	internals.onsapright(event);
	assert.strictEqual(
		dragStateOf(cellGrid)?.indicatorCol,
		2,
		"ArrowRight steps to the second inner column",
	);

	// The inner frame is 2x2, so a second step would leave it. The root
	// grid is 4 wide; without frame scoping the indicator would keep going.
	internals.onsapright(event);
	assert.strictEqual(
		dragStateOf(cellGrid)?.indicatorCol,
		2,
		"the far edge of the inner frame stops the walk",
	);
});

QUnit.test("committing a nested drag keeps the item in its container", async (assert: Assert) => {
	const { cellGrid, child } = await createNestedPickupFixture();
	const internals = nestedPickupInternals(cellGrid);
	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspace(event);
	internals.onsapdown(event);
	internals.onsapspace(event);
	await nextUIUpdate();

	assert.strictEqual(child.getRow(), 2, "the child moved down inside the inner grid");
	assert.strictEqual(child.getColumn(), 1, "and stayed in its column");
	assert.strictEqual(child.getParentKey(), "root", "still a child of the container");
	assert.strictEqual(dragStateOf(cellGrid), undefined, "the drag session ended");
});

// Regression: the keyboard path reported only the frame keys, so a consumer
// reading `targetParent` took a move inside a container for a root move.
QUnit.test("a nested keyboard drop names its frame on both events", async (assert: Assert) => {
	const { cellGrid, child } = await createNestedPickupFixture();
	const internals = nestedPickupInternals(cellGrid);
	const seen: Record<string, string | undefined> = {};
	cellGrid.attachDropRequested((event) => {
		seen.requestedTarget = event.getParameter("targetParent")?.getKey();
	});
	cellGrid.attachDrop((event) => {
		seen.dropSource = event.getParameter("sourceParent")?.getKey();
		seen.dropTarget = event.getParameter("targetParent")?.getKey();
	});
	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspace(event);
	internals.onsapdown(event);
	internals.onsapspace(event);

	assert.strictEqual(seen.requestedTarget, "root", "dropRequested carries targetParent");
	assert.strictEqual(seen.dropSource, "root", "drop carries sourceParent");
	assert.strictEqual(seen.dropTarget, "root", "drop carries targetParent");
});

QUnit.test("Shift+Space on a nested-focused cell enters resize mode", async (assert: Assert) => {
	const { cellGrid, child } = await createNestedPickupFixture({ resizeEnabled: true });
	const internals = nestedPickupInternals(cellGrid);

	const original = new KeyboardEvent("keydown", {
		key: " ",
		shiftKey: true,
		ctrlKey: false,
		altKey: false,
		metaKey: false,
	});
	const event = fakeSpaceEvent(original);
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspacemodifiers(event);

	assert.strictEqual(
		keyboardResizeOf(cellGrid)?.item,
		child,
		"resize mode opened on the nested cell",
	);
	assert.ok(event.preventDefaultCalls >= 1, "event.preventDefault was invoked");
});

QUnit.test("a nested resize is bounded by innerColumns", async (assert: Assert) => {
	const { cellGrid, child } = await createNestedPickupFixture({ resizeEnabled: true });
	const internals = nestedPickupInternals(cellGrid);
	const original = new KeyboardEvent("keydown", { key: " ", shiftKey: true });
	const event = fakeSpaceEvent(original);
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspacemodifiers(event);

	internals.onsapright(event);
	assert.strictEqual(
		keyboardResizeOf(cellGrid)?.proposedColSpan,
		2,
		"grows to the inner frame's width",
	);

	// innerColumns is 2. The root grid is 4 wide; a root-scoped validator
	// would happily accept a third column here.
	internals.onsapright(event);
	assert.strictEqual(
		keyboardResizeOf(cellGrid)?.proposedColSpan,
		2,
		"and refuses to grow past it",
	);
});

// ============================================================
// Module: CellGrid - regression: nested frames own their focus and overlays
// ============================================================
// The drag-over path resolves its frame with `document.elementsFromPoint`,
// which returns nothing at the negative coordinates qunit-fixture normally
// sits at, so the fixture moves on-screen for the duration of the module.
QUnit.module("CellGrid - regression: nested frames own their focus and overlays", {
	beforeEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		fixture.style.position = "absolute";
		fixture.style.top = "0";
		fixture.style.left = "0";
		fixture.style.zIndex = "10000";
	},
	afterEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		for (const prop of ["position", "top", "left", "z-index"]) {
			fixture.style.removeProperty(prop);
		}
	},
});

QUnit.test(
	"a container that stops rendering releases the tab stop its child held",
	async (assert: Assert) => {
		// Regression: the guard only cleared the focus reference when the
		// item itself went away. A nested child stays visible and stays in
		// the aggregation when its container stops rendering, so the grid
		// handed the roving tabindex to a cell with no DOM and ended up
		// with no tab stop at all.
		const pallet = createItem({
			key: "pallet",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const carton = createItem({ key: "carton", column: 1, row: 1, parentKey: "pallet" });
		const loose = createItem({ key: "loose", column: 4, row: 1 });
		const t = createCellGrid({ columns: 4, rows: 3, items: [pallet, carton, loose] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		navInternals(t)._focusItemRef(carton);
		pallet.setVisible(false);
		await nextUIUpdate();

		const tabStops = (t.getDomRef() as HTMLElement).querySelectorAll(
			'.ui5MiscUtilCellGridCell[tabindex="0"]',
		);
		assert.strictEqual(tabStops.length, 1, "Exactly one cell carries the roving tab stop");
		assert.strictEqual(tabStops[0], loose.getDomRef(), "The remaining root cell took it over");
		t.destroy();
	},
);

/** Hovers `item` over a point, driving the control's real drag-over path. */
type DragOverInternals = { _onDragOver(event: { getParameter(name: string): unknown }): void };
function dragOverAt(
	cellGrid: CellGrid,
	item: CellGridItem,
	point: { clientX: number; clientY: number },
) {
	(cellGrid as unknown as DragOverInternals)._onDragOver({
		getParameter(name: string): unknown {
			if (name === "dragSession") {
				return {
					getComplexData: (key: string) =>
						key === "cellGridStartPos"
							? { column: item.getColumn(), row: item.getRow() }
							: key === "cellGridDraggedControl"
								? item
								: undefined,
				};
			}
			if (name === "browserEvent") return point;
			return undefined;
		},
	});
}

QUnit.test(
	"the first nested dragover sizes the swap destination in the root grid",
	async (assert) => {
		const { cellGrid, pallet, loose, carton } = await createTray();
		try {
			cellGrid.setSwapMode("Single").setShowSwapDestination(true);
			await nextUIUpdate();
			const inner = pallet.getDomRef("inner") as HTMLElement;
			dragOverAt(cellGrid, loose, cellCentre(inner, 1, 1, 2, 2));
			const badge = cellGrid
				.getDomRef("indicatorOverlay")
				?.querySelector(".ui5MiscUtilCellGridSwapDestination");
			assert.strictEqual(
				badge?.textContent,
				carton.getKey(),
				"the displaced child returns to the root frame",
			);
			const rect = badge!.getBoundingClientRect();
			const origin = loose.getDomRef()!.getBoundingClientRect();
			assert.deepEqual(
				[rect.left, rect.top, rect.width, rect.height],
				[origin.left, origin.top, origin.width, origin.height],
				"the badge occupies the vacated root cell on the first hover",
			);
		} finally {
			cellGrid.destroy();
		}
	},
);

QUnit.test(
	"a swap inside a container paints its destination badge in that container's frame",
	async (assert: Assert) => {
		// Regression: the badge was always placed on the root grid's tracks.
		// A within-inner-frame swap reports its displaced placement in the
		// container's coordinate space, so the badge landed on whichever
		// unrelated root cell happened to carry the same numbers.
		const pallet = createItem({
			key: "pallet",
			column: 3,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
		});
		const left = createItem({ key: "left", column: 1, row: 1, parentKey: "pallet" });
		const right = createItem({ key: "right", column: 2, row: 1, parentKey: "pallet" });
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			swapMode: "Single",
			showSwapDestination: true,
			items: [pallet, left, right],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const innerGrid = (pallet.getDomRef() as HTMLElement).querySelector(
			':scope > [data-cellgrid-grid="inner"]',
		) as HTMLElement;

		dragOverAt(t, left, cellCentre(innerGrid, 2, 1, 2, 1));

		const badge = (t.getDomRef() as HTMLElement).querySelector(
			".ui5MiscUtilCellGridSwapDestination",
		) as HTMLElement | null;
		assert.ok(badge, "A swap-destination badge was painted");
		assert.strictEqual(
			badge!.parentElement,
			innerGrid,
			"The badge is hosted by the frame its placement is expressed in",
		);
		assert.strictEqual(
			badge!.style.gridColumn,
			"1 / span 1",
			"and names the inner cell the displaced child moves to",
		);
		t.destroy();
	},
);

// Regression: the pointer resize painted its preview with the root grid's
// placement, so a nested cell's inner-frame span landed on whichever root
// track carried the same numbers. The keyboard resize already went through
// the frame-aware painter.
QUnit.test("a nested pointer resize previews in the container's frame", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 3,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, parentKey: "pallet" });
	const t = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
		resizeEnabled: true,
		items: [pallet, carton],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const grip = (carton.getDomRef() as HTMLElement).querySelector(
		".ui5MiscUtilCellGridCell__resizeGrip",
	) as HTMLElement;
	const rect = (carton.getDomRef() as HTMLElement).getBoundingClientRect();

	dispatchPointer(grip, "pointerdown", rect.right - 1, rect.bottom - 1);
	dispatchPointer(grip, "pointermove", rect.right + rect.width * 1.2, rect.bottom - 1);

	const indicator = t.getDomRef("dropIndicator") as HTMLElement;
	assert.strictEqual(indicator.style.gridColumn, "", "not placed on the root grid's tracks");
	assert.strictEqual(indicator.style.position, "absolute", "placed over the container instead");
	dispatchPointer(grip, "pointerup", rect.right + rect.width * 1.2, rect.bottom - 1);
	t.destroy();
});

// Regression: after a render with a nested cell focused, the renderer gave
// that cell the tab stop, and leaving the grid parked a second one on its
// root ancestor. Nothing cleared the nested one.
QUnit.test("leaving the grid from a nested cell leaves one tab stop", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, parentKey: "pallet" });
	const loose = createItem({ key: "loose", column: 4, row: 1 });
	const t = createCellGrid({ columns: 4, rows: 3, items: [pallet, carton, loose] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	navInternals(t)._focusItemRef(carton);
	t.invalidate();
	await nextUIUpdate();

	(carton.getDomRef() as HTMLElement).blur();
	await new Promise((resolve) => setTimeout(resolve, 50));

	const tabStops = (t.getDomRef() as HTMLElement).querySelectorAll(
		'.ui5MiscUtilCellGridCell[tabindex="0"]',
	);
	assert.strictEqual(tabStops.length, 1, "Exactly one cell carries the roving tab stop");
	t.destroy();
});

// ============================================================
// Module: CellGrid - localized texts, resize label, locked cells
// ============================================================

QUnit.module("CellGrid - localized texts, resize label, locked cells");

/**
 * The library ships only the English bundle, so a stub is the only way to
 * tell two locales apart. Every text becomes `<prefix>:<key>`.
 */
const stubBundle = (prefix: string): void => {
	Lib.getResourceBundleFor = (() => ({
		getText: (key: string) => `${prefix}:${key}`,
	})) as unknown as typeof Lib.getResourceBundleFor;
};

const withStubbedLib = async (body: () => Promise<void>): Promise<void> => {
	const original = Lib.getResourceBundleFor;
	try {
		await body();
	} finally {
		Lib.getResourceBundleFor = original;
	}
};

QUnit.test("announcements follow a runtime language change", async (assert: Assert) => {
	await withStubbedLib(async () => {
		const t = createCellGrid({ items: [createItem({ key: "a", column: 1, row: 1 })] });
		const messages: string[] = [];
		const live = InvisibleMessage.getInstance();
		const originalAnnounce = live.announce;
		live.announce = (text: string) => {
			messages.push(text);
		};
		try {
			const internals = t as unknown as { _announce(key: string): void };
			stubBundle("A");
			internals._announce("CELLGRID_A11Y_RESIZE_BLOCKED");
			stubBundle("B");
			internals._announce("CELLGRID_A11Y_RESIZE_BLOCKED");
			assert.deepEqual(
				messages,
				["A:CELLGRID_A11Y_RESIZE_BLOCKED", "B:CELLGRID_A11Y_RESIZE_BLOCKED"],
				"the second announcement reads the bundle current at that time",
			);
		} finally {
			live.announce = originalAnnounce;
			t.destroy();
		}
	});
});

QUnit.test("drop indicator label follows a runtime language change", async (assert: Assert) => {
	await withStubbedLib(async () => {
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		stubBundle("A");
		dispatchKey(cell, " ", "Space"); // pick up
		assert.strictEqual(indicatorEl(t)?.textContent, "A:CELLGRID_DROP_MOVE", "first locale");
		stubBundle("B");
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		assert.strictEqual(indicatorEl(t)?.textContent, "B:CELLGRID_DROP_MOVE", "second locale");
		dispatchKey(cell, "Escape", "Escape");
		t.destroy();
	});
});

QUnit.test(
	"keyboard resize labels the indicator Resize, Blocked stays Blocked",
	async (assert: Assert) => {
		await withStubbedLib(async () => {
			stubBundle("T");
			const t = createCellGrid({
				columns: 4,
				rows: 3,
				resizeEnabled: true,
				items: [
					createItem({ key: "a", column: 1, row: 1, title: "A" }),
					createItem({ key: "b", column: 3, row: 1, title: "B" }),
				],
			});
			t.placeAt("qunit-fixture");
			await nextUIUpdate();
			const cell = t.getItems()[0].getDomRef() as HTMLElement;
			cell.focus();
			dispatchKey(cell, " ", "Space", true);
			assert.strictEqual(
				indicatorEl(t)?.textContent,
				"T:CELLGRID_DROP_RESIZE",
				"on entering",
			);
			dispatchKey(cell, "ArrowRight", "ArrowRight");
			assert.strictEqual(indicatorEl(t)?.textContent, "T:CELLGRID_DROP_RESIZE", "on growing");
			assert.ok(
				indicatorEl(t)?.classList.contains("ui5MiscUtilCellGridDropIndicator--valid"),
				"valid styling is unchanged",
			);
			dispatchKey(cell, "ArrowRight", "ArrowRight"); // runs into B
			assert.strictEqual(
				indicatorEl(t)?.textContent,
				"T:CELLGRID_DROP_BLOCKED",
				"when blocked",
			);
			dispatchKey(cell, "Escape", "Escape");
			t.destroy();
		});
	},
);

QUnit.test("pointer resize labels the indicator Resize", async (assert: Assert) => {
	await withStubbedLib(async () => {
		stubBundle("T");
		const t = createCellGrid({
			columns: 4,
			rows: 3,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		const grip = cell.querySelector(".ui5MiscUtilCellGridCell__resizeGrip") as HTMLElement;
		const rect = cell.getBoundingClientRect();
		dispatchPointer(grip, "pointerdown", rect.right - 1, rect.bottom - 1);
		dispatchPointer(grip, "pointermove", rect.right + 1.2 * rect.width, rect.bottom - 1);
		assert.strictEqual(indicatorEl(t)?.textContent, "T:CELLGRID_DROP_RESIZE");
		dispatchPointer(grip, "pointerup", rect.right + 1.2 * rect.width, rect.bottom - 1);
		t.destroy();
	});
});

QUnit.test(
	"a locked cell points at a hidden description, a movable one does not",
	async (assert: Assert) => {
		await withStubbedLib(async () => {
			stubBundle("T");
			const t = createCellGrid({
				items: [
					createItem({ key: "locked", column: 1, row: 1, movable: false }),
					createItem({ key: "free", column: 2, row: 1 }),
				],
			});
			t.placeAt("qunit-fixture");
			await nextUIUpdate();
			const [locked, free] = t.getItems().map((i) => i.getDomRef() as HTMLElement);
			const ids = (locked.getAttribute("aria-describedby") ?? "").split(" ");
			const description = ids.map((id) => document.getElementById(id)).find((el) => el);
			assert.strictEqual(description?.textContent, "T:CELLGRID_A11Y_IMMOVABLE");
			assert.ok(
				locked.contains(description ?? null),
				"the description lives inside the cell",
			);
			assert.strictEqual(
				free.getAttribute("aria-describedby"),
				null,
				"movable cell has none",
			);
			assert.strictEqual(
				free.querySelector(".ui5MiscUtilCellGridCell__a11yText"),
				null,
				"movable cell renders no hint span",
			);
			t.destroy();
		});
	},
);

QUnit.test("a pinned cell points at a hidden description", async (assert: Assert) => {
	await withStubbedLib(async () => {
		stubBundle("T");
		const t = createCellGrid({
			items: [createItem({ key: "pinned", column: 1, row: 1, displaceable: false })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		const ids = (cell.getAttribute("aria-describedby") ?? "").split(" ");
		const texts = ids.map((id) => document.getElementById(id)?.textContent);
		assert.ok(texts.includes("T:CELLGRID_A11Y_NONDISPLACEABLE"), "pinned hint is referenced");
		assert.notOk(
			texts.includes("T:CELLGRID_A11Y_IMMOVABLE"),
			"a movable cell is not called locked",
		);
		t.destroy();
	});
});

QUnit.test(
	"built-in states render the library text, other states verbatim",
	async (assert: Assert) => {
		await withStubbedLib(async () => {
			stubBundle("T");
			const t = createCellGrid({
				items: [
					createItem({ key: "e", column: 1, row: 1, state: "error" }),
					createItem({ key: "c", column: 2, row: 1, state: "picked" }),
				],
			});
			t.placeAt("qunit-fixture");
			await nextUIUpdate();
			const text = (i: number) =>
				t.getItems()[i].getDomRef()?.querySelector(".ui5MiscUtilCellGridCell__a11yText")
					?.textContent;
			assert.strictEqual(text(0), "T:GRIDVIS_STATE_ERROR");
			assert.strictEqual(text(1), "picked");
			t.destroy();
		});
	},
);

QUnit.test("headerTextAlign Begin and End render as logical CSS values", async (assert: Assert) => {
	const t = createCellGrid({ title: "Header", headerTextAlign: TextAlign.Begin });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const align = () =>
		(t.getDomRef("header") as HTMLElement).style.getPropertyValue(
			"--ui5MiscUtilCellGrid-headerAlign",
		);
	assert.strictEqual(align(), "start", "Begin -> start");
	t.setHeaderTextAlign(TextAlign.End);
	await nextUIUpdate();
	assert.strictEqual(align(), "end", "End -> end");
	t.destroy();
});

QUnit.test(
	"regression: resize grip is draggable='false', ignores tap press, and debugGrid is aria-hidden",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1 });
		const t = createCellGrid({
			columns: 2,
			rows: 2,
			dragDropEnabled: true,
			resizeEnabled: true,
			showDebugGrid: true,
			items: [item],
		});
		let pressed = 0;
		t.attachPress(() => {
			pressed++;
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const grip = document.getElementById(`${item.getId()}-resizeGrip`) as HTMLElement | null;
		assert.strictEqual(grip?.getAttribute("draggable"), "false", "grip opts out of HTML5 drag");
		assert.strictEqual(
			t.getDomRef("debugGrid")?.getAttribute("aria-hidden"),
			"true",
			"debugGrid hidden from AT",
		);
		t.ontap({ target: grip, isMarked: () => false } as never);
		assert.strictEqual(pressed, 0, "tapping resize grip does not fire cell press");
		t.destroy();
	},
);

QUnit.test(
	"renderer extension: subclass overriding renderItemContent and renderResizeGrip is invoked via this",
	async (assert: Assert) => {
		const calls: string[] = [];
		const CustomRenderer = Object.assign(
			Object.create(CellGridRenderer) as typeof CellGridRenderer,
			{
				renderItemContent(rm: RenderManager, item: CellGridItem) {
					calls.push(`renderItemContent:${item.getKey()}`);
					CellGridRenderer.renderItemContent.call(this, rm, item);
				},
				renderResizeGrip(rm: RenderManager, item: CellGridItem, rotation: number) {
					calls.push(`renderResizeGrip:${item.getKey()}`);
					CellGridRenderer.renderResizeGrip.call(this, rm, item, rotation);
				},
			},
		);
		const CustomCellGrid = CellGrid.extend("test.CustomCellGrid", {
			renderer: CustomRenderer,
		}) as unknown as typeof CellGrid;
		const t = new CustomCellGrid({
			columns: 2,
			rows: 1,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		assert.deepEqual(calls, ["renderItemContent:a", "renderResizeGrip:a"]);
		t.destroy();
	},
);

QUnit.module("CellGrid - resize, clamping, rotation & focus regressions");

QUnit.test(
	"columns and rows clamp non-positive values to 1 and never emit repeat(0, ...)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warnStub = this.stub(Log, "warning");
		const t = new CellGrid({ columns: 0, rows: -3 });
		assert.strictEqual(t.getColumns(), 1, "columns clamped to 1");
		assert.strictEqual(t.getRows(), 1, "rows clamped to 1");
		assert.ok(warnStub.callCount >= 2, "Log.warning emitted for non-positive dimensions");

		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const gridDom = t.getDomRef("grid") as HTMLElement;
		assert.notOk(
			gridDom.style.gridTemplateColumns.includes("repeat(0"),
			"grid-template-columns never emits repeat(0, ...)",
		);
		assert.notOk(
			gridDom.style.gridTemplateRows.includes("repeat(0"),
			"grid-template-rows never emits repeat(0, ...)",
		);
		t.destroy();
	},
);

QUnit.test(
	"pointer resize accounts for gap without drift and guards zero-sized rects",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
		const t = new CellGrid({
			columns: 6,
			rows: 2,
			cellWidth: "80px",
			cellHeight: "80px",
			gap: "20px",
			resizeEnabled: true,
			items: [item],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const cell = item.getDomRef() as HTMLElement;
		const grip = cell.querySelector("[data-cellgrid-resize-grip]") as HTMLElement;

		// Zero-sized rect must abort safely without entering NaN resize state.
		const origRect = cell.getBoundingClientRect.bind(cell);
		cell.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
		dispatchPointer(grip, "pointerdown", 0, 0);
		assert.strictEqual(pointerResizeOf(t), undefined, "zero-width rect does not start resize");

		// Restore real rect: track=80px, gap=20px => pitch=100px per column.
		// Dragging +400px (4 pitches) must grow span from 1 to 5 (not 6 as gap-ignoring 400/80=5 would).
		cell.getBoundingClientRect = origRect;
		const realRect = origRect();
		dispatchPointer(grip, "pointerdown", realRect.right - 1, realRect.bottom - 1);
		assert.ok(pointerResizeOf(t), "resize started");
		assert.ok(
			Math.abs(pointerResizeOf(t)!.cellSize.width - 100) < 2,
			`pitch includes gap (~100px, got ${pointerResizeOf(t)!.cellSize.width})`,
		);
		dispatchPointer(grip, "pointermove", realRect.right + 400, realRect.bottom);
		dispatchPointer(grip, "pointerup", realRect.right + 400, realRect.bottom);
		assert.strictEqual(
			item.getColumnSpan(),
			5,
			"4 pitches of 100px grows span 1 -> 5 without drift",
		);
		t.destroy();
	},
);

QUnit.test(
	"resize indicator teardown clears classes, text, grid placement, and absolute styles",
	async (assert: Assert) => {
		const container = createItem({
			key: "box",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const nested = createItem({ key: "child", parentKey: "box", column: 1, row: 1 });
		const t = new CellGrid({
			columns: 3,
			rows: 2,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
			resizeEnabled: true,
			items: [container, nested],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const indicator = t.getDomRef("dropIndicator") as HTMLElement;
		const assertClean = (label: string): void => {
			assert.ok(
				indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--hidden"),
				`${label}: --hidden added`,
			);
			assert.notOk(
				indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--valid"),
				`${label}: --valid cleared`,
			);
			assert.notOk(
				indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--blocked"),
				`${label}: --blocked cleared`,
			);
			assert.strictEqual(indicator.textContent, "", `${label}: textContent cleared`);
			assert.strictEqual(indicator.style.gridColumn, "", `${label}: gridColumn cleared`);
			assert.strictEqual(indicator.style.gridRow, "", `${label}: gridRow cleared`);
			assert.strictEqual(indicator.style.position, "", `${label}: position cleared`);
			assert.strictEqual(indicator.style.left, "", `${label}: left cleared`);
			assert.strictEqual(indicator.style.top, "", `${label}: top cleared`);
			assert.strictEqual(indicator.style.width, "", `${label}: width cleared`);
			assert.strictEqual(indicator.style.height, "", `${label}: height cleared`);
		};

		// 1. Real pointer resize on a nested item (exercises _updateDropIndicatorAtRect -> position/left/top/width/height)
		const nestedDom = nested.getDomRef() as HTMLElement;
		const nestedGrip = nestedDom.querySelector("[data-cellgrid-resize-grip]") as HTMLElement;
		const nestedRect = nestedDom.getBoundingClientRect();
		dispatchPointer(nestedGrip, "pointerdown", nestedRect.right - 1, nestedRect.bottom - 1);
		dispatchPointer(
			nestedGrip,
			"pointermove",
			nestedRect.right + nestedRect.width,
			nestedRect.bottom,
		);
		assert.strictEqual(
			indicator.style.position,
			"absolute",
			"nested resize preview sets absolute position on indicator",
		);
		dispatchPointer(
			nestedGrip,
			"pointerup",
			nestedRect.right + nestedRect.width,
			nestedRect.bottom,
		);
		assertClean("pointer resize commit");

		// 2. Real keyboard resize start (Shift+Space) -> grow -> Escape cancel
		const containerDom = container.getDomRef() as HTMLElement;
		const shiftSpaceEvent = {
			target: containerDom,
			originalEvent: { shiftKey: true, ctrlKey: false, altKey: false, metaKey: false },
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event;
		containerDom.focus();
		t.onsapspacemodifiers(shiftSpaceEvent);
		t.onsapright({ target: containerDom, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.notStrictEqual(indicator.style.gridColumn, "", "keyboard resize paints gridColumn");
		t.onsapescape({
			target: containerDom,
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event);
		assertClean("keyboard resize cancel");

		// 3. Real keyboard resize start (Shift+Space) -> grow -> Space commit
		t.onsapspacemodifiers(shiftSpaceEvent);
		t.onsapright({ target: containerDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapspace({
			target: containerDom,
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event);
		assertClean("keyboard resize commit");

		t.destroy();
	},
);

QUnit.test("_rotateItemInPlace respects autoUpdate='false'", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
	const t = new CellGrid({
		columns: 3,
		rows: 3,
		rotateEnabled: true,
		autoUpdate: false,
		items: [item],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	let requestedNewRotation: number | undefined;
	t.attachRotateRequested((e) => {
		requestedNewRotation = e.getParameter("newRotation");
	});

	const cell = item.getDomRef() as HTMLElement;
	cell.focus();
	t.onkeydown({
		key: "r",
		target: cell,
		ctrlKey: false,
		metaKey: false,
		altKey: false,
		preventDefault: () => {},
		stopPropagation: () => {},
	} as unknown as jQuery.Event);

	assert.strictEqual(requestedNewRotation, 90, "rotateRequested fired with newRotation=90");
	assert.strictEqual(item.getRotation(), 0, "item rotation not mutated when autoUpdate=false");
	t.destroy();
});

QUnit.test(
	"CellGrid root renders tooltip and uses UI5 onfocusin/onfocusout hooks",
	async (assert: Assert) => {
		const a = createItem({ key: "a", column: 1, row: 1 });
		const b = createItem({ key: "b", column: 2, row: 1 });
		const t = new CellGrid({
			columns: 2,
			rows: 1,
			tooltip: "CellGrid root tip",
			items: [a, b],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		assert.strictEqual(
			t.getDomRef()?.getAttribute("title"),
			"CellGrid root tip",
			"root emits title",
		);

		const bDom = b.getDomRef() as HTMLElement;
		t.onfocusin({ target: bDom } as unknown as jQuery.Event);
		assert.strictEqual(
			bDom.getAttribute("tabindex"),
			"0",
			"onfocusin moves roving tab stop to b",
		);
		assert.strictEqual(
			a.getDomRef()?.getAttribute("tabindex"),
			"-1",
			"a loses roving tab stop",
		);

		// Start keyboard drag and fire onfocusout to an external element -> drag cancels and fires dragEnd.
		let dragEnded = false;
		t.setDragDropEnabled(true);
		t.attachDragEnd(() => {
			dragEnded = true;
		});
		bDom.focus();
		t.onsapspace({ target: bDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onfocusout({ relatedTarget: document.body } as unknown as jQuery.Event);
		assert.ok(dragEnded, "onfocusout leaving control cancels active keyboard drag");
		t.destroy();
	},
);

QUnit.module("CellGrid - selectedKey, tapMoveEnabled, keyboard nesting & perf");

QUnit.test(
	"selectedKey highlights matching item in place without re-rendering",
	async (assert: Assert) => {
		const a = createItem({ key: "HU-A", column: 1, row: 1, title: "A" });
		const b = createItem({ key: "HU-B", column: 2, row: 1, title: "B" });
		const t = new CellGrid({
			columns: 2,
			rows: 1,
			selectedKey: "HU-A",
			items: [a, b],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const aDom = a.getDomRef() as HTMLElement;
		const bDom = b.getDomRef() as HTMLElement;
		assert.ok(
			aDom.classList.contains("ui5MiscUtilCellGridCell--selected"),
			"initial selectedKey applies --selected class",
		);
		assert.strictEqual(aDom.getAttribute("aria-current"), "true", "initial aria-current set");

		let invalidated = false;
		const origInvalidate = t.invalidate.bind(t);
		t.invalidate = () => {
			invalidated = true;
			origInvalidate();
		};

		t.setSelectedKey("HU-B");
		assert.notOk(invalidated, "setSelectedKey suppresses invalidation");
		assert.notOk(
			aDom.classList.contains("ui5MiscUtilCellGridCell--selected"),
			"previous item loses --selected class",
		);
		assert.strictEqual(
			aDom.getAttribute("aria-current"),
			null,
			"previous aria-current removed",
		);
		assert.ok(
			bDom.classList.contains("ui5MiscUtilCellGridCell--selected"),
			"new item gains --selected class",
		);
		assert.strictEqual(bDom.getAttribute("aria-current"), "true", "new aria-current set");

		t.setSelectedKey("");
		assert.notOk(
			bDom.classList.contains("ui5MiscUtilCellGridCell--selected"),
			"empty selectedKey clears selection",
		);
		t.destroy();
	},
);

QUnit.test("a tap cannot start a second pickup during a keyboard drag", async (assert) => {
	const a = createItem({ key: "A", column: 1, row: 1 });
	const b = createItem({ key: "B", column: 2, row: 1 });
	const grid = createCellGrid({
		columns: 3,
		rows: 1,
		dragDropEnabled: true,
		tapMoveEnabled: true,
		items: [a, b],
	});
	grid.attachDragStart((event) =>
		assert.step("start " + event.getParameter("draggedItem")!.getKey()),
	);
	grid.attachDragEnd((event) =>
		assert.step("end " + event.getParameter("draggedItem")!.getKey()),
	);
	grid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const first = a.getDomRef() as HTMLElement;
	first.focus();
	dispatchKey(first, " ", "Space");
	grid.ontap({ target: b.getDomRef() } as unknown as jQuery.Event);
	dispatchKey(first, "Escape", "Escape");
	assert.verifySteps(["start A", "end A"]);
	assert.notOk(b.getDomRef()!.classList.contains("ui5MiscUtilCellGridCell--tapPicked"));
	assert.notOk(first.classList.contains("ui5MiscUtilCellGridCell--keyboardDragging"));
	grid.destroy();
});

QUnit.test(
	"tapMoveEnabled: two-tap picks up, places on another cell, and cancels on re-tap or Escape",
	async (assert: Assert) => {
		const a = createItem({ key: "A", column: 1, row: 1, title: "A" });
		const b = createItem({ key: "B", column: 2, row: 1, title: "B" });
		const t = new CellGrid({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			tapMoveEnabled: true,
			swapMode: "Single",
			items: [a, b],
		});
		const events: string[] = [];
		t.attachDragStart(() => events.push("dragStart"));
		t.attachDropRequested(() => events.push("dropRequested"));
		t.attachDrop((ev) => events.push(`drop:${ev.getParameter("action")}`));
		t.attachDragEnd(() => events.push("dragEnd"));
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const aDom = a.getDomRef() as HTMLElement;
		const bDom = b.getDomRef() as HTMLElement;

		// Tap 1: pick up A
		t.ontap({ target: aDom, setMarked: () => {} } as unknown as jQuery.Event);
		assert.ok(
			aDom.classList.contains("ui5MiscUtilCellGridCell--tapPicked"),
			"first tap marks item as picked",
		);
		assert.deepEqual(events, ["dragStart"], "dragStart fired on pickup");

		// Re-tap A: cancels
		t.ontap({ target: aDom, setMarked: () => {} } as unknown as jQuery.Event);
		assert.notOk(
			aDom.classList.contains("ui5MiscUtilCellGridCell--tapPicked"),
			"tapping picked item again cancels pickup",
		);
		assert.deepEqual(events, ["dragStart", "dragEnd"], "dragEnd fired on cancel");

		// Pick up A again, then tap B -> swaps A and B
		events.length = 0;
		t.ontap({ target: aDom, setMarked: () => {} } as unknown as jQuery.Event);
		t.ontap({ target: bDom, setMarked: () => {} } as unknown as jQuery.Event);
		assert.deepEqual(
			events,
			["dragStart", "dropRequested", "drop:Swap", "dragEnd"],
			"two-tap onto another item fires full swap lifecycle",
		);
		assert.strictEqual(a.getColumn(), 2, "A moved to B's column");
		assert.strictEqual(b.getColumn(), 1, "B displaced to A's column");

		// Pick up A, then Escape cancels
		events.length = 0;
		await nextUIUpdate();
		const aDomAfter = a.getDomRef() as HTMLElement;
		t.ontap({ target: aDomAfter, setMarked: () => {} } as unknown as jQuery.Event);
		t.onsapescape({
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event);
		assert.deepEqual(events, ["dragStart", "dragEnd"], "Escape cancels tap-move");
		t.destroy();
	},
);

QUnit.test(
	"keyboard drag supports nesting into a container (Enter) and unnesting out (Backspace)",
	async (assert: Assert) => {
		const container = createItem({
			key: "BOX",
			column: 2,
			row: 1,
			title: "Box",
			innerColumns: 2,
			innerRows: 1,
		});
		const item = createItem({ key: "ITEM", column: 1, row: 1, title: "Item" });
		const t = new CellGrid({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			items: [item, container],
		});
		const actions: string[] = [];
		t.attachDrop((ev) => actions.push(ev.getParameter("action") as string));
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const itemDom = item.getDomRef() as HTMLElement;
		itemDom.focus();
		// Pick up item at (1,1)
		t.onsapspace({ target: itemDom, preventDefault: () => {} } as unknown as jQuery.Event);
		// Move right onto container at (2,1)
		t.onsapright({ target: itemDom, preventDefault: () => {} } as unknown as jQuery.Event);
		// Press Enter to step into container's inner frame
		t.onsapenter({
			target: itemDom,
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event);
		// Drop with Space -> nests inside BOX
		t.onsapspace({ target: itemDom, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.deepEqual(actions, ["Nest"], "keyboard Enter + Space nests item into container");
		assert.strictEqual(item.getParentKey(), "BOX", "item parentKey updated to container key");

		await nextUIUpdate();
		actions.length = 0;
		const nestedDom = item.getDomRef() as HTMLElement;
		nestedDom.focus();
		// Pick up nested item inside BOX
		t.onsapspace({ target: nestedDom, preventDefault: () => {} } as unknown as jQuery.Event);
		// Press Backspace to step out of BOX to root frame
		t.onkeydown({
			key: "Backspace",
			target: nestedDom,
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event);
		// Move right to empty root cell (3,1) and drop -> unnests
		t.onsapright({ target: nestedDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapspace({ target: nestedDom, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.deepEqual(actions, ["Unnest"], "keyboard Backspace + Arrow + Space unnests item");
		assert.strictEqual(item.getParentKey(), "", "item parentKey cleared back to root");
		assert.strictEqual(item.getColumn(), 3, "item placed at root column 3");
		t.destroy();
	},
);

QUnit.test(
	"regression: mid-drag re-render invalidates dragover hover cache so indicator repaints on same cell",
	async (assert: Assert) => {
		const a = createItem({ key: "A", column: 1, row: 1, title: "A" });
		const t = new CellGrid({
			columns: 3,
			rows: 1,
			cellWidth: "100px",
			cellHeight: "80px",
			gap: "0px",
			dragDropEnabled: true,
			items: [a],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const gridRef = t.getDomRef("grid") as HTMLElement;
		const rect = gridRef.getBoundingClientRect();
		const sessionData = new Map<string, unknown>();
		const fakeSession = {
			getComplexData: (k: string) => sessionData.get(k),
			setComplexData: (k: string, v: unknown) => sessionData.set(k, v),
		};
		const dragOverEvent = {
			getParameter: (name: string) => {
				if (name === "dragSession") return fakeSession;
				if (name === "browserEvent")
					return { clientX: rect.left + 150, clientY: rect.top + 40 };
				return undefined;
			},
		};
		const internals = t as unknown as {
			_onDragOver(e: unknown): void;
		};
		fakeSession.setComplexData("cellGridDraggedControl", a);
		fakeSession.setComplexData("cellGridStartPos", { column: 1, row: 1 });
		fakeSession.setComplexData("cellGridGridTracks", readGridGeometry(gridRef));

		// First dragover over col 2 paints the indicator.
		internals._onDragOver(dragOverEvent);
		const indicator = t.getDomRef("dropIndicator") as HTMLElement;
		assert.notOk(
			indicator.classList.contains("ui5MiscUtilCellGridDropIndicator--hidden"),
			"indicator visible on first dragover",
		);

		// Simulate a mid-drag re-render (e.g. WebSocket/OData update), which hides the renderer-owned indicator.
		t.invalidate();
		await nextUIUpdate();
		assert.ok(
			(t.getDomRef("dropIndicator") as HTMLElement).classList.contains(
				"ui5MiscUtilCellGridDropIndicator--hidden",
			),
			"re-render resets indicator to hidden",
		);

		// Next dragover on the EXACT same cell must miss the stale hover cache and repaint.
		internals._onDragOver(dragOverEvent);
		assert.notOk(
			(t.getDomRef("dropIndicator") as HTMLElement).classList.contains(
				"ui5MiscUtilCellGridDropIndicator--hidden",
			),
			"indicator repaints on same cell after mid-drag re-render",
		);
		t.destroy();
	},
);

QUnit.test(
	"regression: keyboard drag nested in a container cancels cleanly if that container is hidden mid-drag",
	async (assert: Assert) => {
		const container = createItem({
			key: "BOX",
			column: 2,
			row: 1,
			title: "Box",
			innerColumns: 2,
			innerRows: 1,
		});
		const item = createItem({ key: "ITEM", column: 1, row: 1, title: "Item" });
		const t = new CellGrid({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			items: [item, container],
		});
		let dragEnded = false;
		t.attachDragEnd(() => {
			dragEnded = true;
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const itemDom = item.getDomRef() as HTMLElement;
		itemDom.focus();
		t.onsapspace({ target: itemDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapright({ target: itemDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapenter({
			target: itemDom,
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event);

		// Hide the target container mid-drag -> re-render must cancel keyboard drag cleanly.
		container.setVisible(false);
		await nextUIUpdate();
		assert.ok(dragEnded, "keyboard drag cancelled and fired dragEnd when target container hid");
		t.destroy();
	},
);

QUnit.module("CellGrid - callbacks during gesture changes");

async function gestureGrid() {
	const item = createItem({ key: "A", column: 1, row: 1, rowSpan: 2 });
	const other = createItem({ key: "B", column: 3, row: 1 });
	const grid = createCellGrid({
		columns: 4,
		rows: 3,
		cellWidth: "60px",
		cellHeight: "60px",
		dragDropEnabled: true,
		tapMoveEnabled: true,
		resizeEnabled: true,
		rotateEnabled: true,
		items: [item, other],
	});
	grid.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	cell.focus();
	return { grid, item, other, cell };
}

for (const mode of ["pointer", "keyboard"] as const) {
	QUnit.test(`${mode} resize honors an opt-out from dragEnd`, async (assert) => {
		const { grid, cell } = await gestureGrid();
		try {
			grid.attachDragEnd(() => {
				assert.step("end");
				grid.setResizeEnabled(false);
			});
			dispatchKey(cell, " ", "Space");
			assert.strictEqual(gestureOf(grid).kind, "keyboardDrag");
			if (mode === "pointer") {
				const grip = cell.querySelector<HTMLElement>("[data-cellgrid-resize-grip]")!;
				const { right, bottom } = cell.getBoundingClientRect();
				dispatchPointer(grip, "pointerdown", right - 1, bottom - 1);
			} else dispatchKey(cell, " ", "Space", true);
			assert.verifySteps(["end"]);
			assert.strictEqual(gestureOf(grid).kind, "idle");
			assert.notOk(indicatorIsVisible(grid));
		} finally {
			grid.destroy();
		}
	});

	QUnit.test(
		`${mode} drag cannot pick up an item locked while ending a tap move`,
		async (assert) => {
			const { grid, item, cell } = await gestureGrid();
			try {
				grid.ontap({ target: cell } as unknown as jQuery.Event);
				assert.strictEqual(gestureOf(grid).kind, "tapMove");
				grid.attachDragEnd(() => {
					assert.step("end");
					item.setMovable(false);
				});
				grid.attachDragStart(() => assert.step("start"));
				if (mode === "keyboard") dispatchKey(cell, " ", "Space");
				else {
					const event = {
						getParameter(name: string) {
							if (name === "target") return item;
							if (name === "browserEvent") return { target: cell };
							if (name === "dragSession") return {};
							return undefined;
						},
						preventDefault() {},
					};
					(grid as unknown as { _onDragStart(e: typeof event): void })._onDragStart(
						event,
					);
				}
				assert.verifySteps(["end"]);
				assert.strictEqual(gestureOf(grid).kind, "idle");
			} finally {
				grid.destroy();
			}
		},
	);
}

QUnit.test(
	"a gesture started from dragEnd takes precedence over a pending resize",
	async (assert) => {
		const { grid, cell } = await gestureGrid();
		try {
			dispatchKey(cell, " ", "Space");
			grid.attachEventOnce("dragEnd", () =>
				grid.ontap({ target: cell } as unknown as jQuery.Event),
			);
			dispatchKey(cell, " ", "Space", true);
			assert.strictEqual(gestureOf(grid).kind, "tapMove");
		} finally {
			grid.destroy();
		}
	},
);

QUnit.test(
	"detaching a tap target in dragStart cannot turn the gesture into a press",
	async (assert) => {
		const { grid, item, cell } = await gestureGrid();
		try {
			grid.attachDragStart(() => {
				assert.step("dragStart");
				grid.removeItem(item);
			});
			grid.attachPress(() => assert.step("press"));
			grid.ontap({ target: cell } as unknown as jQuery.Event);
			assert.verifySteps(["dragStart"]);
		} finally {
			grid.destroy();
			item.destroy();
		}
	},
);

QUnit.test("the rotation shortcut cannot change a pointer resize in progress", async (assert) => {
	const { grid, item, cell } = await gestureGrid();
	try {
		const grip = cell.querySelector<HTMLElement>("[data-cellgrid-resize-grip]")!;
		const { right, bottom } = cell.getBoundingClientRect();
		dispatchPointer(grip, "pointerdown", right - 1, bottom - 1);
		assert.strictEqual(gestureOf(grid).kind, "pointerResize");
		dispatchKey(cell, "r", "KeyR");
		assert.strictEqual(item.getRotation(), 0);
	} finally {
		grid.destroy();
	}
});

for (const change of ["detach", "disable", "occupy"] as const) {
	QUnit.test(
		`rotation rechecks the proposal after rotateRequested (${change})`,
		async (assert) => {
			const { grid, item, other, cell } = await gestureGrid();
			try {
				grid.attachRotateRequested(() => {
					assert.step("request");
					if (change === "detach") grid.removeItem(item);
					else if (change === "disable") grid.setRotateEnabled(false);
					else other.setColumn(2);
				});
				grid.attachRotate(() => assert.step("rotated"));
				dispatchKey(cell, "r", "KeyR");
				assert.verifySteps(["request"]);
				assert.strictEqual(item.getRotation(), 0);
			} finally {
				grid.destroy();
				if (!item.isDestroyed()) item.destroy();
			}
		},
	);
}

QUnit.module("CellGrid - P0 correctness regressions");

QUnit.test(
	"keyboard drop fires dropRequested -> drop -> dragEnd and exposes targetRotation",
	async (assert: Assert) => {
		const item = createItem({ key: "A", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
		const t = createCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			rotateEnabled: true,
			autoUpdate: false,
			items: [item],
		});
		const events: string[] = [];
		let requestedRotation: number | undefined;
		let dropRotation: number | undefined;
		t.attachDragStart(() => events.push("dragStart"));
		t.attachDropRequested((e) => {
			events.push("dropRequested");
			requestedRotation = e.getParameter("targetRotation");
		});
		t.attachDrop((e) => {
			events.push("drop");
			dropRotation = e.getParameter("targetRotation");
		});
		t.attachDragEnd(() => events.push("dragEnd"));
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		await pressKey(item, " ");
		await pressKey(item, "r");
		await pressKey(item, " ");

		assert.deepEqual(
			events,
			["dragStart", "dropRequested", "drop", "dragEnd"],
			"keyboard drop matches mouse/tap event order",
		);
		assert.strictEqual(requestedRotation, 90, "dropRequested carries tentative targetRotation");
		assert.strictEqual(dropRotation, 90, "drop carries tentative targetRotation");
		assert.strictEqual(
			item.getRotation(),
			0,
			"autoUpdate=false leaves item rotation unchanged",
		);
		t.destroy();
	},
);

QUnit.test(
	"standalone R rotation validates NearestFit shifted target against dropFilter and respects autoUpdate for announcements",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const item = createItem({ key: "A", column: 2, row: 1, columnSpan: 1, rowSpan: 2 });
		const t = createCellGrid({
			columns: 2,
			rows: 2,
			rotateEnabled: true,
			placementMode: "NearestFit",
			dropFilter: (_dragged: CellGridItem, col: number) => col !== 1,
			items: [item],
		});
		let rotateFired = false;
		t.attachRotateRequested(() => {
			rotateFired = true;
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		// Rotating 1x2 at (2,1) -> 2x1 overflows col 2; NearestFit shifts to (1,1) which dropFilter vetoes.
		await pressKey(item, "r");
		assert.notOk(rotateFired, "dropFilter blocks NearestFit shifted rotation");
		assert.strictEqual(item.getRotation(), 0, "item stays unrotated");

		// When autoUpdate=false and rotation is allowed, CELLGRID_A11Y_ROTATED is not announced.
		t.setDropFilter(null);
		t.setAutoUpdate(false);
		const announced: string[] = [];
		this.stub(t as unknown as { _announce(key: string): void }, "_announce").callsFake(
			(key: string) => {
				announced.push(key);
			},
		);
		await pressKey(item, "r");
		assert.ok(rotateFired, "rotateRequested fired when filter cleared");
		assert.notOk(
			announced.includes("CELLGRID_A11Y_ROTATED"),
			"CELLGRID_A11Y_ROTATED is not announced when autoUpdate=false",
		);
		t.destroy();
	},
);

QUnit.test(
	"subtitle-only header renders with aria-labelledby; clampItemRect clamps span < 1 and logs once for col <= 0",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const badSpan = createItem({ key: "S", column: 1, row: 1, columnSpan: 0, rowSpan: -1 });
		const badPos = createItem({ key: "P", column: 0, row: -1 });
		const t = createCellGrid({
			columns: 2,
			rows: 2,
			subtitle: "Only subtitle",
			items: [badSpan, badPos],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const dom = t.getDomRef() as HTMLElement;
		const header = dom.querySelector(".ui5MiscUtilCellGrid__header") as HTMLElement | null;
		assert.ok(header, "header rendered when only subtitle is set");
		assert.strictEqual(
			header?.querySelector(".ui5MiscUtilCellGrid__title"),
			null,
			"no title span",
		);
		assert.strictEqual(
			header?.querySelector(".ui5MiscUtilCellGrid__subtitle")?.textContent,
			"Only subtitle",
			"subtitle rendered",
		);
		const shell = dom.querySelector(".ui5MiscUtilCellGrid__shell") as HTMLElement;
		assert.strictEqual(
			shell.getAttribute("aria-labelledby"),
			header?.id,
			"shell labelled by header",
		);

		const badSpanEl = badSpan.getDomRef() as HTMLElement;
		assert.strictEqual(badSpanEl.style.gridColumn, "1 / span 1", "columnSpan < 1 clamped to 1");
		assert.strictEqual(badSpanEl.style.gridRow, "1 / span 1", "rowSpan < 1 clamped to 1");

		const posWarnings = warn.getCalls().filter((c) => String(c.args[0]).includes("item 'P'"));
		assert.strictEqual(
			posWarnings.length,
			1,
			"single consolidated warning for col <= 0 / row <= 0",
		);
		t.destroy();
	},
);

QUnit.module("CellGrid - P2 API ergonomics");

QUnit.test(
	"rotateEnabled=false (default) blocks standalone and keyboard-drag rotation; rotatable=false gates per item",
	async (assert: Assert) => {
		const a = createItem({ key: "A", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
		const b = createItem({
			key: "B",
			column: 1,
			row: 2,
			columnSpan: 2,
			rowSpan: 1,
			rotatable: false,
		});
		const t = createCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			items: [a, b],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let rotateRequestedCount = 0;
		t.attachRotateRequested(() => {
			rotateRequestedCount++;
		});

		await pressRotate(a);
		assert.strictEqual(a.getRotation(), 0, "standalone R ignored when rotateEnabled=false");
		assert.strictEqual(rotateRequestedCount, 0, "rotateRequested not fired");

		await performKeyboardSwap(a, ["r"]);
		assert.strictEqual(a.getRotation(), 0, "keyboard-drag R ignored when rotateEnabled=false");

		t.setRotateEnabled(true);
		await nextUIUpdate();

		await pressRotate(b);
		assert.strictEqual(b.getRotation(), 0, "standalone R ignored when item rotatable=false");
		assert.strictEqual(
			rotateRequestedCount,
			0,
			"rotateRequested not fired for non-rotatable item",
		);

		await performKeyboardSwap(b, ["r"]);
		assert.strictEqual(b.getRotation(), 0, "keyboard-drag R ignored when item rotatable=false");

		t.destroy();
	},
);

QUnit.test(
	"rotate post-commit event fires with old/new coordinates and is skipped when rotateRequested is prevented",
	async (assert: Assert) => {
		const item = createItem({ key: "A", column: 3, row: 1, columnSpan: 1, rowSpan: 2 });
		const t = createCellGrid({
			columns: 3,
			rows: 2,
			rotateEnabled: true,
			placementMode: "NearestFit",
			items: [item],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let veto = true;
		let rotatePayload: CellGrid$RotateEventParameters | undefined;
		t.attachRotateRequested((e) => {
			if (veto) e.preventDefault();
		});
		t.attachRotate((e) => {
			rotatePayload = e.getParameters();
		});

		await pressRotate(item);
		assert.strictEqual(
			rotatePayload,
			undefined,
			"rotate not fired when rotateRequested prevented",
		);

		veto = false;
		await pressRotate(item);
		assert.ok(rotatePayload, "rotate fired after allowed rotateRequested");
		assert.strictEqual(rotatePayload!.item, item, "item matches");
		assert.strictEqual(rotatePayload!.oldRotation, 0, "oldRotation");
		assert.strictEqual(rotatePayload!.newRotation, 90, "newRotation");
		assert.strictEqual(rotatePayload!.oldColumn, 3, "oldColumn");
		assert.strictEqual(rotatePayload!.oldRow, 1, "oldRow");
		assert.strictEqual(rotatePayload!.newColumn, 2, "newColumn");
		assert.strictEqual(rotatePayload!.newRow, 1, "newRow");
		t.destroy();
	},
);

QUnit.test(
	"dropRequested carries sourceParent/sourceParentKey and DisplacementPlacement carries itemKey/parentKey",
	async (assert: Assert) => {
		const container = createItem({
			key: "BOX",
			column: 2,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const child = createItem({ key: "CHILD", parentKey: "BOX", column: 1, row: 1 });
		const rootItem = createItem({ key: "ROOT", column: 1, row: 1 });
		const t = createCellGrid({
			key: "TRAY-1",
			columns: 3,
			rows: 2,
			dragDropEnabled: true,
			swapMode: "Single",
			items: [container, child, rootItem],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let requested: CellGrid$DropRequestedEventParameters | undefined;
		t.attachDropRequested((e) => {
			requested = e.getParameters();
		});

		// Cross-frame exchange via keyboard drag: pick up rootItem at (1,1), move right onto BOX, PageDown to nest at (1,1) occupied by child, Space to drop.
		await performKeyboardSwap(rootItem, ["ArrowRight", "PageDown"]);

		assert.ok(requested, "dropRequested fired");
		assert.strictEqual(requested!.sourceParent, undefined, "root sourceParent is undefined");
		assert.strictEqual(
			requested!.sourceParentKey,
			"TRAY-1",
			"root sourceParentKey is grid key",
		);
		assert.strictEqual(requested!.targetParent, container, "targetParent is container");
		assert.strictEqual(requested!.targetParentKey, "BOX", "targetParentKey is container key");
		assert.strictEqual(requested!.displacedPlacements?.length, 1, "one displaced placement");
		const placement = requested!.displacedPlacements![0];
		assert.strictEqual(placement.item, child, "displaced item is child");
		assert.strictEqual(placement.itemKey, "CHILD", "placement.itemKey populated");
		assert.strictEqual(placement.parent, null, "placement.parent is null (root frame)");
		assert.strictEqual(placement.parentKey, "TRAY-1", "placement.parentKey is root grid key");
		t.destroy();
	},
);

QUnit.test(
	"CSS regression: selected cell preserves ValueState tint, nested cells honor consumer borderColor, and Sharp squares drop indicator",
	async (assert: Assert) => {
		const errSelected = createItem({ key: "ERR_SEL", column: 1, row: 1, state: "Error" });
		const errPlain = createItem({ key: "ERR_PLAIN", column: 2, row: 1, state: "Error" });
		const box = createItem({
			key: "BOX",
			column: 1,
			row: 2,
			columnSpan: 2,
			rowSpan: 1,
			innerColumns: 2,
			innerRows: 1,
		});
		const nested = createItem({ key: "NESTED", parentKey: "BOX", column: 1, row: 1 });
		const grid = createCellGrid({
			columns: 2,
			rows: 2,
			cornerShape: "Sharp",
			selectedKey: "ERR_SEL",
			items: [errSelected, errPlain, box, nested],
		});
		grid.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			const rootDom = grid.getDomRef() as HTMLElement;
			const selEl = errSelected.getDomRef() as HTMLElement;
			const plainEl = errPlain.getDomRef() as HTMLElement;
			const selStyle = window.getComputedStyle(selEl);
			const plainStyle = window.getComputedStyle(plainEl);

			assert.strictEqual(
				selStyle.backgroundColor,
				plainStyle.backgroundColor,
				"selected Error cell keeps Error ValueState background instead of being clobbered",
			);
			assert.strictEqual(
				selStyle.borderTopColor,
				plainStyle.borderTopColor,
				"selected Error cell keeps Error ValueState border color",
			);
			assert.ok(
				selStyle.boxShadow.includes("inset"),
				"selected cell uses inset box-shadow instead of colliding with :focus-visible outline",
			);

			rootDom.style.setProperty("--ui5MiscUtilCellGridCell-borderColor", "rgb(18, 52, 86)");
			const nestedEl = nested.getDomRef() as HTMLElement;
			assert.strictEqual(
				window.getComputedStyle(nestedEl).borderTopColor,
				"rgb(18, 52, 86)",
				"nested cell honors consumer --ui5MiscUtilCellGridCell-borderColor override",
			);

			grid.setSelectedKey("NESTED");
			await nextUIUpdate();
			assert.ok(
				window
					.getComputedStyle(nested.getDomRef() as HTMLElement)
					.boxShadow.includes("inset"),
				"selected nested cell keeps inset box-shadow selection ring at rest",
			);

			const dropIndicatorDom = rootDom.querySelector(
				".ui5MiscUtilCellGridDropIndicator",
			) as HTMLElement;
			assert.strictEqual(
				window.getComputedStyle(dropIndicatorDom).borderTopLeftRadius,
				"0px",
				"Sharp cornerShape squares the drop indicator",
			);
		} finally {
			grid.destroy();
		}
	},
);

QUnit.test(
	"resize commit aborts when a synchronous resizeRequested listener moves the item",
	async (assert: Assert) => {
		const item = createItem({ key: "A", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
		const grid = createCellGrid({
			columns: 4,
			rows: 2,
			resizeEnabled: true,
			autoUpdate: true,
			items: [item],
		});
		try {
			grid.placeAt("qunit-fixture");
			await nextUIUpdate();

			let resizeFired = false;
			grid.attachResizeRequested(() => {
				assert.step("requested");
				item.setColumn(2);
			});
			grid.attachResize(() => {
				resizeFired = true;
			});

			const cell = item.getDomRef() as HTMLElement;
			cell.focus();
			dispatchKey(cell, " ", "Space", true);
			dispatchKey(cell, "ArrowRight", "ArrowRight");
			dispatchKey(cell, " ", "Space");

			assert.verifySteps(["requested"]);
			assert.notOk(resizeFired, "resize event aborted after item moved during request");
			assert.strictEqual(item.getColumnSpan(), 1, "original span preserved");
		} finally {
			grid.destroy();
		}
	},
);
