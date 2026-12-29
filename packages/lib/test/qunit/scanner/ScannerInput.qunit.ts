import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import { InputType } from "sap/m/library";
import Bar from "sap/m/Bar";
import Dialog from "sap/m/Dialog";
import Input from "sap/m/Input";
import List from "sap/m/List";
import Page from "sap/m/Page";
import Panel from "sap/m/Panel";
import Toolbar from "sap/m/Toolbar";
import ComponentContainer from "sap/ui/core/ComponentContainer";
import type Control from "sap/ui/core/Control";
import HTML from "sap/ui/core/HTML";
import UIComponent from "sap/ui/core/UIComponent";
import Log from "sap/base/Log";
import { DebounceMode } from "ui5/misc/util/library";
import ScannerInput, { type $ScannerInputSettings } from "ui5/misc/util/scanner/ScannerInput";
import ScannerInputRenderer from "ui5/misc/util/scanner/ScannerInputRenderer";

function createScannerInput(settings?: $ScannerInputSettings): ScannerInput {
	return new ScannerInput(settings);
}

async function renderInto(control: ScannerInput, host: HTMLElement): Promise<void> {
	control.placeAt(host);
	await nextUIUpdate();
}

function fireEnter(control: ScannerInput): void {
	// The control must be rendered before invoking this helper because
	// InputBase.onsapenter reads the current input value from the DOM as part
	// of its change-handling path.
	(control as unknown as { onsapenter(e: KeyboardEvent): void }).onsapenter(
		new KeyboardEvent("keydown", { key: "Enter", code: "Enter" }),
	);
}

QUnit.module("ScannerInput - default submit");

QUnit.test("pass-through: submit fires with value === rawValue", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({ value: "ABC123" });
	await renderInto(ctrl, host);
	let captured: { value?: string; rawValue?: string } | null = null;
	ctrl.attachSubmit((e) => {
		captured = {
			value: e.getParameter("value"),
			rawValue: e.getParameter("rawValue"),
		};
	});
	fireEnter(ctrl);
	assert.ok(captured, "submit fired");
	assert.strictEqual(captured!.value, "ABC123", "value is raw input");
	assert.strictEqual(captured!.rawValue, "ABC123", "rawValue matches raw input");
	assert.strictEqual(ctrl.getValue(), "ABC123", "control value unchanged");
	ctrl.destroy();
	host.remove();
});

QUnit.test(
	"parser property: transforms raw, fires submit with both values",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "abc123def",
			parser: (raw: string) => raw.replace(/\D/g, ""),
		});
		await renderInto(ctrl, host);
		let captured: { value?: string; rawValue?: string } | null = null;
		ctrl.attachSubmit((e) => {
			captured = {
				value: e.getParameter("value"),
				rawValue: e.getParameter("rawValue"),
			};
		});
		fireEnter(ctrl);
		assert.strictEqual(captured!.value, "123", "value is parsed");
		assert.strictEqual(captured!.rawValue, "abc123def", "rawValue is pre-parse content");
		assert.strictEqual(ctrl.getValue(), "123", "control value updated to parsed");
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test("parser property wins over overridden parse() method", async (assert: Assert) => {
	class CustomScanner extends ScannerInput {
		static readonly renderer = ScannerInputRenderer;
		override parse(_raw: string): string {
			return "FROM_METHOD";
		}
	}
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = new CustomScanner({
		value: "raw-input",
		parser: (_raw: string) => "FROM_PROPERTY",
	} as $ScannerInputSettings);
	ctrl.placeAt(host);
	await nextUIUpdate();
	let captured: string | undefined;
	ctrl.attachSubmit((e) => {
		captured = e.getParameter("value");
	});
	fireEnter(ctrl);
	assert.strictEqual(captured, "FROM_PROPERTY", "property takes precedence");
	ctrl.destroy();
	host.remove();
});

QUnit.test("subclass parse() method runs when parser property is null", async (assert: Assert) => {
	class UpperScanner extends ScannerInput {
		static readonly renderer = ScannerInputRenderer;
		override parse(raw: string): string {
			return raw.toUpperCase();
		}
	}
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = new UpperScanner({ value: "hello" });
	ctrl.placeAt(host);
	await nextUIUpdate();
	let captured: string | undefined;
	ctrl.attachSubmit((e) => {
		captured = e.getParameter("value");
	});
	fireEnter(ctrl);
	assert.strictEqual(captured, "HELLO", "method override applied");
	ctrl.destroy();
	host.remove();
});

QUnit.test("non-string parser return: raw value kept, warning logged", async (assert: Assert) => {
	const warnSpy = sinon.spy(Log, "warning");
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({
		value: "raw",
		parser: (_raw: string) => 42 as unknown as string,
	});
	await renderInto(ctrl, host);
	let captured: { value?: string; rawValue?: string } | null = null;
	ctrl.attachSubmit((e) => {
		captured = {
			value: e.getParameter("value"),
			rawValue: e.getParameter("rawValue"),
		};
	});
	fireEnter(ctrl);
	assert.strictEqual(captured!.value, "raw", "raw value used on non-string return");
	assert.strictEqual(captured!.rawValue, "raw", "rawValue is the raw input");
	assert.ok(
		warnSpy.calledWith(sinon.match(/non-string value/i)),
		"warning logged with non-string message",
	);
	warnSpy.restore();
	ctrl.destroy();
	host.remove();
});

QUnit.test(
	"parser that throws: error logged, submit fires with raw value",
	async (assert: Assert) => {
		const errSpy = sinon.spy(Log, "error");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "raw",
			parser: (_raw: string) => {
				throw new Error("boom");
			},
		});
		await renderInto(ctrl, host);
		let captured: { value?: string; rawValue?: string } | null = null;
		ctrl.attachSubmit((e) => {
			captured = {
				value: e.getParameter("value"),
				rawValue: e.getParameter("rawValue"),
			};
		});
		fireEnter(ctrl);
		assert.strictEqual(captured!.value, "raw", "raw value used when parser throws");
		assert.strictEqual(captured!.rawValue, "raw");
		assert.ok(errSpy.calledWith(sinon.match(/invocation threw/i)), "error logged");
		errSpy.restore();
		ctrl.destroy();
		host.remove();
	},
);

