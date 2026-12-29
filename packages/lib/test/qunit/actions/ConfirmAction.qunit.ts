import Localization from "sap/base/i18n/Localization";
import Label from "sap/m/Label";
import Toolbar from "sap/m/Toolbar";
import AnimationMode from "sap/ui/core/AnimationMode";
import ControlBehavior from "sap/ui/core/ControlBehavior";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import ColumnLayout from "sap/ui/layout/form/ColumnLayout";
import Form from "sap/ui/layout/form/Form";
import FormContainer from "sap/ui/layout/form/FormContainer";
import FormElement from "sap/ui/layout/form/FormElement";
import JSONModel from "sap/ui/model/json/JSONModel";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import ConfirmAction from "ui5/misc/util/actions/ConfirmAction";
import {
	ConfirmActionType,
	ConfirmHoldVariant,
	ConfirmMethod,
	ConfirmMode,
} from "ui5/misc/util/library";

function pointerEvent(
	type: string,
	init: {
		pointerId?: number;
		pointerType?: string;
		clientX?: number;
		clientY?: number;
		button?: number;
		buttons?: number;
		isPrimary?: boolean;
	} = {},
): PointerEvent {
	return new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: init.pointerId ?? 1,
		pointerType: init.pointerType ?? "touch",
		clientX: init.clientX ?? 0,
		clientY: init.clientY ?? 0,
		button: init.button ?? 0,
		buttons: init.buttons ?? (type === "pointerup" ? 0 : 1),
		isPrimary: init.isPrimary ?? true,
	});
}

function keyEvent(
	key: string,
	init: { repeat?: boolean; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean } = {},
): KeyboardEvent {
	return new KeyboardEvent("keydown", {
		bubbles: true,
		cancelable: true,
		key,
		repeat: init.repeat ?? false,
		ctrlKey: init.ctrlKey ?? false,
		altKey: init.altKey ?? false,
		shiftKey: init.shiftKey ?? false,
	});
}

let control: ConfirmAction | null = null;
let auxLabel: Label | null = null;

QUnit.module("ui5.misc.util.actions.ConfirmAction", {
	afterEach() {
		control?.destroy();
		control = null;
		auxLabel?.destroy();
		auxLabel = null;
	},
});

QUnit.test("renders defaults, semantic types, enums, icon, and ARIA attributes", async (assert) => {
	assert.strictEqual(ConfirmMode.Slide, "Slide", "ConfirmMode.Slide registered on library");
	assert.strictEqual(ConfirmMode.Hold, "Hold", "ConfirmMode.Hold registered on library");
	assert.strictEqual(
		ConfirmActionType.Emphasized,
		"Emphasized",
		"ConfirmActionType.Emphasized registered on library",
	);

	control = new ConfirmAction({
		text: "Close HU",
		type: "Emphasized",
		width: "20rem",
	});
	auxLabel = new Label({
		text: "Finalize handling unit",
		labelFor: control,
	});
	// Explicitly also adding auxLabel to ariaLabelledBy verifies deduplication by rm.accessibilityState.
	control.addAriaLabelledBy(auxLabel);
	control.addAriaDescribedBy("external-desc-id");
	auxLabel.placeAt("qunit-fixture");
	control.placeAt("qunit-fixture");
	await nextUIUpdate();

	const root = control.getDomRef();
	const track = control.getDomRef("track");
	assert.ok(
		root?.classList.contains("ui5MiscUtilConfirmAction--mode-slide"),
		"defaults to Slide",
	);
	assert.ok(
		root?.classList.contains("ui5MiscUtilConfirmAction--type-emphasized"),
		"applies semantic type modifier",
	);
	assert.strictEqual(track?.getAttribute("role"), "button", "track has button role");
	assert.strictEqual(track?.getAttribute("tabindex"), "0", "enabled track is focusable");
	assert.strictEqual(
		control.hasLabelableHTMLElement(),
		false,
		"non-labelable <div> returns false for ILabelable.hasLabelableHTMLElement()",
	);
	assert.strictEqual(
		control.isA("sap.ui.core.IFormContent"),
		true,
		"implements sap.ui.core.IFormContent for Form/SimpleForm placement",
	);
	assert.strictEqual(
		control.getDomRef("hint")?.getAttribute("aria-hidden"),
		"true",
		"interaction hint carries aria-hidden=true to avoid double reading in browse mode",
	);
	assert.strictEqual(
		track?.getAttribute("aria-labelledby"),
		`${auxLabel.getId()} ${control.getId()}-label`,
		"ILabelable + ariaLabelledBy deduplicates external Label and appends internal label",
	);
	const describedBy = track?.getAttribute("aria-describedby") ?? "";
	assert.ok(
		describedBy.includes("external-desc-id") && describedBy.includes(`${control.getId()}-hint`),
		"merges consumer ariaDescribedBy with internal interaction hint",
	);
	assert.strictEqual(
		control.getFocusDomRef(),
		track,
		"getFocusDomRef returns the interactive track element",
	);
});

