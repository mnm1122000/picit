// LAJU! — app: networking, clock matching, host loop and screens. Rules live in engine.js, questions in questions.js.
import { Game, MODES, CLOCKS, ANSWERS, GOALS, TEAMS_N, TEAM_COLOURS, TEAM_NAME_MAX, MAX_PLAYERS, CATS_NEEDED } from './engine.js?v=5';
import { CATS, GROUPS, catById } from './questions.js?v=5';
import { NOTES } from './notes.js?v=5';
import { record, unpack, validClip, REC_MS } from './voice.js?v=5';
import * as net from './net.js?v=5';
import { sfx, vibrate, TONES } from './sfx.js?v=5';
import { openCrop } from './crop.js?v=5';
import { think } from './bots.js?v=5';

// ======================================================================
// utils
// ======================================================================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const params = new URLSearchParams(location.search);
const DEV = params.has('dev');
const SLOT = params.get('slot') ? '_' + params.get('slot') : '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const genCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_ALPHA[b % CODE_ALPHA.length]).join('');
const store = {
  get(k, d = null) { try { const v = localStorage.getItem('picit_' + k + SLOT); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem('picit_' + k + SLOT, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem('picit_' + k + SLOT); } catch (_) {} },
};
const AV = ['#e4261c', '#1f6fd6', '#0c8a5b', '#5f7f0a', '#e0488a', '#e8730c', '#0b8fa3', '#7a4a21'];
const TEAMS = ['#e4261c', '#1f6fd6', '#0c8a5b', '#d95f00']; // red, blue, green, orange (purple would vanish on the stage)
const ICO = {
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M5 18l5-5 3 3 2-2 4 4"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v7h14v-7"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 16V5a1 1 0 0 1 1-1h9"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',
  undo: '<path d="M9 6L4 11l5 5"/><path d="M4 11h10a5 5 0 0 1 0 10h-3"/>',
  back: '<path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/>',
  tick: '<path d="M4 13l5 5L20 6"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  shuffle: '<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.5 4-3M13 9c1-1.3 2-2 4-2h3"/><path d="M17 4l3 3-3 3M17 14l3 3-3 3"/>',
  save: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  swap: '<circle cx="8" cy="8" r="3"/><path d="M3 19c0-3 2-5 5-5s5 2 5 5M15 5h5v5M20 5l-5 5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/>',
  pen: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
};
const ico = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;

let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}
function netBanner(msg) { const n = $('#net'); n.classList.toggle('hidden', !msg); if (msg) n.textContent = msg; }

const App = {
  mode: null, code: null, me: null, bus: null, game: null, hostKeys: null, pubs: {}, keyP: {}, chain: {}, seen: {}, lastSent: {},
  ident: null, hostKey: null, hostPub: null, view: null, lastViewAt: 0, endAt: 0,
  profile: (() => { const p = store.get('profile', { name: '' }); if (!/^c\d$/.test(p.emoji || '')) p.emoji = 'c' + Math.floor(Math.random() * 8); if (!(p.tone >= 0)) p.tone = Math.floor(Math.random() * 8); return p; })(),
  screen: 'home', data: {}, avatars: {}, typed: '', bet: null, pressed: null, off: null, rtt: null, times: [], rtts: {}, ivs: [], custom: store.get('custom', ''), snd: store.get('snd'), sounds: {}, bufs: {},
};
const P = (id) => App.view && (App.view.players.find((p) => p.id === id) || (App.view.host.id === id ? App.view.host : null));
const nameOf = (id) => (id === App.me ? 'You' : P(id)?.name || '?');
const names = (ids) => ids.map(nameOf).join(' & ');

// ======================================================================
// profile photos — shared on a retained relay topic per player
// ======================================================================
const avColor = (key) => AV[Number((/^c(\d)$/.exec(key || '') || [0, 0])[1]) % AV.length];
function avHTML(id, cls = '') {
  const p = P(id), img = id === App.me ? App.profile.photo || App.avatars[id] : App.avatars[id];
  const name = id === App.me ? App.profile.name : p?.name || '';
  return img ? `<i class="av ${cls}" style="background-image:url('${img}')"></i>` : `<i class="av ${cls}" style="background-color:${avColor(p?.emoji)}">${esc((name.trim()[0] || '?').toUpperCase())}</i>`;
}
const publishPhoto = () => App.bus && App.me && App.bus.publish('av/' + App.me, App.profile.photo ? { img: App.profile.photo } : null, { retain: true });
// A recorded buzzer travels the same way as a photo, on the topic "av/<player>~s".
function publishSound() {
  if (!App.bus || !App.me) return;
  const s = App.profile.tone === 8 && App.snd ? { s: App.snd } : null;
  if (s || App.sndOut) App.bus.publish(`av/${App.me}~s`, s, { retain: true });
  App.sndOut = !!s;
}
function onSound(d, id) {
  if (d && !validClip(d.s)) return;
  if (d) App.sounds[id] = d.s; else delete App.sounds[id];
}
// the buzzer sound of a player: one of the eight, or their own voice
function honk(tone, id, vol = 1) {
  const s = tone === 8 ? (id === App.me ? App.snd : App.sounds[id]) : null;
  if (!s || !sfx.ctx) { sfx.tone8(tone, vol); return; }
  try { const c = App.bufs[id]?.s === s ? App.bufs[id] : (App.bufs[id] = { s, b: unpack(s, sfx.ctx) }); sfx.clip(c.b, vol); } catch (_) { sfx.tone8(tone, vol); }
}
const myHonk = () => honk(App.profile.tone, App.me);
const toneName = (n) => (n === 8 ? 'My voice' : TONES[n]);
// tell the room about a new name, colour or buzzer
function sendProfile() {
  const p = { name: App.profile.name, emoji: App.profile.emoji, tone: App.profile.tone };
  if (App.mode === 'client') sendHost({ type: 'join', ...p }); else if (App.mode === 'host') { App.game.addPlayer({ id: App.me, ...p }); afterChange(); }
  publishSound();
}
function onAvatar(d, id) {
  if (id.endsWith('~s')) { onSound(d, id.slice(0, -2)); return; }
  if (d ? d.img === App.avatars[id] : !(id in App.avatars)) return; // same photo again (another relay)
  if (d && typeof d.img === 'string' && /^data:image\/(jpeg|png);base64,[\w+/=]+$/.test(d.img) && d.img.length < 60000) App.avatars[id] = d.img;
  else if (!d) delete App.avatars[id]; else return;
  R.cache = {}; render();
}
async function onPicked(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  const out = await openCrop(url);
  URL.revokeObjectURL(url);
  if (!out) return;
  App.profile.photo = out.photo; store.set('profile', App.profile);
  publishPhoto(); R.key = null; render();
}
for (const id of ['#filePick', '#camPick']) $(id).addEventListener('change', (e) => { onPicked(e.target.files[0]); e.target.value = ''; });

// ======================================================================
// wake lock + audio unlock
// ======================================================================
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (_) {}
}
for (const ev of ['touchend', 'click', 'keydown']) document.addEventListener(ev, () => { if (!sfx.ready || (sfx.mediaEl && sfx.mediaEl.paused)) sfx.unlock(); keepAwake(); }, true);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  keepAwake(); if (sfx.ctx) sfx.unlock();
  if (App.mode === 'client' && App.bus) { App.times = []; matchClock(5); sendHost({ type: 'sync' }); }
});
function testSound() {
  sfx.unlock(); if (sfx.muted) sfx.setMuted(false);
  setTimeout(() => { myHonk(); sfx.play('right', { delay: 1 }); }, 80);
  vibrate([120, 60, 120]);
  setTimeout(() => toast(sfx.ready ? 'Sound is ON. Hear nothing? Raise the media volume and turn Silent mode off.' : 'Sound is blocked. Tap again.', 5000), 700);
}