QUnit.module("ScannerInput - state guards");

QUnit.test(
	"enabled=false: enter triggers no parser, no setValue, no submit",
	async (assert: Assert) => {
		let parserCalls = 0;
		let submitCount = 0;
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "abc",
			enabled: false,
			parser: (raw: string) => {
				parserCalls++;
				return raw.toUpperCase();
			},
		});
		await renderInto(ctrl, host);
		ctrl.attachSubmit(() => {
			submitCount++;
		});
		fireEnter(ctrl);
		assert.strictEqual(parserCalls, 0, "parser not invoked");
		assert.strictEqual(submitCount, 0, "submit not fired");
		assert.strictEqual(ctrl.getValue(), "abc", "value unchanged");
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test(
	"editable=false: enter triggers no parser, no setValue, no submit",
	async (assert: Assert) => {
		let parserCalls = 0;
		let submitCount = 0;
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "abc",
			editable: false,
			parser: (raw: string) => {
				parserCalls++;
				return raw.toUpperCase();
			},
		});
		await renderInto(ctrl, host);
		ctrl.attachSubmit(() => {
			submitCount++;
		});
		fireEnter(ctrl);
		assert.strictEqual(parserCalls, 0);
		assert.strictEqual(submitCount, 0);
		assert.strictEqual(ctrl.getValue(), "abc");
		ctrl.destroy();
		host.remove();
	},
);

QUnit.module("ScannerInput - clearOnSubmit");

QUnit.test(
	"clearOnSubmit preserves a listener's replacement but clears an unchanged scan",
	async (assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "SCAN", clearOnSubmit: true });
		try {
			await renderInto(ctrl, host);
			ctrl.attachSubmit(() => ctrl.setValue("KEEP"));
			fireEnter(ctrl);
			assert.strictEqual(ctrl.getValue(), "KEEP", "listener supplied a new value");
			fireEnter(ctrl);
			assert.strictEqual(ctrl.getValue(), "", "the listener wrote back the submitted value");
		} finally {
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"clearOnSubmit=true: value cleared after submit; listener saw non-empty value",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "SCAN-01", clearOnSubmit: true });
		await renderInto(ctrl, host);
		let valueSeenByListener: string | undefined;
		ctrl.attachSubmit(() => {
			valueSeenByListener = ctrl.getValue();
		});
		fireEnter(ctrl);
		assert.strictEqual(
			valueSeenByListener,
			"SCAN-01",
			"listener observed submitted value during handler",
		);
		assert.strictEqual(ctrl.getValue(), "", "value cleared after submit handler returns");
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test(
	"clearOnSubmit=true + parser: submit carries parsed value, field clears after",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "abc123def",
			clearOnSubmit: true,
			parser: (raw: string) => raw.replace(/\D/g, ""),
		});
		await renderInto(ctrl, host);
		let captured: { value?: string; rawValue?: string; duringHandlerValue?: string } | null =
			null;
		ctrl.attachSubmit((e) => {
			captured = {
				value: e.getParameter("value"),
				rawValue: e.getParameter("rawValue"),
				duringHandlerValue: ctrl.getValue(),
			};
		});
		fireEnter(ctrl);
		assert.strictEqual(captured!.value, "123", "event value is parsed");
		assert.strictEqual(captured!.rawValue, "abc123def", "event rawValue is pre-parse");
		assert.strictEqual(
			captured!.duringHandlerValue,
			"123",
			"handler observes parsed value (fire before clear)",
		);
		assert.strictEqual(ctrl.getValue(), "", "field cleared after handler returns");
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test(
	"clearOnSubmit=true skips setValue('') if submit handler destroys the control",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = new ScannerInput({
			value: "SCAN-DESTROY",
			clearOnSubmit: true,
			submit: () => {
				ctrl.destroy();
			},
		});
		await renderInto(ctrl, host);
		fireEnter(ctrl);
		assert.ok(ctrl.isDestroyed(), "control was destroyed by submit handler");
		assert.strictEqual(
			ctrl.getValue(),
			"SCAN-DESTROY",
			"clearOnSubmit did not call setValue('') on the destroyed control",
		);
		host.remove();
	},
);

QUnit.test(
	"debounced commit skips firing submit if control was disabled during debounce window",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		let fired = false;
		const ctrl = new ScannerInput({
			value: "SCAN-LATE",
			debounceMs: 25,
			debounceMode: DebounceMode.Trailing,
			submit: () => {
				fired = true;
			},
		});
		await renderInto(ctrl, host);
		fireEnter(ctrl);
		ctrl.setEnabled(false);
		await new Promise((resolve) => setTimeout(resolve, 60));
		assert.strictEqual(fired, false, "submit did not fire after control was disabled");
		ctrl.destroy();
		host.remove();
	},
);

QUnit.module("ScannerInput - renderer");

async function placeInto(ctrl: ScannerInput, parent: HTMLElement): Promise<HTMLInputElement> {
	ctrl.placeAt(parent);
	await nextUIUpdate();
	const input = ctrl.getDomRef()?.querySelector("input");
	if (!input) throw new Error("ScannerInput did not render an <input>");
	return input;
}

QUnit.test("autocomplete default: off", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({ value: "x" });
	const input = await placeInto(ctrl, host);
	assert.strictEqual(input.getAttribute("autocomplete"), "off");
	ctrl.destroy();
	host.remove();
});

QUnit.test(
	"autocomplete opt-in: attribute absent when autocomplete=true",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "x", autocomplete: true });
		const input = await placeInto(ctrl, host);
		// InputBaseRenderer does not write autocomplete itself; our renderer
		// only writes it when the flag is off.
		assert.notOk(input.hasAttribute("autocomplete"), "no autocomplete attribute at all");
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test("type default: <input type='text'>", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({ value: "x" });
	const input = await placeInto(ctrl, host);
	assert.strictEqual(input.getAttribute("type"), "text");
	ctrl.destroy();
	host.remove();
});

