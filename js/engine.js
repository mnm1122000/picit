// PICIT! — rules engine. Pure state machine: no DOM, no network, no clock (the caller passes `now`).
// Runs on the host phone only. The host reads the questions and judges, so the host is not a player.
// Players receive viewFor(pid), which never holds an answer (or a question) they may not see yet.
import { CATS, NUMBERS, FINALS, catById } from './questions.js?v=4';

export const MAX_PLAYERS = 12;
export const MODES = {
  full: { name: 'Full Show', min: 2 },
  quick: { name: 'Quick Show', min: 2 },
  rapid: { name: 'Siapa Cepat', min: 2 },
  buzz: { name: 'Just Buzzers', min: 1 },
};
const PLAN = {
  full: [{ t: 'board', rows: [1, 2, 3, 4, 5], mult: 1, tikam: 1 }, { t: 'guess', n: 3 }, { t: 'board', rows: [1, 2, 3, 4, 5], mult: 2, tikam: 2 }, { t: 'final' }],
  quick: [{ t: 'board', rows: [1, 3, 5], mult: 1, tikam: 1 }, { t: 'guess', n: 1 }, { t: 'final' }],
  rapid: [{ t: 'rapid' }], buzz: [{ t: 'buzz' }],
};
export const CLOCKS = [10, 15, 30, 0], ANSWERS = [3, 5, 8, 10], GOALS = [5, 10, 15], TEAMS_N = [0, 2, 3, 4], TEAM_COLOURS = ['Red', 'Blue', 'Green', 'Purple'], TEAM_NAME_MAX = 14;
export const CATS_NEEDED = { full: 10, quick: 5, rapid: 3, buzz: 0 }; // how many categories one game uses (Siapa Cepat: the fewest you may choose)
export const OPEN_DELAY = 450;      // buzzers light up this long after the host's tap, so every phone lights at the same moment
const EARLY_MS = 600;               // pressed before the buzzers opened: yours opens this much later
export const LATE_MS = 3000;       // after the answer clock runs out the host has this long to tap Right, then it counts as wrong
const TIKAM_MS = 15000, WAGER_MS = 30000, GUESS_MS = 40000, FBET_MS = 40000, FWRITE_MS = 60000;
const GUESS_PTS = 300, RAPID_PTS = 100, UNDO_MAX = 25;

