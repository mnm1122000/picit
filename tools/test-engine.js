// Rule tests + random full games:  node tools/test-engine.js
import assert from 'node:assert/strict';
import { Game, MODES, OPEN_DELAY, LATE_MS } from '../js/engine.js';
import { CATS, NUMBERS, FINALS, GROUPS } from '../js/questions.js';
import { NOTES } from '../js/notes.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
const room = (count, patch = {}) => {
  const g = Game.create('ABCDE', { id: 'h', name: 'Host', emoji: 'c0' });
  for (let i = 0; i < count; i++) g.addPlayer({ id: 'p' + i, name: 'P' + i, emoji: 'c1', tone: i });
  assert.ok(g.handle('h', { type: 'settings', patch }, 0).ok);
  return g;
};
const act = (g, pid, type, x = {}, now = 0) => g.handle(pid, { type, ...x }, now);
const toBoard = (g) => { assert.ok(act(g, 'h', 'start').ok); assert.ok(act(g, 'h', 'go').ok); };
const plain = (g) => { const b = g.s.board; for (let c = 0; c < 5; c++) for (let r = 0; r < b.rows.length; r++) if (!b.cats[c].cells[r].tikam && !b.cats[c].cells[r].done && !b.cats[c].single) return { c, r }; };
const buzz = (g, pid, at, now) => act(g, pid, 'buzz', { at }, now);

