import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
// @ts-expect-error -- sap/ui/qunit/QUnitUtils has no type declaration in @openui5/types
import qutils from "sap/ui/qunit/QUnitUtils";
import Localization from "sap/base/i18n/Localization";
import { TextAlign } from "sap/ui/core/library";
import Log from "sap/base/Log";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Dialog from "sap/m/Dialog";
import Input from "sap/m/Input";
import Label from "sap/m/Label";
import Text from "sap/m/Text";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import DragInfo from "sap/ui/core/dnd/DragInfo";
import Lib from "sap/ui/core/Lib";
import BasicCellGrid from "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid";
import type {
	BasicCellGrid$DragStartEventParameters,
	BasicCellGrid$DropEventParameters,
	BasicCellGrid$PressEventParameters,
} from "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid";
import type DropAction from "ui5/misc/util/spatial/DropAction";
import BasicCellGridItem from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";
import BasicCellGridRenderer from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridRenderer";
import type RenderManager from "sap/ui/core/RenderManager";

// BasicCellGrid listens on UI5's `tap` pseudo-event (the unified mouse + touch
// activation event), so QUnit dispatch via `dom.click()` does not trigger
// it. Tests use UI5's canonical `qutils.triggerTouchEvent("tap", dom)`
// helper, which builds a real `jQuery.Event` (with the setMarked/isMarked
// tap mark UI5 attaches) and invokes the
// closest control's `ontap` handler.
//
// `triggerTap` is the raw helper: pass any DOM element; the helper finds
// the closest UI5 control via `Element.closestTo` and dispatches to it.
// `tapOnBasicCellGrid` is the typical case: the click target is inside a
// BasicCellGridItem (a control with no `ontap`), so we pass the BasicCellGrid root for
// closest-control resolution and override `event.target` via oParams to
// point at the actual click target.
const triggerTap = qutils.triggerTouchEvent.bind(qutils) as (
	name: string,
	target: HTMLElement,
	params?: Record<string, unknown>,
) => void;
function tapOnBasicCellGrid(
	t: BasicCellGrid,
	target: HTMLElement,
	params?: Record<string, unknown>,
): void {
	const basicCellGridDom = t.getDomRef() as HTMLElement;
	const rect = target.getBoundingClientRect();
	triggerTap("tap", basicCellGridDom, {
		target,
		clientX: rect.left + 5,
		clientY: rect.top + 5,
		...params,
	});
}

// The key handlers act only on events that target one of the BasicCellGrid's own
// cells, so direct handler calls carry the cell as target, like a dispatched
// keydown on the focused cell does.
function keydownOn(item: BasicCellGridItem, key: string): KeyboardEvent {
	const event = new KeyboardEvent("keydown", { key });
	Object.defineProperty(event, "target", { value: item.getDomRef() });
	return event;
}

QUnit.module("BasicCellGrid press event");

QUnit.test(
	"press does not fire when the click lands on the property-driven header",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 2,
			rows: 2,
			title: "HU-001",
			subtitle: "Bay A",
			items: [item],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		t.attachPress(() => {
			pressed = true;
		});

		const headerDom = t
			.getDomRef()!
			.querySelector(".ui5MiscUtilBasicCellGrid__header") as HTMLElement;
		assert.ok(headerDom, "property-driven header rendered");

		// headerDom is a non-control div inside BasicCellGrid's render, so closestTo
		// resolves naturally to BasicCellGrid; pass headerDom directly.
		triggerTap("tap", headerDom);
		assert.notOk(pressed, "press did not fire for header click");

		t.destroy();
	},
);

QUnit.test(
	"press does not fire when the click lands inside the header aggregation",
	async (assert: Assert) => {
		const headerChild = new Text({ text: "HU-001" });
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
		t.addAggregation("header", headerChild);
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		t.attachPress(() => {
			pressed = true;
		});

		const headerChildDom = headerChild.getDomRef() as HTMLElement;
		assert.ok(headerChildDom, "aggregation header child rendered");

		// headerChild is a Text control. closestTo resolves to Text (not
		// BasicCellGrid), so dispatch via tapOnBasicCellGrid to reach BasicCellGrid.ontap with
		// the correct target.
		tapOnBasicCellGrid(t, headerChildDom);
		assert.notOk(pressed, "press did not fire for header aggregation click");

		t.destroy();
	},
);

QUnit.test("press fires on item click with (column, row, item)", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 2, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 2, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload: BasicCellGrid$PressEventParameters | undefined;
	t.attachPress((e) => {
		payload = e.getParameters();
	});

	tapOnBasicCellGrid(t, item.getDomRef() as HTMLElement);
	assert.ok(payload, "press fired");
	assert.strictEqual(payload!.item, item);
	assert.strictEqual(payload!.column, 2);
	assert.strictEqual(payload!.row, 1);

	t.destroy();
});

QUnit.test(
	"press fires on empty-cell click with (column, row, undefined)",
	async (assert: Assert) => {
		const t = new BasicCellGrid({
			columns: 3,
			rows: 2,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: BasicCellGrid$PressEventParameters | undefined;
		t.attachPress((e) => {
			payload = e.getParameters();
		});

		const root = t.getDomRef() as HTMLElement;
		const grid = root.querySelector(".ui5MiscUtilBasicCellGrid__grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();
		// Hit dead-center of cell (2, 1) in a 3x2 grid with 100px cells and 0 gap.
		const style = window.getComputedStyle(grid);
		const padLeft = parseFloat(style.paddingLeft) || 0;
		const padTop = parseFloat(style.paddingTop) || 0;
		const clientX = rect.left + padLeft + 150; // 1.5 cells in
		const clientY = rect.top + padTop + 50; // 0.5 cells in
		// grid is a non-control div inside BasicCellGrid's render, so closestTo
		// resolves to BasicCellGrid; pass it directly with custom coords.
		triggerTap("tap", grid, { clientX, clientY });

		assert.ok(payload, "press fired");
		assert.strictEqual(payload!.column, 2);
		assert.strictEqual(payload!.row, 1);
		assert.strictEqual(payload!.item, undefined);

		t.destroy();
	},
);

QUnit.test(
	"empty-cell press fires on the touch path (coords on wrapper, not on the raw TouchEvent)",
	async (assert: Assert) => {
		const t = new BasicCellGrid({
			columns: 3,
			rows: 2,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: BasicCellGrid$PressEventParameters | undefined;
		t.attachPress((e) => {
			payload = e.getParameters();
		});

		const root = t.getDomRef() as HTMLElement;
		const grid = root.querySelector(".ui5MiscUtilBasicCellGrid__grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();
		const style = window.getComputedStyle(grid);
		const padLeft = parseFloat(style.paddingLeft) || 0;
		const padTop = parseFloat(style.paddingTop) || 0;
		const clientX = rect.left + padLeft + 150;
		const clientY = rect.top + padTop + 50;

		// On a real handheld device, UI5's tap-event normalisation copies
		// clientX/Y onto the wrapper while the underlying TouchEvent carries
		// no client coords (those live on changedTouches[0]). Reading off
		// the wrapper recovers the empty-cell hit; reading off the unwrapped
		// originalEvent silently drops it.
		(t as unknown as { ontap: (event: unknown) => void }).ontap({
			target: grid,
			clientX,
			clientY,
			originalEvent: new Event("touchend"),
		});

		assert.ok(payload, "press fired on touch-path tap");
		assert.strictEqual(payload!.column, 2);
		assert.strictEqual(payload!.row, 1);
		assert.strictEqual(payload!.item, undefined);

		t.destroy();
	},
);

QUnit.test(
	"press is suppressed when a nested control marks the tap event",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		t.attachPress(() => {
			pressed = true;
		});

		// triggerTouchEvent builds a real jQuery.Event (with the setMarked /
		// isMarked tap mark UI5 attaches) and dispatches
		// to the closest control's `ontap`. The oParams map overrides
		// properties on the built event; supplying `isMarked: () => true`
		// models a nested interactive (sap.m.CheckBox, Switch, Slider, ...)
		// having handled the event and called setMarked() in its own ontap.
		tapOnBasicCellGrid(t, item.getDomRef() as HTMLElement, { isMarked: () => true });
		assert.notOk(pressed, "press did not fire when tap event was marked");

		t.destroy();
	},
);

QUnit.test(
	"press on a control nested in an item's content reports that item",
	async (assert: Assert) => {
		const text = new Text({ text: "x" });
		const item = new BasicCellGridItem({
			key: "A",
			column: 2,
			row: 1,
			columnSpan: 2,
			content: [text],
		});
		const t = new BasicCellGrid({ columns: 3, rows: 2, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: BasicCellGrid$PressEventParameters | undefined;
		t.attachPress((e) => {
			payload = e.getParameters();
		});

		tapOnBasicCellGrid(t, text.getDomRef() as HTMLElement);
		assert.ok(payload, "press fired");
		assert.strictEqual(
			payload!.item,
			item,
			"item is the BasicCellGridItem holding the content",
		);
		assert.strictEqual(payload!.column, 2, "column is the item's anchor");
		assert.strictEqual(payload!.row, 1, "row is the item's anchor");

		t.destroy();
	},
);

QUnit.test(
	"a handled tap is marked, so an enclosing BasicCellGrid does not fire a second press",
	async (assert: Assert) => {
		const innerItem = new BasicCellGridItem({ key: "in", column: 1, row: 1 });
		const inner = new BasicCellGrid({ columns: 2, rows: 1, items: [innerItem] });
		const outer = new BasicCellGrid({
			columns: 1,
			rows: 1,
			items: [new BasicCellGridItem({ key: "out", column: 1, row: 1, content: [inner] })],
		});
		outer.placeAt("qunit-fixture");
		await nextUIUpdate();

		let innerPresses = 0;
		let outerPresses = 0;
		inner.attachPress(() => innerPresses++);
		outer.attachPress(() => outerPresses++);

		// UIArea hands the same event object to the inner BasicCellGrid and then to
		// each ancestor control; the mark set by the inner one travels with it.
		// First tap an item, then the empty column 2.
		const itemRect = (innerItem.getDomRef() as HTMLElement).getBoundingClientRect();
		const innerGrid = inner.getDomRef("grid") as HTMLElement;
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
			} as unknown as jQuery.Event;
			inner.ontap(event);
			outer.ontap(event);
		}

		assert.strictEqual(
			innerPresses,
			2,
			"inner BasicCellGrid fired press for the item and the empty cell",
		);
		assert.strictEqual(outerPresses, 0, "outer BasicCellGrid did not fire a second press");

		outer.destroy();
	},
);

QUnit.module("BasicCellGrid a11y + focus");

QUnit.test("roving tabindex; only focused index has tabindex=0", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.strictEqual(
		a.getDomRef()!.getAttribute("tabindex"),
		"0",
		"first item is the roving focus target",
	);
	assert.strictEqual(
		b.getDomRef()!.getAttribute("tabindex"),
		"-1",
		"second item is not the focus target",
	);

	t.destroy();
});

QUnit.test(
	"roving tabindex survives re-render with non-zero focused index",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const c = new BasicCellGridItem({ key: "C", column: 3, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b, c] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		// Move focus to B via DOM .focus(); the focusin listener installed in
		// onAfterRendering updates _focusedItemIndex.
		(b.getDomRef() as HTMLElement).focus();
		await nextUIUpdate();
		const internals = t as unknown as { _focusedItemIndex: number };
		assert.strictEqual(internals._focusedItemIndex, 1, "focused index moved to B");

		// setColumns invalidates; the renderer re-emits tabindex from _focusedItemIndex.
		t.setColumns(4);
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

		t.destroy();
	},
);

QUnit.test("ariaLabelledBy association merges into aria-labelledby", async (assert: Assert) => {
	const label = new Text({ text: "Grid X" });
	label.placeAt("qunit-fixture");
	const t = new BasicCellGrid({ ariaLabelledBy: [label] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	// `ariaLabelledBy` is emitted on the shell (the named region carrying role=region),
	// not the outer flex wrapper.
	const shell = t.getDomRef()!.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
	const val = shell.getAttribute("aria-labelledby") ?? "";
	assert.ok(val.split(/\s+/).includes(label.getId()), "label id included in aria-labelledby");

	t.destroy();
	label.destroy();
});

QUnit.test(
	"_focusedItemIndex resets to 0 when items aggregation empties",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const c = new BasicCellGridItem({ key: "C", column: 3, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b, c] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		// Focus the third item to push the internal index past 0.
		(c.getDomRef() as HTMLElement).focus();
		await nextUIUpdate();
		const internals = t as unknown as { _focusedItemIndex: number };
		assert.ok(internals._focusedItemIndex > 0, "Focused index moved past 0");

		t.removeAllItems();
		await nextUIUpdate();

		assert.strictEqual(
			internals._focusedItemIndex,
			0,
			"Focused index reset to 0 after removeAllItems",
		);

		t.destroy();
	},
);

QUnit.test(
	"onfocusin records the focused cell's index and moves the roving tab stop",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const c = new BasicCellGridItem({ key: "C", column: 3, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b, c] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const focusEvent = new FocusEvent("focusin", { bubbles: true });
		Object.defineProperty(focusEvent, "target", { value: c.getDomRef() });
		t.getDomRef()?.dispatchEvent(focusEvent);

		const internals = t as unknown as { _focusedItemIndex: number };
		assert.strictEqual(internals._focusedItemIndex, 2, "Stored index is the cell's position");
		assert.strictEqual(
			c.getDomRef()!.getAttribute("tabindex"),
			"0",
			"C's cell took the tab stop",
		);
		assert.strictEqual(a.getDomRef()!.getAttribute("tabindex"), "-1", "A gave it up");

		t.destroy();
	},
);

QUnit.test(
	"focus leaving the BasicCellGrid keeps the roving tabindex on the last focused cell",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const c = new BasicCellGridItem({ key: "C", column: 3, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b, c] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();
		a.getDomRef()!.dispatchEvent(
			new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
		);
		assert.strictEqual(document.activeElement, b.getDomRef(), "arrow moved focus to B");

		// Focus leaves the control (e.g. Tab to the next page element).
		(b.getDomRef() as HTMLElement).blur();

		assert.strictEqual(b.getDomRef()!.getAttribute("tabindex"), "0", "B stays the tab stop");
		assert.strictEqual(a.getDomRef()!.getAttribute("tabindex"), "-1", "A is not the tab stop");

		t.destroy();
	},
);

QUnit.test("focus() on the grid lands on the tab-stop cell", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
	const t = new BasicCellGrid({ columns: 2, rows: 1, items: [a, b] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	(b.getDomRef() as HTMLElement).focus();
	(b.getDomRef() as HTMLElement).blur();

	t.focus();

	assert.strictEqual(document.activeElement, b.getDomRef(), "focus() goes to the tab stop");
	assert.strictEqual(
		t.getDomRef()!.getAttribute("tabindex"),
		"-1",
		"the root is never a Tab stop",
	);
	t.destroy();
});

QUnit.module("BasicCellGrid arrow-key navigation");

QUnit.test("ArrowRight moves focus to the next item (span-aware)", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	await nextUIUpdate();

	const ev = new KeyboardEvent("keydown", {
		key: "ArrowRight",
		code: "ArrowRight",
		bubbles: true,
	});
	a.getDomRef()!.dispatchEvent(ev);
	await nextUIUpdate();

	assert.strictEqual(document.activeElement, b.getDomRef(), "focus moved to B");
	t.destroy();
});

QUnit.test("ArrowRight does not move past right edge (no wrap)", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 3, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const ev = new KeyboardEvent("keydown", {
		key: "ArrowRight",
		code: "ArrowRight",
		bubbles: true,
	});
	a.getDomRef()!.dispatchEvent(ev);
	await nextUIUpdate();

	assert.strictEqual(document.activeElement, a.getDomRef(), "focus stayed on A");
	t.destroy();
});

QUnit.test("Home focuses first item in DOM order", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 3, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(b.getDomRef() as HTMLElement).focus();
	const ev = new KeyboardEvent("keydown", { key: "Home", code: "Home", bubbles: true });
	b.getDomRef()!.dispatchEvent(ev);
	await nextUIUpdate();

	assert.strictEqual(document.activeElement, a.getDomRef());
	t.destroy();
});

QUnit.test("End focuses last item in DOM order", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 3, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, b] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const ev = new KeyboardEvent("keydown", { key: "End", code: "End", bubbles: true });
	a.getDomRef()!.dispatchEvent(ev);
	await nextUIUpdate();

	assert.strictEqual(document.activeElement, b.getDomRef());
	t.destroy();
});

QUnit.test("ArrowDown/Up traverse rows", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 1, row: 2 });
	const t = new BasicCellGrid({ columns: 2, rows: 2, items: [a, b] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	a.getDomRef()!.dispatchEvent(
		new KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", bubbles: true }),
	);
	await nextUIUpdate();
	assert.strictEqual(document.activeElement, b.getDomRef(), "down to B");

	b.getDomRef()!.dispatchEvent(
		new KeyboardEvent("keydown", { key: "ArrowUp", code: "ArrowUp", bubbles: true }),
	);
	await nextUIUpdate();
	assert.strictEqual(document.activeElement, a.getDomRef(), "up back to A");

	t.destroy();
});

QUnit.test(
	"keys pressed in a control nested in a cell are left to that control",
	async (assert: Assert) => {
		const input = new Input();
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1, content: [input] });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const t = new BasicCellGrid({ columns: 2, rows: 1, dragDropEnabled: true, items: [a, b] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let fired = 0;
		t.attachPress(() => fired++);
		t.attachDragStart(() => fired++);

		const inputDom = input.getFocusDomRef() as HTMLElement;
		inputDom.focus();
		for (const key of [" ", "ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"]) {
			const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
			inputDom.dispatchEvent(event);
			assert.notOk(event.defaultPrevented, `'${key}' keeps its default action`);
			assert.strictEqual(
				document.activeElement,
				inputDom,
				`'${key}' leaves focus in the input`,
			);
		}
		inputDom.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

		assert.strictEqual(fired, 0, "no press or dragStart fired");
		assert.strictEqual(
			(t as unknown as { _keyboardDragState: unknown })._keyboardDragState,
			undefined,
			"no keyboard drag started",
		);

		t.destroy();
	},
);

QUnit.module("BasicCellGrid drag start");

QUnit.test("a clone owns its drag handlers and preserves consumer configs", (assert) => {
	const consumer = new DragInfo({ groupName: "custom" });
	const source = new BasicCellGrid({ dragDropEnabled: true, dragDropConfig: [consumer] });
	source.onBeforeRendering();
	const originalConfigs = source.getDragDropConfig();
	const clone = source.clone("copy");
	try {
		clone.onBeforeRendering();
		assert.deepEqual(source.getDragDropConfig(), originalConfigs, "source order is unchanged");
		assert.deepEqual(
			clone.getDragDropConfig().map((entry) => entry.getGroupName()),
			["custom", clone.getId(), clone.getId()],
			"only the clone handles its drops",
		);
		clone.setDragDropEnabled(false);
		clone.onBeforeRendering();
		assert.deepEqual(
			clone.getDragDropConfig().map((entry) => entry.getGroupName()),
			["custom"],
		);
	} finally {
		clone.destroy();
		source.destroy();
	}
});

QUnit.test("dragStart fires with (item, sourceColumn, sourceRow)", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 2, row: 3 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload: BasicCellGrid$DragStartEventParameters | undefined;
	t.attachDragStart((e) => {
		payload = e.getParameters();
	});

	const fakeEvent = {
		getParameter(name: string) {
			if (name === "target") return item;
			if (name === "dragSession")
				return {
					setComplexData: () => {},
					getComplexData: () => null,
					setData: () => {},
					getData: () => null,
				};
			if (name === "browserEvent") return { type: "dragstart" };
			return undefined;
		},
		preventDefault() {
			/* no-op */
		},
	};
	(t as unknown as { _onDragStart(e: unknown): void })._onDragStart(fakeEvent);

	assert.ok(payload, "dragStart fired");
	assert.strictEqual(payload!.draggedItem, item);
	assert.strictEqual(payload!.sourceColumn, 2);
	assert.strictEqual(payload!.sourceRow, 3);

	t.destroy();
});

