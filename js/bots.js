// PICIT! — test players (?dev=1 and the test bench). They only press buttons; the host still judges.
export function think(g, id, now, mem, act) {
  const s = g.s, key = s.phase + s.no + '/' + (s.clue?.try ?? s.guess?.no ?? '') + s.ri;
  if (mem.key !== key) { mem.key = key; mem.at = now + 700 + Math.random() * 2600; mem.done = false; }
  if (mem.done || now < mem.at) return;
  const c = s.clue, side = g.sideOf(id);
  mem.done = true;
  if (s.phase === 'board' && s.picker === id) {
    const open = []; s.board.cats.forEach((k, i) => k.cells.forEach((x, r) => { if (!x.done) open.push({ c: i, r }); }));
    act({ type: 'pick', ...open[Math.floor(Math.random() * open.length)] });
  } else if (s.phase === 'open' && g.mayBuzz(id) && Math.random() < 0.7) act({ type: 'buzz' });
  else if (s.phase === 'wager' && c.by === id) act({ type: 'wager', n: 100 * (1 + Math.floor(Math.random() * 9)) });
  else if (s.phase === 'guess') act({ type: 'guess', n: Math.round(s.guess.a * (0.6 + Math.random() * 0.8)) });
  else if (s.phase === 'fbet') act({ type: 'fbet', n: Math.round((Math.random() * g.maxBet(side, 500)) / 50) * 50 });
  else if (s.phase === 'fwrite') act({ type: 'fwrite', text: Math.random() < 0.5 ? s.fin.a.slice(0, 40) : 'No idea' });
}