test('question bank is clean', () => {
  const ids = new Set(), qs = new Set();
  assert.equal(CATS.length, 85); assert.ok(CATS.filter((c) => c.group === 'my').length >= 60); assert.ok(CATS.every((c) => NOTES[c.id]?.say && NOTES[c.id]?.eg), 'every category has notes for the host');
  for (const c of CATS) {
    assert.equal(c.qs.length, 10, c.name); assert.ok(c.name.length <= 18, c.name); assert.ok(GROUPS[c.group] && c.hint && c.about.length > 15, c.name);
    for (const q of c.qs) { assert.ok(q.q && q.a, JSON.stringify(q)); assert.ok(!ids.has(q.id)); ids.add(q.id); const k = c.id + q.q; assert.ok(!qs.has(k)); qs.add(k); }
  }
  assert.ok(NUMBERS.length >= 20 && NUMBERS.every((x) => x.q && x.a > 0)); assert.ok(FINALS.length >= 15 && FINALS.every((x) => x.cat && x.about && x.q && x.a));
});
test('the earliest finger wins even when its message arrives last', () => {
  const g = room(3); toBoard(g); act(g, 'h', 'pick', plain(g), 1000);
  const o = g.s.clue.openAt; assert.equal(o, 1000 + OPEN_DELAY);
  buzz(g, 'p0', o + 300, o + 340); buzz(g, 'p1', o + 180, o + 500);
  assert.equal(g.s.phase, 'open'); g.tick(o + 600);
  assert.equal(g.s.phase, 'answer'); assert.equal(g.s.clue.by, 'p1'); assert.equal(g.s.clue.gap, 120); assert.equal(g.s.clue.runner, 'p0');
});
test('a phone cannot claim a time long before its message', () => {
  const g = room(3); toBoard(g); act(g, 'h', 'pick', plain(g), 0);
  buzz(g, 'p0', OPEN_DELAY + 1, 10000); assert.equal(g.s.clue.buzz.p0, 8500);
  buzz(g, 'p1', 99999, 10001); assert.equal(g.s.clue.buzz.p1, 10001);
});
test('wrong costs points, others can steal, right takes the board', () => {
  const g = room(3); toBoard(g); const k = plain(g); act(g, 'h', 'pick', k, 0);
  const val = g.s.clue.value;
  buzz(g, 'p0', 500, 500); g.tick(900); act(g, 'h', 'judge', { ok: false }, 1000);
  assert.equal(g.sc('p0'), -val); assert.equal(g.s.phase, 'open');
  buzz(g, 'p0', 2000, 2000); assert.equal(g.s.clue.buzz.p0, undefined, 'locked out');
  buzz(g, 'p1', 2100, 2100); g.tick(2600); act(g, 'h', 'judge', { ok: true }, 3000);
  assert.equal(g.sc('p1'), val); assert.equal(g.s.picker, 'p1'); assert.equal(g.s.st.p1.steal, 1);
  act(g, 'h', 'next', {}, 3100); assert.equal(g.s.phase, 'board');
  assert.ok(!act(g, 'p2', 'pick', plain(g)).ok); assert.ok(act(g, 'p1', 'pick', plain(g)).ok);
});
test('no penalty setting', () => {
  const g = room(2, { penalty: false }); toBoard(g); act(g, 'h', 'pick', plain(g), 0);
  buzz(g, 'p0', 500, 500); g.tick(900); act(g, 'h', 'judge', { ok: false }, 1000); assert.equal(g.sc('p0'), 0);
});
test('host opens the buzzers: pressing early slows you down', () => {
  const g = room(2, { opens: 'host' }); toBoard(g); act(g, 'h', 'pick', plain(g), 0);
  assert.equal(g.s.phase, 'read'); buzz(g, 'p0', 10, 10); assert.ok(g.viewFor('p0').clue.slow);
  act(g, 'h', 'open', {}, 100); const o = g.s.clue.openAt;
  buzz(g, 'p0', o + 100, o + 100); assert.equal(g.s.clue.buzz.p0, undefined);
  buzz(g, 'p0', o + 700, o + 700); assert.equal(g.s.clue.buzz.p0, o + 700);
});
test('players never receive an answer or a hidden question early', () => {
  for (const showQ of [false, true]) {
    const g = room(3, { showQ }); toBoard(g); const k = plain(g), cell = g.s.board.cats[k.c].cells[k.r];
    const sees = (p, t) => JSON.stringify(g.viewFor(p)).includes(JSON.stringify(t).slice(1, -1));
    assert.ok(!sees('p0', cell.q)); act(g, 'h', 'pick', k, 0);
    assert.equal(sees('p0', cell.q), showQ); assert.equal(g.viewFor('p0').clue.a, null); assert.equal(g.viewFor('h').clue.a, cell.a);
    buzz(g, 'p0', 500, 500); g.tick(900); assert.equal(g.viewFor('p1').clue.q, null, 'question hides while someone answers');
    act(g, 'h', 'judge', { ok: true }, 1000); assert.equal(g.viewFor('p1').clue.a, cell.a);
    assert.ok(!JSON.stringify(g.viewFor('p1')).includes('tikam":true'), 'hidden wager tabs stay hidden');
  }
});
test('TIKAM: only the finder plays, bet is capped, wrong always costs', () => {
  const g = room(3, { penalty: false }); toBoard(g); const b = g.s.board;
  const c = b.cats.findIndex((x) => x.cells.some((y) => y.tikam)), r = b.cats[c].cells.findIndex((y) => y.tikam);
  assert.ok(r >= 1); const me = g.s.picker, other = g.s.players.find((p) => p.id !== me).id;
  act(g, me, 'pick', { c, r }, 0); assert.equal(g.s.phase, 'wager');
  assert.ok(!act(g, other, 'wager', { n: 100 }).ok); act(g, me, 'wager', { n: 99999 }, 10); assert.equal(g.s.clue.bet, 500);
  assert.equal(g.s.phase, 'answer'); act(g, 'h', 'judge', { ok: false }, 20); assert.equal(g.sc(me), -500); assert.equal(g.s.phase, 'reveal');
});
test('either/or categories allow no steal', () => {
  const g = room(3); toBoard(g); g.s.board.cats[0].single = true; g.s.board.cats[0].cells[0].tikam = false;
  act(g, 'h', 'pick', { c: 0, r: 0 }, 0); buzz(g, 'p0', 500, 500); g.tick(900); act(g, 'h', 'judge', { ok: false }, 1000); assert.equal(g.s.phase, 'reveal');
});
test('undo takes back a wrong ruling, and keeps people who joined since', () => {
  const g = room(2); toBoard(g); act(g, 'h', 'pick', plain(g), 0); buzz(g, 'p0', 500, 500); g.tick(900);
  act(g, 'h', 'judge', { ok: false }, 1000); g.addPlayer({ id: 'new', name: 'New', emoji: 'c2' });
  assert.ok(act(g, 'h', 'undo', {}, 5000).ok); assert.equal(g.s.phase, 'answer'); assert.equal(g.s.clue.by, 'p0'); assert.equal(g.sc('p0'), 0); assert.ok(g.p('new')); assert.ok(g.s.endsAt > 5000);
  act(g, 'h', 'judge', { ok: true }, 6000); assert.ok(g.sc('p0') > 0);
});
test('teams share a score and a lockout', () => {
  const g = room(4, { teams: 2 }); toBoard(g); act(g, 'h', 'pick', plain(g), 0);
  buzz(g, 'p0', 500, 500); g.tick(900); act(g, 'h', 'judge', { ok: false }, 1000);
  assert.ok(!g.mayBuzz('p2')); assert.ok(g.mayBuzz('p1')); assert.ok(g.sc('t0') < 0);
});
test('the team leader names the team, the colour stays, nobody else can', () => {
  const g = room(5, { teams: 2 }), nm = (pid, team, name) => act(g, pid, 'teamName', { team, name }).ok, T = () => g.viewFor('p3').teams;
  assert.deepEqual(T(), [{ name: 'Red', lead: 'p0' }, { name: 'Blue', lead: 'p1' }]);
  assert.ok(nm('p0', 0, '  Geng \n Mamak  ')); assert.equal(T()[0].name, 'Geng Mamak');
  assert.ok(!nm('p2', 0, 'X')); assert.ok(!nm('p0', 1, 'X')); assert.ok(!nm('p1', 1, 'geng mamak')); assert.ok(!nm('p1', 1, 'red')); assert.ok(!nm('h', 2, 'X')); assert.ok(!nm('h', 'x', 'X'));
  assert.ok(nm('h', 1, 'A very long team name')); assert.equal(T()[1].name.length, 14);
  assert.ok(!act(g, 'p0', 'teamLead', { team: 0, target: 'p1' }).ok); assert.ok(act(g, 'p0', 'teamLead', { team: 0, target: 'p2' }).ok); assert.equal(T()[0].lead, 'p2'); assert.ok(!nm('p0', 0, 'Mine'));
  act(g, 'p2', 'team', { team: 1 }); assert.equal(T()[0].lead, 'p0'); // the leader left: the next one leads
  toBoard(g); act(g, 'h', 'pick', plain(g), 0); assert.ok(nm('p0', 0, 'Baru')); assert.ok(act(g, 'h', 'undo').ok); assert.equal(T()[0].name, 'Baru'); // undo keeps names
  assert.ok(nm('p0', 0, '')); assert.equal(T()[0].name, 'Red');
});
test('Agak-agak: closest wins, exact pays double', () => {
  const g = room(3, { mode: 'quick' }); act(g, 'h', 'start'); g.nextRound(0); act(g, 'h', 'go');
  const a = g.s.guess.a; act(g, 'p0', 'guess', { n: a + 5 }); act(g, 'p1', 'guess', { n: a - 5 }); assert.equal(g.viewFor('p0').guess.a, null); act(g, 'p2', 'guess', { n: a + 50 });
  assert.deepEqual([g.sc('p0'), g.sc('p1'), g.sc('p2')], [300, 300, 0]);
  const h = room(2, { mode: 'quick' }); act(h, 'h', 'start'); h.nextRound(0); act(h, 'h', 'go'); act(h, 'p0', 'guess', { n: h.s.guess.a }); act(h, 'p1', 'guess', { n: 1 }); assert.equal(h.sc('p0'), 600);
});
test('final: bets are capped, last place is revealed first, tie goes to a decider', () => {
  const g = room(2, { mode: 'quick' }); act(g, 'h', 'start'); g.nextRound(0); g.nextRound(0); g.s.score = { p0: 800, p1: -200 }; act(g, 'h', 'go');
  assert.equal(g.s.phase, 'fbet'); assert.equal(g.viewFor('p0').fin.q, null);
  act(g, 'p0', 'fbet', { n: 5000 }); act(g, 'p1', 'fbet', { n: 5000 }); assert.deepEqual(g.s.fin.bets, { p0: 800, p1: 500 });
  act(g, 'p0', 'fwrite', { text: 'x' }); act(g, 'p1', 'fwrite', { text: 'y' });
  assert.deepEqual(g.s.fin.order, ['p1', 'p0']); act(g, 'h', 'fjudge', { ok: true }); assert.equal(g.sc('p1'), 300); act(g, 'h', 'next'); g.s.score.p0 = 1100; act(g, 'h', 'fjudge', { ok: false }); act(g, 'h', 'next', {}, 0);
  assert.ok(g.s.only.length === 2 && g.s.phase === 'open');
  const o = g.s.clue.openAt; buzz(g, 'p1', o + 9, o + 9); g.tick(o + 999); act(g, 'h', 'judge', { ok: true }, o + 1000); act(g, 'h', 'next', {}, o + 1100);
  assert.equal(g.s.phase, 'over'); assert.deepEqual(g.s.result.win, ['p1']);
});
test('own categories always reach the board', () => {
  const custom = [{ name: 'Our Office', qs: Array.from({ length: 5 }, (_, i) => ['Q' + i, 'A' + i]) }, { name: 'Too short', qs: [['a', 'b']] }];
  const g = room(2, { custom }); toBoard(g); assert.equal(g.s.settings.custom.length, 1); assert.ok(g.s.board.cats.some((c) => c.name === 'Our Office'));
  assert.ok(!JSON.stringify(g.viewFor('p0')).includes('Q3'));
});
test('the answer clock: a bell, a short moment for the host, then wrong and open for the others', () => {
  const g = room(3); toBoard(g); act(g, 'h', 'pick', plain(g), 0); buzz(g, 'p0', 500, 500); g.tick(900);
  const end = g.s.endsAt; assert.equal(end, 900 + 8000); g.tick(end); assert.equal(g.s.phase, 'answer'); assert.ok(g.viewFor('h').clue.late);
  g.tick(end + LATE_MS); assert.equal(g.s.phase, 'open'); assert.ok(g.sc('p0') < 0); assert.ok(!g.mayBuzz('p0') && g.mayBuzz('p1'));
  assert.ok(act(g, 'h', 'undo', {}, end + 5000).ok); assert.equal(g.sc('p0'), 0); act(g, 'h', 'judge', { ok: true }, end + 5100); assert.ok(g.sc('p0') > 0);
});
test('the host chooses categories: all of them get played, own ones first', () => {
  const cats = CATS.slice(3, 13).map((c) => c.id);
  for (let k = 0; k < 30; k++) {
    const g = room(2, { cats: [...cats, 'nope', cats[0]] }); assert.equal(g.s.settings.cats.length, 10); toBoard(g);
    const one = g.s.board.cats.map((c) => c.id); g.nextRound(0); g.nextRound(0); assert.deepEqual([...one, ...g.s.board.cats.map((c) => c.id)].sort(), [...cats].sort());
  }
  const h = room(2, { cats: cats.slice(0, 2), mode: 'quick' }); act(h, 'h', 'start'); const on = h.s.board.cats.map((c) => c.id); assert.ok(cats.slice(0, 2).every((c) => on.includes(c)));
  const to = CATS.find((c) => !on.includes(c.id)).id; assert.ok(act(h, 'h', 'swap', { c: 2, to }).ok); assert.equal(h.s.board.cats[2].id, to); assert.ok(!act(h, 'h', 'swap', { c: 1, to }).ok);
  const r = room(2, { mode: 'rapid', cats: cats.slice(0, 2) }); assert.ok(!act(r, 'h', 'start').ok);
  const names = new Set(CATS.filter((c) => cats.slice(0, 3).includes(c.id)).map((c) => c.name));
  act(r, 'h', 'settings', { patch: { cats: cats.slice(0, 3) } }); assert.ok(act(r, 'h', 'start').ok);
  const seen = new Set(); for (let i = 0; i < 24; i++) { assert.ok(names.has(r.s.clue.cat)); assert.ok(!seen.has(r.s.clue.q), 'repeat'); seen.add(r.s.clue.q); act(r, 'h', 'giveup'); act(r, 'h', 'next'); }
});
test('a new host: seat, team and pick move over, points wait, answers follow the job', () => {
  const g = room(4, { teams: 2 }); toBoard(g); g.s.picker = 'p1'; g.s.score = { t0: 100, t1: 200 };
  assert.ok(!act(g, 'p1', 'crown', { target: 'p1' }).ok); assert.ok(!act(g, 'h', 'crown', { target: 'zzz' }).ok);
  assert.ok(act(g, 'h', 'crown', { target: 'p1' }).ok); assert.equal(g.s.host.id, 'p1'); assert.equal(g.p('h').team, 1); assert.equal(g.s.picker, 'h'); assert.equal(g.s.players.length, 4);
  act(g, 'p1', 'pick', plain(g), 0); assert.ok(g.viewFor('p1').clue.a); assert.equal(g.viewFor('h').clue.a, null); assert.ok(!act(g, 'h', 'judge', { ok: true }).ok);
  assert.ok(!act(g, 'p1', 'crown', { target: 'h' }).ok, 'not in the middle of a question');
  buzz(g, 'h', 500, 500); g.tick(900); assert.equal(g.s.clue.by, 'h');
  assert.ok(g.crown('h', 1000, true).ok, 'the room phone can take it back'); assert.equal(g.s.phase, 'reveal'); assert.ok(act(g, 'h', 'next', {}, 1100).ok);
  const k = room(3); act(k, 'h', 'crown', { target: 'p0' }); assert.ok(k.addPlayer({ id: 'p0', name: 'Again', emoji: 'c3', tone: 8 }).ok); assert.equal(k.s.host.name, 'Again');
  act(k, 'p0', 'leave'); assert.equal(k.s.host.id, 'h'); assert.ok(!k.p('p0'));
});
test('the memory: nothing is asked twice, across games and rooms, until everything was asked', () => {
  let used = [], seen = new Set(), games = 0;
  const playAll = (g) => { for (const cat of g.s.board.cats) for (const x of cat.cells) if (!x.done) { act(g, 'h', 'pick', { c: g.s.board.cats.indexOf(cat), r: cat.cells.indexOf(x) }); assert.ok(!seen.has(x.qid), 'asked twice: ' + x.q); seen.add(x.qid); g.s.phase = 'board'; } };
  while (games < 16) { // 16 full shows are 800 of the 850 questions
    const g = Game.create('ABCDE', { id: 'h', name: 'H', emoji: 'c0' }, used); g.addPlayer({ id: 'p0', name: 'A', emoji: 'c1' }); g.addPlayer({ id: 'p1', name: 'B', emoji: 'c1' });
    act(g, 'h', 'start'); act(g, 'h', 'go'); playAll(g); g.nextRound(0); g.nextRound(0); act(g, 'h', 'go'); playAll(g); used = g.s.used; games++;
  }
  assert.equal(seen.size, 800);
  const g = room(2); act(g, 'h', 'start'); assert.equal(g.s.used.length, 0, 'a dealt question is not asked yet');
  const k = g.s.board.cats[0]; act(g, 'h', 'go'); act(g, 'h', 'pick', { c: 0, r: 0 }); assert.deepEqual(g.s.used, [k.cells[0].qid]);
  g.s.phase = 'board'; const v = g.viewFor('h'); assert.equal(Object.keys(v.asked).join(), k.id); assert.equal(v.board.cats[0].qids.length, 5); assert.equal(g.viewFor('p0').asked, undefined); assert.equal(g.viewFor('p0').board.cats[0].qids, undefined);
  assert.ok(!act(g, 'h', 'forget').ok); g.s.phase = 'lobby'; assert.ok(!act(g, 'p0', 'forget').ok); assert.ok(act(g, 'h', 'forget').ok); assert.equal(g.s.used.length, 0);
  const f = Game.create('ABCDE', { id: 'h', name: 'H', emoji: 'c0' }, CATS.find((c) => c.id === 'meme').qs.map((q) => q.id)); f.addPlayer({ id: 'p0', name: 'A', emoji: 'c1' }); f.addPlayer({ id: 'p1', name: 'B', emoji: 'c1' });
  act(f, 'h', 'settings', { patch: { cats: ['meme'] } }); act(f, 'h', 'start'); assert.ok(!f.s.board.cats.some((c) => c.id === 'meme'), 'a used up category stays away');
});
test('a surprise board is mostly Malaysian, unless the host wants everything', () => {
  let my = 0, all = 0; const count = (g) => { act(g, 'h', 'start'); return g.s.board.cats.filter((c) => CATS.find((x) => x.id === c.id).group === 'my').length; };
  for (let i = 0; i < 60; i++) { const a = count(room(2)); assert.equal(a, 4); my += a; all += count(room(2, { mix: 'all' })); }
  assert.ok(all < my + 30);
});
test('strange actions are refused', () => {
  const g = room(2);
  for (const type of ['constructor', 'finish', null, '__proto__', 'judge', 'start', 'undo']) assert.ok(!g.handle('p1', { type }, 0).ok);
  assert.ok(!g.handle('nobody', { type: 'buzz' }, 0).ok); assert.ok(!act(g, 'h', 'buzz').ok);
});

