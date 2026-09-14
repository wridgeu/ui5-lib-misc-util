import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import { InputType } from "sap/m/library";
import Log from "sap/base/Log";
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
	// Call onsapenter directly with a KeyboardEvent cast. Mirrors the pattern
	// used in packages/lib/test/qunit/gridvis/tablar/Tablar.qunit.ts for
	// onsapspace tests. The control must be rendered before invoking this
	// helper because InputBase.onsapenter reads the current input value from
	// the DOM as part of its change-handling path.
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
	"clearOnSubmit=false (default): value unchanged after submit",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "SCAN-02" });
		await renderInto(ctrl, host);
		ctrl.attachSubmit(() => {});
		fireEnter(ctrl);
		assert.strictEqual(ctrl.getValue(), "SCAN-02");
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
	"autocomplete opt-in: attribute absent when enableBrowserAutoComplete=true",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "x", enableBrowserAutoComplete: true });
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

QUnit.module("ScannerInput - submit payload");

QUnit.test("submit payload includes both value and rawValue", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput({
		value: "  raw  ",
		parser: (raw: string) => raw.trim(),
	});
	let captured: {
		hasValue: boolean;
		hasRawValue: boolean;
		value?: string;
		rawValue?: string;
	} | null = null;
	ctrl.attachSubmit((e) => {
		const params = e.getParameters();
		captured = {
			hasValue: "value" in params,
			hasRawValue: "rawValue" in params,
			value: params.value,
			rawValue: params.rawValue,
		};
	});
	await renderInto(ctrl, host);
	fireEnter(ctrl);
	assert.ok(captured, "submit fired");
	assert.ok(captured!.hasValue, "value parameter present");
	assert.ok(captured!.hasRawValue, "rawValue parameter present");
	assert.strictEqual(captured!.value, "raw");
	assert.strictEqual(captured!.rawValue, "  raw  ");
	ctrl.destroy();
	host.remove();
});

// Fake timers are installed per-test AFTER the control is rendered. UI5's
// `nextUIUpdate` resolves on real microtasks/timers; an outer beforeEach
// hook would freeze rendering before the host is ready.
QUnit.module("ScannerInput - debounce");

QUnit.test(
	"two Enter presses inside the debounce window collapse to a single submit",
	async (assert: Assert) => {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const ctrl = createScannerInput({ value: "PKG-001", debounceMs: 100 });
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
			clock.tick(80);
			assert.strictEqual(submits, 1, "single trailing submit after the window expires");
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
		const ctrl = createScannerInput({ value: "PKG-002", debounceMs: 100 });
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
	const ctrl = createScannerInput({ value: "PKG-004", debounceMs: 100 });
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

QUnit.test("setValue preserves FNC1 (0x1D) end-to-end", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const ctrl = createScannerInput();
	await renderInto(ctrl, host);

	const FNC1 = String.fromCharCode(0x1d);
	const sample = `0109521234543213` + `10LOT42${FNC1}` + `21SER-007`;

	ctrl.setValue(sample);
	await nextUIUpdate();

	assert.strictEqual(ctrl.getValue(), sample, "getValue round-trips byte-for-byte");
	assert.ok(ctrl.getValue().includes(FNC1), "FNC1 (0x1D) preserved in value property");
	const dom = ctrl.getDomRef("inner") as HTMLInputElement | null;
	assert.ok(dom, "rendered inner <input>");
	assert.strictEqual(dom!.value, sample, "DOM <input>.value matches");
	assert.ok(dom!.value.includes(FNC1), "FNC1 (0x1D) preserved in DOM");

	ctrl.destroy();
	host.remove();
});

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
	assert.ok(captured!.rawValue!.includes(FNC1), "rawValue contains FNC1");

	ctrl.destroy();
	host.remove();
});
