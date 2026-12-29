import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import Popover from "sap/m/Popover";
import ResponsivePopover from "sap/m/ResponsivePopover";
import Text from "sap/m/Text";
import VBox from "sap/m/VBox";
import Log from "sap/base/Log";
import ManagedObject from "sap/ui/base/ManagedObject";
import Lib from "sap/ui/core/Lib";
import JSONModel from "sap/ui/model/json/JSONModel";
import ResourceModel from "sap/ui/model/resource/ResourceModel";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";

import DialogManager from "ui5/misc/util/dialog/DialogManager";
import DialogProvider, {
	type CacheMode,
	type DialogOpenProperties,
} from "ui5/misc/util/dialog/DialogProvider";
import Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import type View from "sap/ui/core/mvc/View";

function createOwnerComponent(): Component {
	return {
		getManifestEntry: () => "test.app",
		getModel: () => undefined,
		runAsOwner: (fn: () => unknown) => fn(),
	} as unknown as Component;
}

// `View` is abstract: a VBox owner provides the dependent API, and `createId`
// (View-only) is patched on. The generated id keeps a test that throws before
// its cleanup from colliding with later tests.
function createOwnerView(): VBox {
	const view = new VBox();
	const vw = view as unknown as { createId(sId: string): string; getController(): undefined };
	vw.createId = (sId: string) => `${view.getId()}--${sId}`;
	vw.getController = () => undefined;
	return view;
}

function createProvider(owner: VBox, props: Partial<DialogOpenProperties> = {}): DialogProvider {
	return new DialogProvider(createOwnerComponent(), {
		id: "testDialog",
		owner: owner as unknown as View,
		content: () => new Text({ text: "hello" }),
		...props,
	} as DialogOpenProperties);
}

interface DialogProviderContentInternals {
	_dialog: Dialog | Popover | ResponsivePopover | null;
	_isOpened: boolean;
	_opening: string;
	_closeFired: boolean;
}

const internals = (p: InstanceType<typeof DialogProvider>) =>
	p as unknown as DialogProviderContentInternals;

// Logger instances delegate to the static Log methods.
const stubProviderLog = (sandbox: sinon.SinonSandbox, level: "warning" | "error") =>
	sandbox
		.stub(Log, level)
		.withArgs(sinon.match.any, sinon.match.any, "ui5.misc.util.dialog.DialogProvider");

QUnit.module("DialogProvider content mode");

QUnit.test("opens a sap.m.Dialog from content", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = createProvider(view);

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	assert.ok(dialog instanceof Dialog, "Dialog is a sap.m.Dialog");
	assert.deepEqual(
		view.getDependents().map((d) => d.getId()),
		[dialog.getId()],
		"Dialog attached to owner as dependent",
	);

	provider.destroy();
	view.destroy();
});

QUnit.test("accepts content: Control[]", async (assert: Assert) => {
	const view = createOwnerView();
	const a = new Text({ text: "a" });
	const b = new Text({ text: "b" });
	const provider = createProvider(view, { content: () => [a, b] });

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	assert.deepEqual(
		dialog.getContent().map((c) => c.getId()),
		[a.getId(), b.getId()],
		"Both controls in the dialog content aggregation",
	);

	provider.destroy();
	view.destroy();
});

QUnit.test("configure(overlay) runs after build, before open", async (assert: Assert) => {
	const view = createOwnerView();
	let callCount = 0;
	let observedAtCall: Dialog | undefined;
	let openStateAtCall: boolean | undefined;
	const provider = createProvider(view, {
		configure: (overlay: Dialog) => {
			callCount += 1;
			observedAtCall = overlay;
			openStateAtCall = overlay.isOpen();
		},
	});

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	assert.strictEqual(callCount, 1, "configure ran exactly once");
	assert.ok(observedAtCall === dialog, "configure observed the built overlay");
	assert.strictEqual(openStateAtCall, false, "configure ran before open");

	provider.destroy();
	view.destroy();
});

