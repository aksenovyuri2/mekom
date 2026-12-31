// --- Новая партия ------------------------------------------------------------
// Всё, кроме решений игрока, выводится из seed: тот же номер даёт тот же рынок, имена и рассадку
function begin(o) {
  const seed = o.seed ?? (Math.random() * 2 ** 31) | 0, R = Brain.rng(seed + 77), pool = [...NAMES], { p, q, m, c, r } = M.REF;
  G = unpack({ v: 2, e: Game.E, id: o.id ?? seed, kind: o.kind || (o.cup != null ? 'cup' : 'free'), seed, table: o.table, scen: o.scen, T: o.T, timer: o.timer, till: Date.now() + o.timer * 6e4, hints: o.hints, cup: o.cup ?? null,
    name: o.name || 'Моя фирма', names: Array.from({ length: 7 }, () => pool.splice(Math.floor(R() * pool.length), 1)[0]), bots: Brain.seats(o.table, seed), moves: [], draft: { p, q, m, c, r }, fc: [], done: false });
  tab = 'sum'; view = null; wait = false; late = ''; save(); show('game'); think();
}
const nameOf = i => i === ME ? G.name : G.names[i - 1];
const ranks = R => { const o = R.firms.map((_, i) => i).sort((a, b) => R.firms[b].rif - R.firms[a].rif || a - b), p = []; o.forEach((i, k) => { p[i] = k + 1; }); return { o, p }; };

function show(id) { for (const k of ['home', 'game', 'final']) E(k).hidden = k !== id; scrollTo(0, 0); shut = Date.now(); if (id === 'home') home(); else if (id === 'game') { news(); steps(); dial(); desk(true); tabs(); pane(); } else final(); }

