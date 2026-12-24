// PICIT! — record your own buzzer. The clip is cut to the loud part and stored as 8-bit mu-law at 16 kHz,
// a plain format every phone can play (iPhone and Android can't read each other's recordings).
const RATE = 16000, MAX = 1.6;
export const REC_MS = 2200;

const enc = (x) => { const s = x < 0 ? 0 : 128, y = Math.min(1, Math.abs(x)); return s | Math.round((Math.log(1 + 255 * y) / Math.log(256)) * 127); };
const dec = (b) => { const y = ((b & 127) / 127), v = (Math.pow(256, y) - 1) / 255; return b & 128 ? v : -v; };

// Float32 samples -> trimmed, levelled base64. Returns null when there is nothing to hear.
export function pack(x, rate) {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  if (peak < 0.02) return null;
  const gate = peak * 0.12;
  let a = 0, b = x.length - 1;
  while (a < b && Math.abs(x[a]) < gate) a++;
  while (b > a && Math.abs(x[b]) < gate) b--;
  a = Math.max(0, a - Math.round(rate * 0.015)); b = Math.min(x.length, b + Math.round(rate * 0.08), a + Math.round(rate * MAX));
  const step = rate / RATE, n = Math.floor((b - a) / step);
  if (n < RATE * 0.06) return null;
  const fade = RATE * 0.03;
  let out = '';
  for (let i = 0; i < n; i++) { // average the samples in between, so high notes don't turn into noise
    const p = a + i * step, q = Math.max(p + 1, p + step);
    let sum = 0, k = 0;
    for (let j = Math.floor(p); j < q && j < x.length; j++) { sum += x[j]; k++; }
    out += String.fromCharCode(enc((sum / k / peak) * 0.95 * Math.min(1, (n - i) / fade)));
  }
  return btoa(out);
}
export function unpack(b64, ctx) {
  const s = atob(b64), buf = ctx.createBuffer(1, s.length, RATE), d = buf.getChannelData(0);
  for (let i = 0; i < s.length; i++) d[i] = dec(s.charCodeAt(i));
  return buf;
}
export const validClip = (s) => typeof s === 'string' && s.length < 36000 && /^[\w+/]+=*$/.test(s);

const session = (t) => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
export async function record(ctx, onLevel = () => {}, onStart = () => {}) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('unsupported');
  session('play-and-record'); // iPhone: the media session blocks the microphone
  let stream, timer;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    const rec = new MediaRecorder(stream), parts = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(), lv = new Float32Array(512);
    an.fftSize = 512; src.connect(an);
    timer = setInterval(() => { an.getFloatTimeDomainData(lv); onLevel(Math.min(1, Math.max(...lv.map(Math.abs)) * 1.6)); }, 50);
    const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = no; });
    rec.start(); onStart();
    setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, REC_MS);
    await done;
    src.disconnect();
    const raw = await new Blob(parts, { type: rec.mimeType }).arrayBuffer();
    const buf = await new Promise((ok, no) => { ctx.decodeAudioData(raw, ok, no)?.catch?.(() => {}); });
    return pack(buf.getChannelData(0), buf.sampleRate);
  } finally {
    clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); session('playback');
  }
}
