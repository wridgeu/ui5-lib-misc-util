sap.ui.define(["sap/base/Log", "sap/base/i18n/Localization", "sap/ui/core/AnimationMode", "sap/ui/core/Control", "sap/ui/core/ControlBehavior", "sap/ui/core/EnabledPropagator", "sap/ui/core/InvisibleMessage", "sap/ui/core/Lib", "sap/ui/core/library", "./ConfirmActionRenderer"], function (Log, Localization, AnimationMode, Control, ControlBehavior, EnabledPropagator, InvisibleMessage, Lib, sap_ui_core_library, __ConfirmActionRenderer) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const ConfirmActionRenderer = _interopRequireDefault(__ConfirmActionRenderer);
  const LOG_COMPONENT = "ui5.misc.util.actions.ConfirmAction";

  /** Fraction of thumb travel required to fire `confirm` in `Slide` mode. */
  const SLIDE_CONFIRM_THRESHOLD = 0.85;
  /** Pointer movement in px before locking horizontal slide vs. vertical scroll. */
  const SLIDE_DEADZONE_PX = 8;
  /** Minimum horizontal-to-vertical ratio required to claim a horizontal slide. */
  const SLIDE_AXIS_RATIO = 1.2;
  /** Maximum pointer drift in px tolerated during a `Hold` gesture. */
  const HOLD_SLOP_PX = 12;
  /** Minimum and maximum clamped `holdDurationMs` bounds. */
  const MIN_HOLD_DURATION_MS = 200;
  const MAX_HOLD_DURATION_MS = 10_000;
  /** Duration in ms that the two-step Arm -> Confirm fallback stays armed. */
  const ARMED_TIMEOUT_MS = 5000;
  /** Snap-back animation cleanup window in ms (matches LESS transition). */
  const SNAP_BACK_MS = 220;
  /** Brief completion beat duration in ms for synchronous confirm handlers (matches LESS pulse). */
  const CONFIRM_PULSE_MS = 280;
  function getBundleText(key, fallback, args) {
    return Lib.getResourceBundleFor("ui5.misc.util")?.getText(key, args, true) ?? fallback;
  }
  function clampHoldDuration(raw) {
    if (!Number.isFinite(raw)) {
      Log.warning(`ConfirmAction: non-finite holdDurationMs (${String(raw)}) clamped to ${MIN_HOLD_DURATION_MS}.`, undefined, LOG_COMPONENT);
      return MIN_HOLD_DURATION_MS;
    }
    if (raw < MIN_HOLD_DURATION_MS) {
      Log.warning(`ConfirmAction: holdDurationMs (${raw}) below minimum; clamped to ${MIN_HOLD_DURATION_MS}.`, undefined, LOG_COMPONENT);
      return MIN_HOLD_DURATION_MS;
    }
    if (raw > MAX_HOLD_DURATION_MS) {
      Log.warning(`ConfirmAction: holdDurationMs (${raw}) above maximum; clamped to ${MAX_HOLD_DURATION_MS}.`, undefined, LOG_COMPONENT);
      return MAX_HOLD_DURATION_MS;
    }
    return Math.round(raw);
  }
  function prefersReducedMotion() {
    const animMode = ControlBehavior.getAnimationMode();
    if (animMode === AnimationMode.none || animMode === AnimationMode.minimal) return true;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function announce(text) {
    if (!text) return;
    InvisibleMessage.getInstance().announce(text, InvisibleMessageMode.Polite);
  }
  function announceCancelled() {
    announce(getBundleText("CONFIRMACTION_A11Y_CANCELLED", "Confirmation canceled"));
  }
  function hasKeyModifier(event) {
    return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
  }

  /**
   * Slide-to-confirm and hold-to-confirm action control for irreversible
   * warehouse and touch workflows (for example, Close HU, Confirm Zero Stock,
   * Post Goods Issue, or Cancel Warehouse Task) without a modal confirmation
   * dialog.
   *
   * Supports two interaction modes (`Slide` and `Hold`, with `Bar`, `CircleFill`,
   * and `CircleRing` hold variants via `holdVariant`), glove-friendly touch
   * ergonomics with vertical-scroll disambiguation (`touch-action: pan-y` plus a
   * directional deadzone), a WCAG 2.2 SC 2.5.7 two-step Arm -> Confirm fallback
   * for keyboard and single-pointer users, `ILabelable` and `IFormContent` form
   * integration, full 5-mode SAP theming, and zero-coupling declarative binding
   * to `ActionState` (`enabled`, `visible`, `disabledReason`, `busy`, `confirm`,
   * `blockedPress`).
   *
   * Fires `confirm` and resets its gesture state cleanly so the consumer owns
   * post-confirm feedback (`busy`, `enabled`, `MessageStrip`, `MessageToast`, or
   * `AudioFeedback`). When the `confirm` handler sets `busy="true"` synchronously,
   * the control holds its committed filled state under UI5's native `BusyIndicator`
   * until `setBusy(false)`; for synchronous handlers, it plays a brief 280 ms
   * confirmation pulse (skipped under reduced motion).
   *
   * @namespace ui5.misc.util.actions
   * @since 0.2.0
   */
  const ConfirmAction = Control.extend("ui5.misc.util.actions.ConfirmAction", {
    renderer: ConfirmActionRenderer,
    metadata: {
      library: "ui5.misc.util",
      interfaces: ["sap.ui.core.ILabelable", "sap.ui.core.IFormContent"],
      properties: {
        /**
         * Primary action label shown inside the track or button.
         * May be left empty in `Hold` mode for icon-only buttons when `icon` is set;
         * when empty, provide an accessible name via `tooltip` (which also populates
         * `aria-label` and screen-reader announcements) or `ariaLabelledBy` / `<Label labelFor>`.
         */
        text: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Interaction mode: `"Slide"` (drag thumb horizontally across the track)
         * or `"Hold"` (press and hold for `holdDurationMs`).
         */
        mode: {
          type: "ui5.misc.util.actions.ConfirmMode",
          group: "Behavior",
          defaultValue: "Slide"
        },
        /**
         * Fiori semantic button style: `"Default"`, `"Emphasized"`, `"Accept"`,
         * `"Reject"`, or `"Attention"`.
         */
        type: {
          type: "ui5.misc.util.actions.ConfirmActionType",
          group: "Appearance",
          defaultValue: "Default"
        },
        /**
         * Optional SAP icon URI for the slide thumb or hold button leading icon.
         * When empty in `Slide` mode, a directional chevron is rendered.
         * In `Hold` mode, leave `icon` empty for text-only buttons, or leave `text`
         * empty for compact centered icon-only buttons (`Bar`, `CircleFill`,
         * `CircleRing`) paired with `tooltip` or `ariaLabelledBy`.
         */
        icon: {
          type: "sap.ui.core.URI",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Whether the control is enabled. When `false` (or when an ancestor
         * control is disabled via `EnabledPropagator`), gestures and activation
         * are blocked.
         */
        enabled: {
          type: "boolean",
          group: "Behavior",
          defaultValue: true
        },
        /**
         * Optional inline explanation of why the action is unavailable (binds
         * directly to `ActionState`'s `/{id}/reason`). Trimmed before evaluation:
         * whitespace-only strings are treated as empty. When non-empty, displayed
         * inline below the track, wired into `aria-describedby`, and blocks slide
         * and hold gestures; if `enabled` is `true` and `busy` is `false`
         * (`explainWhenDisabled`), a single tap or `Space`/`Enter` fires
         * `blockedPress`.
         */
        disabledReason: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Visual presentation in `Hold` mode: `"Bar"` (default rectangular
         * button with linear fill), `"CircleFill"` (circular button with
         * outward-growing fill), or `"CircleRing"` (circular button with a
         * perimeter SVG progress ring). Ignored when `mode` is `"Slide"`.
         */
        holdVariant: {
          type: "ui5.misc.util.actions.ConfirmHoldVariant",
          group: "Appearance",
          defaultValue: "Bar"
        },
        /**
         * Required press duration in milliseconds in `Hold` mode. Clamped to
         * `[200, 10000]` with a warning on out-of-range or non-finite values.
         */
        holdDurationMs: {
          type: "int",
          group: "Behavior",
          defaultValue: 800
        },
        /**
         * Optional custom prompt shown while armed in the two-step Arm -> Confirm
         * fallback. Defaults to a localized `"Press again to confirm: <text>"`
         * (shortened visually to `"Confirm: <text>"` / `"Confirm?"` on circular
         * `Hold` variants). On icon-only `Hold` buttons, the visual label stays
         * hidden unless `armedText` is explicitly set, while screen readers announce
         * the full prompt (falling back to `tooltip`).
         */
        armedText: {
          type: "string",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Optional explicit CSS width for the outer control container. Defaults
         * to `100%` in `Slide` mode and `auto` in `Hold` mode via CSS (`min-width: 8rem`
         * for text `Bar`, square `height × height` for icon-only `Bar`). On circular
         * `Hold` variants (`CircleFill`, `CircleRing`), `width` constrains both the
         * circle (`max-width: 100%`) and any wrapped `disabledReason`; to grow a circle
         * above its default diameter, override `--ui5MiscUtilConfirmAction-circleSize`.
         */
        width: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: ""
        }
      },
      associations: {
        /** Controls or IDs that label this control (`aria-labelledby`). */
        ariaLabelledBy: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "ariaLabelledBy"
        },
        /** Controls or IDs that describe this control (`aria-describedby`). */
        ariaDescribedBy: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "ariaDescribedBy"
        }
      },
      events: {
        /**
         * Fired when the operator completes the slide, completes the hold, or
         * completes the two-step Arm -> Confirm fallback. Gesture progress resets
         * before firing; if the handler sets `busy="true"` synchronously, committed
         * visuals remain held under UI5's `BusyIndicator` until `setBusy(false)`.
         */
        confirm: {
          parameters: {
            /** Interaction method used to confirm (`"slide"`, `"hold"`, `"keyboard"`, or `"tap"`). */
            method: {
              type: "ui5.misc.util.actions.ConfirmMethod"
            }
          }
        },
        /**
         * Fired when `enabled` is `true`, `busy` is `false`, trimmed
         * `disabledReason` is non-empty, and the operator taps or presses
         * `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
         * without requiring a full slide or hold.
         */
        blockedPress: {
          parameters: {
            /** Trimmed `disabledReason` string active at press time. */
            reason: {
              type: "string"
            }
          }
        }
      }
    },
    constructor: function _constructor(id, settings) {
      Control.prototype.constructor.call(this, id, settings);
      this._listenerAbort = null;
      this._resizeObserver = null;
      this._slideSession = null;
      this._holdSession = null;
      this._armed = false;
      this._confirmed = false;
      this._confirmedBySlide = false;
      this._committing = false;
    },
    /**
     * Sets `text` and synchronously aborts any active gesture or armed state when
     * the label changes so an in-flight confirmation cannot commit against a
     * newly bound target.
     */
    setText: function _setText(text) {
      if ((text ?? "") !== this.getText()) {
        this._abortAllInteractions();
      }
      return this.setProperty("text", text);
    },
    /**
     * Sets `icon` and synchronously aborts any active gesture or armed state when
     * the icon changes so an in-flight confirmation on an icon-only button cannot
     * commit against a newly bound target.
     */
    setIcon: function _setIcon(icon) {
      if ((icon ?? "") !== this.getIcon()) {
        this._abortAllInteractions();
      }
      return this.setProperty("icon", icon);
    },
    /**
     * Sets `armedText` without invalidating the control DOM, updating the live
     * armed prompt in place if currently armed.
     */
    setArmedText: function _setArmedText(armedText) {
      this.setProperty("armedText", armedText, true);
      if (this._armed) {
        this._syncArmedDom();
      }
      return this;
    },
    /**
     * Sets `mode` and synchronously aborts any active gesture or armed state
     * before re-rendering.
     */
    setMode: function _setMode(mode) {
      if ((mode ?? "Slide") !== this.getMode()) {
        this._abortAllInteractions();
      }
      return this.setProperty("mode", mode);
    },
    /**
     * Sets `holdVariant` and synchronously aborts any active gesture or armed
     * state before re-rendering when changing variants in `Hold` mode.
     */
    setHoldVariant: function _setHoldVariant(holdVariant) {
      if (this.getMode() === "Hold" && (holdVariant ?? "Bar") !== this.getHoldVariant()) {
        this._abortAllInteractions();
      }
      return this.setProperty("holdVariant", holdVariant);
    },
    /**
     * Sets `holdDurationMs` without invalidating the control DOM. Passing `null`
     * or `undefined` restores the default (`800`); numeric values are clamped to
     * `[200, 10000]`.
     */
    setHoldDurationMs: function _setHoldDurationMs(holdDurationMs) {
      if (holdDurationMs == null) {
        return this.setProperty("holdDurationMs", holdDurationMs, true);
      }
      return this.setProperty("holdDurationMs", clampHoldDuration(holdDurationMs), true);
    },
    /**
     * Sets `enabled` and aborts any active gesture or armed state when explicitly
     * set to `false`. Passing `null` or `undefined` restores the default (`true`).
     */
    setEnabled: function _setEnabled(enabled) {
      if (enabled === false) {
        this._abortAllInteractions();
      }
      return this.setProperty("enabled", enabled);
    },
    /**
     * Sets `busy`, aborts any active gesture or armed state while busy (preserving
     * committed visuals when set synchronously inside `confirm` until `setBusy(false)`),
     * and syncs the live DOM busy class and `aria-busy` attribute (since `Control.setBusy`
     * suppresses invalidation).
     *
     * @override
     */
    setBusy: function _setBusy(busy) {
      if (busy && !this._committing) {
        this._abortAllInteractions();
      }
      Control.prototype.setBusy.call(this, busy);
      const isBusy = this.getBusy();
      if (!isBusy) {
        this._clearConfirmTimer();
      }
      this.getDomRef()?.classList.toggle("ui5MiscUtilConfirmAction--busy", isBusy);
      const track = this._getTrackEl();
      if (track && ControlBehavior.isAccessibilityEnabled()) {
        if (isBusy) track.setAttribute("aria-busy", "true");else track.removeAttribute("aria-busy");
        if (this.getEnabled() && !this.getDisabledReason().trim()) {
          const hintId = `${this.getId()}-hint`;
          const ids = (track.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(token => token && token !== hintId);
          if (!isBusy) ids.push(hintId);
          if (ids.length > 0) track.setAttribute("aria-describedby", ids.join(" "));else track.removeAttribute("aria-describedby");
        }
      }
      return this;
    },
    /**
     * Sets `disabledReason` and aborts any active gesture or armed state when a
     * reason becomes active.
     */
    setDisabledReason: function _setDisabledReason(disabledReason) {
      if (disabledReason?.trim()) {
        this._abortAllInteractions();
      }
      return this.setProperty("disabledReason", disabledReason);
    },
    /**
     * Returns the interactive track element so `control.focus()` focuses the
     * `role="button"` surface directly.
     *
     * @override
     */
    getFocusDomRef: function _getFocusDomRef() {
      return this._getTrackEl() ?? this.getDomRef();
    },
    /**
     * Implements `sap.ui.core.ILabelable`: returns the ID of the interactive
     * track element for `<Label labelFor="...">`.
     *
     * @override
     */
    getIdForLabel: function _getIdForLabel() {
      return `${this.getId()}-track`;
    },
    /**
     * Implements `sap.ui.core.ILabelable`: returns `false` because the track is
     * a `<div role="button">` (not an HTML5 labelable element); external labels
     * are wired via `aria-labelledby`.
     */
    hasLabelableHTMLElement: function _hasLabelableHTMLElement() {
      return false;
    },
    /**
     * Aborts active gestures, timers, and DOM listeners prior to re-rendering.
     *
     * @override
     */
    onBeforeRendering: function _onBeforeRendering() {
      this._teardownDomListeners();
      const keepConfirmed = this._confirmed && this.getBusy();
      const keepConfirmedBySlide = this._confirmedBySlide;
      this._abortAllInteractions();
      if (keepConfirmed) {
        this._confirmed = true;
        this._confirmedBySlide = keepConfirmedBySlide;
      }
    },
    /**
     * Attaches pointer, keyboard, and blur listeners to the rendered track.
     *
     * @override
     */
    onAfterRendering: function _onAfterRendering() {
      this._teardownDomListeners();
      const track = this._getTrackEl();
      if (!track) return;
      const abort = new AbortController();
      this._listenerAbort = abort;
      const {
        signal
      } = abort;
      track.addEventListener("pointerdown", e => this._onPointerDown(e), {
        signal
      });
      track.addEventListener("pointermove", e => this._onPointerMove(e), {
        signal
      });
      track.addEventListener("pointerup", e => this._onPointerUp(e), {
        signal
      });
      track.addEventListener("pointercancel", e => this._onPointerCancel(e), {
        signal
      });
      track.addEventListener("pointerleave", e => this._onPointerLeave(e), {
        signal
      });
      track.addEventListener("lostpointercapture", e => this._onLostPointerCapture(e), {
        signal
      });
      track.addEventListener("keydown", e => this._onKeyDown(e), {
        signal
      });
      track.addEventListener("blur", () => this._onBlur(), {
        signal
      });
      window.addEventListener("blur", () => this._abortAllInteractions(), {
        signal
      });
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
          this._abortAllInteractions();
        }
      }, {
        signal
      });
    },
    /**
     * Invalidates active gesture geometry if the active theme changes mid-gesture.
     *
     * @override
     */
    onThemeChanged: function _onThemeChanged() {
      if (this._slideSession) {
        this._recomputeSlideMetrics(this._slideSession);
      }
    },
    /**
     * Cleans up all listeners, observers, animation frames, and timers on destroy.
     *
     * @override
     */
    exit: function _exit() {
      this._teardownDomListeners();
      this._abortAllInteractions();
      this._clearConfirmTimer();
      Control.prototype.exit.call(this);
    },
    /** @internal Used by `ConfirmActionRenderer`. */_isConfirmed: function _isConfirmed() {
      return this._confirmed;
    },
    /** @internal Used by `ConfirmActionRenderer`. */_isConfirmedBySlide: function _isConfirmedBySlide() {
      return this._confirmed && this._confirmedBySlide;
    },
    /** @internal Used by `ConfirmActionRenderer`. */_getHintText: function _getHintText() {
      if (this.getMode() === "Hold") {
        return getBundleText("CONFIRMACTION_A11Y_HINT_HOLD", "Press and hold to confirm, or press Space or Enter twice.");
      }
      return Localization.getRTL() ? getBundleText("CONFIRMACTION_A11Y_HINT_SLIDE_RTL", "Slide left to confirm, or press Space or Enter twice.") : getBundleText("CONFIRMACTION_A11Y_HINT_SLIDE_LTR", "Slide right to confirm, or press Space or Enter twice.");
    },
    _getDisplayText: function _getDisplayText(forAnnouncement = false) {
      if (this._armed) {
        const custom = this.getArmedText().trim();
        if (custom) return custom;
        const label = this.getText().trim() || (forAnnouncement ? this.getTooltip_AsString()?.trim() ?? "" : "");
        if (!forAnnouncement && this.getMode() === "Hold" && this.getHoldVariant() !== "Bar") {
          return label ? getBundleText("CONFIRMACTION_ARMED_PROMPT_CIRCULAR", `Confirm: ${label}`, [label]) : getBundleText("CONFIRMACTION_ARMED_PROMPT_CIRCULAR_GENERIC", "Confirm?");
        }
        return label ? getBundleText("CONFIRMACTION_ARMED_PROMPT", `Press again to confirm: ${label}`, [label]) : getBundleText("CONFIRMACTION_ARMED_PROMPT_GENERIC", "Press again to confirm");
      }
      return this.getText();
    },
    _getTrackEl: function _getTrackEl() {
      return this.getDomRef("track");
    },
    _isUnavailable: function _isUnavailable() {
      return this.isDestroyed() || !this.getEnabled() || this.getBusy();
    },
    /**
     * Returns `true` when interactive. If enabled and not busy but `disabledReason`
     * is non-empty (`explainWhenDisabled`), announces the reason, fires
     * `blockedPress`, and returns `false`.
     */
    _checkInteractiveOrFireBlocked: function _checkInteractiveOrFireBlocked() {
      if (this._isUnavailable()) return false;
      const reason = this.getDisabledReason().trim();
      if (reason) {
        announce(reason);
        this.fireBlockedPress({
          reason
        });
        return false;
      }
      return true;
    },
    _onPointerDown: function _onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      if (this._slideSession || this._holdSession) return;
      if (!this._checkInteractiveOrFireBlocked()) return;
      this._clearSnapTimer();
      this._clearConfirmTimer();
      if (this.getMode() === "Hold") {
        this._startHold(event);
      } else {
        this._startSlide(event);
      }
    },
    _onPointerMove: function _onPointerMove(event) {
      if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
        if (this._slideSession?.pointerId === event.pointerId) {
          this._cancelSlide(false, false);
        } else if (this._holdSession?.pointerId === event.pointerId) {
          this._cancelHold(false, false);
        }
        return;
      }
      if (this._slideSession && this._slideSession.pointerId === event.pointerId) {
        this._updateSlide(event, this._slideSession);
        return;
      }
      if (this._holdSession && this._holdSession.pointerId === event.pointerId) {
        const dx = event.clientX - this._holdSession.startX;
        const dy = event.clientY - this._holdSession.startY;
        if (Math.hypot(dx, dy) > HOLD_SLOP_PX) {
          this._cancelHold(true, true);
        }
      }
    },
    _onPointerUp: function _onPointerUp(event) {
      if (this._slideSession && this._slideSession.pointerId === event.pointerId) {
        this._finishSlide(event, this._slideSession);
        return;
      }
      if (this._holdSession && this._holdSession.pointerId === event.pointerId) {
        this._cancelHold(true, true);
      }
    },
    _onPointerCancel: function _onPointerCancel(event) {
      if (this._slideSession && this._slideSession.pointerId === event.pointerId) {
        this._cancelSlide(true, true);
        return;
      }
      if (this._holdSession && this._holdSession.pointerId === event.pointerId) {
        this._cancelHold(true, true);
      }
    },
    _onPointerLeave: function _onPointerLeave(event) {
      if (this._slideSession && !this._slideSession.locked && this._slideSession.pointerId === event.pointerId) {
        this._cancelSlide(false, false);
        return;
      }
      if (this._holdSession?.pointerId === event.pointerId && !this._getTrackEl()?.hasPointerCapture?.(event.pointerId)) {
        this._cancelHold(true, true);
      }
    },
    _onLostPointerCapture: function _onLostPointerCapture(event) {
      if (this._holdSession?.pointerId === event.pointerId) {
        this._cancelHold(true, true);
        return;
      }
      if (this._slideSession?.locked && this._slideSession.pointerId === event.pointerId) {
        this._cancelSlide(true, true);
      }
    },
    _onKeyDown: function _onKeyDown(event) {
      if (event.key === "Escape") {
        if (this._armed || this._slideSession || this._holdSession) {
          event.preventDefault();
          event.stopPropagation();
          event._sapui_handledByControl = true;
          this._abortAllInteractions(true);
        }
        return;
      }
      if (hasKeyModifier(event)) return;
      if (event.key !== " " && event.key !== "Enter") return;
      if (event.key === " ") {
        event.preventDefault();
      }
      if (this._isUnavailable()) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (this._slideSession || this._holdSession) return;
      if (!this._checkInteractiveOrFireBlocked()) return;
      this._handleTwoStepTrigger("keyboard");
    },
    _onBlur: function _onBlur() {
      if (this._armed) {
        this._clearArmed();
      }
      if (this._slideSession) {
        this._cancelSlide(false, true);
      }
      if (this._holdSession) {
        this._cancelHold(false, true);
      }
    },
    _startSlide: function _startSlide(event) {
      const track = this._getTrackEl();
      const thumb = this.getDomRef("thumb");
      if (!track || !thumb) return;
      const session = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        rtl: Localization.getRTL(),
        locked: false,
        maxTravel: 0,
        trackWidth: 0,
        thumbWidth: 0,
        padStart: 0,
        padEnd: 0,
        progress: 0
      };
      this._recomputeSlideMetrics(session);
      this._slideSession = session;
    },
    _recomputeSlideMetrics: function _recomputeSlideMetrics(session) {
      const track = this._getTrackEl();
      const thumb = this.getDomRef("thumb");
      if (!track || !thumb) return;
      const style = window.getComputedStyle(track);
      const padLeft = Number.parseFloat(style.paddingLeft) || 0;
      const padRight = Number.parseFloat(style.paddingRight) || 0;
      const clientWidth = track.clientWidth;
      const thumbWidth = thumb.getBoundingClientRect().width;
      const innerWidth = Math.max(0, clientWidth - padLeft - padRight);
      session.trackWidth = clientWidth;
      session.thumbWidth = thumbWidth;
      session.padStart = session.rtl ? padRight : padLeft;
      session.padEnd = session.rtl ? padLeft : padRight;
      session.maxTravel = Math.max(0, innerWidth - thumbWidth);
    },
    _lockSlideSession: function _lockSlideSession(event, session) {
      if (session.maxTravel <= 0) {
        this._recomputeSlideMetrics(session);
        if (session.maxTravel <= 0) return false;
      }
      session.locked = true;
      this._clearArmed();
      this._capturePointer(event.pointerId);
      this._setVisualActive(true);
      const track = this._getTrackEl();
      if (track) {
        this._disconnectResizeObserver();
        const observer = new ResizeObserver(() => {
          if (this._slideSession) {
            this._recomputeSlideMetrics(this._slideSession);
            if (this._slideSession.maxTravel <= 0) {
              this._cancelSlide(false, false);
            }
          }
        });
        observer.observe(track);
        this._resizeObserver = observer;
      }
      return true;
    },
    _updateSlide: function _updateSlide(event, session) {
      if (this._isUnavailable()) {
        this._cancelSlide(false, false);
        return;
      }
      const signedDx = session.rtl ? session.startX - event.clientX : event.clientX - session.startX;
      const absDx = Math.abs(signedDx);
      const absDy = Math.abs(event.clientY - session.startY);
      if (!session.locked) {
        if (signedDx > SLIDE_DEADZONE_PX && absDx > absDy * SLIDE_AXIS_RATIO) {
          if (!this._lockSlideSession(event, session)) {
            this._cancelSlide(false, false);
            return;
          }
        } else if (absDy > SLIDE_DEADZONE_PX && absDy > absDx || signedDx < -SLIDE_DEADZONE_PX || Math.hypot(absDx, absDy) > SLIDE_DEADZONE_PX * 2) {
          this._cancelSlide(false, false);
          return;
        } else {
          return;
        }
      }
      const offset = Math.max(0, Math.min(session.maxTravel, signedDx));
      const progress = session.maxTravel > 0 ? offset / session.maxTravel : 0;
      session.progress = progress;
      this._applySlideVisuals(offset, progress, session.trackWidth, session.thumbWidth, session.padStart, session.padEnd);
    },
    _finishSlide: function _finishSlide(event, session) {
      const wasLocked = session.locked;
      const reached = wasLocked && session.maxTravel > 0 && session.progress >= SLIDE_CONFIRM_THRESHOLD;
      this._releasePointer(event.pointerId);
      this._disconnectResizeObserver();
      this._slideSession = null;
      if (this._isUnavailable()) {
        this._resetVisuals(false);
        return;
      }
      if (!wasLocked) {
        // Single non-drag tap in Slide mode: WCAG 2.2 SC 2.5.7 two-step Arm -> Confirm fallback.
        this._handleTwoStepTrigger("tap");
        return;
      }
      if (reached) {
        this._resetVisuals(false);
        this._commitConfirm("slide");
        return;
      }
      this._resetVisuals(true);
      announceCancelled();
    },
    _cancelSlide: function _cancelSlide(announceCancel, animate) {
      const session = this._slideSession;
      if (!session) return;
      this._releasePointer(session.pointerId);
      this._disconnectResizeObserver();
      this._slideSession = null;
      this._resetVisuals(animate && session.locked);
      if (announceCancel && session.locked) {
        announceCancelled();
      }
    },
    _startHold: function _startHold(event) {
      this._clearArmed();
      const durationMs = this.getHoldDurationMs();
      const session = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTime: globalThis.performance.now(),
        durationMs,
        rafId: 0
      };
      this._holdSession = session;
      this._capturePointer(event.pointerId);
      this._setVisualActive(true);
      const step = now => {
        if (this._holdSession !== session) return;
        if (this._isUnavailable()) {
          this._cancelHold(false, false);
          return;
        }
        const elapsed = Math.max(0, now - session.startTime);
        const progress = Math.min(1, elapsed / session.durationMs);
        this._applyHoldVisuals(progress);
        if (progress >= 1) {
          this._releasePointer(session.pointerId);
          this._holdSession = null;
          this._resetVisuals(false);
          this._commitConfirm("hold");
          return;
        }
        session.rafId = window.requestAnimationFrame(step);
      };
      session.rafId = window.requestAnimationFrame(step);
    },
    _cancelHold: function _cancelHold(announceCancel, animate) {
      const session = this._holdSession;
      if (!session) return;
      window.cancelAnimationFrame(session.rafId);
      this._releasePointer(session.pointerId);
      this._holdSession = null;
      this._resetVisuals(animate);
      if (announceCancel) {
        announceCancelled();
      }
    },
    _handleTwoStepTrigger: function _handleTwoStepTrigger(method) {
      if (this._armed) {
        this._clearArmed();
        this._commitConfirm(method);
        return;
      }
      this._arm();
    },
    _arm: function _arm() {
      this._clearConfirmTimer();
      this._armed = true;
      clearTimeout(this._armedTimer);
      this._armedTimer = setTimeout(() => {
        this._armedTimer = undefined;
        this._clearArmed();
        announceCancelled();
      }, ARMED_TIMEOUT_MS);
      this._syncArmedDom();
      announce(this._getDisplayText(true));
    },
    _clearArmed: function _clearArmed() {
      clearTimeout(this._armedTimer);
      this._armedTimer = undefined;
      if (!this._armed) return;
      this._armed = false;
      this._syncArmedDom();
    },
    _syncArmedDom: function _syncArmedDom() {
      const root = this.getDomRef();
      if (!root) return;
      const hasText = this.getText().trim().length > 0;
      const showVisualPrompt = hasText || this.getArmedText().trim().length > 0 || this.getMode() === "Slide";
      const displayText = showVisualPrompt ? this._getDisplayText() : "";
      root.classList.toggle("ui5MiscUtilConfirmAction--armed", this._armed);
      for (const suffix of ["label", "labelFill"]) {
        const textSpan = this.getDomRef(`${suffix}-text`);
        if (textSpan) textSpan.textContent = displayText;
      }
      if (!hasText) {
        const track = this._getTrackEl();
        const tooltip = this.getTooltip_AsString()?.trim() ?? "";
        if (track) {
          if (this._armed) {
            track.setAttribute("aria-label", this._getDisplayText(true));
          } else if (tooltip) {
            track.setAttribute("aria-label", tooltip);
          } else {
            track.removeAttribute("aria-label");
          }
        }
      }
    },
    _commitConfirm: function _commitConfirm(method) {
      const label = this.getText().trim() || (this.getTooltip_AsString()?.trim() ?? "");
      const announcement = label ? getBundleText("CONFIRMACTION_A11Y_CONFIRMED", `Confirmed: ${label}`, [label]) : getBundleText("CONFIRMACTION_A11Y_CONFIRMED_GENERIC", "Confirmed");
      announce(announcement);
      this._committing = true;
      try {
        this.fireConfirm({
          method
        });
      } finally {
        this._committing = false;
      }
      if (this.isDestroyed() || !this.getEnabled() || Boolean(this.getDisabledReason().trim())) {
        return;
      }
      const bySlide = method === "slide";
      if (this.getBusy()) {
        // Keep committed visuals under UI5's native BusyIndicator until setBusy(false).
        this._clearConfirmTimer();
        this._confirmed = true;
        this._confirmedBySlide = bySlide;
        this._syncConfirmedDom();
      } else {
        this._triggerConfirmPulse(bySlide);
      }
    },
    _triggerConfirmPulse: function _triggerConfirmPulse(bySlide) {
      const root = this.getDomRef();
      if (!root || prefersReducedMotion()) return;
      this._clearConfirmTimer();
      this._confirmed = true;
      this._confirmedBySlide = bySlide;
      this._syncConfirmedDom();
      this._confirmTimer = setTimeout(() => {
        this._confirmTimer = undefined;
        this._confirmed = false;
        this._confirmedBySlide = false;
        this._syncConfirmedDom();
      }, CONFIRM_PULSE_MS);
    },
    _syncConfirmedDom: function _syncConfirmedDom() {
      const root = this.getDomRef();
      if (!root) return;
      root.classList.toggle("ui5MiscUtilConfirmAction--confirmed", this._confirmed);
      root.classList.toggle("ui5MiscUtilConfirmAction--confirmed-slide", this._confirmed && this._confirmedBySlide);
    },
    _applySlideVisuals: function _applySlideVisuals(offset, progress, trackWidth, thumbWidth, padStart, padEnd) {
      const root = this.getDomRef();
      const track = this._getTrackEl();
      if (!track) return;
      const thresholdReached = progress >= SLIDE_CONFIRM_THRESHOLD;
      root?.classList.toggle("ui5MiscUtilConfirmAction--threshold", thresholdReached);
      const tailExtension = progress * (thumbWidth * 0.5 + padEnd);
      const rawFillRatio = trackWidth > 0 ? Math.min(1, (offset + thumbWidth * 0.5 + padStart + tailExtension) / trackWidth) : progress;
      const fillRatio = thresholdReached ? 1 : rawFillRatio;
      track.style.setProperty("--ui5MiscUtilConfirmAction-thumbOffset", `${offset}px`);
      track.style.setProperty("--ui5MiscUtilConfirmAction-fillRatio", `${fillRatio}`);
    },
    _applyHoldVisuals: function _applyHoldVisuals(progress) {
      const track = this._getTrackEl();
      if (!track) return;
      track.style.setProperty("--ui5MiscUtilConfirmAction-fillRatio", `${progress}`);
    },
    _setVisualActive: function _setVisualActive(active) {
      const root = this.getDomRef();
      if (!root) return;
      root.classList.toggle("ui5MiscUtilConfirmAction--active", active);
      if (active) {
        root.classList.remove("ui5MiscUtilConfirmAction--snapping");
      }
    },
    _resetVisuals: function _resetVisuals(animate) {
      const root = this.getDomRef();
      const track = this._getTrackEl();
      if (!root || !track) return;
      this._clearSnapTimer();
      const shouldAnimate = animate && !prefersReducedMotion();
      root.classList.remove("ui5MiscUtilConfirmAction--active", "ui5MiscUtilConfirmAction--threshold");
      root.classList.toggle("ui5MiscUtilConfirmAction--snapping", shouldAnimate);
      track.style.removeProperty("--ui5MiscUtilConfirmAction-thumbOffset");
      track.style.removeProperty("--ui5MiscUtilConfirmAction-fillRatio");
      if (shouldAnimate) {
        this._snapTimer = setTimeout(() => {
          this._snapTimer = undefined;
          this.getDomRef()?.classList.remove("ui5MiscUtilConfirmAction--snapping");
        }, SNAP_BACK_MS);
      }
    },
    _capturePointer: function _capturePointer(pointerId) {
      const track = this._getTrackEl();
      if (!track || typeof track.setPointerCapture !== "function") return;
      try {
        track.setPointerCapture(pointerId);
      } catch {
        // Synthetic or already-ended pointers can throw InvalidStateError.
      }
    },
    _releasePointer: function _releasePointer(pointerId) {
      const track = this._getTrackEl();
      if (!track || typeof track.releasePointerCapture !== "function") return;
      try {
        if (track.hasPointerCapture?.(pointerId)) {
          track.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if capture was already released by the browser.
      }
    },
    _abortAllInteractions: function _abortAllInteractions(withFeedback = false) {
      const hadArmed = this._armed;
      this._clearArmed();
      this._cancelSlide(withFeedback, withFeedback);
      this._cancelHold(withFeedback, withFeedback);
      if (!withFeedback) {
        this._clearSnapTimer();
        if (!this.getBusy()) {
          this._clearConfirmTimer();
        }
      }
      if (withFeedback && hadArmed) {
        announceCancelled();
      }
    },
    _clearSnapTimer: function _clearSnapTimer() {
      clearTimeout(this._snapTimer);
      this._snapTimer = undefined;
      this.getDomRef()?.classList.remove("ui5MiscUtilConfirmAction--snapping");
    },
    _clearConfirmTimer: function _clearConfirmTimer() {
      clearTimeout(this._confirmTimer);
      this._confirmTimer = undefined;
      this._confirmed = false;
      this._confirmedBySlide = false;
      this._syncConfirmedDom();
    },
    _disconnectResizeObserver: function _disconnectResizeObserver() {
      this._resizeObserver?.disconnect();
      this._resizeObserver = null;
    },
    _teardownDomListeners: function _teardownDomListeners() {
      this._listenerAbort?.abort();
      this._listenerAbort = null;
    }
  });
  EnabledPropagator.apply(ConfirmAction.prototype, [true]);
  return ConfirmAction;
});
//# sourceMappingURL=ConfirmAction-dbg.js.map