QUnit.test(
	"beginButton.press receives overlay shell and close helper closes the dialog",
	async (assert: Assert) => {
		const view = createOwnerView();
		let seenOverlay: Dialog | undefined;
		const provider = createProvider(view, {
			overlayType: "Dialog",
			beginButton: {
				text: "OK",
				press: (_event, close, overlay) => {
					seenOverlay = overlay;
					close();
				},
			},
		});
		let beforeCloseCalls = 0;
		provider.on("beforeClose", () => {
			beforeCloseCalls += 1;
		});

		await provider.open();
		await nextUIUpdate();

		const dialog = internals(provider)._dialog as Dialog;
		const button = dialog.getBeginButton() as Button;
		button.firePress();
		assert.strictEqual(
			seenOverlay,
			dialog,
			"press receives the built Dialog overlay as 3rd arg",
		);
		assert.strictEqual(beforeCloseCalls, 1, "The close helper closed the dialog");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test("endButton accepts press with no close call", async (assert: Assert) => {
	const view = createOwnerView();
	let calls = 0;
	const provider = createProvider(view, {
		endButton: {
			text: "Cancel",
			press: () => {
				calls += 1;
			},
		},
	});

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	const button = dialog.getEndButton() as Button;
	button.firePress();
	assert.strictEqual(calls, 1, "endButton press invoked");

	provider.destroy();
	view.destroy();
});

QUnit.test("footer button without press builds and opens", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = createProvider(view, { endButton: { text: "Close" } });

	await provider.open();

	const dialog = internals(provider)._dialog as Dialog;
	assert.strictEqual((dialog.getEndButton() as Button).getText(), "Close", "End button built");

	provider.destroy();
	view.destroy();
});

QUnit.test(
	"overlayType: Popover constructs sap.m.Popover anchored to dockingControl",
	async (assert: Assert) => {
		const view = createOwnerView();
		const anchor = new Button({ text: "anchor" });
		anchor.placeAt("qunit-fixture");
		await nextUIUpdate();

		const provider = createProvider(view, {
			dockingControl: anchor,
			overlayType: "Popover",
			placement: "Bottom",
			dependentTarget: "control",
		});

		await provider.open();
		await nextUIUpdate();

		const popover = internals(provider)._dialog as Popover;
		assert.ok(popover instanceof Popover, "Overlay is a sap.m.Popover");
		assert.strictEqual(popover.getPlacement(), "Bottom", "Placement propagated");
		assert.deepEqual(
			anchor.getDependents().map((d) => d.getId()),
			[popover.getId()],
			"Popover attached to dockingControl as dependent",
		);

		provider.destroy();
		anchor.destroy();
		view.destroy();
	},
);

QUnit.test(
	"overlayType: ResponsivePopover constructs sap.m.ResponsivePopover with buttons",
	async (assert: Assert) => {
		const view = createOwnerView();
		const anchor = new Button({ text: "anchor" });
		anchor.placeAt("qunit-fixture");
		await nextUIUpdate();

		const provider = createProvider(view, {
			dockingControl: anchor,
			overlayType: "ResponsivePopover",
			placement: "Top",
			dependentTarget: "control",
			beginButton: { text: "OK" },
		});

		await provider.open();
		await nextUIUpdate();

		const rp = internals(provider)._dialog as ResponsivePopover;
		assert.ok(rp instanceof ResponsivePopover, "Overlay is a sap.m.ResponsivePopover");
		assert.strictEqual(rp.getPlacement(), "Top", "Placement propagated");
		assert.ok(rp.getBeginButton() instanceof Button, "beginButton present");

		provider.destroy();
		anchor.destroy();
		view.destroy();
	},
);

for (const overlayType of ["Dialog", "Popover", "ResponsivePopover"] as const) {
	QUnit.test(
		`${overlayType} content is padded, not flush against the overlay edges`,
		async (assert: Assert) => {
			const view = createOwnerView();
			const anchor = new Button({ text: "anchor" });
			anchor.placeAt("qunit-fixture");
			await nextUIUpdate();
			const provider = createProvider(view, {
				overlayType,
				dockingControl: anchor,
			});

			await provider.open();
			await nextUIUpdate();

			const overlay = internals(provider)._dialog as Dialog | Popover | ResponsivePopover;
			// Only the class is asserted: whether it renders as padding is UI5's
			// CSS, and this page runs with Dialog._bPaddingByDefault true (legacy
			// compat default), where even a bare shell is padded. Asserting
			// computed padding here would pass with or without the class.
			assert.strictEqual(
				overlay.hasStyleClass("sapUiContentPadding"),
				true,
				"UI5's content-padding class is applied to the built shell",
			);

			provider.destroy();
			anchor.destroy();
			view.destroy();
		},
	);
}

QUnit.test(
	"configure can drop the content padding for full-bleed content",
	async (assert: Assert) => {
		const view = createOwnerView();
		let paddedInConfigure: boolean | undefined;
		const provider = createProvider(view, {
			configure: (overlay: Dialog) => {
				paddedInConfigure = overlay.hasStyleClass("sapUiContentPadding");
				overlay.removeStyleClass("sapUiContentPadding");
			},
		});

		await provider.open();
		await nextUIUpdate();

		const dialog = internals(provider)._dialog as Dialog;
		assert.strictEqual(
			paddedInConfigure,
			true,
			"The provider applies the class before configure runs",
		);
		assert.strictEqual(
			dialog.hasStyleClass("sapUiContentPadding"),
			false,
			"So configure can remove it again",
		);

		provider.destroy();
		view.destroy();
	},
);

QUnit.test("onData receives data on first open", async (assert: Assert) => {
	const view = createOwnerView();
	let observed: object | null = null;
	const provider = createProvider(view, {
		data: { orderId: "4711" },
		onData: (data: object | null) => {
			observed = data;
		},
	});

	await provider.open();
	await nextUIUpdate();

	assert.deepEqual(observed, { orderId: "4711" }, "onData received the data payload");

	provider.destroy();
	view.destroy();
});

QUnit.test(
	"configure and onData see content bound through the owner's models on first open",
	async (assert: Assert) => {
		const view = createOwnerView();
		view.setModel(new JSONModel({ greeting: "hi" }), "m");
		const text = new Text({ text: "{m>/greeting}" });
		let boundInConfigure: boolean | undefined;
		let boundInOnData: boolean | undefined;
		const provider = createProvider(view, {
			content: () => text,
			configure: () => {
				boundInConfigure = text.getBinding("text") !== undefined;
			},
			onData: () => {
				boundInOnData = text.getBinding("text") !== undefined;
			},
		});

		await provider.open();

		assert.strictEqual(boundInConfigure, true, "Binding exists when configure runs");
		assert.strictEqual(boundInOnData, true, "Binding exists when onData runs");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test("onAfterOpen fires after open animation", async (assert: Assert) => {
	const view = createOwnerView();
	let observedOverlay: Dialog | undefined;
	const provider = createProvider(view, {
		onAfterOpen: (overlay: Dialog) => {
			observedOverlay = overlay;
		},
	});

	await provider.open();
	const dialog = internals(provider)._dialog as Dialog;
	const afterOpen = new Promise<void>((resolve) => {
		dialog.attachEventOnce("afterOpen", () => resolve());
	});
	await nextUIUpdate();
	await afterOpen;
	assert.ok(observedOverlay === dialog, "onAfterOpen received the overlay");

	provider.destroy();
	view.destroy();
});

QUnit.test(
	"a throwing onAfterOpen does not stop later afterOpen listeners",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const view = createOwnerView();
		const errors = stubProviderLog(this, "error");
		const provider = createProvider(view, {
			onAfterOpen: () => {
				throw new Error("afterOpen boom");
			},
		});
		const opened = new Promise<void>((r) => provider.on("afterOpen", () => r()));

		await provider.open();
		await opened;

		assert.strictEqual(errors.callCount, 1, "the throw is logged");
		provider.destroy();
		view.destroy();
	},
);

QUnit.test("onDestroy fires once on provider.destroy()", async (assert: Assert) => {
	const view = createOwnerView();
	let destroyCalls = 0;
	const provider = createProvider(view, {
		onDestroy: () => {
			destroyCalls += 1;
		},
	});

	await provider.open();
	await nextUIUpdate();
	provider.destroy();
	provider.destroy();
	assert.strictEqual(destroyCalls, 1, "onDestroy called exactly once");

	view.destroy();
});

QUnit.test("onData awaited before open in content mode", async (assert: Assert) => {
	const view = createOwnerView();
	const { promise: onDataGate, resolve: releaseOnData } = Promise.withResolvers<void>();
	const provider = createProvider(view, { onData: () => onDataGate });

	const opening = provider.open();
	await Promise.resolve();
	assert.notOk(
		internals(provider)._dialog?.isOpen(),
		"open() awaits onData before showing the overlay",
	);
	releaseOnData();
	await opening;
	await nextUIUpdate();

	provider.destroy();
	view.destroy();
});

QUnit.test("reuse mode reopens content overlay and re-runs onData", async (assert: Assert) => {
	const view = createOwnerView();
	const dataCalls: (object | null)[] = [];
	const provider = createProvider(view, {
		data: { v: 1 },
		cacheMode: "reuse",
		onData: (data: object | null) => {
			dataCalls.push(data);
		},
	});

	await provider.open();
	await nextUIUpdate();
	const firstOverlay = internals(provider)._dialog as Dialog;
	provider.close();
	await nextUIUpdate();

	provider.updateData({ v: 2 });
	await provider.open();
	await nextUIUpdate();
	const secondOverlay = internals(provider)._dialog as Dialog;

	assert.ok(firstOverlay === secondOverlay, "Same overlay instance reused");
	assert.deepEqual(dataCalls, [{ v: 1 }, { v: 2 }], "onData re-ran with updated data");

	provider.destroy();
	view.destroy();
});

QUnit.test(
	"destroy during onData await leaves no overlay attached to owner",
	async (assert: Assert) => {
		const view = createOwnerView();
		const { promise: onDataGate, resolve: releaseOnData } = Promise.withResolvers<void>();
		const provider = createProvider(view, { onData: () => onDataGate });

		const opening = provider.open();
		await Promise.resolve();
		provider.destroy();
		releaseOnData();
		await opening;
		await nextUIUpdate();

		assert.deepEqual(
			view.getDependents().map((d) => d.getId()),
			[],
			"No overlay left attached to owner",
		);

		view.destroy();
	},
);

for (const cacheMode of ["destroy", "reuse"] as const) {
	for (const overlayType of ["Dialog", "Popover"] as const) {
		QUnit.test(
			`${overlayType}, ${cacheMode} mode: close() during onData ends the cycle without showing the overlay`,
			async (assert: Assert) => {
				const view = createOwnerView();
				const anchor = new Button({ text: "anchor" });
				anchor.placeAt("qunit-fixture");
				await nextUIUpdate();
				const { promise: onDataGate, resolve: releaseOnData } =
					Promise.withResolvers<void>();
				const provider = createProvider(view, {
					overlayType,
					dockingControl: anchor,
					cacheMode,
					onData: () => onDataGate,
				});
				let beforeOpenCount = 0;
				let closeCount = 0;
				provider.onPersistent("beforeOpen", () => {
					beforeOpenCount += 1;
				});
				provider.attachEvent("CLOSE", () => {
					closeCount += 1;
				});

				const opening = provider.open();
				provider.close();
				releaseOnData();
				await opening;

				assert.strictEqual(beforeOpenCount, 0, "beforeOpen never fired");
				assert.strictEqual(closeCount, 1, "CLOSE fired once");
				if (cacheMode === "destroy") {
					assert.strictEqual(
						internals(provider)._dialog === null,
						true,
						"Overlay destroyed",
					);
					assert.strictEqual(view.getDependents().length, 0, "Owner has no dependents");
				} else {
					await provider.open();
					assert.strictEqual(
						internals(provider)._dialog?.isOpen(),
						true,
						"The cached overlay opens on the next open()",
					);
					assert.strictEqual(closeCount, 1, "Re-open fired no extra CLOSE");
				}

				provider.destroy();
				anchor.destroy();
				view.destroy();
			},
		);
	}
}

QUnit.test(
	"close() from beforeOpen on a first open: on() during the close animation joins that cycle",
	async (assert: Assert) => {
		const view = createOwnerView();
		const provider = createProvider(view, { cacheMode: "reuse", onData: () => undefined });
		provider.on("beforeOpen", () => provider.close());
		await provider.open();

		let afterCloseCalls = 0;
		const closed = new Promise<void>((r) => provider.attachEventOnce("CLOSE", () => r()));
		provider.on("afterClose", () => {
			afterCloseCalls += 1;
		});
		await closed;

		assert.strictEqual(afterCloseCalls, 1, "Handler fired for the close in progress");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"a CLOSE listener can immediately reuse the same overlay after custom dismissal",
	async (assert) => {
		const view = createOwnerView();
		const provider = createProvider(view, { cacheMode: "reuse", closeEvents: ["CANCEL"] });
		try {
			await provider.open();
			const dialog = internals(provider)._dialog as Dialog;
			await new Promise<void>((done) => dialog.attachEventOnce("afterOpen", () => done()));
			let reopened: Promise<void> | undefined;
			provider.attachEventOnce("CLOSE", () => {
				reopened = provider.open();
			});
			let closes = 0;
			dialog.attachBeforeClose(() => {
				closes++;
			});
			dialog.fireEvent("CANCEL");
			assert.ok(reopened);
			await reopened;
			assert.strictEqual(closes, 0, "the previous cycle cannot close its successor");
			assert.ok(dialog.isOpen() && internals(provider)._isOpened);
		} finally {
			provider.destroy();
			view.destroy();
		}
	},
);

for (const timing of ["beforeClose", "afterClose", "CANCEL"] as const) {
	QUnit.test(`dismissal during cached onData wins at ${timing}`, async (assert) => {
		const view = createOwnerView();
		const gate = Promise.withResolvers<void>();
		let refresh = false;
		const provider = createProvider(view, {
			cacheMode: "reuse",
			closeEvents: ["CANCEL"],
			onData: () => (refresh ? gate.promise : undefined),
		});
		try {
			let closed = 0;
			provider.attachEvent("CLOSE", () => {
				closed++;
			});
			await provider.open();
			const dialog = internals(provider)._dialog as Dialog;
			await new Promise<void>((done) => dialog.attachEventOnce("afterOpen", () => done()));
			const ended = new Promise<void>((done) =>
				dialog.attachEventOnce("afterClose", () => done()),
			);
			let opens = 0;
			dialog.attachBeforeOpen(() => {
				opens++;
			});
			let dismissals = 0;
			dialog.attachBeforeClose(() => {
				dismissals++;
			});
			refresh = true;
			const pending = provider.open();
			if (timing === "CANCEL") dialog.fireEvent("CANCEL");
			else dialog.close();
			if (timing === "afterClose") await ended;
			gate.resolve();
			await pending;
			assert.strictEqual(dismissals, 1, "the visible overlay receives a single close");
			if (!dismissals) return;
			await ended;
			assert.strictEqual(opens, 0, "delayed data cannot reopen a dismissed overlay");
			assert.notOk(internals(provider)._isOpened, "provider stays closed");
			assert.strictEqual(closed, 1, "the dismissed cycle ends once");
			await provider.open();
			assert.strictEqual(opens, 1, "explicit reopening still works");
		} finally {
			provider.destroy();
			view.destroy();
		}
	});
}

QUnit.test(
	"reuse Dialog re-opened during its close animation ends only the old cycle",
	async (assert: Assert) => {
		const view = createOwnerView();
		const provider = createProvider(view, { cacheMode: "reuse", onData: () => undefined });
		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});
		await provider.open();
		const dialog = internals(provider)._dialog as Dialog;
		const waitForOpen = () =>
			new Promise<void>((r) => dialog.attachEventOnce("afterOpen", () => r()));
		await waitForOpen();

		let saved = false;
		let rejected = false;
		const reopened = waitForOpen();
		provider.close();
		void provider.open();
		provider.once("SAVE").then(
			() => (saved = true),
			() => (rejected = true),
		);
		await reopened;

		assert.strictEqual(closeCount, 1, "The old cycle fired CLOSE once");
		assert.strictEqual(internals(provider)._isOpened, true, "The new cycle is open");
		assert.strictEqual(rejected, false, "once() made after open() belongs to the new cycle");

		dialog.fireEvent("SAVE");
		await Promise.resolve();
		assert.strictEqual(saved, true, "SAVE reaches the new cycle's once()");

		const closed = new Promise<void>((r) => provider.attachEventOnce("CLOSE", () => r()));
		provider.close();
		await closed;
		assert.strictEqual(closeCount, 2, "Closing the new cycle fires CLOSE");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"destroy-mode re-open during the close animation leaves the new cycle closable",
	async (assert: Assert) => {
		const view = createOwnerView();
		let closeCount = 0;
		const provider = createProvider(view, { cacheMode: "destroy" });
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});
		await provider.open();
		const first = internals(provider)._dialog as Dialog;
		await new Promise<void>((r) => first.attachEventOnce("afterOpen", () => r()));

		// Re-open while the first overlay is still animating out. The old
		// cycle must end here, not land on the freshly built one.
		provider.close();
		await provider.open();

		assert.strictEqual(closeCount, 1, "The old cycle fired CLOSE exactly once");
		assert.strictEqual(
			internals(provider)._closeFired,
			false,
			"The new cycle starts with its close bookkeeping clear",
		);
		assert.notStrictEqual(
			internals(provider)._dialog,
			first,
			"Destroy mode built a fresh overlay",
		);
		assert.strictEqual(internals(provider)._isOpened, true, "The new cycle is open");

		const closed = new Promise<void>((r) => provider.attachEventOnce("CLOSE", () => r()));
		provider.close();
		await closed;
		assert.strictEqual(closeCount, 2, "Closing the new cycle fires CLOSE");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"reuse-mode open() rebuilds when the cached overlay was destroyed mid-close-animation",
	async (assert: Assert) => {
		const view = createOwnerView();
		const provider = createProvider(view, { cacheMode: "reuse" });
		await provider.open();
		const first = internals(provider)._dialog as Dialog;
		await new Promise<void>((r) => first.attachEventOnce("afterOpen", () => r()));

		// A dependent parent torn down mid-animation takes the overlay with
		// it, so `afterClose` never arrives and the cached instance is dead.
		provider.close();
		first.destroy();
		await provider.open();

		assert.strictEqual(
			internals(provider)._opening,
			"idle",
			"open() settled instead of waiting for an afterClose that cannot arrive",
		);
		assert.notStrictEqual(
			internals(provider)._dialog,
			first,
			"A destroyed cached overlay is replaced rather than reopened",
		);
		assert.strictEqual(internals(provider)._isOpened, true, "The rebuilt overlay is open");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"DialogManager keeps a lazyLibraries reuse dialog re-opened during its close animation tracked",
	async (assert: Assert) => {
		const view = createOwnerView();
		const manager = new DialogManager(createOwnerComponent());
		const props: DialogOpenProperties = {
			id: "lazyReuse",
			owner: view as unknown as View,
			cacheMode: "reuse",
			content: "x",
			lazyLibraries: ["sap.m"],
			onData: () => undefined,
		};
		const provider = manager.open(props) as DialogProvider;
		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});
		await new Promise<void>((r) => provider.on("afterOpen", () => r()));
		const dialog = internals(provider)._dialog as Dialog;

		const reopened = new Promise<void>((r) => dialog.attachEventOnce("afterOpen", () => r()));
		provider.close();
		manager.open(props);
		await reopened;
		assert.strictEqual(closeCount, 1, "The old cycle fired CLOSE once");

		const closed = new Promise<void>((r) => provider.attachEventOnce("CLOSE", () => r()));
		const closedLatest = manager.closeLatest();
		assert.strictEqual(closedLatest, true, "closeLatest() finds the re-opened dialog");
		if (closedLatest) await closed;
		assert.strictEqual(closeCount, 2, "Closing the re-opened dialog fires CLOSE");

		manager.destroy();
		view.destroy();
	},
);