const ok = { ok: true };
const no = (error) => ({ ok: false, error });
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export class Game {
  static create(code, host, used = []) {
    return new Game({
      code, owner: host.id, host: { id: host.id, name: String(host.name || 'Host').slice(0, 16), emoji: host.emoji, tone: host.tone || 0 }, phase: 'lobby', players: [], score: {}, st: {}, endsAt: 0, total: 0, used: [...used], no: 0,
      settings: { mode: 'full', teams: 0, opens: 'any', clock: 15, answer: 8, penalty: true, showQ: false, goal: 10, cats: [], mix: 'my', custom: [] },
    });
  }
  constructor(s, rng = Math.random) { this.s = s; this.rng = rng; this.ev = []; this.hist = []; this.window = 250; }

  // ---------- helpers ----------
  p(id) { return this.s.players.find((p) => p.id === id); }
  emit(type, data = {}) { this.ev.push({ type, ...data }); }
  drainEvents() { const e = this.ev; this.ev = []; return e; }
  rnd(n) { return Math.floor(this.rng() * n); }
  shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  set(phase, ms, now) { this.s.phase = phase; this.s.total = ms; this.s.endsAt = ms ? now + ms : 0; }
  round() { return this.s.plan?.[this.s.ri]; }
  // a "side" is whoever scores together: one player, or a team
  sideOf(pid) { const p = this.p(pid); return p ? (this.s.settings.teams ? 't' + p.team : p.id) : null; }
  sides() {
    if (!this.s.settings.teams) return this.s.players.map((p) => ({ id: p.id, members: [p.id] }));
    const m = {};
    this.s.players.forEach((p) => { (m['t' + p.team] ||= { id: 't' + p.team, members: [] }).members.push(p.id); });
    return Object.values(m).sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  // The leader names the team: the first one in it, until the leader or the host hands that over.
  leadOf(t) { const m = this.s.players.filter((p) => p.team === t), id = this.s.leads?.[t]; return (m.find((p) => p.id === id) || m[0])?.id || null; }
  teamName(t) { return this.s.names?.[t] || TEAM_COLOURS[t]; }
  sc(side) { return this.s.score[side] || 0; }
  add(side, pts) { this.s.score[side] = this.sc(side) + pts; }
  stat(pid) { return (this.s.st[pid] ||= { right: 0, wrong: 0, steal: 0, first: 0, close: null, bet: 0 }); }
  maxBet(side, floor) { return Math.max(floor, this.sc(side)); }

  // The memory: s.used lists every question ever asked, oldest first, and the room phone keeps it between games.
  // Nothing is asked twice while there is something new. If a pool is empty, the one asked longest ago comes back.
  isNew(q) { return !this.s.used.includes(q.id); }
  ask(id) { this.s.used = this.s.used.filter((x) => x !== id); this.s.used.push(id); }
  choose(pool) {
    const f = pool.filter((q) => this.isNew(q));
    return f.length ? f[this.rnd(f.length)] : pool.slice().sort((a, b) => this.s.used.indexOf(a.id) - this.s.used.indexOf(b.id))[0];
  }
  fresh(pool) { const q = this.choose(pool); this.ask(q.id); return q; }
  asked() { // for the host's lists: which questions of each category were asked, as bits
    const u = new Set(this.s.used), out = {};
    for (const c of this.allCats()) { const m = c.qs.reduce((n, q, i) => n | (u.has(q.id) ? 1 << i : 0), 0); if (m) out[c.id] = m; }
    return out;
  }
  ownCats() {
    return this.s.settings.custom.map((c, i) => ({ id: 'own' + i, name: c.name, hint: 'Made by the host', about: 'The host wrote these questions about people and things you know.', single: false, own: true, qs: c.qs.map(([q, a], k) => ({ id: `own${i}-${c.name}-${k}`, lv: k + 1, q, a })) }));
  }
  allCats() { return [...this.ownCats(), ...CATS]; }
  // A question counts as asked when its tab is torn, not when it is dealt.
  dealCat(c, rows) {
    const took = [];
    const cells = rows.map((lv) => {
      const free = c.qs.filter((x) => !took.includes(x.id)), at = free.filter((x) => x.lv === lv), left = free.filter((x) => this.isNew(x));
      const near = Math.min(...left.map((x) => Math.abs(x.lv - lv))); // this level is used up: the nearest level that is not
      const q = this.choose(at.some((x) => this.isNew(x)) || !left.length ? (at.length ? at : free) : left.filter((x) => Math.abs(x.lv - lv) === near));
      took.push(q.id);
      return { q: q.q, a: q.a, lv: q.lv, qid: q.id, done: false, tikam: false };
    });
    const by = cells.slice().sort((a, b) => a.lv - b.lv); // still easy to hard
    return { id: c.id, name: c.name, hint: c.hint, about: c.about, single: !!c.single, cells: by };
  }
  // Order: the host's own questions, then the categories the host chose, then a surprise (never played first, and
  // four Malaysian ones to one other, unless the host wants a mix of everything).
  // Nothing comes back in the same game, or without enough new questions, unless there is nothing else.
  pickCats(n, not = [], rows = 5) {
    const s = this.s, now = s.gameCats || [], news = new Map(this.allCats().map((c) => [c.id, c.qs.filter((q) => this.isNew(q)).length]));
    const every = this.allCats().filter((c) => !not.includes(c.id)), left = every.filter((c) => news.get(c.id) >= Math.min(rows, c.qs.length));
    const last = (c) => s.usedCats.lastIndexOf(c.id);
    const mix = (l) => this.shuffle(l).sort((a, b) => news.get(b.id) / b.qs.length - news.get(a.id) / a.qs.length || last(a) - last(b));
    const blend = (l) => { // four Malaysian, one other
      if (s.settings.mix === 'all') return mix(l);
      const my = mix(l.filter((c) => c.group === 'my')), other = mix(l.filter((c) => c.group !== 'my')), out = [];
      while (my.length || other.length) out.push(...my.splice(0, 4), ...other.splice(0, 1));
      return out;
    };
    const fresh = left.filter((c) => !now.includes(c.id)), chosen = (c) => s.settings.cats.includes(c.id);
    return [...this.shuffle(fresh.filter((c) => c.own)), ...mix(fresh.filter((c) => !c.own && chosen(c))), ...blend(fresh.filter((c) => !c.own && !chosen(c))), ...left.filter((c) => now.includes(c.id)), ...mix(every.filter((c) => !left.includes(c)))].slice(0, n);
  }
  useCats(cats) { this.s.usedCats.push(...cats.map((c) => c.id)); this.s.usedCats = this.s.usedCats.slice(-120); (this.s.gameCats ||= []).push(...cats.map((c) => c.id)); }

  // ---------- lobby ----------
  addPlayer({ id, name, emoji, tone = 0, bot = false }) {
    const s = this.s, cur = this.p(id);
    name = String(name || '').trim().slice(0, 16) || 'Player';
    tone = clamp(Math.floor(Number(tone)) || 0, 0, 8); // 8 = their own recording
    if (cur) { cur.name = name; cur.emoji = /^c\d$/.test(emoji) ? emoji : cur.emoji; cur.tone = tone; return { ok: true, rejoin: true }; }
    if (id === s.host.id) { Object.assign(s.host, { name, tone, emoji: /^c\d$/.test(emoji) ? emoji : s.host.emoji }); return { ok: true, rejoin: true }; }
    if (s.phase === 'over') return no('This game just ended. Wait for the host to start a new one.');
    if (s.players.length >= MAX_PLAYERS) return no('The room is full.');
    const p = { id, name, emoji: /^c\d$/.test(emoji) ? emoji : 'c0', tone, bot, team: 0 };
    p.team = this.smallestTeam();
    s.players.push(p);
    this.emit('join', { by: id });
    return ok;
  }
  smallestTeam() {
    const c = Array(this.s.settings.teams || 1).fill(0);
    this.s.players.forEach((p) => { if (p.team < c.length) c[p.team]++; });
    return c.indexOf(Math.min(...c));
  }
  blocker() {
    const s = this.s, m = MODES[s.settings.mode], n = s.players.length;
    if (n < m.min) return `${m.name} needs at least ${m.min} player${m.min > 1 ? 's' : ''}, plus you as host`;
    if (s.settings.mode === 'rapid' && s.settings.cats.length && s.settings.cats.length + s.settings.custom.length < CATS_NEEDED.rapid) return `Choose at least ${CATS_NEEDED.rapid} categories, or none for a surprise`;
    if (s.settings.teams && this.sides().length < 2) return 'You need at least two teams with someone in them';
    return null;
  }

  // ---------- undo: every host decision can be taken back ----------
  snap(now) { this.hist.push([JSON.stringify(this.s), now]); if (this.hist.length > UNDO_MAX) this.hist.shift(); }
  undo(now) {
    const h = this.hist.pop();
    if (!h) return no('Nothing to undo.');
    const old = JSON.parse(h[0]), shift = now - h[1], cur = this.s;
    for (const p of cur.players) if (!old.players.some((q) => q.id === p.id)) old.players.push(p); // someone joined meanwhile
    if (old.endsAt) old.endsAt = Math.max(now + (old.phase === 'answer' ? 8000 : 3000), old.endsAt + shift);
    if (old.clue) { old.clue.try = (cur.clue?.try || 0) + 1000; if (old.phase === 'open') { old.clue.buzz = {}; old.clue.settleAt = 0; old.clue.openAt = now + OPEN_DELAY; } }
    old.names = cur.names; old.leads = cur.leads;
    old.used = cur.used; old.no = Math.max(old.no, cur.no);
    this.s = old;
    this.emit('undo');
    return ok;
  }

  // ---------- actions ----------
  handle(pid, a, now) {
    const s = this.s, host = pid === s.host.id, me = this.p(pid), lobby = s.phase === 'lobby';
    if (!host && !me) return no('You are not in this room.');
    if (typeof a.type !== 'string') return no('Unknown action.');
    if (a.type === 'team') {
      const who = host ? this.p(a.target) : me;
      if (!lobby) return no('Teams are locked during a game.');
      if (!who || !Number.isInteger(a.team) || a.team < 0 || a.team >= s.settings.teams) return no('That team does not exist.');
      who.team = a.team; return ok;
    }
    if (a.type === 'teamName' || a.type === 'teamLead') { // allowed at any time, it changes no points
      const t = a.team;
      if (!Number.isInteger(t) || t < 0 || t >= s.settings.teams) return no('That team does not exist.');
      if (!host && this.leadOf(t) !== pid) return no('Only the team leader can do that.');
      if (a.type === 'teamLead') {
        if (this.p(a.target)?.team !== t) return no('That player is not in this team.');
        (s.leads ||= {})[t] = a.target; this.emit('teamLead', { by: a.target, name: this.teamName(t) }); return ok;
      }
      const was = this.teamName(t), name = [...String(a.name ?? '').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, TEAM_NAME_MAX).join('').trim();
      const taken = TEAM_COLOURS.slice(0, s.settings.teams).some((c, i) => i !== t && [c, this.teamName(i)].some((x) => x.toLowerCase() === name.toLowerCase()));
      if (name && taken) return no('Another team has that name.');
      (s.names ||= {})[t] = name === TEAM_COLOURS[t] ? '' : name; // empty: back to the colour
      if (this.teamName(t) !== was) this.emit('teamName', { by: pid, was, name: this.teamName(t) });
      return ok;
    }
    if (a.type === 'leave') { if (host && pid !== s.owner) this.crown(s.owner, now, true); if (lobby && pid !== s.host.id) s.players = s.players.filter((p) => p.id !== pid); return ok; }
    if (a.type === 'pick') return this.pick(pid, host, a, now);
    if (host) {
      if (Object.hasOwn(HOST, a.type)) return HOST[a.type].call(this, a, now);
      return no('The host reads and judges, but does not play.');
    }
    if (Object.hasOwn(PLAYER, a.type)) return PLAYER[a.type].call(this, me, a, now);
    return no('Unknown action.');
  }

  // ---------- a new host ----------
  // Only the job moves (reading and judging). The room itself keeps living on the phone that opened it (s.owner).
  // The old host takes the new host's seat and team; points stay with the person and wait if they come back to play.
  crown(id, now, force = false) {
    const s = this.s, p = this.p(id);
    if (!p || p.bot) return no('That player is not here.');
    const calm = ['lobby', 'over', 'intro', 'board', 'ready', 'reveal', 'guessover'].includes(s.phase) && this.round()?.t !== 'final' && !s.only;
    if (!force && !calm && !['lobby', 'over'].includes(s.phase)) return no('Finish this question first, then change the host.');
    if (force && s.clue && ['wager', 'read', 'open', 'answer'].includes(s.phase)) this.closeClue('none', now);
    const old = s.host;
    s.players[s.players.indexOf(p)] = { id: old.id, name: old.name, emoji: old.emoji, tone: old.tone || 0, bot: false, team: p.team };
    s.host = { id: p.id, name: p.name, emoji: p.emoji, tone: p.tone };
    if (s.picker === id) s.picker = old.id;
    if (s.leads?.[p.team] === id) s.leads[p.team] = old.id;
    this.hist = []; // older steps belong to the old host
    this.emit('crown', { by: id, old: old.id });
    if (force && s.only) this.finish(now, true);
    return ok;
  }

  start(now) {
    const s = this.s;
    this.hist = [];
    Object.assign(s, { plan: PLAN[s.settings.mode].map((r) => ({ ...r })), ri: -1, score: {}, st: {}, usedCats: s.usedCats || [], gameCats: [], board: null, clue: null, guess: null, fin: null, result: null, only: null, picker: null, asked: 0, nextPts: 100 });
    this.emit('start');
    this.nextRound(now);
  }
  nextRound(now) {
    const s = this.s;
    s.ri++; s.clue = null; s.guess = null;
    const r = this.round();
    if (!r) return this.finish(now);
    if (r.t === 'board') {
      const cats = this.shuffle(this.pickCats(5, [], r.rows.length));
      this.useCats(cats);
      s.board = { mult: r.mult, rows: r.rows, cats: cats.map((c) => this.dealCat(c, r.rows)) };
      // hidden TIKAM tabs: never in the cheapest row, never two in one category
      const cols = this.shuffle([0, 1, 2, 3, 4].filter((c) => !s.board.cats[c].single)).slice(0, r.tikam);
      for (const c of cols) s.board.cats[c].cells[1 + this.rnd(r.rows.length - 1)].tikam = true;
      s.picker = this.firstPicker();
      this.set('intro', 0, now); this.emit('round');
    } else if (r.t === 'guess') { s.guess = { no: 0, of: r.n }; this.set('intro', 0, now); this.emit('round'); } else if (r.t === 'final') {
      const f = this.choose(FINALS);
      s.fin = { cat: f.cat, about: f.about, qid: f.id, q: f.q, a: f.a, bets: {}, ans: {}, sides: this.sides().map((x) => x.id), i: 0, ok: null };
      this.set('intro', 0, now); this.emit('round');
    } else if (r.t === 'rapid') this.deckClue(now); else this.set('ready', 0, now);
  }
  // the first board opens at random, after that whoever is last picks first
  firstPicker() {
    const sides = this.sides();
    const low = Math.min(...sides.map((x) => this.sc(x.id)));
    const pool = this.s.ri === 0 ? sides : sides.filter((x) => this.sc(x.id) === low);
    const m = pool[this.rnd(pool.length)].members;
    return m[this.rnd(m.length)];
  }
  begin(now) { // leave a round's title card
    const r = this.round();
    if (r.t === 'board') { this.set('board', 0, now); this.emit('board'); } else if (r.t === 'guess') this.nextGuess(now); else { if (this.s.fin.qid) this.ask(this.s.fin.qid); this.set('fbet', FBET_MS, now); this.emit('bets'); }
  }

  // ---------- board ----------
  pick(pid, host, a, now) {
    const s = this.s;
    if (s.phase !== 'board') return no('Wait for the board.');
    if (!host && pid !== s.picker) return no('It is not your turn to pick.');
    const cell = s.board.cats[a.c]?.cells[a.r], cat = s.board.cats[a.c];
    if (!cell || cell.done) return no('That one is gone.');
    this.snap(now);
    cell.done = true; this.ask(cell.qid);
    this.emit('tear', { c: a.c, r: a.r, tikam: cell.tikam });
    this.startClue({ cat: cat.name, about: cat.about, value: s.board.rows[a.r] * 100 * s.board.mult, q: cell.q, a: cell.a, single: cat.single, tikam: cell.tikam }, now);
    return ok;
  }
  startClue(c, now) {
    const s = this.s;
    s.clue = { no: ++s.no, cat: '', value: 0, q: '', a: '', single: false, tikam: false, bet: null, out: [], buzz: {}, early: {}, settleAt: 0, openAt: 0, by: null, res: null, log: [], left: s.settings.clock * 1000, try: 0, ...c };
    if (c.tikam) { s.clue.by = s.picker; this.set('wager', WAGER_MS, now); return; }
    if (s.settings.opens === 'any' || c.now) this.open(now); else this.set('read', 0, now);
  }
  deckClue(now) { // Siapa Cepat and deciders: a question from any category
    const mine = this.s.settings.cats, all = this.allCats().filter((c) => !c.single), some = all.filter((c) => c.own || mine.includes(c.id));
    const has = (l) => l.some((c) => c.qs.some((x) => x.lv <= 4 && this.isNew(x)));
    const local = all.filter((c) => c.own || c.group === 'my'), rest = all.filter((c) => !local.includes(c));
    const any = this.s.settings.mix === 'all' ? all : this.rnd(5) < 4 && has(local) ? local : has(rest) ? rest : all;
    const cats = mine.length && some.length && has(some) ? some : any, top = this.s.only ? 3 : 1 + this.rnd(4);
    // a category whose questions are used up waits until the others are used up too
    const left = cats.filter((c) => c.qs.some((x) => x.lv <= 4 && !this.s.used.includes(x.id)));
    const c = (left.length ? left : cats)[this.rnd((left.length ? left : cats).length)];
    const open = c.qs.filter((x) => x.lv <= 4 && !this.s.used.includes(x.id));
    const at = c.qs.filter((x) => x.lv === top), q = this.fresh(open.some((x) => x.lv === top) || !open.length ? at : open);
    this.s.asked++;
    this.startClue({ cat: c.name, about: c.about, value: this.s.only ? 0 : RAPID_PTS, q: q.q, a: q.a }, now);
  }
  mayBuzz(pid) {
    const c = this.s.clue, side = this.sideOf(pid);
    return !!c && !!side && !c.out.includes(side) && (!this.s.only || this.s.only.includes(side));
  }
  open(now) {
    const c = this.s.clue;
    c.buzz = {}; c.settleAt = 0; c.by = null; c.try++; c.openAt = now + OPEN_DELAY;
    this.set('open', c.left ? c.left + OPEN_DELAY : 0, now);
    this.emit('open', { again: c.log.length > 0 });
  }
  // The earliest finger wins, not the fastest network: phones send the moment they were pressed (their clock is
  // matched to the host's), and the host waits `window` ms for slower messages before it decides.
  settle(now) {
    const s = this.s, c = s.clue;
    const list = Object.entries(c.buzz).sort((x, y) => x[1] - y[1]);
    c.settleAt = 0;
    if (!list.length) return;
    const [by, at] = list[0];
    c.by = by; c.ms = Math.round(at - c.openAt); c.runner = list[1]?.[0] || null; c.gap = list[1] ? Math.round(list[1][1] - at) : null;
    if (c.left) c.left = Math.max(6000, s.endsAt - now);
    const st = this.stat(by);
    st.first++; if (c.gap != null && (st.close == null || c.gap < st.close)) st.close = c.gap;
    this.set('answer', s.settings.answer * 1000, now);
    this.emit('buzz', { by, tone: this.p(by)?.tone || 0 });
  }
  closeClue(res, now) { this.s.clue.res = res; this.set('reveal', 0, now); this.emit('reveal', { res }); }
  judge(good, now) {
    const s = this.s, c = s.clue, side = this.sideOf(c.by), pts = c.tikam ? c.bet : c.value, st = this.stat(c.by);
    const change = good ? pts : s.settings.penalty || c.tikam ? -pts : 0;
    c.late = false;
    c.log.push({ by: c.by, ok: good, pts: change });
    this.add(side, change);
    if (good) {
      st.right++; if (c.log.length > 1) st.steal++;
      s.picker = c.by;
      this.emit('right', { by: c.by });
      if (s.only) s.only = [side];
      return this.closeClue('right', now);
    }
    st.wrong++;
    c.out.push(side);
    this.emit('wrong', { by: c.by });
    if (c.tikam || c.single || !s.players.some((p) => this.mayBuzz(p.id))) return this.closeClue('none', now);
    this.open(now);
  }
  afterReveal(now) {
    const s = this.s, r = this.round();
    if (s.only) return s.only.length === 1 ? this.finish(now) : this.deckClue(now);
    s.lastClue = s.clue; s.clue = null;
    if (r.t === 'buzz') return this.set('ready', 0, now);
    if (r.t === 'rapid') return this.sides().some((x) => this.sc(x.id) >= s.settings.goal * RAPID_PTS) ? this.finish(now) : this.deckClue(now);
    if (s.board.cats.every((c) => c.cells.every((x) => x.done))) return this.nextRound(now);
    this.set('board', 0, now); this.emit('board');
  }

  // ---------- Agak-agak: closest number ----------
  nextGuess(now) {
    const s = this.s, g = s.guess;
    if (g.no >= g.of) return this.nextRound(now);
    const q = this.fresh(NUMBERS);
    s.guess = { no: g.no + 1, of: g.of, q: q.q, a: q.a, unit: q.unit, in: {}, res: null };
    this.set('guess', GUESS_MS, now); this.emit('guess');
  }
  guessOver(now) {
    const g = this.s.guess;
    const list = Object.entries(g.in).map(([side, x]) => ({ side, n: x.n, off: Math.abs(x.n - g.a) })).sort((x, y) => x.off - y.off);
    const best = list[0]?.off;
    g.res = list.map((x) => ({ ...x, pts: x.off === best ? GUESS_PTS * (x.off === 0 ? 2 : 1) : 0 }));
    g.res.forEach((x) => x.pts && this.add(x.side, x.pts));
    this.set('guessover', 0, now); this.emit('guessover', { any: !!list.length });
  }

  // ---------- the last TIKAM: bet on the category, then write the answer ----------
  startReveal(now) {
    const f = this.s.fin;
    f.order = f.sides.filter((x) => this.sides().some((y) => y.id === x)).sort((a, b) => this.sc(a) - this.sc(b)); // last place first
    f.i = 0; f.ok = null; f.log = [];
    this.set('freveal', 0, now); this.emit('freveal');
  }

  tick(now) {
    const s = this.s, c = s.clue;
    if (s.phase === 'open' && c.settleAt && (now >= c.settleAt || (s.endsAt && now >= s.endsAt))) { this.settle(now); return true; }
    if (!s.endsAt || now < s.endsAt) return false;
    this.timeout(now);
    return true;
  }
  timeout(now) {
    const s = this.s;
    switch (s.phase) {
      case 'open': this.closeClue('none', now); this.emit('timeup'); break;
      case 'answer': // first the bell, then a short moment for the host to say "that was right", then it counts as wrong
        if (!s.clue.late) { s.clue.late = true; this.set('answer', LATE_MS, now); this.emit('timeup'); } else { this.snap(now); this.judge(false, now); }
        break;
      case 'wager': s.clue.bet = Math.min(s.clue.value, this.maxBet(this.sideOf(s.clue.by), 500 * s.board.mult)); this.set('answer', TIKAM_MS, now); this.emit('bet'); break;
      case 'guess': this.guessOver(now); break;
      case 'fbet': this.set('fwrite', FWRITE_MS, now); this.emit('write'); break;
      case 'fwrite': this.emit('timeup'); this.startReveal(now); break;
      default: s.endsAt = 0;
    }
  }

  finish(now, early = false) {
    const s = this.s, sides = this.sides(), top = Math.max(...sides.map((x) => this.sc(x.id))), tied = sides.filter((x) => this.sc(x.id) === top);
    if (!early && !s.only && tied.length > 1 && s.settings.mode !== 'buzz') { // level at the top: sudden death, first right answer wins
      s.only = tied.map((x) => x.id); s.decider = true;
      this.emit('decider');
      return this.deckClue(now);
    }
    const win = s.only?.length === 1 ? s.only : tied.map((x) => x.id);
    const A = [], best = (k, title, note, low = false) => {
      const l = s.players.filter((p) => s.st[p.id]?.[k]).sort((a, b) => (low ? 1 : -1) * (s.st[a.id][k] - s.st[b.id][k]));
      if (l.length && (l.length === 1 || s.st[l[0].id][k] !== s.st[l[1].id][k])) A.push({ id: l[0].id, title, note: note(s.st[l[0].id][k]) });
    };
    best('first', 'Fastest finger', (n) => `first to press ${n} time${n > 1 ? 's' : ''}`);
    best('steal', 'Thief', (n) => `stole ${n} question${n > 1 ? 's' : ''} after someone else missed`);
    best('close', 'By a hair', (n) => `won a buzz by ${n} ms`, true);
    best('wrong', 'Trigger happy', (n) => `${n} wrong answer${n > 1 ? 's' : ''}`);
    best('bet', 'Kaki tikam', (n) => `biggest bet of the night: ${n}`);
    s.result = { win, awards: A, decider: s.only?.length === 1 };
    s.only = null; s.clue = null;
    this.set('over', 0, now); this.emit('over');
  }

  // ---------- views ----------
  viewFor(pid) {
    const s = this.s, host = pid === s.host.id, me = this.p(pid);
    if (!host && !me) return null;
    const side = this.sideOf(pid), { custom, ...set } = s.settings, r = this.round();
    const v = {
      code: s.code, phase: s.phase, host: s.host, isHost: host, mySide: side, total: s.total, no: s.no,
      players: s.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, tone: p.tone, team: p.team, bot: p.bot })),
      settings: { ...set, customN: custom.length, customNames: custom.map((c) => c.name) }, owner: s.owner, sides: this.sides().map((x) => ({ ...x, score: this.sc(x.id) })), picker: s.picker || null,
    };
    if (set.teams) v.teams = Array.from({ length: set.teams }, (_, i) => ({ name: this.teamName(i), lead: this.leadOf(i) }));
    if (host) { v.blocker = this.blocker(); v.undo = this.hist.length; }
    if (host && ['lobby', 'intro', 'board'].includes(s.phase)) { v.custom = custom; v.asked = this.asked(); }
    if (s.phase === 'lobby') return v;
    v.round = r && { t: r.t, no: s.ri + 1, of: s.plan.length, mult: r.mult || 1 };
    if (s.phase === 'over') { v.result = s.result; return v; }
    if (r?.t === 'board' && s.board) v.board = { mult: s.board.mult, rows: s.board.rows, cats: s.board.cats.map((c) => ({ id: c.id, name: c.name, hint: c.hint, about: c.about, single: c.single, done: c.cells.map((x) => x.done), ...(host ? { qids: c.cells.map((x) => x.qid) } : {}) })) };
    if (s.phase === 'ready') v.nextPts = s.nextPts;
    const c = s.clue;
    if (c) {
      const over = s.phase === 'reveal', alone = c.tikam && s.phase === 'answer';
      const seeQ = host || over || (set.showQ && (s.phase === 'open' || alone));
      v.clue = {
        no: c.no, try: c.try, cat: c.cat, about: c.about || '', value: c.value, single: c.single, tikam: c.tikam, bet: c.bet, by: c.by, out: c.out, log: c.log, res: c.res, openAt: c.openAt, late: !!c.late && s.phase === 'answer',
        gap: c.gap ?? null, runner: c.runner || null, ms: c.ms ?? null, only: s.only, q: seeQ ? c.q : null, a: host || over ? c.a : null,
        may: this.mayBuzz(pid), slow: c.early[pid] === c.try + 1 || c.early[pid] === c.try, answered: s.asked, manual: r.t === 'buzz',
      };
      if (s.phase === 'wager' && (host || pid === c.by)) v.clue.maxBet = this.maxBet(this.sideOf(c.by), 500 * s.board.mult);
    }
    const g = s.guess;
    if (g?.q) {
      const over = s.phase === 'guessover';
      v.guess = { no: g.no, of: g.of, q: g.q, unit: g.unit, a: host || over ? g.a : null, mine: g.in[side]?.n ?? null, by: g.in[side]?.by || null, inn: Object.keys(g.in), res: over ? g.res : null };
    } else if (g) v.guess = { no: 0, of: g.of };
    const f = s.fin;
    if (f && r?.t === 'final') {
      const rev = s.phase === 'freveal', cur = rev ? f.order[f.i] : null;
      v.fin = {
        cat: f.cat, about: f.about || '', q: ['fwrite', 'freveal'].includes(s.phase) || (host && s.phase !== 'intro') ? f.q : null, a: host && rev ? f.a : null, max: side ? this.maxBet(side, 500) : 0,
        bet: f.bets[side] ?? null, ans: f.ans[side] ?? null, betIn: Object.keys(f.bets), ansIn: Object.keys(f.ans),
        cur, i: f.i, of: f.order?.length || 0, curAns: cur ? f.ans[cur] || '' : null, ok: f.ok, curBet: cur && (f.ok != null || host) ? f.bets[cur] || 0 : null, log: f.log || [],
      };
      if (rev && f.i === f.order.length - 1 && f.ok != null) v.fin.a = f.a;
    }
    return v;
  }
}

