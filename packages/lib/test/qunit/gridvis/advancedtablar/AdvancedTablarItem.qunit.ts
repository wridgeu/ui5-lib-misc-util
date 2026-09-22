import AdvancedTablar from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import AdvancedTablarItem, {
	type $AdvancedTablarItemSettings,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";

function createItem(settings?: $AdvancedTablarItemSettings) {
	return new AdvancedTablarItem(settings);
}

// ============================================================
// Module: AdvancedTablarItem
// ============================================================
QUnit.module("AdvancedTablarItem");

QUnit.test("default property values", (assert: Assert) => {
	const item = new AdvancedTablarItem();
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
// Module: AdvancedTablarItem - getEffectiveSpans() with rotation
// ============================================================
QUnit.module("AdvancedTablarItem - getEffectiveSpans() with rotation");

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

QUnit.module("AdvancedTablarItem - enum type validation");

QUnit.test("Rotation: valid values accepted", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	for (const value of [0, 90, 180, 270]) {
		item.setProperty("rotation", value);
		assert.strictEqual(item.getRotation(), value, `accepts ${value}`);
	}
	item.destroy();
});

QUnit.test("Rotation: invalid value throws", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.throws(
		() => {
			item.setProperty("rotation", 45);
		},
		/rotation/,
		"rejects invalid value with property name in error",
	);
	item.destroy();
});

QUnit.test("Rotation: null resets to default", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	item.setProperty("rotation", 270);
	item.setProperty("rotation", null);
	assert.strictEqual(item.getRotation(), 0, "null resets to default");
	item.destroy();
});

// ============================================================
// Module: AdvancedTablarItem - nested stacking metadata
// ============================================================
QUnit.module("AdvancedTablarItem - nested stacking metadata");

QUnit.test("innerColumns / innerRows default to 1", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.strictEqual(item.getInnerColumns(), 1, "innerColumns defaults to 1");
	assert.strictEqual(item.getInnerRows(), 1, "innerRows defaults to 1");
	item.destroy();
});

QUnit.test("isContainer reflects innerColumns/innerRows", (assert: Assert) => {
	const item = new AdvancedTablarItem();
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

QUnit.test("getStackChildren returns empty when no UI5 parent", (assert: Assert) => {
	const item = createItem({ key: "orphan" });
	assert.deepEqual(item.getStackChildren(), [], "Empty without a UI5 parent");
	item.destroy();
});

QUnit.test("getStackChildren returns direct children only", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child1 = createItem({ key: "c1" });
	const child2 = createItem({ key: "c2" });
	const tablar = new AdvancedTablar();
	tablar.addItem(parent);
	tablar.addItem(child1);
	tablar.addItem(child2);
	child1.setStackParent(parent);
	child2.setStackParent(parent);
	const children = parent.getStackChildren();
	assert.strictEqual(children.length, 2, "Two direct children");
	assert.ok(children.includes(child1), "child1 is a direct child");
	assert.ok(children.includes(child2), "child2 is a direct child");
	assert.notOk(children.includes(parent), "parent is not a child of itself");
	tablar.destroy();
});

QUnit.test("getStackChildCount counts direct children", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const c1 = createItem({ key: "c1" });
	const c2 = createItem({ key: "c2" });
	const c3 = createItem({ key: "c3" });
	const tablar = new AdvancedTablar();
	tablar.addItem(parent);
	tablar.addItem(c1);
	tablar.addItem(c2);
	tablar.addItem(c3);
	c1.setStackParent(parent);
	c2.setStackParent(parent);
	c3.setStackParent(parent);
	assert.strictEqual(parent.getStackChildCount(), 3, "Three direct children");
	tablar.destroy();
});

