// PICIT! — sound engine. Everyday sounds are short files (made with earshot); the eight buzzers, which
// must answer the finger at once, are synthesised live.
const FILES = { tear: 1, tap: 1, key: 0.35, join: 0.5, wrong: 1, tick: 0.9, stamp: 1.2, open: 0.8, coins: 1, suspense: 1, tikam: 0.9, win: 1, cheer: 0.6, thunk: 1, timeup: 0.7 };
const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

class Sfx {
  constructor() {
    this.ctx = null; this.master = null; this.noise = null; this.muted = false;
    try { this.muted = localStorage.getItem('picit_muted') === '1'; } catch (_) {}
  }

  // Call inside a tap. Everything before the first await runs inside the gesture (iOS/Android rule).
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
    if (!this.mediaEl) {
      // a looping silent <audio> moves iPhones into the media session, so the silent switch doesn't mute us
      const a = document.createElement('audio');
      a.src = 'assets/sfx/silence.mp3'; a.loop = true; a.preload = 'auto';
      a.setAttribute('playsinline', ''); a.setAttribute('webkit-playsinline', '');
      document.body.appendChild(a);
      this.mediaEl = a;
    }
    if (this.mediaEl.paused) { const pr = this.mediaEl.play(); if (pr && pr.catch) pr.catch(() => {}); }
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
      const makeup = this.ctx.createGain(); makeup.gain.value = 1.4;
      this.master.connect(comp).connect(makeup).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.load();
    }
    try { const b = this.ctx.createBuffer(1, 1, 22050); const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0); } catch (_) {}
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('picit_muted', m ? '1' : '0'); } catch (_) {}
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  // ---- building blocks ----
  // filtered noise burst
  nz(t, dur, { f = 3000, q = 1, type = 'bandpass', vol = 0.5, f2 = null } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.006, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }
  // oscillator note with optional glide
  tone(t, dur, { f = 440, f2 = null, type = 'sine', vol = 0.3, att = 0.005 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  load() {
    this.buf = {};
    for (const n of Object.keys(FILES)) fetch(`assets/sfx/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then((b) => { this.buf[n] = b; }).catch(() => {});
  }
  play(name, opts = {}) {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    const t = this.ctx.currentTime + 0.005 + (opts.delay || 0);
    try {
      if (this.buf[name]) {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.buf[name]; s.playbackRate.value = opts.rate || 1; g.gain.value = FILES[name] * (opts.vol ?? 1);
        s.connect(g).connect(this.master); s.start(t);
      } else if (SOUNDS[name]) SOUNDS[name](this, t, opts);
    } catch (_) {}
  }
  // a recorded buzzer: an AudioBuffer made by voice.js
  clip(buf, vol = 1) {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; g.gain.value = 1.1 * vol; s.connect(g).connect(this.master); s.start();
  }
  tone8(n, vol = 1) { this.play('b' + (((n | 0) % 8 + 8) % 8), { vol }); }
}

export const TONES = ['Honk', 'Ding', 'Boing', 'Zap', 'Quack', 'Horn', 'Siren', 'Bubbles'];
const SOUNDS = {
  b0(s, t, { vol = 1 }) { for (const f of [233, 294]) s.tone(t, 0.42, { f, f2: f * 0.97, type: 'sawtooth', vol: 0.28 * vol, att: 0.012 }); s.tone(t, 0.42, { f: 466, type: 'square', vol: 0.08 * vol }); },
  b1(s, t, { vol = 1 }) { [[1318, 0.4], [2637, 0.2], [3951, 0.1]].forEach(([f, v]) => { s.tone(t, 0.9, { f, vol: v * vol, att: 0.002 }); s.tone(t + 0.16, 1, { f: f * 1.26, vol: v * vol * 0.8, att: 0.002 }); }); },
  b2(s, t, { vol = 1 }) { for (let i = 0; i < 6; i++) s.tone(t + i * 0.085, 0.09, { f: 150 + i * 26, f2: 420 + i * 60, type: 'triangle', vol: 0.55 * vol * (1 - i * 0.13) }); },
  b3(s, t, { vol = 1 }) { for (let i = 0; i < 3; i++) s.tone(t + i * 0.12, 0.13, { f: 2600, f2: 240, type: 'square', vol: 0.2 * vol }); },
  b4(s, t, { vol = 1 }) { for (let i = 0; i < 2; i++) { s.tone(t + i * 0.21, 0.17, { f: 330, f2: 205, type: 'sawtooth', vol: 0.32 * vol, att: 0.01 }); s.nz(t + i * 0.21, 0.16, { f: 1250, f2: 850, q: 7, vol: 0.9 * vol }); } },
  b5(s, t, { vol = 1 }) { [[0, 0.12], [0.17, 0.12], [0.34, 0.5]].forEach(([d, l]) => [466, 587, 698].forEach((f) => s.tone(t + d, l, { f: f * 0.98, f2: f, type: 'sawtooth', vol: 0.17 * vol, att: 0.01 }))); },
  b6(s, t, { vol = 1 }) { for (let i = 0; i < 3; i++) { s.tone(t + i * 0.26, 0.14, { f: 640, f2: 1180, type: 'square', vol: 0.15 * vol }); s.tone(t + 0.13 + i * 0.26, 0.14, { f: 1180, f2: 640, type: 'square', vol: 0.15 * vol }); } },
  b7(s, t, { vol = 1 }) { for (let i = 0; i < 7; i++) { const f = 420 + ((i * 397) % 700); s.tone(t + i * 0.07, 0.08, { f, f2: f * 2.1, vol: 0.5 * vol }); } },
  // right answer: a till bell and coins in the drawer
  right(s, t, { vol = 1 } = {}) { [[1568, 0], [2093, 0.09], [3136, 0.18]].forEach(([f, d]) => { s.tone(t + d, 0.7, { f, vol: 0.3 * vol, att: 0.002 }); s.tone(t + d, 0.4, { f: f * 2.76, vol: 0.07 * vol, att: 0.001 }); }); s.play('coins', { delay: 0.28, vol }); },
};
export const sfx = new Sfx();

// Android vibrates; iPhone fakes a Taptic tick by toggling a hidden <input switch> (iOS 18+).
function iosTick() {
  try {
    const label = document.createElement('label');
    label.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
    const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('switch', '');
    label.appendChild(input); document.body.appendChild(label); label.click();
    setTimeout(() => label.remove(), 50);
  } catch (_) {}
}
export function vibrate(pattern) {
  const arr = Array.isArray(pattern) ? pattern : [pattern];
  let done = false;
  try { if (typeof navigator.vibrate === 'function') done = navigator.vibrate(arr); } catch (_) {}
  if (done || !IS_IOS) return;
  let t = 0;
  arr.forEach((ms, i) => {
    if (i % 2 === 0) for (let k = 0; k < Math.max(1, Math.round(ms / 110)); k++) setTimeout(iosTick, t + k * 110);
    t += ms;
  });
}
