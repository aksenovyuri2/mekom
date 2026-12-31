// «Доиграть без меня»: ответ тот же, что закрывать период за периодом, не трогая шкал
const { M, B, C, G, ok, clone, same, finite, rule, SIMPLE, play } = require('./check.js'), { Jobs: J } = require('../src/jobs.js');
const run = x => { const g = G.autoSteps(x); let r, was = 0; while (!(r = g.next()).done) { if (!(r.value >= was && r.value <= 1)) ok(false, 'доля готового не растёт: ' + r.value); was = r.value; } return r.value; };
const scale = (q, K0, K1) => Math.floor(q * K1 / K0 + 1e-7), cl = (x, a, b) => Math.min(b, Math.max(a, x)), place = F => F.filter(f => f.rif > F[0].rif).length + 1;
// Закрываем периоды по одному, как это делает страница: решения приводим к целым и к пределам, лишние траты режем, выпуск меняем вместе с фабрикой
function byHand({ scen, T, seed, e, bots, moves, sealed, minds, draft }) {
  const sc = C.build(scen, T, seed, e), { S, R } = M.start(8), out = []; let prev = R, d = { ...draft }; moves.forEach((D, i) => { prev = M.step(S, D, sc.real[i + 1]); });
  for (let t = S.t + 1; t <= T; t++) {
    let D = sealed; if (!D) { const x = B.decide({ S: clone(S), prev: clone(prev), path: sc.seen(t), T, bots, seed, minds: clone(minds) }); D = x.D; minds = x.minds; } sealed = null;
    const f = S.firms[0], K = f.K, P = sc.at(t); d = { p: cl(Math.round(d.p), 1, 200), q: cl(Math.round(d.q), 0, Math.floor(K / 40)), m: cl(Math.round(d.m), 0, 5e4), c: cl(Math.round(d.c), 0, 5e4), r: cl(Math.round(d.r), 0, 5e4) };
    if (!G.can(f, d, P).ok) d = B.fit(S, 0, d, P); const all = [d, ...D.slice(1)]; out.push(all); prev = M.step(S, all, sc.real[t]); d = { ...d, q: scale(d.q, K, S.firms[0].K) };
  }
  return { D: out, prev };
}
// Запись партии, в которой закрыто k периодов. sealed: соперники уже сдали ходы на следующий
function cut(g, k, sealed) { const K = i => g.snaps[i].firms[0].K, x = { scen: g.scen, T: g.T, seed: g.seed, e: g.e, bots: g.bots, moves: g.moves.slice(0, k), sealed: null, minds: g.minds[k - 1], draft: G.carry(g.moves[k - 1][0], K(k - 1), K(k)) }; return clone(sealed ? { ...x, sealed: [null, ...g.moves[k].slice(1)], minds: g.minds[k] } : x); }

{ let hand = 0, seal = 0, again = 0, shape = 0, moved = 0, n = 0; const self = [], auto = { 7: [], 4: [], 2: [] };
  for (let i = 0; i < 24; i++) { const table = i % 4, T = [8, 8, 6, 10][(i / 4 | 0) % 4], g = play({ scen: C.LIST[i % 6].id, T, seed: 4000 + i * 31, table, who: rule(SIMPLE) });
    for (const k of [1, 3, 5]) { n++; const x = cut(g, k), was = JSON.stringify(x), a = run(x), h = byHand(x), y = cut(g, k, true), b = run(y); hand += !same(a.D, h.D); seal += !same(b.D, a.D); again += !same(run(clone(x)), a) || !same(clone(a), a); moved += JSON.stringify(x) !== was; shape += a.D.length !== T - k || !finite(h.prev) || a.D.some(D => D.length !== 8 || D.some(d => !Object.values(d).every(Number.isInteger))); } }
  ok(!hand, `ответ равен закрытию периодов по одному: ${n} партий с середины`); ok(!seal, 'сданные ходы соперников не пересчитываются, итог тот же'); ok(!again && !moved, 'повтор и JSON дают то же, запись не меняется'); ok(!shape, 'ходы всех фирм целые, до последнего периода');
  for (let i = 0; i < 24; i++) { const g = play({ scen: C.LIST[i % 6].id, seed: 8000 + i * 37, table: 1, who: rule(SIMPLE) }); self.push(place(g.hist[8].firms)); for (const from in auto) { const x = cut(g, from - 1), { S } = M.start(8); let r; [...x.moves, ...run(x).D].forEach((D, t) => { r = M.step(S, D, g.sc.real[t + 1]); }); auto[from].push(place(r.firms)); } }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length; ok(mean(auto[4]) >= mean(self) && mean(auto[2]) >= mean(self), `выгоды нет: место простого игрока за столом 2 сам ${mean(self).toFixed(1)}, без него с 7-го периода ${mean(auto[7]).toFixed(1)}, с 4-го ${mean(auto[4]).toFixed(1)}, со 2-го ${mean(auto[2]).toFixed(1)}`); }

