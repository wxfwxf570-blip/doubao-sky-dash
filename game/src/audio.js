// audio.js — every sound is synthesised with WebAudio, no audio files:
// a puttering propeller engine, wind that rises with speed, a happy chime
// for rings, 豆包's giggle, and a soft thump for a rough arrival.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  // Browsers only let audio start after a user gesture.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.startEngine();
    this.startWind();
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    const putter = ctx.createOscillator();
    putter.type = 'square';
    putter.frequency.value = 11;
    const putterGain = ctx.createGain();
    putterGain.gain.value = 0.35;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    putter.connect(putterGain);
    putterGain.connect(this.engineGain.gain);
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    putter.start();
  }

  startWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.master);
    src.start();
  }

  // Called every frame while flying: throttle drives the engine note,
  // airspeed drives the wind.
  update(throttle, speedKnots, flying) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const engine = flying ? 0.05 + throttle * 0.075 : 0;
    this.engineGain.gain.setTargetAtTime(engine, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(52 + throttle * 58, t, 0.12);
    const wind = flying ? Math.min(0.16, speedKnots / 900) : 0;
    this.windGain.gain.setTargetAtTime(wind, t, 0.2);
  }

  tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  ringChime(combo) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 10));
    this.tone(base, 0.32, 'sine', 0.2);
    this.tone(base * 1.5, 0.42, 'sine', 0.16, null, 0.07);
    this.giggle();
  }

  giggle() {
    // 豆包's signature laugh: three quick rising chirps.
    for (let i = 0; i < 3; i++) {
      this.tone(880 + i * 160, 0.11, 'triangle', 0.1, 1240 + i * 180, i * 0.1);
    }
  }

  missBuzz() {
    this.tone(196, 0.28, 'square', 0.07, 147);
  }

  thump() {
    this.tone(72, 0.5, 'sine', 0.4, 38);
    this.tone(140, 0.22, 'triangle', 0.2, 70);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.5, 'triangle', 0.2, null, i * 0.14));
    this.giggle();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }
}