QUnit.test("dragStart preventDefault cancels the drag session", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	t.attachDragStart((e) => {
		e.preventDefault();
	});

	let browserPrevented = false;
	const fakeEvent = {
		getParameter(name: string) {
			if (name === "target") return item;
			if (name === "dragSession")
				return {
					setComplexData: () => {},
					getComplexData: () => null,
					setData: () => {},
					getData: () => null,
				};
			if (name === "browserEvent") return { type: "dragstart" };
			return undefined;
		},
		preventDefault() {
			browserPrevented = true;
		},
	};
	(t as unknown as { _onDragStart(e: unknown): void })._onDragStart(fakeEvent);

	assert.ok(browserPrevented, "event.preventDefault was called on the drag session");
	t.destroy();
});

QUnit.test(
	"a BasicCellGrid does not accept item drags from another BasicCellGrid",
	async (assert: Assert) => {
		const settings = {
			columns: 2,
			rows: 1,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
			dragDropEnabled: true,
		};
		const itemA = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const basicCellGridA = new BasicCellGrid({ ...settings, items: [itemA] });
		const basicCellGridB = new BasicCellGrid({
			...settings,
			items: [new BasicCellGridItem({ key: "B", column: 1, row: 1 })],
		});
		basicCellGridA.placeAt("qunit-fixture");
		basicCellGridB.placeAt("qunit-fixture");
		await nextUIUpdate();

		// Native drag events through UIArea, so sap.ui.core.dnd.DragAndDrop picks
		// the DropInfos that accept the drag.
		const dataTransfer = new DataTransfer();
		const drag = (type: string, target: HTMLElement, column: number) => {
			const rect = target.getBoundingClientRect();
			target.dispatchEvent(
				new DragEvent(type, {
					bubbles: true,
					cancelable: true,
					dataTransfer,
					clientX: rect.left + (column - 0.5) * 100,
					clientY: rect.top + 50,
				}),
			);
		};
		type Internals = { _dropIndicatorState: unknown };
		const gridA = basicCellGridA.getDomRef("grid") as HTMLElement;
		const gridB = basicCellGridB.getDomRef("grid") as HTMLElement;

		drag("dragstart", itemA.getDomRef() as HTMLElement, 1);
		drag("dragenter", gridA, 2);
		drag("dragover", gridA, 2);
		assert.ok(
			(basicCellGridA as unknown as Internals)._dropIndicatorState,
			"the source BasicCellGrid accepts its own item",
		);
		const dndIndicator = document.querySelector<HTMLElement>(".sapUiDnDIndicator");
		const dndRect = dndIndicator?.getBoundingClientRect();
		assert.ok(
			!dndRect || dndRect.width === 0 || dndRect.height === 0,
			"framework .sapUiDnDIndicator overlay is suppressed so it never occludes cells",
		);

		drag("dragenter", gridB, 2);
		drag("dragover", gridB, 2);
		assert.strictEqual(
			(basicCellGridB as unknown as Internals)._dropIndicatorState,
			undefined,
			"the other BasicCellGrid does not handle the drag",
		);

		// Re-entering the source grid within the same drag session still suppresses .sapUiDnDIndicator.
		drag("dragenter", gridA, 2);
		drag("dragover", gridA, 2);
		const reentryRect = document
			.querySelector<HTMLElement>(".sapUiDnDIndicator")
			?.getBoundingClientRect();
		assert.ok(
			!reentryRect || reentryRect.width === 0 || reentryRect.height === 0,
			"framework .sapUiDnDIndicator stays suppressed after drag-out and re-enter",
		);

		drag("dragend", itemA.getDomRef() as HTMLElement, 1);
		basicCellGridA.destroy();
		basicCellGridB.destroy();
	},
);

QUnit.module("BasicCellGrid drop indicator");

QUnit.test(
	"_updateDropIndicator with 'Move' paints --valid modifier on the indicator DOM",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(
			t as unknown as {
				_updateDropIndicator(
					a: DropAction,
					c: number,
					r: number,
					occ: BasicCellGridItem[],
					draggedItem: BasicCellGridItem,
				): void;
			}
		)._updateDropIndicator("Move", 2, 2, [], item);

		const root = t.getDomRef()!;
		const indicator = root.querySelector(
			".ui5MiscUtilBasicCellGridDropIndicator",
		) as HTMLElement | null;
		assert.ok(indicator, "indicator DOM created");
		assert.ok(indicator!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--valid"));
		assert.notOk(indicator!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--swap"));
		assert.notOk(
			indicator!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--blocked"),
		);
		t.destroy();
	},
);

QUnit.test("_updateDropIndicator repositioning swaps modifier class", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const api = t as unknown as {
		_updateDropIndicator(
			a: DropAction,
			c: number,
			r: number,
			occ: BasicCellGridItem[],
			draggedItem: BasicCellGridItem,
		): void;
	};

	api._updateDropIndicator("Move", 2, 2, [], item);
	api._updateDropIndicator("Swap", 3, 2, [], item);

	const indicator = t
		.getDomRef()!
		.querySelector(".ui5MiscUtilBasicCellGridDropIndicator") as HTMLElement | null;
	assert.ok(indicator!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--swap"));
	assert.notOk(indicator!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--valid"));
	assert.notOk(indicator!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--blocked"));
	t.destroy();
});

QUnit.test("_clearDropIndicator hides the renderer-emitted indicator", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const api = t as unknown as {
		_updateDropIndicator(
			a: DropAction,
			c: number,
			r: number,
			occ: BasicCellGridItem[],
			draggedItem: BasicCellGridItem,
		): void;
		_clearDropIndicator(): void;
	};
	const indicator = t.getDomRef("dropIndicator") as HTMLElement;
	assert.ok(indicator, "renderer emits the drop-indicator element");
	assert.ok(
		indicator.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--hidden"),
		"indicator starts hidden via --hidden class",
	);

	api._updateDropIndicator("Move", 2, 2, [], item);
	assert.notOk(
		indicator.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--hidden"),
		"--hidden cleared after _updateDropIndicator",
	);
	assert.ok(indicator.style.gridColumn, "grid-column inline style applied");

	api._clearDropIndicator();
	assert.ok(
		indicator.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--hidden"),
		"--hidden re-applied after _clearDropIndicator",
	);
	assert.strictEqual(indicator.style.gridColumn, "", "grid-column inline style cleared");
	assert.strictEqual(indicator.textContent, "", "text content cleared");
	t.destroy();
});

QUnit.test(
	"indicator and announcement texts come from the bundle Lib returns now (no instance cache)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const announced: string[] = [];
		this.stub(InvisibleMessage, "getInstance").returns({
			announce: (text: string) => announced.push(text),
		} as unknown as InvisibleMessage);
		const bundleFor = this.stub(Lib, "getResourceBundleFor");
		bundleFor.returns({ getText: () => "A" } as unknown as ResourceBundle);

		const api = t as unknown as {
			_updateDropIndicator(
				a: DropAction,
				c: number,
				r: number,
				occ: BasicCellGridItem[],
				draggedItem: BasicCellGridItem,
			): void;
		};
		const indicator = t.getDomRef("dropIndicator") as HTMLElement;
		api._updateDropIndicator("Move", 2, 2, [], item);
		assert.strictEqual(indicator.textContent, "A", "indicator text from the first bundle");
		assert.strictEqual(announced.at(-1), "A", "announcement from the first bundle");

		// A locale change makes Lib return the bundle for the new locale.
		bundleFor.returns({ getText: () => "B" } as unknown as ResourceBundle);
		api._updateDropIndicator("Move", 3, 2, [], item);
		assert.strictEqual(indicator.textContent, "B", "indicator text from the current bundle");
		assert.strictEqual(announced.at(-1), "B", "announcement from the current bundle");

		t.destroy();
	},
);

QUnit.test(
	"dropFilter is invoked with (draggedItem, column, row, occupyingItems)",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const calls: {
			dragged: BasicCellGridItem;
			col: number;
			row: number;
			occupyingItems: BasicCellGridItem[];
		}[] = [];
		const t = new BasicCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [a, b],
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
			dropFilter: (
				dragged: BasicCellGridItem,
				col: number,
				row: number,
				occupyingItems: BasicCellGridItem[],
			) => {
				calls.push({ dragged, col, row, occupyingItems });
				return true;
			},
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const fakeGeom = (
			t as unknown as {
				_readGridGeometry(): {
					columnTracks: number[];
					rowTracks: number[];
					columnGap: number;
					rowGap: number;
					insetLeft: number;
					insetTop: number;
				};
			}
		)._readGridGeometry();

		const fakeSession = makeFakeSession();
		fakeSession.setComplexData("basicCellGridDragged", a);
		fakeSession.setComplexData("basicCellGridGeometry", fakeGeom);
		fakeSession.setComplexData("basicCellGridStartPos", { column: 1, row: 1 });

		// Drag A over B: target col=2 is occupied by B.
		const root = t.getDomRef() as HTMLElement;
		const grid = root.querySelector(".ui5MiscUtilBasicCellGrid__grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();
		const fakeEvent = {
			getParameter(name: string) {
				if (name === "dragSession") return fakeSession;
				if (name === "browserEvent")
					return {
						clientX: rect.left + fakeGeom.insetLeft + 150,
						clientY: rect.top + fakeGeom.insetTop + 50,
					};
				return undefined;
			},
		};
		(t as unknown as { _onDragOver(e: unknown): void })._onDragOver(fakeEvent);

		assert.strictEqual(calls.length, 1, "dropFilter invoked once");
		assert.strictEqual(calls[0].dragged, a, "First arg is the dragged item");
		assert.strictEqual(calls[0].col, 2, "Second arg is the target column");
		assert.strictEqual(calls[0].row, 1, "Third arg is the target row");
		assert.deepEqual(
			calls[0].occupyingItems.map((it) => it.getKey()),
			["B"],
			"Fourth arg lists the items the drop would land on",
		);

		t.destroy();
	},
);

QUnit.test("dropFilter returning false forces action='Blocked'", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [item],
		cellWidth: "100px",
		cellHeight: "100px",
		gap: "0px",
		dropFilter: (_dragged: BasicCellGridItem, col: number, _row: number) => col !== 2,
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	// Simulate _onDragOver at col=2 where the filter vetoes the drop.
	// item is at col=1; drag with no offset means targetCol = dropPos.column.
	// startPos matches item position so offset is (0,0).
	const fakeGeom = (
		t as unknown as {
			_readGridGeometry(): {
				columnTracks: number[];
				rowTracks: number[];
				columnGap: number;
				rowGap: number;
				insetLeft: number;
				insetTop: number;
			};
		}
	)._readGridGeometry();

	const fakeSession = makeFakeSession();
	fakeSession.setComplexData("basicCellGridDragged", item);
	fakeSession.setComplexData("basicCellGridGeometry", fakeGeom);
	fakeSession.setComplexData("basicCellGridStartPos", { column: 1, row: 1 });

	// Position cursor at col=2: past first track (100px) + no gap.
	const root = t.getDomRef() as HTMLElement;
	const grid = root.querySelector(".ui5MiscUtilBasicCellGrid__grid") as HTMLElement;
	const rect = grid.getBoundingClientRect();
	const clientX = rect.left + fakeGeom.insetLeft + 150; // center of col=2 (100 + 50)
	const clientY = rect.top + fakeGeom.insetTop + 50; // center of row=1

	const fakeEvent = {
		getParameter(name: string) {
			if (name === "dragSession") return fakeSession;
			if (name === "browserEvent") return { clientX, clientY };
			return undefined;
		},
	};
	(t as unknown as { _onDragOver(e: unknown): void })._onDragOver(fakeEvent);

	const state = (t as unknown as { _dropIndicatorState: { action: string } | undefined })
		._dropIndicatorState;
	assert.strictEqual(state?.action, "Blocked", "filter vetoes col=2 via _onDragOver");

	t.destroy();
});