const HOST = {
  settings(a) {
    const s = this.s, t = s.settings, q = a.patch || {};
    if (s.phase !== 'lobby') return no('Settings can only change in the lobby.');
    if (Object.hasOwn(MODES, q.mode)) t.mode = q.mode;
    if (CLOCKS.includes(q.clock)) t.clock = q.clock;
    if (ANSWERS.includes(q.answer)) t.answer = q.answer;
    if (GOALS.includes(q.goal)) t.goal = q.goal;
    if (['any', 'host'].includes(q.opens)) t.opens = q.opens;
    if (['my', 'all'].includes(q.mix)) t.mix = q.mix;
    for (const k of ['penalty', 'showQ']) if (typeof q[k] === 'boolean') t[k] = q[k];
    if (TEAMS_N.includes(q.teams) && q.teams !== t.teams) { t.teams = q.teams; s.players.forEach((p, i) => { p.team = t.teams ? i % t.teams : 0; }); }
    if (Array.isArray(q.cats)) t.cats = [...new Set(q.cats.filter((id) => typeof id === 'string' && catById(id)))];
    if (Array.isArray(q.custom)) t.custom = q.custom.filter((c) => c && c.name && Array.isArray(c.qs) && c.qs.length >= 5).slice(0, 10).map((c) => ({ name: String(c.name).slice(0, 22), qs: c.qs.slice(0, 5).map(([x, y]) => [String(x).slice(0, 200), String(y).slice(0, 100)]) }));
    return ok;
  },
  forget() { if (this.s.phase !== 'lobby') return no('You can do that in the lobby.'); this.s.used = []; this.s.usedCats = []; return ok; },
  shuffleTeams() { if (this.s.phase !== 'lobby') return no('Teams are locked during a game.'); this.shuffle(this.s.players).forEach((p, i) => { p.team = i % (this.s.settings.teams || 1); }); this.emit('shuffled'); return ok; },
  kick(a) { if (this.s.phase !== 'lobby') return no('You can only remove players in the lobby.'); this.s.players = this.s.players.filter((p) => p.id !== a.target); return ok; },
  start(a, now) {
    if (!['lobby', 'over'].includes(this.s.phase)) return no('A game is already running.');
    const b = this.blocker();
    if (b) return no(b);
    this.s.decider = false; this.start(now); return ok;
  },
  lobby(a, now) { this.hist = []; this.s.only = null; this.s.clue = null; this.set('lobby', 0, now); return ok; },
  end(a, now) { if (['lobby', 'over'].includes(this.s.phase)) return no('No game is running.'); this.snap(now); this.finish(now, true); return ok; },
  undo(a, now) { return this.undo(now); },
  crown(a, now) { return this.crown(a.target, now); },
  swap(a, now) { // the host does not fancy a category: take the one they point at, or a surprise
    const s = this.s, b = s.board;
    if (s.phase === 'intro' && this.round().t === 'final') { const f = this.choose(FINALS.filter((x) => x.cat !== s.fin.cat)); Object.assign(s.fin, { qid: f.id, cat: f.cat, about: f.about, q: f.q, a: f.a }); this.emit('swap'); return ok; }
    if (s.phase !== 'intro' || this.round().t !== 'board' || !b.cats[a.c]) return no('Categories can only be swapped before the board opens.');
    const on = b.cats.map((c) => c.id), n = a.to ? !on.includes(a.to) && this.allCats().find((c) => c.id === a.to) : this.pickCats(1, on, b.rows.length)[0];
    if (a.to && !n) return no('That one is already on the board.');
    if (!n) return no('No other category left.');
    const old = b.cats[a.c].cells.findIndex((x) => x.tikam);
    this.useCats([n]); b.cats[a.c] = this.dealCat(n, b.rows);
    if (old >= 0) { if (!n.single) b.cats[a.c].cells[old].tikam = true; else { const o = b.cats.find((c) => !c.single && !c.cells.some((x) => x.tikam)); if (o) o.cells[old].tikam = true; } }
    this.emit('swap'); return ok;
  },
  go(a, now) { if (this.s.phase !== 'intro') return no('Wait for this part to finish.'); this.begin(now); return ok; },
  open(a, now) { // "Open the buzzers"
    const s = this.s;
    if (s.phase === 'ready') { this.snap(now); this.startClue({ cat: '', value: s.nextPts, now: true }, now); return ok; }
    if (s.phase !== 'read') return no('The buzzers are already open.');
    this.open(now); return ok;
  },
  pts(a) { if (this.s.phase !== 'ready' || !(a.n >= 0 && a.n <= 5000)) return no('Not now.'); this.s.nextPts = Math.round(a.n); return ok; },
  judge(a, now) { if (this.s.phase !== 'answer') return no('Nobody is answering.'); this.snap(now); this.judge(!!a.ok, now); return ok; },
  giveup(a, now) { if (!['read', 'open'].includes(this.s.phase)) return no('Nothing to skip.'); this.snap(now); this.closeClue('none', now); return ok; },
  hurry(a, now) { // move a timed part on without waiting
    if (!['wager', 'guess', 'fbet', 'fwrite'].includes(this.s.phase)) return no('Nothing to skip.');
    this.snap(now); this.timeout(now); return ok;
  },
  adjust(a, now) { // fix a score by hand
    const s = this.s;
    if (['lobby', 'over'].includes(s.phase) || !this.sides().some((x) => x.id === a.side) || !Number.isFinite(a.by) || Math.abs(a.by) > 5000) return no('Not now.');
    this.snap(now); this.add(a.side, Math.round(a.by)); return ok;
  },
  give(a, now) { if (this.s.phase !== 'board' || !this.p(a.target)) return no('Only while the board is up.'); this.snap(now); this.s.picker = a.target; return ok; },
  fjudge(a, now) {
    const s = this.s, f = s.fin;
    if (s.phase !== 'freveal' || f.ok != null) return no('Already judged.');
    this.snap(now);
    const side = f.order[f.i], bet = f.bets[side] || 0;
    f.ok = !!a.ok; f.log.push({ side, ok: f.ok, bet });
    this.add(side, f.ok ? bet : -bet);
    this.emit(f.ok ? 'fright' : 'fwrong', { side }); return ok;
  },
  next(a, now) {
    const s = this.s;
    if (s.phase === 'reveal') { this.snap(now); this.afterReveal(now); return ok; }
    if (s.phase === 'guessover') { this.snap(now); this.nextGuess(now); return ok; }
    if (s.phase === 'freveal' && s.fin.ok != null) {
      this.snap(now);
      if (s.fin.i + 1 >= s.fin.order.length) this.finish(now); else { s.fin.i++; s.fin.ok = null; this.emit('freveal'); }
      return ok;
    }
    return no('Wait for this part to finish.');
  },
};

