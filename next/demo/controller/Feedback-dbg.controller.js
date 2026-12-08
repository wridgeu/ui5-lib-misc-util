sap.ui.define(["sap/ui/model/json/JSONModel", "ui5/misc/util/feedback/AudioFeedback", "./BaseController"], function (JSONModel, __AudioFeedback, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const AudioFeedback = _interopRequireDefault(__AudioFeedback);
  const FeedbackProfile = __AudioFeedback["FeedbackProfile"];
  const BaseController = _interopRequireDefault(__BaseController);
  const LONG_TEST_DURATION_MS = 5000;
  const STATUS_RESYNC_DELAY_MS = 100;
  const LONG_TEST_FREQUENCIES = [523.25, 659.25, 783.99, 659.25];
  const LONG_TEST_STEPS = Array.from({
    length: 10
  }, (_, index) => ({
    frequency: LONG_TEST_FREQUENCIES[index % LONG_TEST_FREQUENCIES.length],
    duration: 380,
    type: "triangle",
    delay: index * 500,
    gain: 0.35
  }));

  /**
   * @namespace demo.util.app.controller
   */
  const Feedback = BaseController.extend("demo.util.app.controller.Feedback", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this._timers = new Set();
      this._sandboxAudio = null;
      this._sandboxCtxAbort = null;
      this._longTestTimer = null;
      this._routeActive = true;
    },
    onInit: function _onInit() {
      const audioFeedback = this.getAudioFeedback();
      const model = new JSONModel({
        supported: audioFeedback.isSupported(),
        unlocked: audioFeedback.isUnlocked(),
        muted: audioFeedback.isMuted(),
        volumePercent: Math.round(audioFeedback.getVolume() * 100),
        longTestActive: false,
        customFreq: 740,
        customDuration: 120,
        customWaveform: "triangle",
        customGain: 0.4,
        eventLog: ""
      });
      this.getView().setModel(model, "playground");
      this.getRouter()?.attachRouteMatched(this.onRouteMatched, this);
    },
    onExit: function _onExit() {
      this._routeActive = false;
      this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
      this.clearLongTestIndicator();
      this.clearPendingTimers();
      this.destroySandboxAudio();
    },
    onRouteMatched: function _onRouteMatched(event) {
      if (event.getParameter("name") === "feedback") {
        this._routeActive = true;
        this.syncStatus();
        return;
      }
      this._routeActive = false;
      this.clearLongTestIndicator();
      this.clearPendingTimers();
      this.getAudioFeedback().stop();
      this.destroySandboxAudio();
    },
    isViewActive: function _isViewActive() {
      return this._routeActive && this.getView()?.isDestroyed() === false;
    },
    getAudioFeedback: function _getAudioFeedback() {
      return this._sandboxAudio ?? this.getOwnerComponent().getAudioFeedback();
    },
    playground: function _playground() {
      if (this.getView()?.isDestroyed() !== false) {
        return undefined;
      }
      return this.getView()?.getModel("playground");
    },
    clearPendingTimers: function _clearPendingTimers() {
      for (const id of this._timers) {
        window.clearTimeout(id);
      }
      this._timers.clear();
    },
    destroySandboxAudio: function _destroySandboxAudio() {
      this._sandboxCtxAbort?.abort();
      this._sandboxCtxAbort = null;
      this._sandboxAudio?.destroy();
      this._sandboxAudio = null;
    },
    clearLongTestIndicator: function _clearLongTestIndicator() {
      if (this._longTestTimer !== null) {
        window.clearTimeout(this._longTestTimer);
        this._longTestTimer = null;
      }
      this.playground()?.setProperty("/longTestActive", false);
    },
    syncStatus: function _syncStatus() {
      if (!this.isViewActive()) {
        return;
      }
      const model = this.playground();
      if (!model) {
        return;
      }
      const audioFeedback = this.getAudioFeedback();
      model.setProperty("/supported", audioFeedback.isSupported());
      model.setProperty("/unlocked", audioFeedback.isUnlocked());
      model.setProperty("/muted", audioFeedback.isMuted());
      model.setProperty("/volumePercent", Math.round(audioFeedback.getVolume() * 100));
    },
    syncStatusAfterPlay: function _syncStatusAfterPlay(scheduled) {
      this.syncStatus();
      if (scheduled && !this.getAudioFeedback().isUnlocked()) {
        const timerId = window.setTimeout(() => {
          this._timers.delete(timerId);
          this.syncStatus();
        }, STATUS_RESYNC_DELAY_MS);
        this._timers.add(timerId);
      }
    },
    createObservedAudioContext: function _createObservedAudioContext() {
      const Ctor = window.AudioContext ?? window.webkitAudioContext ?? null;
      if (!Ctor) {
        return null;
      }
      try {
        const ctx = new Ctor();
        if (typeof ctx.addEventListener === "function") {
          this._sandboxCtxAbort?.abort();
          const controller = new AbortController();
          this._sandboxCtxAbort = controller;
          ctx.addEventListener("statechange", () => {
            this.syncStatus();
          }, {
            signal: controller.signal
          });
        }
        return ctx;
      } catch {
        return null;
      }
    },
    onUnlock: async function _onUnlock() {
      const audioFeedback = this.getAudioFeedback();
      const wasUnlocked = audioFeedback.isUnlocked();
      const unlocked = await audioFeedback.unlock();
      if (!this.isViewActive()) {
        return;
      }
      if (!wasUnlocked) {
        this.clearLongTestIndicator();
      }
      this.syncStatus();
      this.logEvent(`unlock() -> ${unlocked ? "running" : "suspended"}`);
    },
    onSimulateSuspended: function _onSimulateSuspended() {
      this.clearLongTestIndicator();
      const current = this.getAudioFeedback();
      const muted = current.isMuted();
      const volume = current.getVolume();
      current.stop();
      this.destroySandboxAudio();
      this._sandboxAudio = new AudioFeedback({
        autoUnlock: false,
        muted,
        volume,
        createAudioContext: () => this.createObservedAudioContext()
      });
      this.syncStatus();
      this.logEvent('simulated suspended AudioFeedback (autoUnlock: false) -> click "Unlock Audio" to resume');
    },
    onToggleMute: function _onToggleMute() {
      const muted = Boolean(this.playground()?.getProperty("/muted"));
      this.getAudioFeedback().setMuted(muted);
      this.logEvent(`setMuted(${String(muted)})`);
    },
    onVolumeChange: function _onVolumeChange(event) {
      const percent = event.getParameter("value") ?? 70;
      const volume = Math.round(percent) / 100;
      this.getAudioFeedback().setVolume(volume);
      this.logEvent(`setVolume(${volume.toFixed(2)})`);
    },
    onPlayLongTest: function _onPlayLongTest() {
      const scheduled = this.getAudioFeedback().play(LONG_TEST_STEPS);
      this.syncStatusAfterPlay(scheduled);
      if (scheduled) {
        this.clearLongTestIndicator();
        this.playground()?.setProperty("/longTestActive", true);
        this._longTestTimer = window.setTimeout(() => {
          this._longTestTimer = null;
          this.playground()?.setProperty("/longTestActive", false);
        }, LONG_TEST_DURATION_MS);
      }
      this.logEvent(`play(longTest 5s) -> ${String(scheduled)}`);
    },
    onStop: function _onStop() {
      this.clearLongTestIndicator();
      this.getAudioFeedback().stop();
      this.logEvent("stop()");
    },
    onPlayProfile: function _onPlayProfile(event) {
      const profile = event.getSource().data("profile");
      const scheduled = this.getAudioFeedback().play(profile);
      if (scheduled) {
        this.clearLongTestIndicator();
      }
      this.syncStatusAfterPlay(scheduled);
      this.logEvent(`play("${profile}") -> ${String(scheduled)}`);
    },
    onSimulateRapidScan: function _onSimulateRapidScan() {
      const audioFeedback = this.getAudioFeedback();
      const first = audioFeedback.play(FeedbackProfile.Success);
      if (first) {
        this.clearLongTestIndicator();
      }
      this.syncStatusAfterPlay(first);
      this.logEvent(`rapid scan: play("success") -> ${String(first)}`);
      const timerId = window.setTimeout(() => {
        this._timers.delete(timerId);
        if (!this.isViewActive()) {
          return;
        }
        const second = audioFeedback.play(FeedbackProfile.Error);
        if (second) {
          this.clearLongTestIndicator();
        }
        this.syncStatusAfterPlay(second);
        this.logEvent(`rapid scan (+40ms): play("error") -> ${String(second)} (preempted)`);
      }, 40);
      this._timers.add(timerId);
    },
    onPlayCustomTone: function _onPlayCustomTone() {
      const model = this.playground();
      if (!model) {
        return;
      }
      const steps = [{
        frequency: Number(model.getProperty("/customFreq")),
        duration: Number(model.getProperty("/customDuration")),
        type: model.getProperty("/customWaveform"),
        gain: Number(model.getProperty("/customGain"))
      }];
      const audioFeedback = this.getAudioFeedback();
      audioFeedback.registerProfile("customTone", steps);
      const scheduled = audioFeedback.play("customTone");
      if (scheduled) {
        this.clearLongTestIndicator();
      }
      this.syncStatusAfterPlay(scheduled);
      this.logEvent(`play("customTone": ${steps[0].frequency}Hz ${steps[0].type} ${steps[0].duration}ms) -> ${String(scheduled)}`);
    },
    onDecodeAndPlayWav: async function _onDecodeAndPlayWav() {
      const audioFeedback = this.getAudioFeedback();
      const url = sap.ui.require.toUrl("demo/util/app/sounds/sample-chime.wav");
      let arrayBuffer;
      try {
        const response = await window.fetch(url);
        if (!this.isViewActive()) {
          return;
        }
        if (!response.ok) {
          this.logEvent(`fetch("${url}") failed (${response.status})`);
          return;
        }
        arrayBuffer = await response.arrayBuffer();
      } catch (err) {
        if (this.isViewActive()) {
          this.logEvent(`fetch("${url}") error: ${String(err)}`);
        }
        return;
      }
      const buffer = await audioFeedback.decodeAudioData(arrayBuffer);
      if (!this.isViewActive()) {
        return;
      }
      if (!buffer) {
        this.logEvent("decodeAudioData() -> null (unavailable or decode failed)");
        return;
      }
      audioFeedback.registerProfile("customWav", buffer);
      const scheduled = audioFeedback.play("customWav");
      if (scheduled) {
        this.clearLongTestIndicator();
      }
      this.syncStatusAfterPlay(scheduled);
      this.logEvent(`play("customWav": AudioBuffer ${buffer.duration.toFixed(2)}s) -> ${String(scheduled)}`);
    }
  });
  return Feedback;
});
//# sourceMappingURL=Feedback-dbg.controller.js.map
