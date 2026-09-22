import Log from "sap/base/Log";
import AdvancedTablar from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import AdvancedTablarItem, {
	type $AdvancedTablarItemSettings,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";

// Assert on keys, never on control references: wdio-qunit-service
// serialises the actual value on failure, and a control's object graph is
// cyclic - the whole suite then reports no per-test detail. Mirrors the
// helper in AdvancedTablar.qunit.ts.
const keysOf = (items: AdvancedTablarItem[]): string[] => items.map((it) => it.getKey());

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
	assert.deepEqual(keysOf(item.getStackChildren()), [], "Empty without a UI5 parent");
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
	child1.setStackParentKey(parent.getKey());
	child2.setStackParentKey(parent.getKey());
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
	c1.setStackParentKey(parent.getKey());
	c2.setStackParentKey(parent.getKey());
	c3.setStackParentKey(parent.getKey());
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
	mid.setStackParentKey(root.getKey());
	leaf.setStackParentKey(mid.getKey());
	const ancestors = leaf.getStackAncestors();
	assert.strictEqual(ancestors.length, 2, "Two ancestors");
	assert.strictEqual(ancestors[0], root, "First entry is the root ancestor");
	assert.strictEqual(ancestors[1], mid, "Second entry is the immediate parent");
	tablar.destroy();
});

QUnit.test(
	"a key naming the item itself resolves to the root frame",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const a = createItem({ key: "a", innerColumns: 2, innerRows: 2 });
		const tablar = new AdvancedTablar();
		tablar.addItem(a);

		a.setStackParentKey("a");

		assert.deepEqual(
			keysOf(a.getStackAncestors()),
			[],
			"Self-reference leaves the item at root level",
		);
		assert.deepEqual(keysOf(a.getStackChildren()), [], "The item is not its own child");
		const call = warningStub.getCalls().find((c) => String(c.args[0]).includes("names itself"));
		assert.ok(call, "Log.warning reports the self-reference");
		assert.ok(String(call!.args[0]).includes("'a'"), "Warning names the offending key");
		tablar.destroy();
	},
);

QUnit.test(
	"a cycle resolves its members to the root frame",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const a = createItem({ key: "a", innerColumns: 2, innerRows: 2 });
		const b = createItem({ key: "b", innerColumns: 2, innerRows: 2 });
		const c = createItem({ key: "c", innerColumns: 2, innerRows: 2 });
		const tablar = new AdvancedTablar();
		tablar.addItem(a);
		tablar.addItem(b);
		tablar.addItem(c);

		b.setStackParentKey("a");
		c.setStackParentKey("b");
		// Closes the loop a -> c -> b -> a. A bound property receives values in
		// whatever order the model applies them, so this must not throw.
		a.setStackParentKey("c");

		// Every member of a cycle resolves to a descendant of itself, so the
		// whole cycle disbands rather than one arbitrary link breaking. That
		// makes the outcome independent of aggregation order, which matters
		// when the values arrive from a binding.
		assert.deepEqual(keysOf(a.getStackAncestors()), [], "a drops to root");
		assert.deepEqual(keysOf(b.getStackAncestors()), [], "b drops to root");
		assert.deepEqual(keysOf(c.getStackAncestors()), [], "c drops to root");
		const call = warningStub.getCalls().find((x) => String(x.args[0]).includes("cycle"));
		assert.ok(call, "Log.warning reports the cycle");
		assert.ok(
			String(call!.args[0]).includes("'a'") && String(call!.args[0]).includes("'c'"),
			"Warning names both ends of the cycle",
		);
		tablar.destroy();
	},
);

QUnit.test("a key naming nothing resolves to the root frame", (assert: Assert) => {
	const child = createItem({ key: "c" });
	const tablar = new AdvancedTablar();
	tablar.addItem(child);

	// The primary real-data path, not a fallback: a root-level row of a
	// service whose parent column is always populated names its frame.
	child.setStackParentKey("no-such-item");

	assert.deepEqual(
		keysOf(child.getStackAncestors()),
		[],
		"Unmatched key leaves the item at root",
	);
	tablar.destroy();
});

QUnit.test("a key naming the owning tablar resolves to the root frame", (assert: Assert) => {
	const child = createItem({ key: "c" });
	const tablar = new AdvancedTablar();
	tablar.setKey("TRAY-1");
	tablar.addItem(child);

	child.setStackParentKey("TRAY-1");

	assert.deepEqual(keysOf(child.getStackAncestors()), [], "The tablar's own key means root");
	tablar.destroy();
});

QUnit.test("an empty key places the item at root level", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const tablar = new AdvancedTablar();
	tablar.addItem(parent);
	tablar.addItem(child);

	child.setStackParentKey("p");
	assert.deepEqual(keysOf(parent.getStackChildren()), [child.getKey()], "Child adopted");
	child.setStackParentKey("");
	assert.deepEqual(keysOf(parent.getStackChildren()), [], "Emptying the key releases the child");
	assert.deepEqual(keysOf(child.getStackAncestors()), [], "Child is back at root level");
	tablar.destroy();
});

QUnit.test("resolution is scoped to the owning tablar", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const tablarA = new AdvancedTablar();
	const tablarB = new AdvancedTablar();
	tablarA.addItem(parent);
	tablarB.addItem(child);

	child.setStackParentKey("p");

	assert.deepEqual(
		keysOf(child.getStackAncestors()),
		[],
		"A key index only covers its own tablar's items, so a foreign parent never resolves",
	);
	assert.deepEqual(
		keysOf(parent.getStackChildren()),
		[],
		"And the foreign child is never adopted",
	);
	tablarA.destroy();
	tablarB.destroy();
});

QUnit.test(
	"a duplicate key resolves to the first item declaring it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const first = createItem({ key: "dup", innerColumns: 2, innerRows: 2 });
		const second = createItem({ key: "dup", innerColumns: 2, innerRows: 2 });
		const child = createItem({ key: "c" });
		const tablar = new AdvancedTablar();
		tablar.addItem(first);
		tablar.addItem(second);
		tablar.addItem(child);

		child.setStackParentKey("dup");

		assert.deepEqual(
			keysOf(first.getStackChildren()),
			[child.getKey()],
			"The first item with the key wins",
		);
		assert.deepEqual(
			keysOf(second.getStackChildren()),
			[],
			"The later duplicate adopts nothing",
		);
		const call = warningStub
			.getCalls()
			.find((c) => String(c.args[0]).includes("duplicate item key"));
		assert.ok(call, "Log.warning reports the duplicate");
		assert.ok(String(call!.args[0]).includes("'dup'"), "Warning names the duplicated key");
		tablar.destroy();
	},
);

QUnit.test("a non-present item takes no part in stack relations", (assert: Assert) => {
	const parent = createItem({ key: "p", innerColumns: 2, innerRows: 2 });
	const child = createItem({ key: "c" });
	const tablar = new AdvancedTablar();
	tablar.addItem(parent);
	tablar.addItem(child);
	child.setStackParentKey("p");

	child.setProperty("present", false);
	assert.deepEqual(keysOf(parent.getStackChildren()), [], "An absent child is not reported");
	assert.deepEqual(
		child.getStackAncestors().map((it) => it.getKey()),
		["p"],
		"Its structural parent is still resolvable for consumer queries",
	);

	child.setProperty("present", true);
	assert.deepEqual(
		keysOf(parent.getStackChildren()),
		[child.getKey()],
		"Present again, adopted again",
	);
	tablar.destroy();
});