const PLAYER = {
  wanthost(me) { this.emit('wanthost', { by: me.id }); return ok; },
  buzz(me, a, now) {
    const s = this.s, c = s.clue;
    if (s.phase === 'read' && this.mayBuzz(me.id)) { c.early[me.id] = c.try + 1; return ok; }
    if (s.phase !== 'open' || !this.mayBuzz(me.id) || c.buzz[me.id]) return ok; // a late press is not an error
    let at = Number.isFinite(a.at) ? a.at : now;
    at = clamp(at, now - 1500, now); // nobody can claim to have pressed long ago
    const from = c.openAt + (c.early[me.id] === c.try ? EARLY_MS : 0);
    if (at < from) { if (at < c.openAt) c.early[me.id] = c.try; return ok; }
    c.buzz[me.id] = at;
    if (!c.settleAt) c.settleAt = now + this.window;
    if (s.players.every((p) => c.buzz[p.id] || !this.mayBuzz(p.id))) this.settle(now);
    return ok;
  },
  wager(me, a, now) {
    const s = this.s, c = s.clue;
    if (s.phase !== 'wager' || c.by !== me.id) return no('This bet is not yours.');
    const max = this.maxBet(this.sideOf(me.id), 500 * s.board.mult);
    if (!Number.isFinite(a.n)) return no('Pick a number.');
    c.bet = clamp(Math.round(a.n), 100, max);
    const st = this.stat(me.id); st.bet = Math.max(st.bet, c.bet);
    this.set('answer', TIKAM_MS, now); this.emit('bet'); return ok;
  },
  guess(me, a, now) {
    const s = this.s, g = s.guess;
    if (s.phase !== 'guess') return no('Too late.');
    if (!Number.isFinite(a.n) || a.n < 0 || a.n > 1e12) return no('Type a number.');
    g.in[this.sideOf(me.id)] = { n: a.n, by: me.id };
    this.emit('in', { by: me.id });
    if (this.sides().every((x) => g.in[x.id])) this.guessOver(now);
    return ok;
  },
  fbet(me, a, now) {
    const s = this.s, f = s.fin, side = this.sideOf(me.id);
    if (s.phase !== 'fbet') return no('Betting is closed.');
    if (!f.sides.includes(side)) return no('You joined too late for this one.');
    if (!Number.isFinite(a.n)) return no('Pick a number.');
    f.bets[side] = clamp(Math.round(a.n), 0, this.maxBet(side, 500));
    const st = this.stat(me.id); st.bet = Math.max(st.bet, f.bets[side]);
    this.emit('in', { by: me.id });
    if (f.sides.every((x) => f.bets[x] != null)) this.timeout(now);
    return ok;
  },
  fwrite(me, a, now) {
    const s = this.s, f = s.fin, side = this.sideOf(me.id);
    if (s.phase !== 'fwrite') return no('Pens down.');
    const text = String(a.text || '').trim().slice(0, 40);
    if (!f.sides.includes(side) || !text) return no('Write something first.');
    f.ans[side] = text;
    this.emit('in', { by: me.id });
    if (f.sides.every((x) => f.ans[x])) this.startReveal(now);
    return ok;
  },
};
