// All sound is synthesised with Web Audio: no audio files to download.
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 4 bars x 8 eighth-notes, two variations (A then B)
const MELODY = [
  76, null, 79, null, 81, 79, 76, null,   72, null, 76, null, 74, 72, 69, null,
  69, null, 72, null, 74, null, 76, 72,   71, null, 74, null, 79, null, null, null,
  79, null, 76, null, 79, 81, 84, null,   81, null, 79, null, 76, null, 72, null,
  77, null, 76, null, 74, null, 72, null,  74, null, 71, null, 67, null, null, null,
];
const ROOTS = [48, 45, 41, 43];                 // C, Am, F, G
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];

export class Sfx {
  constructor() { this.ctx = null; this.musicOn = false; this.timer = null; this.step = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    const comp = c.createDynamicsCompressor();
    comp.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(comp);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.75; this.sfxBus.connect(this.master);
    this.musBus = c.createGain(); this.musBus.gain.value = 0; this.musBus.connect(this.master);
    const len = c.sampleRate;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  tone(f, dur, o = {}) {
    const c = this.ctx; if (!c) return;
    const t = o.at ?? c.currentTime;
    const osc = c.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.4, t + (o.att ?? 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.bus || this.sfxBus);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  noise(dur, o = {}) {
    const c = this.ctx; if (!c) return;
    const t = o.at ?? c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = o.ft || 'lowpass'; f.frequency.value = o.f || 2000;
    const g = c.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  pop(combo = 0) {
    const f = 620 * Math.pow(2, Math.min(combo, 14) / 12);
    this.tone(f, 0.14, { type: 'triangle', to: f * 1.6, vol: 0.35 });
    this.tone(f * 2, 0.09, { vol: 0.12 });
  }
  gold() {
    const n = this.now;
    [0, 4, 7, 12, 16, 19].forEach((s, i) => this.tone(880 * Math.pow(2, s / 12), 0.3, { type: 'triangle', at: n + i * 0.055, vol: 0.22 }));
  }
  combo() {
    const n = this.now;
    [0, 4, 7, 12].forEach((s, i) => this.tone(523 * Math.pow(2, s / 12), 0.16, { type: 'square', at: n + i * 0.07, vol: 0.08 }));
  }
  splat() { this.noise(0.28, { f: 900, vol: 0.5 }); this.tone(190, 0.22, { to: 70, vol: 0.3 }); }
  miss() { this.noise(0.16, { f: 450, vol: 0.35 }); this.tone(130, 0.14, { to: 60, vol: 0.18 }); }
  sting() {
    this.tone(760, 0.32, { type: 'sawtooth', to: 180, vol: 0.22 });
    this.noise(0.2, { f: 3000, ft: 'bandpass', vol: 0.25 });
  }
  kick() {
    this.tone(150, 0.22, { to: 45, vol: 0.8 });
    this.noise(0.07, { f: 3500, ft: 'highpass', vol: 0.3 });
    const n = this.now;
    [0, 5, 9].forEach((s, i) => this.tone(659 * Math.pow(2, s / 12), 0.18, { type: 'triangle', at: n + 0.12 + i * 0.07, vol: 0.18 }));
  }
  boing() { this.tone(220, 0.35, { to: 560, vol: 0.3 }); }
  bounce() { this.tone(190, 0.09, { to: 110, vol: 0.14 }); }
  tick(hi) { this.tone(hi ? 1046 : 880, 0.08, { type: 'square', vol: 0.1 }); }
  go() { this.tone(1046, 0.45, { type: 'triangle', vol: 0.3 }); this.tone(1568, 0.45, { type: 'triangle', vol: 0.18 }); }
  whistle() { this.tone(1900, 0.18, { vol: 0.2 }); this.tone(1900, 0.5, { vol: 0.2, at: this.now + 0.22, to: 1700 }); }
  fanfare() {
    const n = this.now;
    [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => this.tone(midi(m), 0.35, { type: 'triangle', at: n + i * 0.09, vol: 0.2 }));
    [72, 76, 79].forEach((m) => this.tone(midi(m), 0.9, { type: 'triangle', at: n + 0.7, vol: 0.14 }));
  }

  setMusic(on) {
    this.musicOn = on;
    const c = this.ctx; if (!c) return;
    this.musBus.gain.cancelScheduledValues(c.currentTime);
    this.musBus.gain.setTargetAtTime(on ? 0.26 : 0, c.currentTime, 0.25);
    if (on && !this.timer) {
      this.nextT = c.currentTime + 0.1; this.step = 0;
      this.timer = setInterval(() => this.schedule(), 30);
    } else if (!on && this.timer) {
      clearInterval(this.timer); this.timer = null;
    }
  }

  schedule() {
    const c = this.ctx; const spb = 60 / 112 / 2;
    while (this.nextT < c.currentTime + 0.15) {
      this.playStep(this.step, this.nextT);
      this.nextT += spb;
      this.step = (this.step + 1) % 64;
    }
  }

  playStep(s, t) {
    const bus = this.musBus;
    const bar = Math.floor(s / 8) % 4, b = s % 8;
    if (b === 0 || b === 4) {
      this.tone(midi(ROOTS[bar]), 0.32, { type: 'triangle', at: t, vol: 0.45, bus });
      this.tone(120, 0.14, { to: 50, at: t, vol: 0.35, bus });
    }
    if (b === 6) this.tone(midi(ROOTS[bar] + 7), 0.22, { type: 'triangle', at: t, vol: 0.32, bus });
    if (b === 2 || b === 6) CHORDS[bar].forEach((m) => this.tone(midi(m), 0.22, { at: t, vol: 0.09, bus }));
    if (b % 2 === 1) this.noise(0.04, { f: 7000, ft: 'highpass', at: t, vol: 0.06, bus });
    const m = MELODY[s];
    if (m) {
      this.tone(midi(m), 0.38, { at: t, vol: 0.3, bus });
      this.tone(midi(m) * 4, 0.12, { at: t, vol: 0.05, bus });
    }
  }
}
