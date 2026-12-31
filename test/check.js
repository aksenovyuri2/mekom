// Общее для проверок. ok печатает «ok» или «ПЛОХО», при ошибке процесс завершается с кодом 1
const { Model: M } = require('../src/model.js'), { Brain: B } = require('../src/brain.js'), { Scenario: C } = require('../src/scenario.js'), { Game: G } = require('../src/game.js'), { Review: V } = require('../src/review.js');
const ok = (good, text) => { console.log((good ? 'ok     ' : 'ПЛОХО  ') + text); if (!good) process.exitCode = 1; return good; };
const clone = x => JSON.parse(JSON.stringify(x)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const finite = x => typeof x === 'number' ? Number.isFinite(x) : x && typeof x === 'object' ? Object.values(x).every(finite) : true;
// Соперники за столом: как их рассадит игра
function seats(table, seed) {
  if (B.seats) return B.seats(table, seed);
  const R = B.rng(seed + 5), mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lv = mix(B.TABLES[table]), st = mix([0, 0, 1, 1, 2, 3, 3]); return [null, ...lv.map((l, i) => ({ lv: l, style: st[i] }))];
}
// Простой игрок: вложения по правилу v, цена по прогнозу. sw - до какой доли партии он вкладывает
const SIMPLE = { sw: .5, m0: 3000, m1: 8000, c0: 11000, r0: 7000 };
const rule = v => ({ t, T, f, x, sc }) => {
  const early = (t - 1) / (T - 1) < v.sw, P = sc.at(t), S = x.S;
  const d = B.fit(S, 0, { p: 40, q: Math.max(0, f.K / 40 * (early ? .9 : .82) - f.inv), m: early ? v.m0 : v.m1, c: early ? v.c0 : 3000, r: early ? v.r0 : 0 }, P);
  let best = -Infinity, p = d.p; for (let y = 6; y <= 140; y += y < 60 ? 1 : 3) { const z = G.guess({ ...x, d: { ...d, p: y } }).profit; if (z > best) { best = z; p = y; } }
  return { ...d, p };
};
// Партия целиком через договор функций. who(ход) → решение игрока. rivals: 'bots' или функция вместо ботов
function play({ scen, T = 8, seed, e = 2, table = 1, who = rule(SIMPLE), rivals }) {
  const sc = C.build(scen, T, seed, e), { S, R } = M.start(8), bots = seats(table, seed), g = { scen, T, seed, e, table, sc, bots, moves: [], hist: [R], snaps: [], as: [] }; let minds = null;
  for (let t = 1; t <= T; t++) {
    const prev = g.hist[t - 1], path = sc.seen(t), out = rivals ? { D: rivals(t, S), minds } : B.steps ? B.decide({ S, prev, path, T, bots, seed, minds }) : before({ S, prev, path, T, bots, seed, minds });
    const as = G.survey({ S, D: out.D, table, seed }), x = { S, prev, path, T, as }, d = who({ t, T, f: S.firms[0], x, sc, g }); minds = out.minds;
    const D = [d, ...out.D.slice(1)]; g.snaps.push(clone(S)); g.moves.push(D); g.as.push(as); g.hist.push(M.step(S, D, sc.real[t]));
  }
  return g;
}
// ВРЕМЕННО, до READY 1 ботов: прежний decide хранит планы в ctx.pub и ctx.own
function before(x) { const c = { ...x, pub: x.minds && x.minds.pub, own: x.minds && x.minds.own }; return { D: B.decide(c).D, minds: { pub: c.pub, own: c.own } }; }
module.exports = { M, B, C, G, V, ok, clone, same, finite, seats, rule, SIMPLE, play };
