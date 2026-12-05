import Log from "sap/base/Log";
import CellGrid from "ui5/misc/util/spatial/cellgrid/CellGrid";
import CellGridItem, {
	type $CellGridItemSettings,
} from "ui5/misc/util/spatial/cellgrid/CellGridItem";

// Assert on keys, never on control references: wdio-qunit-service
// serialises the actual value on failure, and a control's object graph is
// cyclic - the whole suite then reports no per-test detail. Mirrors the
// helper in CellGrid.qunit.ts.
const keysOf = (items: CellGridItem[]): string[] => items.map((it) => it.getKey());

function createItem(settings?: $CellGridItemSettings) {
	return new CellGridItem(settings);
}

// ============================================================
// Module: CellGridItem
// ============================================================
QUnit.module("CellGridItem");

QUnit.test("default property values", (assert: Assert) => {
	const item = new CellGridItem();
	assert.strictEqual(item.getKey(), "", "Default key");
	assert.strictEqual(item.getColumn(), 1, "Default column");
	assert.strictEqual(item.getRow(), 1, "Default row");
	assert.strictEqual(item.getColumnSpan(), 1, "Default columnSpan");
	assert.strictEqual(item.getRowSpan(), 1, "Default rowSpan");
	assert.strictEqual(item.getTitle(), "", "Default title");
	assert.strictEqual(item.getSubtitle(), "", "Default subtitle");
	assert.strictEqual(item.getState(), "", "Default state");
	assert.strictEqual(item.getResizable(), true, "Default resizable");
	item.destroy();
});

// ============================================================
// Module: CellGridItem - getEffectiveSpans() with rotation
// ============================================================
QUnit.module("CellGridItem - getEffectiveSpans() with rotation");

QUnit.test("rotation 0 preserves spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 0 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 3, rowSpan: 2 }, "Spans unchanged at rotation 0");
	item.destroy();
});

QUnit.test("rotation 90 swaps spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 90 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 2, rowSpan: 3 }, "Spans swapped at rotation 90");
	item.destroy();
});

QUnit.test("rotation 180 preserves spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 180 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 3, rowSpan: 2 }, "Spans unchanged at rotation 180");
	item.destroy();
});

QUnit.test("rotation 270 swaps spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 270 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 2, rowSpan: 3 }, "Spans swapped at rotation 270");
	item.destroy();
});

QUnit.test("default rotation is 0 and preserves spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 4, rowSpan: 1 });
	assert.strictEqual(item.getRotation(), 0, "Default rotation is 0");
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 4, rowSpan: 1 }, "Spans unchanged at default rotation");
	item.destroy();
});

QUnit.module("CellGridItem - enum type validation");

QUnit.test("Rotation: valid values accepted", (assert: Assert) => {
	const item = new CellGridItem();
	for (const value of [0, 90, 180, 270]) {
		item.setProperty("rotation", value);
		assert.strictEqual(item.getRotation(), value, `accepts ${value}`);
	}
	item.destroy();
});

QUnit.test("Rotation: invalid value throws", (assert: Assert) => {
	const item = new CellGridItem();
	assert.throws(
		() => {
			item.setProperty("rotation", 45);
		},
		/rotation/,
		"rejects invalid value with property name in error",
	);
	item.destroy();
});

// ============================================================
// Module: CellGridItem - nesting metadata
// ============================================================
QUnit.module("CellGridItem - nesting metadata");

QUnit.test("innerColumns / innerRows default to 1", (assert: Assert) => {
	const item = new CellGridItem();
	assert.strictEqual(item.getInnerColumns(), 1, "innerColumns defaults to 1");
	assert.strictEqual(item.getInnerRows(), 1, "innerRows defaults to 1");
	item.destroy();
});

QUnit.test("isContainer reflects innerColumns/innerRows", (assert: Assert) => {
	const item = new CellGridItem();
	assert.strictEqual(item.isContainer(), false, "atomic by default (1x1)");
	item.setProperty("innerColumns", 2);
	assert.strictEqual(item.isContainer(), true, "innerColumns > 1 makes it a container");
	item.setProperty("innerColumns", 1);
	item.setProperty("innerRows", 2);
	assert.strictEqual(item.isContainer(), true, "innerRows > 1 makes it a container");
	item.setProperty("innerRows", 1);
	assert.strictEqual(item.isContainer(), false, "back to atomic when both are 1");
	item.destroy();
});

