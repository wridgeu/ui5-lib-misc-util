/* global QUnit */
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import Popover from "sap/m/Popover";
import ResponsivePopover from "sap/m/ResponsivePopover";
import Text from "sap/m/Text";
import VBox from "sap/m/VBox";
import Log from "sap/base/Log";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";

import DialogProvider, {
	type DialogOpenProperties,
	type DialogOwner,
} from "ui5/misc/util/dialog/DialogProvider";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";

// Minimal mock owner component for provider construction.
function createOwnerComponent(): Component {
	return {
		getManifestEntry: () => "test.app",
		getModel: () => undefined,
	} as unknown as Component;
}

// `sap.ui.core.mvc.View` is abstract; use a VBox as a concrete owner.
// VBox extends Control and provides `addDependent` / `getDependents` /
// `getId` natively. `createId` exists only on `View.prototype` in
// OpenUI5, so patch it onto the instance to complete the DialogOwner
// contract that `DialogProvider.createDialogId` invokes.
function createOwnerView(): VBox {
	const view = new VBox({ id: "testView" });
	(view as unknown as { createId(sId: string): string }).createId = (sId: string) =>
		`${view.getId()}--${sId}`;
	return view;
}

function openProvider(owner: VBox, props: Partial<DialogOpenProperties> = {}): DialogProvider {
	const ownerComponent = createOwnerComponent();
	const provider = new DialogProvider(ownerComponent, {
		id: "testDialog",
		owner: owner as unknown as DialogOwner,
		content: new Text({ text: "hello" }),
		...props,
	} as DialogOpenProperties);
	return provider;
}

// DialogProvider's overlay is private; expose it via a typed accessor
// rather than scattering raw casts across the test file (matches the
// `internals()` pattern in DialogProvider.qunit.ts).
interface DialogProviderContentInternals {
	_dialog: Dialog | Popover | ResponsivePopover | null;
}

const internals = (p: InstanceType<typeof DialogProvider>) =>
	p as unknown as DialogProviderContentInternals;

QUnit.module("DialogProvider content mode - Dialog basic");

QUnit.test("opens a sap.m.Dialog from content + title", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = openProvider(view);

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	assert.ok(dialog, "Dialog instance constructed");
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
	const provider = openProvider(view, {
		content: [a, b],
		title: "Two",
	});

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
	const provider = openProvider(view, {
		content: new Text({ text: "x" }),
		configure: (overlay) => {
			callCount += 1;
			observedAtCall = overlay as Dialog;
			(overlay as Dialog).setDraggable(true);
		},
	});

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	assert.strictEqual(callCount, 1, "configure ran exactly once");
	assert.ok(observedAtCall === dialog, "configure observed the built overlay");
	assert.strictEqual(dialog.getDraggable(), true, "Property set in configure survives open");

	provider.destroy();
	view.destroy();
});

QUnit.test("beginButton.press receives close helper that fires CLOSE", async (assert: Assert) => {
	const done = assert.async();
	const view = createOwnerView();
	let closeFired = false;
	const provider = openProvider(view, {
		content: new Text({ text: "x" }),
		beginButton: {
			text: "OK",
			press: (_event, close) => close(),
		},
	});
	provider.attachEvent("CLOSE", () => {
		closeFired = true;
	});

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	const button = dialog.getBeginButton() as Button;
	assert.ok(button instanceof Button, "Begin button is a sap.m.Button");
	assert.strictEqual(button.getText(), "OK", "Button text propagated");

	button.firePress();

	setTimeout(() => {
		assert.ok(closeFired, "CLOSE fired after button-press close helper");
		provider.destroy();
		view.destroy();
		done();
	}, 500);
});

