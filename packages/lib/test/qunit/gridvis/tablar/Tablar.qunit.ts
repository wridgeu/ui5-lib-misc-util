// @ts-expect-error -- sap/ui/qunit/utils/nextUIUpdate has no type declaration in @openui5/types
import nextUIUpdate from "sap/ui/qunit/utils/nextUIUpdate";
// @ts-expect-error -- sap/ui/qunit/QUnitUtils has no type declaration in @openui5/types
import qutils from "sap/ui/qunit/QUnitUtils";
import Text from "sap/m/Text";
import Tablar from "ui5/misc/util/gridvis/tablar/Tablar";
import TablarItem from "ui5/misc/util/gridvis/tablar/TablarItem";

// Tablar listens on UI5's `tap` pseudo-event (the unified mouse + touch
// activation event), so QUnit dispatch via `dom.click()` does not trigger
// it. Tests use UI5's canonical `qutils.triggerTouchEvent("tap", dom)`
// helper, which builds a real `jQuery.Event` (with the cooperative-
// protocol setMarked/isMarked extensions UI5 attaches) and invokes the
// closest control's `ontap` handler.
//
// `triggerTap` is the raw helper: pass any DOM element; the helper finds
// the closest UI5 control via `Element.closestTo` and dispatches to it.
// `tapOnTablar` is the typical case: the click target is inside a
// TablarItem (a control with no `ontap`), so we pass the Tablar root for
// closest-control resolution and override `event.target` via oParams to
// point at the actual click target.
const triggerTap = qutils.triggerTouchEvent.bind(qutils) as (
	name: string,
	target: HTMLElement,
	params?: Record<string, unknown>,
) => void;
function tapOnTablar(t: Tablar, target: HTMLElement, params?: Record<string, unknown>): void {
	const tablarDom = t.getDomRef() as HTMLElement;
	const rect = target.getBoundingClientRect();
	triggerTap("tap", tablarDom, {
		target,
		clientX: rect.left + 5,
		clientY: rect.top + 5,
		...params,
	});
}

QUnit.module("Tablar press event");

QUnit.test(
	"press does not fire when the click lands on the property-driven header",
	async (assert: Assert) => {
		const item = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({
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

		const headerDom = t.getDomRef()!.querySelector(".ui5MiscUtilTablar__header") as HTMLElement;
		assert.ok(headerDom, "property-driven header rendered");

		// headerDom is a non-control div inside Tablar's render, so closestTo
		// resolves naturally to Tablar; pass headerDom directly.
		triggerTap("tap", headerDom);
		assert.notOk(pressed, "press did not fire for header click");

		t.destroy();
	},
);

QUnit.test(
	"press does not fire when the click lands inside the header aggregation",
	async (assert: Assert) => {
		const headerChild = new Text({ text: "HU-001" });
		const item = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 2, rows: 2, items: [item] });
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
		// Tablar), so dispatch via tapOnTablar to reach Tablar.ontap with
		// the correct target.
		tapOnTablar(t, headerChildDom);
		assert.notOk(pressed, "press did not fire for header aggregation click");

		t.destroy();
	},
);

QUnit.test("press fires on item click with (column, row, item)", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 2, row: 1 });
	const t = new Tablar({ columns: 3, rows: 2, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload: { column: number; row: number; item: TablarItem } | undefined;
	t.attachPress((e) => {
		payload = e.getParameters() as typeof payload;
	});

	tapOnTablar(t, item.getDomRef() as HTMLElement);
	assert.ok(payload, "press fired");
	assert.strictEqual(payload!.item, item);
	assert.strictEqual(payload!.column, 2);
	assert.strictEqual(payload!.row, 1);

	t.destroy();
});