QUnit.test("getChildItems returns empty when no UI5 parent", (assert: Assert) => {
	const item = createItem({ key: "orphan" });
	assert.deepEqual(keysOf(item.getChildItems()), [], "Empty without a UI5 parent");
	item.destroy();
});

QUnit.test("getChildItems returns direct children only", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child1 = createItem({ key: "c1" });
	const child2 = createItem({ key: "c2" });
	const cellGrid = new CellGrid();
	cellGrid.addItem(parent);
	cellGrid.addItem(child1);
	cellGrid.addItem(child2);
	child1.setParentKey(parent.getKey());
	child2.setParentKey(parent.getKey());
	const children = parent.getChildItems();
	assert.strictEqual(children.length, 2, "Two direct children");
	assert.strictEqual(parent.getChildItemCount(), 2, "getChildItemCount reports the same");
	assert.ok(children.includes(child1), "child1 is a direct child");
	assert.ok(children.includes(child2), "child2 is a direct child");
	assert.notOk(children.includes(parent), "parent is not a child of itself");
	cellGrid.destroy();
});

QUnit.test("getAncestorItems walks the chain root-first", (assert: Assert) => {
	const root = createItem({ key: "root", innerColumns: 2, innerRows: 2 });
	const mid = createItem({ key: "mid", innerColumns: 2, innerRows: 2 });
	const leaf = createItem({ key: "leaf" });
	const cellGrid = new CellGrid();
	cellGrid.addItem(root);
	cellGrid.addItem(mid);
	cellGrid.addItem(leaf);
	mid.setParentKey(root.getKey());
	leaf.setParentKey(mid.getKey());
	const ancestors = leaf.getAncestorItems();
	assert.strictEqual(ancestors.length, 2, "Two ancestors");
	assert.strictEqual(ancestors[0], root, "First entry is the root ancestor");
	assert.strictEqual(ancestors[1], mid, "Second entry is the immediate parent");
	cellGrid.destroy();
});

QUnit.test(
	"a key naming the item itself resolves to the root frame",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const a = createItem({ key: "a", innerColumns: 2, innerRows: 2 });
		const cellGrid = new CellGrid();
		cellGrid.addItem(a);

		a.setParentKey("a");

		assert.deepEqual(
			keysOf(a.getAncestorItems()),
			[],
			"Self-reference leaves the item at root level",
		);
		assert.deepEqual(keysOf(a.getChildItems()), [], "The item is not its own child");
		const call = warningStub.getCalls().find((c) => String(c.args[0]).includes("names itself"));
		assert.ok(call, "Log.warning reports the self-reference");
		assert.ok(String(call!.args[0]).includes("'a'"), "Warning names the offending key");
		cellGrid.destroy();
	},
);

QUnit.test(
	"a cycle resolves its members to the root frame",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const a = createItem({ key: "a", innerColumns: 2, innerRows: 2 });
		const b = createItem({ key: "b", innerColumns: 2, innerRows: 2 });
		const c = createItem({ key: "c", innerColumns: 2, innerRows: 2 });
		const cellGrid = new CellGrid();
		cellGrid.addItem(a);
		cellGrid.addItem(b);
		cellGrid.addItem(c);

		b.setParentKey("a");
		c.setParentKey("b");
		// Closes the loop a -> c -> b -> a. A bound property receives values in
		// whatever order the model applies them, so this must not throw.
		a.setParentKey("c");

		// Every member of a cycle resolves to a descendant of itself, so the
		// whole cycle disbands rather than one arbitrary link breaking. That
		// makes the outcome independent of aggregation order, which matters
		// when the values arrive from a binding.
		assert.deepEqual(keysOf(a.getAncestorItems()), [], "a drops to root");
		assert.deepEqual(keysOf(b.getAncestorItems()), [], "b drops to root");
		assert.deepEqual(keysOf(c.getAncestorItems()), [], "c drops to root");
		const call = warningStub.getCalls().find((x) => String(x.args[0]).includes("cycle"));
		assert.ok(call, "Log.warning reports the cycle");
		assert.ok(
			String(call!.args[0]).includes("'a'") && String(call!.args[0]).includes("'c'"),
			"Warning names both ends of the cycle",
		);
		cellGrid.destroy();
	},
);