QUnit.test(
	"renders decorative icon with deterministic ID and without title/aria-label",
	async (assert) => {
		control = new ConfirmAction({
			text: "Close HU",
			icon: "sap-icon://accept",
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const thumbIcon = control
			.getDomRef("thumb")
			?.querySelector(".ui5MiscUtilConfirmActionThumbIcon");
		assert.ok(thumbIcon, "renders custom icon inside Slide thumb");
		assert.strictEqual(
			thumbIcon?.getAttribute("id"),
			`${control.getId()}-thumb-icon`,
			"Slide thumb icon has deterministic id",
		);
		assert.strictEqual(
			thumbIcon?.getAttribute("title"),
			null,
			"Slide thumb icon suppresses title",
		);
		assert.strictEqual(
			thumbIcon?.getAttribute("aria-label"),
			null,
			"Slide thumb icon suppresses aria-label",
		);

		control.setMode("Hold");
		await nextUIUpdate();
		const holdIcon = control.getDomRef("label")?.querySelector(".ui5MiscUtilConfirmActionIcon");
		assert.ok(holdIcon, "renders custom icon inside Hold label");
		assert.strictEqual(
			holdIcon?.getAttribute("id"),
			`${control.getId()}-label-icon`,
			"Hold icon has deterministic id",
		);
		assert.strictEqual(holdIcon?.getAttribute("title"), null, "Hold icon suppresses title");
		assert.strictEqual(
			holdIcon?.getAttribute("aria-label"),
			null,
			"Hold icon suppresses aria-label",
		);
	},
);

QUnit.test(
	"clamps holdDurationMs to [200, 10000] and restores default on null/undefined",
	(assert) => {
		control = new ConfirmAction({ mode: "Hold", text: "Post GI" });
		control.setHoldDurationMs(50);
		assert.strictEqual(control.getHoldDurationMs(), 200, "clamps below minimum to 200ms");

		control.setHoldDurationMs(25_000);
		assert.strictEqual(control.getHoldDurationMs(), 10_000, "clamps above maximum to 10000ms");

		control.setHoldDurationMs(Number.NaN);
		assert.strictEqual(control.getHoldDurationMs(), 200, "clamps non-finite to 200ms");

		control.setHoldDurationMs(650);
		assert.strictEqual(control.getHoldDurationMs(), 650, "keeps valid value");

		control.setHoldDurationMs(null);
		assert.strictEqual(control.getHoldDurationMs(), 800, "null restores default 800ms");

		control.setHoldDurationMs(undefined);
		assert.strictEqual(control.getHoldDurationMs(), 800, "undefined restores default 800ms");
	},
);

QUnit.test(
	"Slide confirms only at the release position and never treats a swipe as a tap",
	async (assert) => {
		const methods: string[] = [];
		control = new ConfirmAction({
			text: "Close HU",
			width: "300px",
			confirm: (event) => {
				methods.push(event.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;
		const { left, right, top } = track.getBoundingClientRect();
		const send = (type: string, clientX: number) =>
			track.dispatchEvent(pointerEvent(type, { clientX, clientY: top + 10 }));

		send("pointerdown", left + 10);
		send("pointermove", right);
		send("pointerup", left + 10);
		assert.deepEqual(methods, [], "returning to the start at release cancels the slide");

		send("pointerdown", left + 10);
		send("pointermove", right);
		track.style.width = "600px";
		send("pointerup", right);
		assert.deepEqual(methods, [], "release uses the new travel after widening the track");
		track.style.removeProperty("width");

		send("pointerdown", left + 10);
		send("pointermove", left + 50);
		send("pointerup", right);
		assert.deepEqual(
			methods,
			["slide"],
			"the last part of the slide can arrive with pointerup",
		);

		// A browser can coalesce movement before release. Only a stationary tap may arm.
		send("pointerdown", left + 10);
		send("pointerup", left + 80);
		assert.notOk(control.getDomRef()!.classList.contains("ui5MiscUtilConfirmAction--armed"));
	},
);

QUnit.test(
	"a clone cancels a pending confirmation when the context changes under the same label",
	async (assert) => {
		const model = new JSONModel({ a: {}, b: {} });
		const template = new ConfirmAction({ text: "Close HU", width: "300px" });
		const copy = template.clone();
		try {
			const a = model.createBindingContext("/a")!;
			const b = model.createBindingContext("/b")!;
			for (const button of [template, copy]) {
				button.setModel(model);
				button.setBindingContext(a);
				button.placeAt("qunit-fixture");
			}
			await nextUIUpdate();
			const commits: string[] = [];
			for (const button of [template, copy]) {
				button.attachConfirm(() => commits.push(button.getBindingContext()!.getPath()));
				button.getDomRef("track")!.dispatchEvent(keyEvent("Enter"));
			}
			copy.setBindingContext(b);
			copy.getDomRef("track")!.dispatchEvent(keyEvent("Enter"));
			assert.deepEqual(commits, [], "B needs a fresh second Enter");
			template.getDomRef("track")!.dispatchEvent(keyEvent("Enter"));
			copy.getDomRef("track")!.dispatchEvent(keyEvent("Enter"));
			assert.deepEqual(commits, ["/a", "/b"], "each instance owns its confirmation");
		} finally {
			copy.destroy();
			template.destroy();
			model.destroy();
		}
	},
);

QUnit.test("a slide cannot move to another binding context", async (assert) => {
	const model = new JSONModel({ a: {}, b: {} });
	control = new ConfirmAction({ text: "Close HU", width: "300px" });
	let count = 0;
	control.attachConfirm(() => count++);
	control.setModel(model);
	control.setBindingContext(model.createBindingContext("/a")!);
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	const track = control.getDomRef("track")!;
	const { left, right, top } = track.getBoundingClientRect();
	const send = (type: string, clientX: number) =>
		track.dispatchEvent(pointerEvent(type, { clientX, clientY: top + 10 }));
	send("pointerdown", left + 10);
	send("pointermove", right);
	control.setBindingContext(model.createBindingContext("/b")!);
	send("pointerup", right);
	assert.strictEqual(count, 0);
	model.destroy();
});

QUnit.test("a queued busy binding preserves the committed gesture", async (assert) => {
	control = new ConfirmAction({ text: "Close HU" });
	const model = new JSONModel({ running: false });
	control.setModel(model);
	control.bindProperty("busy", { path: "/running" });
	control.attachConfirm(() => {
		// ActionState dispatches its next queued action in a microtask.
		queueMicrotask(() => model.setProperty("/running", true));
	});
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	const track = control.getDomRef("track") as HTMLElement;
	track.dispatchEvent(keyEvent("Enter"));
	track.dispatchEvent(keyEvent("Enter"));
	await Promise.resolve();
	assert.ok(control.getBusy());
	const confirmed = () =>
		control?.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--confirmed");
	assert.ok(confirmed(), "binding updates after the event retain confirmation");
	model.setProperty("/running", false);
	assert.notOk(confirmed(), "the end of the action clears confirmation");
	model.destroy();
});

QUnit.test("a confirm listener cannot re-enter the confirmation gesture", async (assert) => {
	let confirms = 0;
	control = new ConfirmAction({ text: "Close HU" });
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	const track = control.getDomRef("track") as HTMLElement;
	const trigger = () => track.dispatchEvent(keyEvent("Enter"));
	control.attachConfirm(() => {
		if (++confirms === 1) {
			trigger();
			trigger();
		}
	});
	trigger();
	trigger();
	assert.strictEqual(confirms, 1, "one confirmation per user interaction");
	trigger();
	trigger();
	assert.strictEqual(confirms, 2, "input is accepted again after dispatch");
});

QUnit.test(
	"Slide mode: full drag confirms, partial drag snaps back without confirming",
	async (assert) => {
		const methods: string[] = [];
		control = new ConfirmAction({
			text: "Close HU",
			width: "300px",
			confirm: (ev) => {
				methods.push(ev.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;
		const rect = track.getBoundingClientRect();

		// Non-primary pointer and secondary mouse button are ignored.
		track.dispatchEvent(
			pointerEvent("pointerdown", { isPrimary: false, clientX: rect.left + 10 }),
		);
		track.dispatchEvent(pointerEvent("pointerdown", { button: 2, clientX: rect.left + 10 }));
		track.dispatchEvent(pointerEvent("pointerup", { button: 2, clientX: rect.left + 10 }));
		assert.deepEqual(methods, [], "non-primary / right-click pointers are ignored");

		// Partial drag (~40%): should snap back and NOT fire confirm.
		track.dispatchEvent(
			pointerEvent("pointerdown", { clientX: rect.left + 10, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointermove", { clientX: rect.left + 100, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointerup", { clientX: rect.left + 100, clientY: rect.top + 10 }),
		);
		assert.deepEqual(methods, [], "partial slide does not fire confirm");

		// Full drag (>= 85%): should fire confirm({ method: "slide" }) and reset progress.
		track.dispatchEvent(
			pointerEvent("pointerdown", { clientX: rect.left + 10, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointermove", { clientX: rect.left + 40, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointermove", { clientX: rect.right, clientY: rect.top + 10 }),
		);
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--threshold"),
			"applies --threshold class once drag crosses confirm threshold",
		);
		assert.strictEqual(
			track.style.getPropertyValue("--ui5MiscUtilConfirmAction-fillRatio"),
			"1",
			"fill reaches 100% at end of track with no right-edge gap",
		);
		track.dispatchEvent(
			pointerEvent("pointerup", { clientX: rect.right, clientY: rect.top + 10 }),
		);

		assert.deepEqual(methods, ["slide"], "full slide fires confirm with method 'slide'");
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--threshold"),
			"clears --threshold class after confirm",
		);
		assert.strictEqual(
			track.style.getPropertyValue("--ui5MiscUtilConfirmAction-fillRatio"),
			"",
			"resets fillRatio CSS variable cleanly after confirm",
		);

		// Async confirm handler setting busy="true" holds --confirmed until setBusy(false).
		control.destroy();
		control = new ConfirmAction({
			text: "Close HU",
			width: "300px",
			confirm: () => {
				control?.setBusy(true);
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		const asyncTrack = control.getDomRef("track") as HTMLElement;
		const asyncRect = asyncTrack.getBoundingClientRect();
		asyncTrack.dispatchEvent(
			pointerEvent("pointerdown", {
				clientX: asyncRect.left + 10,
				clientY: asyncRect.top + 10,
			}),
		);
		asyncTrack.dispatchEvent(
			pointerEvent("pointermove", {
				clientX: asyncRect.right,
				clientY: asyncRect.top + 10,
			}),
		);
		asyncTrack.dispatchEvent(
			pointerEvent("pointerup", {
				clientX: asyncRect.right,
				clientY: asyncRect.top + 10,
			}),
		);
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--confirmed"),
			"holds --confirmed visual state while async busy is active",
		);
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--confirmed-slide"),
			"pins Slide thumb via --confirmed-slide for slide confirmations",
		);
		// Re-rendering while busy="true" preserves --confirmed and --confirmed-slide.
		control.invalidate();
		await nextUIUpdate();
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--confirmed"),
			"preserves --confirmed across re-render while busy is true",
		);
		control.setBusy(false);
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--confirmed"),
			"clears --confirmed once setBusy(false) finishes",
		);

		// Synchronous setDisabledReason inside confirm handler must not leak --confirmed.
		control.destroy();
		control = new ConfirmAction({
			text: "Close HU",
			width: "300px",
			confirm: () => {
				control?.setDisabledReason("Already closed.");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		const blockedTrack = control.getDomRef("track") as HTMLElement;
		blockedTrack.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
		blockedTrack.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--confirmed"),
			"does not apply --confirmed when handler disables/blocks the control",
		);
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--confirmed-slide"),
			"keyboard confirm never sets --confirmed-slide",
		);
	},
);

QUnit.test("Slide mode: RTL leftward drag confirms and rightward drag cancels", async (assert) => {
	const rtlStub = sinon.stub(Localization, "getRTL").returns(true);
	const methods: string[] = [];
	try {
		control = new ConfirmAction({
			text: "Close HU",
			width: "300px",
			confirm: (ev) => {
				methods.push(ev.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;
		const rect = track.getBoundingClientRect();

		// Rightward drag in RTL cancels instead of confirming or arming.
		track.dispatchEvent(
			pointerEvent("pointerdown", { clientX: rect.left + 20, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointermove", { clientX: rect.left + 80, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointerup", { clientX: rect.left + 80, clientY: rect.top + 10 }),
		);
		assert.deepEqual(methods, [], "rightward drag in RTL does not confirm");
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"rightward drag in RTL does not arm",
		);

		// Leftward drag in RTL confirms.
		track.dispatchEvent(
			pointerEvent("pointerdown", { clientX: rect.right - 10, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointermove", { clientX: rect.right - 40, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointermove", { clientX: rect.left, clientY: rect.top + 10 }),
		);
		track.dispatchEvent(
			pointerEvent("pointerup", { clientX: rect.left, clientY: rect.top + 10 }),
		);
		assert.deepEqual(methods, ["slide"], "leftward drag in RTL fires confirm");
	} finally {
		rtlStub.restore();
	}
});

QUnit.test(
	"Slide mode: vertical swipe, reverse drag, pointerleave, and pointercancel abort cleanly",
	async (assert) => {
		let confirmed = 0;
		control = new ConfirmAction({
			text: "Close HU",
			width: "300px",
			confirm: () => {
				confirmed++;
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;

		// Vertical swipe
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 20, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointermove", { clientX: 22, clientY: 60 }));
		track.dispatchEvent(pointerEvent("pointerup", { clientX: 22, clientY: 60 }));

		// Reverse (leftward) drag in LTR cancels instead of locking or arming
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 120, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointermove", { clientX: 40, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointerup", { clientX: 40, clientY: 20 }));

		// Mouse button released outside without prior pointerleave (buttons === 0 on pointermove)
		track.dispatchEvent(
			pointerEvent("pointerdown", { pointerType: "mouse", clientX: 20, clientY: 20 }),
		);
		track.dispatchEvent(
			pointerEvent("pointermove", {
				pointerType: "mouse",
				buttons: 0,
				clientX: 280,
				clientY: 20,
			}),
		);

		// Pointer leaves before locking
		track.dispatchEvent(
			pointerEvent("pointerdown", { pointerType: "mouse", clientX: 20, clientY: 20 }),
		);
		track.dispatchEvent(
			pointerEvent("pointerleave", { pointerType: "mouse", clientX: 20, clientY: 20 }),
		);

		// Locked drag interrupted by pointercancel
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 20, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointermove", { clientX: 120, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointercancel", { clientX: 120, clientY: 20 }));

		assert.strictEqual(confirmed, 0, "aborted gestures never fire confirm");
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"aborted gestures never arm",
		);
	},
);

QUnit.test(
	"Slide mode: single non-drag tap uses two-step Arm -> Confirm fallback with custom armedText",
	async (assert) => {
		const methods: string[] = [];
		control = new ConfirmAction({
			text: "Confirm Zero Stock",
			armedText: "Tap again to confirm zero stock",
			width: "300px",
			confirm: (ev) => {
				methods.push(ev.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;

		// First stationary tap arms the control with custom armedText.
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 30, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointerup", { clientX: 30, clientY: 20 }));
		assert.deepEqual(methods, [], "first tap only arms");
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"control enters armed visual state",
		);
		assert.strictEqual(
			control.getDomRef("label")?.textContent,
			"Tap again to confirm zero stock",
			"displays custom armedText while armed",
		);

		// Second tap confirms.
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 30, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointerup", { clientX: 30, clientY: 20 }));
		assert.deepEqual(methods, ["tap"], "second tap fires confirm with method 'tap'");
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"armed state clears after confirm",
		);
	},
);

QUnit.test(
	"Hold mode: completes after holdDurationMs and cancels on early release, drift, or blur",
	async (assert) => {
		const methods: string[] = [];
		control = new ConfirmAction({
			mode: "Hold",
			text: "Post Goods Issue",
			holdDurationMs: 200,
			confirm: (ev) => {
				methods.push(ev.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;

		// Early release should not confirm.
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointerup", { clientX: 40, clientY: 20 }));
		assert.deepEqual(methods, [], "immediate release does not confirm");

		// Excessive drift (> 12px) should cancel hold.
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointermove", { clientX: 70, clientY: 20 }));
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, [], "drifting beyond slop cancels hold");

		// Blur mid-hold cancels hold.
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
		track.dispatchEvent(new FocusEvent("blur"));
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, [], "blur cancels active hold");

		// Full hold completes and fires confirm({ method: "hold" }).
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, ["hold"], "sustained hold fires confirm with method 'hold'");
	},
);

QUnit.test(
	"Keyboard parity: Space/Enter two-step confirm, modifier/repeat guards, Escape & blur cancel",
	async (assert) => {
		const methods: string[] = [];
		control = new ConfirmAction({
			mode: "Hold",
			text: "Cancel WT",
			confirm: (ev) => {
				methods.push(ev.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;

		// Key repeat and modified shortcuts (Ctrl+Enter) are ignored.
		track.dispatchEvent(keyEvent("Enter", { repeat: true }));
		track.dispatchEvent(keyEvent("Enter", { ctrlKey: true }));
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"auto-repeat and modified keys do not arm",
		);

		// First Space arms; Escape cancels.
		track.dispatchEvent(keyEvent(" "));
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"first Space arms control",
		);
		track.dispatchEvent(keyEvent("Escape"));
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"Escape cancels armed state",
		);

		// Blur cancels armed state.
		track.dispatchEvent(keyEvent("Enter"));
		assert.ok(control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"));
		track.dispatchEvent(new FocusEvent("blur"));
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"blur cancels armed state",
		);

		// Space + Enter confirms with method 'keyboard'.
		track.dispatchEvent(keyEvent(" "));
		track.dispatchEvent(keyEvent("Enter"));
		assert.deepEqual(methods, ["keyboard"], "two-step keyboard activation fires confirm");
	},
);

QUnit.test(
	"ActionState binding: disabledReason inline text and explainWhenDisabled blockedPress",
	async (assert) => {
		const confirmed: string[] = [];
		const blocked: string[] = [];
		const model = new JSONModel({
			closeHu: {
				enabled: true,
				visible: true,
				reason: "Weigh the crate before closing.",
			},
		});

		control = new ConfirmAction({
			text: "Close HU",
			enabled: "{actions>/closeHu/enabled}",
			visible: "{actions>/closeHu/visible}",
			disabledReason: "{actions>/closeHu/reason}",
			confirm: (ev) => {
				confirmed.push(ev.getParameter("method") ?? "");
			},
			blockedPress: (ev) => {
				blocked.push(ev.getParameter("reason") ?? "");
			},
		});
		control.setModel(model, "actions");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const root = control.getDomRef();
		const track = control.getDomRef("track") as HTMLElement;
		const reasonEl = control.getDomRef("reason");

		assert.ok(
			root?.classList.contains("ui5MiscUtilConfirmAction--blocked"),
			"renders blocked state when enabled=true and disabledReason is set",
		);
		assert.strictEqual(
			track.getAttribute("aria-disabled"),
			null,
			"blocked (explainWhenDisabled) remains pressable without aria-disabled",
		);
		assert.strictEqual(
			reasonEl?.textContent,
			"Weigh the crate before closing.",
			"displays disabledReason inline",
		);
		assert.strictEqual(
			track.getAttribute("aria-describedby"),
			`${control.getId()}-reason`,
			"aria-describedby points to reason (omitting slide hint while blocked)",
		);

		// Single tap fires blockedPress instead of arming/confirming.
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 20, clientY: 20 }));
		track.dispatchEvent(pointerEvent("pointerup", { clientX: 20, clientY: 20 }));
		assert.deepEqual(confirmed, [], "does not fire confirm while blocked");
		assert.deepEqual(
			blocked,
			["Weigh the crate before closing."],
			"single tap fires blockedPress with reason",
		);

		// Enter also fires blockedPress.
		track.dispatchEvent(keyEvent("Enter"));
		assert.strictEqual(blocked.length, 2, "Enter fires blockedPress while blocked");

		// When enabled=false, neither blockedPress nor confirm fires.
		model.setProperty("/closeHu/enabled", false);
		await nextUIUpdate();
		const disabledTrack = control.getDomRef("track") as HTMLElement;
		assert.strictEqual(
			disabledTrack.getAttribute("aria-disabled"),
			"true",
			"sets aria-disabled",
		);
		disabledTrack.dispatchEvent(pointerEvent("pointerdown", { clientX: 20, clientY: 20 }));
		disabledTrack.dispatchEvent(keyEvent("Enter"));
		assert.strictEqual(blocked.length, 2, "disabled control ignores blockedPress");
		assert.strictEqual(confirmed.length, 0, "disabled control ignores confirm");
	},
);

QUnit.test(
	"Mid-gesture setBusy (live DOM sync) and destroy cleanly abort without confirming",
	async (assert) => {
		let confirmed = 0;
		control = new ConfirmAction({
			mode: "Hold",
			text: "Post GI",
			holdDurationMs: 200,
			confirm: () => {
				confirmed++;
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
		control.setBusy(true);
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--busy"),
			"setBusy(true) syncs --busy class on live DOM without re-render",
		);
		assert.strictEqual(
			track.getAttribute("aria-busy"),
			"true",
			"setBusy(true) syncs aria-busy on track",
		);
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.strictEqual(confirmed, 0, "setBusy(true) aborts active hold cleanly");

		control.setBusy(false);
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--busy"),
			"setBusy(false) clears --busy class on live DOM",
		);
		assert.strictEqual(
			track.getAttribute("aria-busy"),
			null,
			"setBusy(false) removes aria-busy",
		);

		// Mid-hold destroy() cleans up rAF without firing confirm.
		track.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
		control.destroy();
		control = null;
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.strictEqual(
			confirmed,
			0,
			"destroy() mid-hold aborts cleanly without firing confirm",
		);
	},
);

QUnit.test(
	"Concurrency guards: setMode mid-hold, Enter mid-hold, and re-entrant pointerdown do not double-confirm",
	async (assert) => {
		const methods: string[] = [];
		control = new ConfirmAction({
			mode: "Hold",
			text: "Post GI",
			holdDurationMs: 200,
			confirm: (ev) => {
				methods.push(ev.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const track = control.getDomRef("track") as HTMLElement;

		// Enter/Space pressed mid-hold must not arm or double-confirm.
		track.dispatchEvent(
			pointerEvent("pointerdown", { pointerId: 1, clientX: 40, clientY: 20 }),
		);
		track.dispatchEvent(keyEvent("Enter"));
		track.dispatchEvent(keyEvent("Enter"));
		// Re-entrant second primary pointerdown is ignored while active.
		track.dispatchEvent(
			pointerEvent("pointerdown", { pointerId: 2, clientX: 50, clientY: 20 }),
		);
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, ["hold"], "only the active hold confirms once");
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
			"not left armed after hold confirm",
		);

		// Calling setMode("Slide") mid-hold synchronously aborts the hold rAF before re-render.
		track.dispatchEvent(
			pointerEvent("pointerdown", { pointerId: 3, clientX: 40, clientY: 20 }),
		);
		control.setMode("Slide");
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, ["hold"], "setMode() mid-hold aborts cleanly without confirming");
	},
);

QUnit.test(
	"Lifecycle & native UI5 APIs: setEnabled(false/null), setDisabledReason mid-hold, EnabledPropagator, and tooltip",
	async (assert) => {
		let confirmed = 0;
		const toolbar = new Toolbar({ enabled: true });
		const action = new ConfirmAction({
			mode: "Hold",
			text: "Post GI",
			tooltip: "Confirm goods issue",
			holdDurationMs: 200,
			confirm: () => {
				confirmed++;
			},
		});
		toolbar.addContent(action);
		toolbar.placeAt("qunit-fixture");
		await nextUIUpdate();

		try {
			const track = action.getDomRef("track") as HTMLElement;
			assert.strictEqual(
				track.getAttribute("title"),
				"Confirm goods issue",
				"renders explicit tooltip on title",
			);

			// setEnabled(false) mid-hold aborts cleanly; setEnabled(null) restores default true.
			track.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
			action.setEnabled(false);
			await new Promise((resolve) => setTimeout(resolve, 240));
			assert.strictEqual(confirmed, 0, "setEnabled(false) mid-hold aborts cleanly");

			action.setEnabled(null);
			assert.strictEqual(action.getEnabled(), true, "setEnabled(null) restores default true");
			await nextUIUpdate();

			// setDisabledReason mid-hold aborts cleanly.
			const track2 = action.getDomRef("track") as HTMLElement;
			track2.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
			action.setDisabledReason("Weigh HU first");
			await new Promise((resolve) => setTimeout(resolve, 240));
			assert.strictEqual(confirmed, 0, "setDisabledReason mid-hold aborts cleanly");
			action.setDisabledReason("");
			await nextUIUpdate();

			// EnabledPropagator: disabling parent Toolbar mid-hold aborts active hold before re-render.
			const track3 = action.getDomRef("track") as HTMLElement;
			track3.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 20 }));
			toolbar.setEnabled(false);
			await new Promise((resolve) => setTimeout(resolve, 240));
			assert.strictEqual(
				confirmed,
				0,
				"parent Toolbar.setEnabled(false) mid-hold aborts cleanly",
			);
			await nextUIUpdate();
			assert.strictEqual(
				action.getEnabled(),
				false,
				"EnabledPropagator inherits disabled state from parent Toolbar",
			);
			assert.strictEqual(
				action.getDomRef("track")?.getAttribute("aria-disabled"),
				"true",
				"inherited disabled sets aria-disabled via accessibilityState",
			);
		} finally {
			toolbar.destroy();
		}
	},
);

QUnit.test(
	"Armed timeout, visibilitychange, Escape/Enter propagation, setText/setArmedText, reduced motion, and maxTravel <= 0",
	async (assert) => {
		const announceSpy = sinon.spy(InvisibleMessage.getInstance(), "announce");
		const animStub = sinon
			.stub(ControlBehavior, "getAnimationMode")
			.returns(AnimationMode.none);
		const origVisibilityDescriptor = Object.getOwnPropertyDescriptor(
			document,
			"visibilityState",
		);
		let clock: sinon.SinonFakeTimers | null = null;
		let confirmed = 0;

		try {
			control = new ConfirmAction({
				mode: "Slide",
				text: "Close HU",
				width: "40px",
				confirm: () => {
					confirmed++;
				},
			});
			control.placeAt("qunit-fixture");
			await nextUIUpdate();

			const track = control.getDomRef("track") as HTMLElement;

			// Narrow track (maxTravel <= 0): horizontal drag cancels instead of arming/confirming.
			track.dispatchEvent(pointerEvent("pointerdown", { clientX: 5, clientY: 10 }));
			track.dispatchEvent(pointerEvent("pointermove", { clientX: 45, clientY: 10 }));
			track.dispatchEvent(pointerEvent("pointerup", { clientX: 45, clientY: 10 }));
			assert.notOk(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
				"maxTravel <= 0 drag does not arm",
			);

			// Arm via keyboard, then let 5000ms timeout expire under fake timers.
			clock = sinon.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
			track.dispatchEvent(keyEvent("Enter"));
			assert.ok(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
				"armed on first Enter",
			);
			clock.tick(5000);
			clock.restore();
			clock = null;
			assert.notOk(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
				"armed state clears after 5000ms timeout",
			);
			assert.ok(
				announceSpy.callCount >= 2,
				"announces both armed prompt and timeout cancellation via InvisibleMessage",
			);

			// Consumed Escape and Enter do not bubble past the control (prevents closing parent Dialog).
			let parentKeyDownCount = 0;
			const onParentKeyDown = () => {
				parentKeyDownCount++;
			};
			const fixture = document.getElementById("qunit-fixture")!;
			fixture.addEventListener("keydown", onParentKeyDown);
			try {
				track.dispatchEvent(keyEvent("Enter"));
				assert.strictEqual(parentKeyDownCount, 0, "consumed Enter stops propagation");
				track.dispatchEvent(keyEvent("Escape"));
				assert.strictEqual(
					parentKeyDownCount,
					0,
					"consumed Escape stops propagation while armed",
				);
				assert.notOk(
					control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
					"Escape disarms",
				);
			} finally {
				fixture.removeEventListener("keydown", onParentKeyDown);
			}

			// setArmedText updates live armed label; setText aborts armed state cleanly.
			track.dispatchEvent(keyEvent("Enter"));
			control.setArmedText("Confirm HU now");
			assert.strictEqual(
				control.getDomRef("label")?.textContent,
				"Confirm HU now",
				"setArmedText updates live label while armed without re-render",
			);
			control.setText("Scrap HU");
			assert.notOk(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
				"setText aborts armed state synchronously so user cannot confirm a changed action",
			);

			// visibilitychange (hidden) clears armed state cleanly.
			await nextUIUpdate();
			const refreshedTrack = control.getDomRef("track") as HTMLElement;
			refreshedTrack.dispatchEvent(keyEvent("Enter"));
			assert.ok(control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"));
			Object.defineProperty(document, "visibilityState", {
				value: "hidden",
				configurable: true,
			});
			document.dispatchEvent(new Event("visibilitychange"));
			assert.notOk(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--armed"),
				"visibilitychange hidden clears armed state",
			);

			// ControlBehavior.getAnimationMode(): none and minimal skip --snapping; full applies --snapping.
			control.setWidth("300px");
			await nextUIUpdate();
			const wideTrack = control.getDomRef("track") as HTMLElement;
			const rect = wideTrack.getBoundingClientRect();
			const doPartialDrag = () => {
				wideTrack.dispatchEvent(
					pointerEvent("pointerdown", {
						clientX: rect.left + 10,
						clientY: rect.top + 10,
					}),
				);
				wideTrack.dispatchEvent(
					pointerEvent("pointermove", {
						clientX: rect.left + 90,
						clientY: rect.top + 10,
					}),
				);
				wideTrack.dispatchEvent(
					pointerEvent("pointerup", { clientX: rect.left + 90, clientY: rect.top + 10 }),
				);
			};

			doPartialDrag();
			assert.notOk(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--snapping"),
				"AnimationMode.none skips snap-back transition class",
			);

			animStub.returns(AnimationMode.minimal);
			doPartialDrag();
			assert.notOk(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--snapping"),
				"AnimationMode.minimal skips snap-back transition class",
			);

			animStub.returns(AnimationMode.full);
			doPartialDrag();
			assert.ok(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--snapping"),
				"AnimationMode.full applies snap-back transition class",
			);

			assert.strictEqual(confirmed, 0, "no unintended confirm fired");
		} finally {
			if (origVisibilityDescriptor) {
				Object.defineProperty(document, "visibilityState", origVisibilityDescriptor);
			} else {
				delete (document as unknown as Record<string, unknown>).visibilityState;
			}
			clock?.restore();
			animStub.restore();
			announceSpy.restore();
		}
	},
);

QUnit.test(
	"Hold mode circular variants (CircleFill and CircleRing): rendering, confirm, setHoldVariant abort, and Slide ignore",
	async (assert) => {
		assert.strictEqual(ConfirmHoldVariant.Bar, "Bar", "ConfirmHoldVariant.Bar registered");
		assert.strictEqual(
			ConfirmHoldVariant.CircleFill,
			"CircleFill",
			"ConfirmHoldVariant.CircleFill registered",
		);
		assert.strictEqual(
			ConfirmHoldVariant.CircleRing,
			"CircleRing",
			"ConfirmHoldVariant.CircleRing registered",
		);
		assert.strictEqual(ConfirmMethod.Slide, "slide", "ConfirmMethod.Slide registered");
		assert.strictEqual(ConfirmMethod.Hold, "hold", "ConfirmMethod.Hold registered");
		assert.strictEqual(ConfirmMethod.Keyboard, "keyboard", "ConfirmMethod.Keyboard registered");
		assert.strictEqual(ConfirmMethod.Tap, "tap", "ConfirmMethod.Tap registered");

		const methods: string[] = [];
		control = new ConfirmAction({
			mode: "Hold",
			holdVariant: "CircleFill",
			text: "Post GI",
			icon: "sap-icon://shipping-status",
			holdDurationMs: 200,
			confirm: (ev) => {
				methods.push(ev.getParameter("method") ?? "");
			},
		});
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--hold-circlefill"),
			"applies --hold-circlefill modifier",
		);
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--circular"),
			"applies --circular modifier",
		);
		assert.ok(control.getDomRef("fill"), "CircleFill renders fill disc element");
		assert.ok(control.getDomRef("labelFill"), "CircleFill renders inverse label layer");
		assert.notOk(control.getDomRef("ring"), "CircleFill does not render SVG ring");

		// Holding CircleFill completes confirmation.
		const fillTrack = control.getDomRef("track") as HTMLElement;
		fillTrack.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 40 }));
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, ["hold"], "CircleFill fires confirm({ method: 'hold' })");

		// Switching to CircleRing mid-hold aborts cleanly and renders SVG progress ring without linear fill.
		fillTrack.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 40 }));
		control.setHoldVariant("CircleRing");
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, ["hold"], "setHoldVariant mid-hold aborts without confirming");
		await nextUIUpdate();

		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--hold-circlering"),
			"applies --hold-circlering modifier",
		);
		assert.ok(control.getDomRef("ring"), "CircleRing renders SVG progress ring");
		assert.notOk(control.getDomRef("fill"), "CircleRing omits linear fill element");
		assert.notOk(
			control.getDomRef("labelFill"),
			"CircleRing omits clipped inverse label layer",
		);

		// Holding CircleRing completes confirmation.
		const ringTrack = control.getDomRef("track") as HTMLElement;
		ringTrack.dispatchEvent(pointerEvent("pointerdown", { clientX: 40, clientY: 40 }));
		await new Promise((resolve) => setTimeout(resolve, 260));
		assert.deepEqual(methods, ["hold", "hold"], "CircleRing fires confirm({ method: 'hold' })");

		// Slide mode ignores holdVariant.
		control.setMode("Slide");
		await nextUIUpdate();
		assert.notOk(
			control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--circular"),
			"Slide mode ignores holdVariant and omits --circular",
		);
		assert.notOk(control.getDomRef("ring"), "Slide mode does not render SVG progress ring");
	},
);

QUnit.test(
	"Batch 1-3 hardening: lostpointercapture, window/track blur, no-op setters, Space scroll guard, circular armed prompt, and busy hint sync",
	async (assert) => {
		const announceSpy = sinon.spy(InvisibleMessage.getInstance(), "announce");
		const methods: string[] = [];
		try {
			control = new ConfirmAction({
				mode: "Hold",
				holdVariant: "CircleRing",
				text: "Post GI",
				holdDurationMs: 200,
				confirm: (ev) => {
					methods.push(ev.getParameter("method") ?? "");
				},
			});
			control.placeAt("qunit-fixture");
			await nextUIUpdate();

			const track = control.getDomRef("track") as HTMLElement;

			// Circular Hold armed prompt is concise in DOM while InvisibleMessage announces full prompt.
			track.dispatchEvent(keyEvent("Enter"));
			assert.strictEqual(
				control.getDomRef("label-text")?.textContent,
				"Confirm: Post GI",
				"circular armed DOM label uses concise Confirm: <label>",
			);
			assert.strictEqual(
				announceSpy.lastCall.args[0],
				"Press again to confirm: Post GI",
				"InvisibleMessage still announces full armed prompt",
			);
			track.dispatchEvent(keyEvent("Escape"));

			// Idle Escape does NOT preventDefault or stopPropagation.
			let parentEscapes = 0;
			const onParentKey = () => {
				parentEscapes++;
			};
			const fixture = document.getElementById("qunit-fixture")!;
			fixture.addEventListener("keydown", onParentKey);
			try {
				const idleEsc = keyEvent("Escape");
				track.dispatchEvent(idleEsc);
				assert.strictEqual(idleEsc.defaultPrevented, false, "idle Escape not prevented");
				assert.strictEqual(parentEscapes, 1, "idle Escape bubbles to parent");
			} finally {
				fixture.removeEventListener("keydown", onParentKey);
			}

			// lostpointercapture cancels active Hold (ignoring wrong pointerId).
			track.dispatchEvent(
				pointerEvent("pointerdown", { pointerId: 1, clientX: 40, clientY: 40 }),
			);
			track.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 2 }));
			assert.ok(
				control.getDomRef()?.classList.contains("ui5MiscUtilConfirmAction--active"),
				"wrong pointerId lostpointercapture ignored",
			);
			track.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 1 }));
			await new Promise((resolve) => setTimeout(resolve, 240));
			assert.deepEqual(methods, [], "matching lostpointercapture cancels Hold");

			// window blur cancels active Hold.
			track.dispatchEvent(
				pointerEvent("pointerdown", { pointerId: 1, clientX: 40, clientY: 40 }),
			);
			window.dispatchEvent(new Event("blur"));
			await new Promise((resolve) => setTimeout(resolve, 240));
			assert.deepEqual(methods, [], "window blur cancels active Hold");

			// No-op setters do NOT abort active Hold.
			track.dispatchEvent(
				pointerEvent("pointerdown", { pointerId: 1, clientX: 40, clientY: 40 }),
			);
			control.setMode("Hold");
			control.setHoldVariant("CircleRing");
			control.setText("Post GI");
			await new Promise((resolve) => setTimeout(resolve, 250));
			assert.deepEqual(methods, ["hold"], "no-op setters preserve active Hold");

			// Dynamic setBusy(true) removes -hint from aria-describedby and Space still prevents scroll.
			control.setBusy(true);
			assert.notOk(
				track.getAttribute("aria-describedby")?.includes(`${control.getId()}-hint`),
				"setBusy(true) removes -hint from aria-describedby",
			);
			const busySpace = keyEvent(" ");
			track.dispatchEvent(busySpace);
			assert.strictEqual(
				busySpace.defaultPrevented,
				true,
				"Space on busy track prevents scroll",
			);
			control.setBusy(false);
			assert.ok(
				track.getAttribute("aria-describedby")?.includes(`${control.getId()}-hint`),
				"setBusy(false) restores -hint in aria-describedby",
			);

			// Disabled control omits #hint from DOM.
			control.setEnabled(false);
			await nextUIUpdate();
			assert.strictEqual(control.getDomRef("hint"), null, "disabled control omits #hint");

			// Track blur cancels locked Slide drag.
			control.setEnabled(true);
			control.setMode("Slide");
			control.setWidth("300px");
			await nextUIUpdate();
			const slideTrack = control.getDomRef("track") as HTMLElement;
			const rect = slideTrack.getBoundingClientRect();
			slideTrack.dispatchEvent(
				pointerEvent("pointerdown", { clientX: rect.left + 10, clientY: rect.top + 10 }),
			);
			slideTrack.dispatchEvent(
				pointerEvent("pointermove", { clientX: rect.left + 80, clientY: rect.top + 10 }),
			);
			slideTrack.dispatchEvent(new FocusEvent("blur"));
			slideTrack.dispatchEvent(
				pointerEvent("pointerup", { clientX: rect.right, clientY: rect.top + 10 }),
			);
			assert.deepEqual(methods, ["hold"], "track blur cancels locked Slide drag");
		} finally {
			announceSpy.restore();
		}
	},
);