QUnit.test(
	"reuse mode without onData logs a one-time warning",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const view = createOwnerView();
		const warnings = stubProviderLog(this, "warning");
		const provider = createProvider(view, { cacheMode: "reuse" });

		await provider.open();
		await nextUIUpdate();
		provider.close();
		await nextUIUpdate();
		await provider.open();
		await nextUIUpdate();
		provider.close();
		await nextUIUpdate();
		await provider.open();
		await nextUIUpdate();

		assert.strictEqual(
			warnings.callCount,
			1,
			"Warning emitted exactly once across multiple reopens",
		);
		assert.strictEqual(
			warnings.calledWithMatch(provider.getId()),
			true,
			"Warning mentions the dialog id",
		);

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"onAfterOpen fires once per real open when a reuse overlay is re-opened while opening or open",
	async (assert: Assert) => {
		const view = createOwnerView();
		let openCount = 0;
		const provider = createProvider(view, {
			cacheMode: "reuse",
			onAfterOpen: () => {
				openCount += 1;
			},
		});

		await provider.open();
		const dialog = internals(provider)._dialog as Dialog;
		const waitFor = (event: "afterOpen" | "afterClose") =>
			new Promise<void>((r) => dialog.attachEventOnce(event, () => r()));
		const opened = waitFor("afterOpen");
		// sap.m.Dialog.open() is a no-op while OPENING or OPEN.
		await provider.open();
		await opened;
		await provider.open();
		assert.strictEqual(openCount, 1, "Re-opens while opening or open add no calls");

		const closed = waitFor("afterClose");
		provider.close();
		await closed;
		const reopened = waitFor("afterOpen");
		await provider.open();
		await reopened;
		assert.strictEqual(openCount, 2, "The next real open fires it once");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test("Popover defaults dependentTarget to 'owner'", async (assert: Assert) => {
	const view = createOwnerView();
	const anchor = new Button({ text: "anchor" });
	anchor.placeAt("qunit-fixture");
	await nextUIUpdate();

	const provider = createProvider(view, { dockingControl: anchor, overlayType: "Popover" });

	await provider.open();
	await nextUIUpdate();

	const popover = internals(provider)._dialog as Popover;
	assert.deepEqual(
		view.getDependents().map((d) => d.getId()),
		[popover.getId()],
		"Popover attached to owner as dependent by default",
	);
	assert.strictEqual(anchor.getDependents().length, 0, "Docking control has no dependent");

	provider.destroy();
	anchor.destroy();
	view.destroy();
});

QUnit.test(
	"DialogManager evicts a default-target Popover whose docking control is destroyed while open",
	async (assert: Assert) => {
		const view = createOwnerView();
		const anchor = new Button({ text: "anchor" });
		anchor.placeAt("qunit-fixture");
		await nextUIUpdate();
		const manager = new DialogManager(createOwnerComponent());

		const provider = manager.open({
			id: "anchored",
			owner: view as unknown as View,
			dockingControl: anchor,
			content: "info",
			overlayType: "Popover",
		}) as DialogProvider;
		await new Promise<void>((resolve) => provider.on("afterOpen", () => resolve()));
		const closed = new Promise<void>((resolve) =>
			provider.attachEventOnce("CLOSE", () => resolve()),
		);

		// Popup.checkDocking closes the popover once the anchor DOM is gone.
		anchor.destroy();
		await closed;

		const managerInternals = manager as unknown as {
			_dialogs: Map<string, unknown>;
			_openOrder: string[];
		};
		assert.strictEqual(managerInternals._dialogs.size, 0, "Provider evicted");
		assert.strictEqual(managerInternals._openOrder.length, 0, "Open-order stack empty");
		assert.strictEqual(manager.closeLatest(), false, "closeLatest() finds nothing to close");

		manager.destroy();
		view.destroy();
	},
);

QUnit.test(
	"DialogManager cached hit does not call the content factory again",
	async (assert: Assert) => {
		const view = createOwnerView();
		const manager = new DialogManager(createOwnerComponent());
		const calls = { destroy: 0, reuse: 0 };
		const open = (cacheMode: CacheMode) =>
			manager.open({
				id: cacheMode,
				owner: view as unknown as View,
				cacheMode,
				content: () => {
					calls[cacheMode] += 1;
					return new Text({ text: cacheMode });
				},
			});

		open("destroy");
		open("reuse");
		// Both still open: the manager returns the cached providers.
		open("destroy");
		open("reuse");
		await nextUIUpdate();

		assert.strictEqual(calls.destroy, 1, "Destroy mode: factory ran once");
		assert.strictEqual(calls.reuse, 1, "Reuse mode: factory ran once");

		manager.destroy();
		view.destroy();
	},
);

QUnit.test(
	"DialogManager runs onDestroy once per destroy-mode dialog and at teardown in reuse mode",
	async (assert: Assert) => {
		const view = createOwnerView();
		const manager = new DialogManager(createOwnerComponent());
		const calls = { destroy: 0, reuse: 0 };
		const openAndClose = async (cacheMode: CacheMode) => {
			const provider = manager.open({
				id: cacheMode,
				owner: view as unknown as View,
				cacheMode,
				content: "x",
				onDestroy: () => {
					calls[cacheMode] += 1;
				},
			});
			const opened = new Promise<void>((r) => provider.on("afterOpen", () => r()));
			const closed = new Promise<void>((r) => provider.on("afterClose", () => r()));
			await opened;
			provider.close();
			await closed;
		};

		await openAndClose("destroy");
		await openAndClose("reuse");
		assert.strictEqual(
			calls.destroy,
			1,
			"Destroy mode: runs when the close destroys the overlay",
		);
		assert.strictEqual(calls.reuse, 0, "Reuse mode: close keeps the overlay");

		manager.destroy();
		assert.strictEqual(calls.destroy, 1, "Destroy mode: manager teardown adds no call");
		assert.strictEqual(calls.reuse, 1, "Reuse mode: runs once at manager teardown");

		view.destroy();
	},
);

QUnit.test(
	"DialogManager evicts a destroy-mode content dialog whose onDestroy throws",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const view = createOwnerView();
		const manager = new DialogManager(createOwnerComponent());
		const props: DialogOpenProperties = {
			id: "boom",
			owner: view as unknown as View,
			cacheMode: "destroy",
			content: "x",
			onDestroy: () => {
				throw new Error("boom");
			},
		};
		const errors = stubProviderLog(this, "error");
		const provider = manager.open(props);
		const opened = new Promise<void>((r) => provider.on("afterOpen", () => r()));
		const closed = new Promise<void>((r) => provider.on("afterClose", () => r()));
		await opened;
		provider.close();
		await closed;

		const managerInternals = manager as unknown as {
			_dialogs: Map<string, unknown>;
			_openOrder: string[];
		};
		assert.strictEqual(managerInternals._dialogs.size, 0, "Provider evicted");
		assert.strictEqual(managerInternals._openOrder.length, 0, "Open-order stack empty");
		assert.strictEqual(errors.callCount, 1, "The throw is logged");
		assert.strictEqual(
			manager.open(props) !== provider,
			true,
			"A later open() builds a fresh provider",
		);

		manager.destroy();
		view.destroy();
	},
);

QUnit.test("accepts content: string and wraps it in sap.m.Text", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = createProvider(view, {
		content: "Hello.",
	});

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	const content = dialog.getContent();
	assert.strictEqual(content.length, 1, "Single control in content aggregation");
	assert.ok(content[0] instanceof Text, "String content wrapped in sap.m.Text");
	assert.strictEqual((content[0] as Text).getText(), "Hello.", "Text content matches the string");

	provider.destroy();
	view.destroy();
});