QUnit.module("BasicCellGrid drop execution");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface FakeSession {
	_data: Record<string, unknown>;
	getComplexData(k: string): unknown;
	setComplexData(k: string, v: unknown): void;
}

function makeFakeSession(): FakeSession {
	return {
		_data: {},
		getComplexData(k: string) {
			return this._data[k] ?? null;
		},
		setComplexData(k: string, v: unknown) {
			this._data[k] = v;
		},
	};
}

/**
 * Simulate a drop by setting up _dropIndicatorState and calling _onDrop
 * with a minimal fake DropInfo event. The caller is responsible for having
 * already placed and rendered the control.
 */
function simulateDrop(
	t: BasicCellGrid,
	draggedItem: BasicCellGridItem,
	targetCol: number,
	targetRow: number,
	occupyingItems: BasicCellGridItem[] = [],
	action: DropAction = "Move",
): void {
	// Prime the drop indicator state (normally set by _onDragOver)
	(
		t as unknown as {
			_dropIndicatorState: {
				action: DropAction;
				targetColumn: number;
				targetRow: number;
				occupyingItems: BasicCellGridItem[];
			};
		}
	)._dropIndicatorState = {
		action,
		targetColumn: targetCol,
		targetRow: targetRow,
		occupyingItems,
	};

	const session = makeFakeSession();
	session.setComplexData("basicCellGridDragged", draggedItem);

	const fakeEvent = {
		getParameter(name: string) {
			if (name === "dragSession") return session;
			if (name === "browserEvent") return { type: "drop" };
			return undefined;
		},
	};

	(t as unknown as { _onDrop(e: unknown): void })._onDrop(fakeEvent);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

QUnit.test("drop 'Move' mutates item position (auto-commit)", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	simulateDrop(t, item, 2, 3);

	assert.strictEqual(item.getColumn(), 2, "column updated");
	assert.strictEqual(item.getRow(), 3, "row updated");

	t.destroy();
});

QUnit.test("drop 'Swap' exchanges positions of dragged and occupant", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [a, b],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	simulateDrop(t, a, 2, 1, [b], "Swap");

	assert.strictEqual(a.getColumn(), 2, "A moved to col 2");
	assert.strictEqual(a.getRow(), 1, "A stayed at row 1");
	assert.strictEqual(b.getColumn(), 1, "B swapped to col 1");
	assert.strictEqual(b.getRow(), 1, "B stayed at row 1");

	t.destroy();
});

QUnit.test("dropRequested preventDefault skips the commit", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	t.attachDropRequested((e) => {
		e.preventDefault();
	});

	simulateDrop(t, item, 2, 2);

	assert.strictEqual(item.getColumn(), 1, "column unchanged after veto");
	assert.strictEqual(item.getRow(), 1, "row unchanged after veto");

	t.destroy();
});

QUnit.test(
	"drop event fires with result.success=false when action='Blocked'",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const blocker = new BasicCellGridItem({ key: "B", column: 2, row: 2 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: false,
			items: [item, blocker],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dropPayload: BasicCellGrid$DropEventParameters | undefined;
		t.attachDrop((e) => {
			dropPayload = e.getParameters();
		});

		simulateDrop(t, item, 2, 2, [blocker], "Blocked");

		assert.ok(dropPayload, "drop fired");
		assert.strictEqual(dropPayload?.action, "Blocked", "drop event carries action='Blocked'");
		assert.strictEqual(dropPayload?.result?.success, false, "result.success is false");
		assert.strictEqual(dropPayload?.result?.reason, "Blocked", "result.reason is Blocked");

		t.destroy();
	},
);

QUnit.test(
	"drop event payload includes sourceColumn, sourceRow, targetColumn, targetRow, occupyingItems",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [a, b],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dropPayload: BasicCellGrid$DropEventParameters | undefined;
		t.attachDrop((e) => {
			dropPayload = e.getParameters();
		});

		simulateDrop(t, a, 2, 1, [b], "Swap");

		assert.ok(dropPayload, "drop fired");
		assert.strictEqual(dropPayload!.sourceColumn, 1, "sourceColumn");
		assert.strictEqual(dropPayload!.sourceRow, 1, "sourceRow");
		assert.strictEqual(dropPayload!.targetColumn, 2, "targetColumn");
		assert.strictEqual(dropPayload!.targetRow, 1, "targetRow");
		assert.deepEqual(dropPayload!.occupyingItems, [b], "occupyingItems");

		t.destroy();
	},
);

QUnit.module("BasicCellGrid - autoUpdate");

// The reason the toggle exists: against a service whose entity sets are
// read-only, positions move through a function import, so the control must
// be able to report the drop without writing the bound model.
QUnit.test("false leaves a move uncommitted", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		autoUpdate: false,
		items: [item],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	let dropped: BasicCellGrid$DropEventParameters | undefined;
	t.attachDrop((event) => {
		dropped = event.getParameters();
	});

	simulateDrop(t, item, 2, 3);

	assert.ok(dropped, "drop still fires");
	assert.strictEqual(dropped!.targetColumn, 2, "and still reports the destination");
	assert.strictEqual(item.getColumn(), 1, "column untouched");
	assert.strictEqual(item.getRow(), 1, "row untouched");
	t.destroy();
});

QUnit.test("false leaves a swap uncommitted on both items", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		autoUpdate: false,
		items: [a, b],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	simulateDrop(t, a, 2, 1, [b], "Swap");

	assert.strictEqual(a.getColumn(), 1, "Dragged item untouched");
	assert.strictEqual(b.getColumn(), 2, "Displaced occupant untouched");
	t.destroy();
});

// The `true` side needs no case of its own: it is the property default, so
// "drop 'Swap' exchanges positions of dragged and occupant" above already
// runs this exact geometry through the committing path.

QUnit.module("BasicCellGrid - visible");

QUnit.test("an invisible item is absent from the grid", async (assert: Assert) => {
	const placed = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	// Binds the same cell as `placed`, because validateProperty turned its
	// null position into the property default.
	const unplaced = new BasicCellGridItem({ key: "B", column: 1, row: 1, visible: false });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [placed, unplaced],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.strictEqual(unplaced.getDomRef(), null, "Not rendered");
	assert.ok(placed.getDomRef(), "The visible item sharing its cell still renders");
	const cells = (t.getDomRef() as HTMLElement).querySelectorAll(".ui5MiscUtilBasicCellGridCell");
	assert.strictEqual(cells.length, 1, "Only the visible item takes a cell");
	assert.strictEqual(
		(placed.getDomRef() as HTMLElement).getAttribute("aria-setsize"),
		"1",
		"setsize counts only the rendered items",
	);
	t.destroy();
});

QUnit.test("arrow navigation steps over an invisible item", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const gap = new BasicCellGridItem({ key: "GAP", column: 2, row: 1, visible: false });
	const c = new BasicCellGridItem({ key: "C", column: 3, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 1, items: [a, gap, c] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	a.getDomRef()!.dispatchEvent(
		new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
	);

	assert.strictEqual(
		document.activeElement,
		c.getDomRef(),
		"One ArrowRight lands on C, so the absent cell never took a turn",
	);
	t.destroy();
});

QUnit.test("an invisible item is not a drop occupant", async (assert: Assert) => {
	const dragged = new BasicCellGridItem({ key: "A", column: 3, row: 3 });
	const unplaced = new BasicCellGridItem({ key: "B", column: 1, row: 1, visible: false });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [dragged, unplaced],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	simulateDrop(t, dragged, 1, 1);

	assert.strictEqual(dragged.getColumn(), 1, "Drop onto the absent item's cell commits");
	assert.strictEqual(dragged.getRow(), 1, "Row committed too");
	t.destroy();
});

QUnit.module("BasicCellGrid swap admissibility (multi-span)");

QUnit.test(
	"a strict swap must cover the source anchor even when the dragged item is wide",
	(assert) => {
		const wide = new BasicCellGridItem({ column: 1, row: 1, columnSpan: 2 });
		const small = new BasicCellGridItem({ column: 3, row: 1 });
		const grid = new BasicCellGrid({
			columns: 3,
			rows: 1,
			dropSwapEnabled: true,
			items: [wide, small],
		});
		const api = grid as unknown as ResolveApi;
		assert.strictEqual(api._resolveDropAction(wide, 2, 1).action, "Swap", "column 1 is free");
		small.setColumn(1);
		wide.setColumn(2);
		assert.strictEqual(
			api._resolveDropAction(wide, 1, 1).action,
			"Blocked",
			"column 2 stays occupied",
		);
		grid.destroy();
	},
);

// The occupant of a swap need NOT be anchored at the dragged's source cell.
// A shifted anchor is valid as long as the occupant's resulting footprint
// CONTAINS the dragged's source cell and stays within grid bounds.

type ResolveResult = {
	action: DropAction;
	swapPos?: { column: number; row: number };
};
type ResolveApi = {
	_resolveDropAction(
		draggedItem: BasicCellGridItem,
		targetCol: number,
		targetRow: number,
	): ResolveResult;
};

QUnit.test("swap 1x1 onto TOP of 1x2 occupant (shifted anchor required)", (assert: Assert) => {
	// Tall occupant (col 3, rows 1-2). Small dragged at (col 3, row 3).
	// User targets (3, 1); dragged goes there, occupant must relocate into
	// (3, 2-3), a shifted anchor that still contains the source cell (3, 3).
	const tall = new BasicCellGridItem({ key: "T", column: 3, row: 1, rowSpan: 2 });
	const small = new BasicCellGridItem({ key: "S", column: 3, row: 3 });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dropSwapEnabled: true,
		items: [tall, small],
	});

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(small, 3, 1);
	assert.strictEqual(resolved.action, "Swap", "resolves to swap");
	assert.deepEqual(
		resolved.swapPos,
		{ column: 3, row: 2 },
		"occupant shifts down to contain source",
	);

	t.destroy();
});

QUnit.test("swap 1x1 onto BOTTOM of 1x2 occupant (literal anchor-swap)", (assert: Assert) => {
	// Inverse of the above. Dragged at (col 3, row 1). Occupant at (col 3, rows 2-3).
	// User targets (3, 3); literal anchor-swap works: occupant moves to (3, 1-2).
	const tall = new BasicCellGridItem({ key: "T", column: 3, row: 2, rowSpan: 2 });
	const small = new BasicCellGridItem({ key: "S", column: 3, row: 1 });
	const t = new BasicCellGrid({
		columns: 3,
		rows: 3,
		dropSwapEnabled: true,
		items: [tall, small],
	});

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(small, 3, 3);
	assert.strictEqual(resolved.action, "Swap");
	assert.deepEqual(resolved.swapPos, { column: 3, row: 1 }, "occupant takes source anchor");

	t.destroy();
});

QUnit.test("swap 1x1 onto LEFT of 2x1 occupant (horizontal shifted anchor)", (assert: Assert) => {
	// Wide occupant (cols 2-3, row 1), 4-column grid. Small dragged at (col 4, row 1).
	// User targets (2, 1); dragged goes there, occupant must relocate into
	// (cols 3-4) to contain source col 4 without overlapping dragged at col 2.
	const wide = new BasicCellGridItem({ key: "W", column: 2, row: 1, columnSpan: 2 });
	const small = new BasicCellGridItem({ key: "S", column: 4, row: 1 });
	const t = new BasicCellGrid({
		columns: 4,
		rows: 1,
		dropSwapEnabled: true,
		items: [wide, small],
	});

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(small, 2, 1);
	assert.strictEqual(resolved.action, "Swap");
	assert.deepEqual(
		resolved.swapPos,
		{ column: 3, row: 1 },
		"occupant shifts right to contain source",
	);

	t.destroy();
});