QUnit.test(
	"press fires on empty-cell click with (column, row, undefined)",
	async (assert: Assert) => {
		const t = new Tablar({
			columns: 3,
			rows: 2,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: { column: number; row: number; item: TablarItem | undefined } | undefined;
		t.attachPress((e) => {
			payload = e.getParameters() as typeof payload;
		});

		const root = t.getDomRef() as HTMLElement;
		const grid = root.querySelector(".ui5MiscUtilTablar__grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();
		// Hit dead-center of cell (2, 1) in a 3x2 grid with 100px cells and 0 gap.
		const style = window.getComputedStyle(grid);
		const padLeft = parseFloat(style.paddingLeft) || 0;
		const padTop = parseFloat(style.paddingTop) || 0;
		const clientX = rect.left + padLeft + 150; // 1.5 cells in
		const clientY = rect.top + padTop + 50; // 0.5 cells in
		// grid is a non-control div inside Tablar's render, so closestTo
		// resolves to Tablar; pass it directly with custom coords.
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
		const t = new Tablar({
			columns: 3,
			rows: 2,
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: { column: number; row: number; item: TablarItem | undefined } | undefined;
		t.attachPress((e) => {
			payload = e.getParameters() as typeof payload;
		});

		const root = t.getDomRef() as HTMLElement;
		const grid = root.querySelector(".ui5MiscUtilTablar__grid") as HTMLElement;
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
		const item = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 2, rows: 2, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		t.attachPress(() => {
			pressed = true;
		});

		// triggerTouchEvent builds a real jQuery.Event (with the cooperative-
		// protocol setMarked/isMarked extensions UI5 attaches) and dispatches
		// to the closest control's `ontap`. The oParams map overrides
		// properties on the built event; supplying `isMarked: () => true`
		// models a nested interactive (sap.m.CheckBox, Switch, Slider, ...)
		// having handled the event and called setMarked() in its own ontap.
		tapOnTablar(t, item.getDomRef() as HTMLElement, { isMarked: () => true });
		assert.notOk(pressed, "press did not fire when tap event was marked");

		t.destroy();
	},
);

QUnit.module("Tablar a11y + focus");

QUnit.test("roving tabindex; only focused index has tabindex=0", async (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const b = new TablarItem({ key: "B", column: 2, row: 1 });
	const t = new Tablar({ columns: 3, rows: 1, items: [a, b] });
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
	"roving tabindex survives re-render with non-zero focused index (iFocusedIndex pre-seed)",
	async (assert: Assert) => {
		// Regression pin for the `iFocusedIndex` cast in onAfterRendering:
		// `(this._itemNavigation as unknown as { iFocusedIndex: number }).iFocusedIndex`
		// reaches into UI5's `ItemNavigation` internal field to pre-seed the
		// focused index before `setItemDomRefs`. Without it, setItemDomRefs
		// resets every tabindex="0" item to -1 (because iFocusedIndex starts
		// at -1), so after any re-render the rendered tabindex shape collapses
		// to "all -1" and keyboard navigation breaks. A future UI5 internal
		// rename of `iFocusedIndex` would silently regress this; the test
		// catches it.
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const b = new TablarItem({ key: "B", column: 2, row: 1 });
		const c = new TablarItem({ key: "C", column: 3, row: 1 });
		const t = new Tablar({ columns: 3, rows: 1, items: [a, b, c] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		// Move focus to B via DOM .focus(); the focusin listener installed in
		// onAfterRendering updates _focusedItemIndex (mirrors the existing
		// "_focusedItemIndex resets to 0" test which uses the same path).
		(b.getDomRef() as HTMLElement).focus();
		await nextUIUpdate();
		const internals = t as unknown as { _focusedItemIndex: number };
		assert.strictEqual(internals._focusedItemIndex, 1, "focused index moved to B");

		// Trigger a re-render by mutating columns; setColumns invalidates,
		// renderer re-emits tabindex from _focusedItemIndex, then
		// onAfterRendering's setItemDomRefs runs against the pre-seeded
		// iFocusedIndex.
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
	const t = new Tablar({ ariaLabelledBy: [label] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	// `ariaLabelledBy` is emitted on the shell (the named region carrying role=region),
	// not the outer flex wrapper.
	const shell = t.getDomRef()!.querySelector(".ui5MiscUtilTablar__shell") as HTMLElement;
	const val = shell.getAttribute("aria-labelledby") ?? "";
	assert.ok(val.split(/\s+/).includes(label.getId()), "label id included in aria-labelledby");

	t.destroy();
	label.destroy();
});

QUnit.test(
	"_focusedItemIndex resets to 0 when items aggregation empties",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const b = new TablarItem({ key: "B", column: 2, row: 1 });
		const c = new TablarItem({ key: "C", column: 3, row: 1 });
		const t = new Tablar({ columns: 3, rows: 1, items: [a, b, c] });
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
	"focusin listener uses snapshot indexing consistent with ItemNavigation",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const b = new TablarItem({ key: "B", column: 2, row: 1 });
		const c = new TablarItem({ key: "C", column: 3, row: 1 });
		const t = new Tablar({ columns: 3, rows: 1, items: [a, b, c] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		// Mutate aggregation between render and focusin without re-rendering.
		// The DOM still reflects the original a-b-c order.
		t.removeItem(c);
		t.insertItem(c, 0);

		const focusEvent = new FocusEvent("focusin", { bubbles: true });
		Object.defineProperty(focusEvent, "target", { value: c.getDomRef() });
		t.getDomRef()?.dispatchEvent(focusEvent);

		const internals = t as unknown as { _focusedItemIndex: number };
		assert.strictEqual(
			internals._focusedItemIndex,
			2,
			"Stored index reflects the rendered snapshot, not the mutated live aggregation",
		);

		t.destroy();
	},
);

QUnit.module("Tablar arrow-key navigation");

QUnit.test("ArrowRight moves focus to the next item (span-aware)", async (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const b = new TablarItem({ key: "B", column: 2, row: 1 });
	const t = new Tablar({ columns: 3, rows: 1, items: [a, b] });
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
	const a = new TablarItem({ key: "A", column: 3, row: 1 });
	const t = new Tablar({ columns: 3, rows: 1, items: [a] });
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
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const b = new TablarItem({ key: "B", column: 3, row: 1 });
	const t = new Tablar({ columns: 3, rows: 1, items: [a, b] });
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
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const b = new TablarItem({ key: "B", column: 3, row: 1 });
	const t = new Tablar({ columns: 3, rows: 1, items: [a, b] });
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
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const b = new TablarItem({ key: "B", column: 1, row: 2 });
	const t = new Tablar({ columns: 2, rows: 2, items: [a, b] });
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

QUnit.module("Tablar drag start");

QUnit.test("dragStart fires with (item, sourceColumn, sourceRow)", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 2, row: 3 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload: Record<string, unknown> | undefined;
	t.attachDragStart((e) => {
		payload = e.getParameters() as unknown as Record<string, unknown>;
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
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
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

QUnit.module("Tablar drop indicator");

QUnit.test(
	"_updateDropIndicator with 'move' paints --valid modifier on the indicator DOM",
	async (assert: Assert) => {
		const item = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(
			t as unknown as {
				_updateDropIndicator(
					a: "move" | "swap" | "blocked",
					c: number,
					r: number,
					occ: TablarItem[],
					draggedItem: TablarItem,
				): void;
			}
		)._updateDropIndicator("move", 2, 2, [], item);

		const root = t.getDomRef()!;
		const indicator = root.querySelector(
			".ui5MiscUtilTablarDropIndicator",
		) as HTMLElement | null;
		assert.ok(indicator, "indicator DOM created");
		assert.ok(indicator!.classList.contains("ui5MiscUtilTablarDropIndicator--valid"));
		assert.notOk(indicator!.classList.contains("ui5MiscUtilTablarDropIndicator--swap"));
		assert.notOk(indicator!.classList.contains("ui5MiscUtilTablarDropIndicator--blocked"));
		t.destroy();
	},
);

QUnit.test("_updateDropIndicator repositioning swaps modifier class", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const api = t as unknown as {
		_updateDropIndicator(
			a: "move" | "swap" | "blocked",
			c: number,
			r: number,
			occ: TablarItem[],
			draggedItem: TablarItem,
		): void;
	};

	api._updateDropIndicator("move", 2, 2, [], item);
	api._updateDropIndicator("swap", 3, 2, [], item);

	const indicator = t
		.getDomRef()!
		.querySelector(".ui5MiscUtilTablarDropIndicator") as HTMLElement | null;
	assert.ok(indicator!.classList.contains("ui5MiscUtilTablarDropIndicator--swap"));
	assert.notOk(indicator!.classList.contains("ui5MiscUtilTablarDropIndicator--valid"));
	assert.notOk(indicator!.classList.contains("ui5MiscUtilTablarDropIndicator--blocked"));
	t.destroy();
});

QUnit.test("_clearDropIndicator hides the renderer-emitted indicator", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const api = t as unknown as {
		_updateDropIndicator(
			a: "move" | "swap" | "blocked",
			c: number,
			r: number,
			occ: TablarItem[],
			draggedItem: TablarItem,
		): void;
		_clearDropIndicator(): void;
	};
	const indicator = t.getDomRef("dropIndicator") as HTMLElement;
	assert.ok(indicator, "renderer emits the drop-indicator element");
	assert.ok(
		indicator.classList.contains("ui5MiscUtilTablarDropIndicator--hidden"),
		"indicator starts hidden via --hidden class",
	);

	api._updateDropIndicator("move", 2, 2, [], item);
	assert.notOk(
		indicator.classList.contains("ui5MiscUtilTablarDropIndicator--hidden"),
		"--hidden cleared after _updateDropIndicator",
	);
	assert.ok(indicator.style.gridColumn, "grid-column inline style applied");

	api._clearDropIndicator();
	assert.ok(
		indicator.classList.contains("ui5MiscUtilTablarDropIndicator--hidden"),
		"--hidden re-applied after _clearDropIndicator",
	);
	assert.strictEqual(indicator.style.gridColumn, "", "grid-column inline style cleared");
	assert.strictEqual(indicator.textContent, "", "text content cleared");
	t.destroy();
});

QUnit.test(
	"dropFilter is invoked with (draggedItem, column, row, occupyingItems)",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const b = new TablarItem({ key: "B", column: 2, row: 1 });
		const calls: {
			dragged: TablarItem;
			col: number;
			row: number;
			occupyingItems: TablarItem[];
		}[] = [];
		const t = new Tablar({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [a, b],
			cellWidth: "100px",
			cellHeight: "100px",
			gap: "0px",
			dropFilter: (
				dragged: TablarItem,
				col: number,
				row: number,
				occupyingItems: TablarItem[],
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
					colTracks: number[];
					rowTracks: number[];
					colGap: number;
					rowGap: number;
					padLeft: number;
					padTop: number;
				};
			}
		)._readGridGeometry();

		const fakeSession = {
			_data: {} as Record<string, unknown>,
			getComplexData(k: string) {
				return this._data[k] ?? null;
			},
			setComplexData(k: string, v: unknown) {
				this._data[k] = v;
			},
		};
		fakeSession.setComplexData("tablarDragged", a);
		fakeSession.setComplexData("tablarGeometry", fakeGeom);
		fakeSession.setComplexData("tablarStartPos", { column: 1, row: 1 });

		// Drag A over B: target col=2 is occupied by B.
		const root = t.getDomRef() as HTMLElement;
		const grid = root.querySelector(".ui5MiscUtilTablar__grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();
		const fakeEvent = {
			getParameter(name: string) {
				if (name === "dragSession") return fakeSession;
				if (name === "browserEvent")
					return {
						clientX: rect.left + fakeGeom.padLeft + 150,
						clientY: rect.top + fakeGeom.padTop + 50,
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

QUnit.test("dropFilter returning false forces action='blocked'", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [item],
		cellWidth: "100px",
		cellHeight: "100px",
		gap: "0px",
		dropFilter: (_dragged: TablarItem, col: number, _row: number) => col !== 2,
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	// Simulate _onDragOver at col=2 where the filter vetoes the drop.
	// item is at col=1; drag with no offset means targetCol = dropPos.column.
	// startPos matches item position so offset is (0,0).
	const fakeGeom = (
		t as unknown as {
			_readGridGeometry(): {
				colTracks: number[];
				rowTracks: number[];
				colGap: number;
				rowGap: number;
				padLeft: number;
				padTop: number;
			};
		}
	)._readGridGeometry();

	const fakeSession = {
		_data: {} as Record<string, unknown>,
		getComplexData(k: string) {
			return this._data[k] ?? null;
		},
		setComplexData(k: string, v: unknown) {
			this._data[k] = v;
		},
	};
	fakeSession.setComplexData("tablarDragged", item);
	fakeSession.setComplexData("tablarGeometry", fakeGeom);
	fakeSession.setComplexData("tablarStartPos", { column: 1, row: 1 });

	// Position cursor at col=2: past first track (100px) + no gap.
	const root = t.getDomRef() as HTMLElement;
	const grid = root.querySelector(".ui5MiscUtilTablar__grid") as HTMLElement;
	const rect = grid.getBoundingClientRect();
	const clientX = rect.left + fakeGeom.padLeft + 150; // center of col=2 (100 + 50)
	const clientY = rect.top + fakeGeom.padTop + 50; // center of row=1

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
	assert.strictEqual(state?.action, "blocked", "filter vetoes col=2 via _onDragOver");

	t.destroy();
});

QUnit.module("Tablar drop execution");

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
	t: Tablar,
	draggedItem: TablarItem,
	targetCol: number,
	targetRow: number,
	occupyingItems: TablarItem[] = [],
	action: "move" | "swap" | "blocked" = "move",
): void {
	// Prime the drop indicator state (normally set by _onDragOver)
	(
		t as unknown as {
			_dropIndicatorState: {
				action: "move" | "swap" | "blocked";
				targetColumn: number;
				targetRow: number;
				occupyingItems: TablarItem[];
			};
		}
	)._dropIndicatorState = {
		action,
		targetColumn: targetCol,
		targetRow: targetRow,
		occupyingItems,
	};

	// Also create the indicator DOM so _clearDropIndicator works
	(
		t as unknown as {
			_updateDropIndicator(
				a: "move" | "swap" | "blocked",
				c: number,
				r: number,
				occ: TablarItem[],
				draggedItem: TablarItem,
			): void;
		}
	)._updateDropIndicator(action, targetCol, targetRow, occupyingItems, draggedItem);

	const session = makeFakeSession();
	session.setComplexData("tablarDragged", draggedItem);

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

QUnit.test("drop 'move' mutates item position (auto-commit)", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	simulateDrop(t, item, 2, 3);

	assert.strictEqual(item.getColumn(), 2, "column updated");
	assert.strictEqual(item.getRow(), 3, "row updated");

	t.destroy();
});

QUnit.test("drop 'swap' exchanges positions of dragged and occupant", async (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const b = new TablarItem({ key: "B", column: 2, row: 1 });
	const t = new Tablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [a, b],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	simulateDrop(t, a, 2, 1, [b], "swap");

	assert.strictEqual(a.getColumn(), 2, "A moved to col 2");
	assert.strictEqual(a.getRow(), 1, "A stayed at row 1");
	assert.strictEqual(b.getColumn(), 1, "B swapped to col 1");
	assert.strictEqual(b.getRow(), 1, "B stayed at row 1");

	t.destroy();
});

QUnit.test("dropRequested preventDefault skips the commit", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [item] });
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
	"drop event fires with result.success=false when action='blocked'",
	async (assert: Assert) => {
		const item = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			items: [item],
			dropFilter: () => false,
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dropPayload: Record<string, unknown> | undefined;
		t.attachDrop((e) => {
			dropPayload = e.getParameters() as unknown as Record<string, unknown>;
		});

		simulateDrop(t, item, 2, 2, [], "blocked");

		assert.ok(dropPayload, "drop fired");
		assert.strictEqual(
			(dropPayload!.result as { success: boolean }).success,
			false,
			"result.success is false",
		);

		t.destroy();
	},
);

QUnit.test(
	"drop event payload includes sourceColumn, sourceRow, targetColumn, targetRow, occupyingItems",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const b = new TablarItem({ key: "B", column: 2, row: 1 });
		const t = new Tablar({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [a, b],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dropPayload: Record<string, unknown> | undefined;
		t.attachDrop((e) => {
			dropPayload = e.getParameters() as unknown as Record<string, unknown>;
		});

		simulateDrop(t, a, 2, 1, [b], "swap");

		assert.ok(dropPayload, "drop fired");
		assert.strictEqual(dropPayload!.sourceColumn, 1, "sourceColumn");
		assert.strictEqual(dropPayload!.sourceRow, 1, "sourceRow");
		assert.strictEqual(dropPayload!.targetColumn, 2, "targetColumn");
		assert.strictEqual(dropPayload!.targetRow, 1, "targetRow");
		assert.deepEqual(dropPayload!.occupyingItems, [b], "occupyingItems");

		t.destroy();
	},
);

QUnit.module("Tablar swap admissibility (multi-span)");

// The occupant of a swap need NOT be anchored at the dragged's source cell.
// A shifted anchor is valid as long as the occupant's resulting footprint
// CONTAINS the dragged's source cell and stays within grid bounds.

type ResolveResult = {
	action: "move" | "swap" | "blocked";
	swapPos?: { column: number; row: number };
};
type ResolveApi = {
	_resolveDropAction(
		draggedItem: TablarItem,
		targetCol: number,
		targetRow: number,
	): ResolveResult;
};

QUnit.test("swap 1x1 onto TOP of 1x2 occupant (shifted anchor required)", (assert: Assert) => {
	// Tall occupant (col 3, rows 1-2). Small dragged at (col 3, row 3).
	// User targets (3, 1); dragged goes there, occupant must relocate into
	// (3, 2-3), a shifted anchor that still contains the source cell (3, 3).
	const tall = new TablarItem({ key: "T", column: 3, row: 1, rowSpan: 2 });
	const small = new TablarItem({ key: "S", column: 3, row: 3 });
	const t = new Tablar({ columns: 3, rows: 3, dropSwapEnabled: true, items: [tall, small] });

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(small, 3, 1);
	assert.strictEqual(resolved.action, "swap", "resolves to swap");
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
	const tall = new TablarItem({ key: "T", column: 3, row: 2, rowSpan: 2 });
	const small = new TablarItem({ key: "S", column: 3, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dropSwapEnabled: true, items: [tall, small] });

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(small, 3, 3);
	assert.strictEqual(resolved.action, "swap");
	assert.deepEqual(resolved.swapPos, { column: 3, row: 1 }, "occupant takes source anchor");

	t.destroy();
});

QUnit.test("swap 1x1 onto LEFT of 2x1 occupant (horizontal shifted anchor)", (assert: Assert) => {
	// Wide occupant (cols 2-3, row 1), 4-column grid. Small dragged at (col 4, row 1).
	// User targets (2, 1); dragged goes there, occupant must relocate into
	// (cols 3-4) to contain source col 4 without overlapping dragged at col 2.
	const wide = new TablarItem({ key: "W", column: 2, row: 1, columnSpan: 2 });
	const small = new TablarItem({ key: "S", column: 4, row: 1 });
	const t = new Tablar({ columns: 4, rows: 1, dropSwapEnabled: true, items: [wide, small] });

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(small, 2, 1);
	assert.strictEqual(resolved.action, "swap");
	assert.deepEqual(
		resolved.swapPos,
		{ column: 3, row: 1 },
		"occupant shifts right to contain source",
	);

	t.destroy();
});

QUnit.test("same-span swap: literal anchor-swap returns source as swapPos", (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const b = new TablarItem({ key: "B", column: 2, row: 1 });
	const t = new Tablar({ columns: 3, rows: 1, dropSwapEnabled: true, items: [a, b] });

	const resolved = (t as unknown as ResolveApi)._resolveDropAction(a, 2, 1);
	assert.strictEqual(resolved.action, "swap");
	assert.deepEqual(resolved.swapPos, { column: 1, row: 1 }, "1x1↔1x1 uses literal anchor");

	t.destroy();
});

QUnit.test(
	"swap blocked when occupant cannot fit any anchor containing source",
	(assert: Assert) => {
		// A 1x3 occupant spans the full column. Swap target cannot fit the
		// occupant anywhere because its footprint must cover 3 cells in col 2
		// and there's no room for an alternative anchor.
		const tall = new TablarItem({ key: "T", column: 2, row: 1, rowSpan: 3 });
		const small = new TablarItem({ key: "S", column: 2, row: 2 });
		const blocker = new TablarItem({ key: "B", column: 1, row: 1, rowSpan: 3 });
		// Grid is 2 cols x 3 rows, col 1 fully blocked, col 2 has tall + small.
		// This is contrived: the only valid "swap" anchor for tall occupant
		// containing (2, 2) is (2, 1) itself; which is tall's own position,
		// so swap IS possible. To truly block, use a 2x1 occupant that has
		// no alternate horizontal anchor.
		const wide = new TablarItem({ key: "W2", column: 1, row: 2, columnSpan: 2 });
		const mid = new TablarItem({ key: "M", column: 1, row: 1 });
		const t2 = new Tablar({
			columns: 2,
			rows: 2,
			dropSwapEnabled: true,
			items: [wide, mid],
		});
		// Drag mid (1x1) onto wide's right cell (2, 2). Wide must relocate to
		// an anchor such that its 2x1 footprint contains (1, 1) (source).
		// Only (1, 1) qualifies; fits (2x1 in row 1 is fine). SHOULD swap.
		const resolved2 = (t2 as unknown as ResolveApi)._resolveDropAction(mid, 2, 2);
		assert.strictEqual(resolved2.action, "swap", "2x1 occupant swaps via row-1 anchor");
		assert.deepEqual(resolved2.swapPos, { column: 1, row: 1 });
		t2.destroy();

		// True block: occupant has no valid anchor because moving it to any
		// anchor containing the source cell would collide with OTHER items.
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const b = new TablarItem({ key: "B", column: 2, row: 1 });
		const c = new TablarItem({ key: "C", column: 3, row: 1, columnSpan: 2 });
		// 4-col grid. c is 2x1 at cols 3-4. a at col 1. Drag a onto col 4 (c's
		// right cell). c must relocate such that its 2x1 footprint contains (1, 1).
		// Candidate anchors: col 1 (footprint 1-2). b blocks col 2. So no fit.
		const t3 = new Tablar({
			columns: 4,
			rows: 1,
			dropSwapEnabled: true,
			items: [a, b, c],
		});
		const resolved3 = (t3 as unknown as ResolveApi)._resolveDropAction(a, 4, 1);
		assert.strictEqual(
			resolved3.action,
			"blocked",
			"occupant cannot fit; collision with other item",
		);
		t3.destroy();

		tall.destroy();
		small.destroy();
		blocker.destroy();
	},
);

QUnit.module("Tablar keyboard drag");

QUnit.test(
	"Space pickup sets _keyboardDragState and adds --keyboardDragging class",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			_keyboardDragState?: unknown;
		};
		api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));

		assert.ok(api._keyboardDragState, "state set");
		assert.ok(
			a.getDomRef()!.classList.contains("ui5MiscUtilTablarCell--keyboardDragging"),
			"--keyboardDragging class added",
		);
		t.destroy();
	},
);

QUnit.test("Space pickup fires dragStart (preventable)", async (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();

	let startFired = false;
	t.attachDragStart(() => {
		startFired = true;
	});
	(t as unknown as { onsapspace(e: KeyboardEvent): void }).onsapspace(
		new KeyboardEvent("keydown", { key: " ", code: "Space" }),
	);
	assert.ok(startFired, "dragStart fired");
	t.destroy();

	// Preventable variant:
	const b = new TablarItem({ key: "B", column: 1, row: 1 });
	const t2 = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [b] });
	t2.placeAt("qunit-fixture");
	await nextUIUpdate();
	(b.getDomRef() as HTMLElement).focus();
	t2.attachDragStart((e) => e.preventDefault());
	(
		t2 as unknown as { onsapspace(e: KeyboardEvent): void; _keyboardDragState?: unknown }
	).onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
	assert.notOk(
		(t2 as unknown as { _keyboardDragState?: unknown })._keyboardDragState,
		"state NOT set when prevented",
	);
	t2.destroy();
});

QUnit.test("Arrow during keyboard drag moves indicator, not focus", async (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as {
		onsapspace(e: KeyboardEvent): void;
		onsapright(e: KeyboardEvent): void;
		_keyboardDragState: { indicatorColumn: number; indicatorRow: number } | undefined;
	};
	api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
	const initial = api._keyboardDragState!.indicatorColumn;
	api.onsapright(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight" }));
	assert.strictEqual(
		api._keyboardDragState!.indicatorColumn,
		initial + 1,
		"indicator moved right",
	);
	assert.strictEqual(document.activeElement, a.getDomRef(), "focus stayed on source");
	t.destroy();
});

QUnit.test("Space commits keyboard drag → item position updates", async (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as {
		onsapspace(e: KeyboardEvent): void;
		onsapright(e: KeyboardEvent): void;
		_keyboardDragState: unknown;
	};
	api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
	api.onsapright(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight" }));
	api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));

	assert.strictEqual(a.getColumn(), 2, "column updated to 2");
	assert.strictEqual(api._keyboardDragState, undefined, "state cleared after drop");
	assert.notOk(
		a.getDomRef()!.classList.contains("ui5MiscUtilTablarCell--keyboardDragging"),
		"--keyboardDragging class removed",
	);
	t.destroy();
});

QUnit.test(
	"Escape cancels keyboard drag, no position change, no drop event",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();
		const api = t as unknown as {
			onsapspace(e: KeyboardEvent): void;
			onsapright(e: KeyboardEvent): void;
			onsapescape(e: KeyboardEvent): void;
			_keyboardDragState: unknown;
		};
		api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
		api.onsapright(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight" }));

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
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as {
		onsapspace(e: KeyboardEvent): void;
		_keyboardDragState: unknown;
	};
	api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
	assert.ok(api._keyboardDragState, "state set after pickup");

	// Simulate focusout to a target outside the root:
	const outside = document.createElement("button");
	document.getElementById("qunit-fixture")!.appendChild(outside);
	outside.focus();
	const ev = new FocusEvent("focusout", { bubbles: true, relatedTarget: outside });
	t.getDomRef()!.dispatchEvent(ev);

	assert.strictEqual(api._keyboardDragState, undefined, "state cleared after focusout");
	t.destroy();
});

QUnit.test(
	"re-render mid-drag: renderer-owned indicator survives, per-drag state reset",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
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
			_lastAnnouncedIndicator: unknown;
		};
		api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));

		const indicatorBefore = document.getElementById(indicatorId);
		assert.ok(indicatorBefore, "indicator element present after pickup");
		assert.notOk(
			indicatorBefore!.classList.contains("ui5MiscUtilTablarDropIndicator--hidden"),
			"indicator visible (--hidden cleared) after pickup",
		);
		assert.ok(api._dropIndicatorState, "indicator state populated after pickup");

		// Force a re-render mid-drag. apiVersion 4 patches DOM in place; the
		// renderer always emits a fresh indicator (hidden by default), so the
		// element survives. onAfterRendering resets per-drag state so the next
		// `_updateDropIndicator` re-validates against the freshly rendered grid.
		t.invalidate();
		await nextUIUpdate();

		const indicatorAfter = document.getElementById(indicatorId);
		assert.ok(indicatorAfter, "renderer-emitted indicator element present after re-render");
		assert.ok(
			indicatorAfter!.classList.contains("ui5MiscUtilTablarDropIndicator--hidden"),
			"renderer re-emits indicator in --hidden state after re-render",
		);
		assert.strictEqual(
			api._dropIndicatorState,
			undefined,
			"per-drag indicator state cleared on re-render",
		);
		assert.strictEqual(
			api._lastAnnouncedIndicator,
			undefined,
			"announce-dedup token cleared on re-render",
		);
		t.destroy();
	},
);

QUnit.test(
	"renderer emits all named sub-elements with control-relative ids",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({
			title: "MyTablar",
			columns: 3,
			rows: 3,
			showGrid: true,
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
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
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
			originalEvent: pickupKey,
			preventDefault: () => {},
		} as unknown as jQuery.Event);
		apiHandlers.onsapright({
			originalEvent: arrowKey,
			preventDefault: () => {},
		} as unknown as jQuery.Event);
		apiHandlers.onsapspace({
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
		assert.ok(
			captured.dragStart instanceof KeyboardEvent,
			"browserEvent is a KeyboardEvent on keyboard paths (instanceof check)",
		);
		t.destroy();
	},
);

QUnit.test(
	"escape-cancel firing path: browserEvent is the Escape KeyboardEvent",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "A", column: 1, row: 1 });
		const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		(a.getDomRef() as HTMLElement).focus();

		const apiHandlers = t as unknown as {
			onsapspace(e: jQuery.Event): void;
			onsapescape(e: jQuery.Event): void;
		};
		// Pickup, then ESC to cancel.
		apiHandlers.onsapspace({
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
		} as unknown as jQuery.Event);

		assert.strictEqual(
			endBrowserEvent,
			escapeKey,
			"dragEnd browserEvent is the Escape KeyboardEvent",
		);
		t.destroy();
	},
);

QUnit.module("Tablar locked keyboard drag");

QUnit.test("locked item: keyboard Space does not start a drag", async (assert: Assert) => {
	const item = new TablarItem({ key: "a", column: 1, row: 1, locked: true });
	const tablar = new Tablar({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	(item.getDomRef() as HTMLElement).focus();
	(tablar as unknown as { onsapspace(e: KeyboardEvent): void }).onsapspace(
		new KeyboardEvent("keydown", { key: " ", code: "Space" }),
	);

	assert.strictEqual(
		(tablar as unknown as { _keyboardDragState: unknown })._keyboardDragState,
		undefined,
		"keyboard drag never entered",
	);

	tablar.destroy();
});

QUnit.module("Tablar lifecycle");

QUnit.test(
	"AbortController re-created on re-render (listeners don't accumulate)",
	async (assert: Assert) => {
		const t = new Tablar({ columns: 2, rows: 2, dragDropEnabled: true });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const api = t as unknown as { _domListenerController: AbortController | undefined };
		const before = api._domListenerController;
		assert.ok(before, "controller present after first render");

		t.setColumns(3);
		await nextUIUpdate();

		const after = api._domListenerController;
		assert.ok(after, "controller present after re-render");
		assert.notStrictEqual(before, after, "fresh AbortController per render");
		assert.ok(before!.signal.aborted, "previous controller was aborted");

		t.destroy();
	},
);

QUnit.test(
	"destroy() aborts listener controller and clears ItemNavigation",
	async (assert: Assert) => {
		const t = new Tablar({ columns: 2, rows: 2, dragDropEnabled: true });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const api = t as unknown as {
			_domListenerController: AbortController | undefined;
			_itemNavigation: unknown;
		};
		const controller = api._domListenerController!;
		assert.ok(api._itemNavigation, "itemNav was created");

		t.destroy();

		assert.ok(controller.signal.aborted, "controller aborted on destroy");
		assert.strictEqual(api._itemNavigation, undefined, "itemNav reference cleared");
	},
);

QUnit.module("Tablar baseline render");

QUnit.test(
	"renders role='list' on the inner grid without aria-colcount/aria-rowcount",
	async (assert: Assert) => {
		const t = new Tablar({ columns: 3, rows: 2 });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		// `__grid` carries role=list (matching `sap.f.GridContainer`); the
		// APG grid pattern does not model spanning items in a free-form CSS
		// Grid layout. aria-colcount / aria-rowcount are only valid on
		// role=grid / treegrid, so they must not appear here.
		const grid = t.getDomRef()!.querySelector(".ui5MiscUtilTablar__grid") as HTMLElement;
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
		const item = new TablarItem({ key: "A", column: 2, row: 1, columnSpan: 2, rowSpan: 1 });
		const t = new Tablar({ columns: 4, rows: 2, items: [item] });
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

QUnit.module("Tablar showGrid");

QUnit.test("showGrid=false does not render debug overlay", async (assert: Assert) => {
	const t = new Tablar({ columns: 2, rows: 2 });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.notOk(
		t.getDomRef()!.querySelector(".ui5MiscUtilTablarDebugGrid"),
		"no debug overlay when showGrid is default (false)",
	);
	t.destroy();
});

QUnit.test(
	"showGrid=true renders debug overlay with one cell per logical position",
	async (assert: Assert) => {
		const t = new Tablar({ columns: 3, rows: 2, showGrid: true });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const overlay = t.getDomRef()!.querySelector(".ui5MiscUtilTablarDebugGrid");
		assert.ok(overlay, "debug overlay rendered");
		const cells = overlay!.querySelectorAll(".ui5MiscUtilTablarDebugGrid__cell");
		assert.strictEqual(cells.length, 6, "one debug cell per logical position (3x2)");
		t.destroy();
	},
);

QUnit.module("Tablar design");

QUnit.test("design property emits the expected modifier class", async (assert: Assert) => {
	const t = new Tablar({ design: "Blue" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = () => t.getDomRef()!.querySelector(".ui5MiscUtilTablar__shell") as HTMLElement;
	assert.ok(
		shell().classList.contains("ui5MiscUtilTablar__shell--design-blue"),
		"Blue variant class present on shell",
	);
	t.setDesign("Red");
	await nextUIUpdate();
	assert.ok(
		shell().classList.contains("ui5MiscUtilTablar__shell--design-red"),
		"Red variant class present on shell after setDesign",
	);
	assert.notOk(
		shell().classList.contains("ui5MiscUtilTablar__shell--design-blue"),
		"Blue variant class removed after switching to Red",
	);
	t.destroy();
});

QUnit.test("design=None sets border: 0 on the shell", async (assert: Assert) => {
	const t = new Tablar({ design: "None" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = t.getDomRef()!.querySelector(".ui5MiscUtilTablar__shell") as HTMLElement;
	const style = window.getComputedStyle(shell);
	assert.strictEqual(style.borderTopWidth, "0px", "border-top-width is 0 for None");
	assert.strictEqual(style.borderRightWidth, "0px", "border-right-width is 0 for None");
	assert.strictEqual(style.borderBottomWidth, "0px", "border-bottom-width is 0 for None");
	assert.strictEqual(style.borderLeftWidth, "0px", "border-left-width is 0 for None");
	t.destroy();
});

QUnit.module("Tablar - corner shape");

QUnit.test("default cornerShape is Rounded - no --sharp class on shell", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 2, rows: 1, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const dom = t.getDomRef() as HTMLElement;
	assert.notOk(
		dom.classList.contains("ui5MiscUtilTablar--sharp"),
		"shell has no --sharp class by default",
	);
	const cell = dom.querySelector('[data-tablar-key="A"]') as HTMLElement;
	assert.notOk(
		cell.classList.contains("ui5MiscUtilTablarCell--sharp"),
		"cell has no --sharp class by default",
	);
	t.destroy();
});

QUnit.test(
	"cornerShape=Sharp adds --sharp class to shell and every cell",
	async (assert: Assert) => {
		const itemA = new TablarItem({ key: "A", column: 1, row: 1 });
		const itemB = new TablarItem({ key: "B", column: 2, row: 1 });
		const t = new Tablar({
			cornerShape: "Sharp",
			columns: 2,
			rows: 1,
			items: [itemA, itemB],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dom = t.getDomRef() as HTMLElement;
		assert.ok(dom.classList.contains("ui5MiscUtilTablar--sharp"), "shell carries --sharp");
		const cells = dom.querySelectorAll("[data-tablar-key]");
		assert.strictEqual(cells.length, 2);
		cells.forEach((c) =>
			assert.ok(
				c.classList.contains("ui5MiscUtilTablarCell--sharp"),
				`cell ${c.getAttribute("data-tablar-key")} has --sharp`,
			),
		);
		t.destroy();
	},
);

QUnit.module("Tablar locked swap");

QUnit.test(
	"locked item: _resolveDropAction returns blocked when swap target is locked",
	(assert: Assert) => {
		const a = new TablarItem({ key: "a", column: 1, row: 1 });
		const b = new TablarItem({ key: "b", column: 2, row: 1, locked: true });
		const tablar = new Tablar({
			columns: 3,
			rows: 3,
			items: [a, b],
			dropSwapEnabled: true,
		});

		const result = (
			tablar as unknown as {
				_resolveDropAction(
					draggedItem: TablarItem,
					targetCol: number,
					targetRow: number,
				): {
					action: "move" | "swap" | "blocked";
					swapPos?: { column: number; row: number };
				};
			}
		)._resolveDropAction(a, 2, 1);

		assert.strictEqual(result.action, "blocked", "swap onto locked target is blocked");

		tablar.destroy();
	},
);

QUnit.test(
	"swap onto locked item fires drop event with success=false reason=Blocked",
	async (assert: Assert) => {
		const a = new TablarItem({ key: "a", column: 1, row: 1 });
		const b = new TablarItem({ key: "b", column: 2, row: 1, locked: true });
		const tablar = new Tablar({
			columns: 4,
			rows: 3,
			items: [a, b],
			dragDropEnabled: true,
			dropSwapEnabled: true,
		});
		tablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dropResult: { success: boolean; reason: string } | undefined;
		tablar.attachDrop((e) => {
			dropResult = e.getParameter("result") as typeof dropResult;
		});

		// _resolveDropAction returns action="blocked" for locked swap target.
		// simulateDrop with action="blocked" drives _onDrop and causes the
		// drop event to fire with result.success=false and reason="Blocked".
		simulateDrop(tablar, a, 2, 1, [b], "blocked");

		assert.ok(dropResult, "drop event fired");
		assert.strictEqual(dropResult!.success, false, "drop success=false");
		assert.strictEqual(dropResult!.reason, "Blocked", "reason=Blocked");

		tablar.destroy();
	},
);

// ---------------------------------------------------------------------------
// Helpers for checkPlacement tests
// ---------------------------------------------------------------------------

function makeCheckPlacementTablar() {
	return new Tablar({
		columns: 4,
		rows: 3,
		items: [
			new TablarItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			new TablarItem({ key: "b", column: 3, row: 2, columnSpan: 1, rowSpan: 2 }),
		],
	});
}

QUnit.module("Tablar - checkPlacement");

QUnit.test("empty grid: any in-bounds rectangle fits", (assert: Assert) => {
	const t = new Tablar({ columns: 4, rows: 3 });
	const r1 = t.checkPlacement(1, 1, 1, 1);
	assert.ok(r1.fits, "1x1 in empty grid fits");
	assert.deepEqual(r1.collidingItems, [], "no items to collide with");

	const r2 = t.checkPlacement(1, 1, 4, 3);
	assert.ok(r2.fits, "grid-filling span in empty grid fits");
	assert.deepEqual(r2.collidingItems, [], "still no collisions");

	t.destroy();
});

QUnit.test("fits in empty cell", (assert: Assert) => {
	const t = makeCheckPlacementTablar();
	const result = t.checkPlacement(1, 3, 1, 1);
	assert.ok(result.fits, "empty cell fits");
	assert.deepEqual(result.collidingItems, [], "no colliding items");
	t.destroy();
});

QUnit.test("reports single colliding item", (assert: Assert) => {
	const t = makeCheckPlacementTablar();
	const result = t.checkPlacement(1, 1, 1, 1);
	assert.notOk(result.fits, "collision detected");
	assert.strictEqual(result.collidingItems.length, 1, "one colliding item");
	assert.strictEqual(result.collidingItems[0].getKey(), "a", "correct item reported");
	t.destroy();
});

QUnit.test("reports multiple colliding items", (assert: Assert) => {
	const t = makeCheckPlacementTablar();
	const result = t.checkPlacement(1, 1, 4, 3);
	assert.notOk(result.fits, "spans collide");
	assert.strictEqual(result.collidingItems.length, 2, "both items reported");
	t.destroy();
});

QUnit.test("excludeId ignores self at target", (assert: Assert) => {
	const t = makeCheckPlacementTablar();
	const a = t.getItems()[0];
	const result = t.checkPlacement(1, 1, 2, 1, a.getId());
	assert.ok(result.fits, "item does not collide with its own position when excluded");
	t.destroy();
});

QUnit.test(
	"out-of-bounds (all four edges) returns fits=false with empty list",
	(assert: Assert) => {
		const t = makeCheckPlacementTablar();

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
	const t = makeCheckPlacementTablar();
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
// Module: TablarItem - locked property
// ============================================================
QUnit.module("TablarItem - locked property");

QUnit.test("defaults to false", (assert: Assert) => {
	const item = new TablarItem();
	assert.strictEqual(item.getLocked(), false, "default is false");
	item.destroy();
});

QUnit.test("settable and readable", (assert: Assert) => {
	const item = new TablarItem({ locked: true });
	assert.strictEqual(item.getLocked(), true, "settable via constructor");
	item.setLocked(false);
	assert.strictEqual(item.getLocked(), false, "settable via setter");
	item.destroy();
});

QUnit.test("renders ui5MiscUtilTablarCell--locked when locked=true", async (assert: Assert) => {
	const item = new TablarItem({ key: "x", column: 1, row: 1, locked: true });
	const t = new Tablar({ columns: 2, rows: 2, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const dom = item.getDomRef() as HTMLElement | null;
	assert.ok(dom, "item is rendered");
	assert.ok(dom!.classList.contains("ui5MiscUtilTablarCell--locked"), "locked class present");

	item.setLocked(false);
	await nextUIUpdate();
	assert.notOk(
		item.getDomRef()!.classList.contains("ui5MiscUtilTablarCell--locked"),
		"class removed when unlocked",
	);

	t.destroy();
});

QUnit.module("Tablar - locked mouse drag");

QUnit.test(
	"locked item: _onDragStart calls preventDefault and skips fireDragStart",
	async (assert: Assert) => {
		const item = new TablarItem({ key: "a", column: 1, row: 1, locked: true });
		const tablar = new Tablar({
			columns: 3,
			rows: 3,
			items: [item],
			dragDropEnabled: true,
		});
		tablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dragStartFired = false;
		tablar.attachDragStart(() => {
			dragStartFired = true;
		});

		let prevented = false;
		const fakeEvent = {
			getParameter(name: string): unknown {
				if (name === "target") return item;
				if (name === "browserEvent")
					return { clientX: 0, clientY: 0 } as Pick<MouseEvent, "clientX" | "clientY">;
				if (name === "dragSession") return { setComplexData() {} };
				return undefined;
			},
			preventDefault() {
				prevented = true;
			},
		};

		type Internals = { _onDragStart(event: typeof fakeEvent): void };
		(tablar as unknown as Internals)._onDragStart(fakeEvent);

		assert.ok(prevented, "preventDefault called");
		assert.notOk(dragStartFired, "Tablar.dragStart event did not fire");

		tablar.destroy();
	},
);

QUnit.test(
	"setLocked(true) on the keyboard-drag source cancels the drag (Tablar)",
	async (assert: Assert) => {
		const item = new TablarItem({ key: "a", column: 1, row: 1 });
		const tablar = new Tablar({
			columns: 3,
			rows: 3,
			items: [item],
			dragDropEnabled: true,
		});
		tablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		type Internals = {
			onsapspace(e: KeyboardEvent): void;
			_keyboardDragState: unknown;
		};
		const internals = tablar as unknown as Internals;

		(item.getDomRef() as HTMLElement).focus();
		internals.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));

		assert.ok(internals._keyboardDragState, "keyboard drag active before");

		let dragEndFired = false;
		tablar.attachDragEnd(() => {
			dragEndFired = true;
		});

		item.setLocked(true);
		await nextUIUpdate();

		assert.strictEqual(
			internals._keyboardDragState,
			undefined,
			"drag cancelled after setLocked",
		);
		assert.ok(dragEndFired, "dragEnd fired");

		tablar.destroy();
	},
);

QUnit.test("setLocked(false) restores mouse drag (Tablar)", async (assert: Assert) => {
	const item = new TablarItem({ key: "a", column: 1, row: 1, locked: true });
	const tablar = new Tablar({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	// Build the fake event in the same shape used by the existing
	// "locked item: _onDragStart calls preventDefault and skips fireDragStart" test.
	const buildFakeEvent = (targetItem: TablarItem) => {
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
	const internals = tablar as unknown as DragStartInternals;

	// With locked=true: preventDefault must be called, dragStart must not fire.
	let dragStartFired = false;
	const lockedHandler = () => {
		dragStartFired = true;
	};
	tablar.attachDragStart(lockedHandler);
	const ev1 = buildFakeEvent(item);
	internals._onDragStart(ev1);
	assert.ok(ev1.wasPrevented(), "preventDefault called when locked");
	assert.notOk(dragStartFired, "dragStart did not fire when locked");
	tablar.detachDragStart(lockedHandler);

	// Unlock: with locked=false, preventDefault must NOT be called, dragStart fires.
	item.setLocked(false);
	let dragStartFiredAfterUnlock = false;
	tablar.attachDragStart(() => {
		dragStartFiredAfterUnlock = true;
	});
	const ev2 = buildFakeEvent(item);
	internals._onDragStart(ev2);
	assert.notOk(ev2.wasPrevented(), "preventDefault not called after unlock");
	assert.ok(dragStartFiredAfterUnlock, "dragStart fires after unlock");

	tablar.destroy();
});

QUnit.module("Tablar - locked press regression");

QUnit.test("press event still fires on a locked item", async (assert: Assert) => {
	const item = new TablarItem({ key: "a", column: 1, row: 1, locked: true });
	const tablar = new Tablar({ columns: 2, rows: 2, items: [item] });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let pressed = false;
	tablar.attachPress(() => {
		pressed = true;
	});

	tapOnTablar(tablar, item.getDomRef() as HTMLElement);

	assert.ok(pressed, "press fired on locked item");

	tablar.destroy();
});

QUnit.module("Tablar - outer shell rendering");

async function renderTablar(t: Tablar): Promise<HTMLElement> {
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t.getDomRef() as HTMLElement;
}

QUnit.test("outer wrapper has ui5MiscUtilTablar class and no role", async (assert: Assert) => {
	const t = new Tablar({ title: "Labelled" });
	const dom = await renderTablar(t);
	assert.ok(dom.classList.contains("ui5MiscUtilTablar"), "outer wrapper has control class");
	assert.strictEqual(dom.getAttribute("role"), null, "outer wrapper has no role");
	const shell = dom.querySelector(".ui5MiscUtilTablar__shell") as HTMLElement;
	assert.ok(shell, "shell element present");
	assert.strictEqual(
		shell.getAttribute("role"),
		"region",
		"shell carries role=region when labelled",
	);
	const grid = dom.querySelector(".ui5MiscUtilTablar__grid") as HTMLElement;
	assert.ok(grid, "grid element present");
	assert.strictEqual(grid.getAttribute("role"), "list", "grid carries role=list");
	t.destroy();
});

QUnit.test("header omitted when title / header aggregation both empty", async (assert: Assert) => {
	const t = new Tablar();
	const dom = await renderTablar(t);
	assert.strictEqual(dom.querySelector(".ui5MiscUtilTablar__header"), null);
	t.destroy();
});

QUnit.test("header renders when title is set", async (assert: Assert) => {
	const t = new Tablar({ title: "HU-001" });
	const dom = await renderTablar(t);
	const header = dom.querySelector(".ui5MiscUtilTablar__header");
	assert.ok(header);
	assert.strictEqual(header?.querySelector(".ui5MiscUtilTablar__title")?.textContent, "HU-001");
	t.destroy();
});

QUnit.test("subtitle renders only when set", async (assert: Assert) => {
	const t = new Tablar({ title: "X", subtitle: "Mixed batch" });
	const dom = await renderTablar(t);
	assert.strictEqual(
		dom.querySelector(".ui5MiscUtilTablar__subtitle")?.textContent,
		"Mixed batch",
	);
	t.destroy();
});

QUnit.test(
	"shell aria-labelledby resolves to header id when title is set",
	async (assert: Assert) => {
		const t = new Tablar({ title: "Shelf Y" });
		const dom = await renderTablar(t);
		const header = dom.querySelector(".ui5MiscUtilTablar__header") as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilTablar__shell") as HTMLElement;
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
		const t = new Tablar();
		const dom = await renderTablar(t);
		const shell = dom.querySelector(".ui5MiscUtilTablar__shell") as HTMLElement;
		assert.notOk(shell.hasAttribute("role"), "no role on shell when unlabelled");
		assert.notOk(
			shell.hasAttribute("aria-labelledby"),
			"no aria-labelledby when no label source",
		);
		t.destroy();
	},
);

QUnit.test("header aggregation overrides property-based header", async (assert: Assert) => {
	const t = new Tablar({
		title: "Hidden",
		header: [new Text({ text: "Custom header" })],
	});
	const dom = await renderTablar(t);
	const header = dom.querySelector(".ui5MiscUtilTablar__header") as HTMLElement;
	assert.ok(header, "header element present");
	assert.strictEqual(
		header.querySelector(".ui5MiscUtilTablar__title"),
		null,
		"property-based title span is not rendered",
	);
	assert.ok(header.textContent?.includes("Custom header"), "consumer control text is present");
	t.destroy();
});

QUnit.test("design variant class moved from root to shell", async (assert: Assert) => {
	const t = new Tablar({ design: "Blue" });
	const dom = await renderTablar(t);
	const shell = dom.querySelector(".ui5MiscUtilTablar__shell") as HTMLElement;
	assert.ok(
		shell.classList.contains("ui5MiscUtilTablar__shell--design-blue"),
		"shell carries design variant class",
	);
	assert.notOk(
		dom.classList.contains("ui5MiscUtilTablar--design-blue"),
		"root wrapper does not carry design variant class",
	);
	t.destroy();
});

// ============================================================
// Module: Tablar - state class suffix contract
// ============================================================
QUnit.module("Tablar - state class suffix contract");

QUnit.test('default state ("") emits no --{state} class', async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 2, rows: 2, items: [item] });
	const dom = await renderTablar(t);
	const cell = dom.querySelector(`#${item.getId()}`) as HTMLElement;
	const offending = Array.from(cell.classList).filter(
		(c) => c.startsWith("ui5MiscUtilTablarCell--") && !c.endsWith("--locked"),
	);
	assert.deepEqual(offending, [], "No state-suffix class for default state");
	t.destroy();
});

QUnit.test(
	"ValueState state value emits ui5MiscUtilTablarCell--{state}",
	async (assert: Assert) => {
		const item = new TablarItem({ key: "A", column: 1, row: 1, state: "warning" });
		const t = new Tablar({ columns: 2, rows: 2, items: [item] });
		const dom = await renderTablar(t);
		const cell = dom.querySelector(`#${item.getId()}`) as HTMLElement;
		assert.ok(cell.classList.contains("ui5MiscUtilTablarCell--warning"), "warning suffix");
		t.destroy();
	},
);

QUnit.test("custom state string emits as suffix verbatim", async (assert: Assert) => {
	const item = new TablarItem({ key: "A", column: 1, row: 1, state: "consumer-state" });
	const t = new Tablar({ columns: 2, rows: 2, items: [item] });
	const dom = await renderTablar(t);
	const cell = dom.querySelector(`#${item.getId()}`) as HTMLElement;
	assert.ok(
		cell.classList.contains("ui5MiscUtilTablarCell--consumer-state"),
		"Custom state emits verbatim suffix",
	);
	t.destroy();
});

// ============================================================
// Module: Tablar - empty aggregation
// ============================================================
QUnit.module("Tablar - empty aggregation");

QUnit.test("renders without items and without throwing", async (assert: Assert) => {
	const t = new Tablar({ columns: 3, rows: 2 });
	const dom = await renderTablar(t);
	assert.ok(dom, "Tablar with empty items aggregation renders");
	const cells = dom.querySelectorAll(".ui5MiscUtilTablarCell");
	assert.strictEqual(cells.length, 0, "No cells when items aggregation is empty");
	t.destroy();
});

QUnit.test("Home/End on empty aggregation are no-ops", async (assert: Assert) => {
	const t = new Tablar({ columns: 3, rows: 2 });
	await renderTablar(t);
	const tablarInternal = t as unknown as { onsaphome(e: Event): void; onsapend(e: Event): void };
	assert.strictEqual(typeof tablarInternal.onsaphome, "function", "onsaphome defined");
	tablarInternal.onsaphome(new Event("keydown"));
	tablarInternal.onsapend(new Event("keydown"));
	assert.ok(true, "Home/End did not throw on an empty Tablar");
	t.destroy();
});

// ============================================================
// Module: Tablar - renderer clamps misconfigured spans
// ============================================================
QUnit.module("Tablar - renderer clamps misconfigured spans");

QUnit.test(
	"item placed past the right edge renders with clamped grid-column",
	async (assert: Assert) => {
		const item = new TablarItem({ key: "A", column: 2, row: 1, columnSpan: 5 });
		const t = new Tablar({ columns: 3, rows: 2, items: [item] });
		const dom = await renderTablar(t);
		const cell = dom.querySelector(".ui5MiscUtilTablarCell") as HTMLElement;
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
		const item = new TablarItem({ key: "A", column: 1, row: 2, rowSpan: 4 });
		const t = new Tablar({ columns: 3, rows: 2, items: [item] });
		const dom = await renderTablar(t);
		const cell = dom.querySelector(".ui5MiscUtilTablarCell") as HTMLElement;
		assert.strictEqual(
			cell.style.gridRow,
			"2 / span 1",
			"rowSpan clamped from 4 to 1 (grid is 2 tall, anchor at row 2)",
		);
		t.destroy();
	},
);

// ============================================================
// Module: Tablar - dimension setters cancel keyboard drag
// ============================================================
QUnit.module("Tablar - dimension setters cancel keyboard drag");

interface TablarKeyboardDragInternals {
	onsapspace(e: KeyboardEvent): void;
	_keyboardDragState: unknown;
}

QUnit.test("setColumns cancels active keyboard drag", async (assert: Assert) => {
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as TablarKeyboardDragInternals;
	api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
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
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as TablarKeyboardDragInternals;
	api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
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
	const a = new TablarItem({ key: "A", column: 1, row: 1 });
	const t = new Tablar({ columns: 3, rows: 3, dragDropEnabled: true, items: [a] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	(a.getDomRef() as HTMLElement).focus();
	const api = t as unknown as TablarKeyboardDragInternals;
	api.onsapspace(new KeyboardEvent("keydown", { key: " ", code: "Space" }));

	t.setColumns(3);
	assert.ok(api._keyboardDragState, "no-op setter call leaves drag intact");
	t.destroy();
});