QUnit.test("type override: <input type='password'>", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({ value: "x", type: InputType.Password });
	const input = await placeInto(ctrl, host);
	assert.strictEqual(input.getAttribute("type"), "password");
	ctrl.destroy();
	host.remove();
});

QUnit.test("type Number writes step='any'; Text writes no step", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const numberCtrl = createScannerInput({ value: "1.5", type: InputType.Number });
	const numberInput = await placeInto(numberCtrl, host);
	assert.strictEqual(numberInput.getAttribute("step"), "any", "Number accepts decimals natively");
	const textCtrl = createScannerInput({ value: "x" });
	const textInput = await placeInto(textCtrl, host);
	assert.notOk(textInput.hasAttribute("step"), "Text has no step attribute");
	numberCtrl.destroy();
	textCtrl.destroy();
	host.remove();
});

QUnit.test(
	"subclass renders via inherited renderer (regression: static renderer reference)",
	async (assert: Assert) => {
		class RenderableSubclass extends ScannerInput {
			static readonly renderer = ScannerInputRenderer;
		}
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = new RenderableSubclass({ value: "abc" });
		const input = await placeInto(ctrl, host);
		assert.strictEqual(
			input.getAttribute("autocomplete"),
			"off",
			"subclass rendered through ScannerInputRenderer.writeInnerAttributes",
		);
		ctrl.destroy();
		host.remove();
	},
);

// Fake timers are installed per-test AFTER the control is rendered. UI5's
// `nextUIUpdate` resolves on real microtasks/timers; an outer beforeEach
// hook would freeze rendering before the host is ready.
QUnit.module("ScannerInput - debounce");

QUnit.test(
	"two Enter presses inside the debounce window collapse to a single submit",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "PKG-001",
			debounceMs: 100,
			debounceMode: DebounceMode.Trailing,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			let submits = 0;
			ctrl.attachSubmit(() => {
				submits++;
			});
			fireEnter(ctrl);
			clock.tick(40);
			fireEnter(ctrl);
			clock.tick(40);
			assert.strictEqual(submits, 0, "no submit yet inside the window");
			ctrl.getFocusDomRef()!.dispatchEvent(
				new KeyboardEvent("keydown", {
					key: "Enter",
					bubbles: true,
					cancelable: true,
					repeat: true,
				}),
			);
			clock.tick(60);
			assert.strictEqual(submits, 1, "held Enter did not postpone the trailing submit");
			clock.tick(100);
			assert.strictEqual(submits, 1, "no extra submit from auto-repeat");
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"two Enter presses separated by more than the debounce window fire two submits",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "PKG-002",
			debounceMs: 100,
			debounceMode: DebounceMode.Trailing,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			let submits = 0;
			ctrl.attachSubmit(() => {
				submits++;
			});
			fireEnter(ctrl);
			clock.tick(150);
			assert.strictEqual(submits, 1, "first submit fired after window expired");
			fireEnter(ctrl);
			clock.tick(150);
			assert.strictEqual(submits, 2, "second submit fired independently");
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test("debounceMs of 0 fires synchronously on every Enter", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({ value: "PKG-003" });
	await renderInto(ctrl, host);
	let submits = 0;
	ctrl.attachSubmit(() => {
		submits++;
	});
	fireEnter(ctrl);
	fireEnter(ctrl);
	assert.strictEqual(submits, 2, "both Enters fired synchronously");
	ctrl.destroy();
	host.remove();
});

QUnit.test(
	"clearOnSubmit + debounceMs: clear runs together with the trailing submit, not before it",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "PKG-005",
			debounceMs: 100,
			debounceMode: DebounceMode.Trailing,
			clearOnSubmit: true,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			let valueAtSubmit: string | undefined;
			ctrl.attachSubmit((e) => {
				valueAtSubmit = e.getParameter("value");
			});
			fireEnter(ctrl);
			assert.strictEqual(
				ctrl.getValue(),
				"PKG-005",
				"field still populated immediately after Enter (clear deferred to trailing submit)",
			);
			clock.tick(150);
			assert.strictEqual(
				valueAtSubmit,
				"PKG-005",
				"trailing submit carried the parsed value",
			);
			assert.strictEqual(ctrl.getValue(), "", "field cleared together with trailing submit");
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"parser + debounceMs: repeated Enter parses once and keeps the pre-parse rawValue",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "abc",
			debounceMs: 100,
			debounceMode: DebounceMode.Trailing,
			parser: (raw: string) => "P-" + raw,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const captured: { value?: string; rawValue?: string }[] = [];
			ctrl.attachSubmit((e) => {
				captured.push({
					value: e.getParameter("value"),
					rawValue: e.getParameter("rawValue"),
				});
			});
			fireEnter(ctrl);
			clock.tick(40);
			fireEnter(ctrl);
			clock.tick(150);
			assert.deepEqual(
				captured,
				[{ value: "P-abc", rawValue: "abc" }],
				"single trailing submit with the parser applied once",
			);
			assert.strictEqual(ctrl.getValue(), "P-abc", "control value holds the parsed value");
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test("destroy cancels a pending debounced submit", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({
		value: "PKG-004",
		debounceMs: 100,
		debounceMode: DebounceMode.Trailing,
	});
	await renderInto(ctrl, host);
	const clock = sinon.useFakeTimers();
	try {
		// Spy on the instance: destroy() empties the event registry, so an
		// attachSubmit listener would stay silent even if the timer still fired.
		const fireSpy = sinon.spy(ctrl, "fireSubmit");
		fireEnter(ctrl);
		ctrl.destroy();
		clock.tick(500);
		assert.ok(fireSpy.notCalled, "destroyed control fires no trailing submit");
	} finally {
		clock.restore();
		host.remove();
	}
});