QUnit.test("same-span swap: literal anchor-swap returns source as swapPos", (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 1, dropSwapEnabled: true, items: [a, b] });

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(a, 2, 1);
	assert.strictEqual(resolved.action, "Swap");
	assert.deepEqual(resolved.swapPos, { column: 1, row: 1 }, "1x1↔1x1 uses literal anchor");

	t.destroy();
});

QUnit.test(
	"swap 1x1 onto right cell of 2x1 occupant (occupant shifts to row above)",
	(assert: Assert) => {
		const wide = new BasicCellGridItem({ key: "W2", column: 1, row: 2, columnSpan: 2 });
		const mid = new BasicCellGridItem({ key: "M", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 2,
			rows: 2,
			dropSwapEnabled: true,
			items: [wide, mid],
		});
		// Drag mid (1x1) onto wide's right cell (2, 2). Wide must relocate to
		// an anchor such that its 2x1 footprint contains (1, 1) (source).
		// Only (1, 1) qualifies; fits (2x1 in row 1 is fine). SHOULD swap.
		const resolved = (t as unknown as ResolveApi)._resolveDropAction(mid, 2, 2);
		assert.strictEqual(resolved.action, "Swap", "2x1 occupant swaps via row-1 anchor");
		assert.deepEqual(resolved.swapPos, { column: 1, row: 1 });
		t.destroy();
	},
);

QUnit.test(
	"swap blocked when occupant cannot fit any anchor containing source",
	(assert: Assert) => {
		// True block: occupant has no valid anchor because moving it to any
		// anchor containing the source cell would collide with OTHER items.
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const c = new BasicCellGridItem({ key: "C", column: 3, row: 1, columnSpan: 2 });
		// 4-col grid. c is 2x1 at cols 3-4. a at col 1. Drag a onto col 4 (c's
		// right cell). c must relocate such that its 2x1 footprint contains (1, 1).
		// Candidate anchors: col 1 (footprint 1-2). b blocks col 2. So no fit.
		const t = new BasicCellGrid({
			columns: 4,
			rows: 1,
			dropSwapEnabled: true,
			items: [a, b, c],
		});
		const resolved = (t as unknown as ResolveApi)._resolveDropAction(a, 4, 1);
		assert.strictEqual(
			resolved.action,
			"Blocked",
			"occupant cannot fit; collision with other item",
		);
		t.destroy();
	},
);

QUnit.module("BasicCellGrid keyboard drag");

QUnit.test(
	"Space pickup sets _keyboardDragState and adds --keyboardDragging class",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			_keyboardDragState?: unknown;
		};
		api.onsapspace(keydownOn(a, " "));

		assert.ok(api._keyboardDragState, "state set");
		assert.ok(
			a.getDomRef()!.classList.contains("ui5MiscUtilBasicCellGridCell--keyboardDragging"),
			"--keyboardDragging class added",
		);
		t.destroy();
	},
);

QUnit.test(
	"a re-render during a keyboard drag keeps the pickup class and the drop indicator",
	async (assert: Assert) => {
		// Any item property change invalidates the grid while the user is mid-drag.
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();
		(t as unknown as { onsapspace(e: KeyboardEvent): void }).onsapspace(keydownOn(a, " "));
		t.invalidate();
		await nextUIUpdate();

		assert.ok(
			a.getDomRef()!.classList.contains("ui5MiscUtilBasicCellGridCell--keyboardDragging"),
			"--keyboardDragging class survives the re-render",
		);
		const indicator = t.getDomRef("dropIndicator") as HTMLElement;
		assert.notOk(
			indicator.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--hidden"),
			"drop indicator is still shown",
		);
		t.destroy();
	},
);

QUnit.test(
	"Space pickup does not announce INDICATOR_MOVE at the pickup cell",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();
		const announced: string[] = [];
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			_announce(key: string, ...args: unknown[]): void;
		};
		api._announce = (key: string) => {
			announced.push(key);
		};
		api.onsapspace(keydownOn(a, " "));

		assert.deepEqual(announced, ["BASICCELLGRID_A11Y_PICKED_UP"], "only PICKED_UP announced");
		t.destroy();
	},
);

QUnit.test("Space pickup fires dragStart (preventable)", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();

	let startFired = false;
	t.attachDragStart(() => {
		startFired = true;
	});
	(t as unknown as { onsapspace(e: KeyboardEvent): void }).onsapspace(keydownOn(a, " "));
	assert.ok(startFired, "dragStart fired");
	t.destroy();

	// Preventable variant:
	const b = new BasicCellGridItem({ key: "B", column: 1, row: 1 });
	const t2 = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [b] });
	t2.placeAt("qunit-fixture");
	await nextUIUpdate();
	(b.getDomRef() as HTMLElement).focus();
	t2.attachDragStart((e) => e.preventDefault());
	(
		t2 as unknown as { onsapspace(e: KeyboardEvent): void; _keyboardDragState?: unknown }
	).onsapspace(keydownOn(b, " "));
	assert.notOk(
		(t2 as unknown as { _keyboardDragState?: unknown })._keyboardDragState,
		"state NOT set when prevented",
	);
	t2.destroy();
});

QUnit.test("Arrow during keyboard drag moves indicator, not focus", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as {
		onsapspace(e: KeyboardEvent): void;
		onsapright(e: KeyboardEvent): void;
		_keyboardDragState: { indicatorColumn: number; indicatorRow: number } | undefined;
	};
	api.onsapspace(keydownOn(a, " "));
	const initial = api._keyboardDragState!.indicatorColumn;
	api.onsapright(keydownOn(a, "ArrowRight"));
	assert.strictEqual(
		api._keyboardDragState!.indicatorColumn,
		initial + 1,
		"indicator moved right",
	);
	assert.strictEqual(document.activeElement, a.getDomRef(), "focus stayed on source");
	t.destroy();
});

QUnit.test("Space commits keyboard drag → item position updates", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as {
		onsapspace(e: KeyboardEvent): void;
		onsapright(e: KeyboardEvent): void;
		_keyboardDragState: unknown;
	};
	api.onsapspace(keydownOn(a, " "));
	api.onsapright(keydownOn(a, "ArrowRight"));
	api.onsapspace(keydownOn(a, " "));

	assert.strictEqual(a.getColumn(), 2, "column updated to 2");
	assert.strictEqual(api._keyboardDragState, undefined, "state cleared after drop");
	assert.notOk(
		a.getDomRef()!.classList.contains("ui5MiscUtilBasicCellGridCell--keyboardDragging"),
		"--keyboardDragging class removed",
	);
	t.destroy();
});

QUnit.test(
	"Escape cancels keyboard drag, no position change, no drop event",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			onsapright(e: KeyboardEvent): void;
			onsapescape(e: KeyboardEvent): void;
			_keyboardDragState: unknown;
		};
		api.onsapspace(keydownOn(a, " "));
		api.onsapright(keydownOn(a, "ArrowRight"));

		let dropFired = false;
		let endFired = false;
		t.attachDrop(() => {
			dropFired = true;
		});
		t.attachDragEnd(() => {
			endFired = true;
		});

		api.onsapescape(new KeyboardEvent("keydown", { key: "Escape", code: "Escape" }));

		assert.strictEqual(a.getColumn(), 1, "position unchanged");
		assert.strictEqual(api._keyboardDragState, undefined, "state cleared");
		assert.notOk(dropFired, "drop NOT fired on escape");
		assert.ok(endFired, "dragEnd fired");
		t.destroy();
	},
);

QUnit.test("focusout beyond root cancels active keyboard drag", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as {
		onsapspace(e: KeyboardEvent): void;
		_keyboardDragState: unknown;
	};
	api.onsapspace(keydownOn(a, " "));
	assert.ok(api._keyboardDragState, "state set after pickup");

	// Simulate focusout to a target outside the root:
	const outside = document.createElement("button");
	document.getElementById("qunit-fixture")!.appendChild(outside);
	outside.focus();
	const ev = new FocusEvent("focusout", { bubbles: true, relatedTarget: outside });
	t.getDomRef()!.dispatchEvent(ev);

	assert.strictEqual(api._keyboardDragState, undefined, "state cleared after focusout");
	assert.strictEqual(document.activeElement, outside, "focus stays where the user tabbed to");
	t.destroy();
});

QUnit.test(
	"Escape cancelling a keyboard drag does not close an enclosing Dialog",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		const dialog = new Dialog({ content: [t] });
		try {
			await new Promise<void>((resolve) => {
				dialog.attachEventOnce("afterOpen", () => resolve());
				dialog.open();
			});
			let closing = 0;
			dialog.attachBeforeClose(() => closing++);
			const aDom = a.getDomRef() as HTMLElement;
			aDom.focus();
			aDom.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
			aDom.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
			await nextUIUpdate();

			assert.strictEqual(
				(t as unknown as { _keyboardDragState: unknown })._keyboardDragState,
				undefined,
				"drag cancelled",
			);
			assert.strictEqual(closing, 0, "dialog not closed");
			assert.strictEqual(document.activeElement, aDom, "Escape refocuses the dragged cell");
		} finally {
			// A modal left open would block every later test.
			dialog.destroy();
		}
	},
);

QUnit.test(
	"re-render mid-drag: renderer-owned indicator survives and is repainted silently",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const indicatorId = `${t.getId()}-dropIndicator`;
		assert.ok(
			document.getElementById(indicatorId),
			"renderer emits the drop indicator element by id at first render",
		);

		(a.getDomRef() as HTMLElement).focus();
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			_dropIndicatorState: unknown;
			_keyboardDragState: unknown;
		};
		api.onsapspace(keydownOn(a, " "));

		const indicatorBefore = document.getElementById(indicatorId);
		assert.ok(indicatorBefore, "indicator element present after pickup");
		assert.notOk(
			indicatorBefore!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--hidden"),
			"indicator visible (--hidden cleared) after pickup",
		);
		assert.ok(api._dropIndicatorState, "indicator state populated after pickup");

		// Force a re-render mid-drag. The renderer re-emits the indicator hidden, so
		// onAfterRendering repaints it at the drag's current cell without announcing again.
		const announce = sinon.spy(t as unknown as { _announce(key: string): void }, "_announce");
		t.invalidate();
		await nextUIUpdate();

		const indicatorAfter = document.getElementById(indicatorId);
		assert.ok(indicatorAfter, "renderer-emitted indicator element present after re-render");
		assert.notOk(
			indicatorAfter!.classList.contains("ui5MiscUtilBasicCellGridDropIndicator--hidden"),
			"indicator repainted after the re-render",
		);
		assert.ok(api._dropIndicatorState, "indicator state repopulated");
		assert.strictEqual(announce.callCount, 0, "the repaint stays silent");
		announce.restore();
		t.destroy();
	},
);

QUnit.test(
	"renderer emits all named sub-elements with control-relative ids",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({
			title: "MyBasicCellGrid",
			columns: 3,
			rows: 3,
			showDebugGrid: true,
			dragDropEnabled: true,
			items: [a],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const id = t.getId();
		assert.ok(document.getElementById(id), "root id");
		assert.ok(document.getElementById(`${id}-header`), "header id");
		assert.ok(document.getElementById(`${id}-shell`), "shell id");
		assert.ok(document.getElementById(`${id}-grid`), "grid id");
		assert.ok(document.getElementById(`${id}-debugGrid`), "debugGrid id");
		assert.ok(document.getElementById(`${id}-indicatorOverlay`), "indicatorOverlay id");
		assert.ok(document.getElementById(`${id}-dropIndicator`), "dropIndicator id");
		t.destroy();
	},
);

QUnit.test(
	"keyboard drag/drop firings: browserEvent is the originating KeyboardEvent",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();

		const captured: Record<string, unknown> = {};
		t.attachDragStart((e) => {
			captured.dragStart = e.getParameter("browserEvent");
		});
		t.attachDropRequested((e) => {
			captured.dropRequested = e.getParameter("browserEvent");
		});
		t.attachDrop((e) => {
			captured.drop = e.getParameter("browserEvent");
		});
		t.attachDragEnd((e) => {
			captured.dragEnd = e.getParameter("browserEvent");
		});

		// Pickup -> arrow -> drop, full keyboard lifecycle. Pass jQuery.Event-
		// shaped objects whose `originalEvent` is a real KeyboardEvent so the
		// control's `event.originalEvent as KeyboardEvent` extraction lands on
		// the same object the consumer asserts on.
		const apiHandlers = t as unknown as {
			onsapspace(e: jQuery.Event): void;
			onsapright(e: jQuery.Event): void;
		};
		const pickupKey = new KeyboardEvent("keydown", { key: " ", code: "Space" });
		const arrowKey = new KeyboardEvent("keydown", {
			key: "ArrowRight",
			code: "ArrowRight",
		});
		const dropKey = new KeyboardEvent("keydown", { key: " ", code: "Space" });
		apiHandlers.onsapspace({
			target: a.getDomRef(),
			originalEvent: pickupKey,
			preventDefault: () => {},
		} as unknown as jQuery.Event);
		apiHandlers.onsapright({
			target: a.getDomRef(),
			originalEvent: arrowKey,
			preventDefault: () => {},
		} as unknown as jQuery.Event);
		apiHandlers.onsapspace({
			target: a.getDomRef(),
			originalEvent: dropKey,
			preventDefault: () => {},
		} as unknown as jQuery.Event);

		assert.strictEqual(captured.dragStart, pickupKey, "dragStart browserEvent === pickup key");
		assert.strictEqual(
			captured.dropRequested,
			dropKey,
			"dropRequested browserEvent === drop key",
		);
		assert.strictEqual(captured.drop, dropKey, "drop browserEvent === drop key");
		assert.strictEqual(captured.dragEnd, dropKey, "dragEnd browserEvent === drop key");
		t.destroy();
	},
);