QUnit.test(
	"title and string content resolve bindings; escapeSettingsValue keeps braces literal",
	async (assert: Assert) => {
		const view = createOwnerView();
		const bundle = Lib.getResourceBundleFor("ui5.misc.util")!;
		view.setModel(new ResourceModel({ bundle }), "i18n");
		const cases = [
			["{i18n>BASICCELLGRID_DROP_MOVE}", bundle.getText("BASICCELLGRID_DROP_MOVE")],
			[ManagedObject.escapeSettingsValue("Order {4711}") as string, "Order {4711}"],
		];

		for (const [value, expected] of cases) {
			const provider = createProvider(view, { title: value, content: value });
			await provider.open();

			const dialog = internals(provider)._dialog as Dialog;
			assert.strictEqual(dialog.getTitle(), expected, `Title from ${value}`);
			assert.strictEqual(
				(dialog.getContent()[0] as Text).getText(),
				expected,
				`Content from ${value}`,
			);

			provider.destroy();
		}
		view.destroy();
	},
);

QUnit.test("getController() returns undefined in content mode", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = createProvider(view);
	await provider.open();
	await nextUIUpdate();
	assert.strictEqual(provider.getController(), undefined, "No controller in content mode");
	provider.destroy();
	view.destroy();
});

QUnit.test(
	"Promise content: open() waits for the Promise, then opens with the resolved control",
	async (assert: Assert) => {
		const view = createOwnerView();
		const { promise: contentPromise, resolve: resolveContent } =
			Promise.withResolvers<Control>();
		let contentInConfigure = -1;
		const provider = createProvider(view, {
			content: () => contentPromise,
			configure: (overlay: Dialog) => {
				contentInConfigure = overlay.getContent().length;
			},
		});

		const opening = provider.open();
		await Promise.resolve();
		assert.strictEqual(internals(provider)._dialog, null, "No overlay while the content loads");

		const resolvedControl = new Text({ text: "loaded" });
		resolveContent(resolvedControl);
		await opening;
		await nextUIUpdate();

		const dialog = internals(provider)._dialog as Dialog;
		assert.strictEqual(contentInConfigure, 1, "configure sees the resolved content");
		assert.strictEqual(dialog.getContent().length, 1, "Content populated");
		assert.ok(dialog.getContent()[0] === resolvedControl, "Resolved control attached");
		assert.strictEqual(dialog.isOpen(), true, "Open once open() resolves");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"Promise content: string value is wrapped in Text on resolve",
	async (assert: Assert) => {
		const view = createOwnerView();
		const contentPromise = Promise.resolve("Hello async.");
		const provider = createProvider(view, { content: () => contentPromise });

		await provider.open();
		await nextUIUpdate();

		const dialog = internals(provider)._dialog as Dialog;
		const content = dialog.getContent();
		assert.strictEqual(content.length, 1, "One control");
		assert.ok(content[0] instanceof Text, "String wrapped in Text");
		assert.strictEqual((content[0] as Text).getText(), "Hello async.", "Text matches");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"Promise content: a rejected Promise rejects open() and builds no overlay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const view = createOwnerView();
		const { promise: contentPromise, reject: rejectContent } = Promise.withResolvers<Control>();
		const provider = createProvider(view, { content: () => contentPromise });
		const errors = stubProviderLog(this, "error");

		// open() awaits the Promise before anything else, so rejecting it here
		// is already handled; nothing reaches the unhandled-rejection tracker.
		const opening = provider.open();
		rejectContent(new Error("boom"));
		let caught: Error | undefined;
		try {
			await opening;
		} catch (error) {
			caught = error as Error;
		}

		assert.strictEqual(caught?.message, "boom", "open() rejects with the factory's reason");
		assert.strictEqual(internals(provider)._dialog, null, "No overlay built");
		assert.strictEqual(view.getDependents().length, 0, "Nothing attached to the owner");
		assert.strictEqual(errors.callCount, 0, "The provider does not swallow and log it");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"Promise content: a resolved string that fails binding parsing rejects open()",
	async (assert: Assert) => {
		const view = createOwnerView();
		const provider = createProvider(view, { content: () => Promise.resolve("a {") });

		let caught: Error | undefined;
		try {
			await provider.open();
		} catch (error) {
			caught = error as Error;
		}

		assert.strictEqual(
			caught?.message.includes("no closing braces"),
			true,
			"open() rejects with the binding parser error",
		);
		assert.strictEqual(internals(provider)._dialog, null, "No overlay built");
		assert.strictEqual(view.getDependents().length, 0, "Nothing attached to the owner");

		provider.destroy();
		view.destroy();
	},
);

for (const teardown of ["close", "destroy"] as const) {
	QUnit.test(
		`Promise content resolving after ${teardown} destroys the resolved controls`,
		async (assert: Assert) => {
			const view = createOwnerView();
			const { promise: contentPromise, resolve: resolveContent } =
				Promise.withResolvers<Control>();
			const provider = createProvider(view, { content: () => contentPromise });

			const opening = provider.open();
			if (teardown === "close") {
				provider.close();
			} else {
				provider.destroy();
			}

			const late = new Text({ text: "late" });
			resolveContent(late);
			await opening;

			// close() lets the overlay build and destroys it with its content;
			// destroy() bails out after the await and destroys the content itself.
			assert.strictEqual(late.isDestroyed(), true, "Late content destroyed");
			assert.strictEqual(internals(provider)._dialog, null, "No overlay left behind");
			assert.strictEqual(view.getDependents().length, 0, "Nothing attached to the owner");

			provider.destroy();
			view.destroy();
		},
	);
}

QUnit.test(
	"destroy mode: re-open after close starts a fresh close cycle with fresh content",
	async (assert: Assert) => {
		const view = createOwnerView();
		let factoryCalls = 0;
		const provider = createProvider(view, {
			content: () => {
				factoryCalls += 1;
				return new Text({ text: "hello" });
			},
		});
		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});

		for (let cycle = 0; cycle < 2; cycle++) {
			await provider.open();
			await nextUIUpdate();
			const dialog = internals(provider)._dialog as Dialog;
			assert.strictEqual(factoryCalls, cycle + 1, `Factory ran for open #${cycle + 1}`);
			assert.strictEqual(
				dialog.getContent()[0].isDestroyed(),
				false,
				`Open #${cycle + 1} shows live content`,
			);
			const afterClose = new Promise<void>((r) =>
				dialog.attachEventOnce("afterClose", () => r()),
			);
			provider.close();
			await afterClose;
		}

		assert.strictEqual(closeCount, 2, "CLOSE fired for both cycles");
		assert.ok(internals(provider)._dialog === null, "Second overlay destroyed on close");
		assert.strictEqual(view.getDependents().length, 0, "Owner has no remaining dependents");

		provider.destroy();
		view.destroy();
	},
);

