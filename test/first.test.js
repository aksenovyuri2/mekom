// Прогноз первого периода: насколько он ошибается в заказах при точном опросе и что вписать в Game.FIRST, если боты изменились.
// node test/first.test.js [партий на стол] [первое зерно]
const { M, B, C, G, ok, clone } = require('./check.js'), N = +process.argv[2] || 48, FROM = +process.argv[3] || 60000, mean = a => a.reduce((x, y) => x + y, 0) / a.length, pc = x => (100 * x).toFixed(1) + '%';
// Игроки: первые четыре ставят цену сами, последние двое поднимают её, пока заказы в прогнозе не сравняются с товаром, как советует обучение
const WAYS = [{ p: 40, q: 450, m: 1000, c: 5000, r: 2000 }, { p: 55, q: 480, m: 3000, c: 9000, r: 5000 }, { p: 70, q: 420, m: 8000, c: 2000, r: 12000 }, { q: 470, m: 0, c: 8000, r: 0 }, { up: true, q: 394, m: 1050, c: 8000, r: 394 }, { up: true, q: 472, m: 3000, c: 11000, r: 7000 }];
// Разброс считаем относительно среднего уровня: у завышенного прогноза отношение факта к нему сжато вместе с разбросом
const wide = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))) / (1 + m); };
// Вся ошибка сразу: и смещение, и разброс
const total = a => Math.sqrt(mean(a.map(x => x * x)));
function miss(games, habits) { // заказы на деле против прогноза, минус 1
  return games.flatMap(({ S, prev, path, T, D, a }) => WAYS.map(({ up, ...w }) => {
    const as = { ...a, ...habits }, d = { p: Math.round(a.p), ...w }, orders = () => G.guess({ S, prev, path, T, as, d }).orders;
    if (up) for (d.p = 30; d.p < 200 && orders() > d.q;) d.p++;
    return M.step(clone(S), [d, ...D.slice(1)], path[1]).firms[0].orders / orders() - 1;
  }));
}
for (let table = 0; table < 4; table++) {
  const games = Array.from({ length: N }, (_, g) => { const T = [6, 8, 8, 10, 12][g % 5], seed = FROM + g * 37 + table, { S, R } = M.start(8), path = C.build(C.LIST[g % 6].id, T, seed, G.E).seen(1), D = B.decide({ S, prev: R, path, T, bots: B.seats(table, seed), seed, minds: null }).D; return { S, prev: R, path, T, D, a: G.total(S, D) }; });
  const f = games[0].S.firms[1], free = (d, P) => f.net + P.dep * f.K + P.limit - M.unitCost(d.q, f.K, P) * d.q, r = Math.round(100 * mean(games.flatMap(g => g.D.slice(1).map(d => d.r / free(d, g.path[1]))))) / 100;
  let s = 0; while (s < .5 && mean(miss(games, { s, r })) < 0) s = Math.round(100 * s + 1) / 100;
  const now = miss(games, G.FIRST[table]), old = miss(games, {}), b = mean(now), k = WAYS.length;
  // Погрешность среднего считаем по партиям: ошибки шести игроков в одной партии связаны. У гроссмейстеров на 48 партиях она около 4 пунктов
  const each = games.map((_, i) => mean(now.slice(i * k, i * k + k))), err = Math.sqrt(mean(each.map(x => (x - b) ** 2)) / (N - 1));
  ok(Math.abs(b) <= Math.max(.05, 2 * err) && total(now) <= total(old) * 1.05, `стол ${table + 1}: заказы против прогноза ${pc(b)} ± ${pc(err)}, разброс ${pc(wide(now))}, вся ошибка ${pc(total(now))}; без обычаев стола ${pc(mean(old))}, ${pc(wide(old))} и ${pc(total(old))}. Стоит { s: ${G.FIRST[table].s}, r: ${G.FIRST[table].r} }, по замеру { s: ${s}, r: ${r} }`);
}
