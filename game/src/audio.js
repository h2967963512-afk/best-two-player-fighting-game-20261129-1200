// Rooftop Rumble — audio.js: every sound is synthesized with WebAudio,
// no audio files and no network. Created lazily on the first user gesture
// (browsers block audio before one) and silent in headless captures.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // A short burst of filtered noise: the body of every impact.
  noiseBurst({ at = 0, dur = 0.08, freq = 800, gain = 0.5, type = 'lowpass' } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  // A pitched blip with a falling envelope: thuds, bells, zaps.
  tone({ at = 0, from = 220, to = 110, dur = 0.12, gain = 0.4, type = 'sine' } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  punch() { this.noiseBurst({ dur: 0.07, freq: 900, gain: 0.6 }); this.tone({ from: 180, to: 70, dur: 0.09, gain: 0.5, type: 'triangle' }); }
  kick() { this.noiseBurst({ dur: 0.1, freq: 500, gain: 0.7 }); this.tone({ from: 140, to: 50, dur: 0.14, gain: 0.6, type: 'triangle' }); }
  block() { this.tone({ from: 1200, to: 900, dur: 0.05, gain: 0.25, type: 'square' }); this.noiseBurst({ dur: 0.04, freq: 3200, gain: 0.2, type: 'highpass' }); }
  whiff() { this.noiseBurst({ dur: 0.09, freq: 1400, gain: 0.14, type: 'bandpass' }); }
  jump() { this.noiseBurst({ dur: 0.14, freq: 700, gain: 0.12, type: 'bandpass' }); }
  special() {
    this.tone({ from: 200, to: 1400, dur: 0.22, gain: 0.3, type: 'sawtooth' });
    this.noiseBurst({ at: 0.05, dur: 0.18, freq: 2400, gain: 0.5, type: 'bandpass' });
    this.tone({ at: 0.05, from: 120, to: 40, dur: 0.2, gain: 0.6, type: 'triangle' });
  }
  ko() {
    this.tone({ from: 90, to: 30, dur: 0.5, gain: 0.8, type: 'sine' });
    this.noiseBurst({ dur: 0.4, freq: 300, gain: 0.8 });
    this.tone({ at: 0.1, from: 1600, to: 200, dur: 0.4, gain: 0.2, type: 'sawtooth' });
  }
  bell() { this.tone({ from: 880, to: 870, dur: 0.5, gain: 0.35 }); this.tone({ at: 0.02, from: 1320, to: 1310, dur: 0.4, gain: 0.2 }); }
  select() { this.tone({ from: 520, to: 780, dur: 0.07, gain: 0.25, type: 'square' }); }
  lock() { this.tone({ from: 660, to: 660, dur: 0.08, gain: 0.3, type: 'square' }); this.tone({ at: 0.08, from: 990, to: 990, dur: 0.12, gain: 0.3, type: 'square' }); }
  cheer() {
    this.noiseBurst({ dur: 0.7, freq: 1800, gain: 0.18, type: 'bandpass' });
    this.tone({ from: 523, to: 523, dur: 0.15, gain: 0.15, type: 'triangle' });
    this.tone({ at: 0.12, from: 659, to: 659, dur: 0.15, gain: 0.15, type: 'triangle' });
    this.tone({ at: 0.24, from: 784, to: 784, dur: 0.3, gain: 0.18, type: 'triangle' });
  }
}