QUnit.test(
	"Public CSS custom properties override semantic type defaults across Slide, CircleFill, and CircleRing",
	async (assert) => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-height", "64px");
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-thumbWidth", "56px");
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-circleSize", "112px");
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-borderRadius", "12px");
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-trackBackground", "rgb(10, 20, 30)");
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-trackBorderColor", "rgb(70, 80, 90)");
		fixture.style.setProperty(
			"--ui5MiscUtilConfirmAction-trackTextColor",
			"rgb(240, 241, 242)",
		);
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-fillBackground", "rgb(110, 40, 180)");
		fixture.style.setProperty("--ui5MiscUtilConfirmAction-fillTextColor", "rgb(255, 255, 255)");

		try {
			control = new ConfirmAction({
				mode: "Slide",
				type: "Accept",
				text: "Custom Brand",
			});
			control.placeAt("qunit-fixture");
			await nextUIUpdate();

			const track = control.getDomRef("track") as HTMLElement;
			const fill = control.getDomRef("fill") as HTMLElement;
			const thumb = control.getDomRef("thumb") as HTMLElement;
			const labelBase = control.getDomRef("label") as HTMLElement;
			const labelFill = control.getDomRef("labelFill") as HTMLElement;
			assert.strictEqual(
				window.getComputedStyle(track).minHeight,
				"64px",
				"--ui5MiscUtilConfirmAction-height controls track min-height",
			);
			assert.strictEqual(
				window.getComputedStyle(track).borderTopLeftRadius,
				"12px",
				"--ui5MiscUtilConfirmAction-borderRadius controls track radius",
			);
			assert.strictEqual(
				window.getComputedStyle(thumb).width,
				"56px",
				"--ui5MiscUtilConfirmAction-thumbWidth controls Slide thumb width",
			);
			const trackStyle = window.getComputedStyle(track);
			const expectedThumbRadius = Math.max(
				0,
				Number.parseFloat(trackStyle.borderTopLeftRadius) -
					Number.parseFloat(trackStyle.paddingTop) -
					Number.parseFloat(trackStyle.borderTopWidth),
			);
			assert.ok(
				Math.abs(
					Number.parseFloat(window.getComputedStyle(thumb).borderTopLeftRadius) -
						expectedThumbRadius,
				) < 0.5,
				"Slide thumb border-radius is concentric with track radius minus padding and border",
			);
			// Verify concentric square thumb geometry across multiple heights, radii, and densities
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-thumbWidth");
			for (const compact of [false, true]) {
				fixture.classList.toggle("sapUiSizeCompact", compact);
				for (const h of ["2rem", "2.5rem", "3rem", "3.5rem", "4.5rem"]) {
					fixture.style.setProperty("--ui5MiscUtilConfirmAction-height", h);
					for (const r of ["0px", "4px", "8px", "16px", "9999px"]) {
						fixture.style.setProperty("--ui5MiscUtilConfirmAction-borderRadius", r);
						const trRect = track.getBoundingClientRect();
						const thRect = thumb.getBoundingClientRect();
						const trCss = window.getComputedStyle(track);
						const thCss = window.getComputedStyle(thumb);
						const inset =
							Number.parseFloat(trCss.paddingTop) +
							Number.parseFloat(trCss.borderTopWidth);
						assert.ok(
							Math.abs(thRect.width - thRect.height) < 0.5,
							`default thumb is square at height=${h}, radius=${r}, compact=${compact}`,
						);
						assert.ok(
							Math.abs(thRect.left - trRect.left - inset) < 0.5 &&
								Math.abs(thRect.top - trRect.top - inset) < 0.5 &&
								Math.abs(trRect.bottom - thRect.bottom - inset) < 0.5,
							`uniform inset (${inset}px) around thumb at height=${h}, radius=${r}, compact=${compact}`,
						);
						const expectedR = Math.max(
							0,
							Number.parseFloat(trCss.borderTopLeftRadius) - inset,
						);
						assert.ok(
							Math.abs(Number.parseFloat(thCss.borderTopLeftRadius) - expectedR) <
								0.5,
							`concentric thumb radius (${expectedR}px) at height=${h}, radius=${r}, compact=${compact}`,
						);
					}
				}
			}
			fixture.classList.remove("sapUiSizeCompact");
			fixture.style.setProperty("--ui5MiscUtilConfirmAction-height", "64px");
			fixture.style.setProperty("--ui5MiscUtilConfirmAction-borderRadius", "12px");
			fixture.style.setProperty("--ui5MiscUtilConfirmAction-thumbWidth", "56px");
			assert.strictEqual(
				window.getComputedStyle(track).backgroundColor,
				"rgb(10, 20, 30)",
				"--ui5MiscUtilConfirmAction-trackBackground wins over semantic type",
			);
			assert.strictEqual(
				window.getComputedStyle(track).borderTopColor,
				"rgb(70, 80, 90)",
				"--ui5MiscUtilConfirmAction-trackBorderColor wins over semantic type",
			);
			assert.strictEqual(
				window.getComputedStyle(labelBase).color,
				"rgb(240, 241, 242)",
				"--ui5MiscUtilConfirmAction-trackTextColor wins over semantic type",
			);
			assert.strictEqual(
				window.getComputedStyle(fill).backgroundColor,
				"rgb(110, 40, 180)",
				"--ui5MiscUtilConfirmAction-fillBackground drives fill background",
			);
			assert.strictEqual(
				window.getComputedStyle(labelFill).color,
				"rgb(255, 255, 255)",
				"--ui5MiscUtilConfirmAction-fillTextColor drives inverse label color",
			);
			assert.strictEqual(
				window.getComputedStyle(thumb).backgroundColor,
				"rgb(110, 40, 180)",
				"--ui5MiscUtilConfirmAction-fillBackground drives Slide thumb background",
			);
			assert.strictEqual(
				window.getComputedStyle(thumb).color,
				"rgb(255, 255, 255)",
				"--ui5MiscUtilConfirmAction-fillTextColor drives Slide thumb icon color",
			);

			// Armed track border uses fillBackground.
			track.dispatchEvent(keyEvent("Enter"));
			assert.strictEqual(
				window.getComputedStyle(track).borderTopColor,
				"rgb(110, 40, 180)",
				"armed track border uses --ui5MiscUtilConfirmAction-fillBackground",
			);
			track.dispatchEvent(keyEvent("Escape"));

			// Blocked thumb uses trackBackground and trackTextColor.
			control.setDisabledReason("Weigh first");
			await nextUIUpdate();
			const blockedThumb = control.getDomRef("thumb") as HTMLElement;
			assert.strictEqual(
				window.getComputedStyle(blockedThumb).backgroundColor,
				"rgb(10, 20, 30)",
				"blocked thumb uses --ui5MiscUtilConfirmAction-trackBackground",
			);
			assert.strictEqual(
				window.getComputedStyle(blockedThumb).color,
				"rgb(240, 241, 242)",
				"blocked thumb uses --ui5MiscUtilConfirmAction-trackTextColor",
			);
			control.setDisabledReason("");

			// CircleFill inherits circleSize, fillBackground, and fillTextColor across re-render.
			control.setMode("Hold");
			control.setHoldVariant("CircleFill");
			await nextUIUpdate();
			assert.strictEqual(
				window.getComputedStyle(control.getDomRef("track") as HTMLElement).width,
				"112px",
				"--ui5MiscUtilConfirmAction-circleSize controls circular Hold diameter",
			);
			assert.strictEqual(
				window.getComputedStyle(control.getDomRef("fill") as HTMLElement).backgroundColor,
				"rgb(110, 40, 180)",
				"CircleFill disc uses --ui5MiscUtilConfirmAction-fillBackground",
			);
			assert.strictEqual(
				window.getComputedStyle(control.getDomRef("labelFill") as HTMLElement).color,
				"rgb(255, 255, 255)",
				"CircleFill inverse label uses --ui5MiscUtilConfirmAction-fillTextColor",
			);

			// CircleRing inherits trackBorderColor (idle) and fillBackground (progress).
			control.setHoldVariant("CircleRing");
			await nextUIUpdate();
			const ringEl = control.getDomRef("ring") as SVGElement;
			const ringTrack = ringEl.querySelector(
				".ui5MiscUtilConfirmActionRingTrack",
			) as SVGElement;
			const ringProgress = ringEl.querySelector(
				".ui5MiscUtilConfirmActionRingProgress",
			) as SVGElement;
			assert.strictEqual(
				window.getComputedStyle(ringTrack).stroke,
				"rgb(70, 80, 90)",
				"CircleRing idle track uses --ui5MiscUtilConfirmAction-trackBorderColor",
			);
			assert.strictEqual(
				window.getComputedStyle(ringProgress).stroke,
				"rgb(110, 40, 180)",
				"CircleRing active progress uses --ui5MiscUtilConfirmAction-fillBackground",
			);
		} finally {
			fixture.classList.remove("sapUiSizeCompact");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-height");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-thumbWidth");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-circleSize");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-borderRadius");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-trackBackground");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-trackBorderColor");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-trackTextColor");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-fillBackground");
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-fillTextColor");
		}
	},
);