QUnit.test(
	"escape-cancel firing path: browserEvent is the Escape KeyboardEvent",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();

		const apiHandlers = t as unknown as {
			onsapspace(e: jQuery.Event): void;
			onsapescape(e: jQuery.Event): void;
		};
		// Pickup, then ESC to cancel.
		apiHandlers.onsapspace({
			target: a.getDomRef(),
			originalEvent: new KeyboardEvent("keydown", { key: " ", code: "Space" }),
			preventDefault: () => {},
		} as unknown as jQuery.Event);

		let endBrowserEvent: unknown = "unset";
		t.attachDragEnd((e) => {
			endBrowserEvent = e.getParameter("browserEvent");
		});

		const escapeKey = new KeyboardEvent("keydown", { key: "Escape", code: "Escape" });
		apiHandlers.onsapescape({
			originalEvent: escapeKey,
			preventDefault: () => {},
			stopPropagation: () => {},
		} as unknown as jQuery.Event);

		assert.strictEqual(
			endBrowserEvent,
			escapeKey,
			"dragEnd browserEvent is the Escape KeyboardEvent",
		);
		t.destroy();
	},
);

QUnit.test(
	"keyboard drop after a re-render mid-drag still places the swap occupant",
	async (assert: Assert) => {
		// T (col 3, rows 1-2) and S (col 3, row 3). Dropping S on (3, 1)
		// swaps with T shifted to rows 2-3, so T still covers S's source cell.
		const tall = new BasicCellGridItem({ key: "T", column: 3, row: 1, rowSpan: 2 });
		const small = new BasicCellGridItem({ key: "S", column: 3, row: 3 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [tall, small],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(small.getDomRef() as HTMLElement).focus();
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			onsapup(e: KeyboardEvent): void;
			_keyboardDragState: unknown;
		};
		api.onsapspace(keydownOn(small, " "));
		api.onsapup(keydownOn(small, "ArrowUp"));
		api.onsapup(keydownOn(small, "ArrowUp"));

		// An item property change re-renders the BasicCellGrid while the drag is active.
		tall.setTitle("x");
		await nextUIUpdate();
		assert.ok(api._keyboardDragState, "keyboard drag survives the re-render");

		api.onsapspace(keydownOn(small, " "));
		assert.strictEqual(small.getRow(), 1, "S dropped on row 1");
		assert.strictEqual(tall.getRow(), 2, "T moved to rows 2-3, inside the 3-row grid");

		t.destroy();
	},
);

QUnit.test(
	"dropFilter applies to the pickup cell: Space, Space on a filtered cell does not drop",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			items: [a],
			dropFilter: () => false,
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dropFired = false;
		t.attachDrop(() => {
			dropFired = true;
		});

		(a.getDomRef() as HTMLElement).focus();
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			_keyboardDragState: unknown;
		};
		api.onsapspace(keydownOn(a, " "));
		assert.ok(
			(t.getDomRef("dropIndicator") as HTMLElement).classList.contains(
				"ui5MiscUtilBasicCellGridDropIndicator--blocked",
			),
			"indicator at the pickup cell shows blocked",
		);

		api.onsapspace(keydownOn(a, " "));
		assert.notOk(dropFired, "no drop committed");
		assert.ok(api._keyboardDragState, "keyboard drag stays active");

		t.destroy();
	},
);

QUnit.test(
	"auto-repeated Space keydown neither drops nor fires press again",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dropFired = false;
		t.attachDrop(() => {
			dropFired = true;
		});

		const aDom = a.getDomRef() as HTMLElement;
		aDom.focus();
		aDom.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
		const api = t as unknown as { _keyboardDragState: unknown };
		assert.ok(api._keyboardDragState, "first Space picks the item up");

		aDom.dispatchEvent(new KeyboardEvent("keydown", { key: " ", repeat: true, bubbles: true }));
		assert.ok(api._keyboardDragState, "held Space keeps the item picked up");
		assert.notOk(dropFired, "held Space does not drop");
		t.destroy();

		const b = new BasicCellGridItem({ key: "B", column: 1, row: 1 });
		const t2 = new BasicCellGrid({ columns: 3, rows: 3, items: [b] });
		t2.placeAt("qunit-fixture");
		await nextUIUpdate();

		let presses = 0;
		t2.attachPress(() => presses++);
		const bDom = b.getDomRef() as HTMLElement;
		bDom.focus();
		bDom.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
		bDom.dispatchEvent(new KeyboardEvent("keydown", { key: " ", repeat: true, bubbles: true }));
		assert.strictEqual(presses, 1, "without DnD, only the first Space fires press");
		t2.destroy();
	},
);

QUnit.module("BasicCellGrid immovable keyboard drag");

QUnit.test("immovable item: keyboard Space does not start a drag", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "a", column: 1, row: 1, movable: false });
	const basicCellGrid = new BasicCellGrid({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	basicCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	(item.getDomRef() as HTMLElement).focus();
	(basicCellGrid as unknown as { onsapspace(e: KeyboardEvent): void }).onsapspace(
		keydownOn(item, " "),
	);

	assert.strictEqual(
		(basicCellGrid as unknown as { _keyboardDragState: unknown })._keyboardDragState,
		undefined,
		"keyboard drag never entered",
	);

	basicCellGrid.destroy();
});

QUnit.module("BasicCellGrid baseline render");

QUnit.test(
	"renders role='list' on the inner grid without aria-colcount/aria-rowcount",
	async (assert: Assert) => {
		const t = new BasicCellGrid({ columns: 3, rows: 2 });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		// `__grid` carries role=list (matching `sap.f.GridContainer`); the
		// APG grid pattern does not model spanning items in a free-form CSS
		// Grid layout. aria-colcount / aria-rowcount are only valid on
		// role=grid / treegrid, so they must not appear here.
		const grid = t.getDomRef()!.querySelector(".ui5MiscUtilBasicCellGrid__grid") as HTMLElement;
		assert.ok(grid, "rendered grid element");
		assert.strictEqual(grid.getAttribute("role"), "list");
		assert.notOk(grid.hasAttribute("aria-colcount"), "no aria-colcount on role=list");
		assert.notOk(grid.hasAttribute("aria-rowcount"), "no aria-rowcount on role=list");

		t.destroy();
	},
);