// Деньги: шкалы стоят выше кредита, тупик, пустые и лишние значения на шкалах
{ const g = play({ scen: 'tight', seed: 11, who: ({ t }) => t === 1 ? { p: 200, q: 525, m: 0, c: 18000, r: 0 } : { p: 25, q: 0, m: 0, c: 0, r: 0 }, rivals: () => [null, ...Array.from({ length: 7 }, () => ({ p: 30, q: 480, m: 3000, c: 5000, r: 2000 }))] }), n = play({ scen: 'brands', seed: 12, who: rule(SIMPLE) }), base = { ...cut(g, 1), minds: null }; let bad = 0, broke = 0, cuts = 0;
  for (const [x, w] of [[{ ...base, draft: { p: 30, q: 500, m: 0, c: 0, r: 0 } }, g], [{ ...base, draft: { p: 200, q: 9999, m: 5e4, c: 5e4, r: 5e4 } }, g], [{ ...cut(n, 3), draft: { p: 60, q: 700, m: 2e4, c: 3e4, r: 2e4 } }, n], [{ ...cut(n, 3), draft: { p: '', q: null, m: -5, c: NaN, r: 1e9 } }, n], [{ ...cut(n, 7), draft: { p: 40, q: 800, m: 0, c: 0, r: 0 } }, n]]) {
    const { D } = run(x), { S } = M.start(8); let r; [...x.moves, ...D].forEach((m, i) => { const P = w.sc.at(i + 1), f = S.firms[0]; if (i >= x.moves.length) { const c = G.can(f, m[0], P); bad += !c.ok; broke += c.broke; cuts += m[0].c < 3e4 && i === 3; } r = M.step(S, m, w.sc.real[i + 1]); }); bad += !finite(r) || r.t !== 8; }
  ok(!bad && broke > 0 && cuts > 0, 'не хватает денег или долг выше предела: траты урезаны, партия доходит до конца'); }
ok(same(G.carry({ p: 50, q: 394, m: 1, c: 2, r: 3 }, 21000, 21000), { p: 50, q: 394, m: 1, c: 2, r: 3 }) && Array.from({ length: 2000 }, (_, q) => G.carry({ q }, 21000 + q * 7, 21000 + q * 7).q === q).every(Boolean) && G.carry({ q: 420 }, 21000, 42000).q === 840, 'carry: загрузка та же, при прежней фабрике выпуск не теряет ни штуки');

let over = false; process.on('exit', () => { if (!over) ok(false, 'проверка доигрывания не дошла до конца'); });
(async () => {
  const g = play({ scen: 'fog', seed: 13, table: 3, T: 12, who: rule(SIMPLE) }), x = cut(g, 1), a = run(x);
  // Берём лучший из трёх замеров: соседние процессы на сервере завышают процессорное время раза в полтора
  const sec = Math.min(...[1, 2, 3].map(() => { const t = process.cpuUsage(); run(x); const u = process.cpuUsage(t); return (u.user + u.system) / 1e6; })); ok(sec < 2, `12 периодов за столом гроссмейстеров, без игрока со второго: ${sec.toFixed(2)} с процессора`);
  const part = []; ok(same(await J.run('auto', x, v => part.push(v)).promise, a) && part.length > 5, "Jobs.run('auto') отвечает то же"); over = true;
})();