QUnit.test("getStackAncestors walks the chain root-first", (assert: Assert) => {
	const root = createItem({ key: "root", innerColumns: 2, innerRows: 2 });
	const mid = createItem({ key: "mid", innerColumns: 2, innerRows: 2 });
	const leaf = createItem({ key: "leaf" });
	const tablar = new AdvancedTablar();
	tablar.addItem(root);
	tablar.addItem(mid);
	tablar.addItem(leaf);
	mid.setStackParent(root);
	leaf.setStackParent(mid);
	const ancestors = leaf.getStackAncestors();
	assert.strictEqual(ancestors.length, 2, "Two ancestors");
	assert.strictEqual(ancestors[0], root, "First entry is the root ancestor");
	assert.strictEqual(ancestors[1], mid, "Second entry is the immediate parent");
	tablar.destroy();
});

QUnit.test("setStackParent rejects direct cycle", (assert: Assert) => {
	const a = createItem({ key: "a", innerColumns: 2, innerRows: 2 });
	const tablar = new AdvancedTablar();
	tablar.addItem(a);
	assert.throws(
		() => {
			a.setStackParent(a);
		},
		/cycle detected/,
		"Direct self-parenting throws",
	);
	tablar.destroy();
});

QUnit.test("setStackParent rejects transitive cycle", (assert: Assert) => {
	const a = createItem({ key: "a", innerColumns: 2, innerRows: 2 });
	const b = createItem({ key: "b", innerColumns: 2, innerRows: 2 });
	const c = createItem({ key: "c", innerColumns: 2, innerRows: 2 });
	const tablar = new AdvancedTablar();
	tablar.addItem(a);
	tablar.addItem(b);
	tablar.addItem(c);
	b.setStackParent(a);
	c.setStackParent(b);
	assert.throws(
		() => {
			a.setStackParent(c);
		},
		/cycle detected/,
		"Setting a's parent to a transitive descendant throws",
	);
	tablar.destroy();
});

// Regression: cycle detection resolves ids through the element registry,
// which ManagedObject populates before applySettings runs. Wiring a cycle
// before either item reaches a tablar must therefore still throw.
QUnit.test("setStackParent rejects a cycle wired before adoption", (assert: Assert) => {
	const a = createItem({ key: "a", innerColumns: 2, innerRows: 2 });
	const b = createItem({ key: "b", innerColumns: 2, innerRows: 2 });
	a.setStackParent(b);
	assert.throws(
		() => {
			b.setStackParent(a);
		},
		/cycle detected/,
		"Closing the loop throws even though neither item has a UI5 parent",
	);
	assert.notOk(b.getStackParent(), "Rejected association is not written");
	a.destroy();
	b.destroy();
});

QUnit.test("setStackParent resolves an id across tablars", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const tablarA = new AdvancedTablar();
	const tablarB = new AdvancedTablar();
	tablarA.addItem(parent);
	tablarB.addItem(child);
	child.setStackParent(parent.getId());
	assert.deepEqual(
		child.getStackAncestors(),
		[parent],
		"Upward walk resolves through the registry, not the owning tablar",
	);
	assert.deepEqual(
		parent.getStackChildren(),
		[],
		"Downward view stays scoped to the parent's own tablar, so it never renders",
	);
	tablarA.destroy();
	tablarB.destroy();
});

QUnit.test("setStackParent accepts null/undefined to clear", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const tablar = new AdvancedTablar();
	tablar.addItem(parent);
	tablar.addItem(child);
	child.setStackParent(parent);
	assert.strictEqual(child.getStackParent(), parent.getId(), "Parent association set");
	child.setStackParent(null);
	assert.strictEqual(child.getStackParent(), null, "null clears the association");
	child.setStackParent(parent);
	assert.strictEqual(child.getStackParent(), parent.getId(), "re-set succeeds");
	child.setStackParent(undefined);
	assert.strictEqual(child.getStackParent(), null, "undefined clears the association");
	tablar.destroy();
});

QUnit.test("setStackParent accepts string id", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const tablar = new AdvancedTablar();
	tablar.addItem(parent);
	tablar.addItem(child);
	child.setStackParent(parent.getId());
	assert.strictEqual(
		child.getStackParent(),
		parent.getId(),
		"Passing the parent's id is honoured",
	);
	tablar.destroy();
});
