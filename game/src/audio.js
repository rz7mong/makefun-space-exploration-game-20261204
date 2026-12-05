// audio.js — WebAudio synthesis only for Lumen Drift. No audio files.
// AudioContext is created/resumed only after the first user interaction
// (ENTER), so the browser never blocks it. All sounds are oscillators and
// filtered noise, built fresh per call — nothing to load, nothing to fail.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.thrustGain = null;
    this.thrustSource = null;
    this.thrustFilter = null;
    this.lastAlarmAt = 0;
    this.muted = false;
  }

  /** ensureAudioContext creates the context on first user gesture. */
  ensureAudioContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startThrustLoop();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === 'running';
  }

  get running() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** startThrustLoop: looping brown-noise hiss, gain 0 until thrusting. */
  startThrustLoop() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    this.thrustSource = this.ctx.createBufferSource();
    this.thrustSource.buffer = buffer;
    this.thrustSource.loop = true;
    this.thrustFilter = this.ctx.createBiquadFilter();
    this.thrustFilter.type = 'lowpass';
    this.thrustFilter.frequency.value = 420;
    this.thrustGain = this.ctx.createGain();
    this.thrustGain.gain.value = 0;
    this.thrustSource.connect(this.thrustFilter);
    this.thrustFilter.connect(this.thrustGain);
    this.thrustGain.connect(this.master);
    this.thrustSource.start();
  }

  /** setThrust fades the engine hiss in/out with the throttle. */
  setThrust(on) {
    if (!this.ctx || !this.thrustGain) return;
    const target = on && !this.muted ? 0.14 : 0;
    this.thrustGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  /** tone: one oscillator blip with an exponential decay envelope. */
  tone(freq, duration, type, volume, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    gain.gain.setValueAtTime(volume || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** pickupBlip: bright two-note chime when a relic is collected. */
  pickupBlip() {
    this.tone(880, 0.14, 'sine', 0.28, 1320);
    setTimeout(() => this.tone(1320, 0.22, 'sine', 0.22, 1760), 90);
  }

  /** discoveryBlip: soft ping when a new body is discovered. */
  discoveryBlip() {
    this.tone(660, 0.18, 'triangle', 0.16, 990);
  }

  /** dockingChime: warm three-note welcome at a station. */
  dockingChime() {
    this.tone(523, 0.16, 'sine', 0.22);
    setTimeout(() => this.tone(659, 0.16, 'sine', 0.22), 120);
    setTimeout(() => this.tone(784, 0.3, 'sine', 0.24), 240);
  }

  /** collisionThud: low thump when an asteroid hits the hull. */
  collisionThud() {
    this.tone(90, 0.25, 'square', 0.3, 55);
  }

  /** lowFuelAlarm: short square beep, throttled to at most one per 2.5 s. */
  lowFuelAlarm() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastAlarmAt < 2500) return;
    this.lastAlarmAt = now;
    this.tone(220, 0.12, 'square', 0.12);
    setTimeout(() => this.tone(220, 0.12, 'square', 0.12), 160);
  }

  /** winFanfare: rising arpeggio for the victory screen. */
  winFanfare() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.4, 'sine', 0.24), i * 140);
    });
  }

  /** loseDrone: slow descending drone for the game-over screen. */
  loseDrone() {
    this.tone(220, 1.1, 'sawtooth', 0.14, 110);
    setTimeout(() => this.tone(165, 1.2, 'sawtooth', 0.12, 82), 300);
  }
}