QUnit.test("builds the overlay shell inside the owner component", async (assert: Assert) => {
	const OwnerComponent = Component.extend("ui5.misc.util.test.dialog.ContentOwner", {
		metadata: {},
	}) as unknown as new (id: string) => Component;
	const component = new OwnerComponent("contentOwner");
	const view = createOwnerView();
	const provider = new DialogProvider(component, {
		id: "owned",
		owner: view as unknown as View,
		content: "Owned text",
		beginButton: { text: "OK" },
	} as DialogOpenProperties);

	await provider.open();

	const dialog = internals(provider)._dialog as Dialog;
	assert.strictEqual(Component.getOwnerIdFor(dialog), "contentOwner", "Shell has the owner");
	assert.strictEqual(
		Component.getOwnerIdFor(dialog.getBeginButton()),
		"contentOwner",
		"Footer button has the owner",
	);
	assert.strictEqual(
		Component.getOwnerIdFor(dialog.getContent()[0]),
		"contentOwner",
		"String content Text has the owner",
	);

	provider.destroy();
	view.destroy();
	component.destroy();
});

QUnit.test("Popover without dockingControl rejects open()", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = createProvider(view, { overlayType: "Popover" });

	let caught: Error | undefined;
	try {
		await provider.open();
	} catch (e) {
		caught = e as Error;
	}

	assert.strictEqual(
		caught?.message,
		`Overlay "${view.getId()}--testDialog" requires openBy(); pass a dockingControl.`,
		"open() names the overlay instead of an empty fragment name",
	);

	provider.destroy();
	view.destroy();
});

