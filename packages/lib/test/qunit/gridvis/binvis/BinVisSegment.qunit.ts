sap.ui.define(
	["ui5/misc/util/gridvis/binvis/BinVisSegment", "sap/m/Text"],
	(
		BinVisSegment: typeof import("ui5/misc/util/gridvis/binvis/BinVisSegment").default,
		Text: typeof import("sap/m/Text").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		const createSegment = (settings?: Record<string, unknown>) =>
			new (BinVisSegment as any)(settings) as InstanceType<typeof BinVisSegment>;

		module("BinVisSegment", () => {
			test("should be loadable", (assert) => {
				assert.ok(BinVisSegment, "Module loaded");
			});

			test("default property values", (assert) => {
				const seg = new BinVisSegment();
				assert.strictEqual(seg.getKey(), "", "Default key");
				assert.strictEqual(seg.getTitle(), "", "Default title");
				assert.strictEqual(seg.getSubtitle(), "", "Default subtitle");
				assert.strictEqual(seg.getState(), "", "Default state");
				seg.destroy();
			});
		});

		// =================================================================
		// Comprehensive additional tests
		// =================================================================

		module("BinVisSegment - property setters and getters", () => {
			test("key property: get and set", (assert) => {
				const seg = createSegment({ key: "initial" });
				assert.strictEqual(seg.getKey(), "initial", "Initial key");
				seg.setProperty("key", "updated");
				assert.strictEqual(seg.getKey(), "updated", "Updated key");
				seg.destroy();
			});

			test("title property: get and set", (assert) => {
				const seg = createSegment({ title: "Hello" });
				assert.strictEqual(seg.getTitle(), "Hello", "Initial title");
				seg.setProperty("title", "World");
				assert.strictEqual(seg.getTitle(), "World", "Updated title");
				seg.destroy();
			});

			test("subtitle property: get and set", (assert) => {
				const seg = createSegment({ subtitle: "Sub A" });
				assert.strictEqual(seg.getSubtitle(), "Sub A", "Initial subtitle");
				seg.setProperty("subtitle", "Sub B");
				assert.strictEqual(seg.getSubtitle(), "Sub B", "Updated subtitle");
				seg.destroy();
			});

			test("state property: get and set with various values", (assert) => {
				const seg = createSegment({ state: "Error" });
				assert.strictEqual(seg.getState(), "Error", "Error state");

				seg.setProperty("state", "Warning");
				assert.strictEqual(seg.getState(), "Warning", "Warning state");

				seg.setProperty("state", "Success");
				assert.strictEqual(seg.getState(), "Success", "Success state");

				seg.setProperty("state", "Information");
				assert.strictEqual(seg.getState(), "Information", "Information state");

				seg.setProperty("state", "");
				assert.strictEqual(seg.getState(), "", "Empty state");
				seg.destroy();
			});

			test("constructor with all properties", (assert) => {
				const seg = createSegment({
					key: "seg-1",
					title: "Segment One",
					subtitle: "First segment",
					state: "Success",
				});
				assert.strictEqual(seg.getKey(), "seg-1", "Key from constructor");
				assert.strictEqual(seg.getTitle(), "Segment One", "Title from constructor");
				assert.strictEqual(seg.getSubtitle(), "First segment", "Subtitle from constructor");
				assert.strictEqual(seg.getState(), "Success", "State from constructor");
				seg.destroy();
			});
		});

		module("BinVisSegment - content aggregation", () => {
			test("getContent returns empty array by default", (assert) => {
				const seg = new BinVisSegment();
				assert.deepEqual(seg.getContent(), [], "Empty content");
				seg.destroy();
			});

			test("addContent and getContent", (assert) => {
				const seg = new BinVisSegment();
				const text = new Text({ text: "Hello" });
				(seg as any).addContent(text);
				assert.strictEqual(seg.getContent().length, 1, "One content item");
				assert.strictEqual(seg.getContent()[0], text, "Correct content");
				seg.destroy();
			});

			test("multiple content items", (assert) => {
				const seg = new BinVisSegment();
				const t1 = new Text({ text: "A" });
				const t2 = new Text({ text: "B" });
				const t3 = new Text({ text: "C" });
				(seg as any).addContent(t1);
				(seg as any).addContent(t2);
				(seg as any).addContent(t3);
				assert.strictEqual(seg.getContent().length, 3, "Three content items");
				seg.destroy();
			});

			test("removeContent", (assert) => {
				const seg = new BinVisSegment();
				const text = new Text({ text: "Hello" });
				(seg as any).addContent(text);
				(seg as any).removeContent(text);
				assert.strictEqual(seg.getContent().length, 0, "Content removed");
				text.destroy();
				seg.destroy();
			});

			test("destroyContent removes all", (assert) => {
				const seg = new BinVisSegment();
				const t1 = new Text({ text: "A" });
				const t2 = new Text({ text: "B" });
				(seg as any).addContent(t1);
				(seg as any).addContent(t2);
				assert.strictEqual(seg.getContent().length, 2, "Two items before destroy");
				(seg as any).destroyContent();
				assert.strictEqual(seg.getContent().length, 0, "All content destroyed");
				seg.destroy();
			});
		});
	},
);