QUnit.test(
	"positions item via inline grid-column / grid-row with role=listitem",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({
			key: "A",
			column: 2,
			row: 1,
			columnSpan: 2,
			rowSpan: 1,
		});
		const t = new BasicCellGrid({ columns: 4, rows: 2, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const cell = item.getDomRef() as HTMLElement | null;
		assert.ok(cell, "cell rendered");
		assert.strictEqual(cell!.style.gridColumn, "2 / span 2");
		assert.strictEqual(cell!.style.gridRow, "1 / span 1");
		assert.strictEqual(cell!.getAttribute("role"), "listitem");
		assert.strictEqual(cell!.getAttribute("aria-posinset"), "1");
		assert.strictEqual(cell!.getAttribute("aria-setsize"), "1");

		t.destroy();
	},
);

QUnit.module("BasicCellGrid showDebugGrid");

QUnit.test("explicit track lists are used once by both grid layers", async (assert) => {
	const grid = new BasicCellGrid({
		columns: 2,
		rows: 2,
		cellWidth: "1fr 2fr",
		cellHeight: "repeat(2, 5rem)",
		showDebugGrid: true,
	});
	grid.placeAt("qunit-fixture");
	await nextUIUpdate();
	for (const suffix of ["grid", "debugGrid"]) {
		const layer = grid.getDomRef(suffix) as HTMLElement;
		assert.strictEqual(layer.style.gridTemplateColumns, "1fr 2fr");
		assert.strictEqual(layer.style.gridTemplateRows, "repeat(2, 5rem)");
	}
	grid.destroy();
});

QUnit.test("fit-content() cell tracks are not wrapped in minmax()", async (assert: Assert) => {
	const t = new BasicCellGrid({
		columns: 2,
		rows: 2,
		cellWidth: "fit-content(8rem)",
		showDebugGrid: true,
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	for (const suffix of ["-grid", "-debugGrid"]) {
		const el = document.getElementById(t.getId() + suffix) as HTMLElement;
		assert.ok(
			el.style.gridTemplateColumns.includes("fit-content"),
			`${suffix} grid-template-columns kept (actual: "${el.style.gridTemplateColumns}")`,
		);
	}
	t.destroy();
});

QUnit.test("showDebugGrid=false does not render debug overlay", async (assert: Assert) => {
	const t = new BasicCellGrid({ columns: 2, rows: 2 });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.notOk(
		t.getDomRef()!.querySelector(".ui5MiscUtilBasicCellGridDebugGrid"),
		"no debug overlay when showDebugGrid is default (false)",
	);
	t.destroy();
});

QUnit.test(
	"showDebugGrid=true renders debug overlay with one cell per logical position",
	async (assert: Assert) => {
		const t = new BasicCellGrid({ columns: 3, rows: 2, showDebugGrid: true });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const overlay = t.getDomRef()!.querySelector(".ui5MiscUtilBasicCellGridDebugGrid");
		assert.ok(overlay, "debug overlay rendered");
		const cells = overlay!.querySelectorAll(".ui5MiscUtilBasicCellGridDebugGrid__cell");
		assert.strictEqual(cells.length, 6, "one debug cell per logical position (3x2)");
		t.destroy();
	},
);

QUnit.module("BasicCellGrid accent");

QUnit.test("accent property emits the expected modifier class", async (assert: Assert) => {
	const t = new BasicCellGrid({ accent: "Blue" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = () =>
		t.getDomRef()!.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
	assert.ok(
		shell().classList.contains("ui5MiscUtilBasicCellGrid__shell--accent-blue"),
		"Blue variant class present on shell",
	);
	t.setAccent("Red");
	await nextUIUpdate();
	assert.ok(
		shell().classList.contains("ui5MiscUtilBasicCellGrid__shell--accent-red"),
		"Red variant class present on shell after setAccent",
	);
	assert.notOk(
		shell().classList.contains("ui5MiscUtilBasicCellGrid__shell--accent-blue"),
		"Blue variant class removed after switching to Red",
	);
	t.destroy();
});

QUnit.test("accent=None sets border: 0 on the shell", async (assert: Assert) => {
	const t = new BasicCellGrid({ accent: "None" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = t.getDomRef()!.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
	const style = window.getComputedStyle(shell);
	assert.strictEqual(style.borderTopWidth, "0px", "border-top-width is 0 for None");
	assert.strictEqual(style.borderRightWidth, "0px", "border-right-width is 0 for None");
	assert.strictEqual(style.borderBottomWidth, "0px", "border-bottom-width is 0 for None");
	assert.strictEqual(style.borderLeftWidth, "0px", "border-left-width is 0 for None");
	t.destroy();
});

QUnit.test(
	"a colour in --ui5MiscUtilBasicCellGrid-background replaces the Grey gradient and keeps the weave",
	async (assert: Assert) => {
		const t = new BasicCellGrid({ accent: "Grey" });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		(t.getDomRef() as HTMLElement).style.setProperty(
			"--ui5MiscUtilBasicCellGrid-background",
			"rgb(196, 177, 138)",
		);
		const shell = t.getDomRef("shell") as HTMLElement;
		const style = window.getComputedStyle(shell);
		assert.strictEqual(style.backgroundColor, "rgb(196, 177, 138)", "override colour applied");
		assert.ok(
			style.backgroundImage.includes("repeating-linear-gradient"),
			"weave overlay still painted",
		);
		t.destroy();
	},
);

QUnit.module("BasicCellGrid - corner shape");

QUnit.test("default cornerShape is Rounded - no --sharp class on shell", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 2, rows: 1, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const dom = t.getDomRef() as HTMLElement;
	assert.notOk(
		dom.classList.contains("ui5MiscUtilBasicCellGrid--sharp"),
		"root has no --sharp class by default",
	);
	const shell = dom.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
	assert.notOk(
		shell.classList.contains("ui5MiscUtilBasicCellGrid__shell--sharp"),
		"shell has no --sharp class by default",
	);
	const cell = dom.querySelector('[data-basiccellgrid-key="A"]') as HTMLElement;
	assert.notOk(
		cell.classList.contains("ui5MiscUtilBasicCellGridCell--sharp"),
		"cell has no --sharp class by default",
	);
	t.destroy();
});

QUnit.test(
	"cornerShape=Sharp adds --sharp class to shell and every cell",
	async (assert: Assert) => {
		const itemA = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const itemB = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const t = new BasicCellGrid({
			cornerShape: "Sharp",
			columns: 2,
			rows: 1,
			items: [itemA, itemB],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dom = t.getDomRef() as HTMLElement;
		assert.ok(
			dom.classList.contains("ui5MiscUtilBasicCellGrid--sharp"),
			"root carries --sharp",
		);
		const shell = dom.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
		assert.ok(
			shell.classList.contains("ui5MiscUtilBasicCellGrid__shell--sharp"),
			"shell carries --sharp",
		);
		const cells = dom.querySelectorAll("[data-basiccellgrid-key]");
		assert.strictEqual(cells.length, 2);
		cells.forEach((c) =>
			assert.ok(
				c.classList.contains("ui5MiscUtilBasicCellGridCell--sharp"),
				`cell ${c.getAttribute("data-basiccellgrid-key")} has --sharp`,
			),
		);
		t.destroy();
	},
);

QUnit.module("BasicCellGrid non-displaceable swap target");

QUnit.test(
	"_resolveDropAction returns Blocked when the swap target is not displaceable",
	(assert: Assert) => {
		const a = new BasicCellGridItem({ key: "a", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "b", column: 2, row: 1, displaceable: false });
		const basicCellGrid = new BasicCellGrid({
			columns: 3,
			rows: 3,
			items: [a, b],
			dropSwapEnabled: true,
		});

		const result = (basicCellGrid as unknown as ResolveApi)._resolveDropAction(a, 2, 1);

		assert.strictEqual(
			result.action,
			"Blocked",
			"swap onto a non-displaceable target is blocked",
		);

		basicCellGrid.destroy();
	},
);

// ---------------------------------------------------------------------------
// Helpers for checkPlacement tests
// ---------------------------------------------------------------------------

function makeCheckPlacementBasicCellGrid() {
	return new BasicCellGrid({
		columns: 4,
		rows: 3,
		items: [
			new BasicCellGridItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			new BasicCellGridItem({ key: "b", column: 3, row: 2, columnSpan: 1, rowSpan: 2 }),
		],
	});
}

QUnit.module("BasicCellGrid - checkPlacement");

QUnit.test("empty grid: any in-bounds rectangle fits", (assert: Assert) => {
	const t = new BasicCellGrid({ columns: 4, rows: 3 });
	const r1 = t.checkPlacement(1, 1, 1, 1);
	assert.ok(r1.fits, "1x1 in empty grid fits");
	assert.deepEqual(r1.collidingItems, [], "no items to collide with");

	const r2 = t.checkPlacement(1, 1, 4, 3);
	assert.ok(r2.fits, "grid-filling span in empty grid fits");
	assert.deepEqual(r2.collidingItems, [], "still no collisions");

	t.destroy();
});

QUnit.test("fits in empty cell", (assert: Assert) => {
	const t = makeCheckPlacementBasicCellGrid();
	const result = t.checkPlacement(1, 3, 1, 1);
	assert.ok(result.fits, "empty cell fits");
	assert.deepEqual(result.collidingItems, [], "no colliding items");
	t.destroy();
});

QUnit.test("reports single colliding item", (assert: Assert) => {
	const t = makeCheckPlacementBasicCellGrid();
	const result = t.checkPlacement(1, 1, 1, 1);
	assert.notOk(result.fits, "collision detected");
	assert.strictEqual(result.collidingItems.length, 1, "one colliding item");
	assert.strictEqual(result.collidingItems[0].getKey(), "a", "correct item reported");
	t.destroy();
});

QUnit.test("reports multiple colliding items", (assert: Assert) => {
	const t = makeCheckPlacementBasicCellGrid();
	const result = t.checkPlacement(1, 1, 4, 3);
	assert.notOk(result.fits, "spans collide");
	assert.strictEqual(result.collidingItems.length, 2, "both items reported");
	t.destroy();
});

QUnit.test("excludeId ignores self at target", (assert: Assert) => {
	const t = makeCheckPlacementBasicCellGrid();
	const a = t.getItems()[0];
	const result = t.checkPlacement(1, 1, 2, 1, a.getId());
	assert.ok(result.fits, "item does not collide with its own position when excluded");
	t.destroy();
});

QUnit.test(
	"out-of-bounds (all four edges) returns fits=false with empty list",
	(assert: Assert) => {
		const t = makeCheckPlacementBasicCellGrid();

		const belowOneCol = t.checkPlacement(0, 1, 1, 1);
		assert.notOk(belowOneCol.fits, "column=0 blocked");
		assert.deepEqual(belowOneCol.collidingItems, [], "no items listed for column=0");

		const exceedsCols = t.checkPlacement(4, 1, 2, 1);
		assert.notOk(exceedsCols.fits, "column+columnSpan exceeds grid columns blocked");
		assert.deepEqual(exceedsCols.collidingItems, [], "no items listed for column overflow");

		const belowOneRow = t.checkPlacement(1, 0, 1, 1);
		assert.notOk(belowOneRow.fits, "row=0 blocked");
		assert.deepEqual(belowOneRow.collidingItems, [], "no items listed for row=0");

		const exceedsRows = t.checkPlacement(1, 3, 1, 2);
		assert.notOk(exceedsRows.fits, "row+rowSpan exceeds grid rows blocked");
		assert.deepEqual(exceedsRows.collidingItems, [], "no items listed for row overflow");

		t.destroy();
	},
);

QUnit.test("does not mutate control state", (assert: Assert) => {
	const t = makeCheckPlacementBasicCellGrid();
	const snapshot = () =>
		t.getItems().map((it) => ({
			key: it.getKey(),
			col: it.getColumn(),
			row: it.getRow(),
			cs: it.getColumnSpan(),
			rs: it.getRowSpan(),
		}));
	const before = snapshot();
	t.checkPlacement(1, 1, 1, 1);
	t.checkPlacement(3, 2, 1, 1, t.getItems()[1].getId());
	assert.deepEqual(snapshot(), before, "item positions and spans unchanged");
	t.destroy();
});

// ============================================================
// Module: BasicCellGridItem - movable / displaceable
// ============================================================
QUnit.module("BasicCellGridItem - movable / displaceable");

QUnit.test(
	"an opt-out cell ships a lock or pin marker without consumer CSS",
	async (assert: Assert) => {
		const locked = new BasicCellGridItem({ key: "l", column: 1, row: 1, movable: false });
		const pinned = new BasicCellGridItem({ key: "p", column: 2, row: 1, displaceable: false });
		const t = new BasicCellGrid({ columns: 3, rows: 2, items: [locked, pinned] });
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

QUnit.test("each side renders its own modifier class", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "x", column: 1, row: 1, movable: false });
	const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const classes = () => (item.getDomRef() as HTMLElement).classList;
	assert.ok(
		classes().contains("ui5MiscUtilBasicCellGridCell--immovable"),
		"immovable class for movable=false",
	);
	assert.notOk(
		classes().contains("ui5MiscUtilBasicCellGridCell--nonDisplaceable"),
		"drop side untouched",
	);

	item.setMovable(true);
	item.setDisplaceable(false);
	await nextUIUpdate();
	assert.notOk(
		classes().contains("ui5MiscUtilBasicCellGridCell--immovable"),
		"immovable class removed",
	);
	assert.ok(
		classes().contains("ui5MiscUtilBasicCellGridCell--nonDisplaceable"),
		"nonDisplaceable class for displaceable=false",
	);

	t.destroy();
});

QUnit.module("BasicCellGrid - immovable mouse drag");

QUnit.test(
	"setMovable(false) on the keyboard-drag source cancels the drag (BasicCellGrid)",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "a", column: 1, row: 1 });
		const basicCellGrid = new BasicCellGrid({
			columns: 3,
			rows: 3,
			items: [item],
			dragDropEnabled: true,
		});
		basicCellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();

		type Internals = {
			onsapspace(e: KeyboardEvent): void;
			_keyboardDragState: unknown;
		};
		const internals = basicCellGrid as unknown as Internals;

		(item.getDomRef() as HTMLElement).focus();
		internals.onsapspace(keydownOn(item, " "));

		assert.ok(internals._keyboardDragState, "keyboard drag active before");

		let dragEndFired = false;
		basicCellGrid.attachDragEnd(() => {
			dragEndFired = true;
		});

		item.setMovable(false);
		await nextUIUpdate();

		assert.strictEqual(
			internals._keyboardDragState,
			undefined,
			"drag cancelled after setMovable(false)",
		);
		assert.ok(dragEndFired, "dragEnd fired");

		basicCellGrid.destroy();
	},
);

QUnit.test("setMovable(true) restores mouse drag (BasicCellGrid)", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "a", column: 1, row: 1, movable: false });
	const basicCellGrid = new BasicCellGrid({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	basicCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	const buildFakeEvent = (targetItem: BasicCellGridItem) => {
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
	const internals = basicCellGrid as unknown as DragStartInternals;

	// With movable=false: preventDefault must be called, dragStart must not fire.
	let dragStartFired = false;
	const lockedHandler = () => {
		dragStartFired = true;
	};
	basicCellGrid.attachDragStart(lockedHandler);
	const ev1 = buildFakeEvent(item);
	internals._onDragStart(ev1);
	assert.ok(ev1.wasPrevented(), "preventDefault called when immovable");
	assert.notOk(dragStartFired, "dragStart did not fire when immovable");
	basicCellGrid.detachDragStart(lockedHandler);

	// With movable=true, preventDefault must NOT be called, dragStart fires.
	item.setMovable(true);
	let dragStartFiredAfterUnlock = false;
	basicCellGrid.attachDragStart(() => {
		dragStartFiredAfterUnlock = true;
	});
	const ev2 = buildFakeEvent(item);
	internals._onDragStart(ev2);
	assert.notOk(ev2.wasPrevented(), "preventDefault not called after unlock");
	assert.ok(dragStartFiredAfterUnlock, "dragStart fires after unlock");

	basicCellGrid.destroy();
});

QUnit.module("BasicCellGrid - immovable press regression");

QUnit.test("press event still fires on an immovable item", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "a", column: 1, row: 1, movable: false });
	const basicCellGrid = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
	basicCellGrid.placeAt("qunit-fixture");
	await nextUIUpdate();

	let pressed = false;
	basicCellGrid.attachPress(() => {
		pressed = true;
	});

	tapOnBasicCellGrid(basicCellGrid, item.getDomRef() as HTMLElement);

	assert.ok(pressed, "press fired on immovable item");

	basicCellGrid.destroy();
});

QUnit.module("BasicCellGrid - outer shell rendering");

async function renderBasicCellGrid(t: BasicCellGrid): Promise<HTMLElement> {
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t.getDomRef() as HTMLElement;
}

QUnit.test(
	"outer wrapper has ui5MiscUtilBasicCellGrid class and no role",
	async (assert: Assert) => {
		const t = new BasicCellGrid({ title: "Labelled" });
		const dom = await renderBasicCellGrid(t);
		assert.ok(
			dom.classList.contains("ui5MiscUtilBasicCellGrid"),
			"outer wrapper has control class",
		);
		assert.strictEqual(dom.getAttribute("role"), null, "outer wrapper has no role");
		const shell = dom.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
		assert.ok(shell, "shell element present");
		assert.strictEqual(
			shell.getAttribute("role"),
			"region",
			"shell carries role=region when labelled",
		);
		t.destroy();
	},
);

QUnit.test("header omitted when title / header aggregation both empty", async (assert: Assert) => {
	const t = new BasicCellGrid();
	const dom = await renderBasicCellGrid(t);
	assert.strictEqual(dom.querySelector(".ui5MiscUtilBasicCellGrid__header"), null);
	t.destroy();
});

QUnit.test("header renders when title is set", async (assert: Assert) => {
	const t = new BasicCellGrid({ title: "HU-001" });
	const dom = await renderBasicCellGrid(t);
	const header = dom.querySelector(".ui5MiscUtilBasicCellGrid__header");
	assert.ok(header);
	assert.strictEqual(
		header?.querySelector(".ui5MiscUtilBasicCellGrid__title")?.textContent,
		"HU-001",
	);
	t.destroy();
});

QUnit.test("subtitle renders only when set", async (assert: Assert) => {
	const t = new BasicCellGrid({ title: "X", subtitle: "Mixed batch" });
	const dom = await renderBasicCellGrid(t);
	assert.strictEqual(
		dom.querySelector(".ui5MiscUtilBasicCellGrid__subtitle")?.textContent,
		"Mixed batch",
	);
	t.destroy();
});

QUnit.test(
	"shell aria-labelledby resolves to header id when title is set",
	async (assert: Assert) => {
		const t = new BasicCellGrid({ title: "Shelf Y" });
		const dom = await renderBasicCellGrid(t);
		const header = dom.querySelector(".ui5MiscUtilBasicCellGrid__header") as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
		assert.ok(header, "header rendered");
		assert.strictEqual(
			shell.getAttribute("aria-labelledby"),
			header.id,
			"shell aria-labelledby points to header",
		);
		t.destroy();
	},
);

QUnit.test(
	"shell has no role=region and no aria-labelledby when no label source is present",
	async (assert: Assert) => {
		// An unnamed region landmark is an ARIA 1.2 / APG violation; the
		// shell falls back to a plain div when neither `title`, the
		// `header` aggregation, nor `ariaLabelledBy` supplies a name.
		const t = new BasicCellGrid();
		const dom = await renderBasicCellGrid(t);
		const shell = dom.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
		assert.notOk(shell.hasAttribute("role"), "no role on shell when unlabelled");
		assert.notOk(
			shell.hasAttribute("aria-labelledby"),
			"no aria-labelledby when no label source",
		);
		t.destroy();
	},
);

QUnit.test(
	"shell carries role=region when the only label source is a Label labelFor",
	async (assert: Assert) => {
		const t = new BasicCellGrid();
		const label = new Label({ text: "Tray", labelFor: t });
		label.placeAt("qunit-fixture");
		const dom = await renderBasicCellGrid(t);
		const shell = dom.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
		assert.strictEqual(shell.getAttribute("role"), "region", "labelled shell is a region");
		assert.ok(
			shell.getAttribute("aria-labelledby")?.split(" ").includes(label.getId()),
			"aria-labelledby references the Label",
		);
		label.destroy();
		t.destroy();
	},
);

QUnit.test("header aggregation overrides property-based header", async (assert: Assert) => {
	const t = new BasicCellGrid({
		title: "Hidden",
		header: [new Text({ text: "Custom header" })],
	});
	const dom = await renderBasicCellGrid(t);
	const header = dom.querySelector(".ui5MiscUtilBasicCellGrid__header") as HTMLElement;
	assert.ok(header, "header element present");
	assert.strictEqual(
		header.querySelector(".ui5MiscUtilBasicCellGrid__title"),
		null,
		"property-based title span is not rendered",
	);
	assert.ok(header.textContent?.includes("Custom header"), "consumer control text is present");
	t.destroy();
});

QUnit.test("accent variant class is not on the root wrapper", async (assert: Assert) => {
	const t = new BasicCellGrid({ accent: "Blue" });
	const dom = await renderBasicCellGrid(t);
	assert.notOk(
		dom.classList.contains("ui5MiscUtilBasicCellGrid--accent-blue"),
		"root wrapper does not carry accent variant class",
	);
	t.destroy();
});

// ============================================================
// Module: BasicCellGrid - state class suffix contract
// ============================================================
QUnit.module("BasicCellGrid - state class suffix contract");

QUnit.test('default state ("") emits no --{state} class', async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
	const dom = await renderBasicCellGrid(t);
	const cell = dom.querySelector(`#${item.getId()}`) as HTMLElement;
	const offending = Array.from(cell.classList).filter(
		(c) => c.startsWith("ui5MiscUtilBasicCellGridCell--") && !c.endsWith("--immovable"),
	);
	assert.deepEqual(offending, [], "No state-suffix class for default state");
	t.destroy();
});

QUnit.test(
	"ValueState state value emits ui5MiscUtilBasicCellGridCell--{state}",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1, state: "warning" });
		const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
		const dom = await renderBasicCellGrid(t);
		const cell = dom.querySelector(`#${item.getId()}`) as HTMLElement;
		assert.ok(
			cell.classList.contains("ui5MiscUtilBasicCellGridCell--warning"),
			"warning suffix",
		);
		t.destroy();
	},
);

QUnit.test("custom state string emits as suffix verbatim", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1, state: "consumer-state" });
	const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
	const dom = await renderBasicCellGrid(t);
	const cell = dom.querySelector(`#${item.getId()}`) as HTMLElement;
	assert.ok(
		cell.classList.contains("ui5MiscUtilBasicCellGridCell--consumer-state"),
		"Custom state emits verbatim suffix",
	);
	t.destroy();
});