QUnit.module("DialogProvider content mode - scope.createId");

QUnit.test(
	"content factory receives scope.createId that returns owner-scoped id",
	async (assert: Assert) => {
		const view = createOwnerView();
		let capturedId: string | undefined;
		const provider = createProvider(view, {
			content: ({ createId }) => {
				const t = new Text({ id: createId("label"), text: "hi" });
				capturedId = t.getId();
				return t;
			},
		});

		await provider.open();
		await nextUIUpdate();

		const viewWithCreateId = view as unknown as { createId(id: string): string };
		assert.strictEqual(
			capturedId,
			viewWithCreateId.createId("label"),
			"scope.createId returns owner-view-scoped id",
		);

		provider.destroy();
		view.destroy();
	},
);

QUnit.test(
	"content factory receives scope.controller matching the owner view's controller",
	async (assert: Assert) => {
		const view = createOwnerView();
		const mockController = {};
		(view as unknown as { getController(): object }).getController = () => mockController;
		let capturedController: unknown;
		const provider = createProvider(view, {
			content: ({ controller }) => {
				capturedController = controller;
				return new Text({ text: "hi" });
			},
		});

		await provider.open();
		await nextUIUpdate();

		assert.strictEqual(
			capturedController,
			mockController,
			"scope.controller is the owner view's controller",
		);

		provider.destroy();
		view.destroy();
	},
);

