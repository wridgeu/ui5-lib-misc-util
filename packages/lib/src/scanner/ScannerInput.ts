import InputBase from "sap/m/InputBase";
import Log from "sap/base/Log";
import type ManagedObject from "sap/ui/base/ManagedObject";
import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";
import type DebounceMode from "./DebounceMode";
import ScannerInputRenderer from "./ScannerInputRenderer";

const LOG_COMPONENT = "ui5.misc.util.scanner.ScannerInput";

type DebounceState =
	| { mode: "idle" }
	| { mode: "Leading"; until: number }
	| { mode: "Dedupe"; until: number; rawValue: string; parsedValue: string }
	| { mode: "Trailing"; timer: ReturnType<typeof setTimeout> };

function composedContains(ancestor: globalThis.Element, node: globalThis.Element): boolean {
	let current: globalThis.Element | null = node;
	while (current) {
		if (ancestor.contains(current)) return true;
		const root = current.getRootNode();
		current = root instanceof ShadowRoot ? root.host : null;
	}
	return false;
}

/** Flat-tree parent (slot, light DOM, shadow host): the order `Element.isFocusable` walks. */
function flatParent(node: globalThis.Element): globalThis.Element | null {
	if (node.assignedSlot) return node.assignedSlot;
	if (node.parentElement) return node.parentElement;
	const root = node.getRootNode();
	return root instanceof ShadowRoot ? root.host : null;
}

/** `inert` propagates through the flat tree, so a slotted node inside an inert shadow wrapper is inert too. */
function isInert(node: globalThis.Element): boolean {
	for (let current: globalThis.Element | null = node; current; current = flatParent(current)) {
		if (current.hasAttribute("inert")) return true;
	}
	return false;
}

// `_sBusySection` / `_sBlockSection` are the sections `Control.setBusy` / `setBlocked` cover
// (`sap.m.Page` contentOnlyBusy: "cont"; `sap.m.ListBase` while loading: "listUl"). UI5 has no public getter.
type SectionedControl = UI5Element &
	Partial<{
		getBusy(): boolean;
		getBlocked(): boolean;
		_sBusySection: string | null;
		_sBlockSection: string | null;
	}>;

/** Mirrors `Control.js`: the block layer covers `getDomRef(section) || getDomRef()`. */
function blocksNode(control: SectionedControl, node: globalThis.Element): boolean {
	const sections: (string | null | undefined)[] = [];
	if (control.getBusy?.()) sections.push(control._sBusySection);
	if (control.getBlocked?.()) sections.push(control._sBlockSection);
	return sections.some((section) => {
		const blockedDom = (section && control.getDomRef(section)) || control.getDomRef();
		return Boolean(blockedDom && composedContains(blockedDom, node));
	});
}

/**
 * Walks the rendered DOM rather than `getParent()`: a dependent Dialog/Popover in
 * #sap-ui-static is not covered by its busy owner, while a busy `ComponentContainer`
 * (not reachable from its component's controls via `getParent()`) is.
 */
function hasBusyOrBlockedDomAncestor(domRef: globalThis.Element): boolean {
	for (let node: globalThis.Element | null = domRef; node; node = flatParent(node)) {
		const id = node.getAttribute("data-sap-ui") || node.id;
		if (!id) continue;
		const control = UI5Element.getElementById(id);
		if (control && blocksNode(control, domRef)) return true;
	}
	return false;
}

function toLightDomElement(node: globalThis.Element): globalThis.Element {
	let current: globalThis.Element = node;
	let root = current.getRootNode();
	while (root instanceof ShadowRoot) {
		current = root.host;
		root = current.getRootNode();
	}
	return current;
}

function hitAtVisibleCenter(node: globalThis.Element): globalThis.Element[] {
	const rect = node.getBoundingClientRect();
	const left = Math.max(rect.left, 0);
	const right = Math.min(rect.right, window.innerWidth);
	const top = Math.max(rect.top, 0);
	const bottom = Math.min(rect.bottom, window.innerHeight);
	if (right <= left || bottom <= top) return [];
	return document.elementsFromPoint((left + right) / 2, (top + bottom) / 2);
}

function isBlocker(el: globalThis.Element, domRef: globalThis.Element): boolean {
	return (
		el.classList.contains("sapUiBLy") ||
		(el.classList.contains("sapUiBlockLayer") &&
			Boolean(el.parentElement && composedContains(el.parentElement, domRef)))
	);
}

