sap.ui.define(["sap/ui/model/json/JSONModel", "ui5/misc/util/feedback/AudioFeedback", "./BaseController"], function (JSONModel, __ui5_misc_util_feedback_AudioFeedback, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const FeedbackProfile = __ui5_misc_util_feedback_AudioFeedback["FeedbackProfile"];
  const BaseController = _interopRequireDefault(__BaseController);
  /**
   * @namespace demo.util.app.controller
   */
  const Feedback = BaseController.extend("demo.util.app.controller.Feedback", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this._timers = new Set();
    },
    onInit: function _onInit() {
      const audioFeedback = this.getAudioFeedback();
      const model = new JSONModel({
        supported: audioFeedback.isSupported(),
        unlocked: audioFeedback.isUnlocked(),
        muted: audioFeedback.isMuted(),
        volumePercent: Math.round(audioFeedback.getVolume() * 100),
        customFreq: 740,
        customDuration: 120,
        customWaveform: "triangle",
        customGain: 0.4,
        eventLog: ""
      });
      this.getView().setModel(model, "playground");
      this.getRouter()?.getRoute("feedback")?.attachPatternMatched(this.syncStatus, this);
    },
    onExit: function _onExit() {
      this.getRouter()?.getRoute("feedback")?.detachPatternMatched(this.syncStatus, this);
      for (const id of this._timers) {
        window.clearTimeout(id);
      }
      this._timers.clear();
    },
    isViewActive: function _isViewActive() {
      return this.getView()?.isDestroyed() === false;
    },
    getAudioFeedback: function _getAudioFeedback() {
      return this.getOwnerComponent().getAudioFeedback();
    },
    playground: function _playground() {
      if (!this.isViewActive()) {
        return undefined;
      }
      return this.getView()?.getModel("playground");
    },
    syncStatus: function _syncStatus() {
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
    onUnlock: async function _onUnlock() {
      const unlocked = await this.getAudioFeedback().unlock();
      if (!this.isViewActive()) {
        return;
      }
      this.syncStatus();
      this.logEvent(`unlock() -> ${unlocked ? "running" : "suspended"}`);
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
    onStop: function _onStop() {
      this.getAudioFeedback().stop();
      this.logEvent("stop()");
    },
    onPlayProfile: function _onPlayProfile(event) {
      const profile = event.getSource().data("profile");
      const scheduled = this.getAudioFeedback().play(profile);
      this.syncStatus();
      this.logEvent(`play("${profile}") -> ${String(scheduled)}`);
    },
    onSimulateRapidScan: function _onSimulateRapidScan() {
      const audioFeedback = this.getAudioFeedback();
      const first = audioFeedback.play(FeedbackProfile.Success);
      this.syncStatus();
      this.logEvent(`rapid scan: play("success") -> ${String(first)}`);
      const timerId = window.setTimeout(() => {
        this._timers.delete(timerId);
        if (!this.isViewActive()) {
          return;
        }
        const second = audioFeedback.play(FeedbackProfile.Error);
        this.syncStatus();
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
      this.syncStatus();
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
      this.syncStatus();
      this.logEvent(`play("customWav": AudioBuffer ${buffer.duration.toFixed(2)}s) -> ${String(scheduled)}`);
    }
  });
  return Feedback;
});
//# sourceMappingURL=Feedback-dbg.controller.js.map