// Compile-time checks on DialogOpenProperties; never called.
function _typeCheckDiscriminatedUnion(): void {
	const validFragment: DialogOpenProperties = {
		id: "x",
		owner: {} as View,
		fragmentName: "F",
		controllerName: "C",
	};
	void validFragment;

	const validContent: DialogOpenProperties = {
		id: "x",
		owner: {} as View,
		content: () => new Text({ text: "y" }),
	};
	void validContent;

	// @ts-expect-error - cannot mix fragmentName and content at top level
	const invalid: DialogOpenProperties = {
		id: "x",
		owner: {} as View,
		fragmentName: "F",
		content: () => new Text({ text: "z" }),
	};
	void invalid;

	// @ts-expect-error - popovers open via openBy() and need a dockingControl
	const undockedPopover: DialogOpenProperties = {
		id: "x",
		owner: {} as View,
		content: "z",
		overlayType: "Popover",
	};
	void undockedPopover;

	// configure and onAfterOpen receive the overlay type the variant builds (sap.m.Dialog has no
	// showArrow); enum fields take string literals.
	const popover: DialogOpenProperties = {
		id: "x",
		owner: {} as View,
		content: "z",
		overlayType: "Popover",
		dockingControl: {} as Control,
		placement: "Bottom",
		configure: (overlay) => overlay.setShowArrow(false),
	};
	void popover;

	const responsivePopover: DialogOpenProperties = {
		id: "x",
		owner: {} as View,
		content: "z",
		overlayType: "ResponsivePopover",
		dockingControl: {} as Control,
		onAfterOpen: (overlay) => overlay.setShowArrow(false),
	};
	void responsivePopover;
}
void _typeCheckDiscriminatedUnion;
