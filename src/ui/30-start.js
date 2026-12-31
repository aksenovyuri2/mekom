// --- Новая партия ------------------------------------------------------------
function begin(o) {
  const seed = (Math.random() * 2 ** 31) | 0, R = Brain.rng(seed + 5), mixUp = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lv = mixUp(Brain.TABLES[o.table]), st = mixUp([0, 0, 1, 1, 2, 3, 3]), P0 = M.REF;
  G = unpack({ v: 1, seed, name: o.name || 'Моя фирма', names: mixUp(NAMES).slice(0, 7), table: o.table, scen: o.scen, T: o.T, timer: o.timer, till: Date.now() + o.timer * 6e4, hints: o.hints, cup: o.cup ?? null,
    bots: [null, ...lv.map((l, i) => ({ lv: l, style: st[i] }))], moves: [], sealed: null, pub: null, own: null, survey: null, as: null, draft: { p: P0.p, q: P0.q, m: P0.m, c: P0.c, r: P0.r }, done: false });
  tab = 'sum'; view = null; wait = false; late = ''; save(); show('game'); think();
}
const nameOf = i => i === ME ? G.name : G.names[i - 1];
const ranks = R => { const o = R.firms.map((_, i) => i).sort((a, b) => R.firms[b].rif - R.firms[a].rif || a - b), p = []; o.forEach((i, k) => { p[i] = k + 1; }); return { o, p }; };

function show(id) { for (const k of ['home', 'game', 'final']) E(k).hidden = k !== id; scrollTo(0, 0); shut = Date.now(); if (id === 'home') home(); else if (id === 'game') { news(); steps(); dial(); desk(true); tabs(); pane(); } else final(); }