QUnit.test("a key naming nothing resolves to the root frame", (assert: Assert) => {
	const child = createItem({ key: "c" });
	const cellGrid = new CellGrid();
	cellGrid.addItem(child);

	// The primary real-data path, not a fallback: a root-level row of a
	// service whose parent column is always populated names its frame.
	child.setParentKey("no-such-item");

	assert.deepEqual(keysOf(child.getAncestorItems()), [], "Unmatched key leaves the item at root");
	cellGrid.destroy();
});

QUnit.test("a key naming the owning grid resolves to the root frame", (assert: Assert) => {
	const child = createItem({ key: "c" });
	const cellGrid = new CellGrid();
	cellGrid.setKey("TRAY-1");
	cellGrid.addItem(child);

	child.setParentKey("TRAY-1");

	assert.deepEqual(keysOf(child.getAncestorItems()), [], "The grid's own key means root");
	cellGrid.destroy();
});

QUnit.test("an empty key places the item at root level", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const cellGrid = new CellGrid();
	cellGrid.addItem(parent);
	cellGrid.addItem(child);

	child.setParentKey("p");
	assert.deepEqual(keysOf(parent.getChildItems()), [child.getKey()], "Child adopted");
	child.setParentKey("");
	assert.deepEqual(keysOf(parent.getChildItems()), [], "Emptying the key releases the child");
	assert.deepEqual(keysOf(child.getAncestorItems()), [], "Child is back at root level");
	cellGrid.destroy();
});

QUnit.test("resolution is scoped to the owning grid", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const basicCellGridA = new CellGrid();
	const basicCellGridB = new CellGrid();
	basicCellGridA.addItem(parent);
	basicCellGridB.addItem(child);

	child.setParentKey("p");

	assert.deepEqual(
		keysOf(child.getAncestorItems()),
		[],
		"A key index only covers its own grid's items, so a foreign parent never resolves",
	);
	assert.deepEqual(keysOf(parent.getChildItems()), [], "And the foreign child is never adopted");
	basicCellGridA.destroy();
	basicCellGridB.destroy();
});

QUnit.test(
	"a duplicate key resolves to the first item declaring it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const first = createItem({ key: "dup", innerColumns: 2, innerRows: 2 });
		const second = createItem({ key: "dup", innerColumns: 2, innerRows: 2 });
		const child = createItem({ key: "c" });
		const cellGrid = new CellGrid();
		cellGrid.addItem(first);
		cellGrid.addItem(second);
		cellGrid.addItem(child);

		child.setParentKey("dup");

		assert.deepEqual(
			keysOf(first.getChildItems()),
			[child.getKey()],
			"The first item with the key wins",
		);
		assert.deepEqual(keysOf(second.getChildItems()), [], "The later duplicate adopts nothing");
		const call = warningStub
			.getCalls()
			.find((c) => String(c.args[0]).includes("duplicate item key"));
		assert.ok(call, "Log.warning reports the duplicate");
		assert.ok(String(call!.args[0]).includes("'dup'"), "Warning names the duplicated key");
		cellGrid.destroy();
	},
);

QUnit.test("an invisible item takes no part in nesting relations", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const cellGrid = new CellGrid();
	cellGrid.addItem(parent);
	cellGrid.addItem(child);
	child.setParentKey("p");

	child.setProperty("visible", false);
	assert.deepEqual(keysOf(parent.getChildItems()), [], "An absent child is not reported");
	assert.deepEqual(
		child.getAncestorItems().map((it) => it.getKey()),
		["p"],
		"Its structural parent is still resolvable for consumer queries",
	);

	child.setProperty("visible", true);
	assert.deepEqual(
		keysOf(parent.getChildItems()),
		[child.getKey()],
		"Visible again, adopted again",
	);
	cellGrid.destroy();
});

QUnit.test(
	"innerColumns and innerRows clamp non-positive values to 1 with a warning",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warnStub = this.stub(Log, "warning");
		const item = createItem({ key: "c", innerColumns: 0, innerRows: -3 });
		assert.strictEqual(item.getInnerColumns(), 1, "innerColumns <= 0 clamped to 1");
		assert.strictEqual(item.getInnerRows(), 1, "innerRows <= 0 clamped to 1");
		assert.strictEqual(warnStub.callCount, 2, "Log.warning emitted for each clamped dimension");
		item.destroy();
	},
);