let games = 0;
const R = (k) => Math.floor(Math.random() * k);
for (const mode of Object.keys(MODES)) for (let size = MODES[mode].min; size <= 12; size++) for (let k = 0; k < 12; k++) {
  const g = room(size, { mode, teams: size >= 4 ? [0, 2, 3, 4][k % 4] : 0, opens: k % 2 ? 'any' : 'host', clock: [10, 15, 30, 0][k % 4], cats: k % 3 ? [] : CATS.slice(k, k + 6).map((c) => c.id), penalty: k % 5 !== 0, showQ: k % 2 === 0, goal: 5 });
  let now = 0, steps = 0, rounds = 0;
  assert.ok(act(g, 'h', 'start', {}, now).ok);
  while (g.s.phase !== 'over') {
    assert.ok(++steps < 9000, 'stuck in ' + mode + ' ' + g.s.phase);
    now += R(1500);
    if (steps % 50 === 0) g.s = JSON.parse(JSON.stringify(g.s)); // host page reload
    if (mode === 'buzz' && g.s.phase === 'ready' && ++rounds > 12) act(g, g.s.host.id, 'end', {}, now);
    if (steps % 90 === 0) act(g, g.s.host.id, 'crown', { target: g.s.players[R(size)].id }, now);
    const H = g.s.host.id, p = g.s.players[R(size)].id, b = g.s.board;
    const m = [['buzz', { at: now - R(200) }], ['wager', { n: R(3000) }], ['guess', { n: R(5000) }], ['fbet', { n: R(9000) }], ['fwrite', { text: 'x' }], ['pick', { c: R(5), r: R(5) }]][R(6)];
    act(g, p, m[0], m[1], now); g.tick(now);
    const h = [['go'], ['open'], ['judge', { ok: Math.random() < 0.6 }], ['next'], ['fjudge', { ok: Math.random() < 0.5 }], ['pick', { c: R(5), r: b ? R(b.rows.length) : 0 }], ['swap', { c: R(5) }], ...(Math.random() < 0.05 ? [['undo'], ['giveup'], ['hurry'], ['adjust', { side: g.sides()[0].id, by: 100 }]] : [])];
    const [t, x] = h[R(h.length)]; act(g, H, t, x || {}, now);
    for (const y of [H, ...g.s.players.map((q) => q.id)]) assert.ok(g.viewFor(y));
  }
  assert.ok(Object.values(g.s.score).every(Number.isFinite)); assert.ok(g.s.result.win.length); games++;
}
console.log(`\n${n} tests + ${games} random full games passed`);