// Regression contract: scanner-driven workflows depend on FNC1 (0x1D) and other
// non-printable separators surviving programmatic injection. UI5's
// InputBase.setValue writes to <input>.value via updateDomValue with no
// sanitisation beyond HTML5's type=text newline strip, so control bytes
// round-trip end-to-end. If a future UI5 version starts sanitising, GS1
// preset injection and any "paste a scan" reproduction path silently corrupt
// variable-length AIs; this test catches that.
QUnit.module("ScannerInput - control character preservation");

QUnit.test("submit after setValue: rawValue includes FNC1 (0x1D)", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput();
	await renderInto(ctrl, host);

	const FNC1 = String.fromCharCode(0x1d);
	const sample = `0109521234543213` + `10LOT42${FNC1}` + `21SER-007`;

	let captured: { rawValue?: string } | null = null;
	ctrl.attachSubmit((e) => {
		captured = { rawValue: e.getParameter("rawValue") };
	});

	ctrl.setValue(sample);
	await nextUIUpdate();
	fireEnter(ctrl);

	assert.ok(captured, "submit fired");
	assert.strictEqual(captured!.rawValue, sample, "rawValue retains all bytes");
	ctrl.destroy();
	host.remove();
});

QUnit.module("ScannerInput - shopfloor HID attributes");

QUnit.test("renders spellcheck='false' and omits inputmode by default", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({ value: "HU-1" });
	const input = await placeInto(ctrl, host);
	assert.strictEqual(input.getAttribute("spellcheck"), "false", "spellcheck disabled");
	assert.notOk(input.hasAttribute("inputmode"), "inputmode omitted by default");
	ctrl.destroy();
	host.remove();
});

QUnit.test("renders inputmode attribute when inputMode is set", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({ value: "HU-1", inputMode: "none" });
	const input = await placeInto(ctrl, host);
	assert.strictEqual(input.getAttribute("inputmode"), "none", "inputmode='none' written");
	ctrl.setInputMode("numeric");
	await nextUIUpdate();
	const updated = ctrl.getDomRef()?.querySelector("input");
	assert.strictEqual(updated?.getAttribute("inputmode"), "numeric", "updated inputmode rendered");
	ctrl.destroy();
	host.remove();
});

QUnit.module("ScannerInput - parserError & cancelOnParseError");