QUnit.test(
	"Hold variants support text-only and compact icon-only sizing with centered icons and accessible labels",
	async (assert) => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		try {
			// 1. Text-only Hold Bar & CircleFill
			control = new ConfirmAction({
				mode: "Hold",
				holdVariant: "Bar",
				text: "Confirm",
			});
			control.placeAt("qunit-fixture");
			await nextUIUpdate();
			assert.strictEqual(
				control.getDomRef("label-icon"),
				null,
				"text-only Hold Bar omits icon element",
			);
			assert.strictEqual(
				control.getDomRef("label-text")?.textContent,
				"Confirm",
				"text-only Hold Bar renders label text",
			);

			// 2. Icon-only Hold Bar: compact square, centered icon, aria-label from tooltip, no empty text span
			control.setText("");
			control.setIcon("sap-icon://delete");
			control.setTooltip("Delete item");
			await nextUIUpdate();

			const root = control.getDomRef() as HTMLElement;
			const track = control.getDomRef("track") as HTMLElement;
			const icon = control.getDomRef("label-icon") as HTMLElement;
			assert.ok(
				root.classList.contains("ui5MiscUtilConfirmAction--icon-only"),
				"icon-only Hold sets --icon-only modifier class",
			);
			assert.strictEqual(
				control.getDomRef("label-text")?.textContent,
				"",
				"icon-only Hold renders empty label-text span (hidden via :empty so flex gap does not shift icon off-center)",
			);
			assert.strictEqual(
				window.getComputedStyle(control.getDomRef("label-text") as HTMLElement).display,
				"none",
				"empty label-text span is display:none on icon-only Hold",
			);
			assert.strictEqual(
				track.getAttribute("aria-label"),
				"Delete item",
				"icon-only Hold exposes tooltip as aria-label",
			);
			const barTrackRect = track.getBoundingClientRect();
			const barIconRect = icon.getBoundingClientRect();
			assert.ok(
				Math.abs(barTrackRect.width - barTrackRect.height) < 1,
				"icon-only Hold Bar defaults to a compact square instead of 8rem min-width",
			);
			const barCenterDx = Math.abs(
				barIconRect.left +
					barIconRect.width / 2 -
					(barTrackRect.left + barTrackRect.width / 2),
			);
			const barCenterDy = Math.abs(
				barIconRect.top +
					barIconRect.height / 2 -
					(barTrackRect.top + barTrackRect.height / 2),
			);
			assert.ok(
				barCenterDx < 1 && barCenterDy < 1,
				"icon-only Hold Bar icon is dead-centered",
			);

			// 2b. Adding disabledReason does not stretch an icon-only Hold Bar
			control.setDisabledReason("Cannot delete while handling unit is open.");
			await nextUIUpdate();
			const blockedBarRect = (
				control.getDomRef("track") as HTMLElement
			).getBoundingClientRect();
			assert.ok(
				Math.abs(blockedBarRect.width - blockedBarRect.height) < 1,
				"disabledReason wraps underneath without stretching icon-only Hold Bar",
			);
			control.setDisabledReason("");
			await nextUIUpdate();

			// 2c. Keyboard arming updates aria-label while keeping visual label hidden unless armedText is set
			const activeTrack = control.getDomRef("track") as HTMLElement;
			activeTrack.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
			);
			assert.strictEqual(
				control.getDomRef("label-text")?.textContent,
				"",
				"icon-only Hold keeps visual label empty while armed without explicit armedText",
			);
			assert.ok(
				(activeTrack.getAttribute("aria-label") ?? "").includes("Delete item"),
				"icon-only Hold updates aria-label with tooltip-based armed prompt",
			);
			control.setArmedText("?");
			assert.strictEqual(
				control.getDomRef("label-text")?.textContent,
				"?",
				"explicit armedText is rendered visually on armed icon-only Hold",
			);
			activeTrack.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
			);
			assert.strictEqual(
				activeTrack.getAttribute("aria-label"),
				"Delete item",
				"disarming restores tooltip aria-label on icon-only Hold",
			);
			control.setArmedText("");

			// 3. Compact 3rem icon-only CircleFill and CircleRing via UI5 width property (no CSS override required)
			control.setWidth("3rem");
			for (const variant of ["CircleFill", "CircleRing"] as const) {
				control.setHoldVariant(variant);
				await nextUIUpdate();
				const cTrack = control.getDomRef("track") as HTMLElement;
				const cIcon = control.getDomRef("label-icon") as HTMLElement;
				const cTrackRect = cTrack.getBoundingClientRect();
				const cIconRect = cIcon.getBoundingClientRect();
				assert.ok(
					Math.abs(cTrackRect.width - 48) < 1 && Math.abs(cTrackRect.height - 48) < 1,
					`icon-only ${variant} shrinks cleanly to 3rem (48px) via UI5 width property without overflow`,
				);
				const dx = Math.abs(
					cIconRect.left + cIconRect.width / 2 - (cTrackRect.left + cTrackRect.width / 2),
				);
				const dy = Math.abs(
					cIconRect.top + cIconRect.height / 2 - (cTrackRect.top + cTrackRect.height / 2),
				);
				assert.ok(dx < 1 && dy < 1, `icon-only ${variant} icon is dead-centered at 3rem`);
			}
		} finally {
			fixture.style.removeProperty("--ui5MiscUtilConfirmAction-circleSize");
		}
	},
);

