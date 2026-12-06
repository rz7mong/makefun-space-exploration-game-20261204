// Lumen Drift — audio WebAudio sintesis, tanpa file audio.
// Desis thrust, blip pickup, chime docking, alarm fuel rendah,
// fanfare menang, dan drone kalah — semuanya osilator + noise.

export function createAudioEngine() {
  const engine = {
    context: null,
    masterGain: null,
    thrustNoise: null,
    thrustGain: null,
    thrustFilter: null,
    lastAlarmAt: -10,

    /** AudioContext dibuat/dilanjutkan dari gestur pengguna pertama. */
    resume() {
      try {
        if (!this.context) {
          const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;
          if (!AudioContextClass) return;
          this.context = new AudioContextClass();
          this.masterGain = this.context.createGain();
          this.masterGain.gain.value = 0.45;
          this.masterGain.connect(this.context.destination);
        }
        if (this.context.state === 'suspended') {
          void this.context.resume();
        }
      } catch (error) {
        // Audio bersifat hiasan: game tetap jalan tanpa suara.
        this.context = null;
      }
    },

    getState() {
      if (!this.context) return 'unavailable';
      return this.context.state;
    },

    /** Desis mesin: noise loop yang menyala/mati mengikuti thrust. */
    setThrustActive(active) {
      if (!this.context || !this.masterGain) return;
      try {
        if (active && !this.thrustNoise) {
          const buffer = this.context.createBuffer(
            1,
            this.context.sampleRate,
            this.context.sampleRate,
          );
          const data = buffer.getChannelData(0);
          for (let i = 0; i < data.length; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          this.thrustNoise = this.context.createBufferSource();
          this.thrustNoise.buffer = buffer;
          this.thrustNoise.loop = true;
          this.thrustFilter = this.context.createBiquadFilter();
          this.thrustFilter.type = 'bandpass';
          this.thrustFilter.frequency.value = 320;
          this.thrustFilter.Q.value = 0.8;
          this.thrustGain = this.context.createGain();
          this.thrustGain.gain.value = 0.0;
          this.thrustNoise.connect(this.thrustFilter);
          this.thrustFilter.connect(this.thrustGain);
          this.thrustGain.connect(this.masterGain);
          this.thrustNoise.start();
          this.thrustGain.gain.linearRampToValueAtTime(
            0.16,
            this.context.currentTime + 0.08,
          );
        } else if (!active && this.thrustNoise) {
          const noise = this.thrustNoise;
          const gain = this.thrustGain;
          gain.gain.linearRampToValueAtTime(0, this.context.currentTime + 0.12);
          window.setTimeout(() => {
            try {
              noise.stop();
            } catch (error) {
              /* sudah berhenti */
            }
          }, 200);
          this.thrustNoise = null;
          this.thrustGain = null;
          this.thrustFilter = null;
        }
      } catch (error) {
        this.thrustNoise = null;
      }
    },

    /** Satu nada pendek (osilator + envelope). */
    playTone(frequency, durationSeconds, type, volume, whenSeconds = 0) {
      if (!this.context || !this.masterGain) return;
      try {
        const start = this.context.currentTime + whenSeconds;
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + durationSeconds);
        oscillator.connect(gain);
        gain.connect(this.masterGain);
        oscillator.start(start);
        oscillator.stop(start + durationSeconds + 0.05);
      } catch (error) {
        /* abaikan */
      }
    },

    /** Blip emas saat relik ditemukan: dua nada naik. */
    playPickupRelic() {
      this.playTone(880, 0.16, 'sine', 0.5);
      this.playTone(1318, 0.3, 'sine', 0.5, 0.1);
      this.playTone(1760, 0.4, 'sine', 0.3, 0.2);
    },

    /** Blip logam saat salvage berhasil. */
    playSalvage() {
      this.playTone(520, 0.12, 'triangle', 0.45);
      this.playTone(780, 0.2, 'triangle', 0.4, 0.08);
    },

    /** Chime tiga nada saat docking. */
    playDockChime() {
      this.playTone(523, 0.25, 'sine', 0.45);
      this.playTone(659, 0.25, 'sine', 0.45, 0.12);
      this.playTone(784, 0.45, 'sine', 0.45, 0.24);
    },

    /** Bunyi benturan rendah saat menabrak asteroid/planet. */
    playCollisionThud() {
      this.playTone(70, 0.25, 'sine', 0.7);
      this.playTone(140, 0.12, 'square', 0.15);
    },

    /** Alarm fuel rendah: bip pendek, dibatasi sekali per detik. */
    playLowFuelAlarm(missionTimeSeconds) {
      if (missionTimeSeconds - this.lastAlarmAt < 1) return;
      this.lastAlarmAt = missionTimeSeconds;
      this.playTone(1046, 0.1, 'square', 0.18);
      this.playTone(1046, 0.1, 'square', 0.18, 0.16);
    },

    /** Fanfare menang: tangga nada naik. */
    playWinFanfare() {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((frequency, index) => {
        this.playTone(frequency, 0.5, 'sine', 0.45, index * 0.14);
      });
      this.playTone(1568, 0.9, 'sine', 0.35, notes.length * 0.14);
    },

    /** Drone kalah: nada rendah yang memudar. */
    playLoseDrone() {
      this.playTone(110, 2.2, 'sawtooth', 0.3);
      this.playTone(55, 2.6, 'sine', 0.4, 0.1);
    },

    /** Klik tombol antarmuka. */
    playClick() {
      this.playTone(660, 0.07, 'sine', 0.3);
    },
  };
  return engine;
}