/**
 * True when a modal or control block layer (`.sapUiBLy` / `.sapUiBlockLayer`)
 * is stacked above the input, or above its nearest hit ancestor when the input is
 * off-viewport or clipped (as `Element.isFocusable` walks up).
 */
function isCoveredByModalLayer(domRef: globalThis.Element): boolean {
	const lightTarget = toLightDomElement(domRef);
	for (let node: globalThis.Element | null = domRef; node; node = flatParent(node)) {
		const probe = toLightDomElement(node);
		const hit = hitAtVisibleCenter(probe);
		// Probe only where the node itself is painted: ancestors (body) are hit even where it is clipped.
		if (!hit.some((el) => probe.contains(el))) continue;
		// As `Element.isFocusable`: the topmost hit element on the target's ancestor chain.
		const targetIdx = hit.findIndex((el) => el.contains(lightTarget));
		const blockerIdx = hit.findIndex((el) => isBlocker(el, domRef));
		return blockerIdx !== -1 && blockerIdx <= targetIdx;
	}
	return false;
}

/**
 * Canonical signature for the `parser` property. The
 * `@ui5/ts-interface-generator` emits `Function | null` from the
 * `type: "function"` metadata and cannot refine it further, so consumers
 * should type-check assignments with `satisfies`, e.g.
 * `scanner.setParser(fn satisfies ScannerInputParser)`.
 *
 * @since 0.1.0
 */
export type ScannerInputParser = (rawValue: string) => string;

/**
 * `sap.m.InputBase` subclass that converts the "Enter" gesture (whether from
 * a barcode scanner injecting keypresses or a manual keystroke) into a
 * `submit` event, with an optional synchronous `parser` hook for normalizing
 * the scanned value before it fires.
 *
 * Scanner configuration: ScannerInput listens on Enter only. Configure your
 * scanner template to emit Enter (CR / `\r`) as the suffix; Tab and other
 * suffixes fire UI5's keyboard navigation but do not trigger `submit`. Some
 * scanner profiles default to Tab; verify the suffix before deployment.
 *
 * Duplicate scans: two consecutive Enter presses fire two `submit` events
 * by default. Set `debounceMs` together with `debounceMode` (`Trailing`,
 * `Leading`, or `Dedupe`) when the scanner profile or trigger style produces
 * unintended repeats. At runtime, import the enum object from the library
 * module (`import { DebounceMode } from "ui5/misc/util/library"`), not from
 * `ui5/misc/util/scanner/DebounceMode` (which is type-only). For
 * business-level idempotency (request-in-flight guard, server-side
 * idempotency key) keep the responsibility on the consumer; debounce only
 * protects against transport-level repeats.
 *
 * Inherited `change` event: `sap.m.InputBase`'s `change` event fires
 * synchronously inside `super.onsapenter` before parsing and debouncing, so
 * it is un-debounced, carries `rawValue`, and still fires when
 * `cancelOnParseError` is `true` and suppresses `submit`.
 *
 * Validation state: empty (`""`) input, `required="true"`, and
 * `valueState="Error"` do not block `submit`; handle business validation in
 * `parser` (with `cancelOnParseError: true`) or in the `submit` listener.
 *
 * @namespace ui5.misc.util.scanner
 * @since 0.1.0
 */