// ======================================================================
// HOST
// ======================================================================
async function hostCreate() {
  Object.assign(App, { mode: 'host', code: genCode(), me: 'h_' + rid(8), hostKeys: await net.genKeys() });
  App.game = Game.create(App.code, { id: App.me, name: App.profile.name, emoji: App.profile.emoji, tone: App.profile.tone }, store.get('used', []));
  App.game.handle(App.me, { type: 'settings', patch: { ...store.get('settings2', {}), custom: customCats().cats } }, Date.now());
  App.bus = new net.Bus(App.code);
  await App.bus.connectAll(0);
  await hostWire();
}
async function hostResume(saved) {
  Object.assign(App, { mode: 'host', code: saved.code, me: saved.me, hostKeys: saved.hostKeys, pubs: saved.pubs || {}, game: new Game(saved.state) });
  App.bus = new net.Bus(App.code);
  await App.bus.connectAll(saved.broker ?? 0);
  await hostWire();
}
async function hostWire() {
  const bus = App.bus;
  bus.onStatus = (s) => netBanner(s === 'online' ? null : 'Connection lost. Reconnecting…');
  await bus.subscribe('up', onHostUp);
  await bus.subscribe('av/+', onAvatar);
  App.seen[App.game.s.host.id] = Date.now();
  publishMeta(true); publishPhoto(); publishSound();
  store.set('last', { code: App.code, host: true, at: Date.now() });
  clearInterval(App.loop); clearInterval(App.beat);
  App.loop = setInterval(hostTick, 40);
  App.beat = setInterval(() => { broadcast(true); checkHost(); }, 4000);
  afterChange();
}
function publishMeta(force = false) {
  const open = App.game.s.phase === 'lobby';
  if (!force && App._metaOpen === open && Date.now() - (App._metaAt || 0) < 60000) return;
  App._metaOpen = open; App._metaAt = Date.now();
  App.bus.publish('meta', { v: 1, pub: App.hostKeys.pub, open, at: Date.now() }, { retain: true });
}
function keyFor(pid) {
  if (!App.keyP[pid] && App.pubs[pid]) App.keyP[pid] = net.deriveKey(App.hostKeys.priv, App.pubs[pid]);
  return App.keyP[pid] || null;
}
async function onHostUp(data) {
  if (!data || typeof data.pid !== 'string' || data.pid.length > 40) return;
  const pid = data.pid, g = App.game;
  const reject = (reason) => App.bus.publish('dn/' + pid, { t: 'reject', reason });
  if (data.t === 'tq') { // clock matching: answer at once with this phone's time
    App.rtts[pid] = Number(data.rtt) || App.rtts[pid];
    App.bus.publish('dn/' + pid, { t: 'ta', c: data.c, h: Date.now() }, { qos: 0 });
    return;
  }
  if (data.t === 'hello') {
    if (!data.pub || !data.pub.x) return;
    const known = App.pubs[pid];
    if (known && (known.x !== data.pub.x || known.y !== data.pub.y)) return reject('This identity is already in use.');
    if (!g.p(pid) && pid !== g.s.host.id && g.s.players.length >= MAX_PLAYERS) return reject('The room is full.');
    if (!known) { App.pubs[pid] = data.pub; saveHost(); }
    keyFor(pid);
    return;
  }
  if (data.t !== 'm') return;
  if (App.ivs.includes(data.iv)) return; // a relay delivered the same message twice
  App.ivs.push(data.iv); if (App.ivs.length > 300) App.ivs.shift();
  const kp = keyFor(pid);
  if (!kp) { App.bus.publish('dn/' + pid, { t: 'who' }); return; }
  let msg;
  try { msg = await net.unseal(await kp, data); } catch (_) { return; }
  App.seen[pid] = Date.now();
  if (msg.type === 'join') {
    const res = g.addPlayer({ id: pid, name: msg.name, emoji: msg.emoji, tone: msg.tone });
    if (!res.ok) { sendTo(pid, { type: 'error', error: res.error, fatal: true }); return; }
    afterChange(); sendView(pid, true);
  } else if (msg.type === 'sync') sendView(pid, true);
  else if (msg.type === 'ping') { if (!App.lastSent[pid]) sendView(pid, true); } else if (msg.type === 'act') {
    if (!g.p(pid) && pid !== g.s.host.id) return;
    g.window = buzzWindow();
    const res = g.handle(pid, msg.a || {}, Date.now());
    if (!res.ok && res.error) sendTo(pid, { type: 'error', error: res.error });
    afterChange();
  }
}
// messages to one phone are sealed and sent strictly in order
function sendTo(pid, obj) {
  const kp = keyFor(pid);
  if (!kp) return Promise.resolve();
  const p = (App.chain[pid] || Promise.resolve()).then(async () => {
    const sealed = await net.seal(await kp, obj);
    App.bus && App.bus.publish('dn/' + pid, { t: 'm', ...sealed });
  }).catch(() => {});
  App.chain[pid] = p;
  return p;
}
// How long the host waits for slower phones after the first buzz: the slowest one-way trip, plus a margin.
function buzzWindow() {
  const l = App.game.s.players.filter((p) => !p.bot && App.seen[p.id] && Date.now() - App.seen[p.id] < 16000).map((p) => App.rtts[p.id] || 400);
  return Math.max(160, Math.min(700, Math.max(0, ...l) / 2 + 90));
}
function decorate(v) {
  const now = Date.now();
  v.players.forEach((p) => { p.online = !!p.bot || p.id === App.me || !!(App.seen[p.id] && now - App.seen[p.id] < 16000); });
  return v;
}
// phones don't share a clock, so a view carries "milliseconds left", not a time of day
const leftNow = () => (App.game.s.endsAt ? Math.max(0, App.game.s.endsAt - Date.now()) : 0);
function sendView(pid, force = false) {
  const v = App.game.viewFor(pid);
  if (!v) return;
  const key = JSON.stringify(decorate(v)) + App.game.s.endsAt;
  if (!force && App.lastSent[pid] === key) return;
  App.lastSent[pid] = key;
  sendTo(pid, { type: 'view', v: { ...v, left: leftNow() } });
}
// everyone who needs a view: the players, and the host when that is not this phone
const others = () => [App.game.s.host, ...App.game.s.players].filter((p) => !p.bot && p.id !== App.me);
// This phone holds the room but someone else hosts: say so when they vanish.
function checkHost() {
  const h = App.game?.s.host, gone = !!h && h.id !== App.me && Date.now() - (App.seen[h.id] || 0) > 20000;
  if (gone !== !!App.hostGone) { App.hostGone = gone; netBanner(gone ? `${h.name} lost connection. Open the menu to host again yourself.` : null); }
}
function broadcast(force = false) {
  if (!App.game) return;
  for (const p of others()) sendView(p.id, force);
  if (force) publishMeta();
}
let saveTimer = null;
function saveHost() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (App.game) store.set('used', App.game.s.used.slice(-5000));
    if (App.game) store.set('host', { code: App.code, me: App.me, hostKeys: App.hostKeys, pubs: App.pubs, state: App.game.s, broker: App.bus ? App.bus.brokerIdx : 0, savedAt: Date.now() });
  }, 300);
}
function afterChange() {
  const g = App.game;
  if (!g) return;
  for (const e of g.drainEvents()) { App.bus.publish('fx', e, { qos: 0 }); onFx(e); } // events never carry a question or an answer
  saveHost(); publishMeta(); broadcast();
  applyView({ ...decorate(g.viewFor(App.me)), left: leftNow() });
}
function hostTick() {
  const g = App.game;
  if (!g) return;
  const now = Date.now();
  if (g.tick(now)) afterChange();
  if (DEV) for (const b of g.s.players) if (b.bot) think(g, b.id, now, (App.mem ||= {})[b.id] ||= {}, (a) => { if (App.game === g) { g.handle(b.id, a, Date.now()); afterChange(); } });
}
function addBot() {
  const used = new Set(App.game.s.players.map((p) => p.name));
  const name = ['Ali', 'Badrul', 'Chloe', 'Dina', 'Eiman', 'Farah', 'Ganesh', 'Hana', 'Irfan', 'Jia', 'Kumar'].find((n) => !used.has(n)) || 'Bot';
  App.game.addPlayer({ id: 'b_' + rid(6), name, emoji: 'c' + Math.floor(Math.random() * 8), tone: Math.floor(Math.random() * 8), bot: true });
  afterChange();
}
async function closeRoom() {
  if (App.mode !== 'host') return;
  for (const p of others()) sendTo(p.id, { type: 'error', error: 'The host closed the room.', fatal: true });
  App.bus.publish('meta', null, { retain: true });
  for (const p of [App.game.s.host, ...App.game.s.players]) { App.bus.publish('av/' + p.id, null, { retain: true }); if (App.sounds[p.id] || p.id === App.me) App.bus.publish(`av/${p.id}~s`, null, { retain: true }); }
  store.del('host'); store.del('last');
  await sleep(900);
  teardown();
}
// "Category name", then five lines "question = answer", easy to hard. A blank line starts the next category.
function customCats(text = App.custom) {
  const bad = [], cats = [];
  for (const block of text.split(/\n\s*\n/)) {
    const [name, ...lines] = block.split('\n').map((x) => x.trim()).filter(Boolean);
    if (!name) continue;
    const qs = lines.map((l) => { const i = l.lastIndexOf('='); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null; }).filter((x) => x && x[0] && x[1]);
    if (qs.length >= 5) cats.push({ name, qs: qs.slice(0, 5) }); else bad.push(`${name}: ${qs.length} of 5`);
  }
  return { cats, bad };
}

// ======================================================================
// CLIENT
// ======================================================================
async function clientJoin(code, preferredBroker = null) {
  App.mode = 'client'; App.code = code;
  go('connecting', { msg: `Looking for room ${code}…` });
  const attempt = App.attempt = (App.attempt || 0) + 1;
  const found = await net.findLobby(code, preferredBroker, undefined, () => App.mode === 'client' && App.attempt === attempt);
  if (App.mode !== 'client' || App.attempt !== attempt) { found?.bus.close(); return; } // cancelled, or searching again
  if (!found) { App.mode = null; go('home', { code }); toast('Room not found. Check the code.'); return; }
  App.bus = found.bus;
  let ident = store.get('id_' + code);
  if (!ident) { ident = { pid: 'p_' + rid(10), keys: await net.genKeys() }; store.set('id_' + code, ident); }
  App.ident = ident; App.me = ident.pid; App.hostPub = found.meta.pub;
  App.hostKey = await net.deriveKey(ident.keys.priv, found.meta.pub);
  const bus = App.bus;
  App.times = []; App.off = null;
  bus.onStatus = (s) => { if (s === 'online') { netBanner(null); clientHello(); } else netBanner('Connection lost. Reconnecting…'); };
  await bus.subscribe('dn/' + App.me, onClientDn);
  bus.onLine = () => { if (!App.view && App.mode === 'client' && App.bus === bus) clientHello(); };
  await bus.subscribe('av/+', onAvatar);
  await bus.subscribe('fx', (e) => { if (e && typeof e.type === 'string' && App.view) onFx(e); });
  await bus.subscribe('meta', async (m) => {
    if (!m) { if (App.view && App.mode === 'client') { toast('The host closed the room.', 3500); store.del('last'); teardown(); } return; }
    if (m.pub && m.pub.x !== App.hostPub.x) { App.hostPub = m.pub; App.hostKey = await net.deriveKey(ident.keys.priv, m.pub); clientHello(); }
  });
  publishPhoto(); publishSound(); matchClock(6);
  store.set('last', { code, broker: bus.brokerIdx, at: Date.now() });
  await clientHello();
  if (!App.view) go('connecting', { msg: 'Finding you a seat…' });
  clearInterval(App.beat);
  App.beat = setInterval(() => {
    sendHost({ type: 'ping' }); matchClock(1);
    if (App.view && Date.now() - App.lastViewAt > 13000) { netBanner('Waiting for the host…'); sendHost({ type: 'sync' }); }
  }, 5000);
  // A relay can swallow a message without telling us, so keep knocking until the host lets us in.
  const waiting = () => !App.view && App.mode === 'client' && App.bus === bus;
  let knocks = 0;
  const knock = setInterval(() => {
    if (!waiting() || ++knocks > 20) { clearInterval(knock); return; }
    if (knocks > 2) netBanner('The host is not answering…');
    if (knocks % 4 === 0) bus.renew();
    clientHello();
  }, 2500);
}
async function clientHello() {
  if (!App.bus || !App.ident) return;
  App.bus.publish('up', { t: 'hello', pid: App.me, pub: App.ident.keys.pub });
  await sleep(250);
  await sendHost({ type: 'join', name: App.profile.name, emoji: App.profile.emoji, tone: App.profile.tone });
}
async function sendHost(obj) {
  if (!App.hostKey || !App.bus) return;
  const sealed = await net.seal(App.hostKey, obj);
  App.bus?.publish('up', { t: 'm', pid: App.me, ...sealed });
}
// CLOCK MATCHING. Phone clocks disagree by seconds, so each phone asks the host "what time is it?" and keeps the
// answers that came back fastest. A buzz is then sent with the host's time of the moment the finger landed.
function matchClock(times) {
  for (let i = 0; i < times; i++) setTimeout(() => { if (App.mode === 'client' && App.bus) App.bus.publish('up', { t: 'tq', pid: App.me, c: performance.now(), rtt: App.rtt }, { qos: 0 }); }, i * 280);
}
function onClock(d, now) {
  const rtt = now - d.c;
  if (!(rtt >= 0) || rtt > 4000 || !Number.isFinite(d.h)) return;
  App.times.push({ rtt, off: d.h - (d.c + rtt / 2), at: now });
  App.times = App.times.filter((x) => now - x.at < 180000).slice(-24);
  const best = App.times.slice().sort((a, b) => a.rtt - b.rtt).slice(0, 3);
  App.off = best.reduce((n, x) => n + x.off, 0) / best.length;
  App.rtt = Math.round(App.times.map((x) => x.rtt).sort((a, b) => a - b)[Math.floor(App.times.length * 0.8)]);
}
const hostNow = (t = performance.now()) => (App.mode === 'host' || App.off == null ? Date.now() : t + App.off);
let dnChain = Promise.resolve();
const onClientDn = (d) => { if (d && d.t === 'ta') { onClock(d, performance.now()); return; } dnChain = dnChain.then(() => handleDn(d)).catch((e) => console.error(e)); };
async function handleDn(d) {
  if (!d) return;
  if (d.t === 'reject') { toast(String(d.reason), 4000); store.del('last'); teardown(); return; }
  if (d.t === 'who') { clientHello(); return; }
  if (d.t !== 'm') return;
  let msg;
  try { msg = await net.unseal(App.hostKey, d); } catch (_) { return; }
  if (msg.type === 'view') { App.lastViewAt = Date.now(); netBanner(null); applyView(msg.v); } else if (msg.type === 'error') {
    toast(msg.error, 3500); sfx.play('wrong');
    if (msg.fatal) { store.del('last'); teardown(); }
  }
}
function teardown() {
  clearInterval(App.loop); clearInterval(App.beat);
  if (App.bus) App.bus.close();
  Object.assign(App, { mode: null, code: null, me: null, bus: null, game: null, view: null, pubs: {}, keyP: {}, chain: {}, seen: {}, lastSent: {}, ident: null, hostKey: null, endAt: 0, times: [], off: null, rtt: null, rtts: {}, sounds: {}, bufs: {}, sndOut: false, hostGone: false, pressed: null, bet: null, typed: '' });
  closeSheet(); netBanner(null); go('home');
}
function act(a) {
  if (App.mode === 'host') {
    const res = App.game.handle(App.me, a, Date.now());
    if (!res.ok && res.error) { toast(res.error); sfx.play('wrong'); }
    afterChange();
  } else if (App.mode === 'client') sendHost({ type: 'act', a });
}

