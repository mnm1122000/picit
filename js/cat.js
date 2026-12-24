// One category: 10 questions, two per level, easy to hard (100, 100, 200, 200 … 500, 500). A line is "Question|Answer".
// group: my, world or fun. hint: a few words. about: one or two sentences the players can read.
// single = one try only (an either/or question can't be stolen fairly).
export const C = (id, name, group, hint, about, lines, single = false) => ({ id, name, group, hint, about, single, qs: lines.trim().split('\n').map((l, i) => { const [q, a] = l.split('|'); return { id: id + i, lv: Math.floor(i / 2) + 1, q: q.trim(), a: a.trim() }; }) });