export default class ScannerInput extends InputBase {
	// The following three lines were generated and should remain as-is to make TypeScript aware of the constructor signatures
	constructor(idOrSettings?: string | $ScannerInputSettings);
	constructor(id?: string, settings?: $ScannerInputSettings);
	constructor(id?: string, settings?: $ScannerInputSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * HTML input type. Defaults to `Text`. Scanner-driven workflows
			 * almost always want `Text` because non-text modes (`Number`,
			 * `Email`, `Tel`, `Url`) impose DOM-level filtering that can
			 * reject valid barcode content before the `parser` callback
			 * ever runs. Use the `parser` callback for normalization
			 * instead of narrowing the input type, and use `inputMode` to
			 * control the virtual keyboard (e.g. `inputMode="none"` or
			 * `"numeric"`) while keeping `type="Text"`.
			 */
			type: { type: "sap.m.InputType", group: "Data", defaultValue: "Text" },

			/**
			 * When `true`, the browser's native autocomplete / history
			 * dropdown is allowed on the underlying input. Defaults to
			 * `false` because this control is intended for barcode-scanner
			 * workflows where the dropdown fights with the scanned value.
			 * Flip to `true` only when manual typing with history
			 * suggestions is the primary interaction.
			 */
			autocomplete: {
				type: "boolean",
				group: "Behavior",
				defaultValue: false,
			},

			/**
			 * When `true`, calls `setValue("")` after `submit` if the field
			 * still contains the submitted value. Two-way bindings receive
			 * the clear. A listener can leave a different value in the field
			 * by calling `setValue(...)`. Writing back the same value still
			 * allows the clear. Defaults to `false`.
			 *
			 * Skipped when `submit` is suppressed by `cancelOnParseError: true`
			 * or by a `parserError` listener calling `event.preventDefault()`.
			 *
			 * With `debounceMs > 0` and `debounceMode="Trailing"`, the clear
			 * runs together with the trailing submit so the field stays
			 * populated across coalesced repeats — unless the input's value
			 * changed during the debounce window (e.g. the user started typing
			 * or scanning a new value), in which case clearing is skipped to
			 * avoid wiping the newer input. Under `Leading` and `Dedupe`, the
			 * clear runs immediately on commit and also clears suppressed
			 * repeats so subsequent HID scans never concatenate.
			 */
			clearOnSubmit: { type: "boolean", group: "Behavior", defaultValue: false },

			/**
			 * Optional parser that normalizes the raw scan for `submit`.
			 * The parsed value replaces the field before `submit` only if
			 * the original scan is still current. A delayed submission
			 * preserves newer input.
			 *
			 * `null` (default) is pass-through: the raw value flows into
			 * the submit event unchanged. A non-string return value logs a
			 * warning and fires `parserError`; a thrown error logs an error
			 * and fires `parserError`. By default (`cancelOnParseError: false`)
			 * `submit` still fires with `rawValue` unless a `parserError`
			 * listener calls `event.preventDefault()`; set
			 * `cancelOnParseError: true` to suppress `submit` and
			 * `clearOnSubmit` unconditionally on failure.
			 *
			 * XML view binding caveat: when wired in XML via `parser=".onParse"`,
			 * UI5 resolves the controller method as a plain function value rather
			 * than a bound event handler, so `this` is `undefined` when invoked.
			 * Use a pure function (no `this` access) or an arrow-function class
			 * property (`public onParse = (raw: string): string => ...`) when
			 * controller state is needed.
			 *
			 * Consumers who prefer subclassing can override the protected
			 * `parse` method instead (remember to re-declare
			 * `static readonly renderer = ScannerInputRenderer;` on the subclass).
			 * The property takes precedence over the method when both are set.
			 *
			 * The generated setter is typed `Function | null` because
			 * `@ui5/ts-interface-generator` cannot refine `type: "function"`.
			 * Type-check assignments with `satisfies ScannerInputParser` for
			 * the canonical `(rawValue: string) => string` signature.
			 */
			parser: { type: "function", group: "Behavior", defaultValue: null },

			/**
			 * HTML `inputmode` attribute written onto the inner `<input>` element.
			 * Defaults to `""` (attribute omitted). Set to `"none"` on Zebra /
			 * Honeywell handhelds and rugged tablets using HID or DataWedge
			 * keystroke output so focusing the scanner field does not pop up the
			 * virtual keyboard on every scan. Other standard values (`"numeric"`,
			 * `"decimal"`, `"text"`, etc.) are forwarded as-is while keeping
			 * `type="Text"`.
			 */
			inputMode: { type: "string", group: "Behavior", defaultValue: "" },

			/**
			 * When `true`, a parser failure (thrown error or non-string return)
			 * fires `parserError` and suppresses `submit` (as well as
			 * `clearOnSubmit`) instead of falling back to `rawValue`. Individual
			 * `parserError` listeners can also suppress a single failed scan via
			 * `event.preventDefault()` while keeping this property `false`. Under
			 * `Leading` and `Dedupe` debounce modes, a cancelled parse does not
			 * start the suppression window so an immediate retry is not blocked.
			 * The inherited `change` event still fires with `rawValue`. Defaults
			 * to `false` so existing consumers keep pass-through fallback
			 * behavior.
			 */
			cancelOnParseError: { type: "boolean", group: "Behavior", defaultValue: false },

			/**
			 * Debounce window in milliseconds. `0` (default) disables debouncing
			 * so every Enter fires immediately. When `> 0`, the suppression
			 * strategy is controlled by `debounceMode`.
			 *
			 * Non-finite or negative numbers are clamped to `0` with a warning,
			 * values above the 32-bit timer limit (`2147483647`) are clamped to
			 * `2147483647` with a warning, and updating `debounceMs` resets any
			 * armed debounce timer or suppression window.
			 */
			debounceMs: { type: "int", group: "Behavior", defaultValue: 0 },

			/**
			 * Controls how `debounceMs > 0` suppresses rapid Enter gestures
			 * (ignored when `debounceMs <= 0`). Updating `debounceMode` resets
			 * any armed debounce timer or suppression window.
			 *
			 * - `Leading` (default): the first Enter submits (and clears)
			 *   immediately, then all subsequent Enters are ignored for
			 *   `debounceMs` (use for hardware double-Enter `\r\r` suppression).
			 * - `Trailing`: consecutive Enter gestures inside the window collapse
			 *   into a single trailing `submit` (last value wins) and
			 *   `clearOnSubmit` runs with the trailing submit.
			 * - `Dedupe`: every Enter submits (and clears) immediately unless the
			 *   incoming `rawValue` (checked *before* `parser` runs) matches
			 *   either the previous `rawValue` or the previous committed parsed
			 *   value within `debounceMs` (use for accidental double-scans of
			 *   the same barcode).
			 */
			debounceMode: {
				type: "ui5.misc.util.scanner.DebounceMode",
				group: "Behavior",
				defaultValue: "Leading",
			},
		},
		events: {
			/**
			 * Fired on Enter (keyboard or scanner-injected) when the
			 * control is enabled, editable, and not blocked: no control
			 * wrapping it in the DOM is `busy`/`blocked` over its section,
			 * it is not `inert`, and no modal block layer covers it (see the
			 * module docs' "Busy guard"). `value` reports the parsed scan and
			 * `rawValue` the original input. With trailing debounce, the
			 * field may already contain the next scan.
			 */
			submit: {
				parameters: {
					/** Parsed scan, independent of any newer input. */
					value: { type: "string" },
					/** Pre-parse raw input value prior to normalization. */
					rawValue: { type: "string" },
				},
			},

			/**
			 * Fired when the configured `parser` (or overridden `parse()`)
			 * throws an error or returns a non-string value. Named `parserError`
			 * rather than `parseError` to avoid colliding with `ManagedObject`'s
			 * built-in binding `parseError` event. Calling
			 * `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
			 * for this scan (and avoids starting `Leading` / `Dedupe`
			 * cooldowns). When `cancelOnParseError` is `true`, `submit` is
			 * suppressed regardless; otherwise `submit` still fires with
			 * `rawValue` afterwards.
			 */
			parserError: {
				allowPreventDefault: true,
				parameters: {
					/** Pre-parse raw input value that failed to parse. */
					rawValue: { type: "string" },
					/** Thrown value, or a `TypeError` for a non-string result. Check `instanceof Error` before reading `message`. */
					error: { type: "any" },
				},
			},
		},
	};

	static readonly renderer: Partial<typeof ScannerInputRenderer> = ScannerInputRenderer;

	private _debounce: DebounceState = { mode: "idle" };
	private _ownsEnter = false;

	/**
	 * Subclass hook. Default pass-through. Override in a subclass to
	 * provide a domain-specific parse that does not need to live on the
	 * view. Subclasses must also declare
	 * `static readonly renderer = ScannerInputRenderer;` so UI5 does not
	 * look up a non-existent subclass renderer.
	 *
	 * Precedence: if the `parser` property is a function, it is called
	 * and this method is not. Only when `parser` is `null` does this
	 * method run.
	 */
	protected parse(rawValue: string): string {
		return rawValue;
	}

	/**
	 * Sets `clearOnSubmit` without invalidating the control DOM.
	 */
	setClearOnSubmit(clearOnSubmit: boolean): this {
		return this.setProperty("clearOnSubmit", clearOnSubmit, true);
	}

	/**
	 * Sets `parser` without invalidating the control DOM.
	 * Prefer `fn satisfies ScannerInputParser` at call sites for type safety.
	 */
	setParser(parser: Function | null): this {
		return this.setProperty("parser", parser, true);
	}

	/**
	 * Sets `cancelOnParseError` without invalidating the control DOM.
	 */
	setCancelOnParseError(cancelOnParseError: boolean): this {
		return this.setProperty("cancelOnParseError", cancelOnParseError, true);
	}

	/**
	 * Sets `debounceMs` without invalidating the control DOM. Non-finite or
	 * negative numbers are clamped to `0` with a warning, values above the
	 * 32-bit timer limit (`2147483647`) are clamped to `2147483647` with a
	 * warning, and any armed debounce timer or suppression window is reset.
	 */
	setDebounceMs(debounceMs: number): this {
		let value = debounceMs;
		if (typeof value === "number") {
			if (!Number.isFinite(value)) {
				Log.warning(
					`ScannerInput: non-finite debounceMs (${value}) clamped to 0.`,
					undefined,
					LOG_COMPONENT,
				);
				value = 0;
			} else if (value < 0) {
				Log.warning(
					`ScannerInput: negative debounceMs (${value}) clamped to 0.`,
					undefined,
					LOG_COMPONENT,
				);
				value = 0;
			} else if (value > 2_147_483_647) {
				Log.warning(
					`ScannerInput: debounceMs (${value}) exceeds 32-bit timer limit; clamped to 2147483647.`,
					undefined,
					LOG_COMPONENT,
				);
				value = 2_147_483_647;
			}
		}
		this._resetDebounceState();
		return this.setProperty("debounceMs", value, true);
	}

	/**
	 * Sets `debounceMode` without invalidating the control DOM and resets
	 * any armed debounce timer or suppression window.
	 */
	setDebounceMode(debounceMode: DebounceMode): this {
		this._resetDebounceState();
		return this.setProperty("debounceMode", debounceMode, true);
	}

	/**
	 * Handles Enter keystrokes, applying the busy guard, optional debouncing,
	 * parsing, `submit` firing, and `clearOnSubmit`.
	 *
	 * @override
	 * @protected
	 */
	onsapenter(event: jQuery.Event): void {
		const nativeEvent = event.originalEvent as KeyboardEvent | undefined;
		if (this.isComposingCharacter() || nativeEvent?.isComposing) return;
		const key = event as jQuery.Event & { isMarked?(): boolean; setMarked?(): void };
		const repeat = nativeEvent?.repeat;
		if (!repeat) this._ownsEnter = false;
		if (key.isMarked?.()) return;
		// Ignore held-key repeats before touching an armed trailing submission.
		if (repeat) {
			if (!this._ownsEnter) return;
			key.setMarked?.();
			event.preventDefault();
			return;
		}
		// A newer Enter supersedes an armed Trailing commit even when the guard suppresses it.
		if (this._debounce.mode === "Trailing") this._resetDebounceState();
		if (!this._canSubmit()) return;
		this._ownsEnter = true;
		key.setMarked?.();
		// @ts-expect-error: UI5 keyboard delegate methods are not declared on the InputBase TS type.
		super.onsapenter(event);
		this._submitCurrentValue();
	}

	private _submitCurrentValue(): void {
		// Inherited change listeners can synchronously block or destroy the control.
		if (!this._canSubmit()) return;

		const rawValue = this.getValue();
		const debounceMs = this.getDebounceMs();
		if (debounceMs > 0) {
			this._submitDebounced(rawValue, debounceMs);
			return;
		}
		this._commit(rawValue);
	}

	/**
	 * Clears pending debounce timers before delegating cleanup to `InputBase`.
	 *
	 * @override
	 * @protected
	 */
	exit(): void {
		this._resetDebounceState();
		// InputBase.exit destroys _oValueStateMessage and _oInvisibleMessage.
		super.exit();
	}

	private _resetDebounceState(): void {
		// UI5 calls setters from applySettings before the field initializer runs.
		if (this._debounce?.mode === "Trailing") clearTimeout(this._debounce.timer);
		this._debounce = { mode: "idle" };
	}

	private _submitDebounced(rawValue: string, debounceMs: number): void {
		const mode = this.getDebounceMode();
		if (mode === "Trailing") {
			const timer = setTimeout(() => {
				this._debounce = { mode: "idle" };
				this._commit(rawValue);
			}, debounceMs);
			this._debounce = { mode, timer };
			return;
		}

		const state = this._debounce;
		const now = Date.now();
		if (
			(state.mode === "Leading" && now < state.until) ||
			(state.mode === "Dedupe" &&
				now < state.until &&
				(rawValue === state.rawValue || rawValue === state.parsedValue))
		) {
			if (this.getClearOnSubmit()) this.setValue("");
			return;
		}

		const parsedValue = this._commit(rawValue);
		// A synchronous listener can reset the window or submit a different scan.
		if (parsedValue === undefined || this._debounce !== state || this.isDestroyed()) return;
		const until = now + debounceMs;
		this._debounce =
			mode === "Leading" ? { mode, until } : { mode, until, rawValue, parsedValue };
	}

	/** Allows the next Enter press to submit a scan after a held key is released. */
	onkeyup(event: jQuery.Event): void {
		if (event.key === "Enter") this._ownsEnter = false;
	}

	/** Clears the held Enter state before UI5 processes the focus change. */
	onfocusout(event: jQuery.Event): void {
		this._ownsEnter = false;
		// @ts-expect-error: InputBase's focus handler is absent from the UI5 types.
		super.onfocusout(event);
	}

	/**
	 * Returns true when the control is interactive: no UI5 control whose rendered
	 * DOM wraps the input is `busy`/`blocked` over the input's section, the input
	 * is not `inert`, and no modal block layer covers it. Guards Enter handling
	 * during UI5's `busyIndicatorDelay` window before the DOM block layer mounts,
	 * while allowing scans inside a dependent Dialog/Popover rendered outside a
	 * busy owning View/Panel, or in a toolbar outside a busy list's item area.
	 */
	private _canSubmit(): boolean {
		const self = this as Partial<{ getBlocked(): boolean }>;
		if (
			this.isDestroyed() ||
			!this.getEnabled() ||
			!this.getEditable() ||
			this.getBusy() ||
			self.getBlocked?.()
		) {
			return false;
		}
		const domRef = this.getFocusDomRef() ?? this.getDomRef();
		if (!domRef?.isConnected) return !this._hasBusyOrBlockedParent();
		return (
			!hasBusyOrBlockedDomAncestor(domRef) &&
			!isInert(domRef) &&
			!isCoveredByModalLayer(domRef)
		);
	}

	/** Not rendered: no DOM to compare against, so any busy/blocked ancestor blocks. */
	private _hasBusyOrBlockedParent(): boolean {
		for (
			let current: ManagedObject | null = this.getParent();
			current;
			current = current.getParent()
		) {
			const candidate = current as Partial<{ getBusy(): boolean; getBlocked(): boolean }>;
			if (candidate.getBusy?.() || candidate.getBlocked?.()) return true;
		}
		return false;
	}

	/** InputBase leaves the property unchanged until the next change event. */
	private _inputMatches(value: string): boolean {
		const input = this.getFocusDomRef();
		return (
			this.getValue() === value &&
			(!(input instanceof HTMLInputElement) || input.value === value)
		);
	}

	/** Return the committed value, including an empty string, or undefined on cancellation. */
	private _commit(rawValue: string): string | undefined {
		if (!this._canSubmit()) return undefined;
		const resolved = this._resolveParsed(rawValue);
		if (!resolved.ok) {
			const allowed = this.fireParserError({ rawValue, error: resolved.error });
			if (!allowed || this.getCancelOnParseError()) return undefined;
		}
		if (!this._canSubmit()) return undefined;
		const parsedValue = resolved.value;
		const ownsInput = this._inputMatches(rawValue);
		if (parsedValue !== rawValue && ownsInput) {
			this.setValue(parsedValue);
			if (!this._canSubmit()) return undefined;
		}
		this.fireSubmit({ value: parsedValue, rawValue });
		if (
			ownsInput &&
			!this.isDestroyed() &&
			this.getClearOnSubmit() &&
			this._inputMatches(parsedValue)
		) {
			this.setValue("");
		}
		return parsedValue;
	}

	private _resolveParsed(
		rawValue: string,
	): { ok: true; value: string } | { ok: false; value: string; error: unknown } {
		const parser = this.getParser();
		const fallbackAction = this.getCancelOnParseError()
			? "cancelling submit."
			: "using raw value instead.";
		try {
			const result = typeof parser === "function" ? parser(rawValue) : this.parse(rawValue);
			if (typeof result !== "string") {
				const err = new TypeError("ScannerInput: parser returned a non-string value.");
				Log.warning(
					`ScannerInput: parser returned a non-string value; ${fallbackAction}`,
					undefined,
					LOG_COMPONENT,
				);
				return { ok: false, value: rawValue, error: err };
			}
			return { ok: true, value: result };
		} catch (error) {
			Log.error(
				`ScannerInput: parser invocation threw; ${fallbackAction}`,
				error instanceof Error ? (error.stack ?? error.message) : String(error),
				LOG_COMPONENT,
			);
			return { ok: false, value: rawValue, error };
		}
	}
}
