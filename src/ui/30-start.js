// --- Новая партия ------------------------------------------------------------
// Всё, кроме решений игрока, выводится из seed: тот же номер даёт тот же рынок, имена и рассадку
function begin(o) {
  const seed = o.seed ?? (Math.random() * 2 ** 31) | 0, R = Brain.rng(seed + 77), pool = [...NAMES], { p, q, m, c, r } = M.REF;
  G = unpack({ v: 2, e: Game.E, id: o.id ?? seed, born: Date.now(), kind: o.kind || (o.cup != null ? 'cup' : 'free'), seed, table: o.table, scen: o.scen, T: o.T, timer: o.timer, till: Date.now() + o.timer * 6e4, hints: o.hints, cup: o.cup ?? null,
    name: o.name || 'Моя фирма', names: Array.from({ length: 7 }, () => pool.splice(Math.floor(R() * pool.length), 1)[0]), bots: Brain.seats(o.table, seed), moves: [], draft: { p, q, m, c, r }, fc: [], script: o.script, was: o.was, done: false });
  if (G.script) G.draft = replay();
  const old = mem.get(slot(G)); if (old?.v > 2) mem.put(slot(G) + '.v' + old.v, old); // запись более новой игры не затираем
  tab = 'sum'; view = null; wait = false; late = ''; tuned = 0; save(); show('game'); think();
}
// Партия, которая лежит в слоте. Засчитанную на другом устройстве незаконченной не считаем
function held(k) { const g = unpack(mem.get(k)); return g && (g.done || !counted(g)) ? g : null; }
function resume(k) { G = held(k); if (!G) { home(); return; } show(G.done ? 'final' : 'game'); think(); }
// Новая партия в слоте k. Бросить начатую стоит последнего места, до первого закрытого периода и в повторе бесплатно
let busy = false;
async function fresh(k, go) {
  if (busy) return; busy = true; await Promise.race([cloud.wait, new Promise(f => setTimeout(f, 3000))]); busy = false; // партия с другого устройства могла ещё не прочитаться
  const g = held(k), play = () => { hush(); G = null; go(); };
  if (!g || g.done || !g.moves.length || g.kind === 'repeat') { play(); return; }
  const { delta } = Game.rate({ rating: PROF.rating, table: g.table, hints: g.hints, pl: N });
  ask('Бросить партию?', `Идёт период ${g.S.t + 1} из ${g.T}, вы на ${ranks(g.hist[g.S.t]).p[ME]}-м месте. Если начать другую, эта засчитается как ${N}-е место: рейтинг ${num(PROF.rating)} станет ${num(PROF.rating + delta)}.${g.cup != null ? ' Кубок начнётся с отборочного тура.' : ''} Доиграете, увидите разбор: в каком периоде партия ушла.`,
    'Доиграть', () => resume(k), 'Бросить и начать другую', () => { note(g, { pl: N, rif: null, delta, left: true }, () => { if (g.cup != null) PROF.cup = 0; }); play(); });
}
function ask(h, p, y, onY, n, onN) { const D = E('dlg'); E('dh').textContent = h; E('dp').textContent = p; for (const [b, t, f] of [['dy', y, onY], ['dn', n, onN]]) { E(b).textContent = t; E(b).onclick = () => { D.close(); f(); }; } D.onclick = e => { if (e.target === D) D.close(); }; if (!D.open) D.showModal(); }
const nameOf = i => i === ME ? G.name : G.names[i - 1];
const ranks = R => { const o = R.firms.map((_, i) => i).sort((a, b) => R.firms[b].rif - R.firms[a].rif || a - b), p = []; o.forEach((i, k) => { p[i] = k + 1; }); return { o, p }; };

function show(id) { if (id !== 'final') calm(); for (const k of ['home', 'game', 'final']) E(k).hidden = k !== id; scrollTo(0, 0); shut = Date.now(); if (id === 'home') { open = all = false; home(); } else if (id === 'game') { news(); steps(); dial(); desk(true); tabs(); pane(); } else final(); }