QUnit.test(
	"cancelOnParseError=true suppresses submit and clearOnSubmit when parser throws",
	async (assert: Assert) => {
		const errSpy = sinon.spy(Log, "error");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const boom = new Error("bad check digit");
		const ctrl = createScannerInput({
			value: "BAD-SCAN",
			clearOnSubmit: true,
			cancelOnParseError: true,
			parser: () => {
				throw boom;
			},
		});
		await renderInto(ctrl, host);

		let submitCount = 0;
		let errorEvent: { rawValue?: string; error?: unknown } | null = null;
		ctrl.attachSubmit(() => {
			submitCount += 1;
		});
		ctrl.attachParserError((e) => {
			errorEvent = { rawValue: e.getParameter("rawValue"), error: e.getParameter("error") };
		});

		fireEnter(ctrl);

		assert.strictEqual(submitCount, 0, "submit suppressed when cancelOnParseError=true");
		assert.strictEqual(
			ctrl.getValue(),
			"BAD-SCAN",
			"field value kept on cancelled parse error",
		);
		assert.deepEqual(
			errorEvent,
			{ rawValue: "BAD-SCAN", error: boom },
			"parserError fired with rawValue and thrown error",
		);
		errSpy.restore();
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test(
	"cancelOnParseError=true suppresses submit on non-string parser return",
	async (assert: Assert) => {
		const warnSpy = sinon.spy(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "RAW-1",
			cancelOnParseError: true,
			parser: () => 123 as unknown as string,
		});
		await renderInto(ctrl, host);

		let submitCount = 0;
		let capturedError: unknown;
		ctrl.attachSubmit(() => {
			submitCount += 1;
		});
		ctrl.attachParserError((e) => {
			capturedError = e.getParameter("error");
		});

		fireEnter(ctrl);

		assert.strictEqual(submitCount, 0, "submit suppressed on non-string return");
		assert.ok(capturedError instanceof TypeError, "parserError receives a TypeError");
		warnSpy.restore();
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test(
	"cancelOnParseError=false fires parserError and still submits rawValue",
	async (assert: Assert) => {
		const errSpy = sinon.spy(Log, "error");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "RAW-2",
			parser: () => {
				throw new Error("invalid");
			},
		});
		await renderInto(ctrl, host);

		const order: string[] = [];
		ctrl.attachParserError(() => order.push("parserError"));
		ctrl.attachSubmit((e) => order.push(`submit:${e.getParameter("value")}`));

		fireEnter(ctrl);

		assert.deepEqual(
			order,
			["parserError", "submit:RAW-2"],
			"parserError fires before fallback submit",
		);
		errSpy.restore();
		ctrl.destroy();
		host.remove();
	},
);

QUnit.test(
	"parserError event.preventDefault() suppresses submit and clearOnSubmit even when cancelOnParseError=false",
	async (assert: Assert) => {
		const errSpy = sinon.spy(Log, "error");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "BAD-SCAN",
			clearOnSubmit: true,
			debounceMs: 200,
			parser: (raw: string) => {
				if (raw === "BAD-SCAN") throw new Error("reject");
				return raw;
			},
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachParserError((e) => {
				e.preventDefault();
			});
			ctrl.attachSubmit((e) => {
				submitted.push(e.getParameter("value") ?? "");
			});

			fireEnter(ctrl);
			assert.deepEqual(submitted, [], "submit suppressed by preventDefault()");
			assert.strictEqual(
				ctrl.getValue(),
				"BAD-SCAN",
				"clearOnSubmit skipped on prevented parse",
			);

			ctrl.setValue("GOOD-SCAN");
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["GOOD-SCAN"],
				"prevented parse did not start Leading debounce cooldown",
			);
		} finally {
			clock.restore();
			errSpy.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.module("ScannerInput - debounceMode (Leading & Dedupe)");

QUnit.test("debounceMode defaults to Leading", (assert: Assert) => {
	const ctrl = createScannerInput();
	assert.strictEqual(
		ctrl.getDebounceMode(),
		DebounceMode.Leading,
		"default debounceMode is Leading",
	);
	ctrl.destroy();
});

QUnit.test(
	"debounceMode=Leading submits and clears immediately, ignoring Enters during cooldown",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "HU-01",
			debounceMs: 100,
			debounceMode: DebounceMode.Leading,
			clearOnSubmit: true,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			assert.deepEqual(submitted, ["HU-01"], "first scan commits immediately");
			assert.strictEqual(ctrl.getValue(), "", "clearOnSubmit runs immediately");

			// Duplicate / rapid Enter within cooldown is ignored and field is cleared so the next HID scan doesn't concatenate
			clock.tick(40);
			ctrl.setValue("HU-02");
			fireEnter(ctrl);
			assert.deepEqual(submitted, ["HU-01"], "Enter inside cooldown is suppressed");
			assert.strictEqual(
				ctrl.getValue(),
				"",
				"clearOnSubmit clears the field on suppressed Leading scan to prevent HID concatenation",
			);

			// After cooldown expires, next Enter commits immediately
			clock.tick(60);
			ctrl.setValue("HU-02");
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["HU-01", "HU-02"],
				"Enter after cooldown commits immediately",
			);
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"debounceMode=Leading does not start cooldown when parseError cancels submit",
	async (assert: Assert) => {
		const errSpy = sinon.spy(Log, "error");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "BAD",
			debounceMs: 200,
			debounceMode: DebounceMode.Leading,
			cancelOnParseError: true,
			parser: (raw: string) => {
				if (raw === "BAD") throw new Error("bad");
				return raw;
			},
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			assert.deepEqual(submitted, [], "invalid scan cancelled");

			ctrl.setValue("GOOD");
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["GOOD"],
				"immediate retry is not blocked by cancelled scan",
			);
		} finally {
			errSpy.restore();
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"debounceMode=Dedupe suppresses identical rapid scans while allowing distinct scans immediately",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "HU-A",
			debounceMs: 200,
			debounceMode: DebounceMode.Dedupe,
			clearOnSubmit: true,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			assert.deepEqual(submitted, ["HU-A"], "first scan commits immediately");
			assert.strictEqual(ctrl.getValue(), "", "cleared immediately");

			// Same barcode scanned again inside window -> suppressed and cleared
			clock.tick(50);
			ctrl.setValue("HU-A");
			fireEnter(ctrl);
			assert.deepEqual(submitted, ["HU-A"], "duplicate rawValue inside window is suppressed");
			assert.strictEqual(
				ctrl.getValue(),
				"",
				"clearOnSubmit clears the field on suppressed Dedupe scan so next HID scan starts clean",
			);

			// Distinct barcode inside window -> commits immediately
			clock.tick(10);
			ctrl.setValue("HU-B");
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["HU-A", "HU-B"],
				"distinct rapid scan commits immediately",
			);

			// Same barcode ("HU-B") after window expires -> commits again
			clock.tick(200);
			ctrl.setValue("HU-B");
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["HU-A", "HU-B", "HU-B"],
				"same barcode accepted once dedupe window expires",
			);
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"lowering debounceMs to 0 while a Trailing timer is armed cancels the stale timer",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "STALE",
			debounceMs: 200,
			debounceMode: "Trailing",
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			assert.deepEqual(submitted, [], "trailing scan is pending");

			ctrl.setDebounceMs(0);
			ctrl.setValue("IMMEDIATE");
			fireEnter(ctrl);
			assert.deepEqual(submitted, ["IMMEDIATE"], "immediate scan commits right away");

			clock.tick(250);
			assert.deepEqual(
				submitted,
				["IMMEDIATE"],
				"previously armed trailing timer does not fire after debounceMs is lowered to 0",
			);
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"debounceMode=Dedupe with normalizing parser and clearOnSubmit=false suppresses repeat Enter on parsed value",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "  hu-42  ",
			debounceMs: 200,
			debounceMode: DebounceMode.Dedupe,
			clearOnSubmit: false,
			parser: (raw: string) => raw.trim().toUpperCase(),
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			assert.deepEqual(submitted, ["HU-42"], "first scan commits parsed value");
			assert.strictEqual(ctrl.getValue(), "HU-42", "control holds normalized value");

			// Immediate repeat Enter with normalized value still in field -> suppressed
			clock.tick(50);
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["HU-42"],
				"repeat Enter on normalized value is suppressed",
			);

			// Re-scanning raw value inside window -> also suppressed
			ctrl.setValue("  hu-42  ");
			fireEnter(ctrl);
			assert.deepEqual(submitted, ["HU-42"], "repeat scan of raw value is also suppressed");

			// After dedupe window expires -> commits again
			clock.tick(150);
			ctrl.setValue("HU-42");
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["HU-42", "HU-42"],
				"commits again after dedupe window expires",
			);
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test("IME Enter leaves a pending scan and the composition buffer alone", async (assert) => {
	const ctrl = createScannerInput({
		value: "first",
		debounceMs: 100,
		debounceMode: DebounceMode.Trailing,
	});
	await renderInto(ctrl, document.getElementById("qunit-fixture")!);
	const clock = sinon.useFakeTimers();
	try {
		const scans: string[] = [];
		ctrl.attachSubmit((e) => scans.push(e.getParameter("value")!));
		const input = ctrl.getFocusDomRef() as HTMLInputElement;
		fireEnter(ctrl);
		clock.tick(50);
		input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
		input.value = "仮";
		fireEnter(ctrl);
		clock.tick(50);
		assert.deepEqual(
			scans,
			["first"],
			"IME Enter did not replace or postpone the trailing scan",
		);
		input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
		clock.tick(100);
		assert.deepEqual(scans, ["first"], "composition does not submit");
		ctrl.setValue("second");
		fireEnter(ctrl);
		clock.tick(100);
		assert.deepEqual(scans, ["first", "second"]);
	} finally {
		clock.restore();
		ctrl.destroy();
	}
});

