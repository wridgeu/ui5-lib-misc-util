sap.ui.define(
	["ui5/misc/util/messageBoxSequencer/MessageBoxSequencer"],
	(
		MessageBoxSequencer: typeof import("ui5/misc/util/messageBoxSequencer/MessageBoxSequencer").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		module("MessageBoxSequencer", () => {
			test("should be loadable", (assert) => {
				assert.ok(MessageBoxSequencer, "Module is loaded");
			});

			test("creates unique dialog ID per instance", (assert) => {
				const seq1 = new MessageBoxSequencer();
				const seq2 = new MessageBoxSequencer();

				const id1 = (seq1 as any).dialogId;
				const id2 = (seq2 as any).dialogId;

				assert.ok(id1.startsWith("__MessageBoxSequencer-"), "ID has correct prefix");
				assert.ok(id2.startsWith("__MessageBoxSequencer-"), "ID has correct prefix");
				assert.notStrictEqual(id1, id2, "IDs are unique across instances");

				seq1.destroy();
				seq2.destroy();
			});

			test("destroy clears queue", (assert) => {
				const seq = new MessageBoxSequencer();
				(seq as any).messageQueue = [{ message: "msg1" }, { message: "msg2" }];

				seq.destroy();

				assert.strictEqual((seq as any).messageQueue.length, 0, "Queue cleared on destroy");
			});
		});
	},
);
