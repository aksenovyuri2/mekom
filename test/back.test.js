// «Переиграть с периода k»: партия на начало любого периода та же, что была, и дальше идёт так же, пока игрок не изменит ход
const { M, B, C, G, ok, clone, same, rule, SIMPLE, play } = require('./check.js'), { Jobs: J } = require('../src/jobs.js');
const run = x => { const g = G.backSteps(x); let r, was = 0; while (!(r = g.next()).done) { if (!(r.value >= was && r.value <= 1)) ok(false, 'доля готового не растёт: ' + r.value); was = r.value; } return r.value; };
const rec = (g, k) => clone({ scen: g.scen, T: g.T, seed: g.seed, e: g.e, table: g.table, bots: g.bots, moves: g.moves, k });
// Играем дальше так, как это делает страница: ход соперников уже сдан, потом они думают сами. mine - решение игрока на период t
function go(g, r, mine) {
  const { S, R } = M.start(8), hist = [R], D = []; let prev = R, { sealed, minds } = r; r.moves.forEach((d, i) => { prev = M.step(S, d, g.sc.real[i + 1]); hist.push(prev); D.push(d); });
  for (let t = S.t + 1; t <= g.T; t++) { if (!sealed) { const x = B.decide({ S: clone(S), prev: clone(prev), path: g.sc.seen(t), T: g.T, bots: g.bots, seed: g.seed, minds: clone(minds) }); sealed = x.D; minds = x.minds; } const d = [mine(t, S), ...sealed.slice(1)]; D.push(d); prev = M.step(S, d, g.sc.real[t]); hist.push(prev); sealed = null; }
  return { D, hist };
}
{
  let n = 0, moved = 0, table = 0, start = 0, ask = 0, input = 0, early = 0, changed = 0, tries = 0;
  for (let i = 0; i < 12; i++) {
    const T = [8, 6, 10, 12][i / 3 | 0], g = play({ scen: C.LIST[i % 6].id, T, seed: 21000 + i * 41, table: (i + (i / 4 | 0)) % 4, who: rule(SIMPLE) });
    for (let k = 1; k <= T; k += T > 8 ? 3 : 1) {
      const x = rec(g, k), was = JSON.stringify(x), r = run(x), y = go(g, clone(r), t => g.moves[t - 1][0]); n++;
      moved += !same(y.D, g.moves); table += !same(y.hist, g.hist); input += JSON.stringify(x) !== was; start += r.moves.length !== k - 1 || !same(r.draft, g.moves[k - 1][0]) || r.sealed[0] !== null;
      ask += !same(r.survey, G.survey({ S: g.snaps[k - 1], D: g.moves[k - 1], table: g.table, seed: g.seed }));
      if (k < T && k % 2) { tries++; const z = go(g, clone(r), (t, S) => t === k ? B.fit(S, 0, { ...g.moves[t - 1][0], p: g.moves[t - 1][0].p + 9, m: 0 }, g.sc.at(t)) : B.fit(S, 0, g.moves[t - 1][0], g.sc.at(t))); early += !same(z.hist.slice(0, k), g.hist.slice(0, k)); changed += !same(z.D.slice(k).map(d => d.slice(1)), g.moves.slice(k).map(d => d.slice(1))); }
    }
  }
  ok(!moved && !table, `не трогая шкал, получаем ту же партию: ${n} возвратов, 6-12 периодов, все столы`); ok(!start && !ask, 'закрытые периоды, прежний ход игрока и опрос на месте'); ok(!input, 'запись не меняется');
  ok(!early && changed > tries * .8, `другой ход: отчёты до него прежние, соперники дальше отвечают иначе в ${changed} случаях из ${tries}`);
  const g = play({ scen: 'fog', seed: 13, table: 3, T: 12, who: rule(SIMPLE) }), x = rec(g, 12), a = run(x); // самый долгий случай: последний из 12 периодов за столом гроссмейстеров
  const sec = Math.min(...[1, 2, 3].map(() => { const t = process.cpuUsage(); run(x); const u = process.cpuUsage(t); return (u.user + u.system) / 1e6; })); ok(sec < 3, `сборка на 12-й период за столом гроссмейстеров: ${sec.toFixed(2)} с процессора`);
  // Как внутри Worker: сразу, без ожидания, иначе пересечёмся с проверкой потоков
  const serve = data => { const got = []; J.serve({ kind: 'back', data }, m => got.push(m)); return got; }, got = serve(clone(x)), no = serve({ ...x, k: 13 });
  ok(same(got[got.length - 1].out, a) && got.length > 5, "Jobs, вид счёта 'back': ответ тот же, доля готового приходит"); ok(no.length === 1 && no[0].err, 'такого периода нет: приходит отказ');
}