QUnit.test("compact Hold buttons keep their own width in a ColumnLayout form", async (assert) => {
	control = new ConfirmAction({ text: "Close HU" });
	const form = new Form({
		editable: true,
		width: "900px",
		layout: new ColumnLayout(),
		formContainers: new FormContainer({
			formElements: new FormElement({ label: "Action", fields: control }),
		}),
	});
	try {
		form.placeAt("qunit-fixture");
		await nextUIUpdate();
		const fillsCell = () => {
			const root = control!.getDomRef() as HTMLElement;
			return Math.abs(root.offsetWidth - root.parentElement!.clientWidth) <= 16;
		};
		assert.ok(fillsCell(), "Slide fills the cell");

		control.setHoldVariant("CircleFill");
		await nextUIUpdate();
		assert.ok(fillsCell(), "Slide ignores holdVariant");

		control.setMode("Hold");
		await nextUIUpdate();
		assert.notOk(fillsCell(), "a circular button keeps its width after switching from Slide");

		control.setHoldVariant("Bar");
		await nextUIUpdate();
		assert.ok(fillsCell(), "a text Bar fills the cell");

		control.setIcon("sap-icon://accept").setText("");
		await nextUIUpdate();
		assert.notOk(fillsCell(), "an icon-only Bar keeps its width");
	} finally {
		form.destroy();
	}
});

QUnit.test(
	"a form label does not replace the tooltip name of an icon-only button",
	async (assert) => {
		control = new ConfirmAction({
			mode: "Hold",
			icon: "sap-icon://accept",
			tooltip: "Close HU",
		});
		const label = new Label({ text: "Action", required: true });
		const form = new Form({
			editable: true,
			layout: new ColumnLayout(),
			formContainers: new FormContainer({
				formElements: new FormElement({ label, fields: control }),
			}),
		});
		try {
			form.placeAt("qunit-fixture");
			await nextUIUpdate();
			const track = control.getDomRef("track") as HTMLElement;
			assert.strictEqual(track.getAttribute("aria-label"), "Close HU");
			assert.strictEqual(
				track.getAttribute("aria-labelledby"),
				`${label.getId()} ${track.id}`,
				"form label, then the aria-label of the track itself",
			);
			assert.notOk(
				track.hasAttribute("aria-required"),
				"aria-required is invalid on a button",
			);
		} finally {
			form.destroy();
		}
	},
);