QUnit.test("built-in state renders the library text, not the raw token", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1, state: "error" });
	const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
	const dom = await renderBasicCellGrid(t);
	const text = dom.querySelector(`#${item.getId()}-a11yState`)?.textContent;
	const expected = Lib.getResourceBundleFor("ui5.misc.util")?.getText("GRIDVIS_STATE_ERROR");
	assert.strictEqual(text, expected, "a11y text comes from the library bundle");
	assert.notStrictEqual(text, "error", "raw state token is not announced");
	t.destroy();
});

QUnit.test("locked and pinned cells are described, a plain cell is not", async (assert: Assert) => {
	const bundle = Lib.getResourceBundleFor("ui5.misc.util");
	const locked = new BasicCellGridItem({ key: "L", column: 1, row: 1, movable: false });
	const pinned = new BasicCellGridItem({ key: "P", column: 2, row: 1, displaceable: false });
	const plain = new BasicCellGridItem({ key: "F", column: 1, row: 2 });
	const t = new BasicCellGrid({ columns: 2, rows: 2, items: [locked, pinned, plain] });
	const dom = await renderBasicCellGrid(t);
	const described = (item: BasicCellGridItem) =>
		(dom.querySelector(`#${item.getId()}`)?.getAttribute("aria-describedby") ?? "")
			.split(" ")
			.map((id) => dom.querySelector(`#${id}`)?.textContent);
	assert.ok(
		described(locked).includes(bundle?.getText("BASICCELLGRID_A11Y_IMMOVABLE")),
		"locked cell says it cannot be moved",
	);
	assert.ok(
		described(pinned).includes(bundle?.getText("BASICCELLGRID_A11Y_NONDISPLACEABLE")),
		"pinned cell says it cannot be displaced",
	);
	assert.strictEqual(
		dom.querySelector(`#${plain.getId()}`)?.getAttribute("aria-describedby"),
		null,
		"plain cell has no description",
	);
	t.destroy();
});

QUnit.test("consumer-defined state is announced verbatim", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1, state: "consumer-state" });
	const t = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
	const dom = await renderBasicCellGrid(t);
	assert.strictEqual(
		dom.querySelector(`#${item.getId()}-a11yState`)?.textContent,
		"consumer-state",
		"custom state text",
	);
	t.destroy();
});

QUnit.test(
	"headerTextAlign emits logical start/end, independent of RTL",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Localization, "getRTL").returns(true);
		const t = new BasicCellGrid({
			title: "T",
			headerTextAlign: TextAlign.Begin,
			columns: 1,
			rows: 1,
		});
		const dom = await renderBasicCellGrid(t);
		const header = dom.querySelector(`#${t.getId()}-header`) as HTMLElement;
		assert.strictEqual(
			header.style.getPropertyValue("--ui5MiscUtilBasicCellGrid-headerAlign"),
			"start",
			"Begin maps to logical start so the browser resolves RTL",
		);
		t.destroy();
	},
);

// ============================================================
// Module: BasicCellGrid - empty aggregation
// ============================================================
QUnit.module("BasicCellGrid - empty aggregation");

QUnit.test("renders without items and without throwing", async (assert: Assert) => {
	const t = new BasicCellGrid({ columns: 3, rows: 2 });
	const dom = await renderBasicCellGrid(t);
	assert.ok(dom, "BasicCellGrid with empty items aggregation renders");
	const cells = dom.querySelectorAll(".ui5MiscUtilBasicCellGridCell");
	assert.strictEqual(cells.length, 0, "No cells when items aggregation is empty");
	t.destroy();
});

// ============================================================
// Module: BasicCellGrid - renderer clamps misconfigured spans
// ============================================================
QUnit.module("BasicCellGrid - renderer clamps misconfigured spans");

QUnit.test(
	"item placed past the right edge renders with clamped grid-column",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 2, row: 1, columnSpan: 5 });
		const t = new BasicCellGrid({ columns: 3, rows: 2, items: [item] });
		const dom = await renderBasicCellGrid(t);
		const cell = dom.querySelector(".ui5MiscUtilBasicCellGridCell") as HTMLElement;
		assert.strictEqual(
			cell.style.gridColumn,
			"2 / span 2",
			"columnSpan clamped from 5 to 2 (grid is 3 wide, anchor at col 2)",
		);
		assert.strictEqual(item.getColumnSpan(), 5, "logical columnSpan preserved on the item");
		t.destroy();
	},
);

QUnit.test(
	"item placed past the bottom edge renders with clamped grid-row",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 2, rowSpan: 4 });
		const t = new BasicCellGrid({ columns: 3, rows: 2, items: [item] });
		const dom = await renderBasicCellGrid(t);
		const cell = dom.querySelector(".ui5MiscUtilBasicCellGridCell") as HTMLElement;
		assert.strictEqual(
			cell.style.gridRow,
			"2 / span 1",
			"rowSpan clamped from 4 to 1 (grid is 2 tall, anchor at row 2)",
		);
		t.destroy();
	},
);

QUnit.test(
	"item anchored past the right edge renders in the last explicit column and warns",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warning = this.stub(Log, "warning");
		const item = new BasicCellGridItem({ key: "A", column: 5, row: 1 });
		const t = new BasicCellGrid({ columns: 3, rows: 2, items: [item] });
		const dom = await renderBasicCellGrid(t);
		const cell = dom.querySelector(".ui5MiscUtilBasicCellGridCell") as HTMLElement;
		assert.strictEqual(cell.style.gridColumn, "3 / span 1", "anchor clamped from 5 to 3");
		assert.strictEqual(item.getColumn(), 5, "logical column preserved on the item");
		assert.ok(warning.calledWithMatch(sinon.match("item 'A'")), "clamp warning logged");
		t.destroy();
	},
);

QUnit.test(
	"item anchored past the bottom edge renders in the last explicit row",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 4 });
		const t = new BasicCellGrid({ columns: 3, rows: 2, items: [item] });
		const dom = await renderBasicCellGrid(t);
		const cell = dom.querySelector(".ui5MiscUtilBasicCellGridCell") as HTMLElement;
		assert.strictEqual(cell.style.gridRow, "2 / span 1", "anchor clamped from 4 to 2");
		assert.strictEqual(item.getRow(), 4, "logical row preserved on the item");
		t.destroy();
	},
);

QUnit.test(
	"item anchored at or below zero renders from line 1 and warns",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warning = this.stub(Log, "warning");
		const item = new BasicCellGridItem({ key: "A", column: 0, row: -1 });
		const t = new BasicCellGrid({ columns: 3, rows: 2, items: [item] });
		const dom = await renderBasicCellGrid(t);
		const cell = dom.querySelector(".ui5MiscUtilBasicCellGridCell") as HTMLElement;
		assert.strictEqual(
			cell.style.gridColumn,
			"1 / span 1",
			"column anchor clamped from 0 to 1",
		);
		assert.strictEqual(cell.style.gridRow, "1 / span 1", "row anchor clamped from -1 to 1");
		assert.ok(
			warning.calledWithMatch(sinon.match("rendered position clamped for item 'A'")),
			"clamp warning logged",
		);
		t.destroy();
	},
);

// ============================================================
// Module: BasicCellGrid - renderer warns on an out-of-range position
// ============================================================
QUnit.module("BasicCellGrid - renderer warns on an out-of-range position");

QUnit.test(
	"a position at or below zero is named in the log",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const item = new BasicCellGridItem({ key: "A", column: 0, row: -1 });
		const t = new BasicCellGrid({ columns: 3, rows: 3, items: [item] });
		await renderBasicCellGrid(t);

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
		const ok = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		// A null position binds to the property default, so `visible` is how
		// an unplaced item stays off the grid. It must not warn on the way.
		const absent = new BasicCellGridItem({ key: "B", column: 0, row: 0, visible: false });
		const t = new BasicCellGrid({ columns: 3, rows: 3, items: [ok, absent] });
		await renderBasicCellGrid(t);

		const call = warningStub
			.getCalls()
			.find((c) => String(c.args[0]).includes("out-of-range position"));
		assert.notOk(call, "No position warning");
		t.destroy();
	},
);

// ============================================================
// Module: BasicCellGrid - dimension setters cancel keyboard drag
// ============================================================
QUnit.module("BasicCellGrid - dimension setters cancel keyboard drag");

QUnit.test(
	"changing dimensions during dropRequested cancels the drop exactly once",
	async (assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const grid = new BasicCellGrid({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			items: [item],
		});
		grid.attachDropRequested(() => {
			assert.step("request");
			grid.setColumns(4);
		});
		grid.attachDrop(() => assert.step("drop"));
		grid.attachDragEnd(() => assert.step("end"));
		grid.placeAt("qunit-fixture");
		await nextUIUpdate();
		(item.getDomRef() as HTMLElement).focus();
		const api = grid as unknown as BasicCellGridKeyboardDragInternals & {
			onsapright(e: KeyboardEvent): void;
		};
		api.onsapspace(keydownOn(item, " "));
		api.onsapright(keydownOn(item, "ArrowRight"));
		api.onsapspace(keydownOn(item, " "));
		assert.strictEqual(item.getColumn(), 1);
		assert.verifySteps(["request", "end"]);
		grid.destroy();
	},
);

interface BasicCellGridKeyboardDragInternals {
	onsapspace(e: KeyboardEvent): void;
	_keyboardDragState: unknown;
}

QUnit.test("setColumns cancels active keyboard drag", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as BasicCellGridKeyboardDragInternals;
	api.onsapspace(keydownOn(a, " "));
	assert.ok(api._keyboardDragState, "drag picked up");

	t.setColumns(4);
	assert.strictEqual(
		api._keyboardDragState,
		undefined,
		"keyboard drag cancelled when columns change",
	);
	t.destroy();
});

QUnit.test("setRows cancels active keyboard drag", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as BasicCellGridKeyboardDragInternals;
	api.onsapspace(keydownOn(a, " "));
	assert.ok(api._keyboardDragState, "drag picked up");

	t.setRows(4);
	assert.strictEqual(
		api._keyboardDragState,
		undefined,
		"keyboard drag cancelled when rows change",
	);
	t.destroy();
});

QUnit.test("setColumns to the same value does not cancel keyboard drag", async (assert: Assert) => {
	const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
	const t = new BasicCellGrid({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as BasicCellGridKeyboardDragInternals;
	api.onsapspace(keydownOn(a, " "));

	t.setColumns(3);
	assert.ok(api._keyboardDragState, "no-op setter call leaves drag intact");
	t.destroy();
});

// ============================================================
// Module: BasicCellGrid - pixel mapping under RTL
// ============================================================
// In RTL, CSS Grid places column 1 at the physical right edge.
QUnit.module("BasicCellGrid - pixel mapping under RTL", {
	beforeEach(this: sinon.SinonSandbox) {
		// Stub getRTL + set dir="rtl" on the fixture instead of Localization.setRTL,
		// which triggers an asynchronous library-RTL.css / library.css swap.
		this.stub(Localization, "getRTL").returns(true);
		document.getElementById("qunit-fixture")!.dir = "rtl";
	},
	afterEach() {
		document.getElementById("qunit-fixture")!.removeAttribute("dir");
	},
});

QUnit.test("RTL: empty-cell press maps the rightmost cell to column 1", async (assert: Assert) => {
	const t = new BasicCellGrid({
		columns: 3,
		rows: 2,
		cellWidth: "100px",
		cellHeight: "100px",
		gap: "0px",
	});
	await renderBasicCellGrid(t);

	let payload: BasicCellGrid$PressEventParameters | undefined;
	t.attachPress((e) => {
		payload = e.getParameters();
	});

	const grid = t.getDomRef("grid") as HTMLElement;
	const rect = grid.getBoundingClientRect();
	const style = window.getComputedStyle(grid);
	triggerTap("tap", grid, {
		clientX: rect.right - parseFloat(style.paddingRight) - 50,
		clientY: rect.top + parseFloat(style.paddingTop) + 50,
	});

	assert.ok(payload, "press fired");
	assert.strictEqual(payload!.column, 1, "physically rightmost cell is column 1");
	assert.strictEqual(payload!.row, 1);
	t.destroy();
});

QUnit.test(
	"RTL: mouse drag maps grab and drop positions to mirrored columns",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 1,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
			dragDropEnabled: true,
			items: [item],
		});
		await renderBasicCellGrid(t);

		const grid = t.getDomRef("grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();
		const style = window.getComputedStyle(grid);
		const pointAtColumn = (column: number) => ({
			clientX: rect.right - parseFloat(style.paddingRight) - (column - 0.5) * 100,
			clientY: rect.top + parseFloat(style.paddingTop) + 50,
		});
		const session = makeFakeSession();
		const api = t as unknown as {
			_onDragStart(e: unknown): void;
			_onDragOver(e: unknown): void;
			_dropIndicatorState: { targetColumn: number } | undefined;
		};

		api._onDragStart({
			getParameter(name: string) {
				if (name === "target") return item;
				if (name === "dragSession") return session;
				if (name === "browserEvent") return pointAtColumn(1);
				return undefined;
			},
			preventDefault() {},
		});
		assert.deepEqual(
			session.getComplexData("basicCellGridStartPos"),
			{ column: 1, row: 1 },
			"grab on the rightmost cell maps to column 1",
		);

		api._onDragOver({
			getParameter(name: string) {
				if (name === "dragSession") return session;
				if (name === "browserEvent") return pointAtColumn(3);
				return undefined;
			},
		});
		assert.strictEqual(
			api._dropIndicatorState?.targetColumn,
			3,
			"drag over the leftmost cell targets column 3",
		);
		t.destroy();
	},
);