// ======================================================================
// view + reactions
// ======================================================================
function applyView(v) {
  const prev = App.view;
  App.view = v; App.screen = 'game';
  if (prev && prev.isHost !== v.isHost) { R.key = null; App.held = null; closeSheet(); }
  App.endAt = v.left ? Date.now() + v.left : 0;
  if (!prev || prev.phase !== v.phase || prev.no !== v.no) { App.typed = ''; App.bet = null; }
  if (v.phase === 'answer' && v.clue.by === App.me && prev && !(prev.phase === 'answer' && prev.clue?.by === App.me)) vibrate([200, 60, 200]);
  if (v.phase === 'board' && v.picker === App.me && prev?.phase !== 'board') { sfx.play('join', { delay: 0.2 }); vibrate([50, 40, 50]); }
  render();
  clearTimeout(App.lightT);
  if (v.phase === 'open') { // light every buzzer at the same moment
    const wait = Math.min(1500, v.clue.openAt - hostNow());
    if (wait > 0) App.lightT = setTimeout(render, wait + 8);
    if (v.clue.slow) setTimeout(render, wait + 610);
  }
}
function onFx(e) {
  const me = App.me, host = !!App.view?.isHost;
  switch (e.type) {
    case 'join': sfx.play('join'); break;
    case 'crown': sfx.play('stamp'); sfx.play('coins', { delay: 0.3 }); toast(e.by === me ? 'You are the host now. The answers are on your screen.' : `${nameOf(e.by)} is the host now.`, 4000); if (e.by === me) vibrate([80, 50, 160]); break;
    case 'wanthost': if (host) { sfx.play('join'); if ($('#modal').classList.contains('on')) toast(`${nameOf(e.by)} would like to host.`, 4000); else ask(`${esc(nameOf(e.by))} would like to host`, 'You swap places: they read and judge, you get their buzzer.', 'Swap', () => act({ type: 'crown', target: e.by }), 'Not now'); } break;
    case 'teamName': sfx.play('stamp'); toast(`${e.was} is now ${e.name}.`, 3000); break;
    case 'teamLead': sfx.play('join'); toast(e.by === me ? `You lead ${e.name} now.` : `${nameOf(e.by)} leads ${e.name} now.`, 3000); break;
    case 'shuffled': case 'swap': case 'undo': sfx.play('tear'); break;
    case 'start': closeSheet(); sfx.play('suspense'); break;
    case 'round': sfx.play('stamp'); sfx.play('coins', { delay: 0.3 }); break;
    case 'board': sfx.play('stamp', { vol: 0.7 }); break;
    case 'tear': sfx.play('tear'); tearFx(e); if (e.tikam) { sfx.play('tikam', { delay: 0.35 }); vibrate([100, 50, 100, 50, 300]); } break;
    case 'open': sfx.play('open', { delay: 0.42, vol: host ? 1 : 0.5 }); break;
    case 'buzz': if (e.by !== me) honk(e.tone, e.by, host ? 1 : 0.4); break;
    case 'right': case 'fright': sfx.play('right', { vol: e.by === me || host ? 1 : 0.6 }); if (e.by === me) { vibrate([60, 40, 160]); coinFx(); } break;
    case 'wrong': case 'fwrong': sfx.play('wrong'); if (e.by === me) vibrate(400); break;
    case 'timeup': sfx.play('timeup'); vibrate([120, 60, 120]); break;
    case 'guess': case 'write': case 'bets': sfx.play('open'); break;
    case 'bet': case 'in': sfx.play('stamp', { vol: e.by === me ? 1 : 0.6 }); break;
    case 'guessover': sfx.play('suspense'); break;
    case 'freveal': sfx.play('suspense'); break;
    case 'decider': sfx.play('tikam'); break;
    case 'over': sfx.play('win'); sfx.play('cheer', { delay: 1 }); break;
    default: break;
  }
}
// the torn tab drops off the board on every phone
function tearFx(e) {
  const t = $(`.tab[data-c="${e.c}"][data-r="${e.r}"]`);
  if (!t) return;
  const b = t.getBoundingClientRect(), el = t.cloneNode(true);
  el.className = 'tab fly'; el.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;
  $('#fx').append(el); setTimeout(() => el.remove(), 900);
}
function coinFx() {
  const el = document.createElement('div');
  el.className = 'coins';
  el.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="--x:${(i * 61) % 100}%;--d:${(i % 6) * 0.07}s;--r:${(i * 97) % 360}deg"></i>`).join('');
  $('#fx').append(el); setTimeout(() => el.remove(), 1900);
}

// ======================================================================
// RENDER — a screen is mounted once per situation, then only the regions that changed are rewritten,
// so the buzzer under a waiting finger is never rebuilt.
// ======================================================================
const R = { key: null, cache: {} };
function go(name, data = {}) { App.screen = name; App.data = data; R.key = null; render(); }
function mount(key, html, tone = '') {
  document.body.dataset.tone = tone;
  if (R.key === key) return false;
  R.key = key; R.cache = {};
  $('#screen').innerHTML = html;
  return true;
}
function fill(id, html) {
  if (R.cache[id] === html) return;
  R.cache[id] = html;
  const el = $('#' + id);
  if (el) el.innerHTML = html;
}
function render() {
  if (App.screen === 'connecting') { mount('c' + App.data.msg, `<div class="mid"><div class="loader"><i></i><i></i><i></i><i></i><i></i></div><h2>${esc(App.data.msg)}</h2><button class="btn ghost" data-act="cancel">Cancel</button></div>`); return; }
  if (App.screen !== 'game' || !App.view) { rHome(); return; }
  const v = App.view, h = v.isHost;
  ({ lobby: rLobby, intro: rIntro, board: rBoard, ready: h ? rReady : rBuzzer, wager: rWager,
    read: h ? rClue : rBuzzer, open: h ? rClue : rBuzzer, answer: h ? rClue : rBuzzer, reveal: h ? rClue : rReveal,
    guess: rGuess, guessover: rGuessOver, fbet: rBet, fwrite: rWrite, freveal: rFinal, over: rOver })[v.phase](v);
}

// ---------- shared pieces ----------
const fmt = (n) => (n < 0 ? '\u2212' : '') + Math.abs(n).toLocaleString('en-US');
// a team keeps its colour; its leader can change the name
const teamNo = (side) => Number(side[1]);
const teamName = (t) => App.view.teams?.[t]?.name || TEAM_COLOURS[t];
const myTeam = () => (isTeam() ? P(App.me)?.team ?? null : null);
const isTeam = () => !!App.view.settings.teams;
const sideName = (id) => (isTeam() ? (id === App.view.mySide && teamName(teamNo(id)) === TEAM_COLOURS[teamNo(id)] ? 'Your team' : teamName(teamNo(id))) : nameOf(id));
const sideAv = (id, cls = '') => (isTeam() ? `<i class="av ${cls}" style="background-color:${TEAMS[teamNo(id)]}">${esc([...teamName(teamNo(id))][0].toUpperCase())}</i>` : avHTML(id, cls));
const inSide = (pid, side) => App.view.sides.find((s) => s.id === side)?.members.includes(pid);
const timerHTML = (v) => (v.total || v.phase === 'open' ? '<div class="timer" id="tm"><i></i><b></b></div>' : '');
function barHTML(v, title, sub = '') {
  return `<div class="grow"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${v.total ? timerHTML(v) : ''}${v.isHost && v.undo ? `<button class="ib" data-act="undo" aria-label="Undo the last step">${ico('undo')}</button>` : ''}<button class="ib" data-act="menu" aria-label="Menu">${ico('menu')}</button>`;
}
// everyone's score; the host taps one to correct it
function scoresHTML(v, o = {}) {
  const c = v.clue;
  return `<div class="scores ${isTeam() ? 'tm' : ''}">${v.sides.map((s) => `<${v.isHost ? 'button data-act="adj"' : 'div'} class="sc ${s.id === v.mySide ? 'mine' : ''} ${c?.out.includes(s.id) ? 'out' : ''} ${(o.on || []).includes(s.id) ? 'on' : ''}" data-side="${esc(s.id)}">${sideAv(s.id)}<b>${fmt(s.score)}</b><small>${esc(sideName(s.id))}</small></${v.isHost ? 'button' : 'div'}>`).join('')}</div>`;
}
const hostWait = (v, t = 'Waiting for the host') => `<p class="wait">${t}</p>`;
const roundName = (v) => ({ board: v.round.mult > 1 ? 'Board 2' : v.round.of > 3 ? 'Board 1' : 'The Board', guess: 'Agak-Agak', final: 'Last Tikam', rapid: 'Siapa Cepat', buzz: 'Just Buzzers' })[v.round.t];
const shell = (mid = '') => `<div class="play"><div id="bar" class="bar"></div><div class="scroll ${mid}" id="mid"></div><div id="scores"></div><footer id="foot"></footer></div>`;

// ---------- home ----------
// the title is a strip of tikam tabs: tear one off
const LOGO = [...'LAJU!'];
const logoHTML = (cls = '') => `<div class="title ${cls}" aria-label="LAJU!">${LOGO.map((c, i) => `<button class="lt" data-act="lt" data-i="${i}" style="--i:${i}" tabindex="-1" aria-hidden="true"><b>${c}</b><span>${[4, 17, 8, 23, 1][i]}</span></button>`).join('')}</div>`;
function buzzerHTML(cls = '') { return `<div class="bz ${cls}"><i class="base"></i><i class="dome"></i><span id="bzt"></span></div>`; }
function rHome() {
  const pr = App.profile, code = App.data.code || '';
  const saved = store.get('host'), last = store.get('last');
  const canResume = saved && Date.now() - saved.savedAt < 6 * 3600e3 && saved.state && saved.state.phase !== 'lobby';
  const canRejoin = last && !last.host && Date.now() - last.at < 6 * 3600e3 && store.get('id_' + last.code);
  mount('home' + code, `<div class="home">
    <div class="hero">${logoHTML()}<span class="beta">BETA</span></div>
    ${canResume ? `<button class="btn primary block" data-act="resumeHost">Resume hosting ${esc(saved.code)}</button>` : ''}
    ${canRejoin && !code ? `<button class="btn primary block" data-act="rejoin">Rejoin room ${esc(last.code)}</button>` : ''}
    <section class="you">
      <div class="mybz" data-try style="--c:${avColor(pr.emoji)}" id="mybz">${buzzerHTML('small')}</div>
      <div class="grow"><b class="lab">Your buzzer</b><div class="row wrap"><button class="btn sm" data-act="nextTone" id="toneB"></button><button class="btn sm" data-act="nextColor"><i class="dot" id="dot"></i>Colour</button><button class="btn sm" data-act="recSheet">${ico('mic')}Record my own</button></div></div>
    </section>
    <section class="you">
      <button class="me" data-act="pickGallery" id="meav" aria-label="Choose a photo"></button>
      <div class="grow"><label class="lab" for="nameIn">Your name</label><input id="nameIn" maxlength="16" value="${esc(pr.name)}" autocomplete="off" placeholder="Write it here">
      <div class="row wrap"><button class="btn sm" data-act="pickCamera">${ico('camera')}Selfie</button><button class="btn sm" data-act="pickGallery">${ico('image')}Gallery</button><span id="rm"></span></div></div>
    </section>
    ${code ? `<section class="join"><label class="lab" for="codeIn">Room code</label><input id="codeIn" class="code" maxlength="5" value="${esc(code)}" autocomplete="off" spellcheck="false"><button class="btn primary block big" data-act="doJoin">Join this room</button></section><button class="btn ghost block" data-act="hostInstead">Host a new room instead</button>`
    : `<section class="join"><label class="lab" for="codeIn">Join a room</label><div class="row"><input id="codeIn" class="code" maxlength="5" placeholder="CODE" autocomplete="off" spellcheck="false"><button class="btn primary" data-act="doJoin">Join</button></div><small>Or scan the QR code on the host's phone.</small></section>
    <button class="btn block big" data-act="doCreate">Host a room</button><p class="note center">The host reads the questions. Everyone else's phone is a buzzer.</p>`}
    <div class="row center"><button class="btn ghost sm" data-act="rules">${ico('book')}Rules</button><button class="btn ghost sm" data-act="testSound">${ico('sound')}Test sound</button></div>
    <p class="made">Made by mnm</p></div>`);
  $('#mybz')?.style.setProperty('--c', avColor(pr.emoji));
  fill('toneB', `${ico('sound')}${toneName(pr.tone)}`);
  $('#dot')?.style.setProperty('background', avColor(pr.emoji));
  fill('meav', pr.photo ? `<i class="av xl" style="background-image:url('${pr.photo}')"></i>` : `<i class="av xl" style="background-color:${avColor(pr.emoji)}">${esc((pr.name.trim()[0] || '?').toUpperCase())}</i>`);
  fill('rm', pr.photo ? '<button class="btn sm ghost" data-act="clearPhoto">Remove</button>' : '');
}

// ---------- lobby ----------
const MODE_TXT = {
  full: ['About 45 minutes', 'Two boards, Agak-Agak in the middle, and one last bet for everything.'],
  quick: ['About 15 minutes', 'One small board, one Agak-Agak, then the last bet.'],
  rapid: ['5 to 15 minutes', 'No board. One question after another, first to the target wins.'],
  buzz: ['As long as you like', 'Ask your own questions. The phones only show who pressed first.'],
};
function rLobby(v) {
  const host = v.isHost, s = v.settings, m = s.mode;
  if (mount('lobby', `<div class="play"><header id="top" class="bar"></header><div class="scroll gap">
      <section class="codebox"><div class="cb"><small>Room code</small><b>${esc(v.code)}</b><span>${esc((location.host + location.pathname).replace(/index\.html$/, ''))}</span></div><div class="qr" id="qr"></div>
      <div class="row"><button class="btn sm" data-act="share">${ico('share')}Share link</button><button class="btn sm ghost" data-act="copy">${ico('copy')}Copy</button></div></section>
      <div id="try"></div><div id="people"></div>
      <h2>${host ? 'Choose a game' : 'The game'}</h2><div id="modes" class="modes"></div><section class="sheetp" id="sets"></section></div><footer id="foot"></footer></div>`)) drawQR();
  fill('top', `<div class="grow"><b>LAJU!</b><small>${v.players.length} of ${MAX_PLAYERS} players</small></div><button class="ib" data-act="mute" aria-label="Sound">${ico(sfx.muted ? 'mute' : 'sound')}</button><button class="ib" data-act="menu" aria-label="Menu">${ico('menu')}</button>`);
  fill('try', host ? '' : `<section class="you"><div class="mybz" data-try style="--c:${avColor(App.profile.emoji)}">${buzzerHTML('small')}</div><div class="grow"><b class="lab">You're in. Warm up your thumb.</b><div class="row wrap"><button class="btn sm" data-act="nextTone">${ico('sound')}${toneName(App.profile.tone)}</button><button class="btn sm" data-act="recSheet">${ico('mic')}Record</button></div></div></section>`);
  const who = (p) => `<div class="who ${p.online ? '' : 'off'} ${App.held === p.id ? 'held' : ''}" ${host && s.teams ? `data-act="hold" data-id="${esc(p.id)}"` : ''}>${avHTML(p.id)}<b>${esc(nameOf(p.id))}${s.teams && v.teams?.[p.team]?.lead === p.id ? '<small>Leader</small>' : ''}</b>${host ? `<button class="x" data-act="kick" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">${ico('cross')}</button>` : ''}</div>`;
  fill('people', `<div class="hostline">${avHTML(v.host.id)}<span><b>${host ? 'You are' : esc(v.host.name) + ' is'} the host</b><small>${host ? 'You read the questions and judge the answers.' : 'Reads the questions and judges the answers.'}</small></span>${host ? (v.players.length ? `<button class="btn sm" data-act="hostSheet">${ico('swap')}Change</button>` : '') : `<button class="btn sm" data-act="wantHost">I'll host</button>`}</div>${s.teams
    ? `<p class="note">${host ? (App.held ? `Now tap where <b>${esc(nameOf(App.held))}</b> should go.` : 'Tap a player, then tap a team to move them.') : `Tap a team to switch to it.${v.teams?.[myTeam()]?.lead === App.me ? ' You lead your team: tap the pen to name it.' : ''}`}</p><div class="teams">${Array.from({ length: s.teams }, (_, i) => `<div class="team" style="--t:${TEAMS[i]}" data-act="toTeam" data-t="${i}"><div class="th"><h3>${esc(teamName(i))}</h3>${host || v.teams?.[i]?.lead === App.me ? `<button data-act="teamSheet" data-t="${i}" aria-label="Name the ${TEAM_COLOURS[i]} team">${ico('pen')}</button>` : ''}</div>${v.players.filter((p) => p.team === i).map(who).join('') || '<small>Empty</small>'}</div>`).join('')}</div>${host ? `<button class="btn sm ghost" data-act="shuffleTeams">${ico('shuffle')}Shuffle teams</button>` : ''}`
    : `<div class="list">${v.players.map(who).join('') || '<p class="note">Nobody here yet. Let them scan the code.</p>'}</div>`}${DEV && host ? '<button class="btn sm ghost" data-act="addBot">Add bot</button>' : ''}`);
  fill('modes', Object.keys(MODES).map((k) => `<button class="mode ${k === m ? 'on' : ''}" ${host ? `data-act="set" data-k="mode" data-v="${k}"` : 'disabled'}><b>${MODES[k].name}</b><small>${MODE_TXT[k][0]}</small><span>${MODE_TXT[k][1]}</span></button>`).join(''));
  const chips = (k, opts) => `<div class="chips">${opts.map(([val, t]) => `<button class="chip ${s[k] === val ? 'on' : ''}" ${host ? `data-act="set" data-k="${k}" data-v="${val}"` : 'disabled'}>${t}</button>`).join('')}</div>`;
  const line = (t, h, note = '') => `<div class="set"><b>${t}</b>${h}${note ? `<small>${note}</small>` : ''}</div>`;
  fill('sets', [
    line('Play', chips('teams', TEAMS_N.map((x) => [x, x ? x + ' teams' : 'Solo']))),
    m === 'buzz' ? '' : line('Categories', `<button class="btn sm" data-act="cats">${ico('list')}${host ? 'Choose' : 'See them all'}</button>`, catLine(s, m)),
    m === 'buzz' ? '' : line('Surprise categories', chips('mix', [['my', 'Mostly Malaysia'], ['all', 'A mix of everything']])),
    m === 'rapid' ? line('First to', chips('goal', GOALS.map((x) => [x, x + ' right']))) : '',
    m === 'buzz' ? '' : line('Buzzers open', chips('opens', [['any', 'Right away'], ['host', 'When I say']]), s.opens === 'any' ? 'Interrupt the host if you dare.' : 'The host finishes reading, then opens them. Press too early and yours opens later.'),
    m === 'buzz' ? '' : line('Question on phones', chips('showQ', [[false, 'Hidden'], [true, 'Shown']]), s.showQ ? 'Everyone can read along until someone presses.' : 'Players have to listen to the host.'),
    line('Wrong answer', chips('penalty', [[true, 'Lose points'], [false, 'No penalty']])),
    line('Time to press', chips('clock', CLOCKS.map((x) => [x, x ? x + ' s' : 'No limit']))),
    line('Time to answer', chips('answer', ANSWERS.map((x) => [x, x + ' s'])), 'Out of time counts as wrong, and the others can press again.'),
    m === 'buzz' ? '' : host ? line('Your own categories', `<button class="btn sm" data-act="ownCats">${ico('pen')}${s.customN ? s.customN + ' added' : 'Add'}</button>`, 'Friends, family, office secrets. They always get on the board.') : s.customN ? `<small>The host wrote ${s.customN} of the categories.</small>` : '',
  ].join(''));
  fill('foot', host ? `<button class="btn primary block big" data-act="start" ${v.blocker ? 'disabled' : ''}>Start the show</button>${v.blocker ? `<small>${esc(v.blocker)}</small>` : ''}` : hostWait(v, 'Waiting for the host to start'));
}

// ---------- round title card ----------
function rIntro(v) {
  const t = v.round.t;
  mount('intro' + v.round.no, shell('card'));
  fill('bar', barHTML(v, `Round ${v.round.no}`, `of ${v.round.of}`));
  const pk = v.picker && t === 'board' ? `<p class="picker">${avHTML(v.picker)}<span><b>${esc(nameOf(v.picker))}</b> ${v.picker === App.me ? 'pick' : 'picks'} first${v.round.no > 1 ? ', from last place' : ''}</span></p>` : '';
  fill('mid', `<h1 class="huge">${roundName(v)}</h1>${{
    board: () => `<p>${v.round.mult > 1 ? 'Everything is worth double. Two TIKAM tabs are hiding here.' : 'Somewhere on this board hides one TIKAM tab.'}</p><ul class="cats">${v.board.cats.map((c, i) => `<li><span><b>${esc(c.name)}</b><small>${esc((v.isHost && NOTES[c.id]?.say) || c.about || c.hint)}</small></span>${v.isHost ? `<div class="two"><button class="btn sm" data-act="catQs" data-id="${c.id}">${ico('list')}Questions</button><button class="btn sm" data-act="swapSheet" data-c="${i}">${ico('shuffle')}Swap</button></div>` : ''}</li>`).join('')}</ul>${v.isHost ? '<p class="small">Read these out, so everyone knows what is coming. Questions opens the full list with answers.</p>' : ''}${pk}`,
    guess: () => `<p>No buzzers. The answer is a number, and everybody types one. Closest gets 300, spot on gets 600.</p><p>${v.guess.of > 1 ? v.guess.of + ' questions' : 'One question'}.</p>`,
    final: () => `<p>The category is</p><h2 class="fcat">${esc(v.fin.cat)}</h2><p><b>${esc(v.fin.about)}</b></p>${v.isHost ? `<button class="btn sm" data-act="swap" data-c="0">${ico('shuffle')}Another category</button>` : ''}<p>Bet in secret, write one answer. You can bet everything you have, and if you have less than 500 you can still bet 500.</p>`,
  }[t]()}`);
  fill('scores', v.round.no > 1 ? scoresHTML(v) : '');
  fill('foot', v.isHost ? `<button class="btn primary block big" data-act="go">${{ board: 'Open the board', guess: 'First question', final: 'Start the betting' }[t]}</button>` : hostWait(v, 'The host is introducing the round'));
}

// ---------- the tikam board ----------
function rBoard(v) {
  const b = v.board, mine = v.picker === App.me, can = mine || v.isHost;
  mount('board' + v.round.no, `<div class="play"><div id="bar" class="bar"></div><div id="who"></div><div class="tikam"><i class="staple"></i><i class="staple r"></i><div class="grid" id="grid" style="--rows:${b.rows.length}"></div></div><div id="scores"></div><footer id="foot"></footer></div>`);
  fill('bar', barHTML(v, roundName(v), b.mult > 1 ? 'double points' : ''));
  fill('who', `<div class="turn ${mine ? 'yours' : ''}">${avHTML(v.picker, 'l')}<b>${mine ? 'Your pick. Tear one off!' : `${esc(nameOf(v.picker))} picks`}</b>${v.isHost ? '<button class="btn sm" data-act="give">Change</button>' : ''}</div>`);
  fill('grid', b.cats.map((c, i) => `<button class="cat" data-act="about" data-c="${i}"><span>${esc(c.name)}</span></button>`).join('') + b.rows.map((lv, r) => b.cats.map((c, i) => (c.done[r] ? '<div class="gone"></div>' : `<button class="tab" data-act="pick" data-c="${i}" data-r="${r}" ${can ? '' : 'disabled'} aria-label="${esc(c.name)} for ${lv * 100 * b.mult}"><b>${lv * 100 * b.mult}</b></button>`)).join('')).join(''));
  fill('scores', scoresHTML(v, { on: [v.sides.find((s) => s.members.includes(v.picker))?.id] }));
  fill('foot', v.isHost ? '<p class="wait">They call it out, or tear it off on their own phone.</p>' : '<p class="wait">Tap a category name to read what it is about.</p>');
}

// ---------- THE BUZZER (players) ----------
function bzState(v) {
  const c = v.clue;
  if (v.phase === 'ready' || !c) return 'wait';
  if (v.phase === 'answer') return c.by === App.me ? 'me' : inSide(App.me, v.sides.find((s) => s.members.includes(c.by))?.id) ? 'team' : 'other';
  if (!c.may) return 'out';
  if (v.phase === 'read') return 'wait';
  if (App.pressed === c.no + '/' + c.try) return 'pressed';
  const lead = c.openAt + (c.slow ? 600 : 0) - hostNow();
  return lead > 0 && lead < 2500 ? 'wait' : 'go';
}
function rBuzzer(v) {
  const c = v.clue, st = bzState(v), me = P(App.me);
  mount('buzzer', `<div class="play buzz" id="buzz"><div id="bar" class="bar"></div><div class="say" id="say"></div><div class="bzwrap" id="bzw" style="--c:${avColor(me?.emoji)}">${buzzerHTML()}</div><div id="scores"></div></div>`, st);
  if (R.st !== st && st === 'go' && R.key === 'buzzer') vibrate(25);
  R.st = st;
  $('#buzz').dataset.st = st;
  fill('bar', barHTML(v, c?.cat ? esc(c.cat) : roundName(v), c ? (c.only ? 'Decider' : c.tikam && c.bet ? 'bet ' + fmt(c.bet) : c.value ? fmt(c.value) + (c.single ? ' · one try' : '') : '') : ''));
  const q = c?.q ? `<p class="q">${esc(c.q)}</p>` : '', ab = c?.about && !c.q && !c.log.length ? `<p class="ab">${esc(c.about)}</p>` : '';
  fill('say', {
    wait: () => (c?.slow ? '<h1>Too early!</h1><p>Your buzzer opens a moment late.</p>' : `<h1>${c?.log.length ? 'Anyone else?' : 'Listen'}</h1><p>${v.phase === 'ready' ? 'The next question is coming.' : v.phase === 'open' ? 'Thumb ready.' : `${esc(v.host.name)} is reading. Don't press yet.`}</p>${ab}`),
    go: () => q || `<h1>${c.log.length ? 'Steal it!' : 'Know it?'}</h1><p>${c.only ? 'Next right answer wins the game.' : 'Touch anywhere. First finger wins.'}</p>${ab}`,
    pressed: () => '<h1>Pressed!</h1><p>Checking who was first.</p>',
    me: () => `<h1>${c.tikam ? 'Your answer?' : 'You\'re first!'}</h1>${c.tikam && q ? q : `<p>${c.late ? 'Out of time. Only the host can save you.' : c.tikam ? 'Listen first, then say it out loud.' : 'Say it out loud, now.'}${c.gap != null ? ` You won by ${c.gap} ms.` : ''}</p>`}`,
    team: () => `<h1>${esc(nameOf(c.by))} has it</h1><p>Your team mate is answering.</p>`,
    other: () => `<div class="face">${avHTML(c.by, 'xl')}</div><h1>${esc(nameOf(c.by))}</h1><p>${c.runner === App.me ? `You were ${c.gap} ms too slow.` : c.tikam ? `is playing a TIKAM for ${fmt(c.bet)}` : 'was first. Hope for a mistake.'}</p>`,
    out: () => `<h1>${c.only ? 'Decider' : 'Locked out'}</h1><p>${c.only ? `Only ${c.only.map(sideName).map(esc).join(' and ')} can press.` : 'You had your try on this one.'}</p>${q}`,
  }[st]());
  fill('bzt', { wait: 'Wait', go: 'LAJU!', pressed: 'OK', me: c?.late ? '<em class="late">Time!</em>' : '<em id="count"></em>', team: '', other: '', out: '' }[st]);
  fill('scores', scoresHTML(v, { on: c?.by && v.phase === 'answer' ? [v.sides.find((s) => s.members.includes(c.by))?.id] : [] }));
}
function pressBuzzer(e) {
  const v = App.view;
  if (!v || !$('#buzz') || !v.clue || !['read', 'open'].includes(v.phase)) return;
  const st = bzState(v), at = hostNow(e.timeStamp || performance.now()), c = v.clue;
  $('.bz').classList.add('down'); setTimeout(() => $('.bz')?.classList.remove('down'), 160);
  if (st === 'go') {
    App.pressed = c.no + '/' + c.try;
    myHonk(); vibrate(60);
    act(App.off == null ? { type: 'buzz' } : { type: 'buzz', at });
    render();
  } else if (st === 'wait' && v.settings.opens === 'host') { sfx.play('thunk'); if (!c.slow) act({ type: 'buzz', at }); } else if (st !== 'pressed') sfx.play('thunk', { vol: 0.6 });
}

// ---------- the question (host) ----------
function rClue(v) {
  const c = v.clue, ph = v.phase, bySide = v.sides.find((s) => s.members.includes(c.by))?.id;
  mount('hclue', shell('host'));
  fill('bar', barHTML(v, c.cat ? esc(c.cat) : 'Question ' + v.no, c.only ? 'Decider' : c.tikam ? `TIKAM ${fmt(c.bet)}` : `${fmt(c.value)}${c.single ? ', one try' : ''}`));
  const log = c.log.map((l) => `<li class="${l.ok ? 'ok' : 'no'}">${avHTML(l.by)}<b>${esc(nameOf(l.by))}</b><span>${l.ok ? 'right' : 'wrong'}</span><em>${l.pts > 0 ? '+' : ''}${fmt(l.pts)}</em></li>`).join('');
  fill('mid', `${c.manual ? `<p class="q big">${ph === 'reveal' ? (c.res === 'right' ? 'Next question?' : 'Nobody got it') : 'Ask your question out loud'}</p>` : `<p class="q big">${esc(c.q)}</p><div class="ans"><small>Answer</small><b>${esc(c.a)}</b></div>`}
    ${ph === 'answer' ? `<div class="first" style="--c:${avColor(P(c.by)?.emoji)}">${avHTML(c.by, 'xl')}<div><h1>${esc(nameOf(c.by))}</h1><p>${c.late ? 'Time is up. Tap Right now if they had it, or it counts as wrong.' : c.tikam ? `is betting ${fmt(c.bet)}` : c.gap != null ? `${c.gap} ms before ${esc(nameOf(c.runner))}` : 'pressed first'}</p></div></div>` : ''}
    ${ph === 'read' ? '<p class="hint">Read it out loud. The buzzers are locked.</p>' : ph === 'open' ? `<p class="hint live">${c.log.length ? 'Open again for a steal' : 'Buzzers are open. Read it out loud.'}</p>` : ''}
    ${log ? `<ul class="log">${log}</ul>` : ''}`);
  fill('scores', scoresHTML(v, { on: [ph === 'answer' ? bySide : null] }));
  fill('foot', {
    read: () => '<div class="row"><button class="btn" data-act="giveup">Skip</button><button class="btn primary big grow" data-act="openB">Open the buzzers</button></div>',
    open: () => `<button class="btn block big" data-act="giveup">${c.manual ? 'Nobody, close it' : 'Nobody knows it'}</button>`,
    answer: () => `<div class="row judge"><button class="btn big red grow" data-act="judge" data-v="0">${ico('cross')}Wrong</button><button class="btn big green grow" data-act="judge" data-v="1">${ico('tick')}Right</button></div>`,
    reveal: () => `<button class="btn primary block big" data-act="next">${c.only ? (c.only.length === 1 ? 'See the winner' : 'Another decider') : v.round.t === 'board' ? (v.board.cats.every((x) => x.done.every(Boolean)) ? 'Finish this board' : 'Back to the board') : 'Next question'}</button>`,
  }[ph]());
}
function rReady(v) {
  mount('ready', shell('card'));
  fill('bar', barHTML(v, 'Just Buzzers', `question ${v.no + 1}`));
  fill('mid', `<h1 class="huge">Ask away</h1><p>Say your question, then open the buzzers.</p><h2>This one is worth</h2><div class="chips wide">${[0, 100, 200, 300, 500, 1000].map((n) => `<button class="chip ${v.nextPts === n ? 'on' : ''}" data-act="pts" data-n="${n}">${n || 'Nothing'}</button>`).join('')}</div>`);
  fill('scores', scoresHTML(v));
  fill('foot', '<button class="btn primary block big" data-act="openB">Open the buzzers</button>');
}
function rReveal(v) {
  const c = v.clue, win = c.log.find((l) => l.ok);
  mount('rev' + c.no, shell('card'), win ? (inSide(App.me, v.sides.find((s) => s.members.includes(win.by))?.id) ? 'good' : '') : '');
  fill('bar', barHTML(v, c.cat ? esc(c.cat) : roundName(v), c.value ? fmt(c.value) : ''));
  fill('mid', `${c.q ? `<p class="q">${esc(c.q)}</p><h1 class="huge ansr">${esc(c.a)}</h1>` : `<h1 class="huge">${win ? 'Right!' : 'Nobody'}</h1>`}${win ? `<div class="picker">${avHTML(win.by)}<span><b>${esc(nameOf(win.by))}</b> got it${c.log.length > 1 ? ', a steal' : ''}${win.pts ? `, +${fmt(win.pts)}` : ''}</span></div>` : c.a ? '<p>Nobody got it.</p>' : ''}
    ${c.log.some((l) => !l.ok) ? `<p class="small">${c.log.filter((l) => !l.ok).map((l) => `${esc(nameOf(l.by))} ${l.pts ? fmt(l.pts) : 'missed'}`).join(', ')}</p>` : ''}`);
  fill('scores', scoresHTML(v, { on: [win && v.sides.find((s) => s.members.includes(win.by))?.id] }));
  fill('foot', '');
}

// ---------- betting ----------
function betHTML(max, min, btn) {
  if (App.bet == null) App.bet = Math.min(max, Math.max(min, Math.round(max / 2 / 50) * 50));
  return `<div class="bet"><output id="betn">${fmt(App.bet)}</output><input type="range" id="betr" min="${min}" max="${max}" step="50" value="${App.bet}" aria-label="Your bet"><div class="row"><button class="chip" data-act="betset" data-n="${min}">${min ? 'Minimum' : 'Nothing'}</button><button class="chip" data-act="betset" data-n="${Math.max(min, Math.round(max / 100) * 50)}">Half</button><button class="chip" data-act="betset" data-n="${max}">Everything</button></div></div><button class="btn primary block big" data-act="${btn}">Lock it in</button>`;
}
function rWager(v) {
  const c = v.clue, mine = c.by === App.me;
  mount('wager' + c.no, shell('card'), 'tikam');
  fill('bar', barHTML(v, esc(c.cat), fmt(c.value)));
  fill('mid', `<h1 class="tk">TIKAM!</h1>${mine ? `<p>You found the hidden tab. Only you can answer. How much do you dare?</p>${betHTML(c.maxBet, 100, 'wager')}` : `<div class="picker">${avHTML(c.by)}<span><b>${esc(nameOf(c.by))}</b> found the hidden tab and bets before hearing the question.</span></div>${v.isHost ? `<p>They can bet up to ${fmt(c.maxBet)}. The question comes up here after that.</p>` : ''}`}`);
  fill('scores', scoresHTML(v, { on: [v.sides.find((s) => s.members.includes(c.by))?.id] }));
  fill('foot', v.isHost ? '<button class="btn block" data-act="hurry">Bet for them and go on</button>' : '');
}
const inList = (v, ids, verb) => `<div class="inn">${v.sides.map((s) => `<span class="${ids.includes(s.id) ? 'in' : ''}">${sideAv(s.id)}</span>`).join('')}</div><p class="small">${ids.length} of ${v.sides.length} ${verb}</p>`;
function rBet(v) {
  const f = v.fin;
  mount('fbet', shell('card'), 'tikam');
  fill('bar', barHTML(v, 'Last Tikam', 'place your bets'));
  fill('mid', `<h2 class="fcat">${esc(f.cat)}</h2><p class="small">${esc(f.about)}</p>${v.isHost ? `<p>Everyone is betting in secret.</p>${inList(v, f.betIn, 'have bet')}` : f.bet != null ? `<h1 class="huge">${fmt(f.bet)}</h1><p>${isTeam() ? 'Your team\'s bet is' : 'Your bet is'} locked.</p>${inList(v, f.betIn, 'have bet')}` : `<p>How sure are you about this category?</p>${betHTML(f.max, 0, 'fbet')}`}`);
  fill('scores', scoresHTML(v));
  fill('foot', v.isHost ? '<button class="btn block" data-act="hurry">Close the betting</button>' : '');
}

// ---------- typing ----------
const NUMPAD = `<div class="typed" id="typed"></div><div class="np">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'send'].map((k) => `<button class="k ${k.length > 1 ? 'w' : ''} ${k}" data-key="${k}" aria-label="${k}">${k === 'back' ? ico('back') : k === 'send' ? 'Lock' : k}</button>`).join('')}</div>`;
const KB = `<div class="typed" id="typed"></div><div class="kb">${['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r, i) => `<div>${i === 3 ? '<button class="k w" data-key="space">space</button>' : ''}${[...r].map((c) => `<button class="k" data-key="${c}">${c}</button>`).join('')}${i === 3 ? `<button class="k w" data-key="back" aria-label="Delete">${ico('back')}</button>` : ''}</div>`).join('')}<button class="btn primary block" data-key="send">Hand it in</button></div>`;
function paintTyped() {
  const el = $('#typed');
  if (el) el.innerHTML = App.typed ? `${esc($('.np') ? Number(App.typed).toLocaleString('en-US', { useGrouping: App.typed.length > 4 }) : App.typed)}<i></i>` : `<i></i><small>${$('.np') ? 'Your guess' : 'Your answer'}</small>`;
}
function rGuess(v) {
  const g = v.guess, done = g.mine != null;
  mount('guess' + g.no, shell('card'));
  fill('bar', barHTML(v, 'Agak-Agak', `${g.no} of ${g.of}`));
  fill('mid', `<p class="q big">${esc(g.q)}</p>${v.isHost ? `<div class="ans"><small>Answer</small><b>${fmtN(g.a)} ${esc(g.unit)}</b></div><p class="hint">Read it out loud. They are typing.</p>${inList(v, g.inn, 'are in')}` : done ? `<h1 class="huge">${fmtN(g.mine)}</h1><p>${g.by === App.me ? 'Locked in.' : `Typed by ${esc(nameOf(g.by))}.`}</p>${inList(v, g.inn, 'are in')}` : ''}`);
  fill('scores', done || v.isHost ? scoresHTML(v) : '');
  fill('foot', v.isHost ? '<button class="btn block" data-act="hurry">Show the answer</button>' : done ? '' : NUMPAD);
  paintTyped();
}
const fmtN = (n) => Number(n).toLocaleString('en-US', { useGrouping: n > 9999 });
function rGuessOver(v) {
  const g = v.guess;
  mount('gover' + g.no, shell('card'));
  fill('bar', barHTML(v, 'Agak-Agak', `${g.no} of ${g.of}`));
  fill('mid', `<p class="q">${esc(g.q)}</p><h1 class="huge ansr">${fmtN(g.a)}${g.unit ? ` <small>${esc(g.unit)}</small>` : ''}</h1><ul class="log">${g.res.map((r) => `<li class="${r.pts ? 'ok' : ''}">${sideAv(r.side)}<b>${esc(sideName(r.side))}</b><span>${fmtN(r.n)}</span><em>${r.pts ? '+' + r.pts : ''}</em></li>`).join('') || '<li>Nobody typed a number.</li>'}</ul>`);
  fill('scores', scoresHTML(v, { on: g.res.filter((r) => r.pts).map((r) => r.side) }));
  fill('foot', v.isHost ? `<button class="btn primary block big" data-act="next">${g.no < g.of ? 'Next question' : 'Go on'}</button>` : '');
}
function rWrite(v) {
  const f = v.fin, done = f.ans != null, late = !v.isHost && f.bet == null && !f.ansIn.includes(v.mySide) && !f.max;
  mount('fwrite', shell('card'), 'tikam');
  fill('bar', barHTML(v, esc(f.cat), v.isHost ? 'Last Tikam' : `bet ${fmt(f.bet || 0)}`));
  fill('mid', `<p class="q big">${esc(f.q)}</p>${v.isHost ? `<p class="hint">Read it out loud, twice. They are writing.</p>${inList(v, f.ansIn, 'have handed in')}` : done ? `<h1 class="huge">${esc(f.ans)}</h1><p>Handed in. Poker face.</p>${inList(v, f.ansIn, 'have handed in')}` : ''}`);
  fill('scores', '');
  fill('foot', v.isHost ? '<button class="btn block" data-act="hurry">Pens down</button>' : done || late ? '' : KB);
  paintTyped();
}
function rFinal(v) {
  const f = v.fin, last = f.i === f.of - 1;
  mount('frev' + f.i, shell('card'), f.ok == null ? 'tikam' : f.ok ? 'good' : 'bad');
  fill('bar', barHTML(v, 'Last Tikam', `${f.i + 1} of ${f.of}`));
  fill('mid', `<p class="q">${esc(f.q)}</p>${v.isHost ? `<div class="ans"><small>Answer</small><b>${esc(f.a)}</b></div>` : ''}<div class="face">${sideAv(f.cur, 'xl')}</div><p>${esc(sideName(f.cur))} wrote</p><h1 class="huge">${esc(f.curAns || 'nothing')}</h1>${f.ok != null ? `<p class="verdict">${f.ok ? 'Right' : 'Wrong'}, ${f.ok ? '+' : '\u2212'}${fmt(f.curBet)}</p>` : v.isHost ? `<p>Bet: ${fmt(f.curBet)}</p>` : '<p>And the host says…</p>'}${last && f.ok != null && !v.isHost ? `<p>The answer: <b>${esc(f.a)}</b></p>` : ''}`);
  fill('scores', scoresHTML(v, { on: [f.cur] }));
  fill('foot', v.isHost ? (f.ok == null ? `<div class="row judge"><button class="btn big red grow" data-act="fjudge" data-v="0">${ico('cross')}Wrong</button><button class="btn big green grow" data-act="fjudge" data-v="1">${ico('tick')}Right</button></div>` : `<button class="btn primary block big" data-act="next">${last ? 'See the winner' : 'Next answer'}</button>`) : '');
}

// ---------- the end ----------
function rOver(v) {
  const r = v.result, rank = [...v.sides].sort((a, b) => r.win.includes(b.id) - r.win.includes(a.id) || b.score - a.score);
  mount('over', shell('card over'), 'go');
  fill('bar', barHTML(v, 'LAJU!', 'final scores'));
  const w = r.win, one = w.length === 1;
  fill('mid', `<div class="face">${w.slice(0, 4).map((id) => sideAv(id, 'xl')).join('')}</div><h1 class="huge">${one ? `${esc(sideName(w[0]))} ${w[0] === v.mySide && !isTeam() ? 'win' : 'wins'}!` : 'It\'s a tie!'}</h1>${r.decider ? '<p>Settled by a decider.</p>' : ''}
    <ul class="log rank">${rank.map((s) => `<li class="${r.win.includes(s.id) ? 'ok' : ''}"><strong>${r.win.includes(s.id) ? 1 : rank.findIndex((x) => x.score === s.score && !r.win.includes(x.id)) + 1}</strong>${sideAv(s.id)}<b>${esc(sideName(s.id))}${isTeam() ? `<small>${s.members.map(nameOf).map(esc).join(', ')}</small>` : ''}</b><em>${fmt(s.score)}</em></li>`).join('')}</ul>
    ${r.awards.length ? `<div class="awards">${r.awards.map((a) => `<div>${avHTML(a.id)}<span><b>${esc(a.title)}: ${esc(nameOf(a.id))}</b><small>${esc(a.note)}</small></span></div>`).join('')}</div>` : ''}`);
  fill('scores', '');
  fill('foot', v.isHost ? '<div class="row"><button class="btn grow" data-act="toLobby">Back to lobby</button><button class="btn primary grow" data-act="start">Play again</button></div>' : hostWait(v));
}

// ======================================================================
// sheets
// ======================================================================
function sheet(html, keep = false) { const m = $('#modal'); if (keep && m.classList.contains('on')) { const s = $('.sheet', m), y = s.scrollTop; s.innerHTML = html; s.scrollTop = y; return; } m.innerHTML = `<div class="sheet" role="dialog">${html}</div>`; m.classList.add('on'); }
function closeSheet() { const m = $('#modal'); if (App.cs) App.cs.open = false; m.classList.remove('on'); m.innerHTML = ''; App.confirm = null; }
function ask(title, text, yes, fn, no = 'Cancel') { sheet(`<h2>${title}</h2><p>${text}</p><div class="row"><button class="btn grow" data-act="close">${no}</button><button class="btn red grow" data-act="yes">${yes}</button></div>`); App.confirm = fn; }
const RULES = {
  full: ['Four rounds: Board 1, Agak-Agak, Board 2 at double points, and the Last Tikam.', 'Whoever has the board tears off a tab. Higher numbers are harder questions.', 'The host reads. Touch your phone to buzz. The first finger answers out loud.', 'Right: you win the points and pick next. Wrong, or out of time: you lose them, and everyone else can steal.', 'Hidden TIKAM tabs: only the finder plays, and bets before hearing the question.', 'Agak-Agak: everyone types a number. Closest gets 300, spot on 600.', 'Last place picks first on Board 2, so nobody is ever out of it.', 'Last Tikam: bet in secret on the category, then write one answer. A tie goes to a sudden-death question.'],
  quick: ['One board with 15 tabs, one Agak-Agak and the Last Tikam.', 'The rules are the same as the Full Show.', 'Right: win the points and pick next. Wrong: lose them, and the others can steal.', 'One TIKAM tab is hidden on the board.'],
  rapid: ['No board and no picking. Questions come one after another, 100 points each.', 'First finger answers. Wrong costs 100 and lets the others steal.', 'First to the target wins.'],
  buzz: ['The host asks anything, out loud, from a book or from their head.', 'The host chooses what it is worth and opens the buzzers.', 'The phones show who pressed first, and by how much.', 'The host taps right or wrong. The scores are kept for you.'],
};
function rulesSheet(m) {
  sheet(`<h2>Rules</h2><div class="tabs">${Object.keys(MODES).map((k) => `<button class="${k === m ? 'on' : ''}" data-act="rules" data-m="${k}">${MODES[k].name}</button>`).join('')}</div><p>${MODE_TXT[m][1]}</p><ol>${RULES[m].map((x) => `<li>${x}</li>`).join('')}</ol>
    <h3>For the host</h3><ul><li>Don't show your screen. The answers are on it.</li><li>Tapped the wrong thing? The arrow at the top takes back your last step.</li><li>Tap a score to correct it.</li><li>When the answer time runs out you have 3 seconds to tap Right. After that it counts as wrong.</li><li>Choose the categories in the lobby, or swap one before the board opens.</li><li>Before each board, read out what the categories are about. Tap Questions to see everything inside.</li><li>Your phone remembers every question it asked, so the next game gets new ones.</li><li>Tired of reading? Menu, Change the host.</li></ul><h3>Always</h3><ul><li>No phones for looking things up.</li><li>The host has the last word.</li></ul><button class="btn primary block" data-act="close">Got it</button>`);
}
function menuSheet() {
  const v = App.view, host = !!v?.isHost, room = App.mode === 'host', live = v && !['lobby', 'over'].includes(v.phase);
  sheet(`<h2>Menu</h2><div class="stack"><button class="btn block" data-act="rules">${ico('book')}Rules</button><button class="btn block" data-act="mute">${ico(sfx.muted ? 'mute' : 'sound')}${sfx.muted ? 'Turn sound on' : 'Turn sound off'}</button>
    ${v && myTeam() != null && v.teams?.[myTeam()]?.lead === App.me ? `<button class="btn block" data-act="teamSheet" data-t="${myTeam()}">${ico('pen')}Name your team</button>` : ''}
    <button class="btn block" data-act="cats">${ico('list')}Categories${host ? ' and questions' : ''}</button>
    ${host ? `<button class="btn block" data-act="hostSheet">${ico('swap')}Change the host</button>` : room ? `<button class="btn block" data-act="takeHost">${ico('swap')}Host again myself</button>` : `<button class="btn block" data-act="wantHost">${ico('swap')}Ask to be the host</button>`}
    ${host && live ? '<button class="btn block" data-act="showCode">Let someone in late</button><button class="btn block" data-act="endGame">End the game now</button>' : ''}
    <button class="btn red block" data-act="${room ? 'closeRoom' : 'leave'}">${room ? 'Close the room for everyone' : 'Leave the room'}</button><button class="btn ghost block" data-act="close">Back to the game</button></div>`);
}
// ---------- categories: the host chooses, everyone can read what they are about ----------
function catLine(s, m) {
  const need = CATS_NEEDED[m], n = s.cats.length, names = s.cats.map((id) => esc(catById(id)?.name || '')).join(', ');
  const own = s.customN ? ` Plus the host's own: ${s.customNames.map(esc).join(', ')}.` : '';
  if (!n) return `A surprise. ${CATS.length} to draw from.${own}`;
  return `${names}.${m !== 'rapid' && n < need ? ` The other ${need - n} are a surprise.` : m !== 'rapid' && n > need ? ` ${need} of these get drawn.` : ''}${own}`;
}
const ownCats = () => (App.view?.custom || []).map((c, i) => ({ id: 'own' + i, name: c.name, group: 'own', about: 'Written by the host.', qs: c.qs.map(([q, a], k) => ({ id: `own${i}-${c.name}-${k}`, lv: k + 1, q, a })) }));
function openCats(mode, c = null) {
  const v = App.view;
  App.cs = { open: true, mode, c, tab: 'my', sel: new Set(v?.settings.cats || []) };
  catSheet();
}
// how many questions of a category were asked before, in this game or an earlier one
const askedOf = (c) => { let m = App.view?.asked?.[c.id] || 0, n = 0; for (; m; m >>= 1) n += m & 1; return n; };
function catSheet(keep = false) {
  const v = App.view, S = App.cs, host = !!v?.isHost, choose = S.mode === 'choose', swap = S.mode === 'swap', own = ownCats();
  const on = swap ? v.board.cats.map((x) => x.id) : [], need = CATS_NEEDED[v.settings.mode], n = S.sel.size, m = v.settings.mode;
  const tabs = { ...(own.length ? { own: 'Yours' } : {}), ...GROUPS };
  const list = S.tab === 'own' ? own : CATS.filter((x) => x.group === S.tab);
  const row = (x) => {
    const sel = choose && x.group === 'own' ? true : !swap && S.sel.has(x.id), used = on.includes(x.id);
    return `<div class="crow ${sel ? 'on' : ''}"><${choose || swap ? 'button' : 'div'} class="cp" ${choose && x.group !== 'own' ? `data-act="catTog" data-id="${x.id}" aria-pressed="${sel}"` : swap ? `data-act="swapTo" data-id="${x.id}" ${used ? 'disabled' : ''}` : ''}><i class="ck">${sel ? ico('tick') : ''}</i><span><b>${esc(x.name)}</b><small>${used ? 'Already on this board.' : esc(x.about)}</small>${host && askedOf(x) ? `<small class="seen">${askedOf(x) >= x.qs.length ? 'All asked already' : `${askedOf(x)} of ${x.qs.length} asked already`}</small>` : ''}</span></${choose || swap ? 'button' : 'div'}>${host ? `<button class="btn sm" data-act="catQs" data-id="${x.id}">Questions</button>` : ''}</div>`;
  };
  sheet(`<h2>${swap ? `Instead of ${esc(v.board.cats[S.c].name)}` : 'Categories'}</h2>
    <p>${choose ? (n ? `<b>${n} chosen.</b> ${m === 'rapid' ? (n < need ? `Choose at least ${need}.` : 'Questions come from these only.') : n < need ? `The other ${need - n} will be a surprise.` : n > need ? `This game uses ${need}, drawn from your list.` : 'That fills the whole game.'}` : `Tap the ones you want. ${m === 'rapid' ? '' : `This game uses ${need}. `}Choose none and it is a surprise.`) : swap ? 'Tap the one you want on the board.' : host ? 'Everything in the game, with the questions.' : 'What each one is about. Ticked ones were chosen by the host.'}</p>
    ${choose && v.asked && Object.keys(v.asked).length ? `<div class="memo"><p>${CATS.reduce((t, x) => t + askedOf(x), 0)} of ${CATS.length * 10} questions were asked already. They won't come back.</p><button class="btn sm" data-act="forget">Start over</button></div>` : ''}
    <div class="tabs">${Object.keys(tabs).map((k) => `<button class="${k === S.tab ? 'on' : ''}" data-act="catTab" data-t="${k}">${tabs[k]}${k === 'own' ? '' : ` ${CATS.filter((x) => x.group === k && S.sel.has(x.id)).length || ''}`}</button>`).join('')}</div>
    <div class="crows">${swap ? `<button class="btn block" data-act="swapTo">${ico('shuffle')}Surprise me</button>` : ''}${list.map(row).join('')}</div>
    <div class="row stick">${choose && n ? '<button class="btn" data-act="catClear">Clear</button>' : ''}<button class="btn primary grow" data-act="close">${swap ? 'Keep it' : 'Done'}</button></div>`, keep);
}
function qSheet(id) {
  const c = catById(id) || ownCats().find((x) => x.id === id), v = App.view, bits = v?.asked?.[id] || 0, on = v?.phase === 'intro' ? v.board?.cats?.find((x) => x.id === id)?.qids || [] : [], from = v?.board && !App.cs?.open, n = NOTES[id];
  if (!c || !App.view?.isHost) return;
  sheet(`<h2>${esc(c.name)}</h2><div class="say"><h3>Read this out</h3><p>${esc(n?.say || c.about)}</p>${n ? `<p><b>Example:</b> ${esc(n.eg)}</p>` : ''}</div>
    <h3>Questions and answers</h3><p class="small">Only you can see these. Don't show your screen.</p>
    <ul class="qs">${c.qs.map((q, i) => { const u = bits >> i & 1, b = on.includes(q.id); return `<li class="${u ? 'used' : ''}"><em>${q.lv * 100}</em><span>${b ? '<i>On this board</i>' : u ? '<i>Asked already</i>' : ''}${esc(q.q)}<b>${esc(q.a)}</b></span></li>`; }).join('')}</ul><div class="row stick"><button class="btn primary grow" data-act="${from ? 'close' : 'catBack'}">${from ? 'Back to the board' : 'Back to the list'}</button></div>`);
}
// ---------- the team's name: its leader (or the host) writes it ----------
function teamSheet(t) {
  const v = App.view, now = teamName(t), own = now !== TEAM_COLOURS[t], l = v.players.filter((p) => p.team === t && p.id !== v.teams?.[t]?.lead);
  sheet(`<h2>${t === myTeam() ? 'Name your team' : `Name the ${TEAM_COLOURS[t]} team`}</h2><p>The colour stays ${TEAM_COLOURS[t].toLowerCase()}. Everyone sees the name on the scores.</p>
    <input id="teamIn" class="tn" style="--t:${TEAMS[t]}" data-t="${t}" maxlength="${TEAM_NAME_MAX}" value="${own ? esc(now) : ''}" placeholder="Write it here" autocomplete="off" aria-label="Team name">
    <button class="btn primary block" data-act="saveTeam">Save</button>${own ? `<button class="btn ghost block" data-act="saveTeam" data-clear="1">Call it ${TEAM_COLOURS[t]} again</button>` : ''}
    ${l.length ? `<h3>Someone else should lead?</h3><div class="list">${l.map((p) => `<button class="who" data-act="teamLead" data-t="${t}" data-id="${esc(p.id)}">${avHTML(p.id)}<b>${esc(p.name)}</b></button>`).join('')}</div>` : ''}
    <button class="btn block" data-act="close">Back</button>`);
}
// ---------- a new host ----------
function hostSheet() {
  const l = App.view.players.filter((p) => !p.bot);
  sheet(`<h2>Who hosts now?</h2><p>You swap places: they read the questions and see the answers, you get a buzzer. Everyone keeps their own points.</p>${App.mode === 'host' ? '<p class="small">Keep this phone in the game. The room lives on it.</p>' : ''}<div class="list">${l.map((p) => `<button class="who" data-act="crown" data-id="${esc(p.id)}">${avHTML(p.id)}<b>${esc(p.name)}</b></button>`).join('') || '<p>Nobody else is here yet.</p>'}</div><button class="btn block" data-act="close">Stay the host</button>`);
}
// ---------- record your own buzzer ----------
function recSheet(st = 'idle') {
  const has = !!App.clip;
  sheet(`<h2>Your own buzzer</h2><p>${{ idle: 'Shout, sing, or make a silly noise. Two seconds, that is all.', wait: 'Say yes to the microphone…', rec: 'NOW! Make your noise!', ok: 'That is you. Keep it?', quiet: 'I heard nothing. Closer and louder.', no: 'The microphone is blocked. Allow it for this site in your browser settings, then try again.', bad: 'This browser can\'t record. Pick one of the eight sounds instead.' }[st]}</p>
    <button class="recb ${st}" data-act="${st === 'rec' || st === 'wait' ? '' : 'rec'}" id="recb" style="--ms:${REC_MS}ms" aria-label="Record">${ico('mic')}<i></i></button>
    <p class="small center">${st === 'rec' ? '' : has ? 'Tap the microphone to try again.' : 'Tap the microphone to start.'}</p>
    ${has && st !== 'rec' && st !== 'wait' ? `<div class="row"><button class="btn grow" data-act="recPlay">${ico('sound')}Listen</button><button class="btn primary grow" data-act="recUse">Use it</button></div>` : ''}
    ${App.snd && !['rec', 'wait'].includes(st) ? '<button class="btn ghost block" data-act="recDel">Delete my recording</button>' : ''}
    <button class="btn block" data-act="close">${App.profile.tone === 8 ? 'Done' : 'Keep the normal sounds'}</button>`, true);
}
async function doRecord() {
  sfx.unlock();
  const open = () => $('#recb');
  recSheet('wait');
  try {
    const s = await record(sfx.ctx, (x) => open()?.style.setProperty('--lv', x), () => { if (open()) recSheet('rec'); vibrate(30); });
    if (!open()) return; // closed meanwhile
    if (!s) { recSheet('quiet'); return; }
    App.clip = s; recSheet('ok'); setTimeout(() => open() && playClip(), 250);
  } catch (e) { if (open()) recSheet(e.message === 'unsupported' ? 'bad' : e.name === 'NotAllowedError' || e.name === 'NotFoundError' ? 'no' : 'quiet'); }
}
function playClip() { if (App.clip && sfx.ctx) sfx.clip(unpack(App.clip, sfx.ctx)); }
function adjSheet(side) {
  const s = App.view.sides.find((x) => x.id === side);
  if (!s) return;
  sheet(`<h2>${esc(sideName(side))}: ${fmt(s.score)}</h2><p>Correct the score by hand.</p><div class="chips wide">${[-500, -100, -50, 50, 100, 500].map((n) => `<button class="chip" data-act="adjust" data-side="${esc(side)}" data-n="${n}">${n > 0 ? '+' : ''}${fmt(n)}</button>`).join('')}</div><button class="btn primary block" data-act="close">Done</button>`);
}
function drawQR(sel = '#qr') {
  try { const q = window.qrcode(0, 'M'); q.addData(inviteLink()); q.make(); $(sel).innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (_) { $(sel)?.remove(); }
}
function inviteLink() { const b = App.bus ? App.bus.brokerIdx : 0; return `${location.origin}${location.pathname}?join=${App.code}${b > 0 ? '&b=' + b : ''}`; }

// ======================================================================
// input
// ======================================================================
// remembered for the next room this phone opens
function keepSettings(patch) { store.set('settings2', { ...store.get('settings2', {}), ...patch }); }
function readProfile() { const n = ($('#nameIn')?.value || '').trim().slice(0, 16); if (n) App.profile.name = n; store.set('profile', App.profile); return n; }
const failConnect = (e) => { console.error(e); toast('Could not connect. Check your internet and try again.'); teardown(); };
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const a = t.dataset.act, v = App.view, D = t.dataset;
  if (!['nextTone', 'pick', 'lt', 'judge', 'fjudge'].includes(a)) sfx.play('tap');
  switch (a) {
    case 'lt': t.classList.remove('torn'); void t.offsetWidth; t.classList.add('torn'); sfx.play('tear'); vibrate(15); setTimeout(() => t.classList.remove('torn'), 1500); break;
    case 'nextTone': readProfile(); App.profile.tone = (App.profile.tone + 1) % (App.snd ? 9 : 8); store.set('profile', App.profile); sfx.unlock(); myHonk(); sendProfile(); render(); break;
    case 'recSheet': readProfile(); App.clip = App.snd; recSheet(); break;
    case 'rec': doRecord(); break;
    case 'recPlay': playClip(); break;
    case 'recUse': App.snd = App.clip; store.set('snd', App.snd); App.profile.tone = 8; store.set('profile', App.profile); closeSheet(); sendProfile(); render(); toast('That is your buzzer now.'); break;
    case 'recDel': App.snd = App.clip = null; store.del('snd'); if (App.profile.tone === 8) App.profile.tone = 0; store.set('profile', App.profile); sendProfile(); closeSheet(); render(); break;
    case 'cats': openCats(v.isHost && v.phase === 'lobby' ? 'choose' : 'list'); break;
    case 'catTab': App.cs.tab = D.t; catSheet(true); $('.sheet').scrollTop = 0; break;
    case 'catTog': case 'catClear': { const S = App.cs.sel; if (a === 'catClear') S.clear(); else if (!S.delete(D.id)) S.add(D.id); act({ type: 'settings', patch: { cats: [...S] } }); keepSettings({ cats: [...S] }); catSheet(true); break; }
    case 'catQs': if (App.cs?.open) App.cs.y = $('.sheet').scrollTop; qSheet(D.id); break;
    case 'forget': ask('Forget what was asked?', 'Every question can come up again, also the ones your friends have heard.', 'Start over', () => { act({ type: 'forget' }); toast('All questions are new again.'); }); break;
    case 'catBack': catSheet(); $('.sheet').scrollTop = App.cs.y || 0; break;
    case 'swapSheet': openCats('swap', Number(D.c)); break;
    case 'swapTo': act({ type: 'swap', c: App.cs.c, to: D.id }); closeSheet(); break;
    case 'about': { const c = v.board.cats[Number(D.c)]; if (v.isHost) { qSheet(c.id); break; } sheet(`<h2>${esc(c.name)}</h2><p class="abt">${esc(c.about)}</p><button class="btn primary block" data-act="close">Got it</button>`); break; }
    case 'hostSheet': hostSheet(); break;
    case 'crown': closeSheet(); act({ type: 'crown', target: D.id }); break;
    case 'takeHost': closeSheet(); App.game.crown(App.me, Date.now(), true); afterChange(); checkHost(); break;
    case 'wantHost': closeSheet(); act({ type: 'wanthost' }); toast(`Asked ${v.host.name}. They have to say yes.`); break;
    case 'nextColor': readProfile(); App.profile.emoji = 'c' + ((Number(App.profile.emoji[1]) + 1) % 8); store.set('profile', App.profile); render(); break;
    case 'pickCamera': readProfile(); $('#camPick').click(); break;
    case 'pickGallery': readProfile(); $('#filePick').click(); break;
    case 'clearPhoto': readProfile(); App.profile.photo = null; store.set('profile', App.profile); render(); break;
    case 'hostInstead': readProfile(); go('home'); break;
    case 'doCreate': case 'doJoin': {
      sfx.unlock(); keepAwake();
      if (!readProfile()) { toast('Write your name first.'); $('#nameIn')?.focus(); return; }
      if (a === 'doJoin') {
        const code = ($('#codeIn')?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (code.length !== 5) { toast('Room codes have 5 characters.'); $('#codeIn')?.focus(); return; }
        try { await clientJoin(code, params.get('b') != null && params.get('join') === code ? Number(params.get('b')) : null); } catch (err) { failConnect(err); }
      } else { go('connecting', { msg: 'Setting up the stall…' }); try { await hostCreate(); } catch (err) { failConnect(err); } }
      break;
    }
    case 'resumeHost': go('connecting', { msg: 'Reopening your room…' }); try { await hostResume(store.get('host')); } catch (err) { failConnect(err); } break;
    case 'rejoin': { const l = store.get('last'); readProfile(); try { await clientJoin(l.code, l.broker ?? null); } catch (err) { failConnect(err); } break; }
    case 'cancel': teardown(); break;
    case 'rules': rulesSheet(D.m || v?.settings.mode || 'full'); break;
    case 'close': closeSheet(); break;
    case 'yes': { const f = App.confirm; closeSheet(); f?.(); break; }
    case 'mute': sfx.setMuted(!sfx.muted); if ($('#modal').classList.contains('on')) menuSheet(); render(); break;
    case 'testSound': testSound(); break;
    case 'menu': menuSheet(); break;
    case 'share': {
      const link = inviteLink();
      if (navigator.share) { try { await navigator.share({ title: 'LAJU!', text: `Join my LAJU! room, code ${App.code}`, url: link }); } catch (_) {} } else navigator.clipboard?.writeText(link).then(() => toast('Invite link copied.'), () => toast(link));
      break;
    }
    case 'copy': navigator.clipboard?.writeText(inviteLink()).then(() => toast('Invite link copied.'), () => toast(inviteLink())); break;
    case 'showCode': sheet(`<h2>Room ${esc(App.code)}</h2><p>They start with 0 points and can play from the next question.</p><div class="qr lone" id="qr2"></div><button class="btn primary block" data-act="close">Done</button>`); drawQR('#qr2'); break;
    case 'set': {
      const k = D.k; let val = D.v;
      if (['clock', 'answer', 'goal', 'teams'].includes(k)) val = Number(val);
      if (['penalty', 'showQ'].includes(k)) val = val === 'true';
      App.held = null;
      act({ type: 'settings', patch: { [k]: val } });
      keepSettings({ [k]: val });
      break;
    }
    case 'hold': if (App.held && App.held !== D.id) { act({ type: 'team', target: App.held, team: P(D.id).team }); App.held = null; } else App.held = App.held ? null : D.id; render(); break;
    case 'toTeam': if (v.isHost ? App.held : true) { act({ type: 'team', target: App.held || undefined, team: Number(D.t) }); App.held = null; render(); } break;
    case 'teamSheet': App.held = null; teamSheet(Number(D.t)); break;
    case 'saveTeam': { const i = $('#teamIn'); if (!i) break; if (!D.clear && !i.value.trim()) { toast('Write a name first.'); i.focus(); break; } act({ type: 'teamName', team: Number(i.dataset.t), name: D.clear ? '' : i.value }); closeSheet(); break; }
    case 'teamLead': act({ type: 'teamLead', team: Number(D.t), target: D.id }); closeSheet(); break;
    case 'shuffleTeams': App.held = null; act({ type: 'shuffleTeams' }); break;
    case 'kick': act({ type: 'kick', target: D.id }); break;
    case 'addBot': addBot(); break;
    case 'ownCats': sheet(`<h2>Your own categories</h2><p>First line: the category. Then five lines, easy to hard, as <b>question = answer</b>. Leave an empty line before the next category.</p><textarea id="own" rows="9" maxlength="9000" placeholder="Our Family&#10;Who snores the loudest? = Pak Long&#10;Where was the 2019 trip? = Cameron&#10;…three more lines">${esc(App.custom)}</textarea><button class="btn primary block" data-act="saveCats">Save</button>`); break;
    case 'saveCats': {
      const { cats, bad } = customCats($('#own').value);
      App.custom = $('#own').value; store.set('custom', App.custom);
      act({ type: 'settings', patch: { custom: cats } });
      if (bad.length) toast(`Needs five "question = answer" lines. ${bad[0]}.`, 5000); else closeSheet();
      break;
    }
    case 'start': act({ type: 'start' }); break;
    case 'toLobby': act({ type: 'lobby' }); break;
    case 'go': case 'next': case 'giveup': case 'hurry': case 'undo': act({ type: a }); break;
    case 'openB': act({ type: 'open' }); break;
    case 'swap': act({ type: 'swap', c: Number(D.c) }); break;
    case 'pts': act({ type: 'pts', n: Number(D.n) }); break;
    case 'pick': if (App.view.isHost || App.view.picker === App.me) act({ type: 'pick', c: Number(D.c), r: Number(D.r) }); break;
    case 'judge': case 'fjudge': act({ type: a, ok: D.v === '1' }); break;
    case 'give': sheet(`<h2>Who picks?</h2><div class="list">${v.players.map((p) => `<button class="who" data-act="giveTo" data-id="${esc(p.id)}">${avHTML(p.id)}<b>${esc(p.name)}</b></button>`).join('')}</div>`); break;
    case 'giveTo': act({ type: 'give', target: D.id }); closeSheet(); break;
    case 'adj': if (v.isHost) adjSheet(D.side); break;
    case 'adjust': act({ type: 'adjust', side: D.side, by: Number(D.n) }); adjSheet(D.side); break;
    case 'betset': App.bet = Number(D.n); $('#betr').value = App.bet; $('#betn').textContent = fmt(App.bet); break;
    case 'wager': act({ type: 'wager', n: App.bet }); break;
    case 'fbet': act({ type: 'fbet', n: App.bet }); break;
    case 'endGame': ask('End the game?', 'Whoever leads right now wins.', 'End it', () => act({ type: 'end' })); break;
    case 'closeRoom': ask('Close the room?', 'Everyone is sent home and the code stops working.', 'Close it', closeRoom); break;
    case 'leave': ask('Leave the room?', 'You can come back with the same code.', 'Leave', () => { if (App.view?.isHost) act({ type: 'leave' }); if (App.view?.phase === 'lobby') { if (!App.view.isHost) act({ type: 'leave' }); App.bus?.publish('av/' + App.me, null, { retain: true }); App.bus?.publish(`av/${App.me}~s`, null, { retain: true }); store.del('last'); } setTimeout(teardown, 300); }); break;
    default: break;
  }
});
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeSheet(); });

// the buzzer and the keys react the moment the finger lands, not when it lifts
document.addEventListener('pointerdown', (e) => {
  const key = e.target.closest('[data-key]'), tryB = e.target.closest('[data-try]');
  if (key) { e.preventDefault(); press(key.dataset.key); key.classList.add('hit'); setTimeout(() => key.classList.remove('hit'), 110); return; }
  if (tryB) { myHonk(); vibrate(40); const b = $('.bz', tryB); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 160); return; }
  if (e.target.closest('#buzz') && !e.target.closest('[data-act]')) { e.preventDefault(); pressBuzzer(e); }
});
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.play,.home')) e.preventDefault(); });
function press(k) {
  if (!$('#typed')) return;
  const num = !!$('.np');
  if (k === 'send') {
    const text = App.typed.trim();
    if (text) { act(num ? { type: 'guess', n: Number(text) } : { type: 'fwrite', text }); App.typed = ''; }
  } else if (k === 'back') App.typed = App.typed.slice(0, -1);
  else if (App.typed.length < (num ? 9 : 30) && (!num || /\d/.test(k))) App.typed += k === 'space' ? ' ' : k;
  if (k !== 'send') sfx.play('key');
  paintTyped();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSheet();
  if (e.target.matches?.('input,textarea')) { if (e.key === 'Enter' && e.target.id === 'codeIn') $('[data-act="doJoin"]')?.click(); if (e.key === 'Enter' && e.target.id === 'teamIn') $('[data-act="saveTeam"]')?.click(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat && e.key === ' ') return;
  if ($('#buzz') && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); pressBuzzer(e); return; }
  if (!$('#typed')) return;
  const k = e.key === 'Enter' ? 'send' : e.key === 'Backspace' ? 'back' : e.key === ' ' ? 'space' : /^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : null;
  if (k) { e.preventDefault(); press(k); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'codeIn') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (e.target.id === 'nameIn') { App.profile.name = e.target.value.trim().slice(0, 16); store.set('profile', App.profile); render(); }
  if (e.target.id === 'betr') { App.bet = Number(e.target.max) - Number(e.target.value) < 50 ? Number(e.target.max) : Number(e.target.value); $('#betn').textContent = fmt(App.bet); vibrate(4); }
});

// ---------- the timer: a strip of tickets torn off one by one ----------
let lastSec = null;
setInterval(() => {
  const v = App.view;
  if (!v) return;
  const left = App.endAt ? Math.max(0, App.endAt - Date.now()) : 0, sec = Math.ceil(left / 1000);
  const tm = $('#tm');
  if (tm) { tm.style.setProperty('--p', v.total ? Math.ceil((left / v.total) * 10) / 10 : 0); const t = tm.lastElementChild; if (t.textContent !== String(sec)) t.textContent = sec; tm.classList.toggle('low', sec <= 5); }
  const c = $('#count');
  if (c && c.textContent !== String(sec)) c.textContent = sec;
  if (sec !== lastSec) { if (sec > 0 && sec <= (v.phase === 'answer' ? 10 : 5) && App.endAt) sfx.play('tick', { vol: v.phase === 'answer' && (v.isHost || v.clue.by === App.me) ? 1.2 : 0.6 }); lastSec = sec; }
}, 100);

// ======================================================================
// INTRO — six tabs are torn off to show the name; tap to skip
// ======================================================================
function showSplash() {
  const el = document.createElement('div');
  el.id = 'splash';
  el.innerHTML = `<div class="tikam">${'<i class="staple"></i><i class="staple r"></i>'}${logoHTML('big')}</div><div class="sp-beta">BETA</div><div class="sp-by">made by <b>mnm</b></div><div class="sp-tap">tap to start</div>`;
  document.body.append(el);
  const tabs = $$('.lt', el), timers = tabs.map((t, i) => setTimeout(() => { t.classList.add('open'); sfx.play('tear'); }, 500 + i * 260));
  timers.push(setTimeout(() => { el.classList.add('done'); sfx.tone8(0); }, 2200));
  let over = false;
  const out = () => { if (over) return; over = true; timers.forEach(clearTimeout); sfx.unlock(); el.classList.add('out'); setTimeout(() => el.remove(), 420); };
  el.addEventListener('pointerup', out); setTimeout(out, 4600);
}

// ======================================================================
// start
// ======================================================================
function route() {
  const join = (params.get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (join.length !== 5) { go('home'); return; }
  if (params.has('auto') && params.get('name')) { // test bench players join by themselves
    const n = Number((params.get('emoji') || 'c1')[1]) || 0;
    App.profile = { name: params.get('name').slice(0, 16), emoji: 'c' + n, tone: n }; App.snd = null;
    clientJoin(join).catch(failConnect); return;
  }
  const last = store.get('last');
  if (last && last.code === join && !last.host && store.get('id_' + join) && App.profile.name) { clientJoin(join, params.get('b') != null ? Number(params.get('b')) : last.broker ?? null).catch(failConnect); return; }
  go('home', { code: join });
}
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
  let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!done && !App.mode && App.hadSW) { done = true; location.reload(); } });
  App.hadSW = !!navigator.serviceWorker.controller;
}
if (DEV || params.get('slot')?.startsWith('bench')) window.__picit = { App, R, act, think, hostNow };
if (!params.has('auto') && window.top === window) showSplash();
route();