for (const clearOnSubmit of [true, false]) {
	QUnit.test(
		`Trailing preserves native input during ${clearOnSubmit ? "clear" : "normalization"}`,
		async (assert) => {
			const host = document.createElement("div");
			document.body.appendChild(host);
			const ctrl = createScannerInput({
				value: "scan-1",
				debounceMs: 100,
				debounceMode: DebounceMode.Trailing,
				clearOnSubmit,
				parser: (raw: string) => (clearOnSubmit ? raw : raw.toUpperCase()),
			});
			await renderInto(ctrl, host);
			const clock = sinon.useFakeTimers();
			try {
				const submitted: string[] = [];
				ctrl.attachSubmit((e) => submitted.push(e.getParameter("value")!));
				fireEnter(ctrl);
				const input = ctrl.getFocusDomRef() as HTMLInputElement;
				input.value = "scan-2-wip";
				input.dispatchEvent(new InputEvent("input", { bubbles: true }));
				clock.tick(100);
				assert.deepEqual(submitted, [clearOnSubmit ? "scan-1" : "SCAN-1"]);
				assert.strictEqual(input.value, "scan-2-wip");
			} finally {
				clock.restore();
				ctrl.destroy();
				host.remove();
			}
		},
	);
}

for (const mode of [DebounceMode.Leading, DebounceMode.Dedupe]) {
	QUnit.test(
		`${mode} honors a debounce reset and a replacement value inside submit`,
		async (assert) => {
			const host = document.createElement("div");
			document.body.appendChild(host);
			const ctrl = createScannerInput({
				value: "scan",
				debounceMs: 1000,
				debounceMode: mode,
				clearOnSubmit: true,
			});
			await renderInto(ctrl, host);
			try {
				let calls = 0;
				ctrl.attachSubmit(() => {
					calls++;
					ctrl.setDebounceMs(2000);
					ctrl.setValue("next");
				});
				fireEnter(ctrl);
				assert.strictEqual(ctrl.getValue(), "next", "listener owns the replacement");
				ctrl.setValue("scan");
				fireEnter(ctrl);
				assert.strictEqual(calls, 2, "the previous cooldown was discarded");
			} finally {
				ctrl.destroy();
				host.remove();
			}
		},
	);
}

