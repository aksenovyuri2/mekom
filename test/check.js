// Общее для проверок. ok печатает «ok» или «ПЛОХО», при ошибке процесс завершается с кодом 1
const { Model: M } = require('../src/model.js'), { Brain: B } = require('../src/brain.js'), { Scenario: C } = require('../src/scenario.js'), { Game: G } = require('../src/game.js'), { Review: V } = require('../src/review.js');
const ok = (good, text) => { console.log((good ? 'ok     ' : 'ПЛОХО  ') + text); if (!good) process.exitCode = 1; return good; };
const clone = x => JSON.parse(JSON.stringify(x)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const finite = x => typeof x === 'number' ? Number.isFinite(x) : x && typeof x === 'object' ? Object.values(x).every(finite) : true;
// Простой игрок: вложения по правилу v, цена по прогнозу. sw - до какой доли партии он вкладывает
const SIMPLE = { sw: .5, m0: 3000, m1: 8000, c0: 11000, r0: 7000 };
const rule = v => ({ t, T, f, x, sc }) => {
  const early = (t - 1) / (T - 1) < v.sw, P = sc.at(t), S = x.S;
  const d = B.fit(S, 0, { p: 40, q: Math.max(0, f.K / 40 * (early ? .9 : .82) - f.inv), m: early ? v.m0 : v.m1, c: early ? v.c0 : 3000, r: early ? v.r0 : 0 }, P);
  let best = -Infinity, p = d.p; for (let y = 6; y <= 140; y += y < 60 ? 1 : 3) { const z = G.guess({ ...x, d: { ...d, p: y } }).profit; if (z > best) { best = z; p = y; } }
  return { ...d, p };
};
// Партия целиком через договор функций. who(ход) → решение игрока. rivals: 'bots' или функция вместо ботов
function play({ scen, T = 8, seed, e = G.E, table = 1, bots = B.seats(table, seed), who = rule(SIMPLE), rivals }) {
  const sc = C.build(scen, T, seed, e), { S, R } = M.start(8), g = { scen, T, seed, e, table, sc, bots, moves: [], hist: [R], snaps: [], as: [], minds: [] }; let minds = null;
  for (let t = 1; t <= T; t++) {
    const prev = g.hist[t - 1], path = sc.seen(t), out = rivals ? { D: rivals(t, S), minds } : B.decide({ S, prev, path, T, bots, seed, minds });
    const as = G.survey({ S, D: out.D, table, seed }), x = { S, prev, path, T, as }, d = who({ t, T, f: S.firms[0], x, sc, g }); minds = out.minds; g.minds.push(minds);
    const D = [d, ...out.D.slice(1)]; g.snaps.push(clone(S)); g.moves.push(D); g.as.push(as); g.hist.push(M.step(S, D, sc.real[t]));
  }
  return g;
}
// Процессорное время f, приведённое к свободному серверу: занятый считает всё в полтора раза дольше. Рядом меряем эталонный счёт, на свободном он занимает 0,068 с
const cpu = f => { const t = process.cpuUsage(); f(); const u = process.cpuUsage(t); return (u.user + u.system) / 1e6; }, pad = new Float64Array(64);
const ref = () => cpu(() => { pad.fill(1.1); for (let k = 0; k < 4e5; k++) for (let i = 0; i < 64; i++) pad[i] = Math.sqrt(pad[i] * 1.0001 + .5 / (1 + i)); });
const pace = f => { ref(); return Math.min(...[1, 2, 3].map(() => { const a = ref(), s = cpu(f), b = ref(); return s * .136 / (a + b); })); };
module.exports = { M, B, C, G, V, ok, clone, same, finite, rule, SIMPLE, play, pace };