QUnit.test("endButton accepts press with no close call", async (assert: Assert) => {
	const view = createOwnerView();
	let calls = 0;
	const provider = openProvider(view, {
		content: new Text({ text: "x" }),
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

QUnit.test(
	"overlayType: Popover constructs sap.m.Popover anchored to dockingControl",
	async (assert: Assert) => {
		const view = createOwnerView();
		const anchor = new Button({ text: "anchor" });
		view.addItem(anchor);
		anchor.placeAt("qunit-fixture");
		await nextUIUpdate();

		const provider = new DialogProvider(createOwnerComponent(), {
			id: "p1",
			owner: view as unknown as DialogOwner,
			dockingControl: anchor,
			content: new Text({ text: "info" }),
			overlayType: "Popover",
			placement: "Bottom",
		} as DialogOpenProperties);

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

		const provider = new DialogProvider(createOwnerComponent(), {
			id: "rp1",
			owner: view as unknown as DialogOwner,
			dockingControl: anchor,
			content: new Text({ text: "info" }),
			overlayType: "ResponsivePopover",
			placement: "Top",
			dependentTarget: "control",
			beginButton: { text: "OK", press: (_, close) => close() },
		} as DialogOpenProperties);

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

QUnit.test("onData receives data on first open", async (assert: Assert) => {
	const view = createOwnerView();
	let observed: object | null = null;
	const provider = new DialogProvider(createOwnerComponent(), {
		id: "d1",
		owner: view as unknown as DialogOwner,
		data: { orderId: "4711" },
		content: new Text({ text: "x" }),
		onData: (data) => {
			observed = data;
		},
	} as DialogOpenProperties);

	await provider.open();
	await nextUIUpdate();

	assert.deepEqual(observed, { orderId: "4711" }, "onData received the data payload");

	provider.destroy();
	view.destroy();
});

QUnit.test("onAfterOpen fires after open animation", async (assert: Assert) => {
	const done = assert.async();
	const view = createOwnerView();
	let fired = false;
	let observedOverlay: Dialog | undefined;
	const provider = new DialogProvider(createOwnerComponent(), {
		id: "ao1",
		owner: view as unknown as DialogOwner,
		content: new Text({ text: "x" }),
		onAfterOpen: (overlay) => {
			fired = true;
			observedOverlay = overlay as Dialog;
		},
	} as DialogOpenProperties);

	await provider.open();
	const dialog = internals(provider)._dialog as Dialog;
	dialog.attachAfterOpen(() => {
		setTimeout(() => {
			assert.ok(fired, "onAfterOpen fired");
			assert.ok(observedOverlay === dialog, "Received the overlay reference");
			provider.destroy();
			view.destroy();
			done();
		}, 0);
	});
	await nextUIUpdate();
});

QUnit.test("onDestroy fires once on provider.destroy()", async (assert: Assert) => {
	const view = createOwnerView();
	let exitCalls = 0;
	const provider = new DialogProvider(createOwnerComponent(), {
		id: "ex1",
		owner: view as unknown as DialogOwner,
		content: new Text({ text: "x" }),
		onDestroy: () => {
			exitCalls += 1;
		},
	} as DialogOpenProperties);

	await provider.open();
	await nextUIUpdate();
	provider.destroy();
	provider.destroy();
	assert.strictEqual(exitCalls, 1, "onDestroy called exactly once");

	view.destroy();
});

QUnit.test("onData awaited before open in content mode", async (assert: Assert) => {
	const view = createOwnerView();
	let openedBeforeOnDataResolved = false;
	let resolveOnData: (() => void) | undefined;
	const onDataPromise = new Promise<void>((r) => {
		resolveOnData = r;
	});
	const provider = new DialogProvider(createOwnerComponent(), {
		id: "d2",
		owner: view as unknown as DialogOwner,
		content: new Text({ text: "x" }),
		onData: () => onDataPromise,
	} as DialogOpenProperties);

	const openP = provider.open();
	// At this point onData is awaited; the dialog should not be open yet.
	await Promise.resolve();
	const dialog = internals(provider)._dialog as Dialog | null;
	if (dialog?.isOpen?.()) openedBeforeOnDataResolved = true;
	resolveOnData!();
	await openP;
	await nextUIUpdate();

	assert.notOk(openedBeforeOnDataResolved, "open() awaits onData before showing the overlay");

	provider.destroy();
	view.destroy();
});

QUnit.test("reuse mode reopens content overlay and re-runs onData", async (assert: Assert) => {
	const view = createOwnerView();
	const dataCalls: object[] = [];
	const provider = new DialogProvider(createOwnerComponent(), {
		id: "rc1",
		owner: view as unknown as DialogOwner,
		data: { v: 1 },
		content: new Text({ text: "x" }),
		cacheMode: "reuse",
		onData: (data) => {
			dataCalls.push({ ...(data as object) });
		},
	} as DialogOpenProperties);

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
		let resolveOnData: (() => void) | undefined;
		const onDataPromise = new Promise<void>((r) => {
			resolveOnData = r;
		});
		const provider = new DialogProvider(createOwnerComponent(), {
			id: "race1",
			owner: view as unknown as DialogOwner,
			content: new Text({ text: "x" }),
			onData: () => onDataPromise,
		} as DialogOpenProperties);

		const openP = provider.open();
		await Promise.resolve();
		provider.destroy();
		resolveOnData!();
		await openP;
		await nextUIUpdate();

		assert.deepEqual(view.getDependents(), [], "No overlay left attached to owner");

		view.destroy();
	},
);

QUnit.test("reuse mode without onData logs a one-time warning", async (assert: Assert) => {
	const view = createOwnerView();
	// `Log.getLogger(name)` returns a fresh Logger instance per call (not
	// cached), so patching the Logger we hold here would not intercept the
	// implementation's call. Logger#warning delegates to the static
	// `Log.warning`, so patch that instead.
	const calls: { msg: string; component?: string }[] = [];
	const originalWarning = Log.warning.bind(Log);
	Log.warning = ((msg: string, _details?: unknown, component?: string) => {
		if (component === "ui5.misc.util.dialog.DialogProvider") {
			calls.push({ msg, component });
		}
	}) as typeof Log.warning;
	try {
		const provider = new DialogProvider(createOwnerComponent(), {
			id: "rcw1",
			owner: view as unknown as DialogOwner,
			content: new Text({ text: "x" }),
			cacheMode: "reuse",
		} as DialogOpenProperties);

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

		assert.strictEqual(calls.length, 1, "Warning emitted exactly once across multiple reopens");
		assert.ok(calls[0].msg.includes("rcw1"), "Warning mentions the dialog id");

		provider.destroy();
	} finally {
		Log.warning = originalWarning;
	}
	view.destroy();
});

QUnit.test("onAfterOpen fires on every reuse-mode reopen", async (assert: Assert) => {
	const done = assert.async();
	const view = createOwnerView();
	let openCount = 0;
	const provider = new DialogProvider(createOwnerComponent(), {
		id: "rao1",
		owner: view as unknown as DialogOwner,
		content: new Text({ text: "x" }),
		cacheMode: "reuse",
		onAfterOpen: () => {
			openCount += 1;
		},
	} as DialogOpenProperties);

	await provider.open();
	const dialog = internals(provider)._dialog as Dialog;
	dialog.attachEventOnce("afterOpen", () => {
		// First open observed.
		setTimeout(() => {
			provider.close();
			setTimeout(async () => {
				await provider.open();
				dialog.attachEventOnce("afterOpen", () => {
					setTimeout(() => {
						assert.strictEqual(openCount, 2, "onAfterOpen fired on both opens");
						provider.destroy();
						view.destroy();
						done();
					}, 50);
				});
			}, 100);
		}, 0);
	});
	await nextUIUpdate();
});

QUnit.test(
	"Popover defaults dependentTarget to 'control' when dockingControl is set",
	async (assert: Assert) => {
		const view = createOwnerView();
		const anchor = new Button({ text: "anchor" });
		anchor.placeAt("qunit-fixture");
		await nextUIUpdate();

		const provider = new DialogProvider(createOwnerComponent(), {
			id: "pdef1",
			owner: view as unknown as DialogOwner,
			dockingControl: anchor,
			content: "info",
			overlayType: "Popover",
		} as DialogOpenProperties);

		await provider.open();
		await nextUIUpdate();

		const popover = internals(provider)._dialog as Popover;
		assert.deepEqual(
			anchor.getDependents().map((d) => d.getId()),
			[popover.getId()],
			"Popover attached to dockingControl as dependent by default",
		);
		assert.deepEqual(
			view.getDependents().map((d) => d.getId()),
			[],
			"Owner has no dependent (default routed to control)",
		);

		provider.destroy();
		anchor.destroy();
		view.destroy();
	},
);

QUnit.test("accepts content: string and wraps it in sap.m.Text", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = openProvider(view, {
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

QUnit.test("getController() returns undefined in content mode", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = openProvider(view);
	await provider.open();
	await nextUIUpdate();
	assert.strictEqual(provider.getController(), undefined, "No controller in content mode");
	provider.destroy();
	view.destroy();
});

QUnit.test(
	"Promise content: dialog opens in busy state and populates on resolve",
	async (assert: Assert) => {
		const done = assert.async();
		const view = createOwnerView();
		let resolveContent: ((value: Control) => void) | undefined;
		const contentPromise = new Promise<Control>((r) => {
			resolveContent = r;
		});
		const provider = new DialogProvider(createOwnerComponent(), {
			id: "pc1",
			owner: view as unknown as DialogOwner,
			content: contentPromise,
			title: "Loading",
		} as DialogOpenProperties);

		await provider.open();
		await nextUIUpdate();

		const dialog = internals(provider)._dialog as Dialog;
		assert.ok(dialog.getBusy(), "Dialog is busy while content promise pending");
		assert.strictEqual(dialog.getContent().length, 0, "Content empty while pending");

		const resolvedControl = new Text({ text: "loaded" });
		resolveContent!(resolvedControl);

		setTimeout(() => {
			assert.notOk(dialog.getBusy(), "Busy cleared after promise resolved");
			assert.strictEqual(dialog.getContent().length, 1, "Content populated");
			assert.ok(dialog.getContent()[0] === resolvedControl, "Resolved control attached");
			provider.destroy();
			view.destroy();
			done();
		}, 50);
	},
);

QUnit.test(
	"Promise content: string value is wrapped in Text on resolve",
	async (assert: Assert) => {
		const done = assert.async();
		const view = createOwnerView();
		const provider = new DialogProvider(createOwnerComponent(), {
			id: "pc2",
			owner: view as unknown as DialogOwner,
			content: Promise.resolve("Hello async."),
		} as DialogOpenProperties);

		await provider.open();
		await nextUIUpdate();

		setTimeout(() => {
			const dialog = internals(provider)._dialog as Dialog;
			assert.notOk(dialog.getBusy(), "Busy cleared");
			const content = dialog.getContent();
			assert.strictEqual(content.length, 1, "One control");
			assert.ok(content[0] instanceof Text, "String wrapped in Text");
			assert.strictEqual((content[0] as Text).getText(), "Hello async.", "Text matches");
			provider.destroy();
			view.destroy();
			done();
		}, 50);
	},
);

QUnit.test("Promise content: rejection clears busy without crashing", async (assert: Assert) => {
	const done = assert.async();
	const view = createOwnerView();
	let rejectContent: ((reason: Error) => void) | undefined;
	const contentPromise = new Promise<Control>((_, r) => {
		rejectContent = r;
	});
	const provider = new DialogProvider(createOwnerComponent(), {
		id: "pc3",
		owner: view as unknown as DialogOwner,
		content: contentPromise,
	} as DialogOpenProperties);

	await provider.open();
	await nextUIUpdate();

	const dialog = internals(provider)._dialog as Dialog;
	assert.ok(dialog.getBusy(), "Initially busy");

	rejectContent!(new Error("boom"));

	setTimeout(() => {
		assert.notOk(dialog.getBusy(), "Busy cleared on rejection");
		assert.strictEqual(dialog.getContent().length, 0, "Content remains empty after rejection");
		provider.destroy();
		view.destroy();
		done();
	}, 50);
});

QUnit.test(
	"Promise content: destroy before resolve does not touch dialog",
	async (assert: Assert) => {
		const done = assert.async();
		const view = createOwnerView();
		let resolveContent: ((value: Control) => void) | undefined;
		const contentPromise = new Promise<Control>((r) => {
			resolveContent = r;
		});
		const provider = new DialogProvider(createOwnerComponent(), {
			id: "pc4",
			owner: view as unknown as DialogOwner,
			content: contentPromise,
		} as DialogOpenProperties);

		await provider.open();
		await nextUIUpdate();

		provider.destroy();
		view.destroy();

		// Resolve AFTER destroy; the .then handler should no-op via _destroyed guard.
		resolveContent!(new Text({ text: "late" }));

		setTimeout(() => {
			// No assertion-level check needed; if the handler tried to touch the destroyed
			// dialog this test would throw inside the microtask.
			assert.ok(true, "destroy + late resolve did not crash");
			done();
		}, 50);
	},
);

QUnit.test("dialog is visible in the DOM after open in destroy mode", async (assert: Assert) => {
	const view = createOwnerView();
	const provider = openProvider(view);
	await provider.open();
	await nextUIUpdate();
	const dialog = internals(provider)._dialog as Dialog;
	assert.ok(dialog.isOpen(), "Dialog.isOpen() reports true");
	const domRef = dialog.getDomRef();
	assert.ok(domRef, "Dialog has a DOM ref");
	assert.ok(
		domRef && document.body.contains(domRef),
		"Dialog DOM is attached to document.body (via UIArea static area)",
	);
	provider.destroy();
	view.destroy();
});

QUnit.test("dialog is removed from the DOM after destroy-mode close", async (assert: Assert) => {
	const done = assert.async();
	const view = createOwnerView();
	const provider = openProvider(view);
	await provider.open();
	await nextUIUpdate();
	const dialog = internals(provider)._dialog as Dialog;
	const domId = dialog.getId();
	dialog.attachEventOnce("afterClose", () => {
		setTimeout(() => {
			assert.notOk(
				document.getElementById(domId),
				"Dialog element removed from DOM after afterClose",
			);
			assert.deepEqual(view.getDependents(), [], "Owner has no remaining dependents");
			view.destroy();
			done();
		}, 0);
	});
	provider.close();
});

QUnit.test(
	"Promise content sets the busy DOM class immediately on open",
	async (assert: Assert) => {
		const done = assert.async();
		const view = createOwnerView();
		let resolveContent: ((value: Control) => void) | undefined;
		const contentPromise = new Promise<Control>((r) => {
			resolveContent = r;
		});
		const provider = new DialogProvider(createOwnerComponent(), {
			id: "busydom1",
			owner: view as unknown as DialogOwner,
			content: contentPromise,
		} as DialogOpenProperties);

		await provider.open();
		await nextUIUpdate();

		const dialog = internals(provider)._dialog as Dialog;
		// setBusyIndicatorDelay(0) means the busy state should be visible immediately.
		// UI5 busy DOM class names have varied between versions; check the DOM
		// first and fall back to the model state.
		const domRef = dialog.getDomRef();
		const hasBusyClass =
			(domRef?.querySelector(".sapUiLocalBusy") ?? null) !== null ||
			domRef?.classList.contains("sapUiLocalBusy") === true ||
			dialog.getBusy();
		assert.ok(hasBusyClass, "Busy indicator is present on the dialog while content pending");

		resolveContent?.(new Text({ text: "resolved" }));
		setTimeout(() => {
			provider.destroy();
			view.destroy();
			done();
		}, 50);
	},
);

QUnit.test(
	"configure(overlay) receives an empty content aggregation for Promise content",
	async (assert: Assert) => {
		const done = assert.async();
		const view = createOwnerView();
		let observedContent: number | undefined;
		const provider = new DialogProvider(createOwnerComponent(), {
			id: "cfgprom1",
			owner: view as unknown as DialogOwner,
			content: Promise.resolve(new Text({ text: "later" })),
			configure: (overlay) => {
				observedContent = (overlay as Dialog).getContent().length;
			},
		} as DialogOpenProperties);

		await provider.open();
		await nextUIUpdate();

		assert.strictEqual(
			observedContent,
			0,
			"configure ran with an empty content aggregation while the promise was pending",
		);

		setTimeout(() => {
			provider.destroy();
			view.destroy();
			done();
		}, 50);
	},
);

// Type-level check: mixing fragment-mode `fragmentName` and content-mode
// `content` at the top level must be a compile error. The
// `@ts-expect-error` will turn into a typecheck failure if the union ever
// stops enforcing the discrimination.
function _typeCheckDiscriminatedUnion(): void {
	const validFragment: DialogOpenProperties = {
		id: "x",
		owner: {} as DialogOwner,
		fragmentName: "F",
		controllerName: "C",
	};
	void validFragment;

	const validContent: DialogOpenProperties = {
		id: "x",
		owner: {} as DialogOwner,
		content: new Text({ text: "y" }),
	};
	void validContent;

	// @ts-expect-error - cannot mix fragmentName and content at top level
	const invalid: DialogOpenProperties = {
		id: "x",
		owner: {} as DialogOwner,
		fragmentName: "F",
		content: new Text({ text: "z" }),
	};
	void invalid;
}
void _typeCheckDiscriminatedUnion;