QUnit.test(
	"Trailing timer does not clobber in-progress input modified before the timer fires",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "scan-1",
			debounceMs: 100,
			debounceMode: DebounceMode.Trailing,
			clearOnSubmit: true,
			parser: (raw: string) => raw.toUpperCase(),
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: { value?: string; rawValue?: string }[] = [];
			ctrl.attachSubmit((e) =>
				submitted.push({
					value: e.getParameter("value"),
					rawValue: e.getParameter("rawValue"),
				}),
			);

			fireEnter(ctrl);
			clock.tick(40);
			// User starts typing/scanning the next value before the trailing timer fires
			ctrl.setValue("scan-2-wip");
			clock.tick(60);

			assert.deepEqual(
				submitted,
				[{ value: "SCAN-1", rawValue: "scan-1" }],
				"trailing submit still fires for the original scan",
			);
			assert.strictEqual(
				ctrl.getValue(),
				"scan-2-wip",
				"in-progress input is neither overwritten by parsed value nor cleared by clearOnSubmit",
			);
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"setDebounceMode resets armed Trailing timer and Leading/Dedupe cooldown state",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "ARMED",
			debounceMs: 200,
			debounceMode: DebounceMode.Trailing,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			// Arm Trailing timer, then switch to Leading -> armed timer cancelled
			fireEnter(ctrl);
			ctrl.setDebounceMode(DebounceMode.Leading);
			clock.tick(250);
			assert.deepEqual(
				submitted,
				[],
				"switching debounceMode cancelled armed Trailing timer",
			);

			// Commit in Leading (starts 200ms cooldown), then switch to Dedupe -> cooldown cleared
			ctrl.setValue("SCAN-A");
			fireEnter(ctrl);
			assert.deepEqual(submitted, ["SCAN-A"], "Leading committed immediately");
			ctrl.setDebounceMode(DebounceMode.Dedupe);
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["SCAN-A", "SCAN-A"],
				"switching debounceMode cleared prior debounce state",
			);
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"setDebounceMs clamps negative values to 0 with warning and resets debounce state on any change",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warnSpy = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "SCAN-1",
			debounceMs: 200,
			debounceMode: DebounceMode.Trailing,
		});
		await renderInto(ctrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			// Changing debounceMs to another positive value still cancels armed Trailing timer
			fireEnter(ctrl);
			ctrl.setDebounceMs(300);
			clock.tick(350);
			assert.deepEqual(
				submitted,
				[],
				"changing debounceMs to 300 cancelled armed Trailing timer",
			);

			// Negative debounceMs logs warning and clamps to 0
			ctrl.setDebounceMs(-50);
			assert.strictEqual(ctrl.getDebounceMs(), 0, "negative debounceMs clamped to 0");
			assert.ok(
				warnSpy.calledWithMatch(sinon.match(/negative debounceMs/i)),
				"warning logged for negative debounceMs",
			);

			fireEnter(ctrl);
			assert.deepEqual(submitted, ["SCAN-1"], "clamped debounceMs=0 submits immediately");
		} finally {
			clock.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.module("ScannerInput - busy guard");

QUnit.test(
	"self busy suppresses submit even during default busyIndicatorDelay and resumes after setBusy(false)",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "SCAN-1", clearOnSubmit: true });
		await renderInto(ctrl, host);
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			// Default busyIndicatorDelay is 1000ms: block layer has not mounted yet.
			ctrl.setBusy(true);
			fireEnter(ctrl);
			assert.deepEqual(submitted, [], "submit suppressed while control is busy");
			assert.strictEqual(
				ctrl.getValue(),
				"SCAN-1",
				"clearOnSubmit does not run when submit is suppressed by busy",
			);

			ctrl.setBusy(false);
			fireEnter(ctrl);
			assert.deepEqual(submitted, ["SCAN-1"], "submit resumes once busy clears");
			assert.strictEqual(
				ctrl.getValue(),
				"",
				"clearOnSubmit runs normally after busy clears",
			);
		} finally {
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"ancestor Panel busy suppresses submit during default busyIndicatorDelay and resumes after setBusy(false)",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "SCAN-2", clearOnSubmit: true });
		const panel = new Panel({ content: [ctrl] });
		panel.placeAt(host);
		await nextUIUpdate();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			panel.setBusy(true);
			fireEnter(ctrl);
			assert.deepEqual(submitted, [], "submit suppressed while ancestor Panel is busy");

			panel.setBusy(false);
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["SCAN-2"],
				"submit resumes once ancestor Panel is no longer busy",
			);
		} finally {
			panel.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"Trailing debounce timer does not commit if control or ancestor becomes busy before it fires",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "DELAYED",
			debounceMs: 200,
			debounceMode: "Trailing",
		});
		const panel = new Panel({ content: [ctrl] });
		panel.placeAt(host);
		await nextUIUpdate();
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			clock.tick(100);
			panel.setBusy(true);
			clock.tick(150);

			assert.deepEqual(
				submitted,
				[],
				"trailing timer does not commit once ancestor became busy",
			);
		} finally {
			clock.restore();
			panel.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"Trailing: an Enter suppressed by the busy guard still cancels the older armed timer",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "SCAN-1",
			debounceMs: 200,
			debounceMode: "Trailing",
		});
		const panel = new Panel({ content: [ctrl] });
		panel.placeAt(host);
		await nextUIUpdate();
		const clock = sinon.useFakeTimers();
		try {
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			clock.tick(50);
			// The newer scan's change handler starts a short busy check, so its Enter is suppressed.
			ctrl.attachEventOnce("change", () => panel.setBusy(true));
			(ctrl.getFocusDomRef() as HTMLInputElement).value = "SCAN-2";
			fireEnter(ctrl);
			clock.tick(50);
			panel.setBusy(false);
			clock.tick(200);

			assert.deepEqual(
				submitted,
				[],
				"superseded SCAN-1 is not submitted after the busy check ends",
			);
		} finally {
			clock.restore();
			panel.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"suppressed Enter while busy does not poison Leading or Dedupe debounce windows",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const dedupeCtrl = createScannerInput({
			value: "HU-99",
			debounceMs: 300,
			debounceMode: "Dedupe",
		});
		const leadingCtrl = createScannerInput({
			value: "HU-88",
			debounceMs: 300,
			debounceMode: "Leading",
		});
		await renderInto(dedupeCtrl, host);
		await renderInto(leadingCtrl, host);
		const clock = sinon.useFakeTimers();
		try {
			const dedupeSubmitted: string[] = [];
			dedupeCtrl.attachSubmit((e) => dedupeSubmitted.push(e.getParameter("value") ?? ""));
			dedupeCtrl.setBusy(true);
			fireEnter(dedupeCtrl);
			assert.deepEqual(dedupeSubmitted, [], "Dedupe: blocked while busy");
			dedupeCtrl.setBusy(false);
			fireEnter(dedupeCtrl);
			assert.deepEqual(
				dedupeSubmitted,
				["HU-99"],
				"Dedupe: same value submits immediately once busy clears",
			);

			const leadingSubmitted: string[] = [];
			leadingCtrl.attachSubmit((e) => leadingSubmitted.push(e.getParameter("value") ?? ""));
			leadingCtrl.setBusy(true);
			fireEnter(leadingCtrl);
			assert.deepEqual(leadingSubmitted, [], "Leading: blocked while busy");
			leadingCtrl.setBusy(false);
			fireEnter(leadingCtrl);
			assert.deepEqual(
				leadingSubmitted,
				["HU-88"],
				"Leading: cooldown was not armed by the busy-suppressed Enter",
			);
		} finally {
			clock.restore();
			dedupeCtrl.destroy();
			leadingCtrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"setDebounceMs(0) cancels an armed Trailing timer even without a second Enter",
	async (assert: Assert) => {
		const host = document.createElement("div");
		const ctrl = createScannerInput({
			value: "ARMED",
			debounceMs: 200,
			debounceMode: "Trailing",
		});
		let clock: sinon.SinonFakeTimers | undefined;
		try {
			document.body.appendChild(host);
			await renderInto(ctrl, host);
			clock = sinon.useFakeTimers();
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			fireEnter(ctrl);
			ctrl.setDebounceMs(0);
			clock.tick(250);

			assert.deepEqual(
				submitted,
				[],
				"armed trailing timer was cancelled by setDebounceMs(0)",
			);
		} finally {
			clock?.restore();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"change listener setting busy=true inside super.onsapenter suppresses submit",
	async (assert: Assert) => {
		const host = document.createElement("div");
		const ctrl = createScannerInput({ value: "BEFORE", clearOnSubmit: true });
		try {
			document.body.appendChild(host);
			await renderInto(ctrl, host);
			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));
			ctrl.attachChange(() => {
				ctrl.setBusy(true);
			});

			// Mutate inner input DOM value so InputBase.onsapenter fires `change`.
			const inner = ctrl.getFocusDomRef() as HTMLInputElement;
			inner.value = "AFTER";
			fireEnter(ctrl);

			assert.deepEqual(
				submitted,
				[],
				"submit suppressed when change handler marked control busy",
			);
		} finally {
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"dependent ScannerInput rendered outside a busy owning Panel still submits",
	async (assert: Assert) => {
		const panelHost = document.createElement("div");
		document.body.appendChild(panelHost);
		const panel = new Panel();
		const ctrl = createScannerInput({ value: "DIALOG-SCAN" });
		// Dialog added via addDependent(): getParent() chain reaches the Panel, DOM renders in #sap-ui-static.
		const dialog = new Dialog({ content: [ctrl] });
		panel.addDependent(dialog);
		try {
			panel.placeAt(panelHost);
			await nextUIUpdate();
			await new Promise<void>((resolve) => {
				dialog.attachEventOnce("afterOpen", () => resolve());
				dialog.open();
			});
			assert.strictEqual(dialog.getParent(), panel, "busy Panel stays in the parent chain");

			const submitted: string[] = [];
			ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));

			panel.setBusy(true);
			fireEnter(ctrl);

			assert.deepEqual(
				submitted,
				["DIALOG-SCAN"],
				"dependent control rendered outside busy Panel DOM is not blocked",
			);
		} finally {
			panel.destroy();
			panelHost.remove();
		}
	},
);

QUnit.module("ScannerInput - framework edge cases (real Chrome)");

/** Minimal UIComponent whose root control is passed in via componentData. */
const ContentComponent = UIComponent.extend("test.scanner.ContentComponent", {
	metadata: { manifest: { "sap.app": { id: "test.scanner.ContentComponent" } } },
	createContent(this: UIComponent) {
		return (this.getComponentData() as { content: Control }).content;
	},
}) as unknown as new (settings: { componentData: { content: Control } }) => UIComponent;

function collectSubmits(ctrl: ScannerInput): string[] {
	const submitted: string[] = [];
	ctrl.attachSubmit((e) => submitted.push(e.getParameter("value") ?? ""));
	return submitted;
}

QUnit.test(
	"Page with contentOnlyBusy still submits from a subHeader ScannerInput",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "HEADER-SCAN" });
		const page = new Page({
			contentOnlyBusy: true,
			subHeader: new Bar({ contentLeft: [ctrl] }),
		});
		try {
			page.placeAt(host);
			await nextUIUpdate();
			const submitted = collectSubmits(ctrl);
			page.setBusy(true);
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["HEADER-SCAN"],
				"busy content section does not block the subHeader",
			);
		} finally {
			page.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"List busy on its listUl section still submits from the header toolbar",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "TOOLBAR-SCAN" });
		const list = new List({ headerToolbar: new Toolbar({ content: [ctrl] }) });
		try {
			list.placeAt(host);
			await nextUIUpdate();
			const submitted = collectSubmits(ctrl);
			// The section ListBase itself uses while a binding loads.
			(list as unknown as { setBusy(busy: boolean, section: string): void }).setBusy(
				true,
				"listUl",
			);
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				["TOOLBAR-SCAN"],
				"busy item area does not block the header toolbar",
			);
		} finally {
			list.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"busy ComponentContainer suppresses submit inside its component",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "NESTED-SCAN" });
		const component = new ContentComponent({ componentData: { content: ctrl } });
		const container = new ComponentContainer({ component });
		try {
			container.placeAt(host);
			await nextUIUpdate();
			const submitted = collectSubmits(ctrl);
			container.setBusy(true);
			fireEnter(ctrl);
			assert.deepEqual(
				submitted,
				[],
				"busy container outside the getParent() chain is detected",
			);
		} finally {
			container.destroy();
			component.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"Trailing commit is dropped when a modal dialog opens over the input",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({
			value: "BEHIND-MODAL",
			debounceMs: 1000,
			debounceMode: "Trailing",
		});
		const dialog = new Dialog({ content: [new Input()] });
		try {
			ctrl.placeAt(host);
			await nextUIUpdate();
			const submitted = collectSubmits(ctrl);
			fireEnter(ctrl);
			await new Promise<void>((resolve) => {
				dialog.attachEventOnce("afterOpen", () => resolve());
				dialog.open();
			});
			await new Promise((resolve) => setTimeout(resolve, 1100));
			assert.deepEqual(submitted, [], "pending scan is not submitted behind the modal");
		} finally {
			dialog.destroy();
			ctrl.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"ScannerInput slotted into an inert Web Component wrapper does not submit",
	async (assert: Assert) => {
		if (!window.customElements.get("test-scanner-inert-slot")) {
			window.customElements.define(
				"test-scanner-inert-slot",
				class extends HTMLElement {
					constructor() {
						super();
						this.attachShadow({ mode: "open" }).innerHTML =
							"<div inert><slot></slot></div>";
					}
				},
			);
		}
		const wrapper = document.createElement("test-scanner-inert-slot");
		document.body.appendChild(wrapper);
		const ctrl = createScannerInput({ value: "INERT-SCAN" });
		try {
			await renderInto(ctrl, wrapper);
			const submitted = collectSubmits(ctrl);
			fireEnter(ctrl);
			assert.deepEqual(submitted, [], "inert applied through the slot is detected");
		} finally {
			ctrl.destroy();
			wrapper.remove();
		}
	},
);

QUnit.test(
	"ScannerInput inside a busy sap.ui.core.HTML ancestor without data-sap-ui does not submit",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const html = new HTML({ content: "<div></div>" });
		const ctrl = createScannerInput({ value: "HTML-BUSY" });
		try {
			html.placeAt(host);
			await nextUIUpdate();
			const htmlDom = html.getDomRef() as HTMLElement;
			assert.strictEqual(
				htmlDom.getAttribute("data-sap-ui"),
				null,
				"precondition: HTML root has id but no data-sap-ui",
			);
			await renderInto(ctrl, htmlDom);
			html.setBusy(true);
			const submitted = collectSubmits(ctrl);
			fireEnter(ctrl);
			assert.deepEqual(submitted, [], "busy HTML ancestor blocks submit");
		} finally {
			ctrl.destroy();
			html.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"behavioral property setters (clearOnSubmit, parser, cancelOnParseError) do not invalidate",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "SCAN-1" });
		try {
			await renderInto(ctrl, host);
			const invalidateSpy = sinon.spy(ctrl, "invalidate");

			ctrl.setClearOnSubmit(true);
			ctrl.setParser((raw: string) => raw.trim());
			ctrl.setCancelOnParseError(true);

			assert.strictEqual(
				invalidateSpy.callCount,
				0,
				"setClearOnSubmit, setParser, and setCancelOnParseError suppress invalidation",
			);
			assert.strictEqual(ctrl.getClearOnSubmit(), true, "clearOnSubmit updated");
			assert.strictEqual(typeof ctrl.getParser(), "function", "parser updated");
			assert.strictEqual(ctrl.getCancelOnParseError(), true, "cancelOnParseError updated");
		} finally {
			ctrl.destroy();
			host.remove();
		}
	},
);