QUnit.test(
	"regression: removing the focused last item restores tabindex='0' on the new last item",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const t = new BasicCellGrid({ columns: 2, rows: 1, items: [a, b] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(b.getDomRef() as HTMLElement).focus();
		t.removeItem(b);
		b.destroy();
		await nextUIUpdate();

		assert.strictEqual(
			a.getDomRef()?.getAttribute("tabindex"),
			"0",
			"remaining item receives roving tabindex='0'",
		);
		t.destroy();
	},
);

QUnit.test("regression: debugGrid is aria-hidden inside role='list'", async (assert: Assert) => {
	const t = new BasicCellGrid({ columns: 2, rows: 2, showDebugGrid: true });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	assert.strictEqual(
		t.getDomRef("debugGrid")?.getAttribute("aria-hidden"),
		"true",
		"debugGrid hidden from AT",
	);
	t.destroy();
});

QUnit.test(
	"renderer extension: subclass overriding renderItemContent and renderDebugGrid is invoked via this",
	async (assert: Assert) => {
		const calls: string[] = [];
		const CustomRenderer = Object.assign(
			Object.create(BasicCellGridRenderer) as typeof BasicCellGridRenderer,
			{
				renderDebugGrid(rm: RenderManager, control: BasicCellGrid) {
					calls.push("renderDebugGrid");
					BasicCellGridRenderer.renderDebugGrid.call(this, rm, control);
				},
				renderItemContent(rm: RenderManager, item: BasicCellGridItem) {
					calls.push(`renderItemContent:${item.getKey()}`);
					BasicCellGridRenderer.renderItemContent.call(this, rm, item);
				},
			},
		);
		const CustomBasicCellGrid = BasicCellGrid.extend("test.CustomBasicCellGrid", {
			renderer: CustomRenderer,
		}) as unknown as typeof BasicCellGrid;
		const t = new CustomBasicCellGrid({
			columns: 2,
			rows: 1,
			showDebugGrid: true,
			items: [new BasicCellGridItem({ key: "A", column: 1, row: 1, title: "Alpha" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		assert.deepEqual(calls, ["renderDebugGrid", "renderItemContent:A"]);
		t.destroy();
	},
);

QUnit.module("BasicCellGrid - drop, clamping & tooltip regressions");

QUnit.test(
	"drop event includes action parameter for Move, Swap, and keyboard drop",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const b = new BasicCellGridItem({ key: "B", column: 2, row: 1 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [a, b],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const actions: Array<DropAction | undefined> = [];
		t.attachDrop((e) => actions.push(e.getParameter("action")));

		simulateDrop(t, a, 3, 1, [], "Move");
		simulateDrop(t, a, 2, 1, [b], "Swap");

		const aDom = a.getDomRef() as HTMLElement;
		aDom.focus();
		t.onsapspace({ target: aDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapdown({ target: aDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapspace({ target: aDom, preventDefault: () => {} } as unknown as jQuery.Event);

		assert.deepEqual(
			actions,
			["Move", "Swap", "Move"],
			"drop event exposes action on all paths",
		);
		t.destroy();
	},
);

QUnit.test(
	"_onDrop re-resolves target after intervening re-render and honors updated dropFilter",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 1,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
			dragDropEnabled: true,
			items: [a],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const payloads: BasicCellGrid$DropEventParameters[] = [];
		t.attachDrop((e) => payloads.push(e.getParameters()));

		const internals = t as unknown as {
			_readGridGeometry(): unknown;
			_onDrop(e: unknown): void;
			_dropIndicatorState: unknown;
		};
		const geom = internals._readGridGeometry();
		const session = {
			getComplexData(key: string) {
				if (key === "basicCellGridDragged") return a;
				if (key === "basicCellGridGeometry") return geom;
				if (key === "basicCellGridStartPos") return { column: 1, row: 1 };
				return undefined;
			},
		};

		// Trigger a real intervening re-render that changes track geometry (100px -> 120px)
		// and clears _dropIndicatorState via onAfterRendering before the drop arrives.
		t.setCellWidth("120px");
		await nextUIUpdate();
		const updatedRect = (t.getDomRef("grid") as HTMLElement).getBoundingClientRect();
		internals._onDrop({
			getParameter(name: string) {
				if (name === "dragSession") return session;
				if (name === "browserEvent") {
					// 230px falls in column 3 under the stale 100px geometry, but column 2 under the live 120px geometry.
					return { clientX: updatedRect.left + 230, clientY: updatedRect.top + 50 };
				}
				return undefined;
			},
		});

		assert.strictEqual(payloads.length, 1, "drop still fires after intervening re-render");
		assert.strictEqual(
			payloads[0].targetColumn,
			2,
			"resolved column 2 using fresh post-rerender geometry (not stale 100px tracks)",
		);
		assert.strictEqual(payloads[0].action, "Move", "resolved Move");
		assert.strictEqual(a.getColumn(), 2, "item moved to column 2");

		// Now mutate dropFilter without re-rendering and drop onto column 3 with stale cached state.
		t.setDropFilter((_item: BasicCellGridItem, col: number) => col !== 3);
		internals._dropIndicatorState = {
			action: "Move",
			targetColumn: 3,
			targetRow: 1,
			occupyingItems: [],
		};
		internals._onDrop({
			getParameter(name: string) {
				if (name === "dragSession") return session;
				if (name === "browserEvent") return undefined;
				return undefined;
			},
		});

		assert.strictEqual(payloads.length, 2, "second drop fired");
		assert.strictEqual(
			payloads[1].action,
			"Blocked",
			"re-evaluated dropFilter blocks stale Move",
		);
		assert.strictEqual(payloads[1].result?.success, false, "drop rejected");
		assert.strictEqual(a.getColumn(), 2, "item did not move into vetoed cell");
		t.destroy();
	},
);

QUnit.test(
	"regression: a spanning item grabbed off-anchor and dropped on (1,1) clamps to (1,1)",
	async (assert: Assert) => {
		const big = new BasicCellGridItem({
			key: "big",
			column: 2,
			row: 2,
			columnSpan: 2,
			rowSpan: 2,
		});
		const t = new BasicCellGrid({
			columns: 4,
			rows: 4,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			items: [big],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const payloads: BasicCellGrid$DropEventParameters[] = [];
		t.attachDrop((e) => payloads.push(e.getParameters()));

		const internals = t as unknown as {
			_readGridGeometry(): unknown;
			_onDrop(e: unknown): void;
		};
		const geom = internals._readGridGeometry();
		const session = {
			getComplexData(key: string) {
				if (key === "basicCellGridDragged") return big;
				if (key === "basicCellGridGeometry") return geom;
				if (key === "basicCellGridStartPos") return { column: 3, row: 3 };
				return undefined;
			},
		};
		const gridRect = (t.getDomRef("grid") as HTMLElement).getBoundingClientRect();
		internals._onDrop({
			getParameter(name: string) {
				if (name === "dragSession") return session;
				if (name === "browserEvent") {
					return { clientX: gridRect.left + 30, clientY: gridRect.top + 30 };
				}
				return undefined;
			},
		});

		assert.strictEqual(payloads.length, 1, "drop event fired");
		assert.strictEqual(payloads[0].targetColumn, 1, "clamped column to 1");
		assert.strictEqual(payloads[0].targetRow, 1, "clamped row to 1");
		assert.strictEqual(payloads[0].action, "Move", "drop resolved as Move");
		assert.strictEqual(`${big.getColumn()},${big.getRow()}`, "1,1", "item moved to (1,1)");
		t.destroy();
	},
);

QUnit.test(
	"columns and rows clamp non-positive values to 1 and never emit repeat(0, ...)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warnStub = this.stub(Log, "warning");
		const t = new BasicCellGrid({ columns: 0, rows: -2 });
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

QUnit.test("tooltip renders as title attribute on root and item cells", async (assert: Assert) => {
	const item = new BasicCellGridItem({ key: "A", column: 1, row: 1, tooltip: "Item tip" });
	const t = new BasicCellGrid({
		columns: 1,
		rows: 1,
		tooltip: "Basic grid tip",
		items: [item],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	assert.strictEqual(t.getDomRef()?.getAttribute("title"), "Basic grid tip", "root emits title");
	assert.strictEqual(item.getDomRef()?.getAttribute("title"), "Item tip", "item emits title");
	t.destroy();
});

QUnit.module("BasicCellGrid - P0 correctness regressions");

QUnit.test(
	"keyboard drop fires dropRequested -> drop -> dragEnd and exposes swapColumn/swapRow",
	async (assert: Assert) => {
		const small = new BasicCellGridItem({ key: "S", title: "Small", column: 1, row: 3 });
		const tall = new BasicCellGridItem({
			key: "T",
			title: "Tall",
			column: 1,
			row: 1,
			rowSpan: 2,
		});
		const t = new BasicCellGrid({
			columns: 1,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			autoUpdate: false,
			items: [small, tall],
		});
		const events: string[] = [];
		let reqSwap: { col?: number; row?: number } = {};
		let dropSwap: { col?: number; row?: number } = {};
		t.attachDragStart(() => events.push("dragStart"));
		t.attachDropRequested((e) => {
			events.push("dropRequested");
			reqSwap = { col: e.getParameter("swapColumn"), row: e.getParameter("swapRow") };
		});
		t.attachDrop((e) => {
			events.push("drop");
			dropSwap = { col: e.getParameter("swapColumn"), row: e.getParameter("swapRow") };
		});
		t.attachDragEnd(() => events.push("dragEnd"));

		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const sDom = small.getDomRef() as HTMLElement;
		sDom.focus();
		t.onsapspace({ target: sDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapup({ target: sDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapup({ target: sDom, preventDefault: () => {} } as unknown as jQuery.Event);
		t.onsapspace({ target: sDom, preventDefault: () => {} } as unknown as jQuery.Event);

		assert.deepEqual(
			events,
			["dragStart", "dropRequested", "drop", "dragEnd"],
			"keyboard drop fires drop before dragEnd",
		);
		assert.deepEqual(reqSwap, { col: 1, row: 2 }, "dropRequested exposes shifted swapPos");
		assert.deepEqual(dropSwap, { col: 1, row: 2 }, "drop exposes shifted swapPos");
		t.destroy();
	},
);

QUnit.test(
	"keyboard pickup announces PICKED_UP before Blocked when home cell is vetoed, using title || key",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const item = new BasicCellGridItem({ key: "K1", title: "Box One", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 2,
			rows: 1,
			dragDropEnabled: true,
			dropFilter: () => false,
			items: [item],
		});
		const calls: Array<{ key: string; args: unknown[] }> = [];
		this.stub(
			t as unknown as { _announce(k: string, ...a: unknown[]): void },
			"_announce",
		).callsFake((key: string, ...args: unknown[]) => {
			calls.push({ key, args });
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dom = item.getDomRef() as HTMLElement;
		dom.focus();
		t.onsapspace({ target: dom, preventDefault: () => {} } as unknown as jQuery.Event);

		assert.strictEqual(
			calls[0]?.key,
			"BASICCELLGRID_A11Y_PICKED_UP",
			"PICKED_UP announced first",
		);
		assert.strictEqual(calls[0]?.args[0], "Box One", "uses title before key");
		assert.strictEqual(
			calls[1]?.key,
			"BASICCELLGRID_A11Y_INDICATOR_BLOCKED",
			"Blocked announced after PICKED_UP",
		);
		t.destroy();
	},
);

QUnit.test(
	"_onDragOver, _onDrop, and _onDragEnd cancel cleanly when draggedItem is destroyed mid-drag",
	async (assert: Assert) => {
		const item = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({ columns: 2, rows: 1, dragDropEnabled: true, items: [item] });
		let dragEndFired = false;
		let dropFired = false;
		t.attachDragEnd(() => {
			dragEndFired = true;
		});
		t.attachDrop(() => {
			dropFired = true;
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		item.destroy();
		const fakeSession = { getComplexData: () => item };
		const fakeEvent = {
			getParameter: (name: string) =>
				name === "dragSession" ? fakeSession : { clientX: 10, clientY: 10 },
		};
		const internals = t as unknown as {
			_onDragOver(e: unknown): void;
			_onDrop(e: unknown): void;
			_onDragEnd(e: unknown): void;
		};
		internals._onDragOver(fakeEvent);
		internals._onDrop(fakeEvent);
		internals._onDragEnd(fakeEvent);

		assert.notOk(dropFired, "drop does not fire for destroyed item");
		assert.notOk(dragEndFired, "dragEnd does not fire for destroyed item");
		t.destroy();
	},
);

QUnit.test(
	"subtitle-only header renders; clampItemRect clamps span < 1 and logs once for col <= 0",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const badSpan = new BasicCellGridItem({
			key: "S",
			column: 1,
			row: 1,
			columnSpan: 0,
			rowSpan: -2,
		});
		const badPos = new BasicCellGridItem({ key: "P", column: 0, row: -1 });
		const t = new BasicCellGrid({
			columns: 2,
			rows: 2,
			subtitle: "Only subtitle",
			items: [badSpan, badPos],
		});
		const dom = await renderBasicCellGrid(t);

		const header = dom.querySelector(".ui5MiscUtilBasicCellGrid__header") as HTMLElement | null;
		assert.ok(header, "header rendered when only subtitle is set");
		assert.strictEqual(
			header?.querySelector(".ui5MiscUtilBasicCellGrid__title"),
			null,
			"no title",
		);
		assert.strictEqual(
			header?.querySelector(".ui5MiscUtilBasicCellGrid__subtitle")?.textContent,
			"Only subtitle",
			"subtitle rendered",
		);
		const shell = dom.querySelector(".ui5MiscUtilBasicCellGrid__shell") as HTMLElement;
		assert.strictEqual(shell.getAttribute("aria-labelledby"), header?.id, "shell labelled");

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

QUnit.test(
	"denied dropRequested still fires drop even when listener mutates the target cell",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			items: [a],
		});
		await renderBasicCellGrid(t);

		let dropResult: { success: boolean; reason?: string } | undefined;
		t.attachDropRequested((event) => {
			event.preventDefault();
			t.addItem(new BasicCellGridItem({ key: "BLOCK", column: 3, row: 1 }));
		});
		t.attachDrop((event) => {
			const res = event.getParameter("result");
			dropResult = res ? { success: res.success, reason: res.reason } : undefined;
		});

		simulateDrop(t, a, 3, 1, [], "Move");
		assert.deepEqual(
			dropResult,
			{ success: false, reason: "Denied by consumer" },
			"denied drop still fires with failure reason",
		);
		t.destroy();
	},
);

QUnit.test(
	"native dragStart is rejected while a keyboard drag is active",
	async (assert: Assert) => {
		const a = new BasicCellGridItem({ key: "A", column: 1, row: 1 });
		const t = new BasicCellGrid({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			items: [a],
		});
		await renderBasicCellGrid(t);

		const aDom = a.getDomRef() as HTMLElement;
		aDom.focus();
		t.onsapspace({ target: aDom, preventDefault: () => {} } as unknown as jQuery.Event);

		let prevented = false;
		let dragStartFired = false;
		t.attachDragStart(() => {
			dragStartFired = true;
		});
		(
			t as unknown as {
				_onDragStart(ev: {
					getParameter(k: string): unknown;
					preventDefault(): void;
				}): void;
			}
		)._onDragStart({
			getParameter: (k: string) => (k === "target" ? a : undefined),
			preventDefault: () => {
				prevented = true;
			},
		});

		assert.ok(prevented, "mouse drag prevented during active keyboard drag");
		assert.notOk(dragStartFired, "dragStart not fired for competing mouse drag");
		t.destroy();
	},
);
