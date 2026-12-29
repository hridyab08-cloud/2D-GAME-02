/**
 * Zero-asset Web Audio API sound engine for G1521 - Bonsai Tachometer.
 * Generates atmospheric pentatonic background ambience and procedural SFX
 * with safe browser autoplay unlocking, mute toggle, and master volume control.
 */

export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.bgmInterval = null;
    this.muted = false;
    this.volume = 0.45;
    this.lastWarningTime = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(this.ctx.destination);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.18;
    this.bgmGain.connect(this.masterGain);

    this._startAmbience();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, Number(value)));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  _startAmbience() {
    if (this.bgmInterval) return;
    // Soft Japanese pentatonic chime progression (Hz)
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    let step = 0;

    this.bgmInterval = window.setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const freq = notes[step % notes.length];
      step = (step + (step % 2 === 0 ? 1 : 2)) % notes.length;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 2.5);
    }, 2600);
  }

  _tone({ freq = 440, endFreq = null, duration = 0.12, type = 'sine', gainPeak = 0.2 }) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playButton() {
    this._tone({ freq: 340, endFreq: 260, duration: 0.07, type: 'triangle', gainPeak: 0.16 });
  }

  playControl() {
    this._tone({ freq: 480, endFreq: 390, duration: 0.09, type: 'triangle', gainPeak: 0.18 });
  }

  playPrune() {
    this._tone({ freq: 620, endFreq: 220, duration: 0.14, type: 'sawtooth', gainPeak: 0.09 });
  }

  playExactMatch() {
    this._tone({ freq: 523.25, duration: 0.18, type: 'sine', gainPeak: 0.24 });
    window.setTimeout(() => this._tone({ freq: 659.25, duration: 0.22, type: 'sine', gainPeak: 0.22 }), 90);
    window.setTimeout(() => this._tone({ freq: 783.99, duration: 0.28, type: 'sine', gainPeak: 0.2 }), 180);
  }

  playWarning(level) {
    const now = performance.now();
    const cooldown = level === 'redline' ? 420 : 900;
    if (now - this.lastWarningTime < cooldown) return;
    this.lastWarningTime = now;
    this._tone({
      freq: level === 'redline' ? 680 : 420,
      endFreq: level === 'redline' ? 520 : 380,
      duration: 0.12,
      type: 'square',
      gainPeak: level === 'redline' ? 0.08 : 0.05,
    });
  }

  playVictory() {
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      window.setTimeout(() => this._tone({ freq: f, duration: 0.32, type: 'sine', gainPeak: 0.22 }), i * 110);
    });
  }

  playFailure() {
    [293.66, 220.0, 164.81].forEach((f, i) => {
      window.setTimeout(() => this._tone({ freq: f, duration: 0.3, type: 'triangle', gainPeak: 0.22 }), i * 130);
    });
  }

  dispose() {
    if (this.bgmInterval) {
      window.clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
